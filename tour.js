'use strict';
/* Guided lessons. A small window points at one thing at a time, says what it is for, and goes on when the person has done it or presses "Next".
   Rules: a lesson starts only when somebody asks for it; it can be left at any moment and opened again from every page; on the real CRM it only points and never presses anything.
   Pressing and saving happens in the practice ground (practice.html), where all customers are invented. The words are in lessons.js, the picture guide in guide_data.js. */
(function(global){
 if(!global.AQLessons)return; // without its words the CRM keeps its old help page
 const KEY='aq_learn_v1',LANG='aq_learn_lang',practice=typeof AQPractice!=='undefined',fast=()=>!!global.__fast,calm=()=>fast()||matchMedia('(prefers-reduced-motion: reduce)').matches;
 const nap=ms=>new Promise(r=>setTimeout(r,ms)),today=()=>new Date(Date.now()+7*3600e3).toISOString().slice(0,10),pair=x=>typeof x==='function'?pair(x()):Array.isArray(x)?T(...x):x||'';
 const load=()=>{try{const p=JSON.parse(localStorage.getItem(KEY)||'null');return{done:{},...(p&&typeof p==='object'?p:{})};}catch{return{done:{}};}},keep=p=>{try{localStorage.setItem(KEY,JSON.stringify({...load(),...p}));}catch{}};
 const lessons=()=>global.AQLessons.list,lesson=id=>lessons().find(l=>l.id===id);

 // ---- what is on the screen
 const topWindow=()=>[...document.querySelectorAll('dialog[open]')].pop()||null;
 const seen=e=>{if(!e||!e.isConnected||root?.contains(e))return false;const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&getComputedStyle(e).visibility!=='hidden';};
 const whole=e=>/^(INPUT|SELECT|TEXTAREA)$/.test(e.tagName)&&e.closest('.field')||e;
 function find(step){let x=null;try{x=step.at?.();}catch{}return[].concat(x||[]).filter(seen);}
 const box=list=>{const r=list.map(e=>whole(e).getBoundingClientRect()),l=Math.min(...r.map(a=>a.left)),t=Math.min(...r.map(a=>a.top)),R=Math.max(...r.map(a=>a.right)),B=Math.max(...r.map(a=>a.bottom));return{l,t,r:R,b:B,w:R-l,h:B-t};};
 const met=step=>{try{return!!(step.ok?step.ok():step.done?.());}catch{return false;}};

 // ---- the parts on top of the page
 let root=null,shades=[],cover,frame,hand,card,now=null,timer=0,shown='',at='';
 function build(){
  if(root)return;root=h('div','aqt');shades=[0,1,2,3].map(()=>h('div','aqt-shade'));cover=h('div','aqt-cover');frame=h('div','aqt-frame');hand=h('div','aqt-hand');card=h('div','aqt-card');
  hand.innerHTML='<svg viewBox="0 0 34 40" aria-hidden="true"><path d="M4 3 L4 30 L11 23.5 L15.6 34.6 L21 32.3 L16.4 21.4 L26 21 Z" fill="#fff" stroke="#10263a" stroke-width="2.2" stroke-linejoin="round"/></svg><span class="aqt-ring"></span>';
  card.setAttribute('role','dialog');card.setAttribute('aria-labelledby','aqt-title');card.tabIndex=-1;root.append(...shades,cover,frame,hand,card);
  // A click beside the marked place does nothing in the CRM; the window gives a small sign instead.
  for(const e of[...shades,cover])for(const type of['mousedown','click'])e.addEventListener(type,ev=>{ev.preventDefault();ev.stopPropagation();if(type==='click'&&!calm())card.animate([{transform:'scale(1)'},{transform:'scale(1.025)'},{transform:'scale(1)'}],220);});
  for(const type of['input','change','submit','mousedown','click','keydown'])card.addEventListener(type,e=>e.stopPropagation());
 }
 const style=(e,r)=>{e.style.left=r.l+'px';e.style.top=r.t+'px';e.style.width=Math.max(0,r.w)+'px';e.style.height=Math.max(0,r.h)+'px';};
 function place(list,step){
  const W=innerWidth,H=innerHeight;
  if(!list.length){for(const s of shades.slice(1))style(s,{l:0,t:0,w:0,h:0});style(shades[0],{l:0,t:0,w:W,h:H});style(cover,{l:0,t:0,w:0,h:0});frame.hidden=true;hand.classList.remove('on');dock(null);return;}
  const b=box(list),p=6,r={l:Math.max(0,b.l-p),t:Math.max(0,b.t-p),r:Math.min(W,b.r+p),b:Math.min(H,b.b+p)};r.w=r.r-r.l;r.h=r.b-r.t;
  style(shades[0],{l:0,t:0,w:W,h:r.t});style(shades[1],{l:0,t:r.b,w:W,h:H-r.b});style(shades[2],{l:0,t:r.t,w:r.l,h:r.h});style(shades[3],{l:r.r,t:r.t,w:W-r.r,h:r.h});
  frame.hidden=false;style(frame,r);frame.classList.toggle('act',!!step.act);style(cover,(step.act||step.free)&&!now.auto?{l:0,t:0,w:0,h:0}:r);
  if(!now.moving&&step.act){const c=point(list);hand.classList.add('on','tap');hand.style.transform=`translate(${c.x}px,${c.y}px)`;}else if(!step.act)hand.classList.remove('on');
  dock(r);
 }
 const point=list=>{const e=list[list.length>1&&list[0].tagName!=='BUTTON'?0:0],r=e.getBoundingClientRect();return{x:Math.min(innerWidth-30,r.left+Math.min(r.width*.5,120)),y:Math.min(innerHeight-30,r.top+Math.min(r.height*.55,26))};};
 // The teaching window stands beside the marked place, never on it; without room it goes to the free half of the screen.
 function dock(r){
  const W=innerWidth,H=innerHeight,c=card.getBoundingClientRect(),g=16,w=c.width,k=c.height,fit=(v,max)=>Math.max(12,Math.min(v,max-12));let x,y;
  if(!r){x=(W-w)/2;y=Math.max(12,(H-k)/2.4);}
  else if(W<=640){x=8;y=(r.t+r.b)/2>H/2?8:H-k-8;}
  else if(H-r.b>=k+g+8){x=fit(r.l,W-w);y=r.b+g;}
  else if(W-r.r>=w+g+8){x=r.r+g;y=fit(r.t,H-k);}
  else if(r.l>=w+g+8){x=r.l-w-g;y=fit(r.t,H-k);}
  else if(r.t>=k+g+8){x=fit(r.l,W-w);y=r.t-k-g;}
  else{x=r.l+r.w/2>W/2?12:W-w-12;y=H-k-12;}
  card.style.left=Math.round(x)+'px';card.style.top=Math.round(y)+'px';
 }
 // Fixed parts of a window (its heading, the total of a quick order) must not hide the marked place.
 function bring(list,again){const e=whole(list[0]),r=box(list),pad=90;if(again||r.t<pad||r.b>innerHeight-pad||r.h>innerHeight)e.scrollIntoView({block:r.h>innerHeight*.7?'start':'center',inline:'nearest'});const b=box(list);if(b.t<8&&!e.closest('dialog'))scrollBy(0,b.t-100);}

 // The page may load something later or draw its board again, and the marked place slides away: then it is brought back, unless the person is scrolling.
 let scrolled=0;for(const type of['wheel','touchmove'])addEventListener(type,()=>{scrolled=Date.now();},{passive:true,capture:true});
 function hidden(list){const b=box(list);if(b.r<24||b.l>innerWidth-24||b.b<24||b.t>innerHeight-24)return true;const c=point(list),u=document.elementFromPoint(c.x,c.y);return!!u&&!root.contains(u)&&!list.some(e=>e.contains(u)||u.contains(e));}

 // ---- one step
 const button=(label,cb,cls)=>{const b=h('button',cls,label);b.type='button';b.addEventListener('click',cb);return b;};
 function draw(step){
  const n=now.steps.length,i=now.i,act=step.act,left=now.left;shown=lang+'|'+i+'|'+now.auto+'|'+now.paused+'|'+now.lost;
  const main=button(i===n-1&&!now.end?T('Finish','จบ'):T('Next','ไปต่อ')+' ▸',()=>next(),'aqt-main');main.dataset.k='next';
  const title=h('h2','',pair(step.t));title.id='aqt-title';
  const foot=h('div','aqt-foot');
  if(now.lost)foot.append(button(T('Skip this step','ข้ามขั้นนี้'),()=>next(),'aqt-main'),button(T('Start this lesson again','เริ่มบทนี้ใหม่'),()=>again(),'aqt-show'));
  else if(now.auto)foot.append(button(now.paused?T('Play on','เล่นต่อ')+' ▸':T('Pause','หยุดรอ'),()=>{now.paused=!now.paused;},'aqt-main'),button(T('Do it myself','ลองทำเอง'),()=>{now.auto=now.paused=false;now.turn=(now.turn||0)+1;},'aqt-show'));
  else{if(!act||act==='fill')foot.append(main);if(act&&!now.look)foot.append(button(T('Show me','ทำให้ดู'),()=>demo(step),'aqt-show'));const back=before();if(back>=0)foot.append(button('◂ '+T('Back','ย้อนกลับ'),()=>{now.i=back-1;next();},'aqt-quiet'));}
  foot.append(h('span','grow'),button(T('Later','ไว้ก่อน'),()=>leave(),'aqt-quiet'));
  const x=button('×',()=>leave(),'aqt-x');x.setAttribute('aria-label',T('Close the lesson','ปิดบทเรียน'));
  card.classList.toggle('aqt-paused',!!now.paused);card.classList.remove('aqt-end');
  const line=now.auto&&!now.lost&&left?h('div','aqt-line'):null;if(line)line.style.animationDuration=left+'ms';
  card.replaceChildren(h('div','aqt-top',h('span','',pair(now.title)+' · '+T('step ','ขั้นที่ ')+(i+1)+'/'+n),x),h('div','aqt-dots',...now.steps.map((_,k)=>h('i',k<=i?'on':''))),title,h('p','',now.lost?T('This place is not on the screen now, perhaps because a window was closed.','ไม่พบจุดนี้บนหน้าจอ อาจเป็นเพราะหน้าต่างถูกปิดไป'):pair(step.s)),...(!now.lost&&act&&!now.look&&!now.auto?[h('p','aqt-note',act==='fill'?T('Type it yourself, or press "Show me".','กรอกเองได้เลย หรือกด "ทำให้ดู"'):T('Press the marked place, or "Show me".','กดตรงกรอบสีส้มได้เลย หรือกด "ทำให้ดู"'))]:[]),line||'',foot);
 }
 // Back goes to the last step whose place is still on the screen and that does not go on by itself.
 function before(){for(let k=now.i-1;k>=0;k--){const s=now.steps[k];if((!s.act||s.act==='fill')&&find(s).length)return k;if(s.act&&s.act!=='fill')return-1;}return-1;}
 async function next(){
  const run=now;if(!run)return;run.i++;run.moving=run.lost=false;run.brought=run.brings=0;run.since=Date.now();run.turn=(run.turn||0)+1;run.left=0;at='';
  if(run.i>=run.steps.length)return finish();
  const step=run.steps[run.i];try{await step.pre?.();}catch{}if(now!==run||run.steps[run.i]!==step)return;
  if(run.look){let k=0;run.hold=true;while(!find(step).length&&k++<6)await nap(fast()?10:60);if(now!==run)return;run.hold=false;if(!find(step).length&&step.skip!==false){run.steps=run.steps.filter(s=>s!==step);run.i--;return next();}} // a page tour leaves out what this page does not show
  tick();if(run.auto)play(step,run.turn);
 }
 const readTime=step=>fast()?20:global.__read||Math.min(11000,Math.max(3200,1500+58*(pair(step.t)+pair(step.s)).length));
 async function pause(ms,ok){const end=()=>now===ok.run&&ok.run.turn===ok.turn&&ok.run.auto;let left=ms;while(left>0&&end()){await nap(fast()?4:100);if(!now?.paused)left-=100;}return end();}
 async function play(step,turn){
  const run=now,me={run,turn};run.left=readTime(step);shown='';let k=0;while(!find(step).length&&now===run&&k++<60)await nap(fast()?10:100);
  if(!await pause(run.left,me))return;if(!step.act)return next();
  await demo(step);k=0;while(now===run&&run.turn===turn&&!met(step)&&k++<80)await nap(fast()?10:100);
  if(now===run&&run.turn===turn&&run.auto&&step.act==='fill'){await pause(700,me);if(now===run&&run.turn===turn)next();}
 }

 // ---- the hand does it
 async function reach(e){const c=point([e]);hand.classList.remove('tap');hand.classList.add('on');hand.style.transform=`translate(${c.x}px,${c.y}px)`;await nap(calm()?0:800);}
 async function hit(){hand.classList.remove('hit');void hand.offsetWidth;hand.classList.add('hit');await nap(calm()?0:330);hand.classList.remove('hit');}
 const tell=(e,type)=>e.dispatchEvent(new Event(type,{bubbles:true}));
 const set=(e,v)=>{const p=e.tagName==='SELECT'?HTMLSelectElement:e.tagName==='TEXTAREA'?HTMLTextAreaElement:HTMLInputElement;Object.getOwnPropertyDescriptor(p.prototype,'value').set.call(e,v);};
 const does={
  async click(e){if(!e)throw Error('nothing to press');e.scrollIntoView({block:'nearest'});await reach(e);await hit();e.click();},
  async type(e,v){if(!e)throw Error('no field');e.scrollIntoView({block:'nearest'});await reach(e);await hit();e.focus();if(e.tagName==='SELECT'||/^(date|time|datetime-local|number)$/.test(e.type)||calm()){set(e,v);tell(e,'input');}else for(let k=1;k<=v.length;k++){set(e,v.slice(0,k));tell(e,'input');await nap(Math.min(55,1100/v.length));}tell(e,'change');},
  async choose(e,re){const o=[...e.options].find(o=>re instanceof RegExp?re.test(o.text):o.value===re||o.text.trim()===re);if(!o)throw Error('no such choice');await does.type(e,o.value);},nap};
 async function demo(step){
  const run=now;if(!run||run.moving)return;const list=find(step);if(!list.length)return;run.moving=true;
  try{if(step.go)await step.go(does,list);else if(step.act==='click')await does.click(list[0]);else if(step.act==='choose')await does.choose(list[0],step.value);else await does.type(list[0],pair(step.value));}catch(e){if(now===run)run.lost=true;global.console?.warn('lesson step:',e.message);}
  finally{if(now===run)run.moving=false;}
 }

 // ---- the watch: ten times a second, where is the marked place, and has the step been done
 function tick(){
  const run=now;if(!run||run.hold)return;const host=topWindow()||document.body;if(root.parentNode!==host)host.append(root);
  const step=run.steps[run.i];if(!step)return;const list=find(step),wait=Date.now()-run.since;
  if(list.length){if(run.lost){run.lost=false;}if(at!==String(run.i)){at=String(run.i);bring(list);if(!run.auto){const f=list[0];if(step.act==='fill'&&/^(INPUT|TEXTAREA)$/.test(f.tagName))f.focus({preventScroll:true});else if(!step.act)card.focus({preventScroll:true});}}}
  else if(step.at&&!run.moving&&wait>(fast()?1500:6000)&&!met(step))run.lost=true;
  if(shown!==lang+'|'+run.i+'|'+run.auto+'|'+run.paused+'|'+run.lost)draw(step);
  place(list,step);
  if(list.length&&!run.moving&&!step.free&&run.brings<6&&Date.now()-Math.max(run.since,run.brought+300,scrolled+700)>500&&hidden(list)){run.brings++;run.brought=Date.now();bring(list,true);place(list,step);}
  const go=card.querySelector('[data-k=next]');if(go)go.disabled=step.act==='fill'&&!met(step);
  for(const b of card.querySelectorAll('button:not([data-k=next])'))b.disabled=run.moving&&b.classList.contains('aqt-show'); // a window that saves switches all its buttons off, also these
  if(step.act&&step.act!=='fill'&&!run.look&&!run.moving&&met(step)){if(!run.met)run.met=Date.now();else if(Date.now()-run.met>(fast()?0:320)){run.met=0;next();}}else run.met=0;
 }
 // Enter in a field goes on with the lesson instead of saving a half-filled form; Esc leaves the lesson, not the window.
 document.addEventListener('keydown',e=>{const run=now;if(!run)return;if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();leave();}
  else if(e.key==='Enter'&&!root.contains(e.target)&&run.steps[run.i]?.act==='fill'&&e.target.tagName!=='TEXTAREA'){e.preventDefault();e.stopImmediatePropagation();if(met(run.steps[run.i]))next();}},true);

 // ---- begin, leave, finish
 function begin(o){stop();build();now={auto:false,paused:false,look:false,i:-1,...o,steps:o.steps.filter(s=>!s.when||s.when()).map(s=>o.look?{at:s.at,t:s.t,s:s.s}:s)};document.documentElement.classList.add('aqt-on');clearInterval(timer);timer=setInterval(tick,fast()?15:100);return next();}
 function stop(){const was=now;now=null;clearInterval(timer);root?.remove();shown=at='';document.documentElement.classList.remove('aqt-on');hand?.classList.remove('on','tap','hit');return was;}
 function leave(){const was=stop();if(was)hint();}
 function hint(){const b=$('v4-help-button');if(!b||calm())return;b.animate([{transform:'scale(1)'},{transform:'scale(1.14)'},{transform:'scale(1)'}],{duration:480,iterations:3});}
 async function run(id,{auto=false}={}){const l=lesson(id);if(!l)return;if(!practice){beside(address(id,auto));return;}
  stop();for(const d of document.querySelectorAll('dialog[open]'))d.close();closeDrawer();await l.before?.();for(let k=0;k<40&&!document.querySelector('#view')?.childElementCount;k++)await nap(50);
  return begin({kind:'lesson',id,title:l.t,steps:l.steps,end:l.end,auto});}
 function again(){const o=now;if(!o)return;if(o.kind==='lesson')return run(o.id,{auto:o.auto});const{steps,...rest}=o;begin({...rest,steps:o.all});}
 // From the real CRM the practice ground opens in its own tab, so that nothing that is being written there gets lost.
 const beside=url=>{const w=window.open(url,url.startsWith('practice.html#bulk-mail')?'_blank':'aq_practice');if(w)w.focus();else if(url.startsWith('practice.html#bulk-mail'))alert(T('Allow a new tab to start the practice lesson.','อนุญาตให้เปิดแท็บใหม่เพื่อเริ่มบทฝึก'));else location.href=url;};
 const address=(id,auto)=>{try{localStorage.setItem(LANG,lang);}catch{}return'practice.html#'+id+(auto?'!play':'');};
 function finish(){
  const o=now;if(!o)return;clearInterval(timer);if(o.kind==='lesson')keep({done:{...load().done,[o.id]:today()}});
  const all=lessons(),k=all.findIndex(l=>l.id===o.id),follow=o.kind==='lesson'?all.slice(k+1).find(l=>!load().done[l.id])||all.find(l=>!load().done[l.id]):lesson(o.lesson);
  const host=topWindow()||document.body;if(root.parentNode!==host)host.append(root);
  const title=h('h2','',o.kind==='lesson'?T('Done: ','จบบท: ')+pair(o.title):T('That is this page.','เท่านี้ครับสำหรับหน้านี้'));title.id='aqt-title';
  const go=(label,cb,cls)=>button(label,()=>{stop();cb?.();},cls),done=all.filter(l=>load().done[l.id]).length;
  card.classList.add('aqt-end');card.replaceChildren(h('div','aqt-big',o.kind==='lesson'?'🎉':'👍'),title,h('p','',o.kind==='lesson'?pair(o.end):T('Press "Teach me" at the top whenever you want to see it again.','อยากดูอีกเมื่อไร กด "สอนหน้านี้" ด้านบนได้ทุกเมื่อ')),...(o.kind==='lesson'?[h('p','aqt-note',T('Finished ','เรียนจบแล้ว ')+done+' / '+all.length+T(' lessons',' บท'))]:[]),
   h('div','aqt-foot',follow?go((o.kind==='lesson'?T('Next lesson: ','บทต่อไป: '):T('Try it with example customers: ','ลองทำกับลูกค้าตัวอย่าง: '))+pair(follow.t)+' ▸',()=>run(follow.id,{auto:o.auto&&o.kind==='lesson'}),'aqt-main'):null,o.kind==='lesson'?go(T('Once more','ทำอีกครั้ง'),()=>run(o.id,{auto:o.auto}),'aqt-show'):null,o.guide&&global.AQLessons.guide?go(T('Read the guide','อ่านคู่มือ'),()=>read(o.guide),'aqt-show'):null,go(o.kind==='lesson'?T('All lessons','บทเรียนทั้งหมด'):T('Close','ปิด'),()=>{if(o.kind==='lesson'){for(const d of document.querySelectorAll('dialog[open]'))d.close();global.go('help');}},'aqt-quiet')));
  now={...o,steps:[],i:0,over:true};shown='';place([],{});card.focus({preventScroll:true});
 }

 // ---- "Teach me this page" and "Teach me this window": on every page, at any time
 // Pressed while the page is still loading: wait for the first place of the tour (at most ten seconds), or there would be nothing to point at. Some pages draw nothing at all until their data are there (four seconds).
 let waiting=false;
 async function page(){
  if(current==='bulk-mail' && global.AQBulkGuide)return global.AQBulkGuide.open();
  const p=global.AQLessons.pages[current];if(!p){if(current==='help')return $('aqt-lessons')?.scrollIntoView({behavior:'smooth'});return global.go('help');}if(waiting)return;closeDrawer();
  const here=current,b=$('v4-help-button'),first=p.steps.find(s=>!s.when||s.when()),t=Date.now(),any=()=>p.steps.some(s=>(!s.when||s.when())&&find(s).length),busy=()=>!(first&&find(first).length)&&(document.querySelector('#view .loading')||!any()&&Date.now()-t<4000);
  if(busy()){waiting=true;if(b)b.textContent='? '+T('Waiting for the page…','รอหน้าโหลดสักครู่…');try{while(current===here&&busy()&&Date.now()-t<10000)await nap(100);}finally{waiting=false;helpButton();}if(current!==here)return;}
  begin({kind:'page',look:true,title:p.t,steps:p.steps,all:p.steps,lesson:p.lesson,guide:p.guide});}
 function helpButton(){let b=$('v4-help-button');if(!b){b=btn('',()=>page());b.id='v4-help-button';document.querySelector('.top-actions')?.prepend(b);}b.textContent='? '+T('Teach me this page','สอนหน้านี้');for(const w of document.querySelectorAll('.aqt-win'))w.textContent='? '+T('Teach me','สอนหน้าต่างนี้');if(document.querySelector('.aqt-hello'))hello();}
 function windowButton(d){
  if(!d.open||d.querySelector('.aqt-win'))return;const w=global.AQLessons.windows.find(w=>{try{return w.is(d);}catch{return false;}}),head=d.querySelector('.modal-title');if(!w||!head)return;
  const b=btn('? '+T('Teach me','สอนหน้าต่างนี้'),()=>begin({kind:'page',look:true,title:w.t,steps:w.steps(),all:w.steps(),lesson:w.lesson,guide:w.guide}),'btn aqt-win'),close=head.querySelector(':scope>button');if(close)close.before(b);else head.append(b);}
 new MutationObserver(()=>{for(const d of document.querySelectorAll('dialog[open]'))windowButton(d);}).observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['open']});

 // ---- the page "Lessons and guide"
 function help(out){
  const p=load(),all=lessons(),done=all.filter(l=>p.done[l.id]).length,track=h('div','aqt-track',h('i',''));track.firstChild.style.width=Math.round(done/all.length*100)+'%';
  const one=(l,k)=>h('article','aqt-lesson'+(p.done[l.id]?' done':''),h('h3','',h('span','aqt-num',p.done[l.id]?'✓':String(k+1)),pair(l.t)),h('p','muted small',pair(l.d)),h('div','chips',btn(p.done[l.id]?T('Once more','ทำอีกครั้ง'):T('Start','เริ่มฝึก'),()=>run(l.id),'btn primary'),btn('▶ '+T('Show me','เล่นให้ดู'),()=>run(l.id,{auto:true}))));
  const list=h('section','panel',h('div','between',h('h2','',T('Learn by doing','ฝึกทำทีละขั้น')),h('strong','',done+' / '+all.length)),h('p','muted',practice?T('Every lesson takes one to two minutes and starts with the same example customers.','บทละ 1-2 นาที ทุกบทเริ่มจากลูกค้าตัวอย่างชุดเดิม'):T('Every lesson takes one to two minutes. You practise on the real screens with example customers: press and save as you like, nothing reaches the real CRM.','บทละ 1-2 นาที ฝึกบนหน้าจอจริงแต่เป็นลูกค้าตัวอย่าง กดและบันทึกได้เต็มที่ ไม่มีอะไรเข้าระบบจริง')),track,...global.AQLessons.groups.map(([name,ids])=>h('div','',h('h3','',pair(name)),h('div','aqt-lessons',...ids.map(id=>one(lesson(id),all.findIndex(l=>l.id===id)))))));list.id='aqt-lessons';
  const chapters=h('nav','aqt-chapters'),text=h('div',''),look=h('input',''),guide=h('section','panel',h('h2','',T('Picture guide','คู่มือภาพ')),h('p','muted',T('Every step with pictures. Choose a topic or type what you are looking for.','ทุกขั้นตอนพร้อมภาพ เลือกเรื่องที่ต้องการ หรือพิมพ์คำที่อยากหา')),h('div','aqt-read',h('div','',look,chapters),text));
  guide.id='aqt-guide';guide.hidden=!global.AQLessons.guide;chapters.setAttribute('aria-label',T('Chapters','หัวข้อ'));look.type='search';look.className='aqt-find';look.placeholder=T('Search the guide','ค้นหา เช่น มัดจำ VAT PDF');look.setAttribute('aria-label',look.placeholder);
  out.replaceChildren(head('Lessons and guide','บทเรียนและคู่มือ','Learn it alone, as often as you like.','เรียนเองได้ กี่รอบก็ได้','HELP','ช่วยสอน'),list,guide);
  if(global.AQLessons.guide)void book().then(raw=>{const g=lang==='en'?raw.map(c=>c.en?{...c,...c.en}:c):raw;
    const top=()=>guide.scrollIntoView({block:'start'}),words=c=>(c.t+' '+c.html.replace(/<[^>]+>/g,' ')).toLowerCase(),
    show=(id,jump=true)=>{const k=g.findIndex(x=>x.id===id),c=g[k];if(!c)return;for(const b of chapters.querySelectorAll('button')){b.classList.toggle('active',b.dataset.id===id);if(b.dataset.id===id)b.setAttribute('aria-current','true');else b.removeAttribute('aria-current');}
     const on=chapters.querySelector('.active');if(on)chapters.scrollTop=on.offsetTop-chapters.clientHeight/2;
     const body=h('article','aqt-guide');body.innerHTML=c.html;if(c.id==='bulk-mail')global.AQBulkGuide?.link(body);body.addEventListener('click',e=>{const a=e.target.closest('[data-guide]');if(a){e.preventDefault();show(a.dataset.guide);return;}if(e.target.matches('.side .pic'))e.target.classList.toggle('big');});
     const l=c.lesson&&lesson(c.lesson),after=g[k+1];text.replaceChildren(body,h('div','chips aqt-after',l?btn(T('Try it with example customers','ลองทำกับลูกค้าตัวอย่าง'),()=>run(l.id),'btn primary'):null,after?btn(T('Next: ','เรื่องถัดไป: ')+after.t+' ▸',()=>show(after.id)):null));if(jump)top();},
    fill=q=>{const hit=g.filter(c=>!q||words(c).includes(q));chapters.replaceChildren(...[...new Set(hit.map(c=>c.g))].flatMap(name=>[h('h3','',name),...hit.filter(c=>c.g===name).map(c=>{const b=h('button','',c.t);b.type='button';b.dataset.id=c.id;b.addEventListener('click',()=>show(c.id));return b;})]),...(hit.length?[]:[h('p','muted',T('Nothing found. Try a shorter word.','ไม่พบ ลองพิมพ์คำที่สั้นลง'))]));};
    look.addEventListener('input',()=>fill(look.value.trim().toLowerCase()));fill('');const id=wanted;wanted='';show(id||g[0].id,!!id);
   },()=>{chapters.replaceChildren(h('p','muted',T('The guide could not be loaded. Reload the page.','โหลดคู่มือไม่ได้ ลองโหลดหน้าใหม่')));});
 }
 let wanted='',loading=null;
 function book(){return loading=loading||new Promise((ok,no)=>{const s=h('script','');s.src=global.AQLessons.guide;s.onload=()=>ok(global.AQBulkGuide?.chapters(global.AQGuide) || global.AQGuide);s.onerror=()=>{loading=null;no();};document.head.append(s);});}
 function read(id){const open=document.querySelectorAll('dialog[open]');if(open.length&&!practice)return beside(address('read-'+id));for(const d of open)d.close();wanted=id;global.go('help');}

 // ---- first sign-in: one small card in the corner. "Later" asks again another day, the cross never again; the button at the top stays.
 function hello(){
  const p=load(),all=lessons();if(practice||p.hello==='no'||p.hello===today()||all.some(l=>p.done[l.id])||(p.asked||0)>=4)return;document.querySelector('.aqt-hello')?.remove();build();
  const away=v=>{keep({hello:v,asked:(p.asked||0)+1});box.remove();},x=button('×',()=>away('no'),'aqt-x'),box=h('div','aqt-hello aqt-card');x.setAttribute('aria-label',T('Close','ปิด'));box.setAttribute('role','region');box.setAttribute('aria-label',T('Welcome','ต้อนรับ'));
  box.append(h('div','aqt-top',h('span','',T('Welcome','ยินดีต้อนรับ')),x),h('h2','',T('First time here?','ใช้ CRM นี้ครั้งแรกใช่ไหม?')),h('p','',T('Short lessons show you where to press, one to two minutes each. You practise with example customers.','มีบทเรียนสั้น ๆ ชี้ให้ทีละปุ่มว่ากดตรงไหน บทละ 1-2 นาที ฝึกกับลูกค้าตัวอย่าง ไม่กระทบของจริง')),h('div','aqt-foot',button(T('Start','เริ่มเรียน')+' ▸',()=>{away(today());run(all[0].id);},'aqt-main'),button(T('Later','ไว้ก่อน'),()=>{away(today());hint();},'aqt-quiet')));document.body.append(box);
 }
 function bar(){
  let b=document.querySelector('.aqt-bar');if(!b){b=h('div','aqt-bar');document.querySelector('#cloud-shell>main').prepend(b);}
  b.replaceChildren(h('span','',T('Practice ground: example customers and prices. Press and save as you like, nothing reaches the real CRM.','สนามซ้อม: ลูกค้าและราคาเป็นตัวอย่าง กดและบันทึกได้เต็มที่ ไม่มีอะไรเข้าระบบจริง')),btn(T('All lessons','บทเรียนทั้งหมด'),()=>{stop();for(const d of document.querySelectorAll('dialog[open]'))d.close();global.go('help');}),btn(T('Back to the real CRM','กลับ CRM จริง'),()=>{if(global.opener)global.close();setTimeout(()=>{location.href='index.html';},200);}));
 }
 async function start(){
  if(!practice){hello();return;}
  if(AQPractice.lang!==lang){lang=AQPractice.lang;nav();render();}bar();helpButton();
  for(const k of['th','en'])$(k).addEventListener('click',()=>{try{localStorage.setItem(LANG,lang);}catch{}bar();});
  await route();addEventListener('hashchange',route);
 }
 async function route(){const[id,play]=location.hash.slice(1).split('!');if(lesson(id))return run(id,{auto:play==='play'});stop();if(id.startsWith('read-'))read(id.slice(5));else global.go('help');}
 addEventListener('storage',e=>{if(e.key===KEY&&typeof current!=='undefined'&&current==='help'&&!now)global.render?.();});
 global.AQTour=Object.freeze({start,stop,button:helpButton,help,page,read,run,practice,get now(){return now;},does});
})(window);
