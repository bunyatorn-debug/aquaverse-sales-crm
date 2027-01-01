'use strict';
/* Team view: a salesperson sees the work of the whole team as in HubSpot, but changes only the own customers. 1 Jan 2027, wish of the owner.
   Rights are enforced by the database (state.team_view); this file only shows them. Without the database change, or switched off, or for a manager, nothing here does anything.
   The own customers stay in crmDemo, as before; the customers of the others are kept apart here. So every form offers only customers that the person may change. */
(function(global){
 const KINDS=['leads','messages','quotes','bookings','notes'],none=()=>Object.fromEntries(KINDS.map(k=>[k,[]])),V4=()=>global.AQV4Workspace;
 const LISTS=['deals','tasks','overview','scoped_records','inbox'];
 let on=false,mode='mine',rest=none(),counts={};
 const me=()=>session?.username,mine=l=>!!l&&(l.owner===me()||AQShared.isMember(l.id,me()));
 const other=()=>!!crmOwner&&crmOwner!==me(),wide=()=>on&&(mode==='team'||other());
 function reset(){on=false;mode='mine';rest=none();counts={};}
 // The start data: own rows go on to the page as before, the others stay here.
 function split(s){
  if(s?.team_view!==true||session?.role==='manager'){reset();return s;}
  on=true;rest=none();const own=new Set((s.leads||[]).filter(mine).map(l=>l.id)),out={...s},id=(k,x)=>k==='leads'?x.id:x.lead;
  for(const k of KINDS){out[k]=(s[k]||[]).filter(x=>own.has(id(k,x)));rest[k]=(s[k]||[]).filter(x=>!own.has(id(k,x)));}
  counts={activities:s.own_activity_total,email:s.email?.own_total};return out;
 }
 const all=k=>on?[...crmDemo[k],...rest[k]]:crmDemo[k],rows=k=>wide()?all(k):crmDemo[k];
 const find=(k,id)=>crmDemo[k].find(x=>x.id===id)||rest[k].find(x=>x.id===id);
 const lead=id=>crmDemo.leads.find(l=>l.id===id)||rest.leads.find(l=>l.id===id);
 // Locked: can be read, not changed. Unknown customers count as locked; the database decides in the end.
 const locked=id=>on&&!!id&&!mine(lead(id)),lockedQuote=q=>on&&!crmDemo.quotes.some(x=>x.id===q.id)&&(q.lead?locked(q.lead):true);
 // A record that a window loaded later (deal, list): to the own rows only when it is an own customer.
 function add(k,row){(on&&!mine(k==='leads'?row:lead(row.lead))?rest:crmDemo)[k].push(row);}
 const quoteOwner=q=>lockedQuote(q)?ownerName(lead(q.lead||find('quotes',q.id)?.lead)?.owner):'';
 const count=(k,v)=>on&&!wide()&&counts[k]!==undefined&&counts[k]!==null?counts[k]:v;
 const taken=key=>on&&key?rest.leads.find(l=>l.company_key===key):undefined;
 const name=d=>on&&d?.can_edit===false?d.owner_name||ownerName(d.owner):'';
 const own=()=>on?{only_mine:true}:{};
 // "My work": the lists are asked for exactly as before the team view. A window of one customer always shows everything.
 function ask(route,body){
  if(!on||wide()||!body)return body;if(route==='line_inbox')return body.case_id?body:{...body,only_mine:true};if(route!=='action'||body.op!=='v4')return body;
  const f=body.filters||{},one=body.company_key||body.contact_id||f.company_key||f.contact_id;
  return LISTS.includes(body.action)||body.action==='history_list'&&!one?{...body,only_mine:true}:body;
 }
 const who=l=>l?.owner?T('Handled by ','ดูแลโดย ')+ownerName(l.owner):T('Nobody looks after this customer yet','ลูกค้ารายนี้ยังไม่มีผู้ดูแล');
 const say=l=>who(l)+T('. You can read everything, but only this salesperson or a manager can change it.',' คุณดูได้ทั้งหมด แต่แก้ไขได้เฉพาะผู้ดูแลหรือผู้จัดการ');
 const sayNobody=l=>who(l)+T('. You can read everything. Ask a manager to put it in your name before you work on it.',' คุณดูได้ทั้งหมด ถ้าจะทำงานกับลูกค้ารายนี้ ให้ผู้จัดการใส่ชื่อคุณก่อน');
 const words=l=>l?.owner?say(l):sayNobody(l);
 function stop(id){if(!locked(id))return false;alert(words(lead(id)));return true;}
 const notice=l=>h('div','tv-notice',h('strong','',T('View only','ดูได้อย่างเดียว')),h('span','',words(l)));
 function choose(v){mode=v;V4().setOwner('');global.aqV4ScopeChanged();}
 function bar(page){
  if(!on||!['overview','deals','tasks','quotes','bookings','conversations'].includes(page))return null;
  const button=(v,label)=>{const active=!other()&&mode===v,b=btn(label,()=>choose(v),'btn'+(active?' active':''));b.dataset.team=v;b.setAttribute('aria-pressed',String(active));return b;};
  const hint=other()?T('Work of ','งานของ ')+ownerName(crmOwner)+T(' · view only',' · ดูได้อย่างเดียว'):mode==='team'?T('You see the work of everybody. You can change only your own customers.','เห็นงานของทุกคน แก้ไขได้เฉพาะลูกค้าของคุณ')+(page==='overview'?T(' The follow-ups and next steps below are your own.',' ส่วนงานที่ต้องติดตามด้านล่างยังเป็นของคุณเอง'):''):'';
  const box=h('div','tv-bar',h('div','tv-switch',button('mine',T('My work','งานของฉัน')),button('team',T('Whole team','ทั้งทีม'))),hint?h('span','muted small',hint):null);box.firstChild.setAttribute('role','group');box.firstChild.setAttribute('aria-label',T('Whose work to show','เลือกดูงานของใคร'));return box;
 }
 global.AQTeam=Object.freeze({on:()=>on,wide,split,reset,all,rows,find,lead,locked,lockedQuote,add,quoteOwner,count,taken,name,own,ask,stop,notice,bar,who});
})(window);
