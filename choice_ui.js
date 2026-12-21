/* Aquaverse CRM V3.0.2: explicit choices on overview/directory filters only. */
(function(){
 'use strict';
 const installed=new WeakMap();let seq=0;
 const words=(en,th)=>typeof T==='function'?T(en,th):(document.documentElement.lang==='th'?th:en);
 const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n};
 const button=(cls,text,fn)=>{const n=el('button',cls,text);n.type='button';n.addEventListener('click',fn);return n};
 const choices=s=>Array.from(s.options,(o,i)=>({i,value:o.value,label:o.label||o.textContent||o.value,disabled:o.disabled||o.parentElement?.tagName==='OPTGROUP'&&o.parentElement.disabled,hidden:o.hidden||o.parentElement?.hidden})).filter(o=>!o.hidden);
 const usePopup=items=>items.length>8;
 const pick=(s,i)=>{const o=s.options[i];if(!s.isConnected||s.disabled||!o||o.disabled||o.hidden||o.parentElement?.tagName==='OPTGROUP'&&o.parentElement.disabled)return false;if(s.selectedIndex===i)return true;s.selectedIndex=i;s.dispatchEvent(new Event('input',{bubbles:true}));s.dispatchEvent(new Event('change',{bubbles:true}));return true};
 const eligible=s=>s.isConnected&&!!s.closest('#view[data-aq-choice-page="overview"],#view[data-aq-choice-page="directory"]')&&!s.closest('form,dialog');
 function mount(s){
  if(installed.has(s)||s.multiple||!eligible(s))return;
  const host=el('div','aq-choice-host');const uid='aq-choice-'+(++seq);
  const error=el('small','aq-choice-error');error.id=uid+'-error';error.hidden=true;
  const label=()=>s.labels?.[0]||s.closest('.field')?.querySelector('label')||null;
  const caption=()=>label()?.textContent.trim()||s.getAttribute('aria-label')||words('Choose an option','เลือกตัวเลือก');
  const focusVisible=()=>{const b=host.querySelector('button[aria-pressed="true"]:not(:disabled),button:not(:disabled)');if(b)b.focus()};
  let signature='',scheduled=false,attempted=false,dialog=null;
  function later(){if(scheduled)return;scheduled=true;queueMicrotask(()=>{scheduled=false;sync()})}
  function closePicker(){if(dialog?.open)dialog.close()}
  function popup(trigger){
   if(!s.isConnected||s.disabled||dialog?.open)return;
   const d=el('dialog','aq-choice-dialog');dialog=d;const title=el('h2','',caption());title.id=uid+'-title';d.setAttribute('aria-labelledby',title.id);
   const query=el('input','aq-choice-search');query.type='search';query.placeholder=words('Search options…','ค้นหาตัวเลือก…');query.setAttribute('aria-label',query.placeholder);
   const list=el('div','aq-choice-list');const count=el('p','aq-choice-count');count.setAttribute('aria-live','polite');
   const dismiss=button('btn',words('Close','ปิด'),()=>d.close());
   const update=()=>{
    const q=query.value.trim().toLocaleLowerCase();const entries=choices(s).filter(o=>!q||o.label.toLocaleLowerCase().includes(q));
    count.textContent=entries.length+' '+words('options','ตัวเลือก');
    list.replaceChildren(...entries.map(o=>{const b=button('aq-choice-option',o.label||words('None','ไม่ระบุ'),()=>{if(!s.isConnected||s.disabled)return;d.close();pick(s,o.i);later()});b.disabled=!!o.disabled;b.setAttribute('aria-pressed',String(o.i===s.selectedIndex));return b}),...(!entries.length?[el('p','muted small',words('No matches','ไม่พบตัวเลือก'))]:[]));
   };
   query.addEventListener('input',update);query.addEventListener('keydown',e=>{if(e.key==='Enter')e.preventDefault()});
   const header=el('div','aq-choice-dialog-head');header.append(title,dismiss);d.append(header,query,count,list);update();
   d.addEventListener('close',()=>{d.remove();dialog=null;if(trigger.isConnected&&!trigger.disabled)trigger.focus()},{once:true});
   (document.fullscreenElement||document.body).append(d);d.showModal();query.focus();
  }
  function sync(){
   if(!s.isConnected){closePicker();host.remove();error.remove();observer.disconnect();return}
   const items=choices(s),idx=s.selectedIndex,missing=s.required&&!s.value,invalid=s.getAttribute('aria-invalid')==='true'||(attempted&&!s.validity.valid);
   const labelled=label();if(labelled){if(!labelled.id)labelled.id=uid+'-label';host.setAttribute('aria-labelledby',labelled.id);host.removeAttribute('aria-label')}else{host.removeAttribute('aria-labelledby');host.setAttribute('aria-label',caption())}
   host.setAttribute('aria-invalid',String(invalid));host.setAttribute('aria-disabled',String(s.disabled));
   const described=[s.getAttribute('aria-describedby'),attempted&&!s.validity.valid?error.id:''].filter(Boolean).join(' ');
   if(described)host.setAttribute('aria-describedby',described);else host.removeAttribute('aria-describedby');
   error.hidden=!(attempted&&!s.validity.valid);error.textContent=error.hidden?'':(s.validationMessage||words('Choose a valid option.','กรุณาเลือกข้อมูลที่ถูกต้อง'));
   const next=JSON.stringify([items,idx,s.disabled,s.required,missing,caption(),invalid]);
   if(next===signature)return;signature=next;
   const currentFocus=host.contains(document.activeElement);
   if(!items.length){host.replaceChildren(el('span','aq-choice-empty',words('No options available','ไม่มีตัวเลือก')))}
   else if(usePopup(items)){
    const selected=items.find(o=>o.i===idx);
    const b=button('aq-choice-launch','',()=>popup(b));b.disabled=s.disabled;
    b.append(el('span','aq-choice-value',selected?.label||words('Choose an option','เลือกตัวเลือก')),el('span','aq-choice-action',words('Choose / search','เลือก / ค้นหา')));
    b.setAttribute('aria-haspopup','dialog');host.replaceChildren(b);
   }else{
    host.replaceChildren(...items.map(o=>{const b=button('aq-choice-option',o.label||words('None','ไม่ระบุ'),()=>{pick(s,o.i);later()});b.disabled=!!(s.disabled||o.disabled);b.setAttribute('aria-pressed',String(o.i===idx));return b}));
   }
   if(currentFocus)focusVisible();
   if(dialog?.open)closePicker();
  }
  const observer=new MutationObserver(later);observer.observe(s,{attributes:true,childList:true,subtree:true,characterData:true,attributeFilter:['disabled','required','selected','value','label','hidden','aria-invalid','aria-describedby','aria-label','id']});
  installed.set(s,{sync,dispose:()=>{observer.disconnect();closePicker();host.remove();error.remove()}});
  // Observe programmatic changes without altering native getters, form serialization or events.
  for(const key of ['value','selectedIndex']){
   const p=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,key);
   if(p?.get&&p.set)Object.defineProperty(s,key,{configurable:true,get(){return p.get.call(this)},set(v){p.set.call(this,v);later()}});
  }
  s.classList.add('aq-choice-native');s.tabIndex=-1;s.setAttribute('aria-hidden','true');host.setAttribute('role','group');
  s.after(host,error);
  s.addEventListener('change',()=>{attempted=false;later()});
  s.addEventListener('input',later);
  s.addEventListener('focus',focusVisible);
  s.addEventListener('invalid',e=>{e.preventDefault();attempted=true;sync();focusVisible()});
  // Native form reset updates selectedness without emitting change.
  s.form?.addEventListener('reset',later);
  sync();
 }
 const scan=n=>{if(n.nodeType!==1)return;if(n.matches('select'))mount(n);for(const s of n.querySelectorAll('select'))mount(s)};
 const remove=n=>{if(n.nodeType!==1)return;const list=n.matches('select')?[n]:Array.from(n.querySelectorAll('select'));for(const s of list){if(!s.isConnected){installed.get(s)?.dispose();installed.delete(s)}}};
 const observer=new MutationObserver(records=>{for(const r of records){for(const n of r.addedNodes)scan(n);for(const n of r.removedNodes)remove(n)}});
 const view=document.getElementById('view');if(view){observer.observe(view,{childList:true,subtree:true});scan(view)}
})();
