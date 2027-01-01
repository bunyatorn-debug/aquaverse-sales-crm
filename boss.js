'use strict';
/* Deals, pipeline and leads in one look, for the people who lead the sales team. Made for a phone first, no dropdowns.
   Only numbers the CRM already has, read with the rights of the signed-in person. Nothing is written. Managers only. */
(function(global){
 const has=d=>Number(d.amount)>0,baht=d=>!d.currency||d.currency==='THB';
 const total=r=>r.reduce((s,d)=>s+(baht(d)&&has(d)?Number(d.amount):0),0),people=r=>r.reduce((s,d)=>s+Number(d.guests||0),0);
 const short=v=>v>=1e6?(v/1e6).toFixed(2)+T('M THB',' ล้านบาท'):n(Math.round(v))+T(' THB',' บาท');
 const team=p=>String(p||'').replace(/^\s*B2B\s*[|\-–]\s*/i,'').trim()||'—';
 const tile=(label,value,sub,press,warn)=>{const b=h(press?'button':'div','aq-boss-tile'+(warn?' warn':''),h('span','small muted',label),h('strong','',value),h('span','small muted',sub));if(press){b.type='button';b.onclick=()=>press(b);}return b;};
 function pipeline(deals,stageOf){
  const map=new Map();for(const d of deals){const p=team(d.pipeline_label),x=map.get(p)||{name:p,deals:[],stages:new Map()};x.deals.push(d);const s=x.stages.get(d.stage_id)||{name:d.stage_label||'—',order:Number(stageOf(d.stage_id)?.display_order||0),deals:[]};s.deals.push(d);x.stages.set(d.stage_id,s);map.set(p,x);}
  const teams=[...map.values()].sort((a,b)=>total(b.deals)-total(a.deals)||b.deals.length-a.deals.length),most=Math.max(1,...teams.flatMap(t=>[...t.stages.values()].map(s=>s.deals.length)));
  return teams.map(t=>h('div','aq-boss-team',h('div','between',h('strong','',t.name),h('span','',n(t.deals.length)+' '+T('deals','ดีล')+' · '+(total(t.deals)>0?short(total(t.deals)):T('no price yet','ยังไม่ใส่ราคา')))),
   ...[...t.stages.values()].sort((a,b)=>a.order-b.order).map(s=>{const bar=h('span','aq-boss-bar');bar.style.width=Math.max(3,Math.round(s.deals.length/most*100))+'%';return h('div','aq-boss-stage',h('div','between',h('span','',s.name),h('span','aq-boss-num',n(s.deals.length)+' · '+(total(s.deals)>0?short(total(s.deals)):T('no price yet','ยังไม่ใส่ราคา')))),h('div','aq-boss-track',bar));})));
 }
 async function leads(box){
  const week=Date.now()-7*864e5,recent=r=>{const k=(r.items||[]).filter(l=>Date.parse(l.submitted_at)>=week).length;return k>=25?'25+':n(k);};
  try{const [s,meta,web]=await Promise.all([AQAuth.leads('summary',{}),AQAuth.leads('list',{status:'all',source:'meta'}),AQAuth.leads('list',{status:'all',source:'website'})]);
   const shut=!s.settings?.web_enabled&&!s.settings?.meta_enabled;box.replaceWith(tile(T('New leads waiting','Lead ใหม่ รอมอบหมาย'),n(s.new||0),shut?T('Leads still arrive in HubSpot','ตอนนี้ Lead ยังเข้าที่ HubSpot'):T('7 days: Meta ','7 วัน: Meta ')+recent(meta)+T(' · Website ',' · เว็บไซต์ ')+recent(web),()=>go('leads'),Number(s.new)>0));
  }catch{box.replaceWith(tile(T('New leads','Lead ใหม่'),'—',T('Leads still arrive in HubSpot','ตอนนี้ Lead ยังเข้าที่ HubSpot')));}
 }
 async function sold(box,{pages,kind,who},now){
  try{const r=await pages('deals',{filters:{...(who?{owner:who}:{}),date_from:now}}),won=r.items.filter(d=>kind(d)==='won');box.replaceWith(tile(T('Sold, visit to come','ขายแล้ว รอเข้าชม'),n(won.length)+(r.cut?'+':''),short(total(won))+' · '+n(people(won))+' '+T('people','คน')));}
  catch{box.replaceWith(tile(T('Sold, visit to come','ขายแล้ว รอเข้าชม'),'—',T('Could not load. Refresh the page.','โหลดไม่ได้ กดรีเฟรชหน้า')));}
 }
 function panel(x,tools){
  if(typeof session==='undefined'||session?.role!=='manager')return '';
  const none=x.open.filter(d=>!has(d)),names=h('div','aq-boss-names',h('p','small muted',T('Nobody has entered a price in these deals. Open one and fill in the amount.','ดีลเหล่านี้ยังไม่มีใครใส่ราคา เปิดแล้วกรอกมูลค่าได้เลย')),...none.slice(0,30).map(d=>h('div','',btn(d.name||'—',()=>tools.open(d.id),'link-button'),h('span','small muted',' '+(d.owner_name||''))))),wait=label=>tile(label,'…',T('Loading','กำลังโหลด'));names.hidden=true;
  const a=wait(T('Sold, visit to come','ขายแล้ว รอเข้าชม')),b=wait(T('New leads','Lead ใหม่')),box=h('section','panel aq-boss',h('div','between',h('h2','',T('Sales summary','สรุปยอดขาย')),h('span','small muted',new Date().toLocaleTimeString(lang==='th'?'th-TH':'en-GB',{hour:'2-digit',minute:'2-digit'}))),
   h('div','aq-boss-tiles',tile(T('Open deals','ดีลที่เปิดอยู่'),n(x.open.length),short(total(x.open))),a,b,tile(T('No price yet','ยังไม่ใส่ราคา'),n(none.length),T('open deals','ดีลที่เปิดอยู่'),none.length?e=>{names.hidden=!names.hidden;e.setAttribute('aria-expanded',String(!names.hidden));}:null,none.length>0)),names,
   h('h3','','Pipeline'),x.open.length?h('div','aq-boss-teams',...pipeline(x.open,tools.stageOf)):h('p','muted',T('No open deals.','ยังไม่มีดีลที่เปิดอยู่')),AQTrue.visitsNote());
  box.id='aq-boss';void sold(a,tools,x.now);void leads(b);return box;
 }
 // A salesperson without customers sees why the page is empty. Without it an empty page looks as if the data were lost (first trial with Sales, 31 Dec 2026).
 function none(found){
  if(session?.role!=='sales'||found||crmDemo.leads.length)return '';
  const box=h('section','panel aq-none',h('h2','',T('No customers are in your name yet','ยังไม่มีลูกค้าอยู่ในชื่อของคุณ')),
   h('p','',T('This page shows only the customers you look after. It is empty because nobody has put a customer in your name yet. No data is missing.','หน้านี้แสดงเฉพาะลูกค้าที่คุณดูแล ที่ว่างอยู่เพราะยังไม่มีใครใส่ลูกค้าไว้ในชื่อคุณ ข้อมูลไม่ได้หาย')),
   AQTeam.on()?h('p','',T('Press "Whole team" above to see the work of your colleagues.','กด "ทั้งทีม" ด้านบนเพื่อดูงานของเพื่อนร่วมทีม')):null,h('p','muted',T('Tell your manager which customers you look after, or who prepares the quotations for you. For a new customer, find the company and create a deal.','แจ้งหัวหน้าทีมว่าคุณดูแลลูกค้ารายไหน หรือใครเป็นคนออกใบเสนอราคาให้คุณ ถ้าเป็นลูกค้าใหม่ ให้ค้นหาบริษัทแล้วสร้างดีลได้เลย')),
   btn(T('Find a customer','ค้นหาลูกค้า'),()=>go('directory')));box.setAttribute('role','status');return box;
 }
 global.AQBoss={panel,none};
})(window);
