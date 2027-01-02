'use strict';
/* Sales tools: item names with the prices this customer had, correcting an issued quotation, deposit / event type / lost reason,
   files on a deal, a Google Calendar link, and "where is it now?" for people who come from HubSpot.
   Needs the database set "sales tools" (aq_crm_sales_tools_v1). Without it every part here stays hidden and the page works as before.
   Rights, prices and the list of files are decided by the database; this file never makes up a price, a VAT rate or an owner. */
(function(global){
 const VERSION='1.0.0',V4=()=>global.AQV4Workspace,DAY=()=>global.AQSalesDay;
 const me=()=>session?.username||'',low=s=>String(s||'').normalize('NFC').toLowerCase().replace(/\s+/g,' ').trim();
 const short=iso=>iso?new Date(String(iso).slice(0,10)+'T12:00:00Z').toLocaleDateString(lang==='th'?'th-TH':'en-GB',{timeZone:'UTC',day:'numeric',month:'short',year:'2-digit'}):'';
 const ACCEPTED=()=>T('The customer already accepted this quotation. If it must be corrected, press "Update response" and set it back to waiting first.','ลูกค้าตอบรับใบนี้แล้ว ถ้าต้องแก้จริง ให้กด "บันทึกผลตอบรับ" เปลี่ยนกลับเป็นรอตอบรับก่อน');
 const say=e=>{const m=String(e?.message||e||'');return/timed out|connection failed|Failed to fetch/i.test(m)?T('The connection was interrupted. Press again; nothing is saved twice.','การเชื่อมต่อสะดุด กดอีกครั้งได้ ระบบไม่บันทึกซ้ำ'):/session (changed|rejected)|Sign in/i.test(m)?T('Please sign in again.','กรุณาเข้าสู่ระบบอีกครั้ง'):
  /larger than 10 MB/.test(m)?T('The file is larger than 10 MB.','ไฟล์ใหญ่เกิน 10 MB'):/already on the deal/.test(m)?T('This file is already on the deal.','ไฟล์นี้อยู่ในดีลแล้ว'):/Only PDF|Invalid file/.test(m)?T('Only PDF, JPG, PNG, WEBP, Word and Excel files without macros can be added.','เพิ่มได้เฉพาะ PDF, JPG, PNG, WEBP, Word และ Excel ที่ไม่มีมาโคร'):
  /Only the person who added/.test(m)?T('Only the person who added the file or a manager can take it off.','เอาไฟล์ออกได้เฉพาะคนที่เพิ่มไฟล์หรือผู้จัดการ'):/Only the salesperson of this deal/.test(m)?T('Only the salesperson of this deal or a manager can change it.','แก้ได้เฉพาะเจ้าของดีลหรือผู้จัดการ'):
  /accepted or booked meanwhile/.test(m)?T('The old quotation was accepted or booked meanwhile, so it was not closed. Check with the customer which one is valid.','ใบเดิมถูกตอบรับหรือผูกกับการจองไปแล้วระหว่างนี้ จึงยังไม่ถูกปิด ตรวจกับลูกค้าว่าใช้ใบไหน'):/already accepted this/.test(m)?ACCEPTED():/already replaced/.test(m)?T('This quotation was already replaced. Correct the newer one.','ใบนี้ถูกแทนด้วยใบใหม่แล้ว ให้แก้ที่ใบใหม่'):/linked to a booking/.test(m)?T('This quotation is linked to a booking and cannot be corrected.','ใบนี้เชื่อมกับการจองแล้ว แก้ไม่ได้'):
  /could not be (stored|opened)|took too long|File service|storage unavailable|Requested function/i.test(m)?T('The file service did not answer. Try again in a moment.','ระบบไฟล์ยังไม่ตอบ ลองอีกครั้งในอีกสักครู่'):/Too many files/.test(m)?T('Too many files in one hour. Try again later.','เพิ่มไฟล์มากเกินไปในหนึ่งชั่วโมง ลองใหม่ภายหลัง'):
  /Record changed|version|Request replay changed/i.test(m)?T('Someone changed this a moment ago. Open it again and check.','มีคนแก้ข้อมูลนี้ไปเมื่อครู่ เปิดใหม่อีกครั้งแล้วตรวจ'):m;};

 // ---- one question per sign-in: are the tools there, and what do they know
 // state: null = not known yet, false = not installed, object = ready
 let user='',state=null,failed=false,loading=null,slots=[],memory=new Map();
 const on=()=>!!state&&user===me();
 function use(r,own=[]){const items=(r.items||[]).map(([title,list,uses])=>({title,key:low(title),list:list===null?null:Number(list),uses:uses||{},all:Object.values(uses||{}).reduce((a,b)=>a+Number(b),0)})),have=new Set(items.map(i=>i.key));return{items:[...items,...own.map(AQExtras.item).filter(i=>!have.has(i.key))],added:r.added||[],replaced:r.replaced||{}};}
 function start(force=false){
  const who=me();if(!who||typeof AQAuth.tools!=='function'){state=false;return Promise.resolve(false);}
  if(who!==user){user=who;state=null;failed=false;loading=null;memory=new Map();}
  if(!force&&(state!==null||loading))return loading||Promise.resolve(state);
  const run=loading=Promise.all([AQAuth.tools('ready'),AQExtras.packages()]).then(([r,own])=>{if(who!==me())return null;state=use(r,own);failed=false;},e=>{if(who!==me())return null;if(e.notInstalled)state=false;else failed=true;}).then(()=>{if(loading===run)loading=null;fill();if(on())tidy();return state;});
  return run;
 }
 // A place on the page that is drawn now and again as soon as the answer is there. early: what to show until then.
 function slot(draw,early=null){const s=h('span','st-slot'),f=()=>{const x=state===null&&!failed?early:draw();s.replaceChildren(...[x].flat().filter(Boolean));};f();if(state===null){slots.push([s,f]);start();}return s;}
 function fill(){const now=slots;slots=[];for(const[,f]of now)f();}

 // ---- item names and prices
 // The same item written with other spaces or capitals is one item: the newest price first, each earlier price once.
 function merge(items){
  const by=new Map();for(const i of items||[]){const k=low(i.title);if(by.has(k))by.get(k).push(i);else by.set(k,[i]);}
  for(const[k,same]of by){const seen=new Set(),all=same.flatMap(i=>[{rate:i.rate,at:i.at},...(i.others||[])]).sort((a,b)=>String(b.at).localeCompare(String(a.at))).filter(x=>!seen.has(Number(x.rate))&&seen.add(Number(x.rate)));by.set(k,{...same[0],...all[0],others:all.slice(1,4)});}
  return by;
 }
 function customer({lead='',company_key=''}={}){
  if(!on()||!(lead||company_key))return Promise.resolve(null);const k=lead||company_key;
  if(!memory.has(k)){const p=AQAuth.tools('customer',lead?{lead}:{company_key}).then(r=>{const by=merge(r.items);return{...r,items:[...by.values()],by};});p.catch(()=>memory.delete(k));memory.set(k,p);}
  return memory.get(k);
 }
 const forget=()=>{memory=new Map();};
 const known=title=>on()?state.items.find(i=>i.key===low(title))||null:null;
 // What to offer for the letters typed so far: first what this customer was offered before, then what is used most in this pipeline.
 function suggest(text,mem,pipe){
  const words=low(text).split(' ').filter(Boolean),fits=t=>{const k=low(t);return words.every(w=>k.includes(w));},seen=new Set(),out=[];
  const add=x=>{const k=low(x.title);if(!seen.has(k)&&fits(x.title)){seen.add(k);out.push(x);}};
  for(const i of mem?.items||[])add({title:i.title,mine:i});
  for(const i of[...state.items].sort((a,b)=>Number(b.uses[pipe]||0)-Number(a.uses[pipe]||0)||b.all-a.all||a.title.localeCompare(b.title)))add({title:i.title,list:i.list,saved:i.saved});
  for(const t of state.added)add({title:t});
  return out;
 }
 let ids=0;
 /* One order line: [name=description] gets a list to choose from; under the line stand the unit prices offered to this customer before (before discount) and the list price.
    Choosing an item fills in the customer's last price. Without one the price stays empty: the list price is offered, never filled in. */
 function attach(row,o={}){if(on())bind(row,o);else start().then(()=>{if(on())bind(row,o);});}
 function bind(row,{mem=()=>null,pipe=()=>''}={}){
  const name=row.querySelector('[name=description]'),rate=row.querySelector('[name=rate]');if(!name||!rate||rate.readOnly||row.dataset.productId)return;
  const id='st-items-'+(++ids),box=h('div','st-items'),prices=h('div','st-prices');box.id=id;box.setAttribute('role','listbox');box.setAttribute('aria-label',T('Items','รายการสินค้า'));box.hidden=true;row.append(box,prices);
  name.setAttribute('role','combobox');name.setAttribute('aria-autocomplete','list');name.setAttribute('aria-expanded','false');name.setAttribute('aria-controls',id);name.autocomplete='off';
  let from='',item0=low(name.value),active=-1,rows=[]; // from: a price that came with an item leaves with that item
  const tell=el=>el.dispatchEvent(new Event('input',{bubbles:true}));
  const set=v=>{rate.value=v===null||v===undefined?'':String(v);from=rate.value;tell(rate);draw();};
  function hide(){box.hidden=true;active=-1;name.setAttribute('aria-expanded','false');name.removeAttribute('aria-activedescendant');}
  function choose(x){const swap=item0&&item0!==low(x.title);item0=low(x.title);name.value=x.title;const p=x.mine?.rate;if(p!==undefined&&p!==null)set(p);else if(swap||from!==''&&rate.value===from)set('');else draw();tell(name);hide();const qty=row.querySelector('[name=qty]'),next=[qty,rate].find(e=>e&&!e.value)||qty||rate;next.focus();next.select();}
  function show(all=false){
   if(!on())return;const m=mem(),list=suggest(all?'':name.value,m,pipe()).slice(0,8);if(!list.length||list.length===1&&low(list[0].title)===low(name.value))return hide();
   rows=list;active=-1;box.replaceChildren(...list.map((x,i)=>{const b=h('button','st-item',h('span','st-item-name',x.title),h('span','muted small',x.mine?crmMoney(x.mine.rate)+' · '+T('offered ','เสนอเมื่อ ')+short(x.mine.at):x.list!==null&&x.list!==undefined?(x.saved?T('saved by the team ','ทีมบันทึกไว้ '):T('list price ','ราคาตั้ง '))+crmMoney(x.list):x.saved?T('saved by the team','ทีมบันทึกไว้'):''));b.type='button';b.tabIndex=-1;b.id=id+'-'+i;b.setAttribute('role','option');b.setAttribute('aria-selected','false');
    b.addEventListener('mousedown',e=>e.preventDefault());b.addEventListener('click',()=>choose(x));return b;}));
   box.style.top=(name.getBoundingClientRect().bottom-row.getBoundingClientRect().top+3)+'px';box.hidden=false;box.scrollTop=0;name.setAttribute('aria-expanded','true');room();
  }
  // A new line often stands at the lower edge of the window, behind the fixed total: move the field up until it and the list can be seen.
  function room(){
   let w=row.parentElement;while(w&&w!==document.body&&!/auto|scroll/.test(getComputedStyle(w).overflowY))w=w.parentElement;if(!w||w===document.body)return;const at=name.getBoundingClientRect(),in_=w.getBoundingClientRect(),end=Math.min(in_.bottom,global.visualViewport?.height||in_.bottom),foot=w.querySelector('.sd-foot')?.getBoundingClientRect().top??end;
   const need=Math.max(at.bottom+box.offsetHeight+12-end,at.bottom+8-foot),free=at.top-in_.top-96;if(need>0&&free>0)w.scrollTop+=Math.min(need,free);
  }
  function point(i){active=(i+rows.length)%rows.length;[...box.children].forEach((b,k)=>{const y=k===active;b.classList.toggle('active',y);b.setAttribute('aria-selected',String(y));if(y){name.setAttribute('aria-activedescendant',b.id);b.scrollIntoView({block:'nearest'});}});}
  // The prices of this customer (newest first) and the list price, as buttons. A single price that is already filled in needs no button.
  function draw(){
   const m=mem(),mine=m?.by?.get(low(name.value)),item=known(name.value),now=rate.value===''?null:Number(rate.value),chip=(v,label)=>{const b=h('button','st-price',label);b.type='button';b.classList.toggle('active',now===Number(v));b.setAttribute('aria-pressed',String(now===Number(v)));b.addEventListener('click',()=>set(v));return b;};
   const had=mine?[{rate:mine.rate,at:mine.at},...(mine.others||[])]:[],list=!had.length&&item?.list!=null?item.list:null;
   const parts=[...had.map(x=>chip(x.rate,crmMoney(x.rate)+' · '+short(x.at))),list===null?null:chip(list,(item.saved?T('saved by the team ','ทีมบันทึกไว้ '):T('list price ','ราคาตั้ง '))+crmMoney(list))].filter(Boolean),only=had.length===1?Number(had[0].rate):list;
   prices.replaceChildren(...(!parts.length||parts.length===1&&now===only?[]:[h('span','muted small',had.length?T('Offered to this customer before (before discount): ','ราคาที่เคยเสนอรายนี้ (ก่อนส่วนลด): '):T('Not offered to this customer yet: ','ยังไม่เคยเสนอรายการนี้ให้ลูกค้ารายนี้: ')),...parts]));
  }
  name.addEventListener('focus',()=>show(!!known(name.value)||!!mem()?.by?.has(low(name.value))||!name.value));name.addEventListener('input',()=>{if(document.activeElement===name)show();draw();});
  name.addEventListener('blur',()=>setTimeout(hide,120));
  name.addEventListener('keydown',e=>{if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(box.hidden)show(true);if(!box.hidden)point(active+(e.key==='ArrowDown'?1:-1));}else if(e.key==='Enter'&&!box.hidden){e.preventDefault();choose(rows[Math.max(active,0)]);}else if(e.key==='Escape'&&!box.hidden){e.preventDefault();e.stopPropagation();hide();}});
  const offer=AQExtras.offer(row,{known,items:()=>state.items,redraw:draw});name.addEventListener('input',offer);name.addEventListener('blur',offer);rate.addEventListener('input',offer);
  rate.addEventListener('input',draw);row.stDraw=()=>{draw();offer();};draw();
 }
 // The full quotation form: same help on every line that does not come from the approved price list.
 function formLine(row,{lead=()=>'',pipe=()=>''}={}){start().then(()=>{if(!on())return;let m=null,at='';const load=()=>{const k=lead();if(!k||k===at)return;at=k;m=null;customer({lead:k}).then(r=>{if(at===k){m=r;row.stDraw?.();}},()=>{});};bind(row,{mem:()=>{load();return m;},pipe:()=>pipe()||DAY().homePipeline()});});}

 // ---- correcting an issued quotation: the old one keeps its number and prices, a new one takes its place
 const link=q=>on()&&state.replaced[q.id]||null;
 const oldOf=id=>on()?Object.keys(state.replaced).find(k=>state.replaced[k].id===id&&!state.replaced[k].finished):'';
 const quoteById=id=>crmDemo.quotes.find(q=>q.id===id);
 const canFix=q=>on()&&!!q.issued_at&&!AQShared.quoteLocked(q)&&!crmDemo.bookings.some(b=>b.quote===q.id)&&!link(q)?.finished&&!(link(q)?.issued);
 // On the card: a replaced quotation says so instead of "declined", and nobody records an answer for it any more.
 const statusPill=(q,before)=>slot(()=>{const l=link(q);return l?.issued&&l.held?[before,pill(T('Corrected as ','มีใบแก้ไข ')+(l.number||''),'held')]:l?.issued?pill(T('Replaced by ','ถูกแทนด้วย ')+(l.number||''),'held'):before;},before);
 const answerButton=(q,before)=>slot(()=>link(q)?.issued&&!link(q).held?null:before,before);
 // "Correct this quotation", or the way to the new one. Without the tools the button of before stays.
 const fixButton=(q,before)=>slot(()=>{const l=link(q);if(!on())return before;if(l?.issued){const next=quoteById(l.id);return next?btn(T('Open the new one','เปิดใบใหม่'),()=>crmQuotePreview(next)):null;}
  return canFix(q)?btn(l?T('Finish the correction','ทำใบแก้ไขต่อให้เสร็จ'):T('Correct this quotation','แก้ใบนี้'),()=>correct(q)):null;});
 function preview(d,q){if(!d||!q?.id||q.training)return d;const host=d.querySelector('.aq-q-actions');if(host)host.prepend(slot(()=>canFix(q)?btn(T('Correct this quotation','แก้ใบนี้'),()=>{d.close();correct(q);}):null));return d;}
 // The paper only names the earlier quotation. Whether that one is closed is decided after this one is issued, and the paper cannot change any more.
 const REFERS=/^(Replaces quotation|แก้ไขแทนใบเสนอราคา|Refers to earlier quotation|อ้างอิงใบเสนอราคาเดิม) AQ-\S+$/;
 const withNote=(text,number)=>[...String(text||'').split('\n').filter(l=>!REFERS.test(l.trim())),T('Refers to earlier quotation ','อ้างอิงใบเสนอราคาเดิม ')+number].join('\n').trim();
 // A quick order is corrected in the quick order form; a quotation of the full form in the full form, so that nothing stays out of sight.
 const quick=(q,deal)=>{const d=q.details||{},c=DAY().readComments(d.comments);return!!deal&&deal.can_edit!==false&&deal.stage_type!=='lost'&&!['start_time','end_time','minimum_guarantee','valid_until'].some(k=>d[k])&&!(q.lines||[]).some(l=>l.product_id)&&q.lines.length<=40&&String(d.event_title||'')===c.guest;};
 let opening=false;
 async function correct(q){
  if(opening||!V4().realActionAllowed())return;opening=true;
  try{
   const now=quoteById(q.id)||q,l=link(now);if(l?.issued){alert(say(l.held?'accepted or booked meanwhile':'already replaced'));return;}
   if(now.status==='Accepted'){alert(ACCEPTED());return;}
   const draft=l&&quoteById(l.id);if(draft&&!draft.issued_at){DAY().toast(T('You already started this correction. It is open again.','ใบแก้ไขนี้เริ่มไว้แล้ว เปิดให้ทำต่อ'));crmQuote(draft.lead,draft);return;}
   let deal=null;if(now.deal_id){const r=await api('action',{op:'v4',action:'deal_detail',id:now.deal_id});deal=r.deal||r;}
   if(quick(now,deal))DAY().quickOrder(now.lead,false,{q:now,deal});
   else crmQuote(now.lead,null,{...now,id:undefined,number:undefined,version:undefined,issued_at:undefined,issued_by:undefined,template_version:undefined,status:'Draft',external_ref:'',date:crmToday(),totals:undefined,details:{...now.details,comments:withNote(now.details?.comments,now.number)},replaces:now.id});
  }catch(e){alert(say(e));}finally{opening=false;}
 }
 const step=(action,body)=>AQAuth.tools(action,{request_id:requestId(),...body});
 async function join(b){await AQAuth.tools('quote_replace',b);state.replaced[b.old]={id:b.new,number:quoteById(b.new)?.number||'',issued:false,finished:false};}
 // The full form was saved: connect the new draft with the old quotation, and let the deal follow where both were the same before.
 async function linked(oldId,newId){
  const old=quoteById(oldId),next=quoteById(newId);if(!on()||!old||!next)return;const key=requestId();
  const go=async()=>{try{await join({request_id:key,old:oldId,new:newId});}catch(e){DAY().toast(T('The new draft is saved but not yet connected with ','บันทึกร่างใหม่แล้ว แต่ยังไม่ได้ผูกกับ ')+old.number,[T('Try again','ลองอีกครั้ง'),go]);return;}
   try{await follow(old,next);}catch(e){DAY().toast(T('Check the amount and the visit date of the deal: ','ตรวจยอดและวันเข้าชมของดีลด้วย: ')+say(e));}render();};
  await go();
 }
 async function follow(old,next){
  if(!next.deal_id)return;const r=await api('action',{op:'v4',action:'deal_detail',id:next.deal_id}),d=r.deal||r;if(d.can_edit===false)return;const a=old.details||{},b=next.details||{},set={};
  if(Number(d.amount)===Number(old.totals?.total)&&Number(old.totals?.total)!==Number(next.totals?.total))set.amount=String(next.totals.total);
  if(b.event_date&&a.event_date!==b.event_date&&String(d.visit_date||'')===String(a.event_date||''))set.visit_date=b.event_date;
  if(/^[1-9]\d{0,4}$/.test(b.group_size||'')&&a.group_size!==b.group_size&&String(d.guests??'')===String(a.group_size||''))set.guests=Number(b.group_size);
  if(Object.keys(set).length)await V4().change('deal_save',{id:d.id,version:d.version,name:d.name,pipeline_id:String(d.pipeline_id),stage_id:String(d.stage_id),amount:String(d.amount??0),currency:d.currency||'THB',visit_date:d.visit_date||'',guests:d.guests??null,stage_before:String(d.stage_id),...set});
 }
 // The new one is issued: only now does the old one stop waiting for an answer.
 async function finish(oldId,newId){await step('quote_replace_finish',{old:oldId,new:newId});if(state.replaced[oldId])Object.assign(state.replaced[oldId],{issued:true,finished:true,number:quoteById(newId)?.number||state.replaced[oldId].number});}
 async function issued(id){
  forget();if(!on())return;const old=oldOf(id);if(!old)return;state.replaced[old].issued=true;state.replaced[old].number=quoteById(id)?.number||'';
  try{await finish(old,id);await refreshState(false);render();DAY().toast((quoteById(id)?.number||'')+T(' replaces ',' ใช้แทนใบ ')+(quoteById(old)?.number||''));}catch(e){if(/accepted or booked meanwhile/.test(e?.message)){state.replaced[old].held=true;await refreshState(false).catch(()=>{});render();DAY().toast(T('The new quotation is issued. ','ออกใบใหม่แล้ว ')+say(e));return;}DAY().toast(T('The new quotation is issued. The old one is still shown as waiting; the page tries again later.','ออกใบใหม่แล้ว แต่ใบเดิมยังขึ้นว่ารอตอบรับ ระบบจะลองปิดให้อีกครั้ง'));}
 }
 // Left half-way (connection lost, window closed): finished quietly at the next sign-in.
 async function tidy(){let n=0;for(const[old,l]of Object.entries(state.replaced))if(l.issued&&!l.finished&&!l.held&&n<5&&!V4().trainingActive()&&!AQShared.quoteLocked(quoteById(old)||{id:old})){n++;try{await finish(old,l.id);}catch{}}if(n)refreshState(false).catch(()=>{});}

 // ---- deposit, event type, lost reason (the choices of HubSpot, so that nobody has to learn new ones)
 const LOST=[['budget','No budget','งบไม่พอ'],['change_program','Changed the programme','เปลี่ยนโปรแกรม'],['postponed','Postponed','เลื่อนออกไป'],['far','Location is too far','ไกลเกินไป'],['not_interested','Not interested in Aquaverse','ไม่สนใจ Aquaverse'],['not_fit','Requirements do not fit','ความต้องการไม่ตรงกับเรา'],['competitor','Chose a competitor','เลือกที่อื่น'],['cancelled','Cancelled by the customer','ลูกค้ายกเลิกงาน'],['irrelevant','Not a real sales lead','ไม่ใช่ลูกค้าที่ขายได้'],['other','Other','อื่น ๆ']];
 const EVENTS=[['company_outing','Company outing','Company outing'],['corporate_retreat','Corporate retreat','Corporate retreat'],['birthday','Birthday','วันเกิด'],['family_fun_day','Corporate family fun day','Family fun day ของบริษัท'],['gala_vip','GALA & VIP','GALA และ VIP'],['product_launch','Product launch','เปิดตัวสินค้า'],['team_building','Team building','Team building'],['other','Other','อื่น ๆ']];
 const KINDS=[['proforma','Invoice','Invoice / ใบแจ้งหนี้'],['payment','Payment slip or cash receipt','สลิป / หลักฐานการจ่ายเงิน (โอน เงินสด บัตร)'],['voucher','Voucher / guest list','Voucher / รายชื่อแขก'],['other','Other','อื่น ๆ']];
 const word=(list,k)=>{const x=list.find(z=>z[0]===k);return x?T(x[1],x[2]):k||'';},choices=list=>[['',T('Not filled in','ยังไม่ระบุ')],...list.map(x=>[x[0],T(x[1],x[2])])];
 // The four values of a deal, whoever wrote them last: this CRM, otherwise HubSpot.
 const facts=r=>({version:r.facts?.version||0,deposit:null,event_type:'',lost_reason:'',lost_detail:'',...(r.facts||r.hubspot||{})});
 const dealInfo=id=>AQAuth.tools('deal',{deal_id:id});
 async function saveLost(id,info,reason,detail,key){
  const go=async r=>AQAuth.tools('facts_save',{request_id:key,deal_id:id,version:facts(r).version,lost_reason:reason,lost_detail:detail}),first=()=>info.catch(()=>dealInfo(id));
  try{return await go(await first());}catch(e){if(e.status!==409&&!/changed/i.test(e.message||''))throw e;key=requestId();return await go(await dealInfo(id));} // somebody wrote the deposit meanwhile: read again, only the reason is sent
 }
 const FULL=['65221851','2470683862']; // Corporate and School fill these in; Agent and Hotel did not in 12 months, so there they stay folded
 function factsForm(deal,r,reload){
  const f=facts(r),edit=r.can_edit,deposit=crmNumber('deposit',f.deposit??'',0,1000000000,'0.01'),event=crmSelect('event_type',choices(EVENTS),f.event_type||''),lost=deal.stage_type==='lost'||!!f.lost_reason,reason=crmSelect('lost_reason',choices(LOST),f.lost_reason||''),detail=crmInput('lost_detail',f.lost_detail||''),status=h('p','form-error'),box=h('form','st-facts');
  deposit.required=false;detail.maxLength=500;status.setAttribute('role','alert');for(const e of[deposit,event,reason,detail])e.disabled=!edit;
  const save=h('button','btn primary',T('Save','บันทึก'));save.type='submit';save.hidden=true;let key='',sent='';
  const now=()=>({deposit:deposit.value,event_type:event.value,...(lost?{lost_reason:reason.value,lost_detail:detail.value.trim()}:{})}),before=JSON.stringify(now());box.addEventListener('input',()=>{save.hidden=JSON.stringify(now())===before;});
  box.append(h('div','crm-form-grid',field('Agreed deposit (THB)','มัดจำที่ตกลง (บาท)',deposit),field('Event type','ประเภทงาน',event),lost?field('Why was it lost?','เหตุผลที่ไม่ได้งาน',reason):null,lost?field('Details','รายละเอียด',detail):null),
   h('p','muted small',[!r.facts&&r.hubspot&&(f.deposit!==null||f.event_type||f.lost_reason)?T('Values from HubSpot.','ค่าจาก HubSpot'):r.facts?T('Last changed by ','แก้ล่าสุดโดย ')+(r.facts.updated_by||'—')+' · '+short(r.facts.updated_at):'',T('A deposit written here does not confirm that money was received.','มัดจำที่บันทึกตรงนี้ไม่ใช่การยืนยันว่าได้รับเงินแล้ว')].filter(Boolean).join(' · ')),status,save);
  box.addEventListener('submit',async e=>{e.preventDefault();if(!V4().realActionAllowed())return;const all=now(),was=JSON.parse(before),body={deal_id:deal.id,version:f.version,...Object.fromEntries(Object.entries(all).filter(([k,v])=>v!==was[k]))},sig=JSON.stringify(body);if(sent!==sig){sent=sig;key=requestId();}save.disabled=true;status.textContent='';
   try{await AQAuth.tools('facts_save',{request_id:key,...body});DAY().toast(T('Saved','บันทึกแล้ว'));await reload();}catch(x){status.textContent=say(x);save.disabled=false;}});
  return box;
 }

 // ---- files on a deal
 const size=b=>b>=1048576?(b/1048576).toFixed(1)+' MB':Math.max(1,Math.round(b/1024))+' KB',ACCEPT='.pdf,.jpg,.jpeg,.png,.webp,.docx,.xlsx';
 // The tab is opened at the click itself; browsers block one that opens later.
 async function openFile(x,status){
  const tab=window.open('','_blank');if(tab)tab.opener=null;status.textContent=T('Opening…','กำลังเปิด…');
  try{const r=x.from==='hubspot'?await AQAuth.fileAccess(x.id):await AQAuth.dealFileOpen(x.id);status.replaceChildren();if(tab)tab.location.replace(r.download_url);else{const a=h('a','btn',T('Open ','เปิด ')+x.filename);a.href=r.download_url;a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';status.append(a);}}
  catch(e){tab?.close();status.textContent=say(e);}
 }
 function filesBox(deal,r,reload){
  const status=h('p','small st-status'),kind=crmSelect('file_kind',KINDS.map(x=>[x[0],T(x[1],x[2])]),'proforma'),pick=h('input','');status.setAttribute('role','status');pick.type='file';pick.accept=ACCEPT;pick.hidden=true;
  const add=btn(T('+ Add a file','+ เพิ่มไฟล์'),()=>{if(V4().realActionAllowed()){pick.value='';pick.click();}},'btn'),again=new Map();
  const send=async file=>{
   if(file.size>10485760){status.textContent=say('larger than 10 MB');return;}if(!file.size){status.textContent=T('The file is empty.','ไฟล์ว่างเปล่า');return;}
   const sig=[file.name,file.size,file.lastModified,kind.value].join('|');if(!again.has(sig))again.set(sig,requestId());add.disabled=kind.disabled=true;status.textContent=T('Uploading ','กำลังส่ง ')+file.name+'…'; // the same file again keeps its key
   try{await AQAuth.dealFileAdd({deal:deal.id,kind:kind.value,filename:file.name,request:again.get(sig),bytes:await file.arrayBuffer()});DAY().toast(T('File added','เพิ่มไฟล์แล้ว'));await reload();}catch(e){if(/took too long|Add (it|the file) again/.test(e.message||''))again.delete(sig);status.textContent=say(e);add.disabled=kind.disabled=false;}};
  pick.addEventListener('change',()=>{if(pick.files?.[0])send(pick.files[0]);});
  const remove=async(x,b)=>{if(!V4().realActionAllowed()||!confirm(T('Take this file off the deal? ','เอาไฟล์นี้ออกจากดีลใช่ไหม ')+x.filename))return;b.disabled=true;try{await step('file_remove',{id:x.id});await reload();}catch(e){b.disabled=false;status.textContent=say(e);}};
  const proof=(k,en,th)=>{const c=r.files.filter(x=>x.kind===k).length;return h('div','st-proof'+(c?' ok':''),h('span','st-proof-mark',c?'✓':'–'),h('div','',h('strong','',T(en,th)),h('div','muted small',c?c+' '+T(c>1?'files':'file','ไฟล์'):T('Not attached yet','ยังไม่ได้แนบ'))),r.can_edit?btn(T('+ Attach','+ แนบ'),()=>{kind.value=k;add.click();},'btn'):null);};
  return h('div','st-files',h('div','st-proofs',proof('proforma','Invoice','Invoice'),proof('payment','Payment slip (transfer, cash or card)','สลิปของลูกค้า (โอน เงินสด บัตร)')),...(r.files.length?r.files.map(x=>h('div','activity-item sd-row',h('div','',btn(x.filename,()=>openFile(x,status),'link-button sd-name'),h('div','muted small',[word(KINDS,x.kind),size(x.bytes),x.by,short(x.at)].filter(Boolean).join(' · '))),x.mine?btn(T('Take off','เอาออก'),e=>remove(x,e.currentTarget),'link-button'):null)):[h('p','muted small',T('No file yet.','ยังไม่มีไฟล์'))]),
   r.can_edit?h('div','st-add',field('Kind of file','ประเภทไฟล์',kind),add,pick,h('span','muted small',T('PDF, picture, Word or Excel, up to 10 MB','PDF รูปภาพ Word หรือ Excel ไม่เกิน 10 MB'))):null,status);
 }
 const block=(title,...kids)=>h('section','panel',h('h3','',title),...kids);
 function dealPanel(deal){return slot(()=>{
  if(!on())return null;const box=h('div','st-deal',h('p','muted small',T('Loading deposit and files…','กำลังโหลดมัดจำและไฟล์…')));
  const load=async()=>{let r;try{r=await dealInfo(deal.id);}catch(e){box.replaceChildren(h('p','form-error',say(e)),btn(T('Try again','ลองอีกครั้ง'),load));return;}
   const f=facts(r),used=f.deposit!==null||f.event_type||f.lost_reason,form=factsForm(deal,r,load),title=T('Deposit and event','มัดจำและประเภทงาน');
   box.replaceChildren(FULL.includes(String(deal.pipeline_id))||used||deal.stage_type==='lost'?block(title,form):h('details','st-fold',h('summary','',title),form),block(T('Files of this deal','ไฟล์ของดีลนี้'),filesBox(deal,r,load)),calendar(deal)||'');};
  load();return box;});}

 // ---- Google Calendar: opens the person's own calendar with the date filled in. Only the company, the number of people and the date go into the address.
 const dayAfter=iso=>{const d=new Date(iso+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+1);return d.toISOString().slice(0,10);},flat=s=>s.replace(/[-:]|\.\d{3}/g,'');
 const calendarUrl=(text,dates)=>'https://calendar.google.com/calendar/render?'+new URLSearchParams({action:'TEMPLATE',text,dates,ctz:'Asia/Bangkok'});
 const calendarLink=(label,url)=>{const a=h('a','btn',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';return a;};
 function calendar(d){if(!/^\d{4}-\d\d-\d\d$/.test(d.visit_date||''))return null;return h('p','',calendarLink(T('Put the visit in Google Calendar','ใส่วันเข้าชมในปฏิทิน Google'),calendarUrl(T('Aquaverse visit','เข้าชม Aquaverse')+(d.company?' · '+d.company:'')+(d.guests?' · '+d.guests+' '+T('people','คน'):''),flat(d.visit_date)+'/'+flat(dayAfter(d.visit_date)))));}
 // A follow-up with its own time is an appointment; the usual 10:00 is only a reminder.
 function appointment(t){const at=new Date(t?.due_at||''),hm=isNaN(at)?'':at.toLocaleTimeString('en-GB',{timeZone:'Asia/Bangkok',hour:'2-digit',minute:'2-digit'});if(!hm||hm==='10:00'||t.status!=='open'||at<Date.now())return null;
  const lead=crmLead(t.lead);return{label:short(at.toLocaleDateString('sv-SE',{timeZone:'Asia/Bangkok'}))+' '+hm,url:calendarUrl(T('Aquaverse appointment','นัดหมาย Aquaverse')+(lead?.company?' · '+lead.company:''),flat(at.toISOString())+'/'+flat(new Date(at.getTime()+36e5).toISOString()))};}

 // ---- "Where is it now?" for people who know HubSpot
 const PLACES=[
  ['Create deal + quote','สร้างดีลและ Quote','Quick order: customer, date, quantity, issue. Deal and quotation are made together.','"ออกใบด่วน" เลือกลูกค้า ใส่วันและจำนวน แล้วออกใบ ดีลกับใบเสนอราคาเกิดพร้อมกัน',()=>DAY().quickOrder(),'Open quick order','เปิดออกใบด่วน'],
  ['Edit a published quote','แก้ Quote ที่ Publish แล้ว','Open the quotation and press "Correct this quotation". Everything is filled in; the new one takes the place of the old one.','เปิดใบเสนอราคาแล้วกด "แก้ใบนี้" ค่าเดิมอยู่ครบ แก้เฉพาะจุดที่ผิด ใบใหม่จะใช้แทนใบเดิมให้เอง',()=>go('quotes'),'Open quotations','เปิดใบเสนอราคา'],
  ['Product library / line items','เลือกสินค้าจาก Product library','Click the item field. What you offered this customer before comes first, with the last unit price before discount.','คลิกช่อง "รายการ" รายการที่เคยเสนอให้ลูกค้ารายนี้ขึ้นก่อน พร้อมราคาล่าสุดก่อนส่วนลด',()=>DAY().quickOrder(),'Open quick order','เปิดออกใบด่วน'],
  ['Move a deal between stages','ลากดีลไปขั้นตอนอื่น','"Deals" opens the board of your pipeline. Choose the stage on the card, no need to open the deal.','หน้า "ดีล" เปิดเป็นบอร์ดของทีมคุณ เลือกขั้นตอนบนการ์ดได้เลย ไม่ต้องเปิดดีล',()=>go('deals'),'Open deals','เปิดดีล'],
  ['Deposit, event type, closed lost reason','มัดจำ ประเภทงาน เหตุผลที่ไม่ได้งาน','Open the deal: "Deposit and event". The lost reasons are the same ten.','เปิดดีล หัวข้อ "มัดจำและประเภทงาน" เหตุผลที่ไม่ได้งานเป็นชุดเดิม 10 ข้อ',()=>go('deals'),'Open deals','เปิดดีล'],
  ['Proforma invoice and attachments','แนบ Proforma invoice และไฟล์','Open the deal: "Files of this deal", then "+ Add a file".','เปิดดีล หัวข้อ "ไฟล์ของดีลนี้" แล้วกด "+ เพิ่มไฟล์"',()=>go('deals'),'Open deals','เปิดดีล'],
  ['Tasks','Tasks','"Today" shows what is due. "Done" also sets the next follow-up.','หน้า "งานวันนี้" แสดงงานที่ครบกำหนด กด "ทำแล้ว" แล้วตั้งงานถัดไปได้ในหน้าต่างเดียว',()=>go('tasks'),'Open follow-ups','เปิดงานติดตาม'],
  ['Log a call or a note','Log call / Note','"Record a call" on the page "Today" or on the customer.','กด "บันทึกการโทร" ในหน้า "งานวันนี้" หรือในหน้าลูกค้า',()=>global.AQSalesWorkspace.activity('','Phone'),'Record a call','บันทึกการโทร'],
  ['Meetings (Google Calendar)','Meetings (Google Calendar)','A follow-up with its own time offers "Add to Google Calendar". The visit date is on the deal.','ตั้งงานติดตามพร้อมเวลา แล้วกด "ใส่ในปฏิทิน Google" ส่วนวันเข้าชมอยู่ในหน้าดีล',()=>V4().taskForm(),'Add a follow-up','เพิ่มงานติดตาม'],
  ['Contact and company search','ค้นหา Contact / Company','"Find a customer". Old e-mails, quotations and notes of HubSpot are on the customer page.','กด "ค้นหาลูกค้า" อีเมล ใบเสนอราคา และโน้ตเดิมจาก HubSpot อยู่ในหน้าลูกค้า',()=>go('directory'),'Find a customer','ค้นหาลูกค้า'],
  ['Shared inbox (reservations@, info@)','กล่องอีเมลรวม (reservations@, info@)','Not in this CRM. The mails arrive in the company mailbox (Google); read and answer them there.','ไม่ได้อยู่ใน CRM นี้ อีเมลเข้าที่กล่องอีเมลของบริษัท (Google) อ่านและตอบที่นั่น',null],
  ['Reports and dashboard','Reports / Dashboard','"Today" shows visits, follow-ups and open quotations; the totals stand below.','หน้า "งานวันนี้" แสดงกรุ๊ปที่จะเข้า งานค้าง และใบที่รอคำตอบ ตัวเลขรวมอยู่ด้านล่าง',()=>go('overview'),'Open Today','เปิดงานวันนี้']];
 function help(){
  const d=h('dialog','crm-modal sd-order'),q=crmInput('st_help','','search'),list=h('div','');q.placeholder=T('For example: quote, deposit, file','เช่น quote มัดจำ ไฟล์');d.setAttribute('aria-label',T('Where is it now?','เคยทำใน HubSpot ตอนนี้อยู่ตรงไหน'));
  const draw=()=>{const k=low(q.value),r=PLACES.filter(p=>!k||low(p.slice(0,4).join(' ')).includes(k));list.replaceChildren(...(r.length?r.map(p=>h('div','activity-item sd-row',h('div','',h('strong','',T(p[0],p[1])),h('div','small',T(p[2],p[3]))),p[4]?btn(T(p[5],p[6]),()=>{d.close();p[4]();}):null)):[h('p','muted',T('Nothing found. Try another word.','ไม่พบ ลองคำอื่น'))]));};
  q.addEventListener('input',draw);d.append(h('div','between modal-title',h('h2','',T('Where is it now?','เคยทำใน HubSpot ตอนนี้อยู่ตรงไหน')),btn(T('Close','ปิด'),()=>d.close())),field('Search','ค้นหา',q),list);d.addEventListener('close',()=>d.remove(),{once:true});draw();document.body.append(d);d.showModal();q.focus();
 }
 // The server sorts quotations by document date only; within one day the last one made comes first.
 const newestFirst=rows=>rows.sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))||String(b.created_at||'').localeCompare(String(a.created_at||'')));
 const helpButton=()=>slot(()=>on()?btn(T('Where is it from HubSpot?','เคยทำใน HubSpot อยู่ตรงไหน'),help,'link-button'):null);

 // Bookings: the database never reopens a visited or cancelled one and takes one booking for each quotation. The form offers only what can be saved and says how to go on.
 function bookingState(existing,q,details){
  const now=existing?.status||'Confirmed',closed=now!=='Confirmed',all=[['Confirmed',T('Confirmed','ยืนยันแล้ว')],['Visited',T('Visited','เข้าใช้บริการแล้ว')],['Cancelled',T('Cancelled','ยกเลิก')]];
  const pick=crmSelect('status',all.filter(([s])=>closed?s===now:existing||s==='Confirmed'),now),box=field('Booking status','สถานะการจอง',pick),hint=h('p','muted small'),notes=[];hint.setAttribute('role','status');box.append(hint);
  pick.addEventListener('change',()=>{hint.textContent=pick.value==='Cancelled'?T('A cancelled booking cannot be reopened. If the customer only moves the visit, keep "Confirmed" and change the date.','ยกเลิกแล้วเปิดกลับไม่ได้ ถ้าลูกค้าแค่เลื่อนวัน ให้คง "ยืนยันแล้ว" แล้วเปลี่ยนวันที่แทน'):pick.value==='Visited'?T('After saving, the status can no longer be changed.','บันทึกแล้วจะเปลี่ยนสถานะอีกไม่ได้'):'';});
  if(now==='Cancelled'){for(const x of details)x.readOnly=true; // a new date here would look like a new booking
   notes.push(notice('This booking was cancelled and cannot be reopened. Only the payment status can still be corrected. To book again, make a new quotation: each quotation can be booked once.','การจองนี้ยกเลิกแล้ว เปิดกลับไม่ได้ แก้ได้เฉพาะสถานะชำระเงิน ถ้าจะจองใหม่ ให้ทำใบเสนอราคาใหม่ เพราะใบเสนอราคา 1 ใบจองได้ครั้งเดียว'),h('div','chips',btn(T('Repeat for a new visit','ทำใบใหม่จากใบนี้'),()=>crmQuote(q.lead,null,crmRepeatQuote(q)))));}
  else if(now==='Visited')notes.push(notice('The customer has already visited, so the status is final. Details such as payment can still be corrected.','ลูกค้าเข้าใช้บริการแล้ว เปลี่ยนสถานะไม่ได้ แต่ยังแก้รายละเอียด เช่น การชำระเงินได้'));
  return{box,notes};
 }
 const bookingLabel=b=>b.status==='Confirmed'?T('Edit / reschedule','แก้ไข / เปลี่ยนวัน'):T('Open booking','ดูการจอง');
 global.AQSalesTools=Object.freeze({VERSION,start,ready:on,customer,forget,attach,formLine,link,statusPill,answerButton,fixButton,preview,correct,join,linked,issued,withNote,bookingState,bookingLabel,LOST,dealInfo,saveLost,dealPanel,appointment,help,helpButton,newestFirst,say});
})(window);
