'use strict';
// This reader only renders its own examples. No recipients, credentials, draft or mail API.
(function (global) {
 const id='bulk-mail', tr=(en,th)=>[en,th];
 const steps=[
  {label:tr('Start','เริ่มรายการ'),
   title:tr('One list, separate emails','เขียนครั้งเดียว ส่งแยกคนละฉบับ'),
   body:tr('Choose Bulk e-mail from the left menu, then + New list. Each person gets an individual email from your Gmail. Other recipients on the list stay private.',
    'เลือก “ส่งอีเมลหลายรายพร้อมกัน” ที่เมนูซ้าย แล้วกด “+ เริ่มรายการใหม่” ผู้รับแต่ละคนจะได้รับอีเมลจาก Gmail ของคุณแยกกัน และไม่เห็นรายชื่อคนอื่นในรายการ'),
   tip:tr('If Gmail is disconnected, go to My profile → Connect Gmail. Connecting Gmail does not open customer sending.',
    'ถ้าระบบแจ้งว่ายังไม่ได้เชื่อม Gmail ให้ไปที่ โปรไฟล์ของฉัน → เชื่อม Gmail การเชื่อมบัญชีไม่ได้เปิดสิทธิ์ส่งถึงลูกค้า')},
  {label:tr('Find people','ค้นหา'),
   title:tr('Start with a test record','เริ่มจากรายชื่อทดสอบ'),
   body:tr('Under Search the CRM, type at least two characters and press Search. Check the address below the name before pressing Add. To reuse names, choose From an earlier list.',
    'เลือก “ค้นหาใน CRM” พิมพ์ชื่ออย่างน้อย 2 ตัวอักษร กด “ค้นหา” ตรวจอีเมลใต้ชื่อแล้วกด “เพิ่ม” ถ้าเคยทำรายการแล้ว เลือก “จากรายการเดิม” เพื่อนำรายชื่อกลับมาใช้'),
   tip:tr('For a rehearsal, choose only an approved internal test address you control. Leave blocked or unavailable records out.',
    'ตอนซ้อมให้เลือกเฉพาะรายการทดสอบที่ใช้อีเมลภายในของคุณเอง ข้ามรายชื่อห้ามส่งและรายที่ระบบแจ้งว่าส่งไม่ได้')},
  {label:tr('Excel','วางจาก Excel'),
   title:tr('Paste two columns from Excel','วางชื่อบริษัทกับอีเมลหลัก'),
   body:tr('Alternatively, copy two adjacent columns, one name and one address per row. Choose Paste from Excel → Look them up. This looks for existing CRM records. It does not create contacts.',
    'อีกวิธีคือคัดลอกสองคอลัมน์ที่อยู่ติดกัน แถวละหนึ่งชื่อและหนึ่งอีเมล เลือก “วางจาก Excel” → “ตรวจและเพิ่ม” ระบบจะค้นหารายชื่อที่มีอยู่ใน CRM เท่านั้น ไม่มีการสร้างลูกค้าใหม่'),
   tip:tr('Up to 200 people per list. Omit extra columns and backup addresses. The first text may become the greeting and every address may be read.',
    'สูงสุด 200 รายต่อรายการ อย่าวางทั้งแถวหรือใส่อีเมลสำรอง ระบบอาจใช้ข้อความแรกเป็นคำขึ้นต้นและอ่านทุกอีเมลในแถว')},
  {label:tr('Template','ใช้เทมเพลต'),
   title:tr('Choose a template or write your own','เลือกเทมเพลตหรือเขียนเอง'),
   body:tr('Review the name above each address. In section 2, choose a template and press Use template. Check the subject, language and links, especially for a proposed template.',
    'ตรวจชื่อในช่องเหนืออีเมลของแต่ละราย เลื่อนลงไปที่ “2. ข้อความ” เลือกเทมเพลตที่ต้องการ แล้วกด “ใช้เทมเพลต” ทวนหัวข้อ ภาษา และลิงก์ โดยเฉพาะรายการที่ระบุว่า “ต้นแบบ”'),
   tip:tr('Insert Name of each company after your greeting. Leave {{company_name}} in place if the template already includes it.',
    'วางเคอร์เซอร์หลังคำว่า “เรียน ” แล้วกด “ชื่อบริษัทของแต่ละราย” ถ้ามี {{company_name}} ในเทมเพลตอยู่แล้ว ให้ใช้ช่องเดิม')},
  {label:tr('Copies & files','CC และไฟล์แนบ'),
   title:tr('Check who gets every copy','ตรวจว่าใครจะได้สำเนาทุกฉบับ'),
   body:tr('Leave CC empty for practice. Each CC address gets a copy of every email. Never paste the customer list in CC.',
    'ตอนฝึกให้เว้นช่อง CC ว่างไว้ ทุกคนในช่อง CC จะได้รับสำเนาทุกฉบับ ห้ามนำรายชื่อลูกค้าทั้งหมดมาใส่ในช่องนี้'),
   tip:tr('All recipients get the same attachments. Use only shared materials, up to 10 files and 10 MB in total. Keep personal quotations out.',
    'ผู้รับทุกคนจะได้ไฟล์ชุดเดียวกัน แนบได้สูงสุด 10 ไฟล์ รวมไม่เกิน 10 MB เลือกเฉพาะไฟล์ที่ทุกคนดูได้ ระวังใบเสนอราคาเฉพาะราย')},
  {label:tr('Preview','ดูตัวอย่าง'),
   title:tr('Check each greeting','ลองสลับดูชื่อผู้รับ'),
   body:tr('Use the arrows in section 3 to review each address, greeting, signature, links and attachments. Try switching the example below.',
    'ใน “3. ตัวอย่างที่แต่ละรายจะได้” ใช้ลูกศรดูทีละฉบับ ตรวจชื่อผู้รับ คำขึ้นต้น ลายเซ็น ลิงก์ และไฟล์แนบ ลองสลับรายชื่อในตัวอย่างนี้ได้เลย'),
   tip:tr('Stop at the preview on the real page to rehearse without saving. Check the list creates a list in the CRM.',
    'ถ้าซ้อมบนเว็บจริงและยังไม่ต้องการบันทึก ให้หยุดที่หน้าตัวอย่าง ปุ่ม “ตรวจรายการก่อนส่ง” จะสร้างรายการใน CRM')},
  {label:tr('Review','ตรวจรายการ'),
   title:tr('Check the saved list','ตรวจยอดและรายชื่อที่บันทึกไว้'),
   body:tr('Check the list saves the list without sending. Review Ready and Not possible. Use Change the list or remove a recipient before sending.',
    'กด “ตรวจรายการก่อนส่ง” เพื่อบันทึกรายการ ยังไม่มีอีเมลออก ตรวจจำนวนที่พร้อมส่งและเหตุผลที่ส่งไม่ได้ หากชื่อผิดให้กด “กลับไปแก้” หรือเอารายนั้นออก'),
   tip:tr('Follow the reason shown on screen. The CRM blocks the same message to the same address within 90 days.',
    'ดูเหตุผลที่ระบบแสดงข้างแต่ละราย ระบบป้องกันการส่งข้อความเดิมถึงอีเมลเดิมซ้ำภายใน 90 วัน')},
  {label:tr('Confirm','ยืนยันส่ง'),
   title:tr('Which button sends real mail?','ปุ่มไหนที่เริ่มส่งจริง'),
   body:tr('On the real page, Send 80 emails opens a confirmation. Check the sender, count, CC, subject and files. Send now starts delivery. The count depends on your eligible list and quota.',
    'บนเว็บจริง ปุ่ม “ส่ง 80 ฉบับ” จะเปิดหน้าต่างยืนยัน ตรวจผู้ส่ง จำนวนผู้รับ CC หัวข้อ และไฟล์ ปุ่ม “ยืนยันส่ง 80 ฉบับ” จะเริ่มส่งจริง ตัวเลขขึ้นกับรายชื่อที่ส่งได้และโควตาคงเหลือ'),
   tip:tr('For practice, choose Back. Only send to customers when customer sending is enabled and the recipients are approved.',
    'ถ้าเพียงซ้อมให้กด “กลับ” ส่งถึงลูกค้าได้เมื่อเปิดสิทธิ์แล้ว และตรวจแล้วว่าส่งถึงผู้รับกลุ่มนี้ได้เท่านั้น')},
  {label:tr('Results','ติดตามผล'),
   title:tr('Keep the CRM tab open','เปิดแท็บ CRM ค้างไว้'),
   body:tr('The CRM sends one email at a time. Check Sent and Not sent yet. Use Pause to stop the next emails, then Go on to resume. Emails already sent cannot be recalled here.',
    'ระบบส่งทีละฉบับ ดูยอด “ส่งแล้ว” และ “ยังไม่ส่ง” กด “หยุดพัก” เพื่อพักฉบับถัดไป แล้วกด “ส่งต่อ” เมื่อต้องการทำต่อ อีเมลที่ส่งไปแล้วเรียกคืนจากหน้านี้ไม่ได้'),
   tip:tr('If the result is unknown, check Gmail Sent and press Check again. Do not send it again while the result is unclear.',
    'ถ้าขึ้น “ยังไม่ทราบผล” ให้ดูกล่อง “ส่งแล้ว” ใน Gmail ก่อน แล้วกด “ตรวจอีกครั้ง” อย่ากดส่งซ้ำขณะที่ยังไม่ทราบผล')}
 ];
 const title=tr('Bulk e-mail','ส่งอีเมลหลายรายพร้อมกัน');
 const pick=pair=>T(...pair);
 const guideName=()=>T('Step-by-step guide','คู่มือทีละขั้น');
 const heading=original=>h('div','bmg-heading',original,btn(guideName(),open,'btn bmg-open'));
 // These examples are inert text. Only the reader controls and the two preview arrows are interactive.
 function example(i){
  const panel=h('div','bmg-example'),row=(a,b,tone='')=>h('div','bmg-row',h('span','',a),h('strong',tone,b));
  const company=n=>T('Example Company '+(n?'B':'A'),'บริษัทตัวอย่าง '+(n?'ข':'ก'));
  const address=n=>(n?'b':'a')+'@example.com';
  const invite=T('Invitation to a company event','ขอเชิญร่วมงานกิจกรรมบริษัท');
  switch(i){
   case 0: panel.append(row(pick(title),T('+ New list','+ เริ่มรายการใหม่'),'bmg-key'),row(T('From','จาก'),T('Your Gmail','Gmail ของคุณ')));break;
   case 1: panel.append(row(T('Search the CRM','ค้นหาใน CRM'),T('Example','ตัวอย่าง')),row(h('div','',company(0),h('small','',address(0))),T('Add','เพิ่ม'),'bmg-key'));break;
   case 2: panel.append(row(T('Company','ชื่อบริษัท'),T('Primary email','อีเมลหลัก'),'bmg-key'),row(company(0),address(0)),row(company(1),address(1)));break;
   case 3: panel.append(row(T('Subject','หัวข้อ'),invite),row(T('Message','ข้อความ'),T('Dear {{company_name}}','เรียน {{company_name}}'),'bmg-key'));break;
   case 4: panel.append(row(T('80 emails · no CC','80 ฉบับ · เว้น CC ว่าง'),T('0 copies','0 สำเนา'),'bmg-key'),row(T('80 emails · one CC','80 ฉบับ · CC หนึ่งคน'),T('80 copies','80 สำเนา'),'bmg-alert'));break;
   case 5: {
    const output=h('div','bmg-receiver'),number=h('strong',''),arrow=(n,label)=>{
     const b=btn(n?'›':'‹',()=>select(n),'btn');b.setAttribute('aria-label',label);return b;
    };
    const prev=arrow(0,T('Previous example','ตัวอย่างรายก่อนหน้า')),next=arrow(1,T('Next example','ตัวอย่างรายถัดไป'));
    function select(n){
     number.textContent=(n+1)+' / 2';prev.disabled=!n;next.disabled=!!n;
     output.replaceChildren(row(T('To','ถึง'),address(n)),row(T('Greeting','คำขึ้นต้น'),T('Dear ','เรียน ')+company(n),'bmg-key'));
    }
    output.setAttribute('aria-live','polite');select(0);panel.append(h('div','bmg-switch',prev,number,next),output);break;
   }
   case 6: panel.append(row(T('Sent','ส่งแล้ว'),'0 / 80'),row(T('Ready','พร้อมส่ง'),T('80 emails','80 ฉบับ'),'bmg-key'));break;
   case 7: panel.append(row(T('Send 80 emails','ส่ง 80 ฉบับ'),T('Review details','เปิดหน้าต่างตรวจสอบ')),row(T('Send now: 80 emails','ยืนยันส่ง 80 ฉบับ'),T('Starts delivery','เริ่มส่งจริง'),'bmg-alert'));break;
   case 8: panel.append(row(T('Sent','ส่งแล้ว'),'5 / 80','bmg-key'),row(T('Not sent yet','ยังไม่ส่ง'),T('75 emails','75 ฉบับ')));break;
  }
  return panel;
 }
 let reader;
 function close(){if(reader?.open)reader.close();}
 function open(){
  if(reader?.open)return;
  const d=reader=h('dialog','bmg-reader'),main=h('section','bmg-main'),nav=h('nav','bmg-nav'),count=h('span','bmg-count');
  const dismiss=btn(T('Close','ปิด'),close,'btn'),prev=btn(T('Previous','ย้อนกลับ'),()=>show(index-1),'btn'),
   next=btn('',()=>index===steps.length-1?close():show(index+1),'btn primary');
  const label=pick(title)+' · '+guideName();
  d.setAttribute('aria-label',label);nav.setAttribute('aria-label',guideName());main.setAttribute('aria-live','polite');
  const choices=steps.map((s,i)=>btn([h('span','',i+1),pick(s.label)],()=>show(i),'bmg-choice'));
  nav.append(...choices);
  let index=0;
  function show(i){
   if(i<0||i>=steps.length)return;
   index=i;const s=steps[i];
   choices.forEach((b,j)=>{if(i===j)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');});
   count.textContent=(i+1)+' / '+steps.length;
   main.replaceChildren(h('h3','',pick(s.title)),h('p','',pick(s.body)),example(i),h('p','bmg-tip'+(i===7?' bmg-care':''),pick(s.tip)));
   main.parentElement.scrollTop=0;prev.disabled=i===0;next.textContent=i===steps.length-1?T('Finish','จบบทเรียน'):T('Next','ถัดไป');
   const active=choices[i];nav.scrollLeft=active.offsetLeft-nav.clientWidth/2+active.offsetWidth/2;
  }
  d.append(h('div','bmg-title',h('div','',h('strong','',label),h('small','',T('Example only · No saving or sending','ตัวอย่างสมมติ · ไม่บันทึกและไม่ส่งอีเมล'))),dismiss),
   training(),h('div','bmg-body',nav,main),h('div','bmg-controls',prev,count,next));
  d.addEventListener('keydown',e=>{
   if(e.key==='Escape')e.stopPropagation();
   if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
    e.stopPropagation();e.preventDefault();show(index+(e.key==='ArrowLeft'?-1:1));
   }
  });
  d.addEventListener('close',()=>{d.remove();if(reader===d)reader=null;},{once:true});
  document.body.append(d);d.showModal();show(0);
 }

 // Publish the same text in the existing searchable picture guide in both languages.
 function chapters(book){
  function article(locale){
   const text=pair=>pair[locale],t=text(title);
   const host=h('div','',h('header','',h('h2','',t)),h('div','bmg-launch'),
    ...steps.map((s,k)=>h('section','',h('h3','',(k+1)+'. '+text(s.title)),h('p','',text(s.body)),h('p',k===7?'warn':'tip',text(s.tip)))));
   return {g:text(['With the customer','คุยกับลูกค้า']),t,html:host.innerHTML};
  }
  const result=book.slice(),pos=result.findIndex(c=>c.id==='send');
  result.splice(pos===-1?result.length:pos+1,0,{id,...article(1),en:article(0)});return result;
 }
 function training(){
  const run=auto=>{close();void global.AQTour.run(id,{auto});};
  return h('div','bmg-training',h('span','',T('Lesson 11 · Practice ground','บทที่ 11 · สนามซ้อม')),
   btn(T('Start','เริ่มฝึก'),()=>run(false),'btn'),btn(T('▶ Show me','▶ เล่นให้ดู'),()=>run(true),'btn'));
 }
 function link(body){body.querySelector('.bmg-launch')?.append(btn(guideName(),open,'btn primary'),training());}
 global.AQBulkGuide=Object.freeze({open,close,heading,chapters,link});
})(window);
