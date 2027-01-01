'use strict';
/* 4.6.0, wishes of the owner of 1 Jan 2027: keep a new package from the quotation form, and split the travel agents into Thailand, India and other countries.
   Rights and prices are decided by the database (crm_v1_lab/next_460/sql). Without it the button stays away and the page works as before. */
(function(global){
 const COUNTRIES={Thailand:['Thailand','ไทย'],India:['India','อินเดีย'],'Other countries':['Other countries','ประเทศอื่น'],'Not recorded':['Country not recorded','ยังไม่ระบุประเทศ']};
 const countryName=v=>COUNTRIES[v]?T(...COUNTRIES[v]):v||'',countries=()=>Object.keys(COUNTRIES).map(k=>[k,countryName(k)]);
 const low=s=>String(s||'').normalize('NFC').toLowerCase().replace(/\s+/g,' ').trim();

 // ---- travel agents by country: a second row under the customer groups
 function countryRow(scope,change){
  const now=scope.market||'',row=h('div','v4-category-options x-countries',h('span','x-countries-label',T('Travel agents from','ตัวแทนท่องเที่ยวจาก')));
  for(const[k,label]of[['',T('All countries','ทุกประเทศ')],...countries()]){const b=btn(label,()=>{scope.market=k;change();},'btn v4-category '+(now===k?'active':''));b.setAttribute('aria-pressed',String(now===k));row.append(b);}
  return h('div','',row,now?h('p','muted small',T('The country comes from the customer record. Work that is not linked to a company is shown under "All countries" only.','ประเทศมาจากข้อมูลบริษัทลูกค้า งานที่ยังไม่ผูกกับบริษัทจะเห็นเฉพาะใน "ทุกประเทศ"')):null);
 }
 const countrySelect=(value,change)=>select([['',T('All countries','ทุกประเทศ')],...countries()],value||'',change);
 // For the correction of a customer: the four choices, and a value somebody typed earlier stays visible.
 function countryInput(value){const e=select([...(COUNTRIES[value]?[]:[[value||'',value||T('Not chosen','ยังไม่เลือก')]]),...countries()],value||'',()=>{});e.name='market';return e;}

 // ---- new packages
 let user='',can=false,mine=new Map();
 async function packages(){
  const who=session?.username||'';if(who!==user){user=who;can=false;mine=new Map();}if(!who||typeof AQAuth.packages!=='function')return[];
  try{const r=await AQAuth.packages('list');if(who!==session?.username)return[];can=true;return Array.isArray(r.items)?r.items:[];}catch(e){can=false;return[];}
 }
 const item=x=>({title:x.title,key:low(x.title),list:x.price===null||x.price===undefined?null:Number(x.price),uses:{},all:1e6,saved:true});
 const words=e=>{const m=String(e?.message||'');return/already in the list/.test(m)?T('This name is already in the list. Choose it from the list.','มีชื่อนี้ในรายการแล้ว เลือกจากรายการได้เลย'):/too short/.test(m)?T('Write a longer name.','ตั้งชื่อให้ยาวกว่านี้'):/Too many/.test(m)?T('Too many new packages today.','วันนี้บันทึกแพ็กเกจใหม่มากเกินไปแล้ว'):/already approved/.test(m)?T('A manager already approved this package.','ผู้จัดการอนุมัติแพ็กเกจนี้แล้ว'):/Practice mode/.test(m)?T('Not possible while practising.','บันทึกไม่ได้ระหว่างโหมดฝึก'):/money|Out of range/.test(m)?T('Check the price.','ตรวจราคาอีกครั้ง'):T('Not saved. Press again.','ยังไม่ได้บันทึก กดอีกครั้ง');};
 /* Under a line whose name is not in the list: one button. The price that stands in the line goes along as a hint for the team; a manager approves it later. */
 function offer(row,{known,items,redraw}){
  const name=row.querySelector('[name=description]'),rate=row.querySelector('[name=rate]'),box=h('div','x-package');box.setAttribute('aria-live','polite');row.append(box);let busy=false;
  function draw(){
   const title=name.value.replace(/\s+/g,' ').trim(),saved=mine.get(low(title));if(busy)return;
   if(!can||title.length<3||title.length>180){box.replaceChildren();return;}
   if(saved){const undo=btn(T('Undo','เลิกทำ'),()=>run(async()=>{await AQAuth.packages('remove',{id:saved.id});mine.delete(saved.key);const i=items().findIndex(x=>x.key===saved.key);if(i>=0)items().splice(i,1);}),'link-button');
    box.replaceChildren(h('span','x-package-done',T('Saved. The whole team can choose it now; a manager approves the price.','บันทึกแล้ว ทั้งทีมเลือกใช้ได้ ผู้จัดการจะอนุมัติราคาภายหลัง')),undo);return;}
   if(known(title)){box.replaceChildren();return;}
   const price=Number(rate.value)||0,b=btn(T('+ Save as a new package','+ บันทึกเป็นแพ็กเกจใหม่'),()=>run(async()=>{const r=await AQAuth.packages('save',{title,price:price?rate.value:''});mine.set(low(r.title),{id:r.id,key:low(r.title)});if(!known(r.title))items().push(item(r));}),'btn x-package-save');
   box.replaceChildren(b,h('span','muted small',price?T('with the price ','พร้อมราคา ')+crmMoney(price):T('without a price','ยังไม่ใส่ราคา')));
  }
  async function run(job){if(busy)return;busy=true;box.querySelectorAll('button').forEach(b=>b.disabled=true);let bad='';try{await job();}catch(e){bad=words(e);}busy=false;draw();redraw();if(bad)box.append(h('span','form-error',bad));}
  draw();return draw;
 }
 // For managers, on the page Products: what the team saved and nobody has approved yet.
 function waiting(reload){
  const box=h('div','');
  async function load(){const list=(await packages()).filter(x=>!x.approved);if(!box.isConnected)return;
   box.replaceChildren(...(list.length?[h('section','panel x-waiting',h('strong','',T('New packages from the team, price not approved: ','แพ็กเกจใหม่จากทีม รออนุมัติราคา: ')+list.length),...list.slice(0,20).map(x=>h('div','between x-waiting-row',h('span','',x.title+' · '+(x.price===null?T('no price','ยังไม่มีราคา'):crmMoney(x.price))+(x.by?' · '+x.by:'')),h('div','chips',
     btn(T('Review pricing','ตรวจราคา'),async()=>{const r=await api('action',{op:'v4',action:'products',q:x.title,page:1,page_size:25,active_only:true}),p=(r.items||[]).find(y=>y.id===x.id);if(p)AQPhase2Workspace.pricingEditor(p,()=>{load();reload();});}),
     btn(T('Remove','เอาออก'),async()=>{if(!confirm(T('Take this package off the list? ','เอาแพ็กเกจนี้ออกจากรายการหรือไม่? ')+x.title))return;try{await AQAuth.packages('remove',{id:x.id});}catch(e){alert(words(e));}load();reload();})))))]:[]));}
  setTimeout(load,0);return box;
 }
 global.AQExtras=Object.freeze({countryName,countryRow,countrySelect,countryInput,packages,item,offer,waiting});
})(window);
