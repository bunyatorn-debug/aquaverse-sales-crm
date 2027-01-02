'use strict';
/* Bulk e-mail, 2 Jan 2027, wish of the owner (Ann writes to about 80 companies on one day).
   Every person gets an email of their own, from the salesperson's own Gmail, with the own name in it. Nobody sees the other receivers.
   Three steps: who, what, check. Making the list sends nothing. After "Send now" this page hands over one email after the other, a few seconds apart.
   The database keeps the list and decides for every line, at the moment it is sent, whether it may go; one line is one email, however often it is pressed (crm_v1_lab/bulk_mail/sql).
   An unknown result stops the run. Nothing is sent a second time by itself. Without the database part the menu item stays away.
   "en-typed": the English view of the CRM writes Thai names in Latin letters; what stands in the emails is always shown exactly as it leaves.
   Names, addresses and texts are kept in the page only while it is open, never in the browser's memory. */
(function(global){
 const PAGE='bulk-mail',MAX=200,GAP=()=>global.AQ_CONFIG?.bulkMailGap??4000,MAX_FILES=10,MAX_SIZE=10485760,SLEPT=300000;
 const nap=ms=>new Promise(r=>setTimeout(r,ms)),ask=(action,body)=>AQAuth.mailBatch(action,body),me=()=>session?.username||'',manager=()=>session?.role==='manager';
 const ADDRESS=/[^\s@<>;,"'()[\]]+@[^\s@<>;,"'()[\]]+\.[^\s@<>;,"'()[\].]+/g,COMPANY='{{company_name}}',PERSON=/\{\{(customer|contact)_name\}\}/;
 const size=n=>n<1048576?Math.max(1,Math.round(n/1024))+' KB':(n/1048576).toFixed(1)+' MB';
 const when=v=>{try{return new Intl.DateTimeFormat(lang==='th'?'th-TH':'en-GB',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Bangkok'}).format(new Date(v))}catch{return''}};
 const people=n=>T(n+(n===1?' person':' people'),n+' ราย'),mails=n=>T(n+(n===1?' email':' emails'),n+' ฉบับ');

 // ---- what the page remembers while it is open
 const empty=()=>({people:[],subject:'',body:'',cc:'',files:[],bye:true,template:'',tab:'find',paste:'',unknown:[],q:{q:'',category:'',market:'',mine:false},found:null,page:1,shown:0});
 let installed=false,who='',view='home',form=empty(),list=null,lists=null,box=null,mail=undefined,serial=0,filter='all',note='';
 let run=null,hold='',kept=null; // run: the sending that is going on. hold: why it stopped. kept: the files of a list, read once: what was checked is what is sent
 function reset(){global.AQBulkGuide?.close();run=null;installed=false;who='';view='home';form=empty();list=lists=kept=null;mail=undefined;hold=note='';serial++;pill();}
 async function start(){
  if(typeof AQAuth.mailBatch!=='function')return;const user=me();who=user;
  try{const r=await ask('list');if(user!==me())return;lists=r.items||[];installed=true;nav();if(current===PAGE)render();}catch(e){if(user===me()&&!e.notInstalled)setTimeout(()=>{if(user===me()&&!installed)void start();},60000);}
 }
 const pages=()=>installed?[[PAGE,'✉','Bulk e-mail','ส่งอีเมลหลายรายพร้อมกัน']]:[],supports=p=>p===PAGE&&installed;

 // ---- words
 const STATE={waiting:['Ready','พร้อมส่ง'],held:['Not possible','ส่งไม่ได้'],sending:['On its way','กำลังส่ง'],sent:['Sent','ส่งแล้ว'],uncertain:['Result not known','ยังไม่ทราบผล'],failed:['Not sent','ส่งไม่สำเร็จ'],skipped:['Taken off','เอาออกแล้ว'],stopped:['Not sent, list stopped','ไม่ได้ส่ง หยุดรายการแล้ว']};
 const why=(k,owner)=>({
  NO_EMAIL:T('No email address','ไม่มีอีเมล'),BAD_EMAIL:T('The email address looks wrong','อีเมลไม่ถูกรูปแบบ'),STOP_LIST:T('On the list of people who must not be emailed','อยู่ในรายชื่อห้ามส่งอีเมล'),
  NO_OWNER:T('This customer has no salesperson yet. Ask a manager to put in a name first.','ลูกค้ารายนี้ยังไม่มีผู้ดูแล ให้ผู้จัดการใส่ชื่อก่อน'),COLLEAGUE:T('Customer of ','ลูกค้าของ ')+(owner?ownerName(owner):T('a colleague','เพื่อนร่วมทีม')),
  NOT_OPEN:T('Sending to customers from the CRM is not open yet','ระบบยังไม่เปิดส่งอีเมลถึงลูกค้า'),SENT_BEFORE:T('Already got the same words in the last 90 days','เคยได้รับข้อความเดียวกันแล้วใน 90 วัน'),
  CHANGED:T('The email address was changed after this list was made','อีเมลของลูกค้าเปลี่ยนไปหลังทำรายการนี้'),GONE:T('This customer is not in the CRM any more','ไม่พบลูกค้ารายนี้ใน CRM แล้ว'),DUPLICATE:T('The same address is already in this list','อีเมลนี้ซ้ำกับรายอื่นในรายการ'),PERSON:T('You took it off','คุณเอาออกเอง')})[k]||k||'';
 const words=x=>/twice in 90 days|already got/i.test(x)?why('SENT_BEFORE'):/Type at least two/.test(x)?T('Type at least two letters or choose a group.','พิมพ์อย่างน้อย 2 ตัวอักษร หรือเลือกกลุ่ม'):/name to write is missing/.test(x)?T('The name to write is missing: ','ยังไม่ได้ใส่ชื่อที่จะเขียน: ')+(x.split(': ')[1]||''):/Fill in every/.test(x)?T('There is still a {{field}} in the message. Fill it in first.','ยังมี {{ช่องว่าง}} ในข้อความ เติมให้ครบก่อน'):/Invalid CC/.test(x)?T('Check the CC addresses.','ตรวจอีเมลในช่อง CC'):/None of these/.test(x)?T('None of these people can get an email.','ไม่มีรายใดที่ส่งอีเมลได้'):/Record unavailable/.test(x)?T('This list cannot be opened.','เปิดรายการนี้ไม่ได้'):AQOwnMail.why(x,'');
 const bad=e=>h('p','form-error',words(String(e?.message||e)));
 const head_=()=>head('Bulk e-mail','ส่งอีเมลหลายรายพร้อมกัน','Everybody gets an email of their own with their own name. It leaves from your Gmail, one after the other.','แต่ละรายได้อีเมลของตัวเองพร้อมชื่อของตัวเอง ส่งออกจาก Gmail ของคุณทีละฉบับ');
 const plainTitle=(t,...more)=>h('div','between bm-title',h('h2','',t),...more);

 // ---- who: names and addresses
 const usesCompany=()=>(form.subject+form.body).includes(COMPANY),usesPerson=()=>PERSON.test(form.subject+form.body);
 // The name that is written. Without a hand-written one: the company, or the person when the text speaks only to the person.
 const callOf=p=>p.call??(!usesCompany()&&usesPerson()?p.name||p.company:p.company||p.name)??'';
 const fill=(t,p)=>{const call=callOf(p).trim(),person=usesCompany()&&p.name?p.name:call;return t.replaceAll(COMPANY,call).replaceAll('{{customer_name}}',person).replaceAll('{{contact_name}}',person);};
 const has=id=>form.people.some(p=>p.id===id),same=m=>form.people.some(p=>p.email.toLowerCase()===m.toLowerCase());
 const may=r=>!r.why||r.why==='NOT_OPEN';
 function add(rows,calls={}){let n=0;for(const r of rows){if(form.people.length>=MAX)break;if(!may(r)||has(r.id)||same(r.email))continue;form.people.push({id:r.id,name:r.name,company:r.company,email:r.email,owner:r.owner,last:r.last,why:r.why,...(calls[r.id]?{call:calls[r.id]}:{})});n++;}return n;}
 const full=()=>form.people.length>=MAX?h('p','form-error',T('One list has room for 200 people. Make a second list for the rest.','หนึ่งรายการใส่ได้ 200 ราย ที่เหลือทำเป็นอีกรายการ')):null;
 const lastMail=r=>r.last?T('Last email from the CRM: ','อีเมลล่าสุดจาก CRM: ')+when(r.last):'';

 // One line of a sheet: the address, and the first other cell as the name to write.
 function sheet(text){
  const out=[];for(const row of text.split(/\r?\n/)){const found=row.match(ADDRESS)||[];if(!found.length)continue;const cells=row.split(/\t|;|,(?=\s*[^\s])/).map(c=>c.replace(ADDRESS,'').replace(/[<>"]/g,'').trim()).filter(c=>c&&/[^\d\s()+\-.]/.test(c));
   for(const m of found)out.push({email:m.toLowerCase(),call:found.length===1?(cells[0]||'').slice(0,200):''});}
  return out;
 }
 let refound=()=>{}; // the search result marks who is in the list already
 function find(out,redraw){
  const q=crmInput('bulk_q',form.q.q,'search'),cat=crmSelect('bulk_group',[['',T('All groups','ทุกกลุ่ม')],...['corporate','agent','school','hotel','other'].map(k=>[k,AQV4Workspace.groupName(k)])],form.q.category),land=AQExtras.countrySelect(form.q.market,v=>{form.q.market=v;void go_(1);}),mine=h('input',''),go=btn(T('Search','ค้นหา'),()=>void go_(1),'btn primary'),result=h('div','bm-found');
  q.maxLength=100;q.placeholder=T('Company, name or email','ชื่อบริษัท ชื่อคน หรืออีเมล');mine.type='checkbox';mine.checked=form.q.mine;mine.addEventListener('change',()=>{form.q.mine=mine.checked;void go_(1);});cat.addEventListener('change',()=>{form.q.category=cat.value;void go_(1);});q.addEventListener('input',()=>{form.q.q=q.value;});q.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();void go_(1);}});
  async function go_(page){
   const turn=++serial;form.q.q=q.value.trim();if(form.q.q.length<2&&!form.q.category&&!form.q.market&&!form.q.mine){form.found=null;result.replaceChildren(h('p','muted small',T('Type at least two letters or choose a group.','พิมพ์อย่างน้อย 2 ตัวอักษร หรือเลือกกลุ่ม')));return;}
   result.replaceChildren(h('p','muted',T('Searching…','กำลังค้นหา…')));
   try{const r=await AQMore.find(form.q.q,x=>ask('find',{...form.q,q:x,page}));if(turn!==serial)return;form.found=r;form.page=page;draw();}catch(e){if(turn===serial)result.replaceChildren(bad(e));}
  }
  function draw(){
   const r=form.found;if(!r)return result.replaceChildren();if(!r.items.length)return result.replaceChildren(h('p','muted',T('Nobody found. Try fewer words.','ไม่พบ ลองใช้คำน้อยลง')));
   const open=r.items.filter(x=>may(x)&&!has(x.id)&&!same(x.email)),all=btn(T('Add all on this page (','เพิ่มทั้งหน้านี้ (')+open.length+')',()=>{add(r.items);draw();redraw();},'btn');all.disabled=!open.length||form.people.length>=MAX;
   result.replaceChildren(h('div','between bm-tools',h('span','muted small',r.more||form.page>1?T('Page ','หน้า ')+form.page+' · '+people(r.items.length):people(r.items.length)),all),
    h('div','bm-rows',...r.items.map(x=>{const on=has(x.id)||same(x.email),b=on?h('span','chip present',T('In the list','อยู่ในรายการแล้ว')):may(x)?btn(T('Add','เพิ่ม'),()=>{add([x]);draw();redraw();},'btn'):null;if(b?.tagName==='BUTTON')b.disabled=form.people.length>=MAX;
     return h('div','bm-row'+(may(x)?'':' off'),h('div','bm-who',h('strong','',x.company||x.name||x.email),h('div','muted small',[x.company&&x.name,x.email].filter(Boolean).join(' · ')),x.why?h('div','small bm-why',why(x.why,x.owner)):lastMail(x)?h('div','muted small',lastMail(x)):null),b);})),
    ...(r.more||form.page>1?[h('div','chips',...(form.page>1?[btn(T('Previous','ก่อนหน้า'),()=>void go_(form.page-1))]:[]),...(r.more?[btn(T('Next','ถัดไป'),()=>void go_(form.page+1))]:[]))]:[]));
  }
  out.append(h('div','bm-search',field('Search','ค้นหา',q,'wide'),field('Group','กลุ่มลูกค้า',cat),field('Country','ประเทศ',land),h('label','bm-mine',mine,T('Only my customers','เฉพาะลูกค้าของฉัน')),go),result);draw();refound=()=>{if(result.isConnected)draw();};
 }
 function paste(out,redraw){
  const area=crmInput('bulk_paste',form.paste,'textarea'),said=h('div','');area.maxLength=60000;area.rows=7;area.placeholder=T('Example:\nABC Company Limited\tinfo@abc.example','ตัวอย่าง:\nบริษัท เอบีซี จำกัด\tinfo@abc.example');area.addEventListener('input',()=>{form.paste=area.value;});
  const miss=()=>form.unknown.length?h('div','notice warn',h('strong','',T('Not in the CRM, not added (','ไม่พบใน CRM จึงไม่ได้เพิ่ม (')+form.unknown.length+')'),h('div','small bm-wrap',form.unknown.join(', ')),h('div','small',T('Create these customers in the CRM first, then paste them again.','สร้างลูกค้าเหล่านี้ใน CRM ก่อน แล้ววางใหม่'))):null;
  const go=btn(T('Look them up','ตรวจและเพิ่ม'),async()=>{
   const rows=sheet(area.value);if(!rows.length)return said.replaceChildren(h('p','form-error',T('No email address found in this text.','ไม่พบอีเมลในข้อความนี้')));go.disabled=true;said.replaceChildren(h('p','muted',T('Checking…','กำลังตรวจ…')));
   try{let n=0;const odd=[];form.unknown=[];for(let i=0;i<rows.length;i+=300){const part=rows.slice(i,i+300),r=await ask('check',{emails:part.map(x=>x.email)}),names=new Map(part.filter(x=>x.call).map(x=>[x.email,x.call]));form.unknown.push(...r.unknown);odd.push(...r.items.filter(x=>!may(x)));n+=add(r.items,Object.fromEntries(r.items.map(x=>[x.id,names.get(x.email.toLowerCase())||''])));}
    said.replaceChildren(...[h('p','aq-team-status',T('Added: ','เพิ่มแล้ว: ')+people(n)),odd.length?h('div','notice warn',h('strong','',T('Found, but they cannot be written to (','พบ แต่ส่งให้ไม่ได้ (')+odd.length+')'),...odd.slice(0,50).map(x=>h('div','small bm-wrap',x.email+' — '+why(x.why,x.owner)))):null,miss()].filter(Boolean));redraw();
   }catch(e){said.replaceChildren(bad(e));}go.disabled=false;},'btn primary');
  out.append(h('p','muted small',T('Copy the rows from Excel and paste them here. One company per line, with the email address. A name in the line becomes the name in the email.','คัดลอกแถวจาก Excel มาวางได้เลย บรรทัดละหนึ่งบริษัทและต้องมีอีเมล ถ้ามีชื่อในบรรทัดเดียวกัน ระบบจะใช้ชื่อนั้นเขียนในอีเมล')),field('Names and addresses','รายชื่อและอีเมล',area),h('div','chips',go),said);if(form.unknown.length)said.replaceChildren(miss());
 }
 function earlier(out,redraw){
  const said=h('div',''),old=(lists||[]).filter(l=>l.total);out.append(h('p','muted small',T('Takes the people and the names you wrote. The text stays as it is.','นำรายชื่อและชื่อที่เคยเขียนไว้มาใช้ ข้อความด้านล่างไม่เปลี่ยน')),h('div','bm-rows',...(old.length?old.map(l=>h('div','bm-row',h('div','bm-who',h('strong','en-typed',l.subject),h('div','muted small',[when(l.created_at),people(l.total),l.mine?'':l.owner_name].filter(Boolean).join(' · '))),btn(T('Add these people','เพิ่มรายชื่อนี้'),async e=>{const b=e.currentTarget;b.disabled=true;try{const r=await ask('check',{from:l.id}),n=add(r.items,r.calls||{});said.replaceChildren(h('p','aq-team-status',T('Added: ','เพิ่มแล้ว: ')+people(n)+(r.items.length>n?' · '+T('left out (already in the list or not allowed): ','ไม่ได้เพิ่ม (ซ้ำหรือส่งไม่ได้): ')+(r.items.length-n):'')));redraw();}catch(x){said.replaceChildren(bad(x));}b.disabled=false;}))):[h('p','muted',T('No earlier lists yet.','ยังไม่มีรายการเดิม'))])),said);
 }
 // The chosen people, each with the name as it will stand in the email.
 function chosen(out,changed){
  const draw=()=>{chosen(out,changed);refound();};
  const miss=()=>form.people.filter(p=>!callOf(p).trim()).length,title=h('h3',''),warn=h('div','');
  const say=()=>{title.textContent=T('In this list: ','ในรายการนี้: ')+people(form.people.length);const n=miss();warn.replaceChildren(...[n&&(usesCompany()||usesPerson())?h('p','form-error',T('Write the missing names: ','ใส่ชื่อที่ยังขาด: ')+people(n)):null,full(),form.people.some(p=>p.why==='NOT_OPEN')?notice('Sending to customers from the CRM is not open yet. You can prepare the list now.','ระบบยังไม่เปิดส่งอีเมลถึงลูกค้า ตอนนี้เตรียมรายการไว้ก่อนได้',true):null].filter(Boolean));changed?.();};
  const rows=h('div','bm-rows bm-chosen',...form.people.map(p=>{const i=crmInput('bulk_call',callOf(p));i.maxLength=200;i.placeholder=T('Name to write','ชื่อที่จะเขียน');i.setAttribute('aria-label',T('Name to write for ','ชื่อที่จะเขียนถึง ')+p.email);i.classList.toggle('bm-missing',!callOf(p).trim());i.addEventListener('input',()=>{p.call=i.value;i.classList.toggle('bm-missing',!i.value.trim());say();});
   const off=btn('×',()=>{form.people=form.people.filter(x=>x!==p);if(form.people.length){row.remove();say();refound();}else draw();},'btn bm-x');off.setAttribute('aria-label',T('Take off ','เอาออก ')+p.email);const row=h('div','bm-row',h('div','bm-who',i,h('div','muted small',[p.email,p.name&&p.name!==callOf(p)?p.name:'',lastMail(p)].filter(Boolean).join(' · '))),off);return row;}));
  out.replaceChildren(h('div','between bm-tools',title,form.people.length?btn(T('Empty the list','ล้างรายการ'),()=>{if(confirm(T('Take everybody off?','เอาทุกรายออกหรือไม่?'))){form.people=[];draw();}},'link-button'):null),h('p','muted small',T('The field holds the name as it will stand in the email. Change it where you like.','ช่องคือชื่อที่จะเขียนในอีเมล แก้ได้ทุกราย')),warn,rows);if(!form.people.length)rows.append(h('p','muted',T('Nobody yet. Search above and press Add.','ยังไม่มีรายชื่อ ค้นหาด้านบนแล้วกดเพิ่ม')));say();
 }

 // ---- what: text, copies, files
 // CC as it is pasted from a mail program, "Name <a@b.c>; d@e.f". What is left over is no address.
 const oddCopy=()=>form.cc.replace(/[^,;<>]*<([^<>]+)>/g,'$1,').split(/[,;\s]+/).filter(Boolean).some(x=>addresses(x)[0]!==x.toLowerCase());
 const addresses=t=>[...new Set((t.match(ADDRESS)||[]).map(a=>a.toLowerCase()))];
 // The closing line: who does not want such emails can say so. In the language of the text.
 const bye=t=>/[ก-๙]/.test(t)?'หากไม่สะดวกรับอีเมลจากเรา ตอบกลับอีเมลนี้เพื่อแจ้งได้เลย':'If you prefer not to receive emails from us, just reply and tell us.';
 const body=()=>form.body.trim()+(form.bye&&form.body.trim()?'\n\n'+bye(form.body):'');
 const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join(''),base64=b=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(String(r.result).split(',')[1]||'');r.onerror=()=>no(Error('read'));r.readAsDataURL(new Blob([b]));});
 async function read(files){
  const out=[];for(const f of files){let b;try{b=await f.arrayBuffer();}catch{throw Error(T('This file could not be read. Attach it again: ','อ่านไฟล์นี้ไม่ได้ แนบใหม่อีกครั้ง: ')+f.name);}out.push({name:AQOwnMail.named(f.name),type:f.type,size:b.byteLength,sha:hex(await crypto.subtle.digest('SHA-256',b)),data:await base64(b)});}
  if(out.length>MAX_FILES)throw Error(T('Attach 10 files or fewer.','แนบได้ไม่เกิน 10 ไฟล์'));if(out.some(f=>!f.size))throw Error(T('One file is empty.','มีไฟล์ว่างเปล่า'));if(out.reduce((a,f)=>a+f.size,0)>MAX_SIZE)throw Error(T('The files are too big. Up to 10 MB together.','ไฟล์ใหญ่เกินไป รวมกันได้ไม่เกิน 10 MB'));if(new Set(out.map(f=>f.name)).size<out.length)throw Error(T('Two files have the same name.','มีไฟล์ชื่อซ้ำกัน'));return out;
 }
 function write(out,changed){
  const subject=crmInput('bulk_subject',form.subject),text=crmInput('bulk_body',form.body,'textarea'),cc=crmInput('bulk_cc',form.cc),pick=crmSelect('bulk_template',[['',T('Choose a template','เลือกเทมเพลต')]],''),names=h('div','own-mail-names en-typed'),choose=h('input',''),said=h('p','form-error'),end=h('input',''),endText=h('span','muted small');let templates=[];
  subject.maxLength=250;text.maxLength=25000;text.rows=12;cc.maxLength=1000;cc.placeholder=T('Several people: separate with a comma','หลายคนคั่นด้วยจุลภาค (,)');choose.type='file';choose.multiple=true;choose.hidden=true;end.type='checkbox';end.checked=form.bye;said.setAttribute('role','alert');
  const upd=()=>{form.subject=subject.value;form.body=text.value;form.cc=cc.value;form.bye=end.checked;endText.textContent='“'+bye(form.body)+'”';changed();};for(const e of[subject,text,cc])e.addEventListener('input',upd);end.addEventListener('change',upd);
  const put=token=>{const at=document.activeElement===subject||last===subject?subject:text,a=at.selectionStart??at.value.length,b=at.selectionEnd??a;at.value=at.value.slice(0,a)+token+at.value.slice(b);at.focus();at.setSelectionRange(a+token.length,a+token.length);upd();};let last=text;for(const e of[subject,text])e.addEventListener('focus',()=>{last=e;});
  const use=btn(T('Use template','ใช้เทมเพลต'),()=>{const t=templates.find(x=>x.id===pick.value);if(!t)return;if((subject.value.trim()||text.value.trim())&&!confirm(T('Replace this text with the template?','แทนข้อความนี้ด้วยเทมเพลตหรือไม่?')))return;
   const p=AQTeamWorkspace.profile()||{},mine=p.display_name||session.display_name||'',vars={salesperson_name:mine,sales_name:mine,sender_name:mine,salesperson_email:p.email||session.email||'',sender_email:p.email||session.email||'',salesperson_phone:p.phone||''},f=x=>String(x||'').replace(/\{\{\s*([a-zA-Z_]\w*)\s*\}\}/g,(m,k)=>vars[k]||'{{'+k+'}}');
   form.template=t.id;subject.value=f(t.subject);text.value=f(t.body)+(p.signature?'\n\n'+p.signature:'');upd();});
  const files=()=>names.replaceChildren(...form.files.map(f=>h('span','chip',f.name+' · '+size(f.size),btn('×',()=>{form.files=form.files.filter(x=>x!==f);files();},'link-button'))));
  choose.addEventListener('change',async()=>{said.textContent='';try{form.files=await read([...form.files,...[...choose.files]].map(f=>f.data?{name:f.name,type:f.type,arrayBuffer:async()=>Uint8Array.from(atob(f.data),c=>c.charCodeAt(0)).buffer}:f));}catch(e){said.textContent=e.message;}choose.value='';files();});
  void AQV4Workspace.templates?.().then(r=>{templates=r;pick.replaceChildren(...[['',T('Choose a template','เลือกเทมเพลต')],...r.map(t=>[t.id,t.name+' · '+String(t.locale||'').toUpperCase()+(t.approved?'':T(' · proposed',' · ต้นแบบ'))])].map(([v,x])=>{const o=h('option','',x);o.value=v;return o;}));pick.value=form.template||AQOwnMail.lastTemplate(r);}).catch(()=>{});
  out.append(h('div','v4-filter-row',field('Template','เทมเพลต',pick),use),field('Subject','หัวข้อ',subject),field('Message','ข้อความ',text),h('div','chips bm-put',h('span','muted small',T('Put in at the cursor:','ใส่ตรงที่พิมพ์อยู่:')),btn(T('Name of each company','ชื่อบริษัทของแต่ละราย'),()=>put(COMPANY)),btn(T('Name of each person','ชื่อผู้ติดต่อของแต่ละราย'),()=>put('{{customer_name}}'))),
   h('p','muted small',T('{{company_name}} becomes the name of each company. **bold**, [link name](https://…) and lines that start with "- " work as in the templates.','{{company_name}} จะเปลี่ยนเป็นชื่อของแต่ละบริษัทให้เอง ใช้ **ตัวหนา** [ชื่อลิงก์](https://…) และบรรทัดที่ขึ้นต้นด้วย "- " ได้เหมือนในเทมเพลต')),
   h('label','bm-mine',end,h('span','',T('Add a last line: ','เพิ่มบรรทัดท้าย: '),endText)),field('CC (gets a copy of every email)','CC (ได้สำเนาทุกฉบับ)',cc),h('div','own-mail-files',btn(T('Attach files','แนบไฟล์'),()=>choose.click()),h('span','muted small',T('Up to 10 MB together. Everybody gets the same files.','รวมกันไม่เกิน 10 MB ทุกรายได้ไฟล์เดียวกัน')),choose,names),said);files();upd();
 }
 // The email of one person after the other, before anything is made.
 function look(out){
  const n=form.people.length;if(!n||!form.body.trim())return out.replaceChildren(h('p','muted',T('Choose people and write the message. Then you see here what each of them gets.','เลือกรายชื่อและเขียนข้อความ แล้วจะเห็นตรงนี้ว่าแต่ละรายได้อีเมลแบบไหน')));
  form.shown=Math.min(Math.max(0,form.shown),n-1);const p=form.people[form.shown],v=h('div','own-mail-view'),step=(d,label,sign)=>{const b=btn(sign,()=>{form.shown=(form.shown+d+n)%n;look(out);});b.setAttribute('aria-label',label);return b;};v.innerHTML=AQOwnMail.html(fill(body(),p));
  out.replaceChildren(h('div','bm-step',step(-1,T('Previous person','รายก่อนหน้า'),'‹'),h('span','',(form.shown+1)+' / '+n),step(1,T('Next person','รายถัดไป'),'›')),h('div','own-mail-sum',h('span','muted',T('To','ถึง')),h('b','',p.email),...(addresses(form.cc).length?[h('span','muted','CC'),h('b','',addresses(form.cc).join(', '))]:[]),h('span','muted',T('Subject','หัวข้อ')),h('b','',fill(form.subject,p)||'—')),v);
 }
 function editor(out){
  const pane=h('div',''),list_=h('div',''),shown=h('div','en-typed'),msg=h('div',''),tabs=h('div','directory-tabs bm-tabs');msg.setAttribute('role','alert');let next=null;
  // The names follow the text: "company" or "person". Only names nobody has changed are drawn again.
  let mode=usesCompany()||!usesPerson();const seen=()=>{if(!next?.disabled)msg.replaceChildren();look(shown);},redraw=()=>{chosen(list_,seen);look(shown);};
  const draw=()=>{tabs.replaceChildren(...[['find',T('Search the CRM','ค้นหาใน CRM')],['paste',T('Paste from Excel','วางจาก Excel')],['earlier',T('From an earlier list','จากรายการเดิม')]].map(([k,t])=>{const b=btn(t,()=>{form.tab=k;draw();},'btn'+(form.tab===k?' active':''));b.setAttribute('aria-pressed',String(form.tab===k));return b;}));pane.replaceChildren();({find,paste,earlier})[form.tab](pane,redraw);};
  const text=h('div','');write(text,()=>{const now=usesCompany()||!usesPerson();if(now!==mode){mode=now;chosen(list_,seen);}seen();});draw();redraw();
  next=btn(T('Check the list','ตรวจรายการก่อนส่ง'),async()=>{
   const cc=addresses(form.cc),miss=form.people.filter(p=>!callOf(p).trim()).length,stop=!form.people.length?T('Choose people first.','เลือกรายชื่อก่อน'):!form.subject.trim()?T('Write a subject.','ใส่หัวข้ออีเมล'):!form.body.trim()?T('Write the message.','เขียนข้อความ'):miss&&(usesCompany()||usesPerson())?T('Write the missing names: ','ใส่ชื่อที่ยังขาด: ')+people(miss):oddCopy()?T('Check the CC addresses.','ตรวจอีเมลในช่อง CC'):cc.length>10?T('Use 10 CC addresses or fewer','ใส่ CC ได้ไม่เกิน 10 คน'):'';
   if(stop)return msg.replaceChildren(h('p','form-error',stop));next.disabled=true;msg.replaceChildren(h('p','muted',T('Making the list… Nothing is sent yet.','กำลังทำรายการ… ยังไม่ส่งอะไรออกไป')));form.id||=requestId();
   try{const r=await ask('make',{id:form.id,subject:form.subject.trim(),body:body(),words:AQOwnMail.plain(body()),cc,files:form.files.map(f=>({name:f.name,sha:f.sha})),people:form.people.map(p=>({id:p.id,call:callOf(p).trim()}))});kept={id:r.id,files:form.files};const back=form;form=empty();form.back=back;lists=null;await open(r.id,true);}
   catch(e){if(!e.retryable)form.id='';msg.replaceChildren(bad(e));}next.disabled=false;},'btn primary bm-next');
  out.append(h('div','chips',btn('‹ '+T('All lists','รายการทั้งหมด'),()=>{view='home';render();},'link-button')),h('section','panel',plainTitle(T('1. Who gets it','1. ส่งถึงใคร')),tabs,pane),h('section','panel',list_),h('section','panel',plainTitle(T('2. The message','2. ข้อความ')),text),h('section','panel',plainTitle(T('3. What each of them gets','3. ตัวอย่างที่แต่ละรายจะได้')),shown),
   h('section','panel bm-end',msg,h('div','chips',next,h('span','muted small',T('Nothing is sent yet. First you see the whole list.','ยังไม่ส่ง จะเห็นรายการทั้งหมดก่อน')))));
 }

 // ---- one list: check, send, results
 const COUNT={waiting:['waiting'],sent:['sent'],held:['held'],trouble:['failed','uncertain','sending'],off:['skipped','stopped']};
 const inState=(...k)=>(list?.items||[]).filter(x=>k.includes(x.state)),put=x=>{if(!list)return;const i=list.items.findIndex(y=>y.id===x.id);if(i>=0)list.items[i]={...list.items[i],...x};};
 async function open(id,fresh=false){
  view='list';filter='all';if(!fresh)hold='';note='';if(list?.id!==id)list=null;if(current===PAGE)render();const turn=++serial;
  try{const r=await ask('get',{id});if(turn!==serial&&view!=='list')return;list=r;}catch(e){note=words(e.message);}if(current===PAGE&&view==='list')render();
 }
 const running=()=>!!run&&run.id===list?.id,live=()=>!!run?.on;
 const gmailState=async()=>{try{mail=await AQAuth.mail('status');}catch{mail=null;}return mail;},linked=()=>mail?.mailbox?.state==='connected';
 const connect=()=>mail===undefined||linked()?null:h('div','notice warn between',h('span','',T('Your Gmail is not connected, so nothing can be sent.','ยังไม่ได้เชื่อม Gmail จึงยังส่งไม่ได้')),btn(T('Open My profile','ไปที่โปรไฟล์ของฉัน'),()=>go('profile')));
 // The files of the list. After the page was opened anew they must be chosen again, and they must be exactly the same.
 const filesReady=()=>!list.files.length||kept?.id===list.id&&kept.files.length===list.files.length;
 function again(out){
  const c=h('input',''),said=h('p','form-error');c.type='file';c.multiple=true;c.hidden=true;said.setAttribute('role','alert');c.addEventListener('change',async()=>{said.textContent='';try{const f=await read([...c.files]),by=new Map(f.map(x=>[x.sha,x])),all=list.files.map(x=>by.get(x.sha));if(all.some(x=>!x))throw Error(T('These are not the same files as in the list: ','ไม่ใช่ไฟล์เดียวกับในรายการ: ')+list.files.filter((x,i)=>!all[i]).map(x=>x.name).join(', '));kept={id:list.id,files:all.map((x,i)=>({...x,name:list.files[i].name}))};render();}catch(e){said.textContent=e.message;c.value='';}});
  out.append(h('div','notice warn',h('strong','',T('Choose the files again before you go on: ','เลือกไฟล์แนบอีกครั้งก่อนส่งต่อ: ')+list.files.map(f=>f.name).join(', ')),h('div','small',T('The CRM does not keep the files of a list. It checks that they are the same.','ระบบไม่ได้เก็บไฟล์แนบของรายการไว้ และจะตรวจว่าเป็นไฟล์เดิม')),h('div','chips rowgap',btn(T('Choose files','เลือกไฟล์'),()=>c.click()),c),said));
 }
 // Sending is asked once more, with everything that matters. A double click must not answer the question.
 function confirmSend(todo){
  const left=Math.min(todo.length,list.left_today),at=Date.now(),secs=Math.round(left*(GAP()+2500)/1000),sum=(k,v)=>[h('span','muted',k),h('b','',v)],d=h('dialog','crm-modal v4-dialog bm-dialog'),go=btn(T('Send now: ','ยืนยันส่ง ')+mails(left),()=>{if(Date.now()-at<500)return;d.close();void sendAll(todo.slice(0,left).map(x=>x.id));},'btn primary'),later=inState('held').length;
  d.append(h('h2','',T('Send these emails now?','ส่งอีเมลเหล่านี้เลยไหม?')),h('div','own-mail-sum',...sum(T('From','จาก'),session.email||''),...sum(T('To','ถึง'),people(left)+T(', each on their own',' แยกคนละฉบับ')),...(list.cc.length?sum('CC',list.cc.join(', ')+' · '+T('gets ','ได้สำเนา ')+mails(left)):[]),...sum(T('Subject','หัวข้อ'),list.subject),...(list.files.length?sum(T('Files','ไฟล์แนบ'),list.files.map(f=>f.name).join(', ')):[]),...sum(T('Time','ใช้เวลา'),T('about ','ประมาณ ')+Math.max(1,Math.ceil(secs/60))+T(' min',' นาที'))),
   ...(left<todo.length?[h('p','form-error',T('Today only ','วันนี้ส่งได้อีก ')+mails(left)+T(' more can go (200 in 24 hours). The rest stays in the list.',' (วันละ 200 ฉบับ) ที่เหลือรออยู่ในรายการ'))]:[]),...(!list.files.length&&/ไฟล์แนบ|เอกสารแนบ|แนบไฟล์|แนบเอกสาร|แนบมา|attach/i.test(list.subject+' '+list.body)?[h('p','form-error',T('The message mentions an attachment, but no file is attached.','ข้อความพูดถึงไฟล์แนบ แต่ยังไม่ได้แนบไฟล์'))]:[]),...(later?[h('p','muted small',T('Left out because it is not possible: ','ไม่ส่งเพราะส่งไม่ได้: ')+people(later))]:[]),
   h('p','muted small',T('Keep this page open until it is done. You can work on other pages of the CRM meanwhile.','เปิดหน้า CRM นี้ค้างไว้จนส่งเสร็จ ระหว่างนั้นทำงานหน้าอื่นใน CRM ได้')),h('div','modal-actions',btn(T('Back','กลับ'),()=>d.close()),go));if(AQAuth.practice===true)go.disabled=true;d.addEventListener('close',()=>d.remove(),{once:true});document.body.append(d);d.showModal();
 }
 let awake=null;const wake=async on=>{try{if(on)awake=await navigator.wakeLock?.request('screen');else{await awake?.release();awake=null;}}catch{awake=null;}};
 const leaving=e=>{if(live()||view==='new'&&form.people.length){e.preventDefault();e.returnValue='';}};global.addEventListener('beforeunload',leaving);
 // Reasons that hold for every email of the list: the run stops and says what to do.
 const general=x=>/Connect Gmail|RECONNECT|STOPPED|is stopped|HTTP_429|200 emails|^Sign in|not open yet|session (rejected|changed)/i.test(x)?words(x):'';
 async function sendAll(ids){
  if(live()||!list?.mine)return;const mine=me(),id=list.id,cc=list.cc,files=list.files.length?kept.files.map(({name,type,data})=>({name,type,data})):[],now=run={id,on:true,total:ids.length,done:0,sent:0,subject:list.subject};hold=note='';void wake(true);paint();let row=0,at=Date.now();
  const still=()=>run===now&&now.on&&me()===mine;
  for(let i=0;i<ids.length&&still();i++){
   if(i){await nap(GAP());if(!still())break;}
   if(Date.now()-at>SLEPT){hold=T('This computer was asleep for a while. Press "Go on" when you are ready.','เครื่องหยุดไปพักหนึ่ง กด "ส่งต่อ" เมื่อพร้อม');break;}
   const r=await one(ids[i],cc,files,still);at=Date.now();if(run!==now)return;now.done++;if(r.sent)now.sent++;row=r.odd?row+1:0;
   if(r.stop){hold=r.stop;break;}if(row>=3){hold=T('Three emails in a row could not be sent. Look at the reasons below before you go on.','ส่งไม่สำเร็จ 3 ฉบับติดกัน ดูเหตุผลด้านล่างก่อนส่งต่อ');break;}paint();
  }
  if(run!==now)return;const paused=!now.on;now.on=false;run=null;void wake(false);if(me()!==mine)return;
  try{const r=await ask('get',{id});if(list?.id===id)list=r;}catch{}lists=null;
  note=hold?'':!paused?T('Done. Sent: ','เสร็จแล้ว ส่ง ')+mails(now.sent):T('Paused. Sent so far: ','หยุดพักไว้ ส่งไปแล้ว ')+mails(now.sent);void refreshState().catch(()=>{});if(current===PAGE)render();pill();
 }
 // One line, one email. It is asked anew right before it goes. When the answer is missing, only looking is allowed; the number of this press can then never send again.
 async function one(id,cc,files,still){
  let t;for(let k=0;;k++)try{t=await ask('item',{item:id});break;}catch(e){if(general(e.message))return{stop:general(e.message)};if(k>=2)return{stop:T('The CRM cannot be reached. Check the internet, then press "Go on".','ติดต่อระบบ CRM ไม่ได้ ตรวจอินเทอร์เน็ต แล้วกด "ส่งต่อ"')};await nap(3000);}
  put(t);if(!still()||!['waiting','failed'].includes(t.state))return{};put({...t,state:'sending'});paint();
  let r,key;for(let turn=0;turn<2;turn++){
   key=requestId();
   try{r=await AQAuth.mailSend({request_id:key,lead:id,confirmed:true,to:[t.recipient],cc:cc.filter(a=>a.toLowerCase()!==t.recipient.toLowerCase()),subject:t.subject,text:t.words,html:AQOwnMail.html(t.body),files});}
   catch(e){r={result:e.retryable===false||/Nothing was sent|^Sign in required/.test(e.message)?'failed':'uncertain',reason:e.message};}
   for(let k=0;k<5&&['uncertain','working','waiting'].includes(r.result)&&!r.released;k++){await nap(k?4000:1500);try{r=await AQAuth.mailCheck(r.request_id||key);}catch(e){r={result:'uncertain',reason:e.message};}}
   if(r.result!=='closed')break; // closed: this press never reached the CRM and can no longer send. One new press is safe.
  }
  let now=null;for(let k=0;k<3&&!now;k++)try{now=await ask('item',{item:id});}catch{await nap(2000);}put(now||{...t,state:r.result==='sent'?'sent':r.result==='failed'||r.result==='closed'?'failed':'uncertain',code:String(r.reason||'')});
  const state=now?.state||r.result,reason=String(r.reason||'');if(state==='sent')return{sent:true};
  if(['uncertain','sending','working'].includes(state))return{stop:T('It is not known yet whether the email to this address has left: ','ยังไม่ทราบว่าอีเมลถึงรายนี้ออกไปแล้วหรือไม่: ')+t.recipient+T('. It will not be sent a second time by itself. You can go on with the others.',' ระบบจะไม่ส่งซ้ำเอง ส่งรายที่เหลือต่อได้')};
  if(general(reason))return{stop:general(reason)};if(now&&now.state!=='failed'&&now.block)return{};put({note:words(reason)});return{odd:true};
 }
 function pause(){if(run)run.on=false;paint();}

 // While emails are leaving: a small line on every page of the CRM.
 function pill(){let p=$('bm-pill');if(!live()||current===PAGE&&running()&&view==='list'){p?.remove();return;}if(!p){p=btn('',()=>{const id=run?.id;if(!id)return;view='list';go(PAGE);if(list?.id!==id)void open(id,true);},'bm-pill');p.id='bm-pill';p.setAttribute('role','status');document.body.append(p);}p.textContent=T('Sending emails: ','กำลังส่งอีเมล ')+run.done+' / '+run.total;}
 function paint(){pill();if(current===PAGE&&view==='list'&&box?.isConnected&&running())sheet_();}
 let sheet_=()=>{};
 async function act(action,x,sure){if(sure&&!confirm(sure))return;try{put(await ask(action,{item:x.id}));note='';}catch(e){note=words(e.message);}render();}
 async function result(x,cancel){try{await(cancel?AQAuth.mailCancel(x.request_id):AQAuth.mailCheck(x.request_id));put(await ask('item',{item:x.id}));note='';}catch(e){note=words(e.message);}render();}
 async function show(x){
  const d=h('dialog','crm-modal v4-dialog bm-dialog'),v=h('div','own-mail-view',T('Loading…','กำลังโหลด…'));d.append(h('div','between modal-title',h('h2','',x.call||x.recipient),btn(T('Close','ปิด'),()=>d.close())),h('div','own-mail-sum',h('span','muted',T('To','ถึง')),h('b','',x.recipient),...(list.cc.length?[h('span','muted','CC'),h('b','',list.cc.join(', '))]:[]),h('span','muted',T('Subject','หัวข้อ')),h('b','',x.subject),...(list.files.length?[h('span','muted',T('Files','ไฟล์แนบ')),h('b','',list.files.map(f=>f.name).join(', '))]:[])),v);d.addEventListener('close',()=>d.remove(),{once:true});document.body.append(d);d.showModal();
  try{v.innerHTML=AQOwnMail.html((await ask('item',{item:x.id})).body);}catch(e){v.replaceChildren(bad(e));}
 }
 function line(x){
  const tone=x.state==='sent'?'present':['held','failed','uncertain'].includes(x.state)?'held':'',info=x.state==='held'||x.state==='skipped'?why(x.block,x.owner):x.state==='failed'?x.note||AQOwnMail.why(x.code,x.recipient):x.state==='sent'?when(x.sent_at):x.state==='uncertain'?(x.may_cancel?T('Look in Gmail Sent. If it is not there, press the button on the right.','เปิดดูในกล่อง "ส่งแล้ว" ของ Gmail ถ้าไม่มี ให้กดปุ่มด้านขวา'):x.released?T('Nobody can confirm whether it has left. Ask the customer.','ยืนยันไม่ได้ว่าออกไปแล้วหรือไม่ ให้ถามลูกค้า'):T('Look in Gmail Sent, or check again in ten minutes.','ดูในกล่อง "ส่งแล้ว" ของ Gmail หรือตรวจอีกครั้งใน 10 นาที')):'';
  const can=list.mine&&!running(),b=[];
  if(can&&!list.closed&&['waiting','held','failed'].includes(x.state))b.push(btn(T('Take off','เอาออก'),()=>void act('skip',x),'link-button'));if(can&&!list.closed&&x.state==='skipped'&&x.block==='PERSON')b.push(btn(T('Put back','ใส่กลับ'),()=>void act('unskip',x),'link-button'));
  if(can&&['uncertain','sending'].includes(x.state)&&x.request_id){b.push(btn(T('Check again','ตรวจอีกครั้ง'),()=>void result(x)));if(x.may_cancel)b.push(btn(T('It is not in Gmail Sent','ไม่มีในกล่องส่งแล้ว'),()=>{if(confirm(T('Only if you looked in Gmail Sent and it is not there. Cancel this email?','กดเฉพาะเมื่อดูในกล่อง "ส่งแล้ว" ของ Gmail แล้วไม่มีจริง ๆ ยกเลิกฉบับนี้ไหม?')))void result(x,true);}));}
  if(can&&x.state==='sent')b.push(btn(T('No more emails to this address','งดส่งถึงที่อยู่นี้'),()=>void act('no_mail',x,T('Nobody will be able to email this address from the CRM any more: ','หลังจากนี้จะไม่มีใครส่งอีเมลจาก CRM ถึงที่อยู่นี้ได้: ')+x.recipient+T('\nOnly a manager can take this back.','\nยกเลิกได้เฉพาะผู้จัดการ')),'link-button'));
  if(x.lead&&crmLead(x.lead))b.push(btn(T('Open customer','เปิดลูกค้า'),()=>crmOpenCase(x.lead),'link-button'));
  return h('div','bm-row'+(['skipped','stopped'].includes(x.state)?' off':''),h('span','bm-n',x.n),h('div','bm-who',btn(x.call||x.company||x.recipient,()=>void show(x),'link-button bm-name en-typed'),h('div','muted small',x.recipient),info?h('div','small '+(x.state==='sent'?'muted':'bm-why'),info):null,x.reply?h('div','bm-reply small en-typed',h('b','',T('Answered: ','ตอบกลับ: ')),x.reply):null),h('div','bm-side',h('span','chip '+tone,x.state==='held'?T(...STATE.held):T(...(STATE[x.state]||[x.state,x.state]))),...b));
 }
 function detail(out){
  const back=btn('‹ '+T('All lists','รายการทั้งหมด'),()=>{view='home';note=hold='';render();},'link-button');if(!list){out.append(back,note?h('p','form-error',note):h('div','loading',T('Loading…','กำลังโหลด…')));return;}
  if(mail===undefined)void gmailState().then(()=>{if(current===PAGE&&view==='list'&&!running())render();});
  const top=h('section','panel bm-top'),rows=h('div','bm-rows'),tabs=h('div','directory-tabs bm-tabs');out.append(h('div','chips',back),top,h('section','panel',tabs,rows));
  sheet_=()=>{
   const n=k=>inState(...COUNT[k]).length,active=live()&&running(),wait=inState('waiting'),failed=inState('failed'),todo=[...wait,...failed],all=list.items.filter(x=>x.state!=='skipped').length,sent=n('sent'),answered=list.items.filter(x=>x.reply).length,parts=[];
   parts.push(h('h2','en-typed',list.subject),h('p','muted small en-typed',[T('Made ','ทำรายการเมื่อ ')+when(list.created_at),list.mine?'':T('by ','โดย ')+list.owner_name,list.cc.length?'CC '+list.cc.join(', '):'',list.files.length?T('Files: ','ไฟล์แนบ: ')+list.files.map(f=>f.name).join(', '):''].filter(Boolean).join(' · ')),
    h('div','bm-sum',h('strong','',T('Sent ','ส่งแล้ว ')+sent+' / '+all),h('div','track',(()=>{const f=h('div','fill');f.style.width=(all?Math.round(sent/all*100):0)+'%';return f;})()),answered?h('span','chip present',T('Answered: ','ตอบกลับ ')+answered):null));
   if(note)parts.push(h('p','aq-team-status',note));if(hold)parts.push(h('div','notice warn bm-hold',h('strong','',T('Paused. ','หยุดพักไว้ ')),hold));if(list.stopped)parts.push(notice('Email in the CRM is stopped at the moment.','ตอนนี้ระบบอีเมลของ CRM หยุดไว้ชั่วคราว',true));
   if(list.closed)parts.push(h('p','muted',T('This list was stopped. What has not been sent will not be sent.','รายการนี้หยุดแล้ว ฉบับที่ยังไม่ได้ส่งจะไม่ถูกส่ง')));
   else if(list.mine){
    if(live()&&!active)parts.push(h('div','notice between',h('span','',T('Another list is being sent at this moment: ','กำลังส่งอีกรายการอยู่: ')+run.subject),btn(T('Show it','ไปดู'),()=>void open(run.id,true))));
    else if(active)parts.push(h('div','notice between',h('span','',T('Sending ','กำลังส่ง ')+Math.min(run.total,run.done+1)+' / '+run.total+T('. Keep this page open.',' เปิดหน้านี้ค้างไว้')),btn(run.on?T('Pause','หยุดพัก'):T('Stopping…','กำลังหยุด…'),pause)));
    else if(run)parts.push(h('div','notice',T('Finishing the email that is on its way…','รอฉบับที่กำลังส่งให้เสร็จ…')));
    else{const c=connect();if(c)parts.push(c);const b=[],ready=linked()&&!list.stopped;
     if(todo.length&&!filesReady()){const x=h('div','');again(x);parts.push(x);}
     else if(todo.length){const s=btn((!wait.length?T('Send again what failed: ','ส่งฉบับที่ไม่สำเร็จอีกครั้ง '):sent||failed.length||hold?T('Go on: ','ส่งต่อ '):T('Send ','ส่ง '))+mails(todo.length),()=>confirmSend(todo),'btn primary bm-send');s.disabled=!ready||!list.left_today;b.push(s);if(wait.length&&failed.length)b.push(h('span','muted small',T('with those that failed: ','รวมฉบับที่ไม่สำเร็จ ')+failed.length));}
     if(!sent&&!inState('uncertain','sending').length&&form.back)b.push(btn(T('Change the list','กลับไปแก้'),()=>void change()));else if(todo.length||n('held'))b.push(btn(T('Stop this list for good','หยุดรายการนี้ถาวร'),()=>void halt()));
     if(b.length)parts.push(h('div','chips bm-do',...b));if(!list.left_today&&todo.length)parts.push(h('p','form-error',T('200 emails have left in the last 24 hours. Go on tomorrow.','ส่งครบ 200 ฉบับใน 24 ชั่วโมงแล้ว ส่งต่อพรุ่งนี้')));
     if(n('held'))parts.push(h('p','muted small',T('Will not be sent: ','จะไม่ส่ง: ')+people(n('held'))+T('. The reason stands in each line.',' เหตุผลอยู่ในแต่ละบรรทัด')));}
   }
   top.replaceChildren(...parts);
   const tab=[['all',T('All','ทั้งหมด'),list.items.length],['waiting',T('Not sent yet','ยังไม่ส่ง'),n('waiting')],['sent',T('Sent','ส่งแล้ว'),sent],['answered',T('Answered','ตอบกลับ'),answered],['held',T('Not possible','ส่งไม่ได้'),n('held')],['trouble',T('To look at','ต้องดู'),n('trouble')],['off',T('Taken off','เอาออก'),n('off')]].filter(x=>x[2]||x[0]==='all');if(!tab.some(x=>x[0]===filter))filter='all';
   tabs.replaceChildren(...tab.map(([k,t,c])=>{const b=btn(t+' '+c,()=>{filter=k;sheet_();},'btn'+(filter===k?' active':''));b.setAttribute('aria-pressed',String(filter===k));return b;}));
   const shown=list.items.filter(x=>filter==='all'||(filter==='answered'?x.reply:COUNT[filter].includes(x.state)));rows.replaceChildren(...(shown.length?shown.map(line):[h('p','muted',T('Nothing here.','ไม่มีรายการ'))]));
  };sheet_();
 }
 async function halt(){if(!confirm(T('What has not been sent will not be sent. This cannot be taken back. Stop this list?','ฉบับที่ยังไม่ได้ส่งจะไม่ถูกส่ง และย้อนกลับไม่ได้ หยุดรายการนี้หรือไม่?')))return;try{await ask('stop',{id:list.id});lists=null;await open(list.id);}catch(e){note=words(e.message);render();}}
 // Back to the form with everything in it. The list that was made is stopped, so that there is never a second one waiting.
 async function change(){try{await ask('stop',{id:list.id});form=form.back;form.id='';list=null;lists=null;hold=note='';view='new';render();}catch(e){note=words(e.message);render();}}

 // ---- all lists
 function home(out){
  const make=btn(T('+ New list','+ เริ่มรายการใหม่'),()=>{if((form.people.length||form.body.trim())&&!confirm(T('You have begun a list. Throw it away and start with an empty one?','มีรายการที่เริ่มไว้ ทิ้งรายการนั้นแล้วเริ่มใหม่หรือไม่?')))return;form=empty();view='new';void(mail===undefined?gmailState():0);render();},'btn primary'),rows=h('div','bm-rows'),side=h('div','');
  const draw=()=>{side.replaceChildren(...[connect()].filter(Boolean));const open_=(lists||[]).filter(l=>l.mine&&l.left>0);
   rows.replaceChildren(...(!lists?[h('div','loading',T('Loading…','กำลังโหลด…'))]:lists.length?lists.map(l=>h('button','bm-row bm-list',h('div','bm-who',h('strong','en-typed',l.subject),h('div','muted small',[when(l.created_at),l.mine?'':l.owner_name].filter(Boolean).join(' · '))),h('div','bm-side',h('span','chip '+(l.sent===l.total?'present':''),T('Sent ','ส่งแล้ว ')+l.sent+' / '+l.total),l.replies?h('span','chip present',T('Answered: ','ตอบกลับ ')+l.replies):null,l.unknown?h('span','chip held',T('Result not known: ','ยังไม่ทราบผล ')+l.unknown):null,l.left?h('span','chip held',T('Not sent: ','ยังไม่ส่ง ')+l.left):null))):[h('p','muted',T('No lists yet.','ยังไม่มีรายการ'))]));
   [...rows.querySelectorAll('.bm-list')].forEach((b,i)=>{b.type='button';b.addEventListener('click',()=>void open(lists[i].id));});
   if(form.people.length)side.prepend(h('div','notice between',h('span','',T('You have begun a list with ','มีรายการที่เริ่มไว้ ')+people(form.people.length)),btn(T('Go on writing','ทำต่อ'),()=>{view='new';render();})));if(open_.length&&!live())side.append(notice('A list with "Not sent" can be opened and sent on at any time.','รายการที่ยังมี "ยังไม่ส่ง" เปิดเข้าไปกดส่งต่อได้ทุกเมื่อ'));};
  out.append(h('div','chips bm-start',make),side,h('section','panel',plainTitle(T('Lists','รายการที่เคยทำ')),rows));draw();
  void Promise.all([ask('list').then(r=>{lists=r.items||[];}),mail===undefined?gmailState():null]).then(()=>{if(out.isConnected&&view==='home')draw();}).catch(e=>{if(out.isConnected){lists||=[];draw();side.append(bad(e));}});
 }
 function render(v=$('view')){
  if(!v||!supports(current))return;box=h('div','bm');v.replaceChildren(box);box.append(global.AQBulkGuide?.heading(head_()) || head_());if(AQV4Workspace.trainingActive()){box.append(notice('Practice is on. Finish it before you write to real customers.','กำลังอยู่ในโหมดฝึก จบการฝึกก่อนส่งอีเมลถึงลูกค้าจริง',true));return;}
  ({home,new:editor,list:detail})[view](box);pill();
 }
 global.AQBulkMail=Object.freeze({start,reset,pages,supports,render,moved:pill});
})(window);
