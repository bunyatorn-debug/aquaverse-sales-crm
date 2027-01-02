'use strict';
// Removing a deal: it leaves the board, the lists and the totals. Nothing is erased; the salesperson of the deal and managers can bring it back.
const AQDealRemove=(()=>{
 const call=(a,b)=>AQAuth.dealRemove(a,b),say=e=>e?.notInstalled?T('Removing deals is not switched on yet.','ยังไม่ได้เปิดการลบดีล'):e.message;
 const WHY=[['versions','The customer wanted more than one version, this one is not needed','ลูกค้าขอหลายแบบ ใบนี้ไม่ใช้แล้ว'],['duplicate','Entered twice','ลงซ้ำ'],['mistake','Entered by mistake, or a trial','ลงผิด หรือลองระบบ'],['other','Another reason','เหตุผลอื่น']];
 const money=x=>Number(x.amount)>0?Number(x.amount).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})+' '+(x.currency||'THB'):T('no amount','ยังไม่ใส่ราคา'),when=v=>new Date(v).toLocaleString(lang==='th'?'th-TH':'en-GB',{timeZone:'Asia/Bangkok',dateStyle:'medium',timeStyle:'short'});
 function modal(title,...kids){const before=document.activeElement,d=h('dialog','crm-modal v4-dialog dr-dialog');d.setAttribute('aria-label',title);d.append(h('div','between modal-title',h('h2','',title),btn(T('Close','ปิด'),()=>d.close())),...kids);d.addEventListener('close',()=>{d.remove();if(before?.isConnected)before.focus();},{once:true});document.body.append(d);d.showModal();return d;}
 const button=(deal,shut)=>deal.can_edit===false||!AQAuth.dealRemove?'':btn(T('Remove deal','ลบดีล'),()=>{if(AQV4Workspace.realActionAllowed()){shut();ask(deal);}},'btn dr-remove');
 const link=()=>AQAuth.dealRemove?btn(T('Removed deals','ดีลที่ลบแล้ว'),()=>list(),'btn'):'';
 async function ask(deal){
  const body=h('div','',h('p','muted',T('Loading…','กำลังโหลด…'))),d=modal(T('Remove this deal?','ลบดีลนี้ใช่ไหม'),body);let x;
  try{x=await call('look',{deal_id:deal.id});}catch(e){body.replaceChildren(h('p','form-error',say(e)));return;}if(!d.open)return;
  const why=select([['',T('Choose a reason','เลือกเหตุผล')],...WHY.map(([k,en,th])=>[k,T(en,th)])],'',()=>draw()),note=h('textarea',''),kept=select([['',T('Not stated','ไม่ระบุ')],...x.others.map(o=>[o.id,[o.name,money(o),o.stage].filter(Boolean).join(' · ')])],'',()=>{}),paid=h('input',''),status=h('p','form-error'),go=btn(T('Remove deal','ลบดีล'),send,'btn dr-go');
  note.maxLength=500;note.rows=2;paid.type='checkbox';status.setAttribute('role','alert');const keep=field('Which deal stays?','เก็บดีลไหนไว้',kept),noteField=field('Note','หมายเหตุ',note),ok=h('label','dr-paid',paid,h('span','',T('This deal has a payment slip. I checked that it can go.','ดีลนี้มีสลิปการจ่ายเงินแนบอยู่ ฉันตรวจแล้วว่าลบได้')));
  const draw=()=>{keep.hidden=!x.others.length||!['versions','duplicate'].includes(why.value);if(keep.hidden)kept.value='';else if(!kept.dataset.asked){kept.dataset.asked='1';if(x.others.length===1)kept.value=x.others[0].id;}noteField.querySelector('label').textContent=why.value==='other'?T('Note (needed)','หมายเหตุ (ต้องกรอก)'):T('Note','หมายเหตุ');};draw();
  body.replaceChildren(h('div','dr-deal',h('strong','',x.name),h('div','muted small',[deal.company,money(deal),deal.stage_label].filter(Boolean).join(' · '))),
   h('p','',T('It disappears from the board, the lists and the totals. Its files and history stay in the database, and you can bring it back any time under "Removed deals".','ดีลจะหายจากบอร์ด รายการ และยอดรวม ไฟล์และประวัติยังอยู่ในฐานข้อมูล กู้คืนได้ทุกเมื่อที่ "ดีลที่ลบแล้ว"')),
   x.tasks?h('p','muted small',T('Open follow-ups that will be closed: ','งานติดตามที่จะปิดไปด้วย: ')+x.tasks):'',field('Reason','เหตุผล',why),keep,noteField,x.payment_files?ok:'',status,h('div','modal-actions',btn(T('Cancel','ยกเลิก'),()=>d.close()),go));why.focus();
  async function send(){
   if(!why.value){status.textContent=T('Choose a reason.','เลือกเหตุผลก่อน');return;}if(why.value==='other'&&!note.value.trim()){status.textContent=T('Write the reason in the note.','เขียนเหตุผลในหมายเหตุ');note.focus();return;}if(x.payment_files&&!paid.checked){status.textContent=T('Tick the box about the payment slip first.','ติ๊กช่องเรื่องสลิปก่อน');return;}
   go.disabled=true;status.textContent='';
   try{const r=await call('remove',{deal_id:deal.id,version:x.version,reason:why.value,note:note.value.trim(),kept:kept.value,...(x.payment_files?{paid_ok:true}:{})});d.close();AQSalesDay.toast(T('Deal removed: ','ลบดีลแล้ว: ')+r.name,[T('Bring back','กู้คืน'),()=>back(deal.id)]);again();}catch(e){status.textContent=say(e);go.disabled=false;}
  }
 }
 const again=()=>{refreshState(false).catch(()=>{}).then(()=>{render();});};
 async function back(id,after){try{const r=await call('restore',{deal_id:id});AQSalesDay.toast(T('The deal is back: ','กู้คืนดีลแล้ว: ')+(r.name||''));after?.();again();}catch(e){alert(say(e));}}
 async function list(){
  const body=h('div','',h('p','muted',T('Loading…','กำลังโหลด…'))),d=modal(T('Removed deals','ดีลที่ลบแล้ว'),body);let page=1;
  const load=async()=>{let r;try{r=await call('list',{page});}catch(e){body.replaceChildren(h('p','form-error',say(e)));return;}if(!d.open)return;
   body.replaceChildren(h('p','muted small',session.role==='manager'?T('All removed deals of the team.','ดีลที่ลบแล้วของทั้งทีม'):T('Your removed deals. They count nowhere.','ดีลของคุณที่ลบแล้ว ไม่นับในยอดใด ๆ')),...(r.items.length?r.items.map(x=>h('div','activity-item between dr-row',h('div','',h('strong','',x.name),h('div','muted small',[x.company,money(x),x.stage,x.owner].filter(Boolean).join(' · ')),h('div','small',[(y=>y?T(y[1],y[2]):'')(WHY.find(w=>w[0]===x.reason)),x.note].filter(Boolean).join(': ')),x.kept?h('div','small',T('Kept: ','เก็บไว้: '),btn(x.kept.name,()=>{d.close();AQV4Workspace.openDeal(x.kept.id);},'link-button')):'',h('div','muted small',T('Removed by ','ลบโดย ')+(x.by||'—')+' · '+when(x.at))),btn(T('Bring back','กู้คืน'),e=>{if(!AQV4Workspace.realActionAllowed())return;e.currentTarget.disabled=true;back(x.id,load);}))):[h('p','muted',T('No removed deals.','ยังไม่มีดีลที่ลบ'))]),r.pages>1?pager({page:r.page,pages:r.pages,total:r.total},p=>{page=p;load();}):'');};
  await load();
 }
 return Object.freeze({button,link,list,ask});
})();
