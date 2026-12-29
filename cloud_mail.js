/* Cloud e-mail for the CRM page: attach an issued quotation, connect the salesperson's own Gmail for replies, show managers whether the service works.
   Does nothing unless config.mailService is set. All rights are checked by the database; this file only shows and asks. */
(function(global){
 'use strict';
 const on=()=>!!global.AQ_CONFIG?.mailService,when=v=>v?new Date(v).toLocaleString(lang==='th'?'th-TH':'en-GB',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Bangkok'}):'—';
 const status=async()=>on()?AQAuth.mail('status').catch(()=>null):null;
 const RESULT={connected:['Your Gmail is connected. Drafts open ready to send, and customer replies appear in the customer history.','เชื่อม Gmail แล้ว แบบร่างจะขึ้นพร้อมส่ง และคำตอบของลูกค้าจะขึ้นในประวัติลูกค้า'],cancelled:['Gmail was not connected.','ยังไม่ได้เชื่อม Gmail'],expired:['The connection took too long. Press Connect Gmail again.','ใช้เวลานานเกินไป กดเชื่อม Gmail อีกครั้ง'],
  wrong_account:['That was a different Google account. Choose the same address you use to sign in to the CRM.','เลือกบัญชี Google ไม่ตรง กรุณาเลือกอีเมลเดียวกับที่ใช้เข้า CRM'],scope:['The permission was not ticked. Connect again and allow it.','ยังไม่ได้ติ๊กอนุญาตสิทธิ์ กรุณาเชื่อมใหม่แล้วกดอนุญาต'],failed:['Google did not complete the connection. Try again.','Google เชื่อมไม่สำเร็จ กรุณาลองอีกครั้ง']};
 let message=null;
 try{const u=new URL(location.href),m=u.searchParams.get('mailbox');if(m!==null){if(Object.hasOwn(RESULT,m))message=m;u.searchParams.delete('mailbox');history.replaceState(null,'',u.pathname+u.search+u.hash)}}catch{}
 async function connect(){const {url}=await AQAuth.mailStart();const u=new URL(url);if(u.origin!=='https://accounts.google.com')throw Error('Unexpected sign-in address');location.assign(u.href)}
 // My profile: reply receiving for this person only.
 function mailboxCard(){
  if(!on())return null;const box=section('My Gmail: ready drafts and customer replies','Gmail ของฉัน: แบบร่างพร้อมส่ง และคำตอบลูกค้า'),note=h('p','aq-team-status');note.setAttribute('role','status');box.append(note);if(message){note.textContent=T(...RESULT[message]);if(message!=='connected')note.className='form-error'}
  const draw=async()=>{const s=await status();if(!box.isConnected&&box.dataset.drawn)return;box.dataset.drawn='1';box.replaceChildren(box.firstElementChild,note);if(!s){box.append(h('p','muted small',T('This service is not available yet.','บริการนี้ยังไม่พร้อมใช้')));return}
   const m=s.mailbox||{},live=m.state==='connected',act=btn(live?T('Disconnect','ยกเลิกการเชื่อม'):m.state==='reconnect'?T('Connect again','เชื่อมใหม่'):T('Connect Gmail','เชื่อม Gmail'),async()=>{if(live&&!confirm(T('Stop ready drafts and customer replies from your Gmail?','หยุดสร้างแบบร่างและหยุดแสดงคำตอบของลูกค้าจาก Gmail ของคุณหรือไม่?')))return;act.disabled=true;note.className='aq-team-status';note.textContent='';try{if(live){await AQAuth.mail('disconnect');message=null;await draw()}else await connect()}catch(e){note.className='form-error';note.textContent=e.message;act.disabled=false}},live?'btn':'btn primary');
   box.append(h('div','chips',pill(live?T('Connected','เชื่อมแล้ว'):m.state==='reconnect'?T('Needs a new connection','ต้องเชื่อมใหม่'):T('Not connected','ยังไม่เชื่อม'),live?'present':'held'),h('span','muted small',m.email||'')),
    h('p','muted small',T('When you press Open in Gmail, the CRM puts a ready draft into your mailbox. You check it and press Send yourself; the CRM never sends from your Gmail. Google calls this right "manage drafts and send emails" because it has none for drafts alone. To find customer replies the CRM reads only sender, subject, date and a short preview, and keeps only replies to emails sent from the CRM.','เมื่อกด "เปิดใน Gmail" CRM จะวางแบบร่างที่พร้อมส่งไว้ในกล่องของคุณ คุณตรวจและกดส่งเอง CRM ไม่ส่งจาก Gmail แทนคุณ Google เรียกสิทธิ์นี้ว่า "จัดการฉบับร่างและส่งอีเมล" เพราะไม่มีสิทธิ์สำหรับแบบร่างอย่างเดียว ส่วนการหาคำตอบของลูกค้า CRM อ่านเฉพาะผู้ส่ง หัวข้อ วันที่ และข้อความตัวอย่างสั้น ๆ และเก็บเฉพาะคำตอบของอีเมลที่ส่งจาก CRM')),
    live?h('p','muted small',T('Last checked: ','ตรวจล่าสุด: ')+when(m.receiving?.last_success_at||m.connected_at)):null,h('div','chips rowgap',act))};
  void draw();return box}
 // Email settings: managers see whether the service itself is healthy.
 const JOB={mail:['Sending','การส่งอีเมล'],replies:['Reading replies','การรับคำตอบ']};
 function servicePanel(){
  if(!on())return null;const box=section('Mail service','ระบบส่งและรับอีเมล');void status().then(s=>{if(!s){box.append(h('p','muted small',T('The service is not installed yet.','ยังไม่ได้ติดตั้งบริการ')));return}
   const rows=(s.jobs||[]).map(j=>h('article','aq-team-card',h('strong','',T(...(JOB[j.job]||[j.job,j.job]))),h('div','chips',pill(!s.enabled||!j.enabled?T('Off','ปิด'):j.last_error?T('Needs attention','ต้องตรวจสอบ'):j.last_ok_at?T('Working','ทำงานปกติ'):T('Not run yet','ยังไม่ได้ทำงาน'),s.enabled&&j.enabled&&!j.last_error&&j.last_ok_at?'present':'held')),h('p','muted small',T('Last success: ','สำเร็จล่าสุด: ')+when(j.last_ok_at)),j.last_error?h('p','form-error',j.last_error+' · '+T('failed in a row: ','พลาดติดกัน: ')+j.failures):null));
   const q=s.queue||{};box.append(h('div','aq-team-grid',...rows),h('p','muted small',T('Waiting: ','รอส่ง: ')+(q.waiting||0)+' · '+T('Uncertain, check before writing again: ','ไม่แน่ใจว่าส่งแล้วหรือไม่ ตรวจก่อนส่งซ้ำ: ')+(q.uncertain||0)+' · '+T('Last result from Brevo: ','ผลล่าสุดจาก Brevo: ')+when(s.last_result_at)+' · '+T('Stop list: ','รายชื่อห้ามส่ง: ')+(s.suppressed||0)),
    s.send_scope==='internal'?notice('Test period: only company addresses can receive email from the CRM.','ช่วงทดสอบ: ส่งจาก CRM ได้เฉพาะอีเมลของบริษัทเท่านั้น'):'')});return box}
 // Email composer: the issued quotation goes out as a PDF.
 async function composer({form,before,box,help,choice,preview}){
  const s=await status();if(!s?.enabled||!s.attachments||!form.isConnected)return null;
  const tick=h('input','');tick.type='checkbox';tick.name='attach_quote';const language=crmSelect('attach_language',[['th','ไทย'],['en','English']],lang==='th'?'th':'en'),scope=s.send_scope==='internal'?notice('Test period: only company addresses can receive email from the CRM.','ช่วงทดสอบ: ส่งจาก CRM ได้เฉพาะอีเมลของบริษัทเท่านั้น'):null;
  help.textContent=T('The PDF is made from the issued quotation and sent with this email.','ระบบสร้าง PDF จากใบเสนอราคาที่ออกแล้วและแนบไปกับอีเมลนี้');box.prepend(h('label','checkbox-line',tick,T('Attach the issued quotation (PDF)','แนบใบเสนอราคาที่ออกแล้ว (PDF)')));choice.append(field('PDF language','ภาษาใน PDF',language));form.insertBefore(box,before);if(scope)form.insertBefore(scope,before);
  let kept=null;
  return{wanted:()=>tick.checked&&!box.hidden,
   async send(q,payload,progress){
    const key=JSON.stringify([q.id,q.version,language.value,payload]);
    // The same attachment is used again after a lost answer, so a second press cannot send a second email.
    if(kept?.key!==key){progress(T('Preparing the PDF…','กำลังสร้าง PDF…'));const pdf=await AQQuoteDocument.createPdf(q,{lead:crmLead(q.lead),totals:crmQuoteTotals(q),ownerName:ownerName(q.created_by),language:language.value});if(pdf.bytes.length>s.max_attachment_bytes)throw Error(T('The PDF is larger than 5 MB.','PDF ใหญ่เกิน 5 MB'));
     progress(T('Uploading the PDF…','กำลังอัปโหลด PDF…'));kept={key,id:(await AQAuth.mailAttach({lead:q.lead,quote:q.id,filename:pdf.filename,bytes:pdf.bytes})).id}}
    progress(T('Queuing email…','กำลังนำอีเมลเข้าคิว…'));const {op,request_id,...body}=payload;await AQAuth.mail('queue',{...body,attachment_id:kept.id});await refreshState()}}}
 global.AQCloudMail=Object.freeze({on,mailboxCard,servicePanel,composer,takeMessage:()=>message});
})(window);
