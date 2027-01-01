'use strict';
/* What a page shows says where it comes from.
   - HubSpot's own quotations, e-mails and calls are counted next to those made in this CRM. Before, only the CRM's were counted and a deal with a quotation in HubSpot said "0".
   - A date or a number of people that Sales wrote only into the name of the deal is shown as "from the deal name". It is never saved into the field.
   - An empty field says that it is empty. A number that cannot be read is not shown as 0.
   Reads only. If a reading fails the page keeps the CRM's own numbers. */
(function(global){
 const VERSION='4.3.4';
 // The loads from HubSpot. Every row written by one load carries exactly the same time. After the next load only this line changes.
 const AS_OF=/*@AS_OF*/{deals:'2026-12-31T15:31:35+07:00',made:'2026-12-26T10:00:00+07:00',history:'2026-12-26T10:00:00+07:00',loads:['2026-12-26T10:00:57','2026-12-27T09:33:43','2026-12-31T16:08:23']}/*AS_OF@*/;
 const PRACTICE=document.documentElement.dataset.mode==='practice';
 const V4=()=>global.AQV4Workspace,P2=()=>global.AQPhase2Workspace,on=()=>P2()?.enabled('history')===true;
 const call=(action,args={})=>api('action',{op:'v4',action,...args});
 const loc=()=>lang==='th'?'th-TH':'en-GB',zone={timeZone:'Asia/Bangkok'};
 const day=(iso,year=true)=>new Date(iso.slice(0,10)+'T12:00:00+07:00').toLocaleDateString(loc(),{...zone,day:'numeric',month:'short',...(year?{year:'numeric'}:{})});
 const moment=iso=>{const d=new Date(iso);return Number.isNaN(d.valueOf())?String(iso||''):d.toLocaleString(loc(),{...zone,day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'});};
 const baht=(v,c)=>Number(v).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})+' '+(c||'THB');

 // ---- the name of a deal: "… - จำนวน 140 ท่าน - เข้าใช้บริการวันที่ 16 มกราคม 2570", "… - 46 Pax - Visit on 11 March 2027"
 const TH=['มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน','กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม'],EN=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
 const M='('+TH.join('|')+'|\\b(?:'+EN.join('|')+')[a-z]*\\.?)',Y='\\s*,?\\s*(2[05]\\d\\d)(?!\\d)',DAY='(?:(?<!\\d)(\\d{1,2})\\s*(-|–|,|ถึง|to)\\s*)?(?<!\\d)(\\d{1,2})\\s*(?:st|nd|rd|th)?\\s*(?:เดือน)?\\s*';
 const month=s=>{const t=TH.indexOf(s);return(t<0?EN.indexOf(s.slice(0,3).toLowerCase()):t)+1;},year=s=>+s>2400?+s-543:+s,two=x=>String(x).padStart(2,'0'),whole=s=>+String(s||0).replace(/,/g,'');
 function readName(name){
  const s=String(name||''),out={from:'',to:'',when:'',year:'',rough:false,people:'',unit:'',several:false};
  let all=[...s.matchAll(new RegExp(DAY+M+Y,'gi'))].map(m=>({a:+m[1]||0,by:m[2]===','?', ':'–',b:+m[3],m:month(m[4]),y:year(m[5])}));
  if(!all.length){const w=s.match(new RegExp(M+Y,'i')),d=w&&s.match(new RegExp(DAY+M,'i'));if(d&&month(d[4])===month(w[1]))all=[{a:+d[1]||0,by:d[2]===','?', ':'–',b:+d[3],m:month(w[1]),y:year(w[2])}];}
  all=all.filter(x=>x.b>=1&&x.b<=new Date(Date.UTC(x.y,x.m,0)).getUTCDate());
  if(all.length){const x=all.at(-1),iso=d=>x.y+'-'+two(x.m)+'-'+two(d),from=x.a>=1&&x.a<x.b?x.a:x.b;out.several=all.length>1;out.from=iso(from);out.to=iso(x.b);out.when=from===x.b?day(iso(x.b)):from+x.by+day(iso(x.b));}
  else{
   const m=[...s.matchAll(new RegExp('(?:'+M+'\\s*(?:-|–|ถึง|to)\\s*)?'+M+Y,'gi'))].at(-1),mid=(y,k,more)=>new Date(Date.UTC(y,k-1,15)).toLocaleDateString(loc(),{...zone,month:'short',...more});
   if(m){const y=year(m[3]),k=month(m[2]);out.when=(m[1]?mid(y,month(m[1]),{})+'–':'')+mid(y,k,{year:'numeric'});out.from=y+'-'+two(m[1]?month(m[1]):k)+'-01';out.to=y+'-'+two(k)+'-'+new Date(Date.UTC(y,k,0)).getUTCDate();out.rough=true;}
   else{const only=s.match(/[-–]\s*(20\d\d)\s*$/);if(only)out.year=only[1];}
  }
  const p=s.match(/(?<![\d.])(\d[\d,]*)(?:\s*-\s*(\d[\d,]*))?\s*(คน|ท่าน|pax\b|ใบ)/i);
  // "100-120 คน" is a range; in "Group 974 - 35pax" the first number belongs to the name
  if(p){const low=whole(p[1]),high=whole(p[2]);out.unit=p[3]==='ใบ'?T('vouchers','ใบ'):T('people','คน');out.people=p[2]&&low>=10&&low<high&&high<=low*3?p[1]+'–'+p[2]:p[2]||p[1];}
  else{const g=s.match(/(?<!\d)(\d{1,4})\s*AD(?:T|ULTS?)?\b((?:\s*\+\s*\d{1,4}\s*(?:CHD?|CHILD(?:REN)?|SNR?|INF)\b)*)/i);if(g){out.unit=T('people','คน');out.people=String([+g[1],...[...g[2].matchAll(/\d+/g)].map(Number)].reduce((a,b)=>a+b,0));}}
  return out;
 }
 const HINT=()=>T('from the deal name','จากชื่อดีล'),NO_DATE=()=>T('visit date not filled in','ยังไม่กรอกวันเข้าชม'),NO_PEOPLE=()=>T('number of people not filled in','ยังไม่กรอกจำนวนคน');
 const guests=d=>Number(d.guests)>0?n(d.guests)+' '+T('people','คน'):'';
 // One line for cards and lists: visit date and people.
 function visit(d){
  const x=readName(d.name),date=d.visit_date?day(d.visit_date):'',many=guests(d),named=x.people?x.people+' '+x.unit:'';
  if(!date&&x.when&&!many&&named)return x.when+' · '+named+' ('+HINT()+')';
  return[date||(x.when?x.when+' ('+HINT()+')':NO_DATE()),many||(named?named+' ('+HINT()+')':NO_PEOPLE())].join(' · ');
 }
 const people=d=>{const x=readName(d.name);return guests(d)||(x.people?x.people+' '+x.unit+' ('+HINT()+')':NO_PEOPLE());};
 // The field and the name of the deal say different things: a person has to check, nothing is changed here.
 function doubt(d){const x=readName(d.name);if(!d.visit_date||x.several)return'';if(x.from&&(d.visit_date<x.from||d.visit_date>x.to))return T('the deal name says ','ชื่อดีลเขียน ')+x.when+T(', please check',' โปรดตรวจ');return x.year&&!x.from?T('the deal name says only ','ชื่อดีลเขียนแค่ปี ')+x.year+T(', please check the day',' โปรดตรวจวัน'):'';}
 const warn=d=>{const q=doubt(d);return q?h('div','td-doubt',q):null;};
 const byNamedDate=rows=>rows.map(d=>[d.visit_date||readName(d.name).from||'9',d]).sort((a,b)=>a[0].localeCompare(b[0])).map(x=>x[1]);
 const noted=(main,small)=>h('span','',main,h('small','td-src',small));
 // The same for the deal window, with the reason under the value.
 function visitCell(d){const x=readName(d.name);if(!d.visit_date)return x.when?noted(x.when,T('from the deal name, the field is still empty','จากชื่อดีล ช่องวันเข้าชมยังไม่ได้กรอก')):noted('—',T('not filled in','ยังไม่ได้กรอก'));const q=doubt(d);return q?noted(day(d.visit_date),q):day(d.visit_date);}
 function guestsCell(d){if(Number(d.guests)>0)return n(d.guests);const x=readName(d.name);return x.people?noted(x.people+' '+x.unit,T('from the deal name, the field is still empty','จากชื่อดีล ช่องจำนวนคนยังไม่ได้กรอก')):noted('—',T('not filled in','ยังไม่ได้กรอก'));}

 // ---- what HubSpot has about this deal and its customer
 const who=x=>x.company_key?{company_key:x.company_key}:x.contact_id?{contact_id:x.contact_id}:null,flat=s=>String(s||'').replace(/\s+/g,' ').trim();
 const old=(scope,type,more={})=>call('history_list',{...scope,object_type:type,filters:{},page:1,page_size:1,...more}),total=(scope,...types)=>Promise.all(types.map(t=>old(scope,t))).then(r=>r.reduce((a,b)=>a+Number(b.total||0),0));
 const STATE={DRAFT:['Draft','ร่าง'],PUBLISHED:['Sent','ส่งแล้ว'],APPROVAL_NOT_NEEDED:['Sent','ส่งแล้ว'],EXPIRED:['Validity ended','หมดอายุแล้ว'],PENDING_APPROVAL:['Waiting for approval','รออนุมัติ'],APPROVED:['Approved','อนุมัติแล้ว'],REJECTED:['Rejected','ไม่อนุมัติ']};
 const state=s=>STATE[s]?T(...STATE[s]):s||'';
 /* The quotations tied to this very deal. The CRM keeps no HubSpot number of a deal, so the copy is searched by the name.
    No deal of that name, or more than one: {customer} only, the number of the deal is unknown and is not shown as 0. */
 async function dealQuotes(d,scope){
  const name=flat(d.name),words=String(d.name||'').trim().split(/\s{2,}/).sort((a,b)=>b.length-a.length)[0].slice(0,60);
  const [deals,quotes]=await Promise.all([old(scope,'deals',{filters:{q:words},page_size:50}),old(scope,'quotes',{page_size:100})]),same=(deals.items||[]).filter(x=>flat(x.title)===name),customer=Number(quotes.total||0);
  if(same.length!==1)return{customer};
  const detail=await call('history_detail',{id:same[0].id}),ids=new Set((detail.associations||[]).flatMap(e=>[e.from_type==='quotes'?e.from_id:'',e.to_type==='quotes'?e.to_id:'']).filter(Boolean)),owner=same[0].source_owner||'';
  if(!(detail.associations||[]).length||!ids.size&&detail.associations_truncated)return{customer,owner};
  return{customer,owner,deal:ids.size,rows:(quotes.items||[]).filter(q=>ids.has(q.source_id))};
 }
 const row=q=>h('div','activity-item sd-row',h('div','',btn(q.title||q.source_id,()=>P2().openHistory(q),'link-button sd-name'),h('div','muted small',[q.amount===null||q.amount===undefined?'':baht(q.amount,q.currency),state(q.record_status||q.stage_label),q.event_at?day(q.event_at):'',q.source_owner].filter(Boolean).join(' · '))),pill('HubSpot'));
 const both=(crm,hs)=>'HubSpot '+(hs===undefined?'…':hs===null?'?':n(hs))+' · CRM '+n(crm);
 const own=data=>{const acts=(data.customer_shared?.activities||data.activities||[]).filter(a=>!a.voided_at),mails=acts.filter(a=>a.channel==='Email').length;return{quotes:data.quotes?.length||0,bookings:data.bookings?.length||0,tasks:data.tasks?.length||0,mails,talks:acts.length-mails};};
 const NO_BOOKING=()=>noted('0',T('HubSpot keeps no bookings','HubSpot ไม่มีข้อมูลการจอง'));
 // Quotations, contacts, tasks and bookings of a deal. The CRM's own numbers are there at once, HubSpot's follow.
 function linked(d,data){
  const mine=own(data),scope=on()?who(d):null,x={},box=h('div',''),list=h('div','');
  const draw=()=>box.replaceChildren(h('div','detail-grid',
   cell('Quotations of this deal','ใบเสนอราคาของดีลนี้',!scope?n(mine.quotes):x.customer===undefined?both(mine.quotes,x.quotes):noted('CRM '+n(mine.quotes),T('This customer in HubSpot: ','ของลูกค้ารายนี้ใน HubSpot: ')+n(x.customer))),
   cell('E-mails with this customer','อีเมลกับลูกค้ารายนี้',scope?both(mine.mails,x.mails):n(mine.mails)),cell('Calls, meetings and notes','โทร ประชุม และโน้ต',scope?both(mine.talks,x.talks):n(mine.talks)),
   cell('Follow-ups','งานติดตาม',n(mine.tasks)),cell('Bookings','การจอง',mine.bookings?n(mine.bookings):NO_BOOKING())),list,
   h('p','muted small',T('Won, paid, booked and visited are recorded separately.','ชนะดีล ชำระเงิน จอง และเข้าใช้บริการ บันทึกแยกกัน')));
  draw();if(!scope)return box;
  const put=more=>{if(!box.isConnected)return;Object.assign(x,more);draw();};
  dealQuotes(d,scope).then(q=>{list.replaceChildren(...(d.owner||!q.owner?[]:[h('p','small',T('Owner in HubSpot: ','ผู้ดูแลใน HubSpot: ')+q.owner)]),...(q.rows||[]).map(row),...(q.deal===undefined&&q.customer?[btn(T('Quotations of this customer in HubSpot','ดูใบเสนอราคาของลูกค้ารายนี้ใน HubSpot'),()=>library('quotes',T('Quotations from HubSpot','ใบเสนอราคาเดิมจาก HubSpot'),scope),'link-button')]:[]));put(q.deal===undefined?{customer:q.customer}:{quotes:q.deal});},()=>put({quotes:null}));
  total(scope,'emails').then(v=>put({mails:v}),()=>put({mails:null}));total(scope,'calls','meetings','notes').then(v=>put({talks:v}),()=>put({talks:null}));
  return box;
 }
 // Customer 360: the same numbers for the whole customer.
 function customer(key,contact,data){
  const mine={...own(data),deals:Number(data.deals?.total||0)},scope=on()?who({company_key:key,contact_id:contact}):null,x={},box=h('div','detail-grid'),two=k=>scope?both(mine[k],x[k]):n(mine[k]);
  const draw=()=>box.replaceChildren(cell('Deals','ดีล',two('deals')),cell('Quotations','ใบเสนอราคา',two('quotes')),cell('E-mails','อีเมล',two('mails')),cell('Calls, meetings and notes','โทร ประชุม และโน้ต',two('talks')),cell('Follow-ups','งานติดตาม',two('tasks')),cell('Bookings','การจอง',mine.bookings?n(mine.bookings):NO_BOOKING()));
  draw();if(scope)for(const [k,...types] of [['deals','deals'],['quotes','quotes'],['mails','emails'],['talks','calls','meetings','notes'],['tasks','tasks']])total(scope,...types).then(v=>v,()=>null).then(v=>{x[k]=v;if(box.isConnected)draw();});
  return box;
 }

 // ---- everything HubSpot has of one kind, read only
 function library(type,title,scope={}){
  const body=h('div','v4-detail'),d=h('dialog','crm-modal v4-dialog'),find=h('input',''),out=h('div','');let page=1,q='',timer=0,run=0;d.setAttribute('aria-label',title);
  find.type='search';find.maxLength=120;find.placeholder=T('Name, voucher number or HubSpot number','ชื่อ เลข Voucher หรือรหัส HubSpot');find.addEventListener('input',()=>{clearTimeout(timer);timer=setTimeout(()=>{q=find.value.trim();page=1;load();},400);});
  d.append(h('div','between modal-title',h('h2','',title),btn(T('Close','ปิด'),()=>d.close())),body);body.append(PRACTICE?'':h('p','muted small',T('Copy of HubSpot as of ','สำเนาจาก HubSpot ณ ')+moment(AS_OF.history)+T('. Read only.',' อ่านอย่างเดียว')),field('Search','ค้นหา',find),out);d.addEventListener('close',()=>d.remove(),{once:true});document.body.append(d);d.showModal();
  async function load(){const me=++run;out.replaceChildren(h('div','loading',T('Loading…','กำลังโหลด…')));try{const r=await old(scope,type,{filters:q?{q}:{},page,page_size:25});if(me!==run||!d.isConnected)return;out.replaceChildren(...((r.items||[]).length?r.items.map(row):[h('p','muted',T('Nothing found.','ไม่พบรายการ'))]),pager({total:Number(r.total||0),page:Number(r.page||1),pages:Math.max(1,Number(r.pages||1))},p=>{page=p;load();}));}catch(e){if(me===run)out.replaceChildren(h('p','form-error',e.message),btn(T('Try again','ลองอีกครั้ง'),load));}}
  load();
 }

 // ---- as of when, and what is not in the list
 const SAME=()=>T('Same as HubSpot at ','ตรงกับ HubSpot ณ ')+moment(AS_OF.deals),LATER=()=>T('Deals opened in HubSpot after ','ดีลที่เปิดใน HubSpot หลัง ')+moment(AS_OF.made)+T(' are added with the last load',' จะเพิ่มในรอบย้ายสุดท้าย');
 function dealsNote(){return PRACTICE?'':h('p','muted small td-note',SAME()+' · '+LATER()+' · '+T('This page holds the deals being worked on and those with a coming visit. ','หน้านี้มีเฉพาะดีลที่กำลังทำและที่ใกล้เข้าชม '),on()?btn(session?.role==='manager'?T('All earlier deals from HubSpot','ดูดีลเดิมทั้งหมดจาก HubSpot'):T('Earlier deals of your customers from HubSpot','ดูดีลเดิมของลูกค้าคุณจาก HubSpot'),()=>library('deals',T('Earlier deals from HubSpot','ดีลเดิมจาก HubSpot')),'link-button'):null);}
 function quotesNote(){return PRACTICE||!on()?'':h('p','muted small td-note',T('Only quotations made in this CRM are listed and counted here. ','รายการนี้นับเฉพาะใบเสนอราคาที่ทำใน CRM '),btn(T('Quotations from HubSpot','ดูใบเสนอราคาเดิมจาก HubSpot'),()=>library('quotes',T('Quotations from HubSpot','ใบเสนอราคาเดิมจาก HubSpot')),'link-button'));}
 const visitsNote=()=>PRACTICE?'':h('p','muted small',SAME()+' · '+LATER());
 const coverage=()=>PRACTICE?T('Invented data of the practice ground.','ข้อมูลสมมติของสนามซ้อม'):T('Deals and follow-ups: same as HubSpot at ','ดีลและงานติดตาม: ตรงกับ HubSpot ณ ')+moment(AS_OF.deals)+T('. Customer history and documents: copy of ',' · ประวัติลูกค้าและเอกสาร: สำเนา ณ ')+moment(AS_OF.history)+T('. Later changes in HubSpot are added with the last load.',' · สิ่งที่เปลี่ยนใน HubSpot หลังจากนั้นจะเพิ่มในรอบย้ายสุดท้าย');

 // ---- all deals of a view, up to 500
 async function every(filters,max=5){let items=[],p=1,pages=1,all=0;do{const r=await call('deals',{filters,page:p,page_size:100});items=items.concat(r.items||[]);pages=Number(r.pages||1);all=Number(r.total??items.length);}while(++p<=pages&&p<=max);return{items,all,cut:pages>max};}
 // How much of the deal value is open, won and lost: one sum of all three says nothing.
 function values(filters,server){
  const line=(name,value)=>h('div','between activity-item',name,h('strong','',value)),box=h('div','',...((server||[]).length?server.map(x=>line(x.currency,baht(x.amount,x.currency))):[h('p','muted',T('No deal values recorded in this view.','ยังไม่มีมูลค่าดีลในมุมมองนี้'))]));
  every(filters).then(({items,cut})=>{if(!box.isConnected||cut||!items.length)return;const sums=new Map();for(const d of items){const k=(d.stage_type||'none')+'|'+(d.currency||'THB'),x=sums.get(k)||{count:0,value:0,none:0};x.count++;x.value+=Number(d.amount||0);if(!(Number(d.amount)>0))x.none++;sums.set(k,x);}
   box.replaceChildren(...[['open','Open','เปิดอยู่'],['won','Won','ชนะแล้ว'],['lost','Lost','ไม่สำเร็จ'],['none','No pipeline chosen yet','ยังไม่เลือก Pipeline']].flatMap(([kind,en,th])=>[...sums].filter(([k])=>k.startsWith(kind+'|')).map(([k,x])=>line([T(en,th),n(x.count)+' '+T('deals','ดีล'),kind==='open'&&x.none?n(x.none)+' '+T('without a price','ดีลยังไม่ใส่ราคา'):''].filter(Boolean).join(' · '),kind==='none'&&!x.value?T('No price yet','ยังไม่ใส่ราคา'):baht(x.value,k.split('|')[1])))),PRACTICE?'':h('p','muted small',T('The won deals here are mostly groups still to come, not the sales of the whole year.','ดีลที่ชนะในนี้ส่วนใหญ่เป็นกรุ๊ปที่กำลังจะเข้าชม ไม่ใช่ยอดขายทั้งปี')));}).catch(()=>{});
  return box;
 }
 // The sum of a column. Deals without a price are named, a sum of nothing is not shown as 0.00.
 function sum(rows){const v=rows.reduce((s,d)=>s+(!d.currency||d.currency==='THB'?Number(d.amount||0):0),0),none=rows.filter(d=>!(Number(d.amount)>0)).length;return[v>0?baht(v):'',!none?'':v>0?n(none)+' '+T('without a price','ดีลยังไม่ใส่ราคา'):T('No price yet','ยังไม่ใส่ราคา')].filter(Boolean).join(' · ');}
 // One column of the board: 25 cards first, the rest with one press. Before, a card could sit on "page 2" of the board.
 function cards(rows,draw,limit=25){const box=h('div',''),show=k=>box.replaceChildren(...rows.slice(0,k).map(draw),rows.length>k?btn(T('Show more: ','แสดงเพิ่มอีก ')+n(rows.length-k)+' '+T('deals','ดีล'),()=>show(k+limit)):'');show(limit);return box;}

 // ---- the booking calendar also shows the visits written in deals
 async function visits(filters){const by={};for(const d of (await every(filters)).items)if(d.visit_date&&d.stage_type!=='lost')(by[d.visit_date]??=[]).push(d);return by;}
 function visitsOf(rows){if(!rows?.length)return[];const one=d=>{const cut=x=>[x.split(' - ')[0].slice(0,28),guests(d)].filter(Boolean).join(' · '),b=btn(cut(d.name),()=>V4().openDeal(d.id),'calendar-event td-visit');AQEnglish.when(d.name,x=>{b.textContent=cut(x);});return b;},box=h('div',''),show=k=>box.replaceChildren(...rows.slice(0,k).map(one),rows.length>k?btn('+'+n(rows.length-k)+' '+T('more','กรุ๊ป'),()=>show(rows.length),'link-button small'):'');show(3);return[box];}

 // ---- who moved a deal: a load from HubSpot is not a person's work
 const changed=x=>{const t=String(x.changed_at||x.created_at||'');return[moment(t),AS_OF.loads.some(k=>t.startsWith(k))?T('brought over from HubSpot','ย้ายมาจาก HubSpot'):x.changed_by_name||ownerName(x.changed_by||x.actor_id)].filter(Boolean).join(' · ');};

 // ---- filters in use, by name
 function used(f){
  const p=V4().pipelines().find(x=>String(x.id)===String(f.pipeline_id)),s=p?.stages?.find(x=>String(x.id)===String(f.stage_id)),owner=f.owner==='__unassigned'?T('Unassigned','ยังไม่มอบหมาย'):f.owner?ownerName(f.owner):'';
  return[...(f.categories||[]).map(x=>V4().groupName(x)),p?.label,s?.label,owner,[f.date_from,f.date_to].filter(Boolean).map(x=>day(x)).join(' – '),f.q?'"'+f.q+'"':'',f.team?T('team','ทีม'):'',AQExtras.countryName(f.market)].filter(Boolean);
 }
 const DATES={'Quotation document date':['date of the quotation','วันที่ในใบเสนอราคา'],'Booking visit date':['date of the visit in the booking','วันเข้าชมในการจอง'],'Original activity timestamp, deal close date, otherwise source creation time. Blank dates do not match date filters.':['the original date in HubSpot','วันที่เดิมใน HubSpot'],'Associated local opportunity visit date. Source historical dates are available in Historical Archive.':['visit date of the deal','วันเข้าชมของดีล'],'Most recent visible message timestamp in Asia/Bangkok':['time of the latest message','เวลาของข้อความล่าสุด'],'Activity time':['time of the activity','เวลาที่ทำกิจกรรม']};
 const dates=s=>DATES[s]?T(...DATES[s]):s;

 // ---- what came over from HubSpot, counted at this moment
 const KINDS=[['companies','Companies','บริษัท'],['contacts','Contacts','ผู้ติดต่อ'],['deals','Deals','ดีล'],['quotes','Quotations','ใบเสนอราคา'],['line_items','Lines of quotations','รายการในใบเสนอราคา'],['tasks','Follow-ups','งานติดตาม'],['emails','E-mails','อีเมล'],['conversations','Conversations','การสนทนา'],['calls','Calls','การโทร'],['meetings','Meetings','การประชุม'],['notes','Notes','โน้ต'],['products','Products','สินค้า'],['tickets','Tickets','Ticket']];
 async function audit(panel){
  const out=h('div','');let run=0;
  panel.append(h('div','between',h('h2','',T('What came over from HubSpot','ข้อมูลที่ย้ายมาจาก HubSpot')),btn(T('Count again','นับใหม่'),()=>void count())),h('p','',T('Counted now in this CRM. Read only, nothing in HubSpot was changed.','นับสดจาก CRM ตอนนี้ อ่านอย่างเดียว ไม่มีอะไรใน HubSpot ถูกแก้')),h('p','muted small',coverage()),out,h('p','muted small',T('Original files such as PDFs and pictures are kept in the private Google Drive of the company.','ไฟล์ต้นฉบับ เช่น PDF และรูป เก็บใน Google Drive ส่วนตัวของบริษัท')));
  async function count(){
   const me=++run,got={},todo=[...KINDS],draw=()=>{const all=Object.values(got),done=all.length===KINDS.length&&all.every(x=>x!==null);out.replaceChildren(...KINDS.map(([k,en,th])=>h('div','between activity-item',T(en,th),h('strong','',got[k]===undefined?'…':got[k]===null?T('could not be counted','นับไม่ได้'):n(got[k])))),done?h('div','between activity-item',h('strong','',T('Together','รวม')),h('strong','',n(all.reduce((a,b)=>a+b,0)))):'');};
   const work=async()=>{for(let t;(t=todo.shift());){try{got[t[0]]=await total({},t[0]);}catch{got[t[0]]=null;}if(me!==run||!out.isConnected)return;draw();}};
   draw();await Promise.all([work(),work(),work()]);
  }
  await count();
 }
 global.AQTrue=Object.freeze({VERSION,AS_OF,readName,day,moment,visit,people,doubt,warn,byNamedDate,visitCell,guestsCell,linked,customer,library,dealsNote,quotesNote,visitsNote,coverage,every,values,sum,cards,visits,visitsOf,changed,used,dates,audit});
})(window);
