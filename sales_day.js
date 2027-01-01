'use strict';
/* Sales day: today's work, quick order, tick-off and quick stage change for a salesperson.
   Page only. Rights, prices, locks and owners are enforced by the database; this file never decides a price, VAT, owner or approval.
   Every write uses the existing server actions, with the record version and one key per step, so a repeat cannot create a second record. */
(function(global){
 const VERSION='1.2.0',V4=()=>global.AQV4Workspace;
 const read=(action,args={})=>api('action',{op:'v4',action,...args});
 const me=()=>session?.username||'',manager=()=>session?.role==='manager';
 const day=(n=0,from=crmToday())=>{const d=new Date(from+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
 const gap=(a,b)=>Math.round((Date.parse(b+'T12:00:00Z')-Date.parse(a+'T12:00:00Z'))/864e5);
 const nice=(iso,long=false)=>iso?new Date(iso+'T12:00:00Z').toLocaleDateString(lang==='th'?'th-TH':'en-GB',{timeZone:'UTC',weekday:long?'long':'short',day:'numeric',month:'short',...(long||iso.slice(0,4)!==new Date(Date.now()+252e5).toISOString().slice(0,4)?{year:'numeric'}:{})}):'—';
 const localDay=ts=>new Date(ts).toLocaleDateString('sv-SE',{timeZone:'Asia/Bangkok'}),localTime=ts=>new Date(ts).toLocaleTimeString('en-GB',{timeZone:'Asia/Bangkok',hour:'2-digit',minute:'2-digit'});
 const stamp=()=>localDay(Date.now())+'T'+localTime(Date.now())+':00+07:00';
 const clean=s=>String(s||'').toLowerCase().normalize('NFC').replace(/\s+/g,' ').trim();
 const store={get(k){try{return localStorage.getItem('aq_day_'+me()+'_'+k)||'';}catch{return'';}},set(k,v){try{localStorage.setItem('aq_day_'+me()+'_'+k,String(v));}catch{}}};
 const say=e=>{const m=String(e?.message||e||'');return /timed out|connection failed|Failed to fetch/i.test(m)?T('The connection was interrupted. Press again; nothing is saved twice.','การเชื่อมต่อสะดุด กดอีกครั้งได้ ระบบไม่บันทึกซ้ำ'):/session (changed|rejected)/i.test(m)?T('Please sign in again.','กรุณาเข้าสู่ระบบอีกครั้ง'):/Customer workspace unavailable|A case exists/.test(m)?T('Another salesperson looks after this customer. A manager has to add you as co-caretaker first.','ลูกค้ารายนี้มีเซลส์คนอื่นดูแลอยู่ ต้องให้ผู้จัดการเพิ่มคุณเป็นผู้ดูแลร่วมก่อน'):/version|changed|Refresh/i.test(m)?T('Someone changed this record a moment ago. Close this window, open it again and check.','มีคนแก้รายการนี้ไปเมื่อครู่ ปิดหน้าต่างแล้วเปิดใหม่เพื่อตรวจอีกครั้ง'):m;};

 // ---- small shared pieces
 function toast(text,action){
  let box=$('sd-toast');if(!box){box=h('div','sd-toast');box.id='sd-toast';box.setAttribute('role','status');document.body.append(box);}
  const host=[...document.querySelectorAll('dialog[open]')].pop()||document.body;if(box.parentNode!==host)host.append(box);
  const last=box.lastElementChild;if(!action&&last?.children.length===1&&last.textContent===text)last.remove(); // the same message again: one line, with its full time
  const line=h('div','sd-toast-line',h('span','',text),action?btn(action[0],()=>{line.remove();action[1]();},'btn'):null);box.append(line);setTimeout(()=>line.remove(),action?9000:4200);
 }
 let place=null;
 function keepPlace(){ // after a save the page is drawn again; go back to where the person was
  const y=scrollY;if(y<80)return;clearInterval(place);let left=30;const stop=()=>{clearInterval(place);removeEventListener('wheel',stop);removeEventListener('touchstart',stop);removeEventListener('keydown',stop);};
  addEventListener('wheel',stop,{once:true,passive:true});addEventListener('touchstart',stop,{once:true,passive:true});addEventListener('keydown',stop,{once:true});
  place=setInterval(()=>{if(--left<0)return stop();if(document.documentElement.scrollHeight-innerHeight>=y&&Math.abs(scrollY-y)>40){scrollTo(0,y);stop();}},100);
 }
 const QUIET=['training','tutorial_save','saved_view_save','quote_link_create'];
 function saved(action){if(QUIET.includes(action))return;keepPlace();toast(T('Saved','บันทึกแล้ว'));}
 function open(title,cls=''){
  const prior=document.activeElement,d=h('dialog','crm-modal '+cls),body=h('form','crm-form'),status=h('p','form-error');d.setAttribute('aria-label',title);status.setAttribute('role','alert');let busy=false,gone=false;const after=[];
  const tidy=()=>{if(gone)return;gone=true;const t=$('sd-toast');if(t&&d.contains(t))document.body.append(t);d.remove();if(prior?.isConnected)prior.focus();for(const f of after)f();},shut=()=>{d.close();tidy();},close=()=>{if(!busy)shut();};d.append(h('div','between modal-title',h('h2','',title),btn(T('Close','ปิด'),close)),body);
  d.addEventListener('cancel',e=>{if(busy)e.preventDefault();});d.addEventListener('close',tidy,{once:true});
  document.body.append(d);d.showModal();
  return{d,body,status,close,closed:f=>after.push(f),finish(){busy=false;shut();},busy:v=>{busy=v;for(const b of d.querySelectorAll('button'))b.disabled=v;}};
 }
 // One key per step: the same content keeps its key, so pressing the button again repeats nothing that already worked.
 function steps(){const keys={},done={};return async(name,payload,run)=>{const sig=JSON.stringify(payload);if(done[name]?.sig===sig)return done[name].result;if(keys[name]?.sig!==sig)keys[name]={sig,id:requestId()};const result=await run({...payload,request_id:keys[name].id});done[name]={sig,result};return result;};}
 const chips=(items,pick)=>h('div','sd-chips',...items.map(([label,value])=>{const b=btn(label,()=>pick(value,b),'btn sd-chip');b.dataset.value=value;return b;}));
 const mark=(row,value)=>{for(const b of row.querySelectorAll('.sd-chip')){const on=b.dataset.value===String(value);b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));}};

 // ---- pipelines
 const stageOf=id=>{for(const p of V4().pipelines())for(const s of p.stages||[])if(String(s.id)===String(id))return{...s,pipeline:p};return null;};
 const kind=d=>stageOf(d.stage_id)?.stage_type||d.stage_type||'open';
 const homePipeline=()=>{const id=store.get('pipeline');return V4().pipelines().some(p=>String(p.id)===id)?id:'';};
 function rememberPipeline(id){if(id)store.set('pipeline',id);}
 function learnPipeline(deals){if(homePipeline()||!deals.length)return;const c={};for(const d of deals)c[d.pipeline_id]=(c[d.pipeline_id]||0)+1;rememberPipeline(Object.entries(c).sort((a,b)=>b[1]-a[1])[0][0]);}

 // ---- filter box: folded until it is used
 let unfolded=false;
 function fold(box){
  if(!box?.childNodes.length)return box;const names=AQTrue.used(V4().filters());
  const d=h('details','sd-fold',h('summary','',h('span','',T('Filters','ตัวกรอง')),names.length?pill(names.join(' · '),'held'):h('span','muted small',T('none in use','ยังไม่ได้ใช้'))),box);
  d.open=unfolded;d.addEventListener('toggle',()=>{unfolded=d.open;});return names.length?h('div','sd-filterbar',d,btn(T('Clear filters','ล้างตัวกรอง'),()=>V4().clearFilters())):d;
 }

 // ---- today
 // On a shared customer a colleague's deals, quotations and tasks are visible (who visits) but are not this person's work to do.
 const own=d=>d.can_edit!==false,colleague=(lead,owner)=>AQTeam.locked(lead)||!manager()&&owner!==me()&&(AQShared.viewer(lead)||AQShared.isMember(lead,owner)),named=d=>manager()||!own(d)?d.owner_name||(AQTeam.on()?T('No salesperson yet','ยังไม่มีผู้ดูแล'):''):'';
 let who='';
 async function pages(action,args,max=5){const first=await read(action,{...args,page:1,page_size:100});let items=first.items||[];const all=Number(first.pages||1),last=Math.min(all,max);for(let p=2;p<=last;p++)items=items.concat((await read(action,{...args,page:p,page_size:100})).items||[]);return{items,total:Number(first.total??items.length),counts:first.stage_counts||[],cut:all>max};}
 async function openDeals(owner){
  const first=await pages('deals',{...AQTeam.own(),filters:owner},1);if(!first.cut)return{all:first.items,items:first.items.filter(d=>kind(d)==='open')};
  const wanted=first.counts.filter(c=>stageOf(c.stage_id)?.stage_type==='open'&&Number(c.count)>0),got=await Promise.all(wanted.map(c=>pages('deals',{...AQTeam.own(),filters:{...owner,stage_id:String(c.stage_id)}},3)));return{all:first.items,items:got.flatMap(x=>x.items)};
 }
 async function today(){
  const now=crmToday(),owner=who?{owner:who}:{},mine=x=>!who||x===who;
  const [visits,tasks,deals]=await Promise.all([pages('deals',{filters:{...owner,date_from:now,date_to:day(7)}}),pages('tasks',{...AQTeam.own(),filters:{...owner,status:'open'}},3),openDeals(owner)]);
  const todo=tasks.items.filter(t=>!colleague(t.lead,t.owner)),mineOpen=deals.items.filter(own),live=new Set(deals.items.map(d=>d.id)),taskDeal=new Set(todo.map(t=>t.deal_id).filter(Boolean)),taskLead=new Set(todo.map(t=>t.lead));
  return{now,visits:visits.items.filter(d=>kind(d)!=='lost').sort((a,b)=>a.visit_date.localeCompare(b.visit_date)||a.name.localeCompare(b.name)),visitsCut:visits.cut,
   late:todo.filter(t=>Date.parse(t.due_at)<Date.now()&&localDay(t.due_at)<now),dueToday:todo.filter(t=>localDay(t.due_at)===now),soon:todo.filter(t=>localDay(t.due_at)>now&&localDay(t.due_at)<=day(7)),tasksCut:tasks.cut,
   follow:crmDemo.leads.filter(l=>l.followup&&l.followup<=now&&mine(l.owner)&&!AQShared.viewer(l.id)).sort((a,b)=>a.followup.localeCompare(b.followup)),
   waiting:crmDemo.quotes.filter(q=>q.issued_at&&q.status==='Pending'&&!AQShared.quoteLocked(q)&&(q.deal_id?live.has(q.deal_id):mine(crmLead(q.lead)?.owner))).sort((a,b)=>String(a.issued_at).localeCompare(String(b.issued_at))),
   past:mineOpen.filter(d=>d.visit_date&&d.visit_date<now),noDate:mineOpen.filter(d=>!d.visit_date),open:deals.items,all:deals.all.filter(own),
   noNext:mineOpen.filter(d=>!(d.visit_date&&d.visit_date<now)&&!taskDeal.has(d.id)&&!taskLead.has(d.case_id)&&!(d.followup&&d.followup>=now)).sort((a,b)=>String(a.visit_date||'9').localeCompare(String(b.visit_date||'9')))};
 }
 const people=d=>AQTrue.people(d);
 const orderNote=d=>{const q=AQTeam.all('quotes').find(q=>q.deal_id===d.id);return q?[q.number,String(q.details?.comments||'').replace(/\s*\n\s*/g,' · ')].filter(Boolean).join(' · ').slice(0,220):'';};
 function visitText(date,rows){return[T('Visits ','เข้าชม ')+nice(date,true)+' · '+n(rows.length)+' '+T('groups','กรุ๊ป')+' · '+n(rows.reduce((s,d)=>s+Number(d.guests||0),0))+' '+T('people','คน'),...rows.map((d,i)=>(i+1)+') '+[d.name,people(d),d.stage_label,orderNote(d),d.owner_name].filter(Boolean).join(' · '))].join('\n');}
 function visitRow(d){return h('div','activity-item sd-row',h('div','',btn(d.name||d.company||'—',()=>V4().openDeal(d.id),'link-button sd-name'),h('div','muted small',[people(d),d.amount?crmMoney(d.amount):'',named(d)].filter(Boolean).join(' · ')),AQTrue.warn(d),orderNote(d)?h('div','small',orderNote(d)):null),pill(d.stage_label||'—',kind(d)==='won'?'present':''));}
 function visitDay(date,rows,title){return h('div','sd-day',h('div','between',h('h3','',title+' · '+nice(date)),h('div','chips',h('strong','',n(rows.length)+' '+T('groups','กรุ๊ป')+' · '+n(rows.reduce((s,d)=>s+Number(d.guests||0),0))+' '+T('people','คน')),rows.length?btn(T('Copy list','คัดลอกรายการ'),async()=>{try{await navigator.clipboard.writeText(visitText(date,rows));toast(T('List copied. Paste it in LINE or e-mail.','คัดลอกแล้ว วางใน LINE หรืออีเมลได้เลย'));}catch{alert(visitText(date,rows));}}):null)),...(rows.length?rows.map(visitRow):[h('p','muted small',T('No visits recorded for this day.','ยังไม่มีรายการเข้าชมของวันนี้'))]));}
 function dueRow({title,sub,late,done,go:openIt}){return h('div','activity-item sd-row',h('div','',h('strong','',title),h('div','small '+(late?'form-error':'muted'),sub)),h('div','chips',btn(T('Done','ทำแล้ว'),done,'btn primary'),btn(T('Open','เปิด'),openIt)));}
 const taskRow=(t,late,reload)=>dueRow({title:t.title,late,sub:[t.case_name,late?T('overdue since ','เกินกำหนดตั้งแต่ ')+nice(localDay(t.due_at)):T('today ','วันนี้ ')+localTime(t.due_at),manager()?t.owner_name:''].filter(Boolean).join(' · '),done:()=>finish(t,reload),go:()=>t.deal_id?V4().openDeal(t.deal_id):crmOpenCase(t.lead)});
 const followRow=l=>dueRow({title:l.next||T('Follow up','ติดตามลูกค้า'),late:l.followup<crmToday(),sub:[l.name,T('from the call note, due ','จากบันทึกการติดต่อ ครบ ')+nice(l.followup),manager()?ownerName(l.owner):''].filter(Boolean).join(' · '),done:()=>AQSalesWorkspace.activity(l.id,'Phone'),go:()=>crmOpenCase(l.id)});
 function list(rows,draw,limit=6){const box=h('div',''),show=k=>{box.replaceChildren(...rows.slice(0,k).map(draw),rows.length>k?btn(T('Show all ','แสดงทั้งหมด ')+n(rows.length),()=>show(rows.length),'link-button'):'');};show(limit);return box;}
 const tile=(label,value,sub,target,warn)=>{const b=btn('',()=>$(target)?.scrollIntoView({behavior:'smooth',block:'start'}),'sd-tile'+(warn?' warn':''));b.append(h('span','small muted',label),h('strong','',value),h('span','small muted',sub));return b;};
 const part=(id,title,...kids)=>{const s=h('section','panel sd-part',h('h2','',title),...kids);s.id=id;return s;};
 function byStage(deals){const map=new Map();for(const d of deals){const k=d.stage_id,x=map.get(k)||{label:d.stage_label,pipe:d.pipeline_label,order:Number(stageOf(k)?.display_order||0),count:0,sum:0};x.count++;x.sum+=Number(d.amount||0);map.set(k,x);}return[...map.values()].sort((a,b)=>String(a.pipe).localeCompare(String(b.pipe))||a.order-b.order);}
 async function startPage(out,fresh,overview,id,account){
  const box=h('div','sd-today',h('div','loading',T('Loading today…','กำลังโหลดงานวันนี้…'))),totals=h('section','sd-totals'),live=()=>box.isConnected&&fresh();let run=0;
  // Asked for after today's list, so that the list never waits for it. A new set replaces the old one when it is complete.
  const count=async()=>{const mine=++run,next=h('div','');next.hidden=true;if(!totals.childElementCount)totals.append(h('div','loading',T('Loading totals…','กำลังโหลดตัวเลขรวม…')));totals.append(next);try{await overview(next,id,account);}catch(e){next.replaceChildren(notice(T('Could not load the totals: ','โหลดตัวเลขรวมไม่ได้: ')+e.message,T('Could not load the totals: ','โหลดตัวเลขรวมไม่ได้: ')+e.message,true),btn(T('Try again','ลองอีกครั้ง'),count));}if(mine!==run||!live()){next.remove();return;}next.hidden=false;totals.replaceChildren(next);};
  out.append(box,totals);await startToday(box,live,count);if(live())await count();
 }
 async function startToday(box,fresh,after){
  let x;try{x=await today();}catch(e){if(fresh())box.replaceChildren(notice(T('Could not load today: ','โหลดงานวันนี้ไม่ได้: ')+e.message,T('Could not load today: ','โหลดงานวันนี้ไม่ได้: ')+e.message,true),btn(T('Try again','ลองอีกครั้ง'),()=>startToday(box,fresh,after)));return;}
  if(!fresh())return;learnPipeline(manager()?[]:x.all);const reload=()=>{after?.();return startToday(box,fresh,after);},t0=x.visits.filter(d=>d.visit_date===x.now),t1=x.visits.filter(d=>d.visit_date===day(1)),rest=x.visits.filter(d=>d.visit_date>day(1)),due=x.late.length+x.dueToday.length+x.follow.length,sum=r=>r.reduce((s,d)=>s+Number(d.guests||0),0);
  const heading=h('div','heading sd-heading',h('div','',h('h1','',T('Today','งานวันนี้')),h('p','',nice(x.now,true))),h('div','chips',manager()?select([['',T('Whole team','ทั้งทีม')],...staff.filter(s=>s.active!==false).map(s=>[s.username,s.display_name])],who,v=>{who=v;reload();}):null,btn(T('Quick order','ออกใบด่วน'),()=>quickOrder(),'btn primary'),btn(T('Record a call','บันทึกการโทร'),()=>AQSalesWorkspace.activity('','Phone')),btn(T('+ Follow-up','+ งานติดตาม'),()=>V4().taskForm()),btn(T('Find a customer','ค้นหาลูกค้า'),()=>go('directory')),AQSalesTools.helpButton()));
  box.replaceChildren(global.AQBoss?.panel(x,{pages,kind,stageOf,who,open:id=>V4().openDeal(id)})||'',heading,global.AQBoss?.none(x.all.length)||'',h('div','sd-tiles',
    tile(T('Visits today','เข้าชมวันนี้'),n(t0.length),n(sum(t0))+' '+T('people','คน'),'sd-visits'),tile(T('Visits tomorrow','เข้าชมพรุ่งนี้'),n(t1.length),n(sum(t1))+' '+T('people','คน'),'sd-visits'),
    tile(T('To follow up','ต้องติดตาม'),n(due),x.late.length?n(x.late.length)+' '+T('overdue','เกินกำหนด'):T('none overdue','ไม่มีเกินกำหนด'),'sd-due',x.late.length>0),tile(T('Waiting for an answer','ใบเสนอราคารอคำตอบ'),n(x.waiting.length),crmMoney(x.waiting.reduce((s,q)=>s+Number(q.totals?.total||0),0)),'sd-waiting'),
    tile(T('No next step','ดีลไม่มีงานถัดไป'),n(x.noNext.length),T('open deals','ดีลที่เปิดอยู่'),'sd-next',x.noNext.length>0)),
   h('div','sd-columns',
    part('sd-visits',T('Who visits','ใครจะเข้าชม'),visitDay(x.now,t0,T('Today','วันนี้')),visitDay(day(1),t1,T('Tomorrow','พรุ่งนี้')),rest.length?h('div','sd-day',h('h3','',T('Next days','วันถัดไป')),list(rest,d=>h('div','activity-item sd-row',h('div','',btn(d.name||'—',()=>V4().openDeal(d.id),'link-button sd-name'),h('div','muted small',nice(d.visit_date)+' · '+people(d)+(named(d)?' · '+named(d):'')),AQTrue.warn(d)),pill(d.stage_label||'—',kind(d)==='won'?'present':'')),5)):null,x.visitsCut?h('p','muted small',T('Only the first 500 visits are shown.','แสดงเฉพาะ 500 รายการแรก')):null,
      // Without this line an empty list would look like "nobody comes": many deals carry the date only in their name.
      x.noDate.length?h('details','sd-nodate',h('summary','',n(x.noDate.length)+' '+T('open deals have no visit date, so they are not in this list','ดีลที่เปิดอยู่ยังไม่ใส่วันเข้าชม จึงไม่อยู่ในรายการนี้')),list(AQTrue.byNamedDate(x.noDate),d=>h('div','activity-item sd-row',h('div','',btn(d.name||'—',()=>V4().openDeal(d.id),'link-button sd-name'),h('div','muted small',[AQTrue.visit(d),d.stage_label,manager()?d.owner_name:''].filter(Boolean).join(' · '))),btn(T('Add date','ใส่วัน'),()=>V4().openDeal(d.id))),6)):null,h('p','muted small',T('From the visit date in each deal. It does not confirm payment or a booking.','อ่านจากวันเข้าชมในดีล ไม่ใช่การยืนยันเงินหรือการจอง')),manager()?'':AQTrue.visitsNote()),
    h('div','sd-stack',
     part('sd-due',T('To follow up today','ต้องติดตามวันนี้'),due?list([...x.late.map(t=>()=>taskRow(t,true,reload)),...x.follow.map(l=>()=>followRow(l)),...x.dueToday.map(t=>()=>taskRow(t,false,reload))],f=>f(),7):h('p','muted',T('Nothing is due. Well done.','ไม่มีงานค้าง เยี่ยมมาก')),x.soon.length?btn(n(x.soon.length)+' '+T('more in the next 7 days','งานใน 7 วันข้างหน้า'),()=>go('tasks'),'link-button'):null),
     part('sd-waiting',T('Quotations waiting for an answer','ใบเสนอราคารอคำตอบ'),x.waiting.length?list(x.waiting,q=>{const d=gap(localDay(q.issued_at),x.now),old=q.details?.valid_until&&q.details.valid_until<x.now;return h('div','activity-item sd-row',h('div','',btn((q.number||'')+' · '+q.recipient,()=>crmQuotePreview(q),'link-button sd-name'),h('div','small '+(old?'form-error':'muted'),[crmMoney(q.totals?.total),d?T('sent ','ส่งแล้ว ')+n(d)+T(' days ago',' วัน'):T('sent today','ส่งวันนี้'),old?T('validity has ended','หมดอายุแล้ว'):''].filter(Boolean).join(' · '))),h('div','chips',btn(T('Answer','ผลตอบรับ'),()=>AQSalesWorkspace.quoteStatus(q)),btn(T('Call note','บันทึกโทร'),()=>AQSalesWorkspace.activity(q.lead,'Phone'))));}):h('p','muted',T('No issued quotation is waiting.','ไม่มีใบเสนอราคาที่รอคำตอบ')),AQTrue.quotesNote()),
     part('sd-next',T('Open deals without a next step','ดีลที่ยังไม่มีงานถัดไป'),x.past.length?h('div','sd-past',h('p','aq-issue-warning',n(x.past.length)+' '+T('open deals are past the visit date in the record. Open the deal to correct the date, or choose its final stage.','ดีลยังเปิดอยู่ทั้งที่เลยวันเข้าชมในระบบแล้ว ถ้าวันผิดให้เปิดดีลแล้วแก้วัน ถ้าจบแล้วให้เลือกขั้นตอนสุดท้าย')),list(x.past,d=>h('div','activity-item sd-row',h('div','',btn(d.name||'—',()=>V4().openDeal(d.id),'link-button sd-name'),h('div','muted small',[nice(d.visit_date),d.company,manager()?d.owner_name:''].filter(Boolean).join(' · '))),stageMenu(d,reload)),4)):null,
      x.noNext.length?list(x.noNext,d=>h('div','activity-item sd-row',h('div','',btn(d.name||'—',()=>V4().openDeal(d.id),'link-button sd-name'),h('div','muted small',[d.stage_label,d.visit_date?T('visit ','เข้าชม ')+nice(d.visit_date):'',manager()?d.owner_name:''].filter(Boolean).join(' · '))),btn(T('Set next step','ตั้งงานถัดไป'),()=>V4().taskForm(null,d.case_id,d.id))),6):h('p','muted',T('Every open deal has a next step.','ทุกดีลมีงานถัดไปแล้ว'))),
     manager()&&!global.AQBoss&&x.open.length?part('sd-stages',T('Open deals by stage','ดีลที่เปิดอยู่แยกตามขั้นตอน'),...byStage(x.open).map(s=>h('div','between activity-item',h('div','',h('strong','',s.label),h('div','muted small',s.pipe)),h('div','sd-num',h('strong','',crmMoney(s.sum)),h('div','muted small',n(s.count)+' '+T('deals','ดีล')))))):null)));
 }

 // ---- tick off a follow-up and set the next one in the same window
 const DUE=[[1,'Tomorrow','พรุ่งนี้'],[3,'3 days','3 วัน'],[7,'1 week','1 สัปดาห์'],[14,'2 weeks','2 สัปดาห์'],[30,'1 month','1 เดือน']];
 function finish(task,after){
  if(!V4().realActionAllowed())return;const w=open(T('Follow-up done','ทำงานติดตามเสร็จแล้ว'),'sd-small'),step=steps();
  const channel=crmSelect('channel',[['Phone',T('Call','โทร')],['LINE','LINE'],['Email',T('E-mail','อีเมล')],['Meeting',T('Meeting','นัดพบ')],['Other',T('Other','อื่น ๆ')]],'Phone'),note=crmInput('note','','textarea'),next=crmInput('next',''),date=crmInput('date','','date');
  next.maxLength=300;next.placeholder=T('For example: call again about the date','เช่น โทรถามวันเข้าชมอีกครั้ง');date.min=crmToday();
  const row=chips([...DUE.map(([k,en,th])=>[T(en,th),day(k)]),[T('No next step','ไม่มีงานถัดไป'),'']],v=>{date.value=v;mark(row,v);if(!v)next.value='';else if(!next.value)next.focus();});date.addEventListener('input',()=>mark(row,date.value));
  const save=h('button','btn primary',T('Save','บันทึก'));save.type='submit';
  w.body.append(h('p','',h('strong','',task.title),h('br'),h('span','muted small',task.case_name||'')),field('What happened? (optional)','คุยแล้วเป็นอย่างไร (ไม่บังคับ)',note),field('Channel','ช่องทาง',channel),h('h3','',T('Next step','งานถัดไป')),row,h('div','crm-form-grid',field('What to do','สิ่งที่จะทำ',next),field('Date','วันที่',date)),w.status,h('div','modal-actions',save));
  w.body.addEventListener('submit',async e=>{e.preventDefault();w.status.textContent='';if(!!next.value.trim()!==!!date.value){w.status.textContent=T('Fill in both the next step and its date, or choose "No next step".','ใส่ทั้งงานถัดไปและวันที่ หรือเลือก "ไม่มีงานถัดไป"');return;}
   w.busy(true);try{
    if(note.value.trim())await step('note',{op:'sales_activity_add',lead:task.lead,channel:channel.value,direction:'Outbound',outcome:'contacted',happened_at:stamp0,responsible_id:me(),text:task.title+': '+note.value.trim()},commitAction);
    if(next.value.trim())await step('next',{action:'task_save',lead:task.lead,deal_id:task.deal_id||undefined,title:next.value.trim(),due_at:date.value+'T10:00:00+07:00',priority:'normal',status:'open'},({action,...b})=>V4().change(action,b));
    await step('done',{action:'task_save',id:task.id,version:task.version,lead:task.lead,deal_id:task.deal_id||undefined,title:task.title,due_at:task.due_at,priority:task.priority,status:'done',owner:task.owner},({action,...b})=>V4().change(action,b));
    w.finish();after?.();
   }catch(x){w.busy(false);w.status.textContent=say(x);}});
  const stamp0=stamp();
 }

 // ---- change of stage from a list, with the reason when a deal is lost
 const LOST=()=>AQSalesTools.LOST;
 function stageMenu(d,after){
  const p=V4().pipelines().find(p=>String(p.id)===String(d.pipeline_id));if(!p||d.can_edit===false)return pill(d.stage_label||'—');
  const s=crmSelect('stage',(p.stages||[]).map(x=>[String(x.id),x.label]),String(d.stage_id));s.className='sd-stage';s.setAttribute('aria-label',T('Stage of ','ขั้นตอนของ ')+d.name);
  s.addEventListener('change',async()=>{const to=s.value;s.disabled=true;try{if(!await move(d,to,after))s.value=String(d.stage_id);}catch(e){s.value=String(d.stage_id);alert(say(e));}finally{s.disabled=false;}});return s;
 }
 const setStage=(d,to)=>V4().change('deal_stage',{id:d.id,pipeline_id:String(d.pipeline_id),stage_id:to,version:d.version});
 async function move(d,to,after){
  if(!V4().realActionAllowed())return false;const from=String(d.stage_id),s=stageOf(to);if(!s||to===from)return false;
  if(s.stage_type==='lost')return lost(d,to,after);
  if(s.stage_type==='won'&&!await ask(T('Move to ','ย้ายไป ')+s.label+'?',[[T('Deal','ดีล'),d.name],[T('Amount','มูลค่า'),crmMoney(d.amount)],[T('Visit date','วันเข้าชม'),d.visit_date?nice(d.visit_date):T('not filled in','ยังไม่ระบุ')]],T('This does not confirm payment or a booking.','ขั้นตอนนี้ไม่ใช่การยืนยันเงินหรือการจอง'),T('Move','ย้าย')))return false;
  const r=await setStage(d,to);toast(d.name+' → '+s.label,[T('Undo','เลิกทำ'),async()=>{try{await setStage(r.deal,from);after?.();}catch(e){alert(say(e));}}]);after?.();return true;
 }
 function ask(title,rows,foot,label){return new Promise(done=>{const w=open(title,'sd-small');let yes=false;const b=h('button','btn primary',label);b.type='submit';w.body.append(h('div','detail-grid',...rows.map(([k,v])=>cell(k,k,v))),h('p','muted small',foot),h('div','modal-actions',b));w.body.addEventListener('submit',e=>{e.preventDefault();yes=true;w.finish();});w.closed(()=>done(yes));b.focus();});}
 // The reason has its own field on the deal. Without the sales tools it is kept as a note on the customer, with a fixed code at the end.
 function lost(d,to,after,already=false){return new Promise(done=>{
  const w=open(T('Why was this deal lost?','ทำไมถึงไม่ได้งานนี้'),'sd-small'),step=steps(),reason=crmSelect('reason',[['',T('Choose','เลือก')],...LOST().map(([k,en,th])=>[k,T(en,th)])],''),detail=crmInput('detail',''),info=AQSalesTools.ready()?AQSalesTools.dealInfo(d.id):null,again=crmInput('again','','date'),when=stamp();let ok=false;info?.catch(()=>{});
  reason.required=true;detail.maxLength=300;detail.placeholder=T('For example: which place, which budget','เช่น เลือกที่ไหน งบเท่าไร');again.min=day(1);const save=h('button','btn primary',T('Save','บันทึก'));save.type='submit';
  w.body.append(h('p','',h('strong','',d.name)),field('Reason','เหตุผล',reason),field('Details','รายละเอียด',detail),field('Ask again on (optional)','ถามอีกครั้งวันที่ (ไม่บังคับ)',again),h('p','muted small',T('The date creates a follow-up for you.','ถ้าใส่วันที่ ระบบจะสร้างงานติดตามให้')),w.status,h('div','modal-actions',save));
  w.body.addEventListener('submit',async e=>{e.preventDefault();w.status.textContent='';w.busy(true);try{const r=LOST().find(x=>x[0]===reason.value);
    if(!already)await step('stage',{to},()=>setStage(d,to));
    if(info)await step('why',{reason:reason.value,detail:detail.value.trim()},b=>AQSalesTools.saveLost(d.id,info,b.reason,b.detail,b.request_id));
    else await step('why',{op:'sales_activity_add',lead:d.case_id,channel:'Other',direction:'Internal',outcome:'note',happened_at:when,responsible_id:me(),text:'ไม่ได้งาน (Closed lost) · '+r[2]+(detail.value.trim()?' · '+detail.value.trim():'')+' · ดีล: '+d.name+' [lost:'+r[0]+']'},commitAction);
    if(again.value)await step('again',{lead:d.case_id,deal_id:d.id,title:T('Ask again: ','ถามอีกครั้ง: ')+d.name.slice(0,300),due_at:again.value+'T10:00:00+07:00',priority:'normal',status:'open'},b=>V4().change('task_save',b));
    ok=true;w.finish();after?.();}catch(x){w.busy(false);w.status.textContent=say(x);}});
  w.closed(()=>done(ok));});}
 function afterDeal(action,args,result,before){if(action==='task_save'&&result?.task&&AQSalesTools.ready()){const a=AQSalesTools.appointment(result.task);if(a)toast(T('Appointment ','นัดหมาย ')+a.label,[T('Add to Google Calendar','ใส่ในปฏิทิน Google'),()=>global.open(a.url,'_blank','noopener,noreferrer')]);return;}
  if(action!=='deal_save'||!result?.deal)return;rememberPipeline(String(result.deal.pipeline_id));if(kind(result.deal)==='lost'&&String(before||'')!==String(result.deal.stage_id))setTimeout(()=>lost(result.deal,'',()=>render(),true),0);}

 // ---- quick order: one window for the daily agent and hotel orders
 const PAY=[['Pay at counter','จ่ายที่เคาน์เตอร์'],['Bank transfer','โอนเงิน'],['QR payment','จ่ายด้วย QR'],['Credit (AR)','เครดิต (AR)'],['Monthly invoice','วางบิลรายเดือน'],['Deduct from deposit','ตัดจากมัดจำ'],['Bank block','Bank block'],['Other','อื่น ๆ']];
 // How the team records these orders today (HubSpot, 12 months to 22 Dec 2026): Agent 5,539 of 5,599 and Hotel 118 of 119 start as "Closed won"; Corporate and School start open.
 const ORDER_PIPE='68810941',WON_AT_ONCE=['68810941','66200270'];
 const lastQuote=id=>crmDemo.quotes.filter(q=>q.lead===id).sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at)))[0]||null;
 async function hubspotLast(lead){ // only when co-caretakers and HubSpot repeats are installed
  if(!lead?.company_key||!AQShared.historyButton(lead))return null;const l=await read('history_list',{object_type:'quotes',filters:{company_key:lead.company_key},page:1,page_size:1});if(!l.items?.length)return null;const r=await read('quote_repeat_source',{id:l.items[0].id});
  return{from:'HubSpot '+r.reference,date:r.date,lines:r.lines.map(z=>({description:z.description,rate:z.rate??'',discount_pct:z.discount_pct||0,last:z.qty})),terms:r.terms||''};
 }
 // The comments of a quick order, taken apart again: what the form wrote goes back into its own fields, everything else is the note.
 const readComments=text=>{const o={voucher:'',guest:'',pay:''},rest=[];for(const l of String(text||'').split('\n')){const m=l.match(/^(Voucher no\.|Guest|Payment): (.+)$/),k=m&&{'Voucher no.':'voucher',Guest:'guest',Payment:'pay'}[m[1]];if(k&&!o[k]&&(k!=='pay'||PAY.some(p=>p[0]===m[2].trim())))o[k]=m[2].trim();else rest.push(l);}return{...o,note:rest.join('\n').trim()};};
 const care=l=>AQShared.viewer(l.id)?T('shared with ','ดูแลร่วมกับ ')+ownerName(l.owner):T('your customer','ลูกค้าของคุณ');
 function customerPicker(pick){
  const q=crmInput('sd_customer','','search'),out=h('div','sd-options');q.placeholder=T('Company or customer name','ชื่อบริษัทหรือลูกค้า');q.autocomplete='off';let seq=0,timer;
  const row=(name,sub,cb)=>{const b=btn('',cb,'sd-option');b.append(h('strong','',name),h('span','muted small',sub));return b;};
  const own=()=>{const k=clean(q.value);return crmDemo.leads.filter(l=>!k||clean(l.name+' '+(l.company||'')).includes(k)).slice(0,7);};
  function draw(more=[]){const mine=own(),keys=new Set(crmDemo.leads.map(l=>l.company_key).filter(Boolean));out.replaceChildren(...mine.map(l=>row(l.company||l.name,l.company&&l.company!==l.name?l.name:care(l),()=>pick({lead:l.id,company_key:l.company_key,contact_id:l.contact_id,name:l.name,company:l.company||l.name,address:l.address||''}))),...more.filter(c=>!keys.has(c.key)).map(c=>AQTeam.taken(c.key)?row(c.name,AQTeam.who(AQTeam.taken(c.key))+T(' · view only',' · ดูได้อย่างเดียว'),()=>AQTeam.stop(AQTeam.taken(c.key).id)):row(c.name,[c.where,c.owner?T('HubSpot owner: ','ผู้ดูแลใน HubSpot: ')+c.owner:T('from the company list','จากรายชื่อบริษัท')].filter(Boolean).join(' · '),()=>pick({lead:'',company_key:c.key,name:c.name,company:c.name,address:''}))),!mine.length&&!more.length&&clean(q.value).length>1?h('p','muted small',T('Nothing found yet. Type at least 3 letters.','ยังไม่พบ ลองพิมพ์อย่างน้อย 3 ตัวอักษร')):'');}
  q.addEventListener('input',()=>{draw();clearTimeout(timer);const run=++seq;if(clean(q.value).length<3)return;timer=setTimeout(async()=>{try{const r=await api('directory',{q:q.value.trim(),page:1,page_size:12,sort:'name'});if(run!==seq||!q.isConnected)return;draw((r.items||[]).filter(c=>c.company?.key).map(c=>{const x=c.company.crm||{},p=c.contacts?.[0]||{},real=String(x.company_name||'').replace(/^[-–\s]+$/,'');return{key:c.company.key,name:real||[p.name,p.email].filter(Boolean).join(' · ')||c.company.key,owner:x.owner||p.owner||'',where:[x.city,x.country].filter(Boolean).join(', ').replace(/,\s*,/g,',')};}));}catch{}},320);});
  draw();return h('div','sd-pick',field('Customer','ลูกค้า',q),out);
 }
 // The same order twice (window closed half-way, or two people with one voucher). Compared without the number of people in brackets.
 const plain=s=>clean(clean(s).replace(/\([^)]*\)/g,' ')),sameVoucher=(text,v)=>v.length>2&&new RegExp('(^|[\\s.:#])'+v.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'($|[\\s,)])').test(clean(text));
 const quoteOf=d=>crmDemo.quotes.find(q=>q.deal_id===d.id&&!['Declined','Rejected','Cancelled'].includes(q.status));
 async function twin(c,date,name,voucher){
  if(!c.lead&&!c.company_key)return null;const v=clean(voucher),same=(await pages('deals',{filters:{date_from:date,date_to:date}},3)).items.filter(d=>(c.lead?d.case_id===c.lead:d.company_key===c.company_key)&&kind(d)!=='lost'&&(plain(d.name)===plain(name)||sameVoucher(d.name,v)));
  return same.find(d=>own(d)&&!quoteOf(d))||same[0]||null;
 }
 // ---- discount: every figure comes from the server's calculation; nothing is worked out here
 const pct=v=>String(Number(v||0))+'%',off=v=>'−'+crmMoney(v);
 const discounted=q=>Number(q.totals?.discount||0)>0||Number(q.totals?.line_discount_total||0)>0||Number(q.discount||0)>0||(q.lines||[]).some(l=>Number(l.discount_pct||0)>0);
 function moneyRows(q){
  const t=q.totals||{},row=(en,th,v,c='')=>h('div','sd-money-row '+c,h('span','',T(en,th)),h('span','sd-num',v)),after=q.tax_mode==='exclusive'?t.net:t.total;
  return h('div','sd-money',row('Before discount','ยอดก่อนส่วนลด',crmMoney(t.gross_subtotal??t.subtotal)),
   Number(t.line_discount_total||0)?row('Item discounts','ส่วนลดรายสินค้า',off(t.line_discount_total),'off'):null,
   Number(t.discount||0)||Number(q.discount||0)?row('Discount on the whole quotation '+pct(q.discount),'ส่วนลดทั้งใบ '+pct(q.discount),off(t.discount),'off'):null,
   row('After discount','ยอดหลังส่วนลด',crmMoney(after),'after'));
 }
 const lineMoney=l=>T('discount ','ส่วนลด ')+pct(l.discount_pct)+(l.line_total===undefined?'':' · '+crmMoney(l.gross_total)+' → '+crmMoney(l.line_total));
 const discountCheck=q=>{const t=q.totals||{},parts=[Number(t.line_discount_total||0)?T('items ','รายสินค้า ')+off(t.line_discount_total):'',Number(q.discount||0)?T('whole quotation ','ทั้งใบ ')+pct(q.discount)+' ('+off(t.discount)+')':''].filter(Boolean).join(' · ');return T('I checked the discount and it is agreed for this order: ','ตรวจส่วนลดแล้ว และตกลงให้กับงานนี้จริง: ')+parts;};

 // One form serves one customer. "Change" opens a new form, so nothing of the last customer (VAT, discount, voucher, guest, deal) can stay behind.
 // fix = {q, deal}: the same form corrects an issued quotation. Every old value is filled in, and the new quotation takes the place of the old one.
 function quickOrder(leadId='',changed=false,fix=null){
  if(!V4().realActionAllowed())return;const w=open(fix?T('Correct quotation ','แก้ใบเสนอราคา ')+fix.q.number:T('Quick order','ออกใบด่วน'),'sd-order'),step=steps();let customer=null,named=false,peopled=false,timer,seq=0,total=null,mem=null,was='';
  const who2=h('div',''),date=crmInput('visit','','date',true),lines=h('div','sd-lines'),guests=crmInput('guests','','number'),voucher=crmInput('voucher',''),guest=crmInput('guest',''),pay=crmSelect('pay',[['',T('Choose','เลือก')],...PAY.map(p=>[p[0],T(...p)])],''),note=crmInput('note','','textarea'),mode=crmSelect('tax_mode',taxOptions(),''),vat=crmNumber('vat','',0,100,'0.01'),sum=h('div','sd-total'),source=h('p','muted small',''),copied=h('div','sd-copied'),name=crmInput('deal_name','','text',true),recipient=crmInput('recipient','','text',true),address=crmInput('address','','textarea'),terms=crmInput('terms','','textarea'),discount=crmNumber('discount',0,0,100,'0.01');
  copied.hidden=true;copied.setAttribute('role','status');let from0=null;
  guests.min='0';guests.step='1';voucher.maxLength=80;guest.maxLength=120;note.maxLength=1000;address.maxLength=1000;mode.required=true;note.rows=2;
  const ids=V4().pipelines().map(p=>String(p.id)),start=[store.get('order_pipeline'),homePipeline(),ORDER_PIPE,ids[0]].find(id=>ids.includes(id))||'',where=h('span','muted small',''),pipe=crmSelect('pipeline_id',V4().pipelines().map(p=>[String(p.id),p.label]),start),stage=crmSelect('stage_id',[],'');
  // The proposed stage follows that use, stays visible in the line below the items, and the last choice is remembered.
  const fillStages=()=>{const s=V4().pipelines().find(p=>String(p.id)===pipe.value)?.stages||[],want=store.get('order_stage_'+pipe.value);stage.replaceChildren(...s.filter(x=>x.stage_type!=='lost').map(x=>{const o=h('option','',x.label);o.value=String(x.id);return o;}));stage.value=s.some(x=>String(x.id)===want)?want:String((WON_AT_ONCE.includes(pipe.value)&&s.find(x=>x.stage_type==='won')||s.find(x=>x.stage_type==='open')||s[0])?.id||'');showStage();},showStage=()=>{where.textContent=[pipe.selectedOptions[0]?.text,stage.selectedOptions[0]?.text].filter(Boolean).join(' · ');};fillStages();pipe.addEventListener('change',fillStages);stage.addEventListener('change',showStage);
  const dateRow=chips([[T('Today','วันนี้'),crmToday()],[T('Tomorrow','พรุ่งนี้'),day(1)]],v=>{date.value=v;mark(dateRow,v);rename();});date.addEventListener('input',()=>{mark(dateRow,date.value);rename();});
  const autoName=()=>{const [y,m,d]=(date.value||'').split('-');const mix={};for(const l of chosen()){const k=/child|เด็ก|\bch(d)?\b/i.test(l.description)?'CHD':/adult|ผู้ใหญ่|\bad\b/i.test(l.description)?'AD':'';if(k)mix[k]=(mix[k]||0)+l.qty;}const heads=['AD','CHD'].filter(k=>mix[k]).map(k=>mix[k]+k).join('+'),end=(voucher.value.trim()?' NO.'+voucher.value.trim():'')+(heads?' ('+heads+')':'')+(d?' - '+Number(d)+' '+['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][m-1]+' '+y:'');
   return(customer.company+(guest.value.trim()?' - '+guest.value.trim():'')).slice(0,180-end.length)+end;},rename=()=>{if(!named&&customer)name.value=autoName();};
  voucher.addEventListener('input',rename);guest.addEventListener('input',rename);name.addEventListener('input',()=>{named=true;});guests.addEventListener('input',()=>{peopled=guests.value!=='';});
  const rowOff=r=>r.querySelector('[name=line_discount]')?.value||'0';
  const chosen=()=>[...lines.children].map(r=>({description:r.querySelector('[name=description]').value.trim(),qty:Number(r.querySelector('[name=qty]').value||0),rate:r.querySelector('[name=rate]').value,discount_pct:rowOff(r)})).filter(l=>l.qty>0);
  const clearOff=()=>{discount.value=0;for(const i of lines.querySelectorAll('[name=line_discount]'))i.value=0;recount();};
  function showCopied(){ // only while a discount taken over from the old quotation is still in the form
   const rows=[...lines.children].filter(r=>Number(r.dataset.copied)>0&&Number(rowOff(r))===Number(r.dataset.copied)),whole=Number(from0?.discount||0)>0&&Number(discount.value||0)===Number(from0.discount);copied.hidden=!whole&&!rows.length;if(copied.hidden){copied.replaceChildren();return;}
   copied.replaceChildren(h('div','',h('strong','',T('Discount copied from ','ส่วนลดคัดลอกมาจาก ')+from0.from),h('div','',[whole?T('whole quotation ','ทั้งใบ ')+pct(discount.value):'',...rows.map(r=>r.querySelector('[name=description]').value+' '+pct(rowOff(r)))].filter(Boolean).join(' · ')),h('div','muted small',T('Check that this customer still gets it for this order.','ตรวจว่างานนี้ยังให้ส่วนลดเดิมอยู่หรือไม่'))),btn(T('Remove the discount','ไม่ใช้ส่วนลด'),clearOff,'btn'));}
  function addLine(l={}){if(lines.children.length>=40)return;const qty=crmInput('qty',l.qty??'','number'),rate=crmNumber('rate',l.rate??'',0,100000000,'0.01');qty.min='0';qty.step='1';qty.inputMode='numeric';rate.required=false;const r=h('div','sd-line',field('Item','รายการ',crmInput('description',l.description||'')),field('Quantity','จำนวน',qty),field('Unit price','ราคาต่อหน่วย',rate),btn('×',()=>{r.remove();recount();},'btn remove-line'),h('p','muted small sd-last',[l.last?T('last time ','ครั้งก่อน ')+n(l.last):'',''].filter(Boolean).join(' · ')));r.dataset.copied=String(Number(l.discount_pct||0));r.dataset.last=l.last||'';if(Number(l.discount_pct||0)>0){const i=crmNumber('line_discount',Number(l.discount_pct),0,100,'0.01');i.required=false;r.append(h('div','sd-line-off',field('Discount on this item (%)','ส่วนลดรายการนี้ (%)',i),h('span','muted small sd-line-money','')));}lines.append(r);AQSalesTools.attach(r,{mem:()=>mem,pipe:()=>pipe.value});}
  function recount(){vat.disabled=mode.value==='net_as_quoted';if(vat.disabled)vat.value='';vat.required=!vat.disabled;const l=chosen();rename();if(!peopled)guests.value=l.length?String(l.reduce((s,x)=>s+x.qty,0)):'';total=null;const run=++seq;clearTimeout(timer);showCopied();for(const x of lines.querySelectorAll('.sd-line-money'))x.textContent='';
   if(!l.length||!mode.value||(!vat.disabled&&vat.value==='')||l.some(x=>!x.description||x.rate==='')){sum.replaceChildren(h('span','muted',!l.length?T('Enter a quantity to see the total','ใส่จำนวนเพื่อดูยอดรวม'):!mode.value?T('Choose the pricing treatment','เลือกวิธีคิดราคา / VAT'):T('Complete item, price and VAT','กรอกรายการ ราคา และ VAT ให้ครบ')));return;}
   sum.replaceChildren(h('span','muted',T('Calculating…','กำลังคำนวณ…')));timer=setTimeout(async()=>{try{const q=await calc(l),r=q.totals;if(run!==seq||!w.d.isConnected)return;total=r;let k=0;for(const x of lines.children){if(!(Number(x.querySelector('[name=qty]').value||0)>0))continue;const z=q.lines?.[k++],m=x.querySelector('.sd-line-money');if(m&&z&&Number(z.discount_pct||0)>0)m.textContent=crmMoney(z.gross_total)+' → '+crmMoney(z.line_total);}
    sum.replaceChildren(discounted(q)?moneyRows(q):'',h('div','sd-grand',h('span','muted small',(r.vat===null||r.vat===undefined?'':'VAT '+crmMoney(r.vat)+' · ')+n(l.reduce((s,x)=>s+x.qty,0))+' '+T('items','ชิ้น')),h('strong','',crmMoney(r.total))));}catch(e){if(run===seq)sum.replaceChildren(h('span','form-error',say(e)));}},260);}
  const calc=async l=>({discount:discount.value||'0',tax_mode:mode.value,...await read('quote_lines_preview',{lines:l,discount:discount.value||'0',vat:vat.disabled?'':vat.value,tax_mode:mode.value,details:{}})}),price=async l=>(await calc(l)).totals;
  lines.addEventListener('input',recount);for(const x of[mode,vat,discount])x.addEventListener('input',recount);
  const same=btn(T('Same quantities as last time','จำนวนเท่าครั้งก่อน'),()=>{for(const r of lines.children)if(r.dataset.last)r.querySelector('[name=qty]').value=r.dataset.last;recount();},'link-button');
  // What this customer was offered before, with prices. The form never waits longer than four seconds for it; a later answer still brings the prices.
  async function remember(c){if(!await AQSalesTools.start())return null;const ask=AQSalesTools.customer(c),got=ask.then(r=>{if(customer===c){mem=r;for(const x of lines.children)x.stDraw?.();}return r;});got.catch(()=>{});let t;return Promise.race([got.catch(()=>null),new Promise(r=>{t=setTimeout(()=>r(null),4000);})]).finally(()=>clearTimeout(t));}
  const values=()=>JSON.stringify([...w.body.querySelectorAll('input,select,textarea')].map(e=>e.name+'='+e.value));
  function fillFix(){
   const q=fix.q,d=fix.deal,x=readComments(q.details?.comments);customer.deal={id:d.id,version:d.version,bare:''};pipe.value=String(d.pipeline_id);fillStages();stage.value=String(d.stage_id);showStage();
   recipient.value=q.recipient;address.value=q.address||'';mode.value=q.tax_mode;vat.value=q.vat??'';discount.value=q.discount||0;date.value=q.details?.event_date||d.visit_date||'';mark(dateRow,date.value);voucher.value=x.voucher;guest.value=x.guest;pay.value=x.pay;note.value=AQSalesTools.withNote(x.note,q.number);terms.value=q.details?.terms||'';
   for(const l of q.lines)addLine({description:l.description,rate:l.rate,discount_pct:l.discount_pct||0,qty:l.qty});guests.value=q.details?.group_size||(d.guests??'');peopled=guests.value!==String(chosen().reduce((s,l)=>s+l.qty,0));named=autoName()!==d.name;name.value=d.name;more.open=named||!terms.value;same.hidden=true;
   source.textContent=T('Every value of the old quotation is filled in. Change only what is wrong.','ใส่ค่าเดิมไว้ครบแล้ว แก้เฉพาะจุดที่ผิด');recount();was=values();(lines.querySelector('[name=qty]')||date).focus();
  }
  async function choose(c){customer=c;who2.replaceChildren(h('div','sd-customer between',h('div','',h('strong','',c.company),h('div','muted small',c.lead?care(crmLead(c.lead)||{}):T('new customer page will be created','จะสร้างหน้าลูกค้าใหม่ให้'))),fix?null:btn(T('Change','เปลี่ยน'),()=>{w.finish();quickOrder('',true);})));form.hidden=foot.hidden=false;
   if(fix){remember(c);fillFix();return;}
   recipient.value=c.company;address.value=c.address||'';rename();source.textContent=T('Looking for the last order…','กำลังดูใบล่าสุด…');
   const q=c.lead?lastQuote(c.lead):null,r=await remember(c),old=r?.last_order;let from=null;if(customer!==c||!w.d.isConnected)return;
   if(q&&!(old&&old.date>q.date))from={from:q.number,date:q.date,lines:q.lines.map(l=>({description:l.description,rate:l.rate,discount_pct:l.discount_pct||0,last:l.qty})),terms:q.details?.terms||'',mode:q.tax_mode,vat:q.vat,discount:q.discount};
   else if(old)from={from:'HubSpot '+old.reference,date:old.date,lines:old.lines.map(l=>({description:l.description,rate:l.rate??'',discount_pct:l.discount_pct||0,last:l.qty})),terms:old.terms||'',mode:q?.tax_mode,vat:q?.vat,discount:0}; // VAT only from this customer's own quotation in the CRM, never from HubSpot
   else if(!AQSalesTools.ready())try{from=c.lead?await hubspotLast(crmLead(c.lead)):null;}catch{}
   if(customer!==c||!w.d.isConnected)return;from0=from;if(from){from.lines.forEach(addLine);if(from.mode){mode.value=from.mode;vat.value=from.vat??'';discount.value=from.discount||0;}source.textContent=T('Items and prices copied from ','รายการและราคาคัดลอกจาก ')+from.from+' ('+nice(from.date)+'). '+T('Check that the prices still apply.','ตรวจว่าราคายังใช้ได้')+(r?.own_only&&from!==q?T(' You see only quotations you sent yourself.',' เห็นเฉพาะใบที่คุณเคยส่งเอง'):'');}else{addLine();source.textContent=!AQSalesTools.ready()?T('No earlier quotation in this CRM. Enter the items and the agreed prices.','ยังไม่มีใบเดิมใน CRM นี้ กรอกรายการและราคาที่ตกลงไว้'):(!r?T('The earlier orders could not be loaded. ','โหลดออเดอร์เดิมไม่สำเร็จ '):r.own_only?T('You have not sent this customer a quotation yourself yet. ','คุณยังไม่เคยส่งใบเสนอราคาให้ลูกค้ารายนี้ '):T('No earlier quotation for this customer. ','ยังไม่มีใบเสนอราคาเดิมของลูกค้ารายนี้ '))+T('Click the item field and choose. Enter the agreed price; the list price is offered.','คลิกช่องรายการแล้วเลือก ใส่ราคาที่ตกลงไว้ มีราคาตั้งให้เลือก');}
   same.hidden=!from;terms.value=from?.terms||'';more.open=!terms.value;const mine=terms.value?null:crmDemo.quotes.filter(x=>x.created_by===me()&&x.details?.terms).sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at)))[0];
   // Terms written for another customer are offered by name, never filled in.
   if(mine){const use=btn(T('Use the terms of my last quotation: ','ใช้เงื่อนไขจากใบล่าสุดของฉัน: ')+mine.number+' · '+mine.recipient,()=>{terms.value=mine.details.terms;use.remove();terms.focus();},'link-button sd-terms');terms.closest('.field').after(use);}recount();(lines.querySelector('[name=qty]')||date).focus();}
  const more=h('details','sd-more',h('summary','',h('span','',T('Name, stage, terms and address','ชื่อดีล ขั้นตอน เงื่อนไข และที่อยู่')),where),h('div','crm-form-grid',field('Deal name','ชื่อดีล',name),field('Pipeline','Pipeline',pipe),field('Stage','ขั้นตอน',stage),field('Name on the quotation','ชื่อบนใบเสนอราคา',recipient)),field('Purchase / payment terms','เงื่อนไขซื้อ / ชำระเงิน',terms),field('Address','ที่อยู่',address));
  const form=h('div','sd-order-form',h('div','sd-when',field('Visit date','วันเข้าชม',date),dateRow),h('h3','',T('Items','รายการ')),source,copied,lines,h('div','chips',btn(T('+ Add item','+ เพิ่มรายการ'),()=>{addLine();lines.lastElementChild.querySelector('input').focus();}),same),h('div','crm-form-grid',field('People','จำนวนคน',guests),field('Guest or group name','ชื่อแขกหรือกรุ๊ป',guest),field('Voucher / booking no.','เลข Voucher / การจอง',voucher),field('Payment','การชำระเงิน',pay),field('Pricing treatment','วิธีคิดราคา / VAT',mode),field('VAT (%)','VAT (%)',vat),field('Discount on the whole quotation (%)','ส่วนลดทั้งใบ (%)',discount)),field('Note on the document (optional)','หมายเหตุบนเอกสาร (ไม่บังคับ)',note),more);form.hidden=true;
  const draft=h('button','btn',T('Save as draft','บันทึกร่าง')),issue=h('button','btn primary',fix?T('Save, then check and issue the new one','บันทึก แล้วตรวจเพื่อออกใบใหม่แทน'):T('Save, then check and issue','บันทึก แล้วตรวจเพื่อออกใบ'));draft.hidden=!!fix;for(const b of[draft,issue])b.type='submit';draft.value='draft';issue.value='issue';
  const ask=h('div','sd-twin');ask.setAttribute('role','alert');ask.hidden=true;
  function question(d,then,bare){const q=quoteOf(d),go=()=>{ask.hidden=true;w.body.requestSubmit(then==='issue'?issue:draft);};
   ask.replaceChildren(h('strong','',T('This order already exists','มีออเดอร์นี้อยู่แล้ว')),h('div','',d.name),h('div','muted small',[crmMoney(d.amount),d.owner!==me()?d.owner_name:'',q?T('quotation ','ใบเสนอราคา ')+q.number:own(d)?T('no quotation yet','ยังไม่มีใบเสนอราคา'):''].filter(Boolean).join(' · ')),
    h('div','modal-actions',own(d)&&!q?btn(T('Continue with this deal','ทำต่อจากดีลนี้'),()=>{customer.deal={id:d.id,version:d.version,bare:''};customer.lead=d.case_id;go();},'btn primary'):null,btn(T('Make another one','สร้างอีกใบ'),()=>{customer.sent=bare;go();},'btn')));ask.hidden=false;ask.scrollIntoView({block:'nearest'});}
  const foot=h('div','sd-foot',w.status,ask,sum,h('div','modal-actions',draft,issue));foot.hidden=true;w.body.append(who2,form,foot);
  w.body.addEventListener('submit',async e=>{e.preventDefault();const then=e.submitter?.value||'draft';w.status.textContent='';ask.hidden=true;const l=chosen();
   const missing=!customer?T('Choose the customer first.','เลือกลูกค้าก่อน'):fix&&!customer.quote&&values()===was?T('Nothing was changed yet.','ยังไม่ได้แก้อะไร'):!l.length?T('Enter at least one quantity.','ใส่จำนวนอย่างน้อย 1 รายการ'):l.some(x=>!x.description||x.rate==='')?T('Every item needs a name and a price.','ทุกรายการต้องมีชื่อและราคา'):then==='issue'&&!terms.value.trim()?T('Fill in the purchase and payment terms before issuing.','กรอกเงื่อนไขซื้อ / ชำระเงินก่อนออกใบ'):'';
   if(missing){w.status.textContent=missing;if(/terms|เงื่อนไข/.test(missing)){more.open=true;terms.focus();}return;}
   w.busy(true);try{const t=await price(l),comments=[voucher.value.trim()?'Voucher no.: '+voucher.value.trim():'',guest.value.trim()?'Guest: '+guest.value.trim():'',pay.value?'Payment: '+pay.value:'',note.value.trim()].filter(Boolean).join('\n');
    const known=customer.deal||null,body={name:name.value.trim(),pipeline_id:pipe.value,stage_id:stage.value,amount:!fix||Number(fix.deal.amount)===Number(fix.q.totals?.total)?String(t.total):String(fix.deal.amount??0),currency:fix?.deal.currency||'THB',visit_date:date.value,guests:guests.value?Number(guests.value):null,...(known?{id:known.id,version:known.version}:customer.lead?{case_id:customer.lead}:{company_key:customer.company_key||undefined,company:customer.company,customer_name:customer.company,address:address.value})};
    const bare=JSON.stringify({...body,id:0,version:0,case_id:0}),f=fix?.deal;if(f&&!known.bare&&body.name===f.name&&body.pipeline_id===String(f.pipeline_id)&&body.stage_id===String(f.stage_id)&&Number(body.amount)===Number(f.amount)&&body.visit_date===String(f.visit_date||'')&&(body.guests??null)===(f.guests??null))known.bare=bare; // the deal itself is already right
    if(!known&&customer.sent!==bare){const d=await twin(customer,date.value,name.value,voucher.value);if(d){w.busy(false);return question(d,then,bare);}customer.sent=bare;} // the same content sent again keeps its key: nothing to ask
    if(!known||known.bare!==bare){const r=await step('deal',body,b=>V4().change('deal_save',b));customer.deal={id:r.deal.id,version:r.deal.version,bare};customer.lead=r.deal.case_id;}
    const id=await step('quote',{op:'quote_save',id:'',deal_id:customer.deal.id,lead:customer.lead,recipient:recipient.value.trim(),address:address.value,external_ref:'',date:crmToday(),discount:discount.value||'0',vat:vat.disabled?'':vat.value,tax_mode:mode.value,status:'Draft',lines:l,details:{...(fix?fix.q.details:{agent:customer.company.slice(0,180),document_title:T('Quotation','ใบเสนอราคา'),sender_name:session.display_name,sender_email:session.email||'',sender_phone:session.phone||'',terms_style:'structured',signature_mode:'none'}),event_title:guest.value.trim(),event_date:date.value,group_size:guests.value,comments,terms:terms.value.trim()}},commitAction);
    if(fix){customer.quote=id;await step('join',{old:fix.q.id,new:id},AQSalesTools.join);}
    if(!fix){store.set('order_pipeline',pipe.value);store.set('order_stage_'+pipe.value,stage.value);}w.finish();render();const q=crmDemo.quotes.find(x=>x.id===id);if(then==='issue'&&q)await AQSalesWorkspace.issue(q);if(fix&&!crmDemo.quotes.find(x=>x.id===id)?.issued_at)toast(T('The correction is kept as a draft. The old quotation stays valid until the new one is issued.','เก็บใบแก้ไขเป็นร่างไว้แล้ว ใบเดิมยังใช้อยู่จนกว่าจะออกใบใหม่'));
   }catch(x){w.busy(false);w.status.textContent=(customer?.deal?T('The deal is saved; the quotation is not yet. Press again to finish. ','บันทึกดีลแล้ว แต่ใบเสนอราคายังไม่เสร็จ กดอีกครั้งเพื่อทำต่อ '):'')+say(x);}});
  const l=leadId&&crmLead(leadId);if(l)choose({lead:l.id,company_key:l.company_key,contact_id:l.contact_id,name:l.name,company:l.company||l.name,address:l.address||''});else{who2.append(...(changed?[h('p','muted small',T('The order details of the last customer were cleared.','ล้างข้อมูลออเดอร์ของลูกค้ารายก่อนแล้ว'))]:[]),customerPicker(choose));who2.querySelector('input').focus();}
 }

 // ---- pieces used by the existing pages
 const defaultDue=()=>day(1)+'T10:00',futureOnly=d=>d&&d>crmToday()?d:'';
 const historyLink=deal=>deal.company_key?btn(T('Open the full HubSpot history of this customer','ดูประวัติเดิมจาก HubSpot ของลูกค้ารายนี้'),()=>{document.querySelector('dialog[open]')?.close();V4().openCustomer(deal.company_key,deal.contact_id||'');}):null;
 const dueLabel=d=>d.followup?T('next: ','ติดตาม: ')+nice(d.followup):'';
 global.AQSalesDay=Object.freeze({VERSION,startPage,quickOrder,finish,fold,saved,stageMenu,homePipeline,afterDeal,defaultDue,futureOnly,historyLink,dueLabel,toast,today,discounted,moneyRows,lineMoney,discountCheck,readComments});
})(window);
