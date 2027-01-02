'use strict';
/* Sales Workspace V2. Server state remains authoritative; no customer data in localStorage. */
let salesRuntime=null,salesActivities=[],salesProgress=[],salesActivityTotal=0;
let salesEmail={mailboxes:[],items:[],capabilities:{}};
let salesFunnelPeriod='all',salesConversationTab='email';
(function(global){
 const outcomes={contacted:['Contacted','ติดต่อแล้ว'],no_answer:['No answer','ยังไม่รับสาย / ยังไม่ตอบ'],response:['Responded','ตอบกลับแล้ว'],interested:['Interested','สนใจ'],not_interested:['Not interested','ไม่สนใจ'],deal:['Deal won','ได้ดีล'],follow_up:['Follow-up completed','ติดตามแล้ว'],note:['Internal note','บันทึกภายใน']};
 const localTime=()=>new Date().toLocaleString('sv-SE',{timeZone:'Asia/Bangkok'}).slice(0,16).replace(' ','T');
 const when=value=>{if(!value)return '—';const d=new Date(value);return Number.isNaN(d.valueOf())?'—':d.toLocaleString(lang==='th'?'th-TH':'en-GB',{timeZone:'Asia/Bangkok',dateStyle:'medium',timeStyle:'short'})};
 const enabled=key=>!!salesRuntime?.[key];
 const tx=(x)=>T(...x);
 function apply(s){salesRuntime=s.sales_v2||null;salesActivities=s.sales_activities||[];salesProgress=s.sales_progress||[];salesActivityTotal=s.sales_activity_total||0;salesEmail=s.email||{mailboxes:[],items:[],capabilities:{}};}
 function activity(id,channel='Phone',seed={}){
  if(AQTeam.stop(id))return;if(!enabled('activities')){crmMessage(id);return;}
  if(crmNeedLead(id))return;
  const lead=crmLead(id)||crmDemo.leads[0];
  const pick=crmPickLead(lead.id,!!id),date=crmInput('happened_at',localTime(),'datetime-local',true);
  const owners=ownerOptions().filter(x=>x[0]);
  const selectOwner=crmSelect('responsible_id',owners,seed.responsible_id||session.username);
  const dir=crmSelect('direction',[['Outbound',T('We contacted the customer','เราติดต่อไป')],['Inbound',T('Customer contacted / replied','ลูกค้าติดต่อ / ตอบกลับ')],['Internal',T('Internal note','บันทึกภายใน')]],seed.direction||'Outbound');
  const out=crmSelect('outcome',Object.entries(outcomes).map(([k,v])=>[k,tx(v)]),seed.outcome||'contacted');
  dir.addEventListener('change',()=>{if(dir.value==='Internal')out.value='note';});
  const follow=crmInput('followup',AQSalesDay.futureOnly(lead.followup),'date'),next=crmInput('next',AQSalesDay.futureOnly(lead.followup)?lead.next||'':'');next.maxLength=500;
  crmForm(T('Record sales activity','บันทึกกิจกรรมฝ่ายขาย'),[
   pick,h('div','crm-form-grid',field('Channel','ช่องทาง',crmSelect('channel',['Email','Phone','LINE','WhatsApp','LinkedIn','Meeting','Other'].map(x=>[x,x]),channel)),field('Direction','ประเภท',dir),field('Completed at · Bangkok time','ดำเนินการเมื่อ · เวลากรุงเทพฯ',date),field('Salesperson who handled this','ผู้ดำเนินการ',selectOwner),field('Result','ผลการติดต่อ',out)),
   crmField('Conversation / call notes','สรุปการคุย / โทรศัพท์','text',seed.text||'','textarea',true),
   h('div','crm-form-grid',field('Next follow-up date','วันที่ติดตามครั้งถัดไป',follow),field('Next action','สิ่งที่จะทำต่อ',next)),
   h('p','muted small',T('Records a completed action. The recorder and server timestamp are kept automatically. Drafting or opening Gmail does not count as sending.','ใช้บันทึกสิ่งที่ทำแล้ว ระบบเก็บชื่อผู้บันทึกและเวลาบันทึกให้อัตโนมัติ การร่างหรือเปิด Gmail ยังไม่นับว่าส่งแล้ว'))
  ],fd=>{const target=crmLead(value(fd,'lead'));if(!target)throw Error('Choose customer');return {op:'sales_activity_add',lead:target.id,version:target.version,channel:value(fd,'channel'),direction:value(fd,'direction'),outcome:value(fd,'outcome'),happened_at:value(fd,'happened_at')+':00+07:00',responsible_id:value(fd,'responsible_id'),text:value(fd,'text'),followup:value(fd,'followup'),next:value(fd,'next')};});
 }
 function activityCard(a){
  const actions=h('div','chips rowgap');
  if(!a.voided_at&&!AQTeam.locked(a.lead)&&(session.role==='manager'||a.created_by===session.username))actions.append(btn(T('Correct this entry','ยกเลิกบันทึกที่ลงผิด'),()=>{
   const reason=prompt(T('Why should this entry be excluded? The audit record will be retained.','เหตุผลที่ยกเลิกบันทึกนี้ (ยังเก็บประวัติการแก้ไขไว้)'));if(!reason?.trim())return;
   commitAction({op:'sales_activity_void',id:a.id,lead:a.lead,version:a.version,reason:reason.trim()}).then(()=>{render();if(crmCaseId)crmOpenCase(crmCaseId)}).catch(e=>alert(e.message));
  },'btn small'));
  if(crmCaseId!==a.lead)actions.append(btn(T('Open customer','เปิดลูกค้า'),()=>crmOpenCase(a.lead)));
  return h('div','activity-item'+(a.voided_at?' activity-voided':''),h('div','between',h('strong','',a.channel+' · '+tx(outcomes[a.outcome]||['Activity','กิจกรรม'])),pill(a.voided_at?T('Corrected / excluded','ยกเลิก / ไม่นับ'):tx(outcomes[a.outcome]||['Saved','บันทึกแล้ว']),a.outcome==='deal'?'present':'')),h('div','muted small',crmName(a.lead)+' · '+when(a.happened_at)),h('p','muted small',T('Handled by: ','ผู้ดำเนินการ: ')+ownerName(a.responsible_id)+T(' · Recorded by: ',' · ผู้บันทึก: ')+ownerName(a.created_by)),h('p','message-text',a.text),a.voided_at?h('p','muted small',a.void_reason):null,actions);
 }
 function callLink(id){
  const lead=crmVisible().find(x=>x.id===id),raw=String(lead?.phone||'').trim();
  // Support a single recorded number only; never infer a destination from free-form text.
  if(!raw||raw.length>80||!/^\+?[0-9 ().-]+$/.test(raw))return null;
  const number=raw.replace(/[ ().-]/g,'');
  if(!/^\+?[0-9]{7,15}$/.test(number))return null;
  const link=h('a','btn',T('Call customer','โทรหาลูกค้า'));
  link.href='tel:'+number;
  link.setAttribute('aria-label',T('Call recorded number ','โทรไปยังเบอร์ที่บันทึกไว้ ')+raw);
  return link;
 }
 function activitySection(id){
  const rows=salesActivities.filter(a=>(!id||a.lead===id)&&(AQTeam.locked(id)||crmVisible().some(l=>l.id===a.lead)));
  return section('Calls & sales activities','การโทรและกิจกรรมฝ่ายขาย',AQTeam.locked(id)?null:h('div','chips rowgap',id?callLink(id):null,btn(T('+ Log call','+ บันทึกโทรศัพท์'),()=>activity(id,'Phone'),'btn primary'),btn(T('+ Log email / activity','+ บันทึกอีเมล / กิจกรรม'),()=>activity(id,'Email'))),...rows.map(activityCard),!rows.length?h('p','muted small',T('No recorded activities yet.','ยังไม่มีกิจกรรมที่บันทึก')):null,AQTeam.count('activities',salesActivityTotal)>1000?h('p','muted small',T('Latest 1,000 activity entries are shown. Funnel uses all eligible records.','แสดงบันทึกล่าสุด 1,000 รายการ ส่วน Funnel ใช้ข้อมูลที่เข้าเกณฑ์ทั้งหมด')):null);
 }
 function progressFromLegacy(){
  const map=new Map();const row=id=>{if(!map.has(id))map.set(id,{lead:id});return map.get(id)};
  const put=(id,key,date)=>{const r=row(id);if(!r[key]||date<r[key])r[key]=date};
  for(const m of crmDemo.messages){if(m.direction==='Logged outbound')put(m.lead,'contacted_at',m.date+'T00:00:00+07:00');if(m.direction==='Inbound')put(m.lead,'responded_at',m.date+'T00:00:00+07:00');}
  for(const q of crmDemo.quotes.filter(q=>q.status==='Accepted'))for(const k of ['responded_at','interested_at','deal_at'])put(q.lead,k,q.updated_at||q.date+'T00:00:00+07:00');
  for(const b of crmDemo.bookings.filter(b=>['Confirmed','Visited'].includes(b.status)))for(const k of ['responded_at','interested_at','deal_at'])put(b.lead,k,b.created_at||b.date+'T00:00:00+07:00');
  return [...map.values()];
 }
 function funnelCounts(rows,{since=null,until=Date.now(),visibleIds=null}={}){
  const seen=new Set(),counts=[0,0,0,0];let missingContact=0;
  for(const r of rows){if(seen.has(r.lead)||visibleIds&&!visibleIds.has(r.lead))continue;seen.add(r.lead);
   const t=key=>r[key]?Date.parse(r[key]):NaN;const first=t('contacted_at');
   if(!Number.isFinite(first)){if(['responded_at','interested_at','deal_at'].some(k=>Number.isFinite(t(k))))missingContact++;continue;}
   if(first>until||since!==null&&first<since)continue;counts[0]++;
   const reached=['responded_at','interested_at','deal_at'].map(k=>Number.isFinite(t(k))&&t(k)>=first&&t(k)<=until);
   if(reached[0])counts[1]++;if(reached[0]&&reached[1])counts[2]++;if(reached.every(Boolean))counts[3]++;
  }
  return {counts,missingContact};
 }
 function funnel(){
  const now=Date.now(),since=salesFunnelPeriod==='30'?now-30*864e5:salesFunnelPeriod==='7'?now-7*864e5:null;
  const visibleIds=new Set(crmVisible().map(x=>x.id));const result=funnelCounts(enabled('funnel')?salesProgress:progressFromLegacy(),{since,until:now,visibleIds});
  const labels=[['Contacted','ติดต่อแล้ว'],['Response','ตอบกลับ'],['Interested','สนใจ'],['Deal won','ได้ดีล']];
  const graph=h('div','sales-funnel');graph.setAttribute('aria-label',T('Sales funnel','Funnel ฝ่ายขาย'));
  result.counts.forEach((count,i)=>{const base=result.counts[0],pct=base?count/base*100:0,bar=h('div','sales-funnel-fill');bar.style.width=pct+'%';bar.style.background=['#176b8b','#25849b','#279e95','#1c8461'][i];graph.append(h('div','sales-funnel-step',h('div','between',h('strong','',tx(labels[i])),h('strong','',n(count))),h('div','sales-funnel-track',bar),h('div','muted small',i===0?T('Unique sales cases first contacted in this period','งานขายไม่ซ้ำที่เริ่มติดต่อในช่วงนี้'):(base?pct.toFixed(1)+'%': '—')+T(' of contacted cases',' ของงานที่ติดต่อ'))));});
  return section('Sales funnel','Funnel ฝ่ายขาย',h('div','between rowgap',h('p','muted small',T('Counts unique sales cases. Repeat emails and calls within a case count once; separate cases for one company count separately.','นับงานขายไม่ซ้ำ ติดต่อซ้ำในงานเดิมนับครั้งเดียว หากบริษัทเดียวมีหลายงานจะนับแยกงาน')),field('First-contact period','ช่วงที่เริ่มติดต่อ',select([['all',T('All time','ทั้งหมด')],['30',T('Last 30 days','30 วันล่าสุด')],['7',T('Last 7 days','7 วันล่าสุด')]],salesFunnelPeriod,val=>{salesFunnelPeriod=val;render()}))),graph,h('p','muted small',T('Response uses a recorded customer reply. Interested uses a salesperson’s result. Deal uses a recorded win, accepted quotation or confirmed booking. Open/click signals do not advance this funnel.','ตอบกลับอิงคำตอบลูกค้าที่บันทึก สนใจอิงผลที่เซลล์ระบุ ได้ดีลอิงผลปิดงาน ใบเสนอราคาที่ตอบรับหรือการจองที่ยืนยัน การเปิด/คลิกไม่เลื่อน Funnel')),result.missingContact?h('p','muted small',n(result.missingContact)+' '+T('cases have a later result but no recorded first contact; excluded from this funnel.','งานมีผลลัพธ์แล้วแต่ไม่มีบันทึกการติดต่อครั้งแรก จึงยังไม่รวมใน Funnel')):null);
 }
 function closeDialog(d){d.close();d.remove();}
 function replyReceivingNotice(m,replyAddress=''){
  if(!m)return null;
  const address=replyAddress||m.reply_to||m.email||m.display_name||m.id||'—',r=m.reply_receiving;
  if(r&&r.scope==='reply_evidence_only'){
   const healthy=r.healthy===true&&r.status==='RECEIVING'&&r.receive_enabled===true&&r.mailbox_verified===true&&r.cursor_ready===true&&!r.last_error_code;
   const labels={RECEIVING_DISABLED:['Reply sync paused','หยุดการซิงก์คำตอบอยู่'],MAILBOX_NOT_VERIFIED:['Mailbox verification pending','รอยืนยันกล่องอีเมลรับคำตอบ'],RECEIVER_NOT_CONFIGURED:['Reply sync not connected','ยังไม่ได้เชื่อมการซิงก์คำตอบ'],INITIAL_SYNC_PENDING:['Initial reply sync pending','รอการซิงก์คำตอบครั้งแรก'],RECEIVER_HEARTBEAT_STALE:['Reply sync delayed','การซิงก์คำตอบล่าช้า']};
   const known=Object.hasOwn(labels,r.status),attention=!healthy&&(!known||r.status==='RECEIVER_HEARTBEAT_STALE');
   const title=healthy?T('Reply sync active','เปิดการซิงก์คำตอบแล้ว'):known?tx(labels[r.status]):T('Reply sync needs attention','ต้องตรวจสอบการซิงก์คำตอบ');
   const help=healthy?T('Matched replies appear in CRM. Full messages and attachments remain in your company inbox.','คำตอบที่เชื่อมกับอีเมลที่ส่งจะแสดงใน CRM ส่วนข้อความฉบับเต็มและไฟล์แนบอยู่ในกล่องอีเมลบริษัท'):T('Check your company inbox for new replies. Previously synchronized replies remain visible here.','ตรวจคำตอบใหม่ในกล่องอีเมลบริษัท คำตอบที่ซิงก์ไว้แล้วยังคงแสดงที่นี่');
   return h('div',attention?'form-error':'muted small',h('strong','',title+' · '+address),h('div','',help),r.last_success_at?h('div','',T('Last successful reply check: ','ตรวจคำตอบสำเร็จล่าสุด: ')+when(r.last_success_at)):null,attention?h('div','',T('Ask an administrator to check the receiving connection.','ให้ผู้ดูแลตรวจสอบการเชื่อมต่อรับคำตอบ')):null);
  }
  const error=m.reply_sync_error;
  if(error&&error!=='REPLY_SYNC_NOT_ENABLED')return h('p',error==='POLL_IN_PROGRESS'?'muted small':'form-error',error==='POLL_IN_PROGRESS'?T('Reply sync is in progress for ','กำลังดึงคำตอบจากบัญชี ')+address:T('Reply sync needs attention for ','การดึงคำตอบมีข้อผิดพลาดในบัญชี ')+address+T('. Check Gmail for new replies and ask the administrator to check the connection.','. กรุณาตรวจคำตอบใน Gmail และให้ผู้ดูแลตรวจการเชื่อมต่อ'));
  return m.provider==='brevo'?h('p','muted small',T('Reply sync is not connected for ','ยังไม่ได้เชื่อมการซิงก์คำตอบสำหรับ ')+address+T('. Check your company inbox and record the sales result in this case.','. ตรวจคำตอบในกล่องอีเมลบริษัทแล้วบันทึกผลการขายในงานนี้')):null;
 }
 function emailComposer(id,seed={}){
  if(!AQV4Workspace.realActionAllowed())return;
  if(crmNeedLead(id))return;const lead=crmLead(id)||crmDemo.leads[0],profile=global.AQTeamWorkspace?.profile()||{};
  if(AQShared.viewer(lead.id)){alert(T('Only the primary salesperson or a manager can e-mail this customer from the CRM.','การส่งอีเมลจาก CRM ถึงลูกค้ารายนี้ทำได้เฉพาะผู้ดูแลหลักหรือ Manager'));return;}
  const d=h('dialog','crm-modal email-composer'),form=h('form','crm-form');d.setAttribute('aria-label',T('Compose email','เขียนอีเมล'));form.addEventListener('submit',e=>e.preventDefault());
  const pick=crmPickLead(lead.id,!!id),to=crmInput('to',seed.to||lead.email||'','email',true),subject=crmInput('subject','','text',true),body=crmInput('text',profile.signature?'\n\n'+profile.signature:'','textarea',true);subject.maxLength=180;body.maxLength=10000;body.rows=10;
  const status=h('p','aq-team-status');status.setAttribute('role','status');let busy=false,attemptKey='',attemptId='',cloud=null;
  const mailboxes=salesEmail.mailboxes||[],options=mailboxes.map(m=>[m.id,(m.display_name||m.email||m.address||m.id)+(m.provider?' · '+m.provider.toUpperCase():'')]);
  const preferred=mailboxes.find(m=>m.ready===true)||mailboxes.find(m=>m.provider==='brevo')||mailboxes[0];
  const mailbox=crmSelect('mailbox_id',[[ '',T('Choose a connected sender','เลือกบัญชีผู้ส่ง')],...options],preferred?.id||'');
  const selected=()=>mailboxes.find(m=>m.id===mailbox.value),provider=m=>String(m?.provider||(String(m?.id).startsWith('brevo')?'brevo':'gmail'));
  const senderSummary=h('div','email-sender-summary'),track=h('input','');track.type='checkbox';track.name='track_open';
  const trackedUrl=crmInput('link_url','','url'),trackedLabel=crmInput('link_label','','text');trackedUrl.maxLength=2000;trackedLabel.maxLength=100;
  const canSend=()=>!!selected()&&selected().enabled===true&&selected().ready===true;
  const recipient=()=>{const v=to.value.trim();if(!/^[^\s@<>;,\r\n]+@[^\s@<>;,\r\n]+\.[^\s@<>;,\r\n]+$/.test(v))throw Error(T('Enter one valid recipient email','กรอกอีเมลผู้รับหนึ่งรายให้ถูกต้อง'));return v;};
  const draft=()=>{AQV4Workspace.validateMessage(subject.value,body.value);const address=recipient();if(/[\r\n]/.test(subject.value)||!subject.value.trim()||!body.value.trim())throw Error(T('Enter a subject and message','กรอกหัวข้อและข้อความ'));return {to:address,subject:subject.value.trim(),text:AQOwnMail.plain(body.value.trim())};};
  const showError=e=>{status.className='form-error';status.textContent=e.message;};
  const own=AQOwnMail.composer({form,dialog:d,pick,to,subject,body,draft,showError,status,localTime,canRecord:enabled('activities'),quotes:()=>{const l=pick.querySelector('select').value;return crmDemo.quotes.filter(q=>q.lead===l&&q.issued_at&&(!seed.deal_id||q.deal_id===seed.deal_id)).sort((a,b)=>String(b.issued_at).localeCompare(String(a.issued_at)));}});
  const eml=btn(T('Download draft (.eml)','ดาวน์โหลดร่าง (.eml)'),()=>{try{const p=draft();const encoded=btoa(unescape(encodeURIComponent(p.subject))),plain=btoa(unescape(encodeURIComponent(p.text))).match(/.{1,76}/g).join('\r\n');const content='To: '+p.to+'\r\nSubject: =?UTF-8?B?'+encoded+'?=\r\nMIME-Version: 1.0\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\nX-Unsent: 1\r\n'+own.ccHeader()+'\r\n'+plain+'\r\n';const blob=new Blob([content],{type:'message/rfc822'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='Aquaverse_Email_Draft.eml';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);status.className='aq-team-status';status.textContent=T('Draft downloaded. Open it in your mail app, attach files if needed, then send there.','ดาวน์โหลดร่างแล้ว เปิดในโปรแกรมอีเมล แนบไฟล์ที่ต้องการแล้วส่งจากโปรแกรม');}catch(e){showError(e);}});
  const log=btn(T('Log an email I already sent','บันทึกอีเมลที่ส่งเองแล้ว'),()=>{try{const p=draft(),leadId=pick.querySelector('select').value;closeDialog(d);activity(leadId,'Email',{direction:'Outbound',outcome:'contacted',text:('To: '+p.to+own.ccLine()+'\nSubject: '+p.subject+'\n\n'+p.text).slice(0,4000)});}catch(e){showError(e);}});
  const close=btn(T('Close','ปิด'),()=>{if(!busy)closeDialog(d)});
  const send=btn(T('Review & send from the CRM','ตรวจสอบและส่งผ่าน CRM'),async()=>{
   if(busy)return;try{const p=draft(),m=selected();if(!form.reportValidity())return;if(!canSend())throw Error(T('This sender is not ready. You can use your company mailbox and log the email below.','บัญชีผู้ส่งยังไม่พร้อม ใช้กล่องอีเมลบริษัทแล้วบันทึกการส่งด้านล่างได้'));
    const attached=cloud?.wanted()?crmDemo.quotes.find(q=>q.id===quoteSelect.value):null;if(cloud?.wanted()&&!attached)throw Error(T('Choose an issued quotation','เลือกใบเสนอราคาที่ออกแล้ว'));
    const confirmation=[T('Send this email?','ยืนยันส่งอีเมลนี้หรือไม่?'),T('From: ','จาก: ')+(m.email||m.address||m.display_name),T('Reply-To: ','ตอบกลับถึง: ')+(m.reply_to||m.email||profile.email||''),T('To: ','ถึง: ')+p.to+own.ccNote(),T('Subject: ','หัวข้อ: ')+p.subject,attached?T('Attached PDF: ','แนบ PDF: ')+(attached.number||attached.external_ref||''):T('No PDF or other file is attached.','ไม่มี PDF หรือไฟล์แนบในอีเมลนี้')].join('\n\n');if(!confirm(confirmation))return;
    const trackingAllowed=provider(m)!=='brevo';const payload={op:'email_queue',lead:pick.querySelector('select').value,mailbox_id:mailbox.value,...p,confirmed:true,track_open:trackingAllowed&&track.checked,link_url:trackingAllowed?trackedUrl.value.trim():'',link_label:trackingAllowed?trackedLabel.value.trim():''};
    const key=JSON.stringify(payload);if(key!==attemptKey){attemptKey=key;attemptId=requestId();}busy=true;form.querySelectorAll('button,input,select,textarea').forEach(e=>{e.disabled=true});status.className='aq-team-status';status.textContent=T('Queuing email…','กำลังนำอีเมลเข้าคิว…');
    if(attached)await cloud.send(attached,payload,t=>{status.textContent=t});else await commitAction({...payload,request_id:attemptId});closeDialog(d);render();if(crmCaseId)crmOpenCase(crmCaseId);
   }catch(e){showError({message:AQOwnMail.queueSays(e.message)});}finally{busy=false;if(d.isConnected){form.querySelectorAll('button,input,select,textarea').forEach(e=>{e.disabled=false});updateSender();}}
  });
  const tracking=h('details','email-tracking-options',h('summary','',T('Tracking options','ตัวเลือกติดตาม')),h('label','checkbox-line',track,T('Record open signals (image requests)','บันทึกสัญญาณเปิดเมล (การโหลดรูป)')),h('div','crm-form-grid',field('One tracked link · HTTPS','ลิงก์ที่ต้องการติดตาม · HTTPS',trackedUrl),field('Link label','ข้อความบนลิงก์',trackedLabel)),h('p','muted small',T('Open and click signals can be affected by image blocking, privacy proxies and security scans.','การบล็อกรูป ระบบความเป็นส่วนตัวและการสแกนลิงก์อาจทำให้สัญญาณคลาดเคลื่อน')));
  function updateSender(){const m=selected(),brevo=provider(m)==='brevo';send.disabled=!canSend();tracking.hidden=brevo||!m;track.disabled=trackedUrl.disabled=trackedLabel.disabled=brevo||!m;if(brevo){track.checked=false;trackedUrl.value='';trackedLabel.value='';}
   const name=m?.email||m?.address||T('No sender selected','ยังไม่ได้เลือกผู้ส่ง'),reply=m?.reply_to||profile.email||m?.email||'';senderSummary.replaceChildren(h('strong','',T('From: ','จาก: ')+name),h('div','',T('Reply-To: ','ตอบกลับถึง: ')+(reply||'—')),h('div',canSend()?'aq-team-status':'muted',canSend()?T('Ready. You will review and confirm before queuing this email.','พร้อมส่ง คุณจะได้ตรวจและยืนยันก่อนนำอีเมลเข้าคิว'):global.AQTeamWorkspace?.reason(m?.readiness_reason)||T('Connection setup pending','รอตั้งค่าการเชื่อมต่อ')),replyReceivingNotice(m,reply));
  }
  mailbox.addEventListener('change',updateSender);
  const quoteBox=h('div','email-quotation-help'),quoteSelect=crmSelect('quotation',[],''),preview=btn(T('Preview / download PDF','ดู / ดาวน์โหลด PDF'),()=>{const q=crmDemo.quotes.find(x=>x.id===quoteSelect.value);if(q)crmQuotePreview(q);});
  function updateQuotes(){const selectedLead=pick.querySelector('select').value,quotes=crmDemo.quotes.filter(q=>q.lead===selectedLead&&q.issued_at&&(!seed.deal_id||q.deal_id===seed.deal_id));quoteSelect.replaceChildren(...quotes.map(q=>{const o=h('option','',q.number||q.external_ref||q.id);o.value=q.id;return o;}));quoteBox.hidden=!quotes.length;preview.disabled=!quotes.length;}
  quoteBox.append(h('p','muted small',T('Need to attach an issued quotation? Download its PDF here, then attach and send it from your company mailbox. CRM sending in this release does not include attachments.','ต้องแนบใบเสนอราคาที่ออกแล้ว? ดาวน์โหลด PDF แล้วแนบส่งจากกล่องอีเมลบริษัท การส่งผ่าน CRM รุ่นนี้ยังไม่แนบไฟล์')),field('Issued quotation','ใบเสนอราคาที่ออกแล้ว',quoteSelect),h('div','chips',preview));
  pick.querySelector('select').addEventListener('change',e=>{const l=crmLead(e.target.value);if(l)to.value=l.email||'';to.dispatchEvent(new Event('input'));updateQuotes();});
  const manual=h('details','email-manual-options',h('summary','',T('Another mail program / quotation PDF','ใช้โปรแกรมอีเมลอื่น / ไฟล์ใบเสนอราคา')),h('p','muted small',T('Open a draft, attach your PDF, send from your mail app, then record the completed email.','เปิดร่าง แนบ PDF แล้วส่งจากโปรแกรมอีเมล จากนั้นบันทึกการส่งที่เสร็จแล้ว')),h('div','chips rowgap',eml),quoteBox,h('div','rowgap',log));manual.open=false;
  form.append(h('div','between modal-title',h('h2','',T('Compose email','เขียนอีเมล')),close),pick,field('To','ผู้รับ',to),own.ccField,field('Subject','หัวข้อ',subject),field('Message','ข้อความ',body),own.files,own.preview,status,h('div','modal-actions own-mail-actions',own.send,own.button),own.hint,own.panel,own.crmBox(field('Sending account','บัญชีผู้ส่ง',mailbox),senderSummary,tracking,h('div','modal-actions',send)),manual);global.AQTeamWorkspace?.requiredFields(form);AQV4Workspace.enhanceComposer({form,dialog:d,pick,to,subject,body,mailbox,seed});d.append(form);
  updateSender();updateQuotes();d.addEventListener('cancel',e=>{if(busy)e.preventDefault()});d.addEventListener('close',()=>d.remove(),{once:true});document.body.append(d);d.showModal();
  if(global.AQCloudMail?.on())void AQCloudMail.composer({form:tracking.parentElement,before:tracking,box:quoteBox,help:quoteBox.querySelector('p'),choice:quoteBox}).then(x=>{cloud=x}).catch(()=>{});
 }
 function emailPanel(id,scopedEmail=null){
  const mail=scopedEmail||salesEmail,mailboxes=mail.mailboxes||[];
  // Customer 360 supplies its own authorized, exact case scope from the server.
  const rows=(mail.items||[]).filter(x=>scopedEmail||((!id||x.lead===id)&&(AQTeam.locked(id)||crmVisible().some(l=>l.id===x.lead))));
  const labels={queued:['Queued','รอส่ง'],dispatching:['Sending / awaiting result','กำลังส่ง / รอผล'],accepted:['Accepted by provider','ผู้ให้บริการรับคำขอส่งแล้ว'],rejected:['Rejected','ส่งไม่สำเร็จ'],unknown:['Result not known: look in Gmail Sent or ask the recipient before sending again','ยังไม่ทราบผล ดูในกล่องส่งแล้วของ Gmail หรือถามผู้รับก่อนส่งซ้ำ'],cancelled:['Cancelled','ยกเลิกแล้ว']};
  const deliveryLabels={pending:['Delivery pending','รอผลการส่งถึง'],delivered:['Delivered','ส่งถึงแล้ว'],soft_bounce:['Temporary delivery failure','ส่งไม่ถึงชั่วคราว'],hard_bounce:['Bounced','ส่งไม่ถึง'],bounced:['Bounced','ส่งไม่ถึง'],blocked:['Blocked by provider','ผู้ให้บริการระงับการส่ง'],spam:['Spam complaint','มีรายงานสแปม'],unsubscribed:['Unsubscribed','ยกเลิกรับอีเมล'],deferred:['Delivery delayed','การส่งถึงล่าช้า']};
  const panel=section(scopedEmail?'Email engagement':'Email',scopedEmail?'ประวัติอีเมลและการตอบสนอง':'อีเมล',scopedEmail?h('p','muted small',T('Email events linked to this customer’s authorized sales cases.','เหตุการณ์อีเมลที่เชื่อมกับงานขายของลูกค้าที่คุณมีสิทธิ์ดู')):h('div','chips rowgap',AQTeam.locked(id)?null:btn(T('+ Compose email','+ เขียนอีเมล'),()=>emailComposer(id),'btn primary'),btn(T('Refresh status','รีเฟรชสถานะ'),()=>refreshState(true))));
  if(!scopedEmail&&!mailboxes.length)panel.append(h('p','muted small',T('Email connection is pending. Open a draft in your company mailbox and record the completed email in this case.','กำลังรอเชื่อมอีเมล เปิดร่างในกล่องอีเมลบริษัทแล้วบันทึกการส่งที่เสร็จแล้วในงานขายนี้')));
  for(const m of mailboxes){const notice=replyReceivingNotice(m);if(notice)panel.append(notice);}
  if(mailboxes.some(m=>m.provider==='brevo'))panel.append(h('p','muted small',T('Provider acceptance, delivery, open signals and click signals are separate events.','การรับคำขอ การส่งถึง สัญญาณเปิด และสัญญาณคลิกเป็นคนละเหตุการณ์')));
  for(const e of rows){const caseInfo=scopedEmail?e:(crmLead(e.lead)||{}),state=e.status||'unknown';const flags=h('div','chips rowgap',pill(tx(labels[state]||labels.unknown),state==='accepted'?'present':'held'));
   if(Object.hasOwn(deliveryLabels,e.delivery_status))flags.append(pill(tx(deliveryLabels[e.delivery_status]),e.delivery_status==='delivered'?'present':'held'));
   if(e.replied_at)flags.append(pill(T('Reply received','ได้รับคำตอบแล้ว'),'present'));
   if(e.first_open_at)flags.append(pill(T('Open signal','สัญญาณเปิดเมล')));
   if(e.first_click_at)flags.append(pill(T('Click signal','สัญญาณคลิก')));
   const actions=h('div','chips rowgap');if(!scopedEmail&&state==='queued'&&!AQTeam.locked(e.lead))actions.append(btn(T('Cancel queued email','ยกเลิกอีเมลที่รอส่ง'),async()=>{try{await commitAction({op:'email_cancel',id:e.id,lead:e.lead});render();if(crmCaseId)crmOpenCase(crmCaseId)}catch(error){alert(error.message)}}));
   if(!scopedEmail&&e.replied_at&&!AQTeam.locked(e.lead))actions.append(btn(T('Record sales result','บันทึกผลการขาย'),()=>activity(e.lead,'Email',{direction:'Inbound',outcome:'response',text:e.latest_reply_snippet||''})));
   if(!scopedEmail&&crmCaseId!==e.lead)actions.append(btn(T('Open customer','เปิดลูกค้า'),()=>crmOpenCase(e.lead)));
   panel.append(h('article','activity-item',h('strong','',e.subject||T('Email','อีเมล')),h('div','muted small',(scopedEmail?(e.case_name||T('Sales case','งานขาย')):crmName(e.lead))+' · '+(e.to_email||e.to||'')+' · '+when(e.accepted_at||e.created_at)),flags,e.latest_reply_snippet?h('p','message-text',e.latest_reply_snippet):null,h('details','rowgap',h('summary','',T('Message and tracking details','ข้อความและรายละเอียดติดตาม')),h('p','message-text',e.body_text||e.text||''),e.provider?h('p','muted small',T('Provider: ','ผู้ให้บริการ: ')+e.provider):null,e.provider_message_id?h('p','muted small',T('Provider reference: ','เลขอ้างอิงผู้ให้บริการ: ')+e.provider_message_id):null,e.reply_to?h('p','muted small',T('Reply-To: ','ตอบกลับถึง: ')+e.reply_to):null,h('p','muted small',T('Queued: ','เข้าคิว: ')+when(e.created_at)),h('p','muted small',T('Provider accepted: ','ผู้ให้บริการรับคำขอ: ')+when(e.accepted_at)),h('p','muted small',T('Delivered: ','ส่งถึง: ')+when(e.delivered_at)),h('p','muted small',T('Bounced: ','ส่งไม่ถึง: ')+when(e.bounced_at)),h('p','muted small',T('Delivery last checked: ','ตรวจผลการส่งถึงล่าสุด: ')+when(e.last_checked_at)),h('p','muted small',T('Open signal: ','สัญญาณเปิด: ')+when(e.first_open_at)),h('p','muted small',T('Click signal: ','สัญญาณคลิก: ')+when(e.first_click_at)),h('p','muted small',T('Reply: ','ตอบกลับ: ')+when(e.replied_at)),h('p','muted small',T('Responsible salesperson: ','เซลล์ผู้ดูแล: ')+ownerName(caseInfo.owner)),h('p','muted small',T('Next follow-up: ','ติดตามครั้งถัดไป: ')+(caseInfo.followup||'—')),caseInfo.next_action||caseInfo.next?h('p','muted small',T('Next action: ','งานถัดไป: ')+(caseInfo.next_action||caseInfo.next)):null,h('p','muted small',T('Open and click signals can come from privacy services or security scans. They do not confirm a human response.','สัญญาณเปิดและคลิกอาจมาจากระบบความเป็นส่วนตัวหรือการสแกนความปลอดภัย จึงไม่ยืนยันว่าลูกค้าตอบกลับ'))),actions));
  }
  if(!rows.length)panel.append(h('p','muted small',T('No emails sent through CRM yet. Manual email records appear in sales activities.','ยังไม่มีอีเมลที่ส่งผ่าน CRM บันทึกการส่งเองแสดงในกิจกรรมฝ่ายขาย')));
  const mailTotal=scopedEmail?mail.total:AQTeam.count('email',mail.total);if(mailTotal>(mail.limit||200))panel.append(h('p','muted small',T('Showing the latest ','แสดงอีเมลล่าสุด ')+n(mail.limit||200)+T(' of ',' จาก ')+n(mailTotal)+T(' emails in this authorized scope.',' ฉบับในขอบเขตที่มีสิทธิ์ดู')));
  return panel;
 }
 function customerEmailPanel(email){
  if(!email||email.scope!=='visible_customer_cases'||!Array.isArray(email.items))return null;
  return emailPanel(undefined,email);
 }
 // Quotation readiness V2.1.1: mirror the saved-document prerequisites.
 // The backend still authorizes and issues the document; never save or issue implicitly.
 const nonblank=v=>String(v??'').trim().length>0;
 const issueEmail=v=>/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(String(v??'').trim());
 const isoDay=v=>{const s=String(v??'');if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;const d=new Date(s+'T00:00:00Z');return !Number.isNaN(d.valueOf())&&d.toISOString().slice(0,10)===s};
 // V2.1.3: visual requirements for quotation editing only. Do not make issue-only fields native required.
 function quoteFieldState(control,quoteDate){
  const key=control.name, val=String(control.value??'').trim();
  if(control.disabled)return {kind:'',draftError:'',issueError:''};
  const issueOnly=['terms','sender_name','sender_email'].includes(key);
  const draftRequired=!!control.required||['lead','status'].includes(key);
  const kind=issueOnly?'issue':draftRequired?'save':'';
  let draftError='',issueError='';
  const nativeInvalid=control.validity?.valid===false;
  if(draftRequired&&!val)draftError=T('This field is required.','กรุณาระบุข้อมูลนี้');
  else if(nativeInvalid)draftError=T('Check this value and its allowed format or range.','กรุณาตรวจสอบรูปแบบหรือค่าที่ระบุ');
  if(key==='sender_email'&&val&&!issueEmail(val))draftError=T('Enter a valid email address.','กรุณาระบุอีเมลในรูปแบบที่ถูกต้อง');
  if(issueOnly&&!val)issueError=T('Required to issue. You can still save a draft.','จำเป็นก่อนออกใบเสนอราคา · ยังบันทึกร่างได้');
  else if(issueOnly&&draftError)issueError=draftError;
  if(key==='valid_until'&&val&&(!isoDay(val)||(isoDay(quoteDate)&&val<quoteDate)))issueError=T('The expiry date must not precede the quotation date.','วันหมดอายุต้องไม่ก่อนวันที่ใบเสนอราคา');
  return {kind,draftError,issueError};
 }
 function decorateQuoteForm(form){
  form.classList.add('aq-qf-form');
  const title=h('h3','',T('Quotation checklist','ตรวจความพร้อมใบเสนอราคา'));
  const legend=h('div','aq-qf-legend',h('span','',h('strong','aq-qf-star','* '),T('Required to save','จำเป็นตอนบันทึก')),h('span','',h('strong','aq-qf-star',T('* Before issue ','* ก่อนออก ')),T('Required before issuing; draft can be saved','จำเป็นก่อนออกใบเสนอราคา แต่ยังบันทึกร่างได้')));
  const status=h('p','aq-qf-summary-status');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
  const groups=h('div','aq-qf-groups');
  const summary=h('section','aq-qf-summary',title,legend,status,groups,h('p','aq-qf-version','Quotation form V2.1.3'));
  form.insertBefore(summary,form.children[2]||null);
  const decorations=new WeakMap();let lastSignature='';
  const controls=()=>Array.from(form.querySelectorAll('input[name], select[name], textarea[name]'));
  function refresh(){
   const fields=controls(),date=fields.find(c=>c.name==='date')?.value||'';
   const rows=Array.from(form.querySelectorAll('.quote-line'));
   const draft=[],issue=[];
   for(const c of fields){
    const field=c.closest('.field'),label=field?.querySelector('label');
    if(!field||!label)continue;
    const s=quoteFieldState(c,date),problem=s.draftError||s.issueError;
    let ui=decorations.get(c);
    if(!ui&&(s.kind||problem)){
     const name=label.textContent.trim();
     const star=h('span','aq-qf-star',' *');star.setAttribute('aria-hidden','true');
     const tag=h('span','aq-qf-kind',T('Before issue','ก่อนออก'));
     const help=h('small','aq-qf-field-help');help.id=c.id+'-qf-help';
     const described=c.getAttribute('aria-describedby')||'';
     const invalid=c.getAttribute('aria-invalid');
     label.append(star,tag);field.append(help);
     ui={name,star,tag,help,described,invalid};decorations.set(c,ui);
    }
    if(ui){
     field.classList.toggle('aq-qf-required',!!s.kind);
     field.classList.toggle('aq-qf-missing',!!problem);
     ui.star.hidden=!s.kind;ui.tag.hidden=s.kind!=='issue';
     ui.help.textContent=problem||'';ui.help.hidden=!problem;
     const desc=[ui.described,problem?ui.help.id:''].filter(Boolean).join(' ');
     if(desc)c.setAttribute('aria-describedby',desc);else c.removeAttribute('aria-describedby');
     if(problem)c.setAttribute('aria-invalid','true');else if(ui.invalid!==null)c.setAttribute('aria-invalid',ui.invalid);else c.removeAttribute('aria-invalid');
    }
    if(!problem)continue;
    const row=rows.indexOf(c.closest('.quote-line'));
    const name=(row>=0?T('Item ','รายการที่ ')+(row+1)+' · ':'')+(ui?.name||label.textContent.trim());
    const item={key:c.id,name,control:c};
    if(s.draftError)draft.push(item);
    if(s.issueError)issue.push(item);
   }
   const lead=crmLead(fields.find(c=>c.name==='lead')?.value);
   if(!lead||!nonblank(lead.owner))issue.unshift({key:'owner',name:T('Assign a salesperson in the customer case','มอบหมายเซลล์ในงานขายลูกค้า'),control:null});
   const signature=JSON.stringify([draft.map(x=>[x.key,x.name]),issue.map(x=>[x.key,x.name])]);
   if(signature!==lastSignature){
    lastSignature=signature;
    status.textContent=draft.length||issue.length?T('Remaining checks: ','ยังต้องตรวจสอบ: ')+(draft.length+issue.length)+T(' across the two steps.',' รายการในสองขั้นตอน'):T('All fields in this checklist are complete. Save and review before issuing.','ข้อมูลตามรายการตรวจครบแล้ว บันทึกและตรวจสอบก่อนออกใบเสนอราคา');
    function group(name,items){
     return h('div','aq-qf-group',h('div','aq-qf-group-title',h('strong','',name),h('span',items.length?'aq-qf-count':'aq-qf-complete',items.length?String(items.length):T('Complete','ครบ'))),items.length?h('div','aq-qf-items',...items.map(x=>{
      if(!x.control)return h('p','aq-qf-item-note',x.name);
      const b=btn(x.name,()=>{if(!form.contains(x.control)||x.control.disabled)return;x.control.focus({preventScroll:true});x.control.scrollIntoView({block:'center',behavior:'auto'})},'aq-qf-jump');b.title=T('Go to this field','ไปยังช่องนี้');return b;
     })):h('p','aq-qf-done',T('No missing or invalid fields in this step.','ไม่มีช่องที่ขาดหรือผิดในขั้นตอนนี้')));
    }
    groups.replaceChildren(group(T('Save draft','บันทึกฉบับร่าง'),draft),group(T('Before issuing','ก่อนออกใบเสนอราคา'),issue));
   }
  }
  form.addEventListener('input',refresh);
  form.addEventListener('change',refresh);
  refresh();
  return refresh;
 }
 function quoteReadiness(q,lead=crmLead(q.lead),booked=crmDemo.bookings.some(b=>b.quote===q.id)){
  const d=q.details||{}, until=String(d.valid_until??'').trim();
  const checks=[
   {key:'owner',ok:!!lead&&nonblank(lead.owner),label:T('Assigned salesperson','เซลล์ผู้รับผิดชอบ'),value:lead&&nonblank(lead.owner)?ownerName(lead.owner):T('Not assigned','ยังไม่ได้มอบหมาย')},
   {key:'name',ok:nonblank(d.sender_name),label:T('Sender name','ชื่อผู้จัดทำ'),value:String(d.sender_name??'').trim()},
   {key:'email',ok:issueEmail(d.sender_email),label:T('Sender email','อีเมลผู้จัดทำ'),value:String(d.sender_email??'').trim()},
   {key:'terms',ok:nonblank(d.terms),label:T('Purchase / payment terms','เงื่อนไขซื้อ / ชำระเงิน'),value:nonblank(d.terms)?T('Recorded','ระบุแล้ว'):''},
   {key:'validity',ok:!until||(isoDay(until)&&isoDay(q.date)&&until>=q.date),label:T('Valid-until date (optional)','วันหมดอายุ (ไม่บังคับ)'),value:until||T('Not specified','ไม่ได้ระบุ')}
  ];
  const eligible=!!lead&&q.status==='Draft'&&!q.issued_at&&!booked;
  const ready=eligible&&checks.every(c=>c.ok);
  let total=null;try{const v=crmQuoteTotals(q).total;if(v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v)))total=Number(v)}catch{}
  return {checks,eligible,ready,total,provisional:!!lead&&(lead.origin==='line_intake'||/^LINE\s*#/.test(String(q.recipient??'')))};
 }
 function quoteReadinessCard(q){
  if(!enabled('quote_issue')||q.status!=='Draft'||q.issued_at)return null;
  const r=quoteReadiness(q), count=r.checks.filter(x=>x.ok).length;
  const missing=r.checks.filter(x=>!x.ok).map(x=>x.label);
  return h('div','aq-issue-readiness',h('div','between',h('strong','',T('Issuance readiness','ความพร้อมออกใบเสนอราคา')),pill(r.ready?T('Ready to review','พร้อมตรวจสอบ'):T('Not ready','ยังไม่พร้อม'),r.ready?'present':'held')),h('p','muted small',count+' / '+r.checks.length+' · '+(r.ready?T('Required fields complete. Confirm recipient, amount and terms.','ข้อมูลที่จำเป็นครบ โปรดตรวจผู้รับ ยอดเงิน และเงื่อนไข'):missing.length?T('Complete: ','กรอกเพิ่ม: ')+missing.join(' · '):T('This draft cannot be issued in its current state.','ร่างนี้ยังออกเอกสารไม่ได้ในสถานะปัจจุบัน'))),AQShared.priceNote(q),r.total===0?h('p','aq-issue-warning',T('Total is THB 0.00. Confirm an approved complimentary / zero-price offer or correct the price.','ยอดรวม 0.00 บาท ตรวจสอบราคาหรือยืนยันว่าเป็นรายการฟรีที่ได้รับอนุมัติ')):null,r.provisional?h('p','aq-issue-warning',T('Provisional customer identity: verify the recipient before issuing.','ข้อมูลลูกค้าจาก LINE ยังควรตรวจยืนยันชื่อผู้รับก่อนออกเอกสาร')):null,h('div','muted small aq-issue-version',T('Quotation readiness V2.1.1','ตรวจความพร้อมใบเสนอราคา V2.1.1')));
 }
 function openQuotePreparation(q,r){
  const old=$('crm-modal');if(old){if(old.open)old.close();old.remove()}
  const d=h('dialog','crm-modal');d.id='crm-modal';
  const lead=crmLead(q.lead),close=()=>{if(d.open)d.close();d.remove()};
  const canEdit=r.eligible&&!!lead;
  const assignment=canEdit&&session?.role==='manager'&&!r.checks.find(x=>x.key==='owner').ok;
  const edit=canEdit&&r.checks.some(x=>x.key!=='owner'&&!x.ok);
  const actions=h('div','chips rowgap',
   assignment?btn(T('Assign salesperson','มอบหมายเซลล์'),()=>{close();crmNewLead(null,lead)},'btn primary'):null,
   edit?btn(T('Complete quotation details','กรอกข้อมูลใบเสนอราคา'),()=>{close();crmQuote(q.lead,q)},assignment?'btn':'btn primary'):null,
   btn(T('Close','ปิด'),close));
  const rows=r.checks.map(c=>h('div','aq-issue-row',h('div','',h('strong','',c.label),h('div','muted small',c.value||T('Missing','ยังไม่ระบุ'))),pill(c.ok?T('Complete','ครบ'):T('Check','ต้องแก้'),c.ok?'present':'held')));
  d.append(h('div','between modal-title',h('h2','',T('Prepare quotation','เตรียมออกใบเสนอราคา'))),notice('Complete the saved fields below, then return to Quotations and issue. No quotation is issued or emailed here.','กรอกข้อมูลและบันทึกให้ครบ จากนั้นกลับมาที่ใบเสนอราคาแล้วกดออกเอกสาร หน้านี้ยังไม่ออกใบเสนอราคาหรือส่งอีเมล',true),h('div','aq-issue-checklist',...rows),...[!r.eligible?notice('This record is no longer an eligible draft. Refresh the CRM.','รายการนี้ไม่อยู่ในสถานะร่างที่ออกได้ กรุณารีเฟรช CRM',true):null].filter(Boolean),actions);
  d.addEventListener('close',()=>d.remove(),{once:true});document.body.append(d);d.showModal();
 }
 let issuingQuote=false;
 async function issue(q){
  if(!enabled('quote_issue')||issuingQuote||saveInFlight)return;
  const current=crmDemo.quotes.find(x=>x.id===q.id);
  if(!current||current.version!==q.version){alert(T('Quotation changed. Refresh and review the saved draft before issuing.','ใบเสนอราคามีการเปลี่ยนแปลง กรุณารีเฟรชและตรวจฉบับร่างล่าสุดก่อนออกเอกสาร'));return}
  const r=quoteReadiness(current);
  if(!r.ready){openQuotePreparation(current,r);return}
  if(r.total===null){alert(T('Saved total unavailable. Refresh and review the quotation.','ไม่พบยอดเงินที่บันทึก กรุณารีเฟรชและตรวจใบเสนอราคา'));return}
  const warnings=[r.total===0?T('WARNING: Total is zero. Confirm that this complimentary offer is approved.','คำเตือน: ยอดรวมเป็นศูนย์ โปรดยืนยันว่าเป็นรายการฟรีที่ได้รับอนุมัติ'):'',r.provisional?T('WARNING: Verify the actual recipient of this LINE case.','คำเตือน: ตรวจสอบชื่อผู้รับจริงของงานขายจาก LINE'):''].filter(Boolean);
  issuingQuote=true;
  if(!await AQShared.reviewIssue(current,[['Recipient','ผู้รับ',String(current.recipient??'')],['Salesperson','ผู้ดูแล',AQShared.quoteOwner(current)],['Total','ยอดรวม',crmMoney(r.total)]],warnings)){issuingQuote=false;return}
  try{
   await commitAction({op:'quote_issue',id:current.id,lead:current.lead,version:current.version,confirmed:true});
   render();if(crmCaseId)crmOpenCase(crmCaseId);const updated=crmDemo.quotes.find(x=>x.id===current.id);if(updated?.issued_at){crmQuotePreview(updated);AQSalesTools.issued(updated.id);}
  }catch(e){
   const msg=String(e?.message||'');
   alert(/HTTP 400/.test(msg)?T('The server rejected issuance. Review the saved salesperson, sender, terms and validity, then refresh.','ระบบยังไม่อนุญาตให้ออกใบเสนอราคา ตรวจข้อมูลเซลล์ ผู้จัดทำ อีเมล เงื่อนไข และวันที่ แล้วรีเฟรช')+'\n\n'+msg:T('Issuance was not confirmed. Refresh the CRM and check the record before retrying.','ยังยืนยันผลการออกใบเสนอราคาไม่ได้ กรุณารีเฟรชและตรวจสถานะก่อนลองใหม่')+'\n\n'+msg);
   // No automatic retry: the original request could have reached the server.
  }finally{issuingQuote=false}
 }
 function quoteStatus(q){
  crmForm(T('Update quotation response','บันทึกผลตอบรับใบเสนอราคา'),[field('Customer response','ผลตอบรับลูกค้า',crmSelect('status',[['Pending',T('Pending acceptance','รอตอบรับ')],['Accepted',T('Accepted','ตอบรับแล้ว')],['Declined',T('Declined','ปฏิเสธ')]],q.status)),h('p','muted small',T('Issued recipient, prices and terms remain fixed. Create another draft to revise the offer.','ชื่อผู้รับ ราคา และเงื่อนไขของฉบับที่ออกแล้วถูกล็อก สร้างร่างใหม่หากต้องแก้ข้อเสนอ'))],fd=>({op:'quote_save',id:q.id,lead:q.lead,deal_id:q.deal_id||undefined,version:q.version,recipient:q.recipient,address:q.address,external_ref:q.external_ref,date:q.date,lines:q.lines.map(l=>({...l,rate:String(l.rate)})),discount:String(q.discount),vat:q.vat===null?'':String(q.vat),tax_mode:q.tax_mode,details:q.details,status:value(fd,'status')}));
 }
 global.AQSalesWorkspace={apply,enabled,activity,activityCard,activitySection,emailComposer,emailPanel,customerEmailPanel,funnel,funnelCounts,issue,quoteStatus,quoteReadiness,quoteReadinessCard,decorateQuoteForm};
})(window);
