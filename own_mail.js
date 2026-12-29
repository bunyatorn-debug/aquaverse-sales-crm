/* Write to a customer from the salesperson's own Gmail.
   The page prepares recipient, CC, subject and text. The person checks, attaches files and sends in Gmail, then records it with one press.
   With a connected Gmail (My profile) the draft is ready in the mailbox. Otherwise, and whenever that fails, a long or formatted text is copied and pasted.
   Nothing is sent from here. The browser keeps only this person's CC line and last template, never customer data.
   Light text form in templates: **bold**, [name](https://link), lines that start with "- ". */
(function(global){
 'use strict';
 // Google answers 400 when the address is too long (8,000 characters passed, 12,000 failed on 29 Dec 2026). One Thai letter takes nine.
 const MAX_URL=7500,MAX_CC=10,ADDRESS=/^[^\s@<>;,]+@[^\s@<>;,]+\.[^\s@<>;,]+$/;
 const key=k=>'aq_mail_'+(session?.username||'')+'_'+k;
 const recall=k=>{try{return localStorage.getItem(key(k))||'';}catch{return '';}},keep=(k,v)=>{try{if(v)localStorage.setItem(key(k),v);else localStorage.removeItem(key(k));}catch{}};
 const BOLD=/\*\*([^*\n]+)\*\*/g,LINK=/\[([^\]\n]+)\]\((https:\/\/[^\s)]+)\)/g,TOKEN=/\*\*([^*\n]+)\*\*|\[([^\]\n]+)\]\((https:\/\/[^\s)]+)\)|(https:\/\/[^\s<>"]*[^\s<>".,;:!?)])/g;
 const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
 const inline=s=>{let out='',at=0;for(const m of s.matchAll(TOKEN)){out+=esc(s.slice(at,m.index));at=m.index+m[0].length;out+=m[1]?'<b>'+inline(m[1])+'</b>':'<a href="'+esc(m[3]||m[4])+'">'+esc(m[2]||m[4])+'</a>';}return out+esc(s.slice(at));};
 function html(text){const out=[];let list=false;for(const line of String(text).split(/\r?\n/)){const item=/^\s*[-•]\s+(.+)$/.exec(line);if(item){if(!list)out.push('<ul>');list=true;out.push('<li>'+inline(item[1])+'</li>');continue;}if(list)out.push('</ul>');list=false;out.push(line.trim()?'<div>'+inline(line)+'</div>':'<div><br></div>');}if(list)out.push('</ul>');return '<div>'+out.join('')+'</div>';}
 const plain=text=>String(text).replace(BOLD,'$1').replace(LINK,'$1: $2'),brief=text=>String(text).replace(BOLD,'$1').replace(LINK,'[$1]');
 const rich=text=>/\*\*[^*\n]+\*\*|\[[^\]\n]+\]\(https:\/\//.test(text);
 async function copy(text){
  const formatted=html(text),simple=plain(text);
  try{await navigator.clipboard.write([new ClipboardItem({'text/html':new Blob([formatted],{type:'text/html'}),'text/plain':new Blob([simple],{type:'text/plain'})})]);return true;}catch{}
  let done=false;const put=e=>{e.clipboardData.setData('text/html',formatted);e.clipboardData.setData('text/plain',simple);e.preventDefault();e.stopImmediatePropagation();done=true;};
  document.addEventListener('copy',put,true);try{document.execCommand('copy');}catch{}finally{document.removeEventListener('copy',put,true);}return done;
 }
 function address(p){const u=new URL('https://mail.google.com/mail/u/0/');u.searchParams.set('view','cm');u.searchParams.set('fs','1');u.searchParams.set('to',p.to);if(p.cc.length)u.searchParams.set('cc',p.cc.join(','));u.searchParams.set('su',p.subject);if(p.text)u.searchParams.set('body',p.text);return u.href;}
 const lastTemplate=templates=>{const id=recall('template');return templates.some(t=>t.id===id)?id:'';};
 // The new tab covers this page. Until someone has pasted and recorded three times (and again after two weeks), what is left to do is said BEFORE Gmail opens: the owner missed it on 29 December.
 const TIMES=3,WEEKS=2,times=()=>recall('pasted').split('|');
 const knows=()=>+times()[0]>=TIMES&&Date.now()-times()[1]<WEEKS*6048e5,learned=()=>keep('pasted',Math.min(TIMES,(+times()[0]||0)+1)+'|'+Date.now());
 const go=url=>{const a=h('a','');a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.click();};
 const linked=()=>global.AQ_CONFIG?.mailService&&AQAuth.mailDraft?AQAuth.mail('status').then(s=>s?.mailbox?.state==='connected').catch(()=>false):Promise.resolve(false);
 const touch=()=>!!global.matchMedia?.('(pointer:coarse)').matches;
 function composer({form,dialog,pick,to,subject,body,draft,showError,status,localTime,canRecord}){
  const cc=crmInput('cc',recall('cc'),'text');cc.maxLength=500;cc.autocomplete='off';cc.placeholder=T('Several people: separate with a comma','หลายคนคั่นด้วยจุลภาค (,)');
  // Accepts a line pasted from a mail program, "Name <a@b.c>; d@e.f". The recipient and repeated addresses are left out.
  const people=()=>{const seen=new Set([to.value.trim().toLowerCase()]),out=[];for(const a of cc.value.replace(/[^,;<>]*<([^<>]+)>/g,'$1,').split(/[,;\s]+/).filter(Boolean)){if(!ADDRESS.test(a))throw Error(T('Check this CC address: ','ตรวจอีเมล CC นี้: ')+a);if(seen.has(a.toLowerCase()))continue;seen.add(a.toLowerCase());out.push(a);}if(out.length>MAX_CC)throw Error(T('Use 10 CC addresses or fewer','ใส่ CC ได้ไม่เกิน 10 คน'));return out;};
  const view=h('div','own-mail-view'),preview=h('details','own-mail-preview',h('summary','',T('See the email as the customer will','ดูตัวอย่างอีเมลที่ลูกค้าจะเห็น')),view),panel=h('section','own-mail-next'),row=()=>form.querySelector('.own-mail-actions');
  panel.hidden=true;panel.setAttribute('role','status');let busy=false,pending=null,pasted=false,drafts=false,made=0,draftUrl='';void linked().then(x=>{drafts=x;});
  const draw=()=>{preview.hidden=!rich(body.value);if(preview.hidden||!preview.open)return;view.innerHTML=html(body.value.trim());for(const a of view.querySelectorAll('a')){a.target='_blank';a.rel='noopener noreferrer';}};
  const reset=()=>{if(!busy)for(const e of form.querySelectorAll('.form-error'))if(!panel.contains(e)){e.textContent='';e.className='aq-team-status';}if(panel.hidden||busy)return;pending=null;panel.hidden=true;panel.replaceChildren();row().hidden=false;};
  async function open(){
   if(busy)return;
   try{
    const p={...draft(),cc:people()},text=body.value.trim();
    keep('cc',p.cc.join(', '));const template=form.querySelector('[name=v4_template]')?.value;if(template)keep('template',template);
    if(drafts&&await ready(p,text))return;
    let url=address(p);const paste=rich(text)||url.length>MAX_URL;
    if(paste){url=address({...p,text:''});if(!await copy(text))throw Error(T('The message could not be copied. Press the button again.','คัดลอกข้อความไม่สำเร็จ กดปุ่มอีกครั้ง'));}
    status.className='aq-team-status';status.textContent='';pasted=paste;if(paste&&!knows())return before(url);go(url);show(paste);
   }catch(e){showError(e);}
  }
  // The tab opens at the press itself (browsers refuse one that comes later) and gets its address when the draft is in the mailbox. false: the browser refused the tab.
  async function ready(p,text){
   const tab=global.open('about:blank','_blank');if(!tab)return false;
   try{tab.opener=null;tab.document.title='Gmail';tab.document.body.textContent=T('Preparing your draft in Gmail…','กำลังเตรียมแบบร่างใน Gmail…');}catch{}
   const button=row().querySelector('button');busy=true;button.disabled=true;status.className='aq-team-status';status.textContent=T('Preparing your draft in Gmail…','กำลังเตรียมแบบร่างใน Gmail…');
   try{
    const u=new URL((await AQAuth.mailDraft({to:[p.to],cc:p.cc,subject:p.subject,text:plain(text),html:html(text)})).url);if(u.origin!=='https://mail.google.com')throw Error('Unexpected address');
    draftUrl=u.href;made++;pasted=false;tab.location.replace(draftUrl);show(false,true);
   }catch(e){tab.close();failed(/Connect Gmail/.test(e.message));}
   finally{busy=false;button.disabled=false;status.textContent='';}
   return true;
  }
  function failed(connect){
   panel.replaceChildren(h('strong','',T('The draft could not be made in Gmail.','สร้างแบบร่างใน Gmail ไม่สำเร็จ')),
    h('p','muted small',connect?T('Your Gmail must be connected again: My profile > Connect Gmail. Until then you can paste the message yourself.','ต้องเชื่อม Gmail ใหม่ที่ โปรไฟล์ของฉัน > เชื่อม Gmail ระหว่างนี้ใช้วิธีวางข้อความเองได้'):T('Nothing is lost. Paste the message yourself this time, or try again.','ข้อความยังอยู่ครบ รอบนี้วางข้อความเอง หรือลองอีกครั้ง')),
    h('div','chips',btn(T('Paste it myself','วางข้อความเอง'),()=>{drafts=false;void open();},'btn primary'),btn(T('Try again','ลองอีกครั้ง'),open)));
   panel.hidden=false;row().hidden=true;panel.scrollIntoView({block:'nearest'});
  }
  function before(url){
   const next=btn(T('Go to Gmail','ไปที่ Gmail'),()=>{go(url);show(true);},'btn primary');
   panel.replaceChildren(h('strong','',touch()?T('Message copied. In Gmail, touch and hold the message box and choose Paste.','คัดลอกข้อความให้แล้ว ใน Gmail แตะช่องข้อความค้างไว้ แล้วเลือก วาง'):T('Message copied. In Gmail, press Ctrl+V.','คัดลอกข้อความให้แล้ว เมื่อ Gmail เปิด ให้กด Ctrl+V')),
    ...(touch()?[]:[h('div','own-mail-keys',h('kbd','','Ctrl'),h('span','','+'),h('kbd','','V'))]),
    h('p','muted small',T('Recipient, CC and subject are filled in for you. A Gmail link cannot carry a long or formatted message, so you paste it once.','ผู้รับ CC และหัวข้อใส่ให้แล้ว แต่ลิงก์ของ Gmail พาข้อความยาวหรือตัวหนาไปไม่ได้ จึงต้องวางเอง 1 ครั้ง')),
    h('div','chips',next));
   panel.hidden=false;row().hidden=true;panel.scrollIntoView({block:'center'});next.focus({preventScroll:true});
  }
  function show(paste,fresh=false){
   const note=h('p','aq-team-status'),done=btn(T('Sent. Save to customer history','ส่งแล้ว บันทึกในประวัติลูกค้า'),()=>record(note),'btn primary'),again=fresh?btn(T('Open this draft again','เปิดแบบร่างนี้อีกครั้ง'),()=>go(draftUrl)):btn(T('Open Gmail again','เปิด Gmail อีกครั้ง'),open),recopy=btn(T('Copy the message again','คัดลอกข้อความอีกครั้ง'),async()=>{const ok=await copy(body.value.trim());note.className=ok?'aq-team-status':'form-error';note.textContent=ok?T('Copied. Paste it in Gmail.','คัดลอกแล้ว ไปวางใน Gmail ได้เลย'):T('The message could not be copied. Press the button again.','คัดลอกข้อความไม่สำเร็จ กดปุ่มอีกครั้ง');});note.setAttribute('role','alert');
   panel.replaceChildren(h('strong','',fresh?T('Your draft is ready in Gmail.','แบบร่างพร้อมใน Gmail แล้ว'):paste?touch()?T('Gmail is open. Paste the message there and send.','เปิด Gmail แล้ว วางข้อความที่นั่นแล้วกดส่ง'):T('Gmail is open. Paste the message there with Ctrl+V and send.','เปิด Gmail แล้ว กด Ctrl+V เพื่อวางข้อความ แล้วกดส่ง'):T('Gmail is open with your message.','เปิด Gmail พร้อมข้อความแล้ว')),
    h('p','muted small',fresh?T('Check it, attach files if needed, and press Send in Gmail. Then come back here.','ตรวจข้อความ แนบไฟล์ถ้ามี แล้วกดส่งใน Gmail จากนั้นกลับมาหน้านี้')+(made>1?' '+T('Your earlier draft is still in Gmail; you can delete it.','แบบร่างก่อนหน้ายังอยู่ใน Gmail ลบทิ้งได้'):''):T('Check that Gmail shows your company account, attach files if needed, and send. Then come back here.','ตรวจว่า Gmail เป็นบัญชีบริษัท แนบไฟล์ถ้ามี แล้วกดส่ง จากนั้นกลับมาหน้านี้')),
    h('div','chips',...(canRecord?[done]:[]),...(paste?[recopy]:[]),again),note);
   panel.hidden=false;row().hidden=true;panel.scrollIntoView({block:'nearest'});
  }
  async function record(note){
   if(busy)return;busy=true;const all=[...form.querySelectorAll('button,input,select,textarea')].filter(e=>!e.disabled);
   try{
    if(!pending){const lead=crmLead(pick.querySelector('select').value);if(!lead)throw Error(T('Choose a customer','เลือกลูกค้า'));const p=draft(),list=people(),follow=AQSalesDay.futureOnly(lead.followup);
     // Kept until the server has answered, so that pressing again after a lost answer cannot save it twice.
     pending={op:'sales_activity_add',lead:lead.id,version:lead.version,channel:'Email',direction:'Outbound',outcome:'contacted',happened_at:localTime()+':00+07:00',responsible_id:session.username,text:('To: '+p.to+(list.length?'\nCC: '+list.join(', '):'')+'\nSubject: '+p.subject+'\n\n'+brief(body.value.trim())).slice(0,4000),followup:follow,next:follow?lead.next||'':'',request_id:requestId()};}
    for(const e of all)e.disabled=true;note.className='aq-team-status';note.textContent=T('Saving…','กำลังบันทึก…');
    await commitAction(pending);if(pasted)learned();dialog.close();dialog.remove();render();if(crmCaseId)crmOpenCase(crmCaseId);
   }catch(e){
    // The server answered no: start afresh, with the customer as it is now. Without an answer the same request is repeated.
    if(e.status||/HTTP \d{3}/.test(e.message)){pending=null;try{await refreshState();}catch{}}
    note.className='form-error';note.textContent=e.message;for(const x of all)x.disabled=false;}finally{busy=false;}
  }
  for(const e of [to,cc,subject,body])e.addEventListener('input',reset);pick.addEventListener('change',reset);body.addEventListener('input',draw);preview.addEventListener('toggle',draw);draw();
  const line=()=>{try{return people().join(', ');}catch{return cc.value.trim();}};
  return {button:btn(T('Open in Gmail','เปิดใน Gmail'),open,'btn primary'),ccField:field('CC','สำเนาถึง (CC)',cc),preview,panel,crmBox:(...parts)=>h('details','email-manual-options own-mail-crm',h('summary','',T('Send from the CRM instead','ส่งผ่าน CRM แทน')),...parts),
   ccHeader:()=>{const list=people();return list.length?'Cc: '+list.join(', ')+'\r\n':'';},ccLine:()=>line()?'\nCC: '+line():'',
   ccNote:()=>line()?'\n'+T('Sending from the CRM has no CC yet. These people will NOT receive it: ','การส่งผ่าน CRM ยังไม่มี CC คนเหล่านี้จะไม่ได้รับ: ')+line():''};
 }
 global.AQOwnMail=Object.freeze({composer,lastTemplate,plain,html,brief,rich,address,copy});
})(window);
