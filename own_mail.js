/* Write to a customer from the salesperson's own Gmail.
   With a connected Gmail (My profile) there are two ways. "Send": the mail is shown once more, and after "Send now" it leaves from the person's own Gmail, with files,
   and stands in the customer history by itself. "Open in Gmail": a ready draft; the person sends it there and records it with one press.
   Without a connected Gmail, and whenever a draft fails, a long or formatted text is copied and pasted.
   Nothing leaves without the second press. The browser keeps only this person's CC line and last template, never customer data.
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
 const linked=()=>global.AQ_CONFIG?.mailService&&AQAuth.mailDraft?AQAuth.mail('status').then(s=>s?.mailbox?.state==='connected'?{all:(s.own_mail_scope||s.send_scope)==='customers'}:s?.mailbox?{off:true}:null).catch(()=>null):Promise.resolve(null);
 // Files are read when the mail leaves, never earlier: what is shown is what is sent.
 const MAX_FILES=10,MAX_SIZE=10485760,home=a=>String(a||'').trim().toLowerCase().split('@')[1]||'',size=n=>n<1048576?Math.max(1,Math.round(n/1024))+' KB':(n/1048576).toFixed(1)+' MB';
 const named=n=>{const dot=n.lastIndexOf('.'),end=dot>0&&n.length-dot<12?n.slice(dot):'';return n.length<=100?n:n.slice(0,100-end.length)+end;};
 const packed=files=>Promise.all(files.map(f=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok({name:named(f.name),type:f.type,data:String(r.result).split(',')[1]||''});r.onerror=()=>no(Error(T('This file could not be read. Attach it again: ','อ่านไฟล์นี้ไม่ได้ แนบใหม่อีกครั้ง: ')+f.name));r.readAsDataURL(f);})));
 // Two answers of the CRM queue about an earlier mail with the same words, said in both windows: it is under way, or its result is not known. The second one may stay for ever, so it says what to do.
 const onWay=()=>T('An email with the same words to this person is on its way through the CRM or was just sent there. Look in the customer history first.','อีเมลที่มีข้อความเดียวกันถึงคนนี้ กำลังส่งผ่าน CRM หรือเพิ่งส่งไป ดูในประวัติลูกค้าก่อน');
 const noWord=()=>T('An email with the same words to this person already went to the CRM, and its result is not known yet. Look in the customer history in a few minutes. If it stays unknown, ask this person whether it arrived, or add a short line and send again.','อีเมลที่มีข้อความเดียวกันถึงคนนี้ ส่งเข้า CRM ไปแล้วและยังไม่ทราบผล อีกสักครู่ดูในประวัติลูกค้า ถ้ายังไม่ทราบผลอยู่ ให้ถามผู้รับว่าได้รับไหม หรือเพิ่มข้อความสั้น ๆ แล้วส่งใหม่');
 const why=(x,to)=>/not open yet/.test(x)?T('For now the CRM sends only to company addresses. Use "Open in Gmail" and press Send there.','ช่วงนี้ CRM ส่งตรงได้เฉพาะอีเมลบริษัท ให้กด "เปิดใน Gmail" แล้วกดส่งที่นั่น')
  :/excluded/.test(x)?T('This address is on the list of people who must not be emailed: ','ที่อยู่นี้อยู่ในรายชื่อห้ามส่งอีเมล: ')+(x.split(': ')[1]||to)
  :/^Sign in|sign in again/i.test(x)?T('You are signed out, so the email did not leave. Copy your message, then sign in again.','คุณออกจากระบบแล้ว อีเมลจึงยังไม่ได้ออกไป คัดลอกข้อความไว้ก่อน แล้วเข้าสู่ระบบใหม่')
  :/went through the CRM/.test(x)?noWord():/through the CRM/.test(x)?onWay()
  :/just sent/.test(x)?T('An email with the same words to this person was just sent, or its result is not known yet. Look in Gmail Sent first. If only a file or a CC was missing, add a short line, for example "Here is the file", and send again.','อีเมลที่มีข้อความเดียวกันถึงคนนี้ เพิ่งส่งไป หรือยังไม่ทราบผล ดูในกล่อง "ส่งแล้ว" ของ Gmail ก่อน ถ้าแค่ลืมไฟล์แนบหรือ CC ให้เพิ่มข้อความสั้น ๆ เช่น "แนบไฟล์มาให้แล้ว" แล้วส่งใหม่ได้')
  :/Connect Gmail|RECONNECT/.test(x)?T('Your Gmail must be connected again: My profile > Connect Gmail.','ต้องเชื่อม Gmail ใหม่ที่ โปรไฟล์ของฉัน > เชื่อม Gmail')
  :/STOPPED_BEFORE|is stopped/.test(x)?T('Sending is stopped at the moment, or this address was just excluded.','ตอนนี้ระบบหยุดส่งไว้ หรือที่อยู่นี้เพิ่งถูกห้ามส่ง')
  :/HTTP_429|200 emails/.test(x)?T('The limit for one day is reached. Try again later.','ส่งครบจำนวนต่อวันแล้ว ลองใหม่ภายหลัง')
  :/IN_TIME|TOO_LATE/.test(x)?T('It took too long, so the CRM stopped before sending.','ใช้เวลานานเกินไป ระบบจึงหยุดไว้ก่อนส่ง')
  :!x||/^[A-Z0-9_]+$/.test(x)?T('Gmail did not take this email.','Gmail ไม่รับอีเมลนี้'):x;
 // The CRM queue refuses the same words while they are open in Gmail or have just gone from there. Its answer in the reader's language; everything else stays as it is.
 const queueSays=x=>/just sent from your Gmail/.test(x)?T('An email with the same words to this person was just sent from your Gmail, or its result is not known yet. Look in Gmail Sent first. If it is not there, press "Send" above: the CRM then looks what became of it.','อีเมลที่มีข้อความเดียวกันถึงคนนี้ เพิ่งส่งจาก Gmail ของคุณ หรือยังไม่ทราบผล ดูในกล่อง "ส่งแล้ว" ของ Gmail ก่อน ถ้าไม่มี ให้กด "ส่ง" ด้านบน ระบบจะตรวจผลฉบับก่อนให้')
  :/is being prepared at this moment/.test(x)?T('Another email of yours is being prepared at this moment. Nothing was sent now. Try again.','อีเมลอีกฉบับของคุณกำลังเตรียมส่งอยู่ ครั้งนี้ยังไม่ได้ส่ง ลองกดอีกครั้ง')
  :/went through the CRM|has an uncertain send/.test(x)?noWord():/through the CRM/.test(x)?onWay():x;
 const touch=()=>!!global.matchMedia?.('(pointer:coarse)').matches;
 function composer({form,dialog,pick,to,subject,body,draft,showError,status,localTime,canRecord,quotes=()=>[]}){
  const cc=crmInput('cc',recall('cc'),'text');cc.maxLength=500;cc.autocomplete='off';cc.placeholder=T('Several people: separate with a comma','หลายคนคั่นด้วยจุลภาค (,)');
  // Accepts a line pasted from a mail program, "Name <a@b.c>; d@e.f". The recipient and repeated addresses are left out.
  const people=()=>{const seen=new Set([to.value.trim().toLowerCase()]),out=[];for(const a of cc.value.replace(/[^,;<>]*<([^<>]+)>/g,'$1,').split(/[,;\s]+/).filter(Boolean)){if(!ADDRESS.test(a))throw Error(T('Check this CC address: ','ตรวจอีเมล CC นี้: ')+a);if(seen.has(a.toLowerCase()))continue;seen.add(a.toLowerCase());out.push(a);}if(out.length>MAX_CC)throw Error(T('Use 10 CC addresses or fewer','ใส่ CC ได้ไม่เกิน 10 คน'));return out;};
  const view=h('div','own-mail-view'),preview=h('details','own-mail-preview',h('summary','',T('See the email as the customer will','ดูตัวอย่างอีเมลที่ลูกค้าจะเห็น')),view),panel=h('section','own-mail-next'),row=()=>form.querySelector('.own-mail-actions');
  panel.hidden=true;panel.setAttribute('role','status');let busy=false,pending=null,pasted=false,drafts=false,made=0,draftUrl='',all=false,open_=false,files=[],other=null; // other: the second way out, over the CRM queue. open_: a mail whose result is not known yet; until it is, nothing else can be sent from this window
  const openIt=btn(T('Open in Gmail','เปิดใน Gmail'),open,'btn primary'),sendIt=btn(T('Send','ส่ง'),()=>ask(),'btn primary'),choose=h('input',''),names=h('div','own-mail-names'),paper=crmSelect('own_quote',[],''),speech=crmSelect('own_quote_language',[['th',T('PDF in Thai','PDF ภาษาไทย')],['en',T('PDF in English','PDF ภาษาอังกฤษ')]],lang==='th'?'th':'en'),bind=btn(T('Attach the quotation','แนบใบเสนอราคา'),()=>void quoted()),sheets=h('div','own-mail-quote',paper,speech,bind),attach=h('div','own-mail-files',btn(T('Attach files','แนบไฟล์'),()=>choose.click()),h('span','muted small',T('Up to 10 MB together','รวมกันไม่เกิน 10 MB')),choose,sheets,names),hint=h('p','muted small own-mail-hint',T('To send from this page: open My profile and press Connect Gmail. You do this once.','อยากกดส่งจากหน้านี้ได้เลย ไปที่ "โปรไฟล์ของฉัน" แล้วกด "เชื่อม Gmail" ทำครั้งเดียว'));
  hint.hidden=true;paper.setAttribute('aria-label',T('Issued quotation','ใบเสนอราคาที่ออกแล้ว'));speech.setAttribute('aria-label',T('PDF language','ภาษาใน PDF'));
  const papers=()=>{const all=quotes();paper.replaceChildren(...all.map(q=>{const o=h('option','',q.number||q.external_ref||q.id);o.value=q.id;return o;}));sheets.hidden=!drafts||!all.length;};
  async function quoted(){const q=quotes().find(x=>x.id===paper.value);if(!q||busy)return;bind.disabled=true;const was=bind.textContent;bind.textContent=T('Preparing the PDF…','กำลังสร้าง PDF…');reset();
   try{const pdf=await AQQuoteDocument.createPdf(q,{lead:crmLead(q.lead),totals:crmQuoteTotals(q),ownerName:ownerName(q.created_by),language:speech.value});add([new File([pdf.bytes],pdf.filename,{type:'application/pdf'})]);}catch(e){showError(e);}finally{bind.disabled=false;bind.textContent=was;}}
  choose.type='file';choose.multiple=true;choose.hidden=true;choose.setAttribute('aria-label',T('Attach files','แนบไฟล์'));sendIt.hidden=attach.hidden=true;
  // While sending to customers is closed, a customer gets the draft way first. The database decides; this only avoids a button that would refuse.
  const arrange=()=>{const direct=drafts&&(all||!!home(to.value)&&home(to.value)===home(session?.email));sendIt.hidden=!direct;openIt.className=direct?'btn':'btn primary';attach.hidden=!drafts;};
  const listed=()=>names.replaceChildren(...files.map(f=>h('span','own-mail-file',f.name+' ('+size(f.size)+') ',btn(T('Remove','เอาออก'),()=>{files=files.filter(x=>x!==f);listed();reset();},'link-button'))));
  choose.addEventListener('change',()=>{const more=[...choose.files];choose.value='';reset();add(more);});
  const add=more=>{try{
   const empty=more.find(f=>!f.size);if(empty)throw Error(T('This file is empty: ','ไฟล์นี้ว่างเปล่า: ')+empty.name);if(files.length+more.length>MAX_FILES)throw Error(T('Attach 10 files or fewer','แนบได้ไม่เกิน 10 ไฟล์'));
   if([...files,...more].reduce((n,f)=>n+f.size,0)>MAX_SIZE)throw Error(T('These files are larger than 10 MB together. Put a Google Drive link in the message instead.','ไฟล์รวมกันเกิน 10 MB ให้ใส่ลิงก์ Google Drive ในข้อความแทน'));for(const f of more)files=[...files.filter(x=>x.name!==f.name),f];listed();}catch(e){showError(e);}};
  void linked().then(x=>{drafts=!!x&&!x.off;all=!!x?.all;hint.hidden=!x?.off;arrange();papers();});
  const draw=()=>{preview.hidden=!rich(body.value);if(preview.hidden||!preview.open)return;view.innerHTML=html(body.value.trim());for(const a of view.querySelectorAll('a')){a.target='_blank';a.rel='noopener noreferrer';}};
  const reset=()=>{if(!busy)for(const e of form.querySelectorAll('.form-error'))if(!panel.contains(e)){e.textContent='';e.className='aq-team-status';}if(panel.hidden||busy||open_)return;pending=null;panel.hidden=true;panel.replaceChildren();row().hidden=false;};
  const remember=p=>{keep('cc',p.cc.join(', '));const template=form.querySelector('[name=v4_template]')?.value;if(template)keep('template',template);};
  const say=(...parts)=>{panel.replaceChildren(...parts);panel.hidden=false;row().hidden=true;panel.scrollIntoView({block:'nearest'});};
  // Shown once more before it leaves. A double click on "Send" must not land on "Send now".
  // again: the number of a mail of which nobody can tell whether it left. Only the buttons below exactly these words hand it over; without it the CRM does not let the same words go a second time.
  function ask(again){
   if(busy||open_)return;
   try{
    const p={...draft(),cc:people()},text=body.value.trim(),lead=crmLead(pick.querySelector('select').value);if(!lead)throw Error(T('Choose a customer','เลือกลูกค้า'));remember(p);
    const mail={p,text,lead:lead.id,files:[...files],again},at=Date.now(),line=(k,v)=>[h('span','muted',k),h('b','',v)];status.textContent='';
    say(h('strong','',T('Send this email now?','ส่งอีเมลนี้เลยไหม?')),
     h('div','own-mail-sum',...line(T('From','จาก'),session.email),...line(T('To','ถึง'),p.to),...(p.cc.length?line('CC',p.cc.join(', ')):[]),...line(T('Subject','หัวข้อ'),p.subject),...(files.length?line(T('Files','ไฟล์แนบ'),files.map(f=>f.name).join(', ')):[])),
     ...(!files.length&&/ไฟล์แนบ|เอกสารแนบ|แนบไฟล์|แนบเอกสาร|แนบมา|attach/i.test(p.subject+' '+text)?[h('p','form-error',T('The message mentions an attachment, but no file is attached.','ข้อความพูดถึงไฟล์แนบ แต่ยังไม่ได้แนบไฟล์'))]:[]),
     h('div','chips',btn(T('Send now','ยืนยันส่ง'),()=>{if(Date.now()-at>500)void send(mail);},'btn primary'),btn(T('Back to edit','กลับไปแก้'),reset)));
   }catch(e){showError(e);}
  }
  // The form waits while something is under way.
  async function locked(title,work){
   busy=true;const off=[...form.querySelectorAll('button,input,select,textarea')].filter(e=>!e.disabled);for(const e of off)e.disabled=true;say(h('strong','',title));
   try{return await work();}catch(e){return{result:'failed',reason:e.message};}finally{busy=false;for(const e of off)e.disabled=false;}
  }
  // One press has one number, and the server never sends a number twice.
  async function send(mail){
   if(busy||open_)return;const {p,text,lead}=mail,id=requestId(),at=Date.now();
   const r=await locked(T('Sending…','กำลังส่ง…'),async()=>{const with_=await packed(mail.files);if(Date.now()-at>60000)return{result:'failed',reason:'TOO_LATE_TO_SEND'}; // the computer slept in between: a mail never leaves long after the press
    // Only a clear "no" of the CRM itself counts as not sent, or when nothing left this page. No answer, or one that is not from the CRM, stays open.
    return AQAuth.mailSend({request_id:id,after:mail.again,lead,confirmed:true,to:[p.to],cc:p.cc,subject:p.subject,text:plain(text),html:html(text),files:with_}).catch(e=>({result:e.retryable===false||/Nothing was sent|^Sign in required/.test(e.message)?'failed':'uncertain',reason:e.message}));});
   after(mail,r,r.request_id||id,r.result==='waiting'); // the same mail was sent before: from now on it is about that first one. "waiting": the number of a similar one
  }
  // "Check the result" and "Cancel" hand over nothing but the number of that press, so they cannot send anything.
  async function check(mail,id,first=false,cancel=false){
   if(busy)return;after(mail,await locked(cancel?T('Cancelling…','กำลังยกเลิก…'):T('Checking…','กำลังตรวจผล…'),async()=>{try{return await(cancel?AQAuth.mailCancel(id):AQAuth.mailCheck(id));}catch(e){return{result:'uncertain',reason:e.message};}}),id,first,cancel);
  }
  // The way out of "not known". The server offers it ten minutes after the order left; time alone never says "not sent". The person looks into Gmail Sent first, and a double click must not answer the question.
  // If Google deletes the draft for us, the mail is cancelled for certain. If the draft was gone already, nobody can tell ("released"): this is said openly, and only the person decides whether to write the mail again.
  const notThere=(mail,r,id,first)=>btn(T('It is not there','ไม่มีในกล่องส่งแล้ว'),()=>{const at=Date.now();say(h('strong','',first?T('Cancel the earlier email?','ยกเลิกฉบับก่อนไหม?'):T('Cancel this email?','ยกเลิกฉบับนี้ไหม?')),
    h('p','',T('Only if you looked in Gmail Sent and it is not there. Its draft in Gmail is deleted, so that it cannot leave later. Then you can send again.','กดเฉพาะเมื่อเปิดดูในกล่อง "ส่งแล้ว" ของ Gmail แล้วไม่มีจริง ๆ ระบบจะลบแบบร่างของอีเมลฉบับนั้นใน Gmail เพื่อไม่ให้ออกไปทีหลัง แล้วคุณส่งใหม่ได้')),
    h('div','chips',btn(T('I looked, cancel it','ดูแล้วไม่มี ยกเลิกเลย'),()=>{if(Date.now()-at>500)void check(mail,id,first,true);},'btn primary'),btn(T('Back','กลับ'),()=>after(mail,r,id,first))));});
  // first: the number belongs to an earlier mail with the same words but other details. What is said about that one is never said about this one.
  function after(mail,r,id,first=false,cancel=false){
   const free=r.result==='uncertain'&&r.released===true,wait=!free&&!['sent','failed','closed'].includes(r.result),off=!wait?'':/sign in/i.test(r.reason||'')?T('You are signed out, so the CRM cannot look. Look in Gmail Sent. If the email is not there, sign in to the CRM and write it again: the CRM first looks what became of this one.','คุณออกจากระบบแล้ว ระบบจึงตรวจผลไม่ได้ เปิดดูในกล่อง "ส่งแล้ว" ของ Gmail ก่อน ถ้าไม่มี ให้เข้าสู่ระบบ CRM ใหม่แล้วเขียนฉบับเดิมอีกครั้ง ระบบจะตรวจผลฉบับนี้ให้ก่อน'):/STOPPED|is stopped/.test(r.reason||'')?T('Email in the CRM is stopped at the moment, so the CRM cannot look. Look in Gmail Sent yourself, or check the result when it is on again.','ตอนนี้ระบบอีเมลของ CRM หยุดไว้ชั่วคราว จึงตรวจผลไม่ได้ เปิดดูในกล่อง "ส่งแล้ว" ของ Gmail เองได้ หรือกดตรวจผลอีกครั้งเมื่อระบบเปิดแล้ว'):/RECONNECT/.test(r.reason||'')?T('The CRM cannot look at the moment, because your Gmail is no longer connected. Connect it again: My profile > Connect Gmail. Then check the result.','ตอนนี้ระบบตรวจผลไม่ได้ เพราะ Gmail หลุดการเชื่อมต่อ ให้เชื่อมใหม่ที่ โปรไฟล์ของฉัน > เชื่อม Gmail แล้วกดตรวจผลอีกครั้ง'):/NOT_CLEAR/.test(r.reason||'')?T('Gmail Sent shows more than one email with the mark of this one, so it most likely went out. Look there before you do anything.','ในกล่อง "ส่งแล้ว" มีอีเมลที่มีเครื่องหมายของฉบับนี้มากกว่าหนึ่งฉบับ น่าจะส่งออกไปแล้ว เปิดดูที่นั่นก่อน'):cancel?T('There is no confirmation yet that it is cancelled, because no complete answer came back. Look in Gmail Sent once more, wait a minute, then check the result or try again.','ยังไม่มีคำยืนยันว่ายกเลิกสำเร็จ เพราะได้คำตอบกลับมาไม่ครบ ดูในกล่อง "ส่งแล้ว" อีกครั้ง รอ 1 นาที แล้วกดตรวจผลหรือลองใหม่'):'',before=!!r.request_id,twice=T('The CRM did not find it in Gmail Sent, but that is no proof. If you send it again, the recipient may get it twice. The safest way is to ask the recipient first.','ระบบหาไม่เจอในกล่อง "ส่งแล้ว" แต่ยังไม่ใช่หลักฐานว่าไม่ได้ส่ง ถ้าส่งใหม่ ผู้รับอาจได้รับสองฉบับ วิธีที่ชัวร์ที่สุดคือถามผู้รับก่อน');open_=wait&&!first;
   const link=String(r.url||'').startsWith('https://mail.google.com/mail/')?r.url:'',gmail=(label,main)=>link?[btn(label,()=>go(link),main?'btn primary':'btn')]:[];
   if(first){
    if(r.result==='sent')void refreshState();
    return say(h('strong','',wait?T('This email was not sent. The same words went to this person before with other details (CC, files or customer), and the result of that one is not known yet.','ฉบับนี้ยังไม่ได้ส่ง เพราะเคยส่งข้อความเดียวกันถึงคนนี้แล้วโดยมีรายละเอียดต่างกัน (CC ไฟล์แนบ หรือลูกค้า) และฉบับก่อนยังไม่ทราบผล'):r.result==='sent'?T('The earlier email was sent. This one was not.','ฉบับก่อนส่งไปแล้ว ส่วนฉบับนี้ยังไม่ได้ส่ง'):free?T('Nobody can confirm whether the earlier email was sent. This one was not sent.','ยืนยันไม่ได้ว่าฉบับก่อนออกไปแล้วหรือไม่ ส่วนฉบับนี้ยังไม่ได้ส่ง'):T('The earlier email was not sent, and this one was not sent either.','ฉบับก่อนไม่ได้ส่ง และฉบับนี้ก็ยังไม่ได้ส่ง')),...(off||free?[h('p','muted small',off||twice)]:[]),
     h('div','chips',...(wait?[btn(T('Check the earlier email','ตรวจผลฉบับก่อน'),()=>void check(mail,id,true),'btn primary'),...gmail(T('Open Gmail Sent','เปิดกล่องส่งแล้วใน Gmail')),...(r.may_cancel?[notThere(mail,r,id,true)]:[])]:[btn(T('Send this one','ส่งฉบับนี้'),()=>ask(free?id:undefined),r.result==='sent'||free?'btn':'btn primary'),...(free?gmail(T('Open Gmail Sent','เปิดกล่องส่งแล้วใน Gmail')):[])]),btn(T('Back to edit','กลับไปแก้'),reset)));
   }
   if(r.result==='sent'){
    void refreshState();dialog.addEventListener('close',()=>{dialog.remove();render();if(crmCaseId)crmOpenCase(crmCaseId);},{once:true});
    return say(h('strong','',before?T('You sent this email before. It was not sent again.','อีเมลนี้ส่งไปก่อนหน้านี้แล้ว ไม่ได้ส่งซ้ำ'):T('Sent to ','ส่งแล้ว ถึง ')+mail.p.to),h('p','muted small',T('It is saved in the customer history and in your Gmail Sent folder.','บันทึกในประวัติลูกค้าแล้ว และอยู่ในกล่อง "ส่งแล้ว" ของ Gmail คุณ')),h('div','chips',btn(T('Close','ปิด'),()=>dialog.close(),'btn primary'),...gmail(T('View in Gmail','เปิดดูใน Gmail'))));
   }
   if(wait)return say(h('strong','',before?T('You sent the same email before and its result is not known yet. It was not sent again.','อีเมลเดียวกันนี้ส่งไปก่อนแล้วและยังไม่ทราบผล จึงไม่ได้ส่งซ้ำ'):T('The result is not known yet. Do not send it again.','ยังไม่ทราบผล อย่าเพิ่งส่งซ้ำ')),h('p','muted small',off||r.may_cancel?off||T('Look in Gmail Sent. If the email is there, it was sent. If it is not there, cancel it. Then you can send again.','เปิดดูในกล่อง "ส่งแล้ว" ของ Gmail ถ้ามีฉบับนี้ แปลว่าส่งแล้ว ถ้าไม่มี ให้กดยกเลิก แล้วส่งใหม่ได้'):T('"Check the result" only looks in your mailbox. It never sends an email. If it is still unknown, check again in ten minutes.','"ตรวจผล" แค่ดูในกล่องเมลของคุณ ไม่ส่งอีเมล ถ้ายังไม่ทราบผล ให้ตรวจอีกครั้งใน 10 นาที')),h('div','chips',btn(T('Check the result','ตรวจผล'),()=>void check(mail,id),'btn primary'),...gmail(T('Open Gmail Sent','เปิดกล่องส่งแล้วใน Gmail')),...(r.may_cancel?[notThere(mail,r,id,false)]:[])));
   if(free)return say(h('strong','',T('Nobody can confirm whether this email was sent.','ยืนยันไม่ได้ว่าอีเมลนี้ออกไปแล้วหรือไม่')),h('p','muted small',twice),h('div','chips',btn(T('Send again','ส่งใหม่'),()=>ask(id)),btn(T('Check the result','ตรวจผล'),()=>void check(mail,id)),...gmail(T('Open Gmail Sent','เปิดกล่องส่งแล้วใน Gmail')),btn(T('Back to edit','กลับไปแก้'),reset)));
   // The first request never reached the CRM, or Google has deleted its draft for us: it can no longer send. A new mail needs a new question and a new "Send now".
   const cancelled=r.reason==='TAKEN_BACK';
   if(r.result==='closed'||cancelled)return say(h('strong','',cancelled?T('This email is cancelled.','ยกเลิกฉบับนี้แล้ว'):T('The email did not reach the CRM. Nothing was sent.','อีเมลไปไม่ถึงระบบ CRM ยังไม่ได้ส่งอะไรออกไป')),h('p','muted small',T('Your message is still here. You can send it again.','ข้อความยังอยู่ครบ ส่งใหม่ได้')),h('div','chips',btn(T('Send again','ส่งใหม่'),()=>ask(mail.again),'btn primary'),btn(T('Back to edit','กลับไปแก้'),reset)));
   // What was held back by the stop list or the stop order must not be sent by hand either. "Try again" asks anew: the form may have been changed while the result was open, and what is shown is what is sent.
   const reason=String(r.reason||''),kept=link.includes('#drafts')&&!/STOPPED_BEFORE/.test(reason);
   say(h('strong','',T('Not sent.','ยังไม่ได้ส่ง')),h('p','',why(reason,mail.p.to)),h('p','muted small',kept?T('Your message is kept as a draft in Gmail. You can send it from there.','ข้อความเก็บเป็นแบบร่างใน Gmail แล้ว กดส่งจากที่นั่นได้'):T('Nothing is lost. Your message is still here.','ข้อความยังอยู่ครบ')),
    h('div','chips',...(kept?gmail(T('Open the draft in Gmail','เปิดแบบร่างใน Gmail'),true):/not open yet/.test(reason)?[btn(T('Open in Gmail','เปิดใน Gmail'),open,'btn primary')]:[]),.../not open yet|excluded|just sent|through the CRM|sign in/i.test(reason)?[]:[btn(T('Try again','ลองอีกครั้ง'),()=>ask(mail.again),kept?'btn':'btn primary')],btn(T('Back to edit','กลับไปแก้'),reset)));
  }
  dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
  async function open(){
   if(busy)return;
   try{
    const p={...draft(),cc:people()},text=body.value.trim();
    remember(p);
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
   const button=openIt;busy=true;button.disabled=sendIt.disabled=true;status.className='aq-team-status';status.textContent=T('Preparing your draft in Gmail…','กำลังเตรียมแบบร่างใน Gmail…');
   try{
    const u=new URL((await AQAuth.mailDraft({to:[p.to],cc:p.cc,subject:p.subject,text:plain(text),html:html(text),files:await packed(files)})).url);if(u.origin!=='https://mail.google.com')throw Error('Unexpected address');
    draftUrl=u.href;made++;pasted=false;tab.location.replace(draftUrl);show(false,true);
   }catch(e){tab.close();failed(/Connect Gmail/.test(e.message));}
   finally{busy=false;button.disabled=sendIt.disabled=false;status.textContent='';}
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
    h('p','muted small',fresh?(files.length?T('Check it and press Send in Gmail. Then come back here.','ตรวจข้อความแล้วกดส่งใน Gmail จากนั้นกลับมาหน้านี้'):T('Check it, attach files if needed, and press Send in Gmail. Then come back here.','ตรวจข้อความ แนบไฟล์ถ้ามี แล้วกดส่งใน Gmail จากนั้นกลับมาหน้านี้'))+(made>1?' '+T('Your earlier draft is still in Gmail; you can delete it.','แบบร่างก่อนหน้ายังอยู่ใน Gmail ลบทิ้งได้'):''):T('Check that Gmail shows your company account, attach files if needed, and send. Then come back here.','ตรวจว่า Gmail เป็นบัญชีบริษัท แนบไฟล์ถ้ามี แล้วกดส่ง จากนั้นกลับมาหน้านี้')),
    h('div','chips',...(canRecord?[done]:[]),...(paste?[recopy]:[]),again),note);
   panel.hidden=false;row().hidden=true;panel.scrollIntoView({block:'nearest'});
  }
  async function record(note){
   if(busy)return;busy=true;const all=[...form.querySelectorAll('button,input,select,textarea')].filter(e=>!e.disabled);
   try{
    if(!pending){const lead=crmLead(pick.querySelector('select').value);if(!lead)throw Error(T('Choose a customer','เลือกลูกค้า'));const p=draft(),list=people(),follow=AQSalesDay.futureOnly(lead.followup);
     // Kept until the server has answered, so that pressing again after a lost answer cannot save it twice.
     pending={op:'sales_activity_add',lead:lead.id,version:lead.version,channel:'Email',direction:'Outbound',outcome:'contacted',happened_at:localTime()+':00+07:00',responsible_id:session.username,text:('To: '+p.to+(list.length?'\nCC: '+list.join(', '):'')+(files.length?'\nFiles: '+files.map(f=>f.name).join(', '):'')+'\nSubject: '+p.subject+'\n\n'+brief(body.value.trim())).slice(0,4000),followup:follow,next:follow?lead.next||'':'',request_id:requestId()};}
    for(const e of all)e.disabled=true;note.className='aq-team-status';note.textContent=T('Saving…','กำลังบันทึก…');
    await commitAction(pending);if(pasted)learned();dialog.close();dialog.remove();render();if(crmCaseId)crmOpenCase(crmCaseId);
   }catch(e){
    // The server answered no: start afresh, with the customer as it is now. Without an answer the same request is repeated.
    if(e.status||/HTTP \d{3}/.test(e.message)){pending=null;try{await refreshState();}catch{}}
    note.className='form-error';note.textContent=e.message;for(const x of all)x.disabled=false;}finally{busy=false;}
  }
  for(const e of [to,cc,subject,body])e.addEventListener('input',reset);to.addEventListener('input',arrange);pick.addEventListener('change',()=>{reset();setTimeout(()=>{arrange();papers();});});body.addEventListener('input',draw);preview.addEventListener('toggle',draw);draw();
  const line=()=>{try{return people().join(', ');}catch{return cc.value.trim();}};
  return {button:openIt,send:sendIt,files:attach,hint,ccField:field('CC','สำเนาถึง (CC)',cc),preview,panel,crmBox:(...parts)=>{other=h('details','email-manual-options own-mail-crm',h('summary','',T('Send from the CRM instead','ส่งผ่าน CRM แทน')),...parts);other.hidden=true;return other;},
   ccHeader:()=>{const list=people();return list.length?'Cc: '+list.join(', ')+'\r\n':'';},ccLine:()=>line()?'\nCC: '+line():'',
   ccNote:()=>line()?'\n'+T('Sending from the CRM has no CC yet. These people will NOT receive it: ','การส่งผ่าน CRM ยังไม่มี CC คนเหล่านี้จะไม่ได้รับ: ')+line():''};
 }
 global.AQOwnMail=Object.freeze({composer,queueSays,lastTemplate,plain,html,brief,rich,address,copy,named,why});
})(window);
