'use strict';
/* The words of the lessons: what is marked, what it is for, what to press. English and Thai side by side; the machine that shows them is tour.js.
   at = the marked place · act = click, choose or fill (without it: only read) · done / ok = how the page shows that the step worked · go = how the hand does it when it is more than one press
   free = the marked place may be used while reading · pages / windows = the short tours behind "Teach me", which only point. */
(function(global){
 const open=()=>[...document.querySelectorAll('dialog[open]')].pop()||null,drawer=()=>document.querySelector('#mask.open'),view=()=>document.querySelector('#view'),here=()=>open()||drawer()||view();
 const shown=e=>!!e&&e.isConnected&&e.getBoundingClientRect().height>0,words=e=>e.textContent.trim().replace(/\s+/g,' '),all=(s,r)=>[...(r||here())?.querySelectorAll(s)||[]].filter(e=>shown(e)&&!e.closest('.aqt,.aqt-bar'));
 const press=(names,r)=>{const l=all('button,a,summary',r);return l.find(e=>names.includes(words(e)))||l.find(e=>names.some(n=>words(e).startsWith(n)))||null;};
 const field=(n,r)=>all('[name="'+n+'"]',r||open()||view())[0]||null,menu=p=>document.querySelector('#nav [data-page="'+p+'"]');
 const panel=(names,r)=>{const t=all('h2,h3',r).find(e=>names.some(n=>words(e).startsWith(n)));return t?.closest('.panel,section')||t||null;};
 const row=(...l)=>l.filter(Boolean),SAVE=['Save','บันทึก'],save=()=>all('button.primary',open()).find(e=>SAVE.includes(words(e)));
 const card=re=>all('.v4-deal-card',view()).find(c=>re.test(words(c))),name=re=>card(re)?.querySelector('.link-button'),stageBox=re=>card(re)?.querySelector('select');
 const until=async(f,ms=5000)=>{const t=Date.now();while(Date.now()-t<ms){try{const v=await f();if(v)return v;}catch{}await new Promise(r=>setTimeout(r,global.__fast?10:60));}return null;};
 const soon=n=>new Date(Date.now()+7*3600e3+n*864e5).toISOString().slice(0,10),db=()=>AQAuth.db,TAX='net_as_quoted';
 const pick=(select,v)=>{if(select&&select.value!==v){select.value=v;select.dispatchEvent(new Event('change',{bubbles:true}));}};

 // ---- every lesson begins with the same example work, on the right page and in the right pipeline
 const CORPORATE='65221851',AGENT='68810941';
 async function fresh(page,line=CORPORATE,more){AQAuth.reset();localStorage.setItem('aq_day_'+session.username+'_pipeline',line);more?.();AQV4Workspace.reset();await AQV4Workspace.start();await refreshState(false);global.go(page);
  if(page==='deals'){const box=await until(()=>all('.toolbar select',view()).find(s=>[...s.options].some(o=>o.value===line)));pick(box,line);await until(()=>all('.v4-deal-card',view()).length);}
  else await until(()=>all('h1,h2',view()).length);}

 const COCO=/มะพร้าวน้อย|Maphraonoi/,BLUE=/(ฟ้าใส|Fasai) Outing/,dealOpen=()=>open()?.querySelector('.v4-detail');
 const list=[
 {id:'screen',guide:'today',t:['Know the screen','รู้จักหน้าจอ'],d:['Where everything is and where the day starts.','อะไรอยู่ตรงไหน และเริ่มวันจากตรงไหน'],before:()=>fresh('overview'),end:['Every morning: open Today and work through the list.','ทุกเช้าเปิด "งานวันนี้" แล้วไล่ทำตามรายการได้เลย'],steps:[
  {at:()=>document.querySelector('#nav'),t:['The menu','เมนูหลัก'],s:['The upper group is for every day. Below it are products, templates, your profile and these lessons.','กลุ่มบนคือหน้าที่ใช้ทุกวัน กลุ่มล่างคือสินค้า เทมเพลต โปรไฟล์ และบทเรียน']},
  {at:()=>all('.sd-tile',view()),t:['The day in numbers','ตัวเลขของวันนี้'],s:['Who visits, what is due and which quotations wait for an answer. Press a number to jump to its list.','ใครจะเข้าชม งานที่ต้องตาม และใบเสนอราคาที่ลูกค้ายังไม่ตอบ กดช่องไหนก็ไปที่รายการนั้น']},
  {at:()=>document.querySelector('#sd-due'),t:['Start your day here','เริ่มวันจากตรงนี้'],s:['Work that is due or late. When it is finished press "Done"; the CRM asks for the next step at once.','งานที่ถึงกำหนดหรือเลยกำหนดแล้ว ทำเสร็จกด "ทำแล้ว" ระบบจะถามงานถัดไปต่อเลย']},
  {at:()=>all('.sd-heading button',view()),t:['Short ways','ปุ่มลัด'],s:['Quick order for agents and hotels, record a call, add a follow-up, find a customer.','ออกใบด่วนสำหรับเอเจนต์และโรงแรม บันทึกการโทร เพิ่มงานติดตาม และค้นหาลูกค้า']},
  {at:()=>$('v4-help-button'),t:['Lost? Press here','งงตรงไหน กดตรงนี้'],s:['This button is on every page. It explains the page you are on, as often as you like.','ปุ่มนี้อยู่ทุกหน้า กดแล้วจะสอนหน้าที่เปิดอยู่ กดกี่ครั้งก็ได้']}]},

 {id:'find',guide:'find',t:['Find a customer','ค้นหาลูกค้า'],d:['Search, open the company, read the old history from HubSpot.','ค้นหา เปิดดูข้อมูลบริษัท และอ่านประวัติเดิมจาก HubSpot'],before:()=>fresh('overview'),end:['Search first, then create. That way one customer does not appear twice.','ค้นหาก่อนสร้างใหม่เสมอ ลูกค้าจะได้ไม่ซ้ำกัน'],steps:[
  {at:()=>menu('directory'),act:'click',done:()=>current==='directory',t:['Open the customers','เปิดหน้ารายชื่อลูกค้า'],s:['All customers that came from HubSpot are on this page.','ลูกค้าทั้งหมดที่ย้ายมาจาก HubSpot อยู่ในหน้านี้']},
  {at:()=>all('.field.search input[type=search]',view())[0],act:'fill',value:'ฟ้าใส',ok:()=>{const b=all('button',view()).filter(e=>['Company details','รายละเอียดบริษัท'].includes(words(e)));return all('.field.search input[type=search]',view())[0]?.value.trim().length>1&&b.length>0&&b.length<6;},t:['Type a part of the name','พิมพ์บางส่วนของชื่อ'],s:['Name, e-mail or phone number all work. Wait a moment, the list changes by itself. Here type: ฟ้าใส','ใช้ชื่อ อีเมล หรือเบอร์โทรก็ได้ พิมพ์แล้วรอสักครู่ รายชื่อจะเปลี่ยนเอง ในบทนี้พิมพ์ ฟ้าใส']},
  {at:()=>press(['Company details','รายละเอียดบริษัท'],view()),act:'click',done:()=>drawer(),t:['Open the company','เปิดข้อมูลบริษัท'],s:['Contacts, phone numbers and e-mail addresses are inside.','ข้างในมีผู้ติดต่อ เบอร์โทร และอีเมล']},
  {at:()=>press(['Customer 360','ภาพรวมลูกค้า 360'],drawer()),act:'click',done:()=>open(),t:['See everything about this customer','ดูทุกเรื่องของลูกค้ารายนี้'],s:['Deals, quotations, e-mails and old records on one page.','ดีล ใบเสนอราคา อีเมล และประวัติเดิม รวมอยู่หน้าเดียว']},
  {at:()=>panel(['Preserved customer history','Customer history','Archived customer history','ประวัติลูกค้าที่เก็บไว้'],open()),free:true,t:['The history from HubSpot','ประวัติเดิมจาก HubSpot'],s:['Old deals, e-mails and notes are kept here to read. Press "Read history" to open one.','ดีล อีเมล และบันทึกเก่าอยู่ตรงนี้ กด "อ่านประวัติ" เพื่อเปิดอ่านทีละรายการ']}]},

 {id:'deal',guide:'newdeal',t:['Create a deal','สร้างดีล'],d:['A customer asks for an offer: write it down as a deal.','ลูกค้าสนใจแล้ว จดไว้เป็นดีล จะได้ไม่หลุด'],before:()=>fresh('deals'),end:['The deal is on the board. Press its name to open or change it.','ดีลขึ้นบนบอร์ดแล้ว กดที่ชื่อดีลเพื่อเปิดดูหรือแก้ไข'],steps:[
  {at:()=>press(['+ New deal','+ สร้างดีล'],view()),act:'click',done:()=>field('case_id',open()),t:['Press "+ New deal"','กด "+ สร้างดีล"'],s:['The same button is also on the page Today.','ปุ่มนี้มีในหน้า "งานวันนี้" ด้วย']},
  {at:()=>field('case_id'),act:'choose',value:COCO,done:()=>field('case_id')?.value,t:['Choose the customer','เลือกลูกค้า'],s:['A known customer is in the list and brings the contact data along. For a new customer leave this and fill in company, e-mail and phone.','ลูกค้าเดิมเลือกจากรายการ ข้อมูลติดต่อจะขึ้นเอง ถ้าเป็นลูกค้าใหม่ ปล่อยช่องนี้ไว้ แล้วกรอกบริษัท อีเมล และเบอร์โทร ในบทนี้เลือก มะพร้าวน้อย']},
  {at:()=>field('name'),act:'fill',value:['มะพร้าวน้อย New Year party 50 guests','มะพร้าวน้อย ปาร์ตี้ปีใหม่ 50 ท่าน'],ok:()=>field('name')?.value.trim(),t:['Name the deal','ตั้งชื่อดีล'],s:['Who, what and how many people. You will search for this name later.','ใคร งานอะไร กี่คน ตั้งให้ค้นหาเจอง่าย']},
  {at:()=>row(field('pipeline_id'),field('stage_id')),free:true,t:['Pipeline and stage','Pipeline และขั้นตอน'],s:['Companies: Corporate. Agents: Agent quotation. Schools and hotels have their own. A new deal starts at the first stage.','องค์กรใช้ Corporate เอเจนต์ใช้ Agent quotation โรงเรียนและโรงแรมมีของตัวเอง ดีลใหม่เริ่มที่ขั้นแรก']},
  {at:()=>field('amount'),act:'fill',value:'50000',ok:()=>Number(field('amount')?.value)>0,t:['Value of the deal','มูลค่าดีล'],s:['The amount you expect, numbers only. You can change it later.','ยอดที่คาดว่าจะได้ พิมพ์ตัวเลขอย่างเดียว แก้ทีหลังได้']},
  {at:()=>field('visit_date'),act:'fill',value:()=>soon(30),ok:()=>true,t:['Visit date','วันเข้าชม'],s:['Important: Today uses this date to show who is coming. Leave it empty if you do not know it yet.','สำคัญมาก หน้า "งานวันนี้" ใช้วันนี้บอกว่าใครจะเข้าชม ถ้ายังไม่รู้ให้เว้นว่างไว้ก่อน']},
  {at:save,act:'click',done:()=>!open()&&db().deals.length>5,t:['Save','บันทึก'],s:['The deal goes to the board at once.','ดีลจะขึ้นบนบอร์ดทันที']}]},

 {id:'stage',guide:'deals',t:['Move and close a deal','เลื่อนขั้นและปิดดีล'],d:['Change the stage, and give a reason when the deal is lost.','เปลี่ยนขั้นตอน และบอกเหตุผลเมื่อไม่ได้งาน'],before:()=>fresh('deals'),end:['When you win a deal choose "Closed won". The CRM asks once more before it moves the deal.','ดีลที่ได้งานให้เลือก "Closed won" ระบบจะถามยืนยันอีกครั้งก่อนย้าย'],steps:[
  {at:()=>document.querySelector('#view .v4-board'),t:['The board','บอร์ดดีล'],s:['Every column is one stage of the sale. Deals move from left to right.','แต่ละช่องคือหนึ่งขั้นของงานขาย ดีลเดินจากซ้ายไปขวา']},
  {at:()=>stageBox(COCO),act:'choose',value:'Quotation Sent',done:()=>{const d=db().deals.find(x=>COCO.test(x.name));return d&&d.stage_id!=='practice-0-1';},t:['Choose the new stage','เลือกขั้นใหม่'],s:['It is saved at once. Wrong stage? Press "Undo" in the dark line at the bottom within nine seconds.','เลือกแล้วบันทึกทันที ถ้าเลือกผิด กด "เลิกทำ" ที่แถบสีเข้มด้านล่างภายใน 9 วินาที ในบทนี้เลือก Quotation Sent']},
  {at:()=>stageBox(BLUE),act:'choose',value:'Closed lost',done:()=>field('reason',open()),t:['A lost deal','ดีลที่ไม่ได้งาน'],s:['Choose "Closed lost". The CRM asks for the reason first.','เลือก "Closed lost" ระบบจะถามเหตุผลก่อน']},
  {at:()=>field('reason'),act:'choose',value:'postponed',done:()=>field('reason')?.value,t:['Why did we not get it?','ไม่ได้งานเพราะอะไร'],s:['Choose what fits best. The team sees from this why work is lost.','เลือกข้อที่ตรงที่สุด ทีมใช้ดูว่าเสียงานเพราะอะไรบ่อย']},
  {at:save,act:'click',done:()=>!open()&&db().deals.find(x=>BLUE.test(x.name))?.stage_id==='practice-0-7',t:['Save','บันทึก'],s:['The deal moves to "Closed lost" and stays there to read.','ดีลจะย้ายไปช่อง "Closed lost" และยังเปิดอ่านได้']}]},

 {id:'tasks',guide:'tasks',t:['Finish a follow-up','ปิดงานติดตาม'],d:['Write what happened and set the next step in one go.','จดผลที่คุย และตั้งงานถัดไปในครั้งเดียว'],before:()=>fresh('overview'),end:['The next step comes back to Today when it is due. No customer is forgotten.','งานถัดไปจะกลับมาขึ้นที่ "งานวันนี้" เมื่อถึงกำหนด ลูกค้าจะไม่หลุด'],steps:[
  {at:()=>all('#sd-due .btn.primary',view())[0],act:'click',done:()=>field('next',open()),t:['Press "Done"','กด "ทำแล้ว"'],s:['After the call or the e-mail, press here.','โทรหรือส่งเมลเสร็จแล้ว กดตรงนี้']},
  {at:()=>field('note'),act:'fill',value:['40 guests confirmed, Thai food please','ลูกค้ายืนยัน 40 คน ขออาหารไทย'],ok:()=>true,t:['What did you talk about?','คุยอะไรกันบ้าง'],s:['One line is enough. It stays in the history of the customer.','จดบรรทัดเดียวก็พอ เก็บไว้ในประวัติลูกค้า']},
  {at:()=>field('next'),act:'fill',value:['Send the quotation','ส่งใบเสนอราคา'],ok:()=>field('next')?.value.trim(),t:['What comes next?','จะทำอะไรต่อ'],s:['Write the next step with this customer.','พิมพ์งานถัดไปกับลูกค้ารายนี้']},
  {at:()=>all('.sd-chips',open()).pop(),act:'click',go:async(hand,l)=>{const c=[...l[0].querySelectorAll('button')];await hand.click(c.find(b=>/^3 /.test(words(b)))||c[0]);},done:()=>field('date')?.value||!!all('.sd-chip.active',open()).length,t:['When?','เมื่อไร'],s:['Press a time or choose a date. If really nothing is left to do press "No next step".','กดระยะเวลา หรือเลือกวันเอง ถ้าจบแล้วจริง ๆ ให้กด "ไม่มีงานถัดไป"']},
  {at:save,act:'click',done:()=>!open()&&db().tasks.some(x=>x.status!=='open'),t:['Save','บันทึก'],s:['The old follow-up is closed and the next one is set.','งานเดิมปิด งานใหม่ถูกตั้งให้เลย']}]},

 {id:'quote',guide:'quote',t:['Make a quotation','ทำใบเสนอราคา'],d:['From the deal to a saved draft.','จากดีลไปจนได้ใบเสนอราคาฉบับร่าง'],before:()=>fresh('deals'),end:['The draft is on the page Quotations. A number with INT-Q is a draft; the customer has not received anything.','ฉบับร่างอยู่ในหน้า "ใบเสนอราคา" เลขที่ขึ้นต้นด้วย INT-Q คือฉบับร่าง ยังไม่ถึงลูกค้า'],steps:[
  {at:()=>name(COCO),act:'click',done:dealOpen,t:['Open the deal','เปิดดีล'],s:['Press the name of the deal.','กดที่ชื่อดีล']},
  {at:()=>press(['Quotation','Quotations','ใบเสนอราคา'],dealOpen()),act:'click',done:()=>field('description',open()),t:['Press "Quotation"','กด "ใบเสนอราคา"'],s:['Customer, visit date and number of guests come along from the deal.','ชื่อลูกค้า วันเข้าชม และจำนวนคนมาจากดีลให้เลย']},
  {at:()=>row(field('description'),all('.st-items',open())[0]),act:'choose',go:async(hand,l)=>{await hand.type(l[0],'บัตรผู้ใหญ่');const i=await until(()=>all('.st-item',open())[0]);await hand.click(i);},done:()=>/\|/.test(field('description')?.value||'')&&!all('.st-items .st-item',open()).length,t:['Choose the item','เลือกสินค้า'],s:['Type a part of the name and press the item in the list. In this lesson: บัตรผู้ใหญ่','พิมพ์บางส่วนของชื่อ แล้วกดเลือกจากรายการ ในบทนี้พิมพ์ บัตรผู้ใหญ่']},
  {at:()=>field('qty'),act:'fill',value:'40',ok:()=>Number(field('qty')?.value)>0,t:['Quantity','จำนวน'],s:['How many guests or sets.','กี่คน หรือกี่ชุด']},
  {at:()=>row(field('rate'),all('.st-prices',open())[0]),act:'fill',go:async(hand,l)=>{const b=all('.st-price',open())[0];if(b)await hand.click(b);else await hand.type(l[0],'1000');},ok:()=>Number(field('rate')?.value)>0,t:['Price','ราคา'],s:['Press the list price, or type the agreed price. If this customer has bought it before, the last price is filled in. Always check it.','กดปุ่มราคาตั้ง หรือพิมพ์ราคาที่ตกลงกันไว้ ถ้าลูกค้ารายนี้เคยได้ราคาไหน ระบบเติมให้ ตรวจทุกครั้งก่อนไปต่อ']},
  {at:()=>field('terms'),act:'fill',value:['Example: deposit 50% before the visit','ตัวอย่าง: มัดจำ 50% ก่อนวันเข้าชม'],ok:()=>field('terms')?.value.trim(),t:['Terms of payment','เงื่อนไขชำระเงิน'],s:['Needed before the quotation can be issued.','ต้องมีข้อความในช่องนี้ จึงจะออกใบให้ลูกค้าได้']},
  {at:()=>field('tax_mode'),act:'choose',value:TAX,done:()=>field('tax_mode')?.value===TAX,t:['How tax is shown','วิธีคิดภาษี'],s:['The CRM never chooses for you; follow the rule of the company. In this lesson: the net price as quoted.','ระบบไม่เลือกให้ ใช้ตามที่บริษัทกำหนด ในบทนี้เลือก "ราคาสุทธิตามที่เสนอ"']},
  {at:save,act:'click',done:()=>!open()&&db().quotes.some(q=>q.status==='Draft'),t:['Save','บันทึก'],s:['It is only a draft now. You can change it as often as you like.','ตอนนี้ยังเป็นฉบับร่าง แก้ได้เรื่อย ๆ']}]},

 {id:'issue',guide:'issue',t:['Issue the quotation','ออกใบเสนอราคา'],d:['Check once more, issue, and get the PDF.','ตรวจอีกครั้ง ออกใบจริง แล้วได้ไฟล์ PDF'],before:()=>fresh('quotes',CORPORATE,()=>AQAuth.example()),end:['After issuing the number is final. For a change use "Correct this quotation".','ออกใบแล้วเลขที่จะเป็นเลขจริง ถ้าต้องแก้ ให้กด "แก้ใบนี้" ในหน้าใบเสนอราคา'],steps:[
  {at:()=>all('.activity-item',view()).find(e=>/INT-Q/.test(words(e))),t:['Read the draft once more','อ่านฉบับร่างอีกครั้ง'],s:['Customer, amount and "Ready to review". If something is missing it is named here.','ดูชื่อลูกค้า ยอดเงิน และคำว่า "พร้อมตรวจสอบ" ถ้ายังขาดอะไร ระบบบอกไว้ตรงนี้']},
  {at:()=>press(['Issue quotation','ออกใบเสนอราคา'],view()),act:'click',done:()=>open(),t:['Press "Issue quotation"','กด "ออกใบเสนอราคา"'],s:['Nothing is sent to the customer by this.','กดแล้วยังไม่มีอะไรส่งไปหาลูกค้า']},
  {at:()=>all('.aq-check',open()),act:'click',go:async(hand,l)=>{for(const x of l){const i=x.querySelector('input');if(!i.checked)await hand.click(i);}},done:()=>{const b=all('button.primary',open()).pop();return b&&!b.disabled;},t:['Check and tick each line','ตรวจแล้วติ๊กทีละข้อ'],s:['Prices, tax, and recipient with dates. Only when all are ticked can the button be pressed.','ราคา ภาษี ผู้รับและวันที่ ติ๊กครบทุกข้อแล้วปุ่มจึงจะกดได้']},
  {at:()=>all('button.primary',open()).pop(),act:'click',done:()=>db().quotes.some(q=>q.issued_at&&/Team building/.test(q.details.event_title)),t:['Issue it','กดออกใบ'],s:['Now prices and terms are locked and the final number is given.','ราคาและเงื่อนไขจะถูกล็อก และได้เลขที่จริง']},
  {at:()=>open()?.querySelector('.modal-title,.aq-quote-toolbar,header')||open(),free:true,t:['The finished quotation','ใบเสนอราคาตัวจริง'],s:['At the end of the document are the buttons to download and to print it. Attach the file to your e-mail to the customer.','เลื่อนลงไปท้ายเอกสาร มีปุ่มดาวน์โหลดและปุ่มพิมพ์ จากนั้นแนบไฟล์ไปกับอีเมลหาลูกค้า']}]},

 {id:'quick',guide:'quick',t:['Quick order for agents and hotels','ออกใบด่วน (เอเจนต์และโรงแรม)'],d:['Deal and quotation in one window, with the numbers of last time.','ได้ทั้งดีลและใบเสนอราคาในหน้าต่างเดียว ใช้รายการครั้งก่อนได้'],before:()=>fresh('overview',AGENT),end:['Deal and quotation were made together. Use "Save, then check and issue" when it has to go out at once.','ได้ดีลและใบเสนอราคาพร้อมกัน ถ้าต้องออกใบเลย ให้กด "บันทึก แล้วตรวจเพื่อออกใบ"'],steps:[
  {at:()=>press(['Quick order','ออกใบด่วน'],view()),act:'click',done:()=>field('sd_customer',open()),t:['Press "Quick order"','กด "ออกใบด่วน"'],s:['For orders that come in several times a day.','เหมาะกับออเดอร์ที่เข้ามาวันละหลายใบ']},
  {at:()=>all('.sd-option',open()).find(e=>/ทราเวล/.test(words(e)))||field('sd_customer'),act:'click',done:()=>field('visit',open()),t:['Choose the customer','เลือกลูกค้า'],s:['Your own customers are on top. Others: type the name.','ลูกค้าของคุณอยู่ด้านบน รายอื่นพิมพ์ชื่อค้นหาได้ ในบทนี้เลือก ฟ้าใส ทราเวล']},
  {at:()=>all('.sd-chips',open())[0],act:'click',go:async(hand,l)=>{const c=[...l[0].querySelectorAll('button')];await hand.click(c[1]||c[0]);},done:()=>field('visit')?.value&&all('.sd-chip.active',open()).length,t:['Visit date','วันเข้าชม'],s:['Today, tomorrow or a date.','กดวันนี้ พรุ่งนี้ หรือเลือกวันเอง']},
  {at:()=>press(['Same quantities as last time','จำนวนเท่าครั้งก่อน'],open()),act:'click',done:()=>Number(field('qty')?.value)>0,t:['Same quantities as last time','จำนวนเท่าครั้งก่อน'],s:['Items and prices come from the last quotation. This button brings the quantities too.','รายการและราคามาจากใบล่าสุดของลูกค้ารายนี้ ปุ่มนี้ใส่จำนวนเดิมให้ด้วย']},
  {at:()=>all('.sd-lines',open())[0]||field('qty'),free:true,t:['Check the lines','ตรวจรายการ'],s:['Change quantity or price directly in the line.','แก้จำนวนหรือราคาในบรรทัดได้เลย']},
  {at:()=>press(['Save as draft','บันทึกร่าง'],open()),act:'click',done:()=>!open()&&db().quotes.some(q=>q.status==='Draft'),t:['Save as draft','บันทึกร่าง'],s:['The customer does not get anything yet.','ยังไม่มีอะไรส่งไปหาลูกค้า']}]},

 {id:'mail',guide:'mail',t:['Write an e-mail','เขียนอีเมลหาลูกค้า'],d:['From the deal, with a ready text, sent from your own Gmail.','เขียนจากในดีล ใช้ข้อความสำเร็จ ส่งจาก Gmail ของคุณเอง'],before:()=>fresh('deals'),end:['The e-mail is in the history of the customer. The answer comes to your own mailbox.','อีเมลอยู่ในประวัติลูกค้าแล้ว ลูกค้าตอบกลับมาที่กล่องเมลของคุณ'],steps:[
  {at:()=>name(BLUE),act:'click',done:dealOpen,t:['Open the deal','เปิดดีล'],s:['Always write from the deal, then the e-mail is kept with it.','เขียนจากในดีลเสมอ อีเมลจะเก็บไว้กับดีลให้เอง']},
  {at:()=>press(['Email','E-mail','อีเมล'],dealOpen()),act:'click',done:()=>field('v4_template',open()),t:['Press "Email"','กด "อีเมล"'],s:['The address of the customer is filled in.','ที่อยู่อีเมลของลูกค้าขึ้นให้แล้ว']},
  {at:()=>field('v4_template'),act:'choose',value:'practice_quote_th',done:()=>field('v4_template')?.value,t:['Choose a ready text','เลือกข้อความสำเร็จ'],s:['For example: sending a quotation.','เช่น ข้อความส่งใบเสนอราคา']},
  {at:()=>press(['Use template','ใช้เทมเพลต'],open()),act:'click',done:()=>field('text')?.value.length>20,t:['Press "Use template"','กด "ใช้เทมเพลต"'],s:['Subject and text are filled in.','หัวข้อและข้อความจะขึ้นมาให้']},
  {at:()=>row(field('subject'),field('text')),free:true,t:['Read and change it','อ่านและแก้ให้เข้ากับลูกค้า'],s:['It is your e-mail. Change every word you like.','แก้ได้ทุกคำ เหมือนเขียนเอง']},
  {at:()=>press(['Open in Gmail','เปิดใน Gmail'],open()),act:'click',done:()=>AQPractice.opened.length>0&&press(['Sent. Save to customer history','ส่งแล้ว บันทึก'],open()),t:['Press "Open in Gmail"','กด "เปิดใน Gmail"'],s:['In the real CRM a draft opens in Gmail. You read it and press Send there. Here nothing opens and nothing is sent.','ใน CRM จริงจะเปิดเป็นแบบร่างใน Gmail ให้ตรวจแล้วกดส่งที่นั่น ในสนามซ้อมไม่มีการเปิดหรือส่งจริง']},
  {at:()=>press(['Sent. Save to customer history','ส่งแล้ว บันทึก'],open()),act:'click',done:()=>!open()||db().activities.length>1,t:['Come back and press this','กลับมากดปุ่มนี้'],s:['After sending in Gmail press here once. The e-mail goes into the history of the customer.','ส่งใน Gmail แล้วกลับมากดที่นี่ อีเมลจะเข้าไปอยู่ในประวัติลูกค้า']}]},

 {id:'files',guide:'files',t:['Deposit and files','มัดจำและไฟล์'],d:['Keep the deposit, proforma and payment slips with the deal.','เก็บยอดมัดจำ ใบ Proforma และสลิปไว้กับดีล'],before:()=>fresh('deals'),end:['Everybody who may see the deal finds the file here. No more searching in chats.','ใครที่ดูแลดีลนี้เปิดหาไฟล์ได้จากที่นี่ ไม่ต้องไล่หาในแชท'],steps:[
  {at:()=>name(BLUE),act:'click',done:dealOpen,t:['Open the deal','เปิดดีล'],s:['Press the name of the deal.','กดที่ชื่อดีล']},
  {at:()=>field('deposit'),act:'fill',value:'30000',ok:()=>Number(field('deposit')?.value)>0,t:['Deposit','มัดจำที่ตกลง'],s:['The agreed amount. It does not mean the money has arrived.','ใส่ยอดที่ตกลงกันไว้ ไม่ได้แปลว่าได้รับเงินแล้ว']},
  {at:()=>save(),act:'click',done:()=>!save()&&db().deals.some(d=>BLUE.test(d.name)&&Number(db().facts[d.id]?.deposit)!==20000),t:['Save','บันทึก'],s:['The button appears only after a change.','ปุ่มนี้ขึ้นมาเมื่อมีการแก้ไขเท่านั้น']},
  {at:()=>panel(['Files of this deal','ไฟล์ของดีลนี้'],open()),free:true,t:['Files of this deal','ไฟล์ของดีลนี้'],s:['First choose the kind, then press "+ Add a file". PDF, picture, Word or Excel up to 10 MB. You may try it with any small file.','เลือกประเภทไฟล์ก่อน แล้วกด "+ เพิ่มไฟล์" ใช้ได้ทั้ง PDF รูป Word และ Excel ไม่เกิน 10 MB ลองใส่ไฟล์เล็ก ๆ ดูได้']}]}
 ];
 // ---- "Teach me this page": two to five places of the page that is open. What the page does not show now is left out.
 const v=(sel,n=0)=>()=>all(sel,view())[n],button=(...names)=>()=>press(names,view()),label=(...names)=>()=>all('.field',view()).find(f=>names.includes(words(f.querySelector('label')||f)));
 const headOf=()=>all('.heading',view())[0]||all('.panel,.notice,.error',view())[0]||view(),ADD=['+ Add item','+ เพิ่มรายการ'];
// Part of lessons.js. Only AQTour.run in the practice ground may begin this lesson.
 const bulkAt=selector=>all('.bm '+selector,view())[0];
 const bulkDialog=()=>open()?.matches('.bm-dialog')?open():null;
 list.push({
  id:'bulk-mail',guide:'bulk-mail',t:['Bulk e-mail','ส่งอีเมลหลายรายพร้อมกัน'],
  d:['Use a sample spreadsheet and a template. Check two greetings and safely return from confirmation.','ลองวางรายชื่อจาก Excel ใช้เทมเพลต ตรวจคำขึ้นต้นสองฉบับ แล้วฝึกกลับจากหน้ายืนยัน'],
  before:async()=>{
   if(AQAuth.practice!==true)throw Error('Practice only');
   AQBulkMail.reset();await AQBulkMail.start();await fresh('bulk-mail');
  },
  end:['You reviewed two separate emails. Nothing was sent. During real delivery keep the CRM open and check Sent before retrying an unknown result.',
   'คุณตรวจอีเมลแยกสองฉบับแล้ว ไม่มีการส่งออก ระหว่างส่งจริงให้เปิดแท็บ CRM ค้างไว้ ถ้าไม่ทราบผล ให้ตรวจในกล่องส่งแล้วของ Gmail ก่อน'],
  steps:[
   {at:()=>bulkAt('.bm-start button'),act:'click',done:()=>field('bulk_q'),
    t:['Start a new list','กด “+ เริ่มรายการใหม่”'],s:['This practice uses only two example companies. Each gets its own greeting.','เราจะใช้บริษัทสมมติสองแห่ง แต่ละแห่งจะได้ข้อความที่เปลี่ยนชื่อให้เอง']},
   {at:()=>press(['Paste from Excel','วางจาก Excel'],view()),act:'click',done:()=>field('bulk_paste'),
    t:['Choose Paste from Excel','กด “วางจาก Excel”'],s:['You can also search the CRM or reuse an earlier list. This time try two rows from a sheet.','เลือกจาก CRM หรือรายการเดิมได้ด้วย รอบนี้เราจะลองใช้ข้อมูลสองแถวจากตาราง']},
   {at:()=>field('bulk_paste'),pre:()=>{
     const area=field('bulk_paste');if(!area||area.value)return;
     area.value=AQAuth.bulkSamples().map(x=>x.company+'\t'+x.email).join('\n');
     area.dispatchEvent(new Event('input',{bubbles:true}));
    },t:['One name and one address per row','แถวละหนึ่งชื่อและหนึ่งอีเมล'],
    s:['Two sample rows are already here. Use two adjacent columns. Leave out backup addresses and extra columns.','วางสองแถวสมมติให้แล้ว เวลาใช้จริงให้คัดลอกสองคอลัมน์ที่อยู่ติดกัน ตัดอีเมลสำรองและคอลัมน์อื่นออก']},
   {at:()=>press(['Look them up','ตรวจและเพิ่ม'],view()),act:'click',done:()=>all('.bm-chosen input',view()).length===2,
    t:['Look up both addresses','กด “ตรวจและเพิ่ม”'],s:['The CRM checks for existing contacts. Pasting does not create new customers.','ระบบตรวจว่าอีเมลมีใน CRM แล้วหรือยัง การวางไม่ได้สร้างลูกค้าใหม่']},
   {at:()=>bulkAt('.bm-chosen'),t:['Check the two names','ตรวจชื่อทั้งสองบริษัท'],
    s:['These names go in the greeting. In a real list, review the address under each name before editing.','ชื่อในช่องจะใช้เป็นคำขึ้นต้น ตรวจอีเมลด้านล่างให้ตรงกับชื่อแต่ละแห่ง']},
   {at:()=>field('bulk_template'),act:'choose',value:'practice_bulk',done:()=>field('bulk_template')?.value==='practice_bulk',
    t:['Choose “Event invitation”','เลือก “เชิญร่วมงาน (ตัวอย่าง)”'],s:['Select the event invitation at the bottom of the list.','เลือกเทมเพลตเชิญร่วมงานที่อยู่ท้ายรายการ']},
   {at:()=>press(['Use template','ใช้เทมเพลต'],view()),act:'click',done:()=>field('bulk_body')?.value.includes('{{company_name}}'),
    t:['Press Use template','กด “ใช้เทมเพลต”'],s:['The subject and message will be filled in.','ระบบจะเติมหัวข้อและข้อความให้ทั้งสองฉบับ']},
   {at:()=>field('bulk_body'),t:['Keep {{company_name}}','เก็บ {{company_name}} ไว้'],
    s:['This field becomes a different company name in each email.','ช่องนี้จะเปลี่ยนเป็นชื่อบริษัทของผู้รับแต่ละรายโดยอัตโนมัติ']},
   {at:()=>field('bulk_cc'),t:['Leave CC empty','เว้นช่อง CC ว่าง'],
    s:['One CC address would receive both emails. Only attach files intended for every recipient.','ถ้าใส่ CC หนึ่งคน คนนั้นจะได้สำเนาทั้งสองฉบับ ไฟล์แนบก็จะเหมือนกันทุกราย']},
   {at:()=>bulkAt('.own-mail-view'),t:['Read the first greeting','ดูคำขึ้นต้นฉบับแรก'],s:['Check that the first company name appears. In a real list you can stop here without saving.','ตรวจว่าชื่อบริษัทแรกตรงกับผู้รับ ถ้าฝึกบนเว็บจริง ให้หยุดที่ตัวอย่างนี้เพื่อไม่บันทึกรายการ']},
   {at:()=>bulkAt('.bm-step button:last-child'),act:'click',done:()=>bulkAt('.bm-step span')?.textContent==='2 / 2',
    t:['Press the right arrow','กดลูกศรขวา ›'],s:['Move to the second email.','สลับไปดูฉบับที่สอง']},
   {at:()=>bulkAt('.own-mail-view'),t:['Compare the second greeting','ตรวจชื่อบริษัทที่สอง'],
    s:['The greeting has changed. You only wrote the message once.','ชื่อในคำขึ้นต้นเปลี่ยนแล้ว แม้เขียนข้อความเพียงครั้งเดียว']},
   {at:()=>bulkAt('.bm-next'),act:'click',done:()=>bulkAt('.bm-top'),
    t:['Press Check the list','กด “ตรวจรายการก่อนส่ง”'],s:['In the real CRM this saves a list. Here it stays only in the practice tab. No email goes out.','เว็บจริงจะบันทึกรายการเมื่อกดปุ่มนี้ ส่วนในสนามซ้อมเก็บไว้แค่ในแท็บนี้ ยังไม่มีการส่งอีเมล']},
   {at:()=>bulkAt('.bm-send'),act:'click',done:bulkDialog,
    t:['Open the confirmation','กด “ส่ง 2 ฉบับ” เพื่อดูหน้ายืนยัน'],s:['You can still go back. This button only shows the summary.','ปุ่มนี้แค่เปิดหน้าต่างให้ตรวจสอบ คุณยังย้อนกลับได้']},
   {at:()=>bulkDialog()?.querySelector('.own-mail-sum'),t:['Review before sending','ตรวจรายละเอียดก่อนส่ง'],
    s:['Check the sender and count. Send now would start delivery in the real CRM. It is disabled here.','ตรวจผู้ส่ง จำนวนผู้รับ หัวข้อ และไฟล์ ปุ่ม “ยืนยันส่ง” บนเว็บจริงจะเริ่มส่งทันที ในสนามซ้อมปุ่มนี้ถูกปิดไว้']},
   {at:()=>bulkDialog()?.querySelector('.modal-actions button:first-child'),act:'click',done:()=>!bulkDialog(),
    t:['Choose Back','กด “กลับ”'],s:['Leave confirmation without sending. You can edit the list again.','ออกจากหน้ายืนยันโดยไม่ส่ง คุณยังกลับไปแก้รายการได้']}
  ]
 });

 const pages={
 overview:{t:['Today','งานวันนี้'],lesson:'tasks',guide:'today',steps:[
  {at:()=>document.querySelector('#aq-boss'),t:['Sales summary','สรุปยอดขาย'],s:['Open deals, sold deals that still visit, new leads and the pipeline. Only managers see this. "No price yet" lists the deals without an amount.','ดีลที่เปิดอยู่ ดีลที่ขายแล้วรอเข้าชม Lead ใหม่ และ Pipeline เห็นเฉพาะหัวหน้าทีม กด "ยังไม่ใส่ราคา" เพื่อดูรายชื่อดีล']},
  {at:()=>all('.sd-tile',view()),t:['The day in numbers','ตัวเลขของวันนี้'],s:['Press a number to jump to its list.','กดช่องไหนก็ไปที่รายการนั้น']},
  {at:()=>document.querySelector('#sd-visits'),t:['Who is coming','ใครจะเข้าชม'],s:['Visits of today and the next days, taken from the visit date of the deals. "Copy the list" is for the team at the park.','ดูจากวันเข้าชมในดีล กด "คัดลอกรายการ" แล้วส่งต่อให้ทีมหน้างานได้เลย']},
  {at:()=>document.querySelector('#sd-due'),t:['What to do today','ต้องติดตามวันนี้'],s:['Finished? Press "Done"; the CRM asks for the next step.','ทำเสร็จกด "ทำแล้ว" ระบบจะถามงานถัดไปต่อเลย']},
  {at:()=>document.querySelector('#sd-waiting'),t:['Quotations without an answer','ใบเสนอราคารอคำตอบ'],s:['Call the customer, then press "Response" or "Log call".','โทรถามลูกค้า แล้วกด "ผลตอบรับ" หรือ "บันทึกโทร"']},
  {at:()=>all('.sd-heading button',view()),t:['Short ways','ปุ่มลัด'],s:['Quick order for agents and hotels, record a call, add a follow-up, find a customer.','ออกใบด่วนสำหรับเอเจนต์และโรงแรม บันทึกการโทร เพิ่มงานติดตาม และค้นหาลูกค้า']}]},
 leads:{t:['Leads','Leads'],guide:'find',steps:[
  {at:v('.ld-pins'),when:()=>!!all('.ld-pins',view())[0],t:['The groups you know','กลุ่มรายชื่อที่คุ้นเคย'],s:['The same groups as in HubSpot, the daily ones first. Press one to see its people.','กลุ่มเดียวกับใน HubSpot กลุ่มที่ใช้ทุกวันอยู่บนสุด กดกลุ่มเพื่อดูรายชื่อ']},
  {at:label('Show','แสดง'),when:()=>!!all('.ld-pins',view())[0],t:['Who is left to contact','เหลือใครที่ยังไม่ได้ติดต่อ'],s:['Choose "Never contacted" to see the people nobody has called or written to yet.','เลือก "ยังไม่เคยติดต่อ" เพื่อดูคนที่ยังไม่มีใครโทรหรือส่งอีเมลถึง']},
  {at:v('.ld-table tbody tr'),when:()=>!!all('.ld-pins',view())[0],t:['One person','คนหนึ่งคน'],s:['Press the name: phone number, everything that happened before, and the button to log a call.','กดที่ชื่อ จะเห็นเบอร์โทร ประวัติที่ผ่านมา และปุ่มบันทึกการโทร']},
  {at:()=>all('.crm-form-grid',view())[0],when:()=>!all('.ld-pins',view())[0],t:['Choose what you see','เลือกดูตามสถานะ'],s:['New, suspected spam, assigned or closed; also by source.','ใหม่ สงสัยว่าเป็นสแปม มอบหมายแล้ว หรือปิดแล้ว เลือกตามช่องทางก็ได้']},
  {at:v('.activity-item'),when:()=>!all('.ld-pins',view())[0],t:['One person who asked','คนที่ติดต่อเข้ามา'],s:['Press "Open lead" to read the message and see whether it is a known customer.','กด "เปิดดู lead" เพื่ออ่านข้อความ และดูว่าเป็นลูกค้าเดิมหรือไม่']},
  {at:()=>panel(['Assign','มอบหมาย'],view()),when:()=>!all('.ld-pins',view())[0],t:['Who takes care of it','ใครจะดูแล'],s:['Choose the salesperson here once assigning is open.','เลือกเซลล์ผู้ดูแลตรงนี้ เมื่อเปิดให้มอบหมายแล้ว']},
  {at:()=>panel(['Channels','ช่องทางที่รับ lead'],view()),when:()=>!all('.ld-pins',view())[0],t:['Where leads come from','ช่องทางที่รับ lead'],s:['For the Lead Coordinator only. Do not switch channels without an agreement.','ใช้โดย Lead Coordinator เท่านั้น ห้ามเปิดหรือปิดช่องทางโดยไม่ได้ตกลงกันก่อน']}]},
 directory:{t:['Contacts & companies','บริษัทและผู้ติดต่อ'],lesson:'find',guide:'find',steps:[
  {at:v('.field.search'),t:['Search here first','ค้นหาตรงนี้ก่อน'],s:['A part of the name, the e-mail or the phone number is enough. Wait a moment, the list changes by itself.','พิมพ์บางส่วนของชื่อ อีเมล หรือเบอร์โทร แล้วรอสักครู่ รายชื่อจะเปลี่ยนเอง']},
  {at:button('Company details','รายละเอียดบริษัท'),t:['Open the company','เปิดข้อมูลบริษัท'],s:['Contacts, phone, e-mail and the button "Customer 360" with the whole history.','ผู้ติดต่อ เบอร์ อีเมล และปุ่ม "ภาพรวมลูกค้า 360" ที่รวมประวัติทั้งหมด']},
  {at:button('+ New lead','+ เพิ่มลูกค้า'),t:['Not in the list?','ไม่พบในรายชื่อ'],s:['Only when the search finds nothing, add the customer here.','ค้นหาแล้วไม่เจอจริง ๆ จึงเพิ่มลูกค้าใหม่ตรงนี้']}]},
 deals:{t:['Deals','ดีล'],lesson:'deal',guide:'deals',steps:[
  {at:label('Pipeline'),t:['Choose the pipeline','เลือก Pipeline'],s:['Corporate, agents, schools or hotels. The board with the stages appears after choosing one.','องค์กร เอเจนต์ โรงเรียน หรือโรงแรม เลือกแล้วจะเห็นบอร์ดแยกตามขั้นตอน']},
  {at:v('.v4-deal-card'),when:()=>all('.v4-deal-card',view()).length>0,t:['One deal','ดีลหนึ่งใบ'],s:['Press the name to open it. Choose a new stage in the field below; it is saved at once.','กดที่ชื่อเพื่อเปิดดู เลือกขั้นใหม่จากช่องด้านล่าง ระบบบันทึกให้ทันที']},
  {at:()=>all('table tbody tr',view())[0],when:()=>!all('.v4-deal-card',view()).length,t:['One deal','ดีลหนึ่งใบ'],s:['Press the name to open it. To change stages, choose a pipeline first: then the board appears.','กดที่ชื่อเพื่อเปิดดู ถ้าจะเลื่อนขั้น ให้เลือก Pipeline ก่อน แล้วบอร์ดจะขึ้นมา']},
  {at:button('+ New deal','+ สร้างดีล'),t:['A new request','ลูกค้าขอราคามาใหม่'],s:['Write it down as a deal, then nobody forgets it.','สร้างดีลไว้ก่อน งานจะได้ไม่หลุด']},
  {at:label('View','มุมมอง'),t:['Board or list','บอร์ดหรือรายการ'],s:['The list is better on a small screen.','จอเล็กให้เลือกแบบ "รายการ" จะอ่านง่ายกว่า']}]},
 conversations:{t:['Conversations','การสนทนา'],lesson:'mail',guide:'mail',steps:[
  {at:()=>{const l=all('button',view()).filter(b=>/^(Email|LINE|Unified inbox|Calls|กล่องข้อความรวม|โทรศัพท์|Conversation logs|บันทึกการสนทนา)/.test(words(b)));return l.length>1?l:null;},t:['Every way to the customer','ทุกช่องทางของลูกค้า'],s:['E-mail, LINE and calls. Press the name to change.','อีเมล LINE และการโทร กดชื่อช่องทางเพื่อสลับ']},
  {at:button('+ Compose email','+ เขียนอีเมล'),t:['Write an e-mail','เขียนอีเมล'],s:['Better still: open the deal and press "Email" there, then customer and deal are filled in.','ถ้าเขียนถึงลูกค้าที่มีดีลอยู่ เปิดดีลแล้วกด "อีเมล" จะเร็วกว่า ชื่อลูกค้าขึ้นให้เอง']}]},
 quotes:{t:['Quotations','ใบเสนอราคา'],lesson:'quote',guide:'quote',steps:[
  {at:v('.activity-item'),t:['One quotation','ใบเสนอราคาหนึ่งใบ'],s:['Number, amount and state. INT-Q is a draft, AQ-Q has been issued.','มีเลขที่ ยอดเงิน และสถานะ ขึ้นต้น INT-Q คือฉบับร่าง AQ-Q คือออกใบแล้ว']},
  {at:button('Update response','บันทึกผลตอบรับ'),t:['The customer has answered','ลูกค้าตอบแล้ว'],s:['Record here whether the customer accepted or declined.','บันทึกตรงนี้ว่าลูกค้าตอบรับหรือปฏิเสธ']},
  {at:button('Repeat for a new visit','ทำใบใหม่จากใบนี้'),t:['The same again','ขอราคาแบบเดิมอีก'],s:['Copies items and prices into a new draft.','คัดลอกรายการและราคาไปเป็นฉบับร่างใบใหม่']},
  {at:button('Correct this quotation','แก้ใบนี้'),t:['A mistake in an issued quotation','ออกใบแล้วแต่ข้อมูลผิด'],s:['Makes a corrected quotation; the old one is marked as replaced.','ระบบทำใบแก้ให้ และทำเครื่องหมายใบเดิมว่าถูกแทนที่']},
  {at:button(...ADD),t:['Without a deal','ทำใบโดยไม่เริ่มจากดีล'],s:['Better start from the deal: customer, date and guests are filled in.','เริ่มจากในดีลดีกว่า ชื่อลูกค้า วันเข้าชม และจำนวนคนจะขึ้นให้เอง']}]},
 bookings:{t:['Booking calendar','ปฏิทินการจอง'],guide:'more',steps:[
  {at:()=>all('.crm-calendar,.calendar,[class*=calendar]',view())[0]||headOf(),t:['Bookings of the month','การจองของเดือน'],s:['Every confirmed visit stands on its day.','การจองที่ยืนยันแล้วจะขึ้นตามวันเข้าชม']},
  {at:button(...ADD),t:['A new booking','เพิ่มการจอง'],s:['Possible as soon as the customer has accepted a quotation. One booking for each quotation.','ทำได้เมื่อลูกค้าตอบรับใบเสนอราคาแล้ว หนึ่งใบต่อหนึ่งการจอง']}]},
 tasks:{t:['Tasks','งานติดตาม'],lesson:'tasks',guide:'tasks',steps:[
  {at:()=>all('.toolbar',view())[0]||label('Status','สถานะ')(),t:['Choose what you see','เลือกดูงาน'],s:['Open, finished, late or only today.','ยังไม่เสร็จ เสร็จแล้ว เกินกำหนด หรือเฉพาะวันนี้']},
  {at:v('.v4-task-row'),t:['One follow-up','งานหนึ่งรายการ'],s:['"Done" closes it and asks for the next step. "Edit" changes title or date.','"ทำแล้ว" คือปิดงานและตั้งงานถัดไป "แก้ไข" คือเปลี่ยนชื่องานหรือวันที่']},
  {at:button('+ Add task','+ New task','+ เพิ่มงาน'),t:['A new follow-up','เพิ่มงานใหม่'],s:['Choose the customer, write what to do and when.','เลือกลูกค้า พิมพ์ว่าจะทำอะไร และเมื่อไร']}]},
 products:{t:['Products','สินค้า'],lesson:'quote',guide:'price',steps:[{at:headOf,t:['You hardly need this page','หน้านี้แทบไม่ต้องเปิด'],s:['When you make a quotation, items and prices appear in the quotation itself: type a part of the name in the line.','ตอนทำใบเสนอราคา พิมพ์ชื่อสินค้าในใบได้เลย รายการและราคาจะขึ้นมาให้เลือก']}]},
 templates:{t:['Templates and drafts','เทมเพลตและร่าง'],lesson:'mail',guide:'mail',steps:[
  {at:()=>panel(['Template library','คลังเทมเพลต'],view()),t:['Ready texts','ข้อความสำเร็จ'],s:['"Use template" opens an e-mail with this text. In a deal you find the same texts under "Email".','"ใช้เทมเพลต" จะเปิดหน้าเขียนอีเมลพร้อมข้อความนี้ ในดีลก็เลือกได้จากปุ่ม "อีเมล"']},
  {at:()=>panel(['Saved drafts','Drafts','ร่างที่บันทึก'],view()),t:['Your drafts','ร่างที่คุณบันทึกไว้'],s:['E-mails you started and did not send yet.','อีเมลที่เขียนค้างไว้และยังไม่ได้ส่ง']}]},
 'data-management':{t:['Data management','จัดการข้อมูล'],guide:'find',steps:[{at:headOf,t:['Not needed for daily sales work','งานขายประจำวันไม่ต้องใช้'],s:['Here the completeness of the customer data is checked. To find a customer use "Contacts & companies".','หน้านี้ใช้ตรวจความครบของข้อมูลลูกค้า ถ้าจะหาลูกค้าให้ไปที่ "บริษัทและผู้ติดต่อ"']}]},
 review:{t:['Review queue','คิวตรวจสอบ'],steps:[{at:headOf,t:['Not needed for daily sales work','งานขายประจำวันไม่ต้องใช้'],s:['Here company channels found by research are checked before anybody uses them.','หน้านี้ใช้ตรวจช่องทางติดต่อของบริษัทที่ค้นมา ก่อนนำไปใช้จริง']}]},
 profile:{t:['My profile','โปรไฟล์ของฉัน'],guide:'profile',steps:[
  {at:()=>row(field('display_name',view()),field('phone',view())),t:['Your name and phone','ชื่อและเบอร์ของคุณ'],s:['They appear on your quotations. Please check them before the first one.','จะไปขึ้นในใบเสนอราคา ตรวจให้ถูกก่อนออกใบแรก']},
  {at:()=>field('signature',view()),t:['Your signature','ลายเซ็นอีเมล'],s:['It is added at the end of every new e-mail.','ระบบใส่ท้ายอีเมลใหม่ให้ทุกฉบับ']},
  {at:button('Save profile','บันทึกโปรไฟล์'),t:['Save','บันทึก'],s:['Press here after a change.','แก้แล้วกดตรงนี้']},
  {at:()=>panel(['My Gmail','Gmail ของฉัน'],view()),t:['Connect Gmail once','เชื่อม Gmail ครั้งเดียว'],s:['Then e-mails open as a draft in your own Gmail and answers show up in the CRM. Choose your company account.','เชื่อมแล้วอีเมลจะเปิดเป็นแบบร่างใน Gmail ของคุณ และเห็นคำตอบลูกค้าใน CRM ให้เลือกบัญชีอีเมลบริษัท']}]},
 team:{t:['Manage team','จัดการทีม'],guide:'manager',steps:[
  {at:button('+ Invite teammate','+ เชิญสมาชิก'),t:['A new colleague','เพิ่มคนในทีม'],s:['Enter the company e-mail and the role. The CRM sends no message.','ใส่อีเมลบริษัทและบทบาท ระบบไม่ส่งข้อความให้เอง']},
  {at:button('Copy sign-in link','Copy login link','คัดลอกลิงก์เข้าสู่ระบบ'),t:['Send the link yourself','ส่งลิงก์ให้เอง'],s:['Copy it and send it to the colleague.','คัดลอกแล้วส่งให้เพื่อนร่วมทีมทางแชทหรืออีเมล']},
  {at:v('.aq-team-card'),t:['Role and access','บทบาทและสิทธิ์'],s:['"Suspend" stops access at once and deletes nothing.','"ระงับสิทธิ์" จะเข้าใช้ไม่ได้ทันที แต่ข้อมูลไม่ถูกลบ']}]},
 'email-settings':{t:['Email settings','ตั้งค่าอีเมล'],steps:[{at:headOf,t:['Only for the person who looks after the CRM','เฉพาะผู้ดูแลระบบ'],s:['Sales work does not need this page. Please change nothing here without asking.','งานขายไม่ต้องใช้หน้านี้ ถ้าไม่แน่ใจอย่าเพิ่งแก้']}]},
 about:{t:['Data & safeguards','ข้อมูลและความปลอดภัย'],steps:[{at:headOf,t:['Where the data comes from','ข้อมูลมาจากไหน'],s:['A page to read: the sources of the data and who may see what.','หน้าสำหรับอ่าน บอกที่มาของข้อมูลและใครเห็นอะไรได้บ้าง']}]}
 };

 // ---- "Teach me" inside an open window
 const inside=(sel,n=0)=>()=>all(sel,open())[n],f=(...names)=>()=>row(...names.map(x=>field(x,open()))),b=(...names)=>()=>press(names,open());
 const windows=[
 {is:d=>d.classList.contains('sd-order')&&!!d.querySelector('[name=sd_customer],[name=visit]'),t:['Quick order','ออกใบด่วน'],lesson:'quick',guide:'quick',steps:()=>[
  {at:()=>field('sd_customer')||press(['Change','เปลี่ยน'],open()),t:['The customer','ลูกค้า'],s:['Your own customers are on top; type the name for others.','ลูกค้าของคุณอยู่ด้านบน รายอื่นพิมพ์ชื่อค้นหา']},
  {at:inside('.sd-chips'),t:['Visit date','วันเข้าชม'],s:['Today, tomorrow or a date.','กดวันนี้ พรุ่งนี้ หรือเลือกวันเอง']},
  {at:inside('.sd-lines'),t:['Items, quantity, price','รายการ จำนวน ราคา'],s:['They come from the last quotation of this customer. Check the price every time.','มาจากใบล่าสุดของลูกค้ารายนี้ ตรวจราคาทุกครั้ง']},
  {at:b('Same quantities as last time','จำนวนเท่าครั้งก่อน'),t:['The same as last time','เหมือนครั้งก่อน'],s:['Fills in the quantities of the last quotation.','ใส่จำนวนจากใบล่าสุดให้เลย']},
  {at:()=>row(press(['Save as draft','บันทึกร่าง'],open()),press(['Save, then check','บันทึก แล้วตรวจ'],open())),t:['Two ways to finish','จบได้สองแบบ'],s:['Keep it as a draft, or save and go straight on to issuing.','เก็บเป็นฉบับร่างไว้ก่อน หรือบันทึกแล้วไปออกใบต่อทันที']}]},
 {is:d=>d.querySelector('.aq-check'),t:['Check before issuing','ตรวจก่อนออกใบ'],lesson:'issue',guide:'issue',steps:()=>[
  {at:inside('.detail-grid'),t:['Customer and amount','ลูกค้าและยอดเงิน'],s:['Look once more: right customer, right amount, right date.','ดูอีกครั้งว่าถูกลูกค้า ถูกยอด และถูกวัน']},
  {at:()=>all('.aq-check',open()),t:['Tick each line','ติ๊กทีละข้อ'],s:['Only tick what you have really checked. Then the button can be pressed.','ติ๊กเฉพาะข้อที่ตรวจแล้วจริง ครบทุกข้อแล้วปุ่มจึงจะกดได้']},
  {at:()=>all('button.primary',open()).pop(),t:['Issue','ออกใบ'],s:['The number becomes final. Nothing is sent to the customer by this.','ได้เลขที่จริง แต่ยังไม่มีอะไรส่งไปหาลูกค้า']}]},
 {is:d=>d.querySelector('[name=description]')&&d.querySelector('[name=tax_mode]'),t:['The quotation','ใบเสนอราคา'],lesson:'quote',guide:'quote',steps:()=>[
  {at:inside('.aq-qf-summary'),t:['What is still missing','ยังขาดอะไร'],s:['Press a name in this list and you are taken to the field.','กดชื่อข้อที่ขาด ระบบพาไปที่ช่องนั้นให้']},
  {at:f('description','qty','rate'),t:['Item, quantity, price','สินค้า จำนวน ราคา'],s:['Type a part of the name and choose from the list. The last price of this customer is filled in when there is one.','พิมพ์บางส่วนของชื่อแล้วเลือกจากรายการ ถ้าลูกค้าเคยได้ราคาไหน ระบบเติมให้']},
  {at:b('+ Add item','+ Add line','+ เพิ่มรายการ'),t:['More items','เพิ่มรายการ'],s:['One line for each item.','หนึ่งบรรทัดต่อหนึ่งสินค้า']},
  {at:f('tax_mode'),t:['How tax is shown','วิธีคิดภาษี'],s:['The CRM never chooses for you. Follow the rule of the company.','ระบบไม่เลือกให้ ใช้ตามที่บริษัทกำหนด']},
  {at:save,t:['Save','บันทึก'],s:['It stays a draft until you issue it on the page Quotations.','ยังเป็นฉบับร่าง จนกว่าจะกดออกใบในหน้า "ใบเสนอราคา"']}]},
 {is:d=>d.classList.contains('email-composer'),t:['Write an e-mail','เขียนอีเมล'],lesson:'mail',guide:'mail',steps:()=>[
  {at:f('to'),t:['To whom','ถึงใคร'],s:['The address comes from the customer. Check it before you go on.','ที่อยู่มาจากข้อมูลลูกค้า ตรวจอีกครั้งก่อนไปต่อ']},
  {at:()=>row(field('v4_template'),press(['Use template','ใช้เทมเพลต'],open())),t:['Ready texts','ข้อความสำเร็จ'],s:['Choose one, press "Use template", then change what you like.','เลือกข้อความ กด "ใช้เทมเพลต" แล้วแก้ได้ตามต้องการ']},
  {at:b('Attach files','แนบไฟล์'),t:['Attach files','แนบไฟล์'],s:['Up to 10 MB together.','รวมกันไม่เกิน 10 MB']},
  {at:()=>row(press(['Open in Gmail','เปิดใน Gmail'],open()),press(['Send','ส่ง'],open())),t:['Send it','ส่งอีเมล'],s:['"Open in Gmail" makes a draft in your own Gmail; you read it and send it there.','"เปิดใน Gmail" จะทำแบบร่างใน Gmail ของคุณ ตรวจแล้วกดส่งที่นั่น']},
  {at:b('Sent. Save to customer history','ส่งแล้ว บันทึก'),t:['After sending','หลังส่งแล้ว'],s:['Come back and press here, then the e-mail is in the history of the customer.','กลับมากดตรงนี้ อีเมลจะเข้าไปอยู่ในประวัติลูกค้า']}]},
 {is:d=>d.querySelector('.v4-detail'),t:['The deal','ดีล'],lesson:'files',guide:'deal',steps:()=>[
  {at:()=>all('.v4-detail .chips,.v4-detail',open()).filter(e=>press(['Edit deal','แก้ไขดีล'],e))[0],t:['Everything starts here','ทุกอย่างเริ่มจากตรงนี้'],s:['Change the deal, make a quotation, write an e-mail, add a follow-up.','แก้ไขดีล ทำใบเสนอราคา เขียนอีเมล และเพิ่มงานติดตาม']},
  {at:()=>panel(['Deposit and event','มัดจำและประเภทงาน'],open()),t:['Deposit and kind of event','มัดจำและประเภทงาน'],s:['The save button appears after a change.','แก้แล้วปุ่ม "บันทึก" จึงจะขึ้นมา']},
  {at:()=>panel(['Files of this deal','ไฟล์ของดีลนี้'],open()),t:['Files','ไฟล์ของดีลนี้'],s:['Proforma, payment slip, voucher. Choose the kind first, then "+ Add a file".','Proforma สลิป และ Voucher เลือกประเภทก่อน แล้วกด "+ เพิ่มไฟล์"']},
  {at:b('Open the full HubSpot history','ดูประวัติเดิมจาก HubSpot'),t:['Old history','ประวัติเดิม'],s:['What was written in HubSpot about this customer.','ทุกอย่างที่เคยบันทึกไว้ใน HubSpot ของลูกค้ารายนี้']}]},
 {is:d=>d.querySelector('[name=case_id]')||d.querySelector('[name=pipeline_id][required]'),t:['The deal form','แบบฟอร์มดีล'],lesson:'deal',guide:'newdeal',steps:()=>[
  {at:f('case_id'),t:['Known or new customer','ลูกค้าเดิมหรือใหม่'],s:['Choose the name if the customer is in the list, otherwise fill in the fields below.','ถ้ามีชื่อในรายการให้เลือก ถ้าไม่มีให้กรอกช่องด้านล่าง']},
  {at:f('name'),t:['Name of the deal','ชื่อดีล'],s:['Who, what and how many people.','ใคร งานอะไร กี่คน']},
  {at:f('pipeline_id','stage_id'),t:['Pipeline and stage','Pipeline และขั้นตอน'],s:['Corporate for companies, Agent quotation for agents.','องค์กรใช้ Corporate เอเจนต์ใช้ Agent quotation']},
  {at:f('visit_date'),t:['Visit date','วันเข้าชม'],s:['Today uses it to show who is coming.','หน้า "งานวันนี้" ใช้วันนี้บอกว่าใครจะเข้าชม']}]},
 {is:d=>d.querySelector('[name=next]')&&d.querySelector('[name=note]'),t:['Finish the follow-up','ปิดงานติดตาม'],lesson:'tasks',guide:'tasks',steps:()=>[
  {at:f('note'),t:['What did you talk about?','คุยอะไรกันบ้าง'],s:['One line is enough; you may leave it empty.','จดบรรทัดเดียวก็พอ เว้นว่างได้']},
  {at:f('next'),t:['The next step','งานถัดไป'],s:['Write what comes next. Text and date are both needed.','พิมพ์ว่าจะทำอะไรต่อ ต้องมีทั้งข้อความและวันที่']},
  {at:()=>all('.sd-chips',open()).pop(),t:['When','เมื่อไร'],s:['Press a time. Nothing left to do? "No next step".','กดระยะเวลา ถ้าจบแล้วกด "ไม่มีงานถัดไป"']}]},
 {is:d=>d.querySelector('[name=reason]')&&d.querySelector('[name=again]'),t:['A lost deal','ดีลที่ไม่ได้งาน'],lesson:'stage',guide:'deals',steps:()=>[
  {at:f('reason'),t:['The reason','เหตุผล'],s:['Choose what fits best.','เลือกข้อที่ตรงที่สุด']},
  {at:f('again'),t:['Ask again later','ถามอีกครั้งวันหลัง'],s:['With a date the CRM reminds you.','ใส่วันที่ไว้ ระบบจะเตือนให้กลับไปถาม']}]},
 {is:d=>d.querySelector('[name=title]')&&d.querySelector('[name=due_at]'),t:['A follow-up','งานติดตาม'],lesson:'tasks',guide:'tasks',steps:()=>[
  {at:f('lead'),t:['For which customer','ของลูกค้ารายไหน'],s:['Choose the customer from the list.','เลือกลูกค้าจากรายการ']},
  {at:f('title','due_at'),t:['What and when','ทำอะไร เมื่อไร'],s:['It appears on Today when it is due.','ถึงกำหนดเมื่อไรจะขึ้นที่ "งานวันนี้"']}]},
 {is:d=>d.querySelector('[name=outcome]')&&d.querySelector('[name=happened_at]'),t:['Log a call','บันทึกการโทร'],lesson:'tasks',guide:'tasks',steps:()=>[
  {at:f('lead'),t:['With whom','คุยกับใคร'],s:['Choose the customer.','เลือกลูกค้า']},
  {at:f('text'),t:['What was said','คุยเรื่องอะไร'],s:['A short note, it stays in the history.','จดสั้น ๆ เก็บไว้ในประวัติ']},
  {at:f('followup','next'),t:['The next step','งานถัดไป'],s:['Fill in both to be reminded.','กรอกทั้งสองช่อง ระบบจะเตือนให้']}]},
 {is:d=>/^(Customer 360|ภาพรวมลูกค้า 360)/.test(words(d.querySelector('h2')||d)),t:['Customer 360','ภาพรวมลูกค้า 360'],lesson:'find',guide:'history',steps:()=>[
  {at:()=>panel(['Contacts','ผู้ติดต่อ'],open()),t:['The people','ผู้ติดต่อ'],s:['Name, position, e-mail and phone.','ชื่อ ตำแหน่ง อีเมล และเบอร์โทร']},
  {at:()=>panel(['Deals','ดีล'],open()),t:['Deals','ดีล'],s:['What is running now with this customer.','งานขายที่กำลังทำกับลูกค้ารายนี้']},
  {at:()=>panel(['Preserved customer history','Customer history','Archived customer history','ประวัติลูกค้าที่เก็บไว้'],open()),t:['Old history','ประวัติเดิม'],s:['Records from HubSpot. Press "Read history" to open one.','รายการจาก HubSpot กด "อ่านประวัติ" เพื่อเปิดอ่าน']}]}
 ];
 global.AQLessons={list,groups:[[['Start here','เริ่มที่นี่'],['screen','find']],[['Every day','งานขายประจำวัน'],['deal','stage','tasks']],[['Quotations','ใบเสนอราคา'],['quote','issue','quick']],[['With the customer','คุยกับลูกค้า'],['mail','files','bulk-mail']]],pages,windows,guide:'guide/guide_data.js?v=4.4.1',use:{open,drawer,view,here,all,press,field,menu,panel,row,save,words,until}};
})(window);
