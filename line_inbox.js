'use strict';
// LINE inbox V1: no send, no auto-link, no browser storage; all reads/writes pass the CRM gateway.
function linePanel(caseId=null){
 const panel=h('section','panel line-panel');
 const title=T('LINE inbox','กล่องข้อความ LINE');
 const host=h('div','rowgap');
 let active=false,threadId=null,page=1,threadPage=1,scope='all',serial=0,timer=null,selectedCase='';
 function panelVisible(){return panel.isConnected&&(!panel.closest('#drawer-body')||$('mask').classList.contains('open'))}
 function resetTimer(){if(timer!==null)clearTimeout(timer);timer=null;}
 function schedule(){resetTimer();if(active&&panelVisible())timer=setTimeout(()=>{if(!active||!panelVisible())return;if(document.hidden||panel.contains(document.activeElement)&&['SELECT','INPUT','TEXTAREA'].includes(document.activeElement.tagName)){schedule();return}load(false)},30000);}
 function showError(e){host.replaceChildren(notice(T('LINE inbox unavailable: ','กล่อง LINE ยังไม่พร้อม: ')+e.message,T('LINE inbox unavailable: ','กล่อง LINE ยังไม่พร้อม: ')+e.message,true));}
 function stamp(v){try{return new Intl.DateTimeFormat(lang==='th'?'th-TH':'en-GB',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Bangkok'}).format(new Date(v))}catch{return '—'}}
 function captionId(id){return 'LINE #'+String(id).slice(0,8).toUpperCase()}
 async function command(route,b){const was=threadId;const old=++serial;resetTimer();host.replaceChildren(h('p','muted small',T('Saving…','กำลังบันทึก…')));try{await api(route,b);if(old!==serial||!panel.isConnected)return;threadId=was;await load(true)}catch(e){if(old===serial&&panel.isConnected){showError(e);schedule()}}}
 function openThread(id){threadId=id;threadPage=1;selectedCase='';load(true)}
 function back(){threadId=null;load(true)}
 function renderList(d){
  const filters=[];if(session.role==='manager'&&!caseId)filters.push(field('LINE threads','บทสนทนา LINE',select([['all',T('All','ทั้งหมด')],['unlinked',T('Unlinked · manager review','ยังไม่ผูกลูกค้า · ผู้จัดการตรวจสอบ')],['linked',T('Linked','ผูกลูกค้าแล้ว')]],scope,v=>{scope=v;page=1;load(true)})));
  const cards=d.items.map(t=>h('div','activity-item',h('div','between',h('strong','',t.case_name||captionId(t.id)),pill(t.case_id?T('Linked','ผูกแล้ว'):T('Unlinked','ยังไม่ผูก'),'held')),h('p','muted small',captionId(t.id)+' · '+stamp(t.last_at)+' · '+n(t.unreviewed)+' '+T('unreviewed','ยังไม่ตรวจ')),btn(T('Open LINE conversation','เปิดบทสนทนา LINE'),()=>openThread(t.id))));
  host.replaceChildren(...filters,...(cards.length?cards:[h('p','muted',T('No LINE conversations yet. New direct messages appear here after the receiver is enabled.','ยังไม่มีบทสนทนา LINE ข้อความใหม่จะแสดงเมื่อเปิดตัวรับข้อความแล้ว'))]),pager(d,p=>{page=p;load(true)}));
 }
 function renderThread(d){
  const linked=!!d.case_id,controls=[btn(T('Back to inbox','กลับกล่องข้อความ'),back)];
  if(linked)controls.push(btn(T('Open customer case','เปิดงานขายลูกค้า'),()=>crmOpenCase(d.case_id)));
  const info=h('div','activity-item',h('strong','',d.case_name||captionId(d.id)),h('p','muted small',captionId(d.id)+' · '+(linked?T('Linked by a manager','ผูกโดยผู้จัดการ'):T('Identity not yet linked','ยังไม่ยืนยันการเชื่อมลูกค้า'))),h('div','chips',controls));
  const actions=[];
  if(session.role==='manager'&&!linked){
   const choices=[['',T('Select existing sales case','เลือกงานขายเดิม')],...crmDemo.leads.map(l=>[l.id,l.name+(l.company?' · '+l.company:'')])];
   const pick=select(choices,selectedCase,v=>{selectedCase=v});const ok=btn(T('Confirm link','ยืนยันผูกลูกค้า'),()=>{if(!pick.value){alert(T('Choose an existing case first.','เลือกงานขายก่อน'));return}if(confirm(T('Confirm you independently verified this LINE conversation belongs to the selected customer. This is not consent to send.','ยืนยันว่าตรวจสอบแล้วว่าบทสนทนานี้เป็นลูกค้ารายที่เลือก ไม่ใช่การอนุญาตส่งข้อความ')))command('line_link',{thread_id:d.id,case_id:pick.value,confirmed:true})},'btn primary');
   actions.push(h('div','activity-item',h('p','muted small',T('Link only after confirming the customer through trusted evidence. Create a sales case from the directory if needed.','ผูกเฉพาะเมื่อยืนยันลูกค้าจากหลักฐานที่เชื่อถือได้ หากยังไม่มีงานขายให้สร้างจากรายชื่อลูกค้าก่อน')),field('Customer case','งานขายลูกค้า',pick),ok));
  }else if(session.role==='manager'&&linked){actions.push(btn(T('Unlink customer','ยกเลิกการผูกลูกค้า'),()=>{if(confirm(T('Remove this link? The LINE messages remain in the manager inbox.','ยกเลิกการผูกหรือไม่ ข้อความจะกลับไปอยู่ในกล่องของผู้จัดการ')))command('line_unlink',{thread_id:d.id,case_id:d.case_id,confirmed:true})}));}
  const cards=d.items.map(m=>h('div','activity-item',h('div','between',h('span','muted small',stamp(m.event_at)),pill(m.reviewed?T('Reviewed','ตรวจแล้ว'):T('New','ใหม่'),m.reviewed?'':'present')),h('p','message-text',m.kind==='text'?m.body:T('Non-text message: ','ข้อความประเภทสื่อ: ')+m.kind+T(' · Content not downloaded',' · ไม่ได้ดาวน์โหลดเนื้อหา')),...(m.reviewed?[]:[btn(T('Mark reviewed','ทำเครื่องหมายว่าตรวจแล้ว'),()=>command('line_review',{thread_id:d.id,message_id:m.id}))])));
  host.replaceChildren(info,...actions,...(cards.length?cards:[h('p','muted',T('No visible messages.','ไม่มีข้อความที่แสดงได้'))]),pager(d,p=>{threadPage=p;load(true)}));
 }
 async function load(interactive){const req=++serial;resetTimer();if(interactive)host.replaceChildren(h('p','muted small',T('Loading LINE…','กำลังโหลด LINE…')));try{const d=threadId?await api('line_thread',{thread_id:threadId,page:threadPage}):await api('line_inbox',{page,scope,...(caseId?{case_id:caseId}:{})});if(req!==serial||!active||!panelVisible())return;if(!d||!Array.isArray(d.items))throw Error(T('Invalid LINE response','ข้อมูล LINE ไม่ถูกต้อง'));if(threadId)renderThread(d);else renderList(d)}catch(e){if(req===serial&&active&&panel.isConnected)showError(e)}finally{if(req===serial)schedule()}}
 const toggle=btn(T('Open LINE inbox','เปิดกล่อง LINE'),()=>{active=!active;serial++;resetTimer();toggle.textContent=active?T('Close LINE inbox','ปิดกล่อง LINE'):T('Open LINE inbox','เปิดกล่อง LINE');refresh.hidden=!active;host.replaceChildren();if(active)load(true)});
 const refresh=btn(T('Refresh LINE','รีเฟรช LINE'),()=>load(true));refresh.hidden=true;
 panel.append(h('div','between',h('h2','',title),h('div','chips',toggle,refresh)),h('p','muted small',T('Direct inbound messages only. Reviewed does not mean replied. No messages are sent from CRM. Updates every 30 seconds while open.','ข้อความเข้าจากแชทส่วนตัวเท่านั้น ตรวจแล้วไม่ใช่ตอบแล้ว CRM ไม่ส่งข้อความ อัปเดตทุก 30 วินาทีเมื่อเปิด')),host);
 return panel;
}
