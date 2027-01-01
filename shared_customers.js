'use strict';
/* Shared customers, repeat orders from HubSpot quotations, and the price check before a quotation is issued.
   Rights are enforced by the database; this file only shows them. Without the database change (state.sharing) the sharing and HubSpot parts stay hidden. */
(function(global){
 let sharing=null;
 const by=id=>(sharing?.customers||[]).find(x=>x.case_id===id)||null,manager=()=>session?.role==='manager',me=()=>session?.username;
 function apply(state){sharing=state?.sharing||null;}
 const isMember=(id,user)=>!!by(id)?.members.some(m=>m.id===user);
 // A co-caretaker works on own deals; only the primary salesperson or a manager edits the customer page.
 const viewer=id=>AQTeam.locked(id)||!manager()&&isMember(id,me());
 const quoteLocked=q=>AQTeam.lockedQuote(q)||(sharing?.read_only_quotes||[]).includes(q.id);
 const quoteOwner=q=>AQTeam.quoteOwner(q)||sharing?.record_owners?.[q.id]||ownerName(q.created_by);
 const personName=k=>{for(const s of sharing?.customers||[]){if(s.owner===k)return s.owner_name;const m=s.members.find(x=>x.id===k);if(m)return m.name;}return'';};
 const viewOnly=name=>pill((!name||name===T('Unassigned','ยังไม่มอบหมาย')?T('No salesperson yet','ยังไม่มีผู้ดูแล'):T('Handled by ','ดูแลโดย ')+name)+T(' · view only',' · ดูได้อย่างเดียว'),'held');
 function dealOwners(id,current=''){const lead=crmLead(id),s=by(id),rows=[[lead?.owner||'',ownerName(lead?.owner)],...(s?.members||[]).map(m=>[m.id,m.name])];if(!manager()&&s)return rows.filter(r=>r[0]===(current||me()));if(current&&!rows.some(r=>r[0]===current))rows.push([current,ownerName(current)]);return rows;}
 const dealOwner=(id,current='')=>current||(viewer(id)?me():crmLead(id)?.owner||'');
 function casePanel(l){
  if(!sharing)return'';const s=by(l.id);if(!s&&!manager())return'';
  return h('section','section',h('div','between',h('h3','',T('Shared care','ผู้ดูแลร่วม')),manager()?btn(T('Choose co-caretakers','เลือกผู้ดูแลร่วม'),()=>choose(l)):null),
   s?h('div','chips rowgap',pill(T('Primary: ','หลัก: ')+(s.owner_name||ownerName(l.owner)),'present'),...s.members.map(m=>{const p=pill(T('Co-caretaker: ','ร่วม: ')+m.name);if(m.basis)p.title=T('Confirmed: ','ยืนยันโดย: ')+m.basis;return p;})):h('p','muted small rowgap',T('One salesperson looks after this customer.','ลูกค้ารายนี้มีผู้ดูแลคนเดียว')),
   s?h('p','muted small',T('Co-caretakers see this customer and its history and work on their own deals. Each deal can be changed only by its own salesperson or a manager.','ผู้ดูแลร่วมเห็นลูกค้าและประวัติ และทำดีลของตนเองได้ ดีลแต่ละใบแก้ได้เฉพาะเจ้าของดีลหรือ Manager')):null);
 }
 function choose(l){
  if(!l.owner){alert(T('Assign the primary salesperson first.','กรุณากำหนดผู้ดูแลหลักก่อน'));return;}
  const now=by(l.id)?.members.map(m=>m.id)||[],people=staff.filter(s=>s.active!==false&&s.role==='sales'&&s.username!==l.owner);
  const checks=people.map(p=>{const i=h('input','');i.type='checkbox';i.value=p.username;i.checked=now.includes(p.username);return h('label','aq-check',i,h('span','',p.display_name));}),status=h('p','form-error'),basis=h('input','');status.setAttribute('role','alert');basis.type='text';basis.maxLength=200;basis.required=true;basis.placeholder=T('For example: both salespeople, 26 Dec 2026','เช่น Kritsakorn และ Kittisak ยืนยันตรงกัน 26 ธ.ค. 2026');
  const save=btn(T('Save','บันทึก'),async()=>{if(basis.value.trim().length<3){status.textContent=T('Write who confirmed this and when.','กรุณาระบุว่าใครยืนยันและเมื่อไร');basis.focus();return;}save.disabled=true;status.textContent='';try{await api('action',{op:'v4',action:'case_share',basis:basis.value.trim(),request_id:requestId(),case_id:l.id,staff_ids:checks.map(c=>c.firstChild).filter(i=>i.checked).map(i=>i.value)});d.close();await refreshState(true);}catch(e){status.textContent=e.message;save.disabled=false;}},'btn primary');
  const d=open(T('Co-caretakers of ','ผู้ดูแลร่วมของ ')+l.name,h('div','',h('p','',T('Primary: ','ผู้ดูแลหลัก: ')+ownerName(l.owner)),h('p','muted small',T('Ticked people can see this customer, its deals, quotations and history. Untick to remove access; nothing is deleted.','คนที่ติ๊กจะเห็นลูกค้ารายนี้ รวมทั้งดีล ใบเสนอราคา และประวัติ เอาติ๊กออกเพื่อถอนสิทธิ์ โดยไม่มีข้อมูลถูกลบ')),...(checks.length?checks:[h('p','muted',T('No other active salesperson yet.','ยังไม่มี Sales คนอื่นที่เปิดใช้งาน'))]),h('label','field',h('span','',T('Who confirmed this, and when *','ใครยืนยัน และเมื่อไร *')),basis),status,h('div','modal-actions',save)));
 }
 function open(title,body){const d=h('dialog','crm-modal');d.setAttribute('aria-label',title);d.append(h('div','between modal-title',h('h2','',title),btn(T('Close','ปิด'),()=>d.close())),body);d.addEventListener('close',()=>d.remove(),{once:true});document.body.append(d);d.showModal();return d;}
 // ---- repeat order from a quotation that was made in HubSpot
 const historyButton=l=>sharing&&l.company_key?btn(T('Repeat a HubSpot quotation','สั่งซ้ำจากใบเดิมใน HubSpot'),()=>historyList(l)):'';
 async function historyList(l){
  const body=h('div','',h('p','muted',T('Loading…','กำลังโหลด…'))),d=open(T('Earlier quotations of ','ใบเสนอราคาเดิมของ ')+l.name,body);
  try{const r=await api('action',{op:'v4',action:'history_list',object_type:'quotes',filters:{company_key:l.company_key},page:1,page_size:10});if(!d.isConnected)return;
   body.replaceChildren(h('p','muted small',T('Copied from HubSpot. The old quotation stays unchanged; a new draft is opened for you to check.','คัดลอกมาจาก HubSpot ใบเดิมไม่ถูกแก้ ระบบจะเปิดร่างใหม่ให้ตรวจ')),...(r.items?.length?r.items.map(x=>h('div','activity-item between',h('div','',h('strong','',x.title||T('Quotation','ใบเสนอราคา')),h('p','muted small',[String(x.event_at||x.source_created_at||'').slice(0,10),x.amount==null?'':crmMoney(x.amount)].filter(Boolean).join(' · '))),btn(T('Repeat for a new visit','ทำใบใหม่จากใบนี้'),e=>repeat(l,x,d,e?.currentTarget),'btn primary'))):[h('p','muted',T('No HubSpot quotation of this customer has been copied yet.','ยังไม่มีใบเสนอราคาจาก HubSpot ของลูกค้ารายนี้ในระบบ'))]));
  }catch(e){if(d.isConnected)body.replaceChildren(h('p','form-error',e.message));}
 }
 async function repeat(l,x,d,button){
  if(button)button.disabled=true;
  try{const r=await api('action',{op:'v4',action:'quote_repeat_source',id:x.id});if(!d.isConnected)return;d.close();
   crmQuote(l.id,null,{lead:l.id,recipient:l.company||l.name,address:l.address||'',external_ref:'',date:crmToday(),discount:0,vat:'',tax_mode:'',status:'Draft',repeat_of:'HubSpot '+r.reference,repeat_date:r.date,lines:r.lines.map(z=>({description:z.description,qty:'',rate:z.rate??'',discount_pct:z.discount_pct||0})),details:{sender_name:session.display_name,sender_email:session.email||'',sender_phone:session.phone||'',document_title:T('Quotation','ใบเสนอราคา'),terms_style:'structured',signature_mode:'none'}});
  }catch(e){if(button?.isConnected)button.disabled=false;alert(e.message);}
 }
 // ---- price check: only a price from the approved catalogue counts as confirmed
 const unconfirmed=q=>(q.lines||[]).filter(l=>!l.product_id);
 function priceNote(q){const k=unconfirmed(q).length;return k?h('p','aq-issue-warning',T(k+' of '+q.lines.length+' prices were typed or copied and are not in the approved price list. Check them, and the VAT, before issuing.','ราคา '+k+' จาก '+q.lines.length+' รายการเป็นราคาที่พิมพ์หรือคัดลอกมา ยังไม่อยู่ในรายการราคาที่อนุมัติ ต้องตรวจราคาและ VAT ก่อนออกใบ')):'';}
 const lineHint=()=>h('p','muted small p2-catalog-hint aq-price-check',T('Price to check before issuing · not from the approved price list','ต้องตรวจราคานี้ก่อนออกใบ · ไม่ได้มาจากรายการราคาที่อนุมัติ'));
 function reviewIssue(q,rows,warnings){return new Promise(done=>{
  const tax=(taxOptions().find(o=>o[0]===q.tax_mode)||[])[1]||q.tax_mode||'—',tick=(text)=>{const i=h('input','');i.type='checkbox';return h('label','aq-check',i,h('span','',text));},left=unconfirmed(q).length;
  const boxes=[tick(left?T('I checked the '+left+' prices marked "to check" with the current price agreed for this customer.','ตรวจราคา '+left+' รายการที่ขึ้นว่า "ต้องตรวจ" กับราคาปัจจุบันที่ตกลงกับลูกค้ารายนี้แล้ว'):T('I checked the prices.','ตรวจราคาแล้ว')),tick(T('I checked the VAT and pricing treatment: ','ตรวจ VAT และวิธีคิดภาษีแล้ว: ')+tax+(q.vat===null||q.vat===undefined||q.vat===''?'':' · VAT '+q.vat+'%')),...(AQSalesDay.discounted(q)?[tick(AQSalesDay.discountCheck(q))]:[]),tick(T('Recipient, dates and terms are correct.','ผู้รับ วันที่ และเงื่อนไขถูกต้อง'))];
  let answer=false;const go=btn(T('Issue quotation','ออกใบเสนอราคา'),()=>{answer=true;d.close();},'btn primary');go.disabled=true;
  const d=open(T('Check before issuing','ตรวจก่อนออกใบเสนอราคา'),h('div','',h('div','detail-grid',...rows.map(([en,th,v])=>cell(en,th,v))),
   h('div','aq-price-list',...(q.lines||[]).map(l=>h('div','activity-item between',h('div','',h('strong','',l.description),h('p','muted small',n(l.qty)+' × '+crmMoney(l.rate)+(Number(l.discount_pct)?' · '+AQSalesDay.lineMoney(l):''))),l.product_id?pill(T('Approved price list','ราคาอนุมัติ'),'present'):pill(T('Price to check','ต้องตรวจราคา'),'held')))),
   AQSalesDay.discounted(q)?AQSalesDay.moneyRows(q):null,...warnings.map(w=>h('p','aq-issue-warning',w)),...boxes,h('p','muted small',T('After issuing, prices and terms are locked. No email is sent.','เมื่อออกใบแล้ว ราคาและเงื่อนไขจะถูกล็อก และยังไม่มีการส่งอีเมล')),h('div','modal-actions',go)));
  for(const b of boxes)b.firstChild.addEventListener('change',()=>{go.disabled=!boxes.every(x=>x.firstChild.checked);});
  d.addEventListener('close',()=>done(answer),{once:true});});}
 global.AQShared={apply,personName,isMember,viewer,quoteLocked,quoteOwner,viewOnly,dealOwners,dealOwner,casePanel,historyButton,priceNote,lineHint,reviewIssue};
})(window);
