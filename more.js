'use strict';
// Small things of 4.8.0: the scroll bar above the deal board, and searching with the English names that the page shows.
const AQMore=(()=>{
 function rail(lanes){ // the same position as the board below it, whichever of the two is moved
  const inner=h('div',''),bar=h('div','v4-rail',inner);bar.setAttribute('aria-hidden','true');bar.hidden=true;
  const size=()=>{if(!lanes.isConnected)return;inner.style.width=lanes.scrollWidth+'px';bar.hidden=lanes.scrollWidth<=lanes.clientWidth+1;};
  bar.addEventListener('scroll',()=>{if(Math.abs(lanes.scrollLeft-bar.scrollLeft)>1)lanes.scrollLeft=bar.scrollLeft;});lanes.addEventListener('scroll',()=>{if(Math.abs(bar.scrollLeft-lanes.scrollLeft)>1)bar.scrollLeft=lanes.scrollLeft;});
  new ResizeObserver(size).observe(lanes);setTimeout(size,0);return bar;
 }
 const hit=r=>!!(r?.total||r?.items?.length);let off=false;const latin=s=>/[a-z]{3}/i.test(s||'')&&!/[\u0e00-\u0e7f]/.test(s);
 // Nothing found for an English word: ask for the Thai words behind it and look once more with those.
 async function find(q,look){
  const first=await look(q);if(hit(first)||off||!latin(q)||!AQAuth.englishFind)return first;let names=[];
  try{names=(await AQAuth.englishFind('find',{q:String(q).trim().slice(0,80)})).names||[];}catch(e){if(e?.notInstalled)off=true;return first;}
  for(const x of names){const r=await look(x);if(hit(r))return r;}
  return names.length?look(q):first;
 }
 return Object.freeze({rail,find});
})();
