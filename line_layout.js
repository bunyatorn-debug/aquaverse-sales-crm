'use strict';
// Presentation only: no API calls, customer data storage, or changes to sending.
let lineLayoutSerial=0;
function createLineLayout(panel,host,T,btn){
 const heights={desktop:null,portrait:null,fullscreen:null};
 let dragging=false;
 panel.classList.add('line-flexible');
 const mode=()=>document.fullscreenElement===panel?'fullscreen':panel.classList.contains('line-portrait')?'portrait':'desktop';
 const maxHeight=()=>Math.min(1400,Math.max(320,Math.round(window.innerHeight*1.4)));
 const clamp=v=>Math.min(maxHeight(),Math.max(140,Math.round(v)));
 const atBottom=h=>h.scrollHeight-h.clientHeight-h.scrollTop<45;
 function apply(history,handle,keepBottom){
  const height=heights[mode()];
  history.classList.toggle('line-history-manual',height!==null);
  history.style.height=height===null?'':clamp(height)+'px';
  if(keepBottom)history.scrollTop=history.scrollHeight;
  handle.setAttribute('aria-valuemax',String(maxHeight()));
  handle.setAttribute('aria-valuenow',String(Math.round(history.getBoundingClientRect().height)));
 }
 function sync(){
  const history=host.querySelector('.line-history'),handle=host.querySelector('.line-resize-handle');
  if(history&&handle)apply(history,handle,atBottom(history));
  const narrow=panel.classList.contains('line-portrait');
  portrait.textContent=narrow?T('Desktop view','\u0e21\u0e38\u0e21\u0e21\u0e2d\u0e07\u0e40\u0e14\u0e2a\u0e01\u0e4c\u0e17\u0e47\u0e2d\u0e1b'):T('Portrait view','\u0e21\u0e38\u0e21\u0e21\u0e2d\u0e07\u0e41\u0e19\u0e27\u0e15\u0e31\u0e49\u0e07');
  portrait.setAttribute('aria-pressed',String(narrow));
 }
 const portrait=btn(T('Portrait view','\u0e21\u0e38\u0e21\u0e21\u0e2d\u0e07\u0e41\u0e19\u0e27\u0e15\u0e31\u0e49\u0e07'),async()=>{
  const next=!panel.classList.contains('line-portrait');
  if(document.fullscreenElement===panel){try{await document.exitFullscreen()}catch{return}}
  const history=host.querySelector('.line-history'),bottom=history&&atBottom(history);
  panel.classList.toggle('line-portrait',next);sync();
  if(bottom&&history.isConnected)history.scrollTop=history.scrollHeight;
 });
 portrait.hidden=true;portrait.setAttribute('aria-pressed','false');
 panel.addEventListener('fullscreenchange',sync);
 function splitter(history){
  const handle=document.createElement('div');handle.className='line-resize-handle';handle.tabIndex=0;
  history.id='aq-line-history-'+(++lineLayoutSerial);
  handle.setAttribute('role','separator');handle.setAttribute('aria-orientation','horizontal');handle.setAttribute('aria-controls',history.id);
  handle.setAttribute('aria-label',T('Resize conversation history','\u0e1b\u0e23\u0e31\u0e1a\u0e02\u0e19\u0e32\u0e14\u0e1b\u0e23\u0e30\u0e27\u0e31\u0e15\u0e34\u0e41\u0e0a\u0e17'));handle.setAttribute('aria-valuemin','140');
  handle.title=T('Drag up/down or use arrow keys. Double-click to reset.','\u0e25\u0e32\u0e01\u0e02\u0e36\u0e49\u0e19\u0e25\u0e07 \u0e2b\u0e23\u0e37\u0e2d\u0e43\u0e0a\u0e49\u0e1b\u0e38\u0e48\u0e21\u0e25\u0e39\u0e01\u0e28\u0e23 \u0e14\u0e31\u0e1a\u0e40\u0e1a\u0e34\u0e25\u0e04\u0e25\u0e34\u0e01\u0e40\u0e1e\u0e37\u0e48\u0e2d\u0e23\u0e35\u0e40\u0e0b\u0e47\u0e15');
  const grip=document.createElement('span');grip.className='line-resize-grip';grip.setAttribute('aria-hidden','true');handle.append(grip);
  let drag=null;
  function setHeight(v,bottom){heights[mode()]=v===null?null:clamp(v);apply(history,handle,bottom)}
  handle.addEventListener('pointerdown',e=>{if(!e.isPrimary||e.button!==0)return;e.preventDefault();handle.focus({preventScroll:true});try{handle.setPointerCapture(e.pointerId)}catch{return}drag={id:e.pointerId,y:e.clientY,height:history.getBoundingClientRect().height,bottom:atBottom(history)};dragging=true;handle.classList.add('dragging')});
  handle.addEventListener('pointermove',e=>{if(drag&&drag.id===e.pointerId)setHeight(drag.height+e.clientY-drag.y,drag.bottom)});
  function end(e){if(drag&&drag.id===e.pointerId){drag=null;dragging=false;handle.classList.remove('dragging')}}
  for(const event of ['pointerup','pointercancel','lostpointercapture'])handle.addEventListener(event,end);
  handle.addEventListener('keydown',e=>{const current=history.getBoundingClientRect().height;let next;if(e.key==='ArrowUp')next=current-32;else if(e.key==='ArrowDown')next=current+32;else if(e.key==='Home')next=140;else if(e.key==='End')next=maxHeight();else if(e.key==='Enter')next=null;else return;e.preventDefault();setHeight(next,atBottom(history))});
  handle.addEventListener('dblclick',()=>setHeight(null,atBottom(history)));
  return handle;
 }
 return {portrait,splitter,sync,isResizing:()=>dragging};
}

function createLineCustomerTools(actions,T,h,btn,onClose){
 if(!actions.length)return null;
 const close=btn(T('Close','ปิด'),()=>dialog.close());
 const heading=h('h2','',T('Customer tools','เครื่องมือลูกค้า'));
 const content=h('div','line-tools-content',...actions);
 const dialog=h('dialog','line-tools-dialog',h('div','line-tools-head',heading,close),content);
 dialog.setAttribute('aria-label',T('Customer tools','เครื่องมือลูกค้า'));
 const trigger=btn(T('Customer tools','เครื่องมือลูกค้า'),()=>{if(dialog.isConnected&&!dialog.open)dialog.showModal()});
 trigger.setAttribute('aria-haspopup','dialog');
 dialog.addEventListener('close',()=>{
  if(!dialog.isConnected)return;
  for(const section of content.querySelectorAll('details[open]'))section.open=false;
  onClose();
  if(trigger.isConnected)trigger.focus({preventScroll:true});
 });
 return {trigger,dialog};
}
