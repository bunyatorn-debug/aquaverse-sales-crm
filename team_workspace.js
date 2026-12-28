'use strict';
/* Team Workspace V3. Authorization, membership and sender identities are checked by the server. */
(function (global) {
 let capabilities=null, profile=null, snapshot=null, loadSerial=0;
 const PAGES=['team','profile','email-settings'];
 const isManager=()=>session?.role==='manager';
 const date=value=>{if(!value)return '—';const d=new Date(value);return Number.isNaN(d.valueOf())?'—':d.toLocaleString(lang==='th'?'th-TH':'en-GB',{timeZone:'Asia/Bangkok',dateStyle:'medium',timeStyle:'short'});};
 const roleName=role=>role==='manager'?T('Manager','ผู้จัดการ'):T('Sales','ฝ่ายขาย');
 const bool=value=>value===true;
 function apply(state){capabilities=state.team_v3||null;profile=state.profile||profile;if(state.team_state)snapshot=state.team_state;if(profile&&session&&profile.id===session.username){const roleBefore=session.role;session.display_name=profile.display_name||session.display_name;session.role=profile.role||session.role;if(roleBefore!==session.role&&typeof nav==='function')nav();const user=$('top-user');if(user)user.textContent=session.display_name+' · '+session.role;}}
 function reset(){capabilities=null;profile=null;snapshot=null;++loadSerial;}
 function supports(page){return PAGES.includes(page);}
 function pages(){return [['profile','♙','My profile','โปรไฟล์ของฉัน'],...(isManager()?[['team','♧','Team','จัดการทีม'],['email-settings','✉','Email settings','ตั้งค่าอีเมล']]:[])];}
 function reason(code){const messages={COMPANY_EMAIL_REQUIRED:['Use your verified company email to send','ใช้อีเมลบริษัทที่ยืนยันแล้วเพื่อส่ง'],DISCOVERY_EXPIRED:['The connection check needs refreshing','ต้องตรวจการเชื่อมต่อใหม่'],TRANSACTIONAL_EMAIL_DISABLED:['Transactional email is disabled in Brevo','ยังไม่เปิด Transactional email ใน Brevo'],VERIFIED_SENDER_REQUIRED:['Choose a sender with a verified domain','เลือกผู้ส่งที่ยืนยันโดเมนแล้ว'],SENDING_PAUSED:['Sending is paused','พักการส่งอยู่'],WORKER_NOT_CONNECTED:['The sending worker is not connected','ยังไม่เชื่อมระบบส่งอีเมล'],BREVO_AUTH_FAILED:['Brevo credentials need attention','กรุณาตรวจ Credentials ของ Brevo'],PROVIDER_AUTH_FAILED:['Provider credentials need attention','กรุณาตรวจ Credentials ของผู้ให้บริการ'],READY:['Ready to send','พร้อมส่ง'],DISABLED:['Sending is paused','พักการส่งอยู่'],ACCOUNT_NOT_READY:['Account verification is required','รอตรวจบัญชีผู้ให้บริการ'],ACCOUNT_UNVERIFIED:['Account verification is required','รอตรวจบัญชีผู้ให้บริการ'],DISCOVERY_REQUIRED:['Connect Brevo and run the connection check','เชื่อม Brevo และตรวจการเชื่อมต่อ'],DISCOVERY_STALE:['The connection check needs refreshing','ต้องตรวจการเชื่อมต่อใหม่'],WORKER_STALE:['The sending worker is not ready','ระบบส่งอีเมลยังไม่พร้อม'],WORKER_NOT_READY:['The sending worker is not ready','ระบบส่งอีเมลยังไม่พร้อม'],SENDER_REQUIRED:['Choose an approved sender','เลือกอีเมลผู้ส่งที่ผ่านการตรวจ'],SENDER_NOT_READY:['The sender domain needs verification','รอตรวจโดเมนอีเมลผู้ส่ง'],QUOTA_EXCEEDED:['Daily sending limit reached','ถึงจำนวนส่งสูงสุดต่อวันแล้ว']};return code?T(...(messages[String(code).toUpperCase()]||['Setup needs attention','ต้องตรวจการตั้งค่า'])):T('Connection check pending','รอตรวจการเชื่อมต่อ');}
 function status(message,error=false){const e=h('p',error?'form-error':'aq-team-status',message);e.setAttribute('role',error?'alert':'status');return e;}
 function requiredFields(form){
  for(const control of form.querySelectorAll('input,select,textarea')){
   if(!control.required&&control.type!=='email')continue;
   const wrapper=control.closest('.field'),label=wrapper?.querySelector('label');if(!wrapper)continue;
   if(control.required){const star=h('span','aq-team-required',' *');star.setAttribute('aria-hidden','true');label?.append(star);control.setAttribute('aria-required','true');}
   const help=h('small','aq-team-field-help');help.id=control.id+'-help';wrapper.append(help);
   const update=()=>{const invalid=!control.disabled&&!control.validity.valid;wrapper.classList.toggle('aq-team-invalid',invalid);control.setAttribute('aria-invalid',String(invalid));help.textContent=invalid?(control.validity.valueMissing?T('Required','กรุณาระบุข้อมูล'):T('Check this value','กรุณาตรวจสอบรูปแบบข้อมูล')):'';help.hidden=!invalid;if(invalid)control.setAttribute('aria-describedby',help.id);else control.removeAttribute('aria-describedby');};
   control.addEventListener('input',update);control.addEventListener('change',update);update();
  }
 }
 function formDialog(title,children,build,{saveLabel=null,onSaved=null}={}){
  const d=h('dialog','crm-modal aq-team-modal'),message=status(''),form=h('form','crm-form'),save=h('button','btn primary',saveLabel||T('Save changes','บันทึกการเปลี่ยนแปลง'));save.type='submit';
  let busy=false,key='',id='';const close=btn(T('Cancel','ยกเลิก'),()=>{if(!busy)d.close()});
  form.append(h('div','between modal-title',h('h2','',title),close),...children,message,h('div','modal-actions',save));requiredFields(form);
  form.addEventListener('submit',async event=>{event.preventDefault();if(busy||saveInFlight)return;if(!form.reportValidity())return;
   try{const payload=build(new FormData(form));const nextKey=JSON.stringify(payload);if(nextKey!==key){key=nextKey;id=requestId();}busy=true;save.disabled=close.disabled=true;message.className='aq-team-status';message.textContent=T('Saving…','กำลังบันทึก…');await commitAction({...payload,request_id:id});snapshot=null;d.close();nav();render();if(onSaved)onSaved();}
   catch(error){message.className='form-error';message.textContent=error.message||T('Unable to save. Refresh the record before trying again.','บันทึกไม่สำเร็จ กรุณารีเฟรชข้อมูลก่อนลองใหม่');message.setAttribute('role','alert');}
   finally{busy=false;save.disabled=close.disabled=false;}
  });
  d.append(form);d.setAttribute('aria-label',title);d.addEventListener('cancel',e=>{if(busy)e.preventDefault()});d.addEventListener('close',()=>d.remove(),{once:true});document.body.append(d);d.showModal();return form;
 }
 async function change(payload,button,confirmation){
  if(saveInFlight)return;if(confirmation&&!confirm(confirmation))return;
  button.disabled=true;try{await commitAction(payload);snapshot=null;nav();render();}catch(error){const host=button.closest('.aq-team-card')||button.parentElement;const old=host.querySelector('.aq-team-action-error');old?.remove();const e=status(error.message,true);e.classList.add('aq-team-action-error');host.append(e);}finally{button.disabled=false;}
 }
 function invite(){
  const email=crmInput('email','','email',true),name=crmInput('display_name','','text',true),role=crmSelect('role',[['sales',T('Sales · assigned cases','ฝ่ายขาย · งานที่ได้รับมอบหมาย')],['manager',T('Manager · whole team and settings','ผู้จัดการ · ทั้งทีมและการตั้งค่า')]],'sales');name.maxLength=100;email.maxLength=254;
  formDialog(T('Invite a teammate','เชิญสมาชิกทีม'),[h('p','muted small',T('Authorize a company email to join this workspace. Share the sign-in link after saving; this step does not send an email.','อนุญาตให้อีเมลบริษัทเข้าทีม จากนั้นแชร์ลิงก์เข้าสู่ระบบ ขั้นตอนนี้ยังไม่ส่งอีเมล')),field('Company email','อีเมลบริษัท',email),field('Display name','ชื่อที่แสดง',name),field('Role','บทบาท',role),h('p','muted small',T('The teammate must sign in with the same verified company email. Managers can manage the entire team and its records.','สมาชิกต้องเข้าสู่ระบบด้วยอีเมลบริษัทเดียวกันที่ยืนยันแล้ว ผู้จัดการมีสิทธิ์จัดการทั้งทีมและข้อมูล'))],fd=>({op:'team_invite',email:value(fd,'email').toLowerCase(),display_name:value(fd,'display_name'),role:value(fd,'role')}),{saveLabel:T('Create invitation','สร้างคำเชิญ')});
 }
 function memberCard(member){
  const self=member.id===session.username,active=bool(member.active),card=h('article','aq-team-card'),actions=h('div','chips rowgap');
  const edit=btn(T('Change role','เปลี่ยนบทบาท'),()=>{
   const role=crmSelect('role',[['sales',T('Sales','ฝ่ายขาย')],['manager',T('Manager','ผู้จัดการ')]],member.role);
   formDialog(T('Change team role','เปลี่ยนบทบาทในทีม'),[h('p','',member.display_name||member.email),field('Role','บทบาท',role),h('p','muted small',T('Managers have access to team settings and all sales cases. Changes apply to new requests.','ผู้จัดการเข้าถึงการตั้งค่าและงานขายทั้งทีม สิทธิ์ใหม่มีผลกับการเรียกใช้งานถัดไป'))],fd=>{if(value(fd,'role')!==member.role&&!confirm(T('Apply this role change?','ยืนยันเปลี่ยนบทบาทนี้หรือไม่?')))throw Error(T('Role change cancelled.','ยกเลิกการเปลี่ยนบทบาท'));return {op:'team_member_update',id:member.id,role:value(fd,'role'),active,expected_version:member.version};});
  });edit.disabled=self;edit.title=self?T('Another manager must change your own role.','ให้ผู้จัดการอีกคนเปลี่ยนบทบาทของคุณ'):'';
  const toggle=btn(active?T('Suspend access','ระงับสิทธิ์'):T('Restore access','คืนสิทธิ์'),()=>change({op:'team_member_update',id:member.id,role:member.role,active:!active,expected_version:member.version},toggle,active?T('Suspend access for ','ระงับสิทธิ์ของ ')+(member.display_name||member.email)+T('? Their sales records remain saved.',' หรือไม่? ข้อมูลงานขายยังคงอยู่'):T('Restore workspace access for ','คืนสิทธิ์เข้าใช้งานให้ ')+(member.display_name||member.email)+'?'));toggle.disabled=self;actions.append(edit,toggle);
  card.append(h('div','between',h('div','aq-team-person',h('div','avatar',Array.from(member.display_name||member.email||'?')[0].toUpperCase()),h('div','',h('h3','',member.display_name||T('Team member','สมาชิกทีม')),h('p','muted small aq-team-email',member.email||'—'))),h('div','chips',self?pill(T('You','คุณ')):null,pill(active?T('Active','ใช้งานอยู่'):T('Suspended','ระงับอยู่'),active?'present':'held'))),h('div','aq-team-member-meta',pill(roleName(member.role)),member.last_login_at?h('span','muted small',T('Last sign-in: ','เข้าสู่ระบบล่าสุด: ')+date(member.last_login_at)):null),actions);
  return card;
 }
 function invitationCard(invitation){
  const pending=String(invitation.status).toLowerCase()==='pending',expired=String(invitation.status).toLowerCase()==='expired'||(invitation.expires_at&&Date.parse(invitation.expires_at)<=Date.now()),revoked=String(invitation.status).toLowerCase()==='revoked';
  const state=expired&&(pending||String(invitation.status).toLowerCase()==='expired')?T('Expired','หมดอายุ'):pending?T('Awaiting sign-in','รอเข้าสู่ระบบ'):revoked?T('Revoked','ยกเลิกแล้ว'):T('Joined','เข้าทีมแล้ว');
  const card=h('article','aq-team-card',h('div','between',h('div','',h('h3','',invitation.display_name||invitation.email),h('p','muted small aq-team-email',invitation.email)),pill(state,pending&&!expired?'held':'')),h('div','aq-team-member-meta',pill(roleName(invitation.role)),h('span','muted small',T('Expires: ','หมดอายุ: ')+date(invitation.expires_at))));
  if(pending){const revoke=btn(T('Revoke invitation','ยกเลิกคำเชิญ'),()=>change({op:'team_invite_revoke',id:invitation.id,expected_version:invitation.version},revoke,T('Revoke this invitation for ','ยกเลิกคำเชิญสำหรับ ')+invitation.email+'?'));card.append(h('div','chips rowgap',revoke));}return card;
 }
 async function renderAccessRequests(panel,v,serial,me){
  const alive=()=>serial===loadSerial&&current==='team'&&session?.username===me&&isManager()&&panel.isConnected;
  const feedback=status(T('Loading requests…','กำลังโหลดคำขอ…'));
  panel.append(feedback);
  try{
   const {requests}=await AQAuth.salesAccess('list');
   if(!alive())return;
   if(!Array.isArray(requests))throw Error('Invalid access response');
   feedback.textContent=requests.length?T('Pending requests','คำขอรออนุมัติ'):T('No pending access requests.','ไม่มีคำขอค้าง');
   for(const entry of requests){
    const actions=h('div','chips rowgap');
    const submit=async(action)=>{
     const prompt=action==='approve'?T('Approve Sales access for ','อนุมัติสิทธิ์ Sales ให้ '):T('Decline access for ','ปฏิเสธคำขอของ ');
     if(!alive()||!confirm(prompt+entry.email+'?'))return;
     for(const b of actions.children)b.disabled=true;
     try{
      await AQAuth.salesAccess(action,entry.user_id);
      if(alive())await renderPage(v,'team');
     }catch(error){
      if(alive()){feedback.textContent=error.message;for(const b of actions.children)b.disabled=false;}
     }
    };
    actions.append(btn(T('Approve as Sales','อนุมัติเป็น Sales'),()=>submit('approve'),'btn primary'),
      btn(T('Decline','ปฏิเสธ'),()=>submit('reject')));
    panel.append(h('article','aq-team-card',h('h3','',entry.display_name),h('p','muted',entry.email),h('p','muted small',date(entry.requested_at)),actions));
   }
  }catch(error){if(alive())feedback.textContent=error.message;}
 }
 function renderTeam(v,data){
  const members=data.members||[],invites=data.invites||[],pending=invites.filter(x=>x.status==='pending'&&(!x.expires_at||Date.parse(x.expires_at)>Date.now()));
  const copyStatus=status(''),copy=btn(T('Copy sign-in link','คัดลอกลิงก์เข้าสู่ระบบ'),async()=>{const url='https://bunyatorn-debug.github.io/aquaverse-sales-crm/';try{await navigator.clipboard.writeText(url);copyStatus.textContent=T('Sign-in link copied. Share it with the Sales team.','คัดลอกลิงก์แล้ว แชร์ให้ทีม Sales ได้เลย');}catch{copyStatus.textContent=url;}});
  v.append(h('div','aq-team-toolbar',btn(T('+ Invite teammate','+ เชิญสมาชิก'),invite,'btn primary'),copy),copyStatus,h('div','aq-team-metrics',metric('Active members','สมาชิกที่ใช้งาน',n(members.filter(x=>x.active).length),'Personal sign-ins','เข้าสู่ระบบด้วยบัญชีของตนเอง'),metric('Managers','ผู้จัดการ',n(members.filter(x=>x.active&&x.role==='manager').length),'Team access and settings','ดูงานทั้งทีมและตั้งค่าระบบ'),metric('Pending invitations','คำเชิญรอเข้าร่วม',n(pending.length),'Waiting for verified sign-in','รอเข้าสู่ระบบด้วยอีเมลที่ยืนยันแล้ว')),
   section('Team members','สมาชิกทีม',h('div','aq-team-grid',...members.map(memberCard)),!members.length?h('p','muted',T('No members to display.','ยังไม่มีสมาชิกให้แสดง')):null),
   section('Invitations','คำเชิญ',h('p','muted small',T('Invitations authorize access. Share the CRM link directly; email invitations are not sent automatically.','คำเชิญใช้อนุญาตสิทธิ์ แชร์ลิงก์ CRM ให้สมาชิกโดยตรง ระบบยังไม่ส่งอีเมลเชิญอัตโนมัติ')),h('div','aq-team-grid',...invites.map(invitationCard)),!invites.length?h('p','muted',T('No invitations yet.','ยังไม่มีคำเชิญ')):null));
 }
 function renderProfile(v,data){
  const p=data.profile||profile;if(!p){v.append(notice('Your profile is not available. Refresh and try again.','ยังโหลดโปรไฟล์ไม่ได้ กรุณารีเฟรช',true));return;}
  const name=crmInput('display_name',p.display_name||'','text',true),email=crmInput('email',p.email||'','email'),phone=crmInput('phone',p.phone||'','tel'),signature=crmInput('signature',p.signature||'','textarea');name.maxLength=100;phone.maxLength=60;signature.maxLength=2000;signature.rows=5;email.readOnly=true;
  const message=status(''),save=h('button','btn primary',T('Save profile','บันทึกโปรไฟล์'));save.type='submit';const form=h('form','aq-team-profile crm-form',h('div','aq-team-profile-heading',h('div','avatar',Array.from(p.display_name||p.email||'?')[0].toUpperCase()),h('div','',h('h2','',p.display_name||T('Your profile','โปรไฟล์ของคุณ')),pill(roleName(p.role),'present'))),h('div','crm-form-grid',field('Display name','ชื่อที่แสดง',name),field('Verified sign-in email','อีเมลที่ใช้เข้าสู่ระบบ',email),field('Work phone','เบอร์โทรติดต่อ',phone)),field('Email signature','ลายเซ็นอีเมล',signature),h('p','muted small',T('Replies to CRM email go to your verified sign-in email. Your signature is added when you start a new message.','คำตอบจากอีเมล CRM ส่งกลับมาที่อีเมลที่ใช้เข้าสู่ระบบ ลายเซ็นจะเพิ่มให้เมื่อเริ่มเขียนอีเมลใหม่')),message,h('div','modal-actions',save));
  requiredFields(form);let busy=false,key='',id='';form.addEventListener('submit',async e=>{e.preventDefault();if(busy||saveInFlight||!form.reportValidity())return;const payload={op:'profile_save',display_name:name.value.trim(),phone:phone.value.trim(),signature:signature.value.trim(),expected_version:p.version};const next=JSON.stringify(payload);if(next!==key){key=next;id=requestId();}busy=true;save.disabled=true;try{await commitAction({...payload,request_id:id});snapshot=null;nav();if(current!=='profile')return;await renderPage(v,'profile');const done=current==='profile'?v.querySelector('.aq-team-status'):null;if(done)done.textContent=T('Profile saved.','บันทึกโปรไฟล์แล้ว');}catch(error){message.className='form-error';message.textContent=error.message;}finally{busy=false;save.disabled=false;}});v.append(h('section','panel',form));const mailbox=global.AQCloudMail?.mailboxCard();if(mailbox)v.append(mailbox);
 }
 function renderEmailSettings(v,data){
  const settings=data.email_settings||{},accounts=settings.accounts||[],senders=settings.senders||[];
  if(!accounts.length){v.append(notice('Brevo setup is pending. Your administrator can connect the account and run the connection check.','กำลังรอตั้งค่า Brevo ให้ผู้ดูแลเชื่อมบัญชีและตรวจการเชื่อมต่อ'));return;}
  for(const account of accounts){
   const entries=senders.filter(s=>s.account_id===account.id),eligible=entries.filter(s=>s.active&&s.domain_authenticated&&s.domain_verified),sender=crmSelect('default_sender_email',[['',T('Choose an approved sender','เลือกอีเมลผู้ส่งที่ผ่านการตรวจ')],...eligible.map(s=>[s.email,(s.name?s.name+' · ':'')+s.email])],account.default_sender_email||'');
   const limit=crmInput('daily_limit',account.daily_limit||50,'number',true);limit.min='1';limit.max='500';limit.step='1';const enabled=h('input','');enabled.type='checkbox';enabled.name='enabled';enabled.checked=bool(account.enabled);
   const message=status(''),save=h('button','btn primary',T('Save email settings','บันทึกการตั้งค่าอีเมล'));save.type='submit';let busy=false,key='',id='';
   const checklist=h('div','aq-team-checklist',cell('Connection checked','ตรวจการเชื่อมต่อ',date(account.checked_at)),cell('Sending worker','ระบบส่งอีเมล',date(account.worker_seen_at)),cell('Used today + queued','ใช้วันนี้ + รอส่ง',n(account.used_today)+' / '+n(account.daily_limit)),cell('Account status','สถานะบัญชี',account.account_status||T('Not checked','ยังไม่ตรวจ')));
   const form=h('form','crm-form',h('div','between',h('div','',h('h2','',String(account.provider||'Email').toUpperCase()),h('p','muted small',account.account_email||T('Company email account','บัญชีอีเมลบริษัท'))),pill(account.ready?T('Ready','พร้อม'):T('Setup pending','รอตั้งค่า'),account.ready?'present':'held')),h('div','aq-team-readiness '+(account.ready?'is-ready':''),h('strong','',account.ready?T('Ready to send from CRM','พร้อมส่งจาก CRM'):reason(account.readiness_reason))),checklist,h('div','crm-form-grid',field('Company sender','อีเมลผู้ส่งของบริษัท',sender),field('Daily CRM sending limit','จำนวนส่งสูงสุดต่อวันจาก CRM',limit)),h('label','checkbox-line',enabled,T('Allow confirmed emails to enter the sending queue','อนุญาตให้อีเมลที่ผู้ใช้ยืนยันแล้วเข้าคิวส่ง')),h('p','muted small',T('Sender addresses come from the connection check. Replies go to the signed-in salesperson’s verified email. API keys are managed in server credentials.','เลือกผู้ส่งจากรายการที่ตรวจการเชื่อมต่อแล้ว คำตอบส่งกลับอีเมลของเซลล์ที่เข้าสู่ระบบ ส่วน API key จัดการใน Credentials ฝั่งเซิร์ฟเวอร์')),message,h('div','modal-actions',save));
   requiredFields(form);form.addEventListener('submit',async e=>{e.preventDefault();if(busy||saveInFlight||!form.reportValidity())return;try{if(enabled.checked&&!sender.value)throw Error(T('Choose an approved sender before enabling sending.','เลือกอีเมลผู้ส่งที่ผ่านการตรวจก่อนเปิดการส่ง'));if(enabled.checked&&!account.enabled&&!confirm(T('Enable sending for emails explicitly confirmed by the sales team?','เปิดการส่งสำหรับอีเมลที่ทีมเซลล์กดยืนยันหรือไม่?')))return;const payload={op:'email_settings_save',account_id:account.id,enabled:enabled.checked,daily_limit:Number(limit.value),default_sender_email:sender.value,expected_version:account.version};const next=JSON.stringify(payload);if(next!==key){key=next;id=requestId();}busy=true;save.disabled=true;await commitAction({...payload,request_id:id});snapshot=null;renderPage(v,'email-settings');}catch(error){message.className='form-error';message.textContent=error.message;}finally{busy=false;save.disabled=false;}});
   v.append(h('section','panel',form));
   if(entries.length)v.append(section('Discovered senders','อีเมลผู้ส่งที่ตรวจพบ',h('div','aq-team-grid',...entries.map(s=>h('article','aq-team-card',h('strong','',s.name||s.email),h('p','muted small aq-team-email',s.email),h('div','chips',pill(s.active?T('Active sender','ผู้ส่งใช้งานอยู่'):T('Inactive sender','ผู้ส่งยังไม่พร้อม'),s.active?'present':'held'),pill(s.domain_authenticated&&s.domain_verified?T('Domain verified','โดเมนผ่านการตรวจ'):T('Domain check pending','รอตรวจโดเมน'),s.domain_authenticated&&s.domain_verified?'present':'held')))))));
  }
  const service=global.AQCloudMail?.servicePanel();if(service){v.append(service);return;}
  v.append(section('First release email workflow','การใช้อีเมลในรุ่นแรก',h('p','muted small',T('Compose and confirm in the customer case. Provider acceptance is shown separately from customer delivery. Check replies in your company inbox and record the result in the CRM.','เขียนและยืนยันส่งจากงานขายลูกค้า สถานะผู้ให้บริการรับคำขอแสดงแยกจากการส่งถึงลูกค้า ตรวจคำตอบในกล่องอีเมลบริษัทแล้วบันทึกผลใน CRM')),h('p','muted small',T('For a quotation PDF: download the issued document, attach it in your company mailbox, then log the completed email.','เมื่อต้องแนบ PDF ใบเสนอราคา ให้ดาวน์โหลดเอกสารที่ออกแล้ว แนบส่งในกล่องอีเมลบริษัท แล้วบันทึกการส่งใน CRM'))));
 }
 async function renderPage(v,page){
  if(!supports(page)||current!==page)return;const serial=++loadSerial,me=session?.username;
  const titles={team:['Team','จัดการทีม','Invite colleagues and manage workspace access.','เชิญสมาชิกและจัดการสิทธิ์เข้าใช้งาน'],profile:['My profile','โปรไฟล์ของฉัน','Your contact details and email signature.','ข้อมูลติดต่อและลายเซ็นอีเมลของคุณ'],'email-settings':['Email settings','ตั้งค่าอีเมล','Company sending connection and approved sender.','การเชื่อมต่ออีเมลบริษัทและผู้ส่งที่ผ่านการตรวจ']};const title=titles[page];v.replaceChildren(head(...title));
  if(page!=='profile'&&!isManager()){v.append(notice('This page is available to managers.','หน้านี้สำหรับผู้จัดการ'));return;}
  if(!capabilities){v.append(notice('Team Workspace V3 is waiting for the server upgrade. Existing sales features remain available.','Team Workspace V3 กำลังรออัปเกรดฝั่งเซิร์ฟเวอร์ ฟีเจอร์งานขายเดิมยังใช้งานได้'));return;}
  const loading=h('div','loading',T('Loading workspace settings…','กำลังโหลดข้อมูลการตั้งค่า…'));v.append(loading);
  try{const data=await api('team_state');if(serial!==loadSerial||current!==page||session?.username!==me||!v.isConnected||(page!=='profile'&&!isManager()))return;snapshot=data;profile=data.profile||profile;loading.remove();if(page==='team'){const queue=section('Sales access requests','คำขอสิทธิ์เข้าใช้ Sales');
    v.append(queue);
    void renderAccessRequests(queue,v,serial,me);
    renderTeam(v,data);global.AQPhase2Workspace?.renderTeamGroups(v);}else if(page==='profile')renderProfile(v,data);else renderEmailSettings(v,data);}
  catch(error){if(serial!==loadSerial||current!==page||session?.username!==me||!v.isConnected||(page!=='profile'&&!isManager()))return;loading.remove();v.append(notice(T('Could not load this page: ','โหลดหน้านี้ไม่ได้: ')+error.message,T('Could not load this page: ','โหลดหน้านี้ไม่ได้: ')+error.message,true),btn(T('Try again','ลองอีกครั้ง'),()=>renderPage(v,page)));}
 }
 global.AQTeamWorkspace=Object.freeze({apply,reset,supports,pages,render:renderPage,reason,profile:()=>profile,requiredFields});
})(window);
