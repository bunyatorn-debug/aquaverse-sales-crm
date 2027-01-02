'use strict';
// Leads: the lists of people the team worked with in HubSpot. A name opens the person with the timeline and the buttons to call, write and follow up.
const AQLeads=(()=>{
 const call=(a,b)=>AQAuth.leadLists(a,b);let lists=null,off=false,view={list:'',q:'',only:'',page:1},turn=0,timer=0,part='lists';
 const KIND={calls:['Call','โทร'],emails:['E-mail','อีเมล'],meetings:['Meeting','นัดพบ'],notes:['Note','โน้ต'],conversations:['Chat','แชท'],Phone:['Call','โทร'],Email:['E-mail','อีเมล'],Meeting:['Meeting','นัดพบ'],Other:['Note','โน้ต']};
 const day=v=>v?new Date(v).toLocaleDateString(lang==='th'?'th-TH':'en-GB',{timeZone:'Asia/Bangkok',dateStyle:'medium'}):'—',ready=()=>!!AQAuth.leadLists&&!off,saved=()=>{try{return localStorage.getItem('aq_leads_list')||''}catch{return''}};
 const phone=v=>{const s=String(v||'').trim(),d=s.replace(/[ ().-]/g,'');if(!/^\+?[0-9]{7,15}$/.test(d))return s||'—';const a=h('a','',s);a.href='tel:'+d;return a;};
 // The two halves of the page: these lists, and what arrives from the website and Meta.
 function tabs(again,inbox){if(!inbox)return '';return h('div','tl-tabs',...[['lists','Lead lists','รายชื่อ Leads'],...(inbox?[['new','New from website and Meta','เข้าใหม่จากเว็บและ Meta']]:[])].map(([k,en,th])=>{const b=btn(T(en,th),()=>{part=k;again();},'tl-tab'+(part===k?' active':''));b.setAttribute('aria-pressed',String(part===k));return b;}));}
 async function draw(host){
  const my=++turn,here=()=>my===turn&&host.isConnected;host.replaceChildren(h('p','muted',T('Loading…','กำลังโหลด…')));
  try{if(!lists)lists=(await call('lists')).items;}catch(e){if(!here())return;if(e.notInstalled){off=true;render();return;}host.replaceChildren(h('p','form-error',e.message),btn(T('Try again','ลองอีกครั้ง'),()=>draw(host)));return;}
  if(!here())return;if(!lists.length){host.replaceChildren(h('div','panel',h('h3','',T('No lists yet','ยังไม่มีรายชื่อ')),h('p','muted',T('The lists from HubSpot (Corporate form, Corporate Meta and the others) come in with the last data move.','รายชื่อจาก HubSpot (Corporate Form, Corporate Meta และอื่น ๆ) จะเข้ามาพร้อมการย้ายข้อมูลรอบสุดท้าย'))));return;}
  if(!lists.some(x=>x.id===view.list))view.list=(lists.find(x=>x.id===saved())||lists[0]).id;
  const out=h('div',''),pins=lists.filter(x=>x.pin),find=h('input','');find.type='search';find.maxLength=120;find.value=view.q;find.placeholder=T('Name, company, e-mail or phone','ชื่อ บริษัท อีเมล หรือเบอร์โทร');
  const take=id=>{view={...view,list:id,page:1};try{localStorage.setItem('aq_leads_list',id)}catch{}draw(host);};
  find.addEventListener('input',()=>{clearTimeout(timer);timer=setTimeout(()=>{view.q=find.value.trim();view.page=1;load();},350);});
  const pick=select(lists.map(x=>[x.id,x.name+' ('+n(x.size)+')']),view.list,take),only=select([['',T('Everybody','ทุกคน')],['new',T('Never contacted','ยังไม่เคยติดต่อ')],['mine',T('Mine','ของฉัน')],['free',T('Without a salesperson','ยังไม่มีผู้ดูแล')]],view.only,v=>{view.only=v;view.page=1;load();});
  host.replaceChildren(pins.length?h('div','ld-pins',...pins.map(x=>{const b=btn(x.name,()=>take(x.id),'ld-pin'+(x.id===view.list?' active':''));b.append(' ',h('span','ld-size',n(x.size)));b.setAttribute('aria-pressed',String(x.id===view.list));return b;})):'',h('div','toolbar',field('List','รายชื่อ',pick),field('Search','ค้นหา',find,'search'),field('Show','แสดง',only)),out);
  async function load(){
   const me=++turn;out.replaceChildren(h('p','muted',T('Loading…','กำลังโหลด…')));let r;
   try{r=await AQMore.find(view.q,q=>call('people',{list:view.list,q,only:view.only,page:view.page}));}catch(e){if(me===turn)out.replaceChildren(h('p','form-error',e.message),btn(T('Try again','ลองอีกครั้ง'),load));return;}
   if(me!==turn||!out.isConnected)return;const turnPage=()=>pager({page:r.page,pages:r.pages,total:r.total},p=>{view.page=p;load();});
   out.replaceChildren(h('div','between rowgap',h('strong','',n(r.total)+' '+T('people','ราย')),h('span','muted small',T('Newest first','ใหม่สุดอยู่บน'))),r.items.length?h('div','table-wrap ld-table',h('table','',h('thead','',h('tr','',...[['Name','ชื่อ'],['Phone','เบอร์โทร'],['E-mail','อีเมล'],['Came in','เข้ามาเมื่อ'],['Last contact','ติดต่อล่าสุด'],['Salesperson','ผู้ดูแล']].map(x=>h('th','',T(...x))))),h('tbody','',...r.items.map(x=>h('tr','',h('td','',btn(x.name||x.email||x.phone||T('No name','ไม่มีชื่อ'),()=>openContact(x.id),'link-button'),x.company?h('div','muted small',x.company):''),h('td','ld-nowrap',phone(x.phone)),h('td','',x.email||'—'),h('td','ld-nowrap',day(x.made)),h('td','',x.last?h('span','',day(x.last.at),h('span','muted small',' · '+(KIND[x.last.kind]?T(...KIND[x.last.kind]):x.last.kind))):pill(T('Never','ยังไม่เคย'),'held')),h('td','',x.owner||(x.hubspot_owner?h('span','muted',x.hubspot_owner+' (HubSpot)'):'—'))))))):h('p','muted',T('Nobody matches.','ไม่พบรายชื่อ')),r.pages>1?turnPage():'');
  }
  await load();
 }
 function renderLists(v,inbox){const host=h('div','rowgap');v.replaceChildren(head('Leads','Leads','Everybody who showed interest, list by list as in HubSpot. Open a name to call, write or plan the next step.','คนที่สนใจเรา แยกตามรายชื่อเหมือนใน HubSpot กดชื่อเพื่อโทร เขียนอีเมล หรือวางงานต่อ'),tabs(render,inbox),host);draw(host);}
 return Object.freeze({ready,tabs,lists:()=>ready()&&part==='lists',render:renderLists,reset(){lists=null;off=false;part='lists';view={list:'',q:'',only:'',page:1};}});
})();
