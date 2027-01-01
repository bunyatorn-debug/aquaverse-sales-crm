'use strict';
/* Look 4.4.0: small helpers for the design. No text and no data of its own. */
const AQLook=(()=>{
 const initials=name=>String(name||'').replace(/\(.*?\)/g,' ').trim().split(/\s+/).filter(x=>/^[A-Za-z\u0E01-\u0E2E\u0E40-\u0E44]/.test(x)).slice(0,2).map(x=>(x.match(/[A-Za-z\u0E01-\u0E2E]/)||[''])[0].toUpperCase()).join('');
 // the circle with the first letters; they are drawn by the style sheet, so the words on the page stay the same
 function face(name){const s=document.createElement('span'),i=initials(name);s.className='face';s.setAttribute('aria-hidden','true');if(!i){s.hidden=true;return s;}s.dataset.initials=i;s.dataset.tone=String([...String(name)].reduce((a,c)=>a+c.charCodeAt(0),0)%4);return s;}
 const tone=(label,i)=>/\bwon\b/i.test(label)?'won':/\blost\b/i.test(label)?'lost':/\bhold\b|incomplete/i.test(label)?'hold':'s'+(i%7);
 // on a phone the menu is a line at the bottom: bring the open page into it
 function menu(nav){const a=nav.querySelector('.active');if(a&&nav.scrollWidth>nav.clientWidth+4)nav.scrollLeft=Math.max(0,a.offsetLeft-nav.offsetLeft-(nav.clientWidth-a.offsetWidth)/2);}
 return Object.freeze({initials,face,tone,menu});
})();
