'use strict';
/* Practice ground. practice.html loads this file INSTEAD of cloud_auth.js, so the real CRM screens talk to the small stand-in below.
   Every customer, price and quotation here is invented and lives in the memory of this tab only: a reload starts from the beginning.
   Nothing can leave the page: practice.html forbids every connection (connect-src 'none'), and the browser storage of the real CRM is out of reach. */
const AQPractice=(()=>{
 const LEARN='aq_learn_v1',LANG='aq_learn_lang',real=(()=>{try{return window.localStorage;}catch{return null;}})(),mem=new Map(),own=k=>k===LEARN||k===LANG;
 // Only the learning progress and the language reach the real storage. The session, the view and the remembered choices of the real CRM are neither read nor written.
 const store={getItem:k=>own(k)?(()=>{try{return real?.getItem(k)??null;}catch{return null;}})():mem.has(k)?mem.get(k):null,setItem:(k,v)=>{if(own(k)){try{real?.setItem(k,String(v));}catch{}}else mem.set(k,String(v));},removeItem:k=>{if(!own(k))mem.delete(k);},clear:()=>mem.clear(),key:i=>[...mem.keys()][i]??null,get length(){return mem.size;}};
 for(const k of['localStorage','sessionStorage'])Object.defineProperty(window,k,{value:store,configurable:true});
 const opened=[];
 // Pages that would open in the real CRM (Gmail, a file, Google Calendar) are only noted here; the tour explains what would happen.
 // A quotation made here must never pass for a real one: every page of a PDF gets this mark; the screen and the print view get theirs from tour.css.
 const toBlob=HTMLCanvasElement.prototype.toBlob;HTMLCanvasElement.prototype.toBlob=function(...args){const c=this.getContext('2d'),w=this.width,k=this.height;if(c){c.save();c.setTransform(1,0,0,1,0,0);c.textAlign='center';c.fillStyle='#c2410c';c.globalAlpha=.2;for(const y of [.2,.5,.8]){c.save();c.translate(w/2,k*y);c.rotate(-.35);c.font='700 '+w/11+'px "Leelawadee UI","Noto Sans Thai",Tahoma,sans-serif';c.fillText('ตัวอย่าง SAMPLE',0,0);c.font='700 '+w/26+'px "Leelawadee UI","Noto Sans Thai",Tahoma,sans-serif';c.fillText('ทำในสนามซ้อม ใช้ไม่ได้จริง',0,w/15);c.restore();}c.restore();}return toBlob.apply(this,args);};
 window.open=url=>{const say=u=>{if(u&&u!=='about:blank'){opened.push(String(u));window.dispatchEvent(new CustomEvent('aq-practice-open',{detail:String(u)}));}};say(url);return{opener:null,closed:false,close(){},focus(){},location:{replace:say,assign:say,set href(u){say(u);}},document:{title:'',body:{textContent:'',style:{},append(){}},write(){},close(){}}};};
 return{store,opened,manager:new URLSearchParams(location.search).get('role')==='manager',lang:store.getItem(LANG)||'th'};
})();
const AQAuth=(()=>{
 const uuid=()=>crypto.randomUUID(),clone=x=>x===undefined?x:JSON.parse(JSON.stringify(x)),pad=n=>String(n).padStart(2,'0');
 const id=(k,n)=>'00000000-0000-4000-8000-'+k+String(n).padStart(10,'0'),ME=id('aa',1),MATE=id('aa',2);
 const day=(n=0)=>{const d=new Date(Date.now()+7*3600e3+n*864e5);return d.getUTCFullYear()+'-'+pad(d.getUTCMonth()+1)+'-'+pad(d.getUTCDate());},at=(n=0,t='10:00')=>day(n)+'T'+t+':00+07:00',now=()=>new Date(Date.now()+7*3600e3).toISOString().slice(0,23)+'+07:00';
 const say=(en,th)=>Error(T(en,th)),missing=[],off=what=>missing.push(String(what||'')) && say('This part is not in the practice ground. Everything else works as in the real CRM.','ส่วนนี้ไม่มีในสนามซ้อม ส่วนอื่นใช้ได้เหมือน CRM จริง');
 const wait=()=>new Promise(r=>setTimeout(r,window.__fast?0:140));
 const manager=AQPractice.manager,profile={id:ME,role:manager?'manager':'sales',email:'practice@aquaverse.example',phone:'038-000-000',active:true,version:1,username:ME,signature:'',display_name:manager?'ผู้จัดการ (สนามซ้อม)':'คุณ (สนามซ้อม)',email_verified:true,email_company_approved:true};
 const staff=()=>[{role:profile.role,username:ME,display_name:profile.display_name},...(manager?[{role:'sales',username:MATE,display_name:'ฟ้า (ตัวอย่าง)'}]:[])];

 // ---- pipelines: the names of the real CRM; the numbers of the stages are invented
 const LINES=[
  ['65221851','B2B | Corporate','corporate',['Warm Lead','Hot Lead','Presentation & Quotation','Quote Internal approval','Quotation Sent','Quote sent / awaiting first payment','Confirmed deposit paid','+Closed won','-Closed lost','Hold']],
  ['68810941','B2B - Agent quotation','agent',['Inbound request','Information Incomplete','Create quote','Quote send to agent','Awaiting payment','+Closed won','-Closed lost']],
  ['2470683862','B2B | School','school',['Warm Lead','Presentation & Quotation','Quotation Sent','Confirmed deposit paid','+Closed Won','-Closed Lost']],
  ['66200270','B2B | Hotel partner Quotation','hotel',['Inbound request','Create quote','Quote send to hotel','+Closed won','-Closed lost']]];
 const pipelines=LINES.map(([pid,label,cat,stages],i)=>({id:pid,label,categories:[cat],display_order:i,stages:stages.map((s,k)=>({id:'practice-'+i+'-'+k,label:s.replace(/^[+-]/,''),stage_type:s[0]==='+'?'won':s[0]==='-'?'lost':'open',probability:s[0]==='+'?1:s[0]==='-'?0:Math.min(.9,.1+k*.12),display_order:k}))}));
 const pipe=p=>pipelines.find(x=>x.id===String(p)),stage=(p,s)=>pipe(p)?.stages.find(x=>x.id===String(s)||x.label===s);
 const categories=[['school','School','โรงเรียน'],['hotel','Hotel','โรงแรม'],['corporate','Corporate','องค์กร'],['agent','Travel Agent','เอเจนต์'],['other','Other','อื่น ๆ'],['uncategorized','Needs classification','รอจัดประเภท']].map(([a,b,c])=>({id:a,label_en:b,label_th:c}));

 // ---- items and prices, all invented
 const ITEMS=[['ตัวอย่าง | Adult Corporate (บัตรผู้ใหญ่)',1000,{65221851:40,2470683862:4}],['ตัวอย่าง | Child Corporate (บัตรเด็ก)',800,{65221851:18}],['ตัวอย่าง | Lunch buffet (อาหารกลางวัน)',300,{65221851:30,2470683862:20}],['ตัวอย่าง | Meeting room half day (ห้องประชุม)',5000,{65221851:12}],['ตัวอย่าง | Adult Agent (บัตรผู้ใหญ่)',900,{68810941:80,66200270:20}],['ตัวอย่าง | Child Agent (บัตรเด็ก)',700,{68810941:60,66200270:14}],['ตัวอย่าง | Student (บัตรนักเรียน)',500,{2470683862:40}]];

 // ---- companies and people, all invented
 const FIRMS=[
  ['C1','บริษัท ฟ้าใส (ตัวอย่าง) จำกัด','corporate','Chon Buri','038-111-111',[['คุณเมย์ (ตัวอย่าง)','may@fahsai.example','081-000-0001','HR Manager'],['คุณนัท (ตัวอย่าง)','nat@fahsai.example','081-000-0002','Procurement']]],
  ['C2','บริษัท มะพร้าวน้อย (ตัวอย่าง) จำกัด','corporate','Rayong','038-222-222',[['คุณปอ (ตัวอย่าง)','por@maprao.example','081-000-0003','Admin']]],
  ['C3','ฟ้าใส ทราเวล (ตัวอย่าง)','agent','Pattaya','038-333-333',[['คุณบีม (ตัวอย่าง)','beam@fahsai-travel.example','081-000-0004','Reservation']]],
  ['C4','โรงเรียนดาวทะเล (ตัวอย่าง)','school','Chon Buri','038-444-444',[['ครูแอม (ตัวอย่าง)','am@daotalay.example','081-000-0005','Teacher']]],
  ['C5','โรงแรมหาดทราย (ตัวอย่าง)','hotel','Pattaya','038-555-555',[['คุณจอย (ตัวอย่าง)','joy@hadsai.example','081-000-0006','Front office']]],
  ['C6','บริษัท ปะการัง (ตัวอย่าง) จำกัด','corporate','Bangkok','02-666-6666',[['คุณพลอย (ตัวอย่าง)','ploy@pakarang.example','081-000-0007','HR Manager']]]];
 const contacts=[],companies=FIRMS.map(([key,name,cat,city,phone,people])=>{for(const[n,mail,tel,job]of people)contacts.push({id:key+'-P'+(contacts.length+1),name:n,email:mail,owner:'',phone:tel,search:(n+' '+mail+' '+tel+' '+name).toLowerCase(),status:'',job_title:job,marketing:'',name_state:'CRM_NAME',company_key:key,personal_line:null,job_title_state:'NOT_EXPORTED',affiliation_state:'CRM_ASSOCIATION_NOT_REVERIFIED',personal_linkedin:null,email_field_present:true,outreach_permission:'NOT_GRANTED',phone_field_present:true});
  return{key,cat,mass:false,phone,scope:'crm',state:'NOT_RESEARCHED',search:(name+' '+phone+' '+city).toLowerCase(),source:'HubSpot CRM',pending:0,channels:[],proposal:null,crm:{city,owner:'',country:'Thailand',segment:cat,industry:'',company_name:name,research_hold:false,job_title_status:'NOT_EXPORTED',phone_field_present:true,associated_contact_count:people.length}};});
 const firm=k=>companies.find(c=>c.key===k),people=k=>contacts.filter(c=>c.company_key===k),bare=({cat,...c})=>c;

 // ---- the sales work of the example salesperson
 const DB={cases:[],deals:[],tasks:[],quotes:[],bookings:[],activities:[],notes:[],messages:[],moves:[],facts:{},files:{},drafts:[],old:[],talks:[]};let numbers=0,issuedNo=4,ready=false;
 const T0=()=>({version:1,created_at:now(),created_by:ME,updated_at:now()});
 function addCase(o){const c={id:uuid(),ref:null,name:'',next:'',email:'',owner:ME,phone:'',stage:'Lead',origin:'staff',address:'',company:'',refKind:null,followup:'',categories:[],contact_id:null,company_key:null,next_action:'',superseded_by:null,...T0(),...o};DB.cases.unshift(c);return c;}
 function addDeal(c,o){const d={id:uuid(),case_id:c.id,name:'',amount:0,guests:null,currency:'THB',visit_date:null,owner:c.owner,...T0(),...o};d.stage_id=stage(d.pipeline_id,d.stage_id).id;DB.deals.unshift(d);moved(d,null);return d;}
 function moved(d,from){DB.moves.unshift({id:uuid(),ts:now(),lead:d.case_id,actor:ME,detail:{},deal_id:d.id,changed_at:now(),changed_by:profile.display_name,stage_label:stage(d.pipeline_id,d.stage_id).label,new_stage_id:d.stage_id,old_stage_id:from,new_pipeline_id:d.pipeline_id,old_pipeline_id:from?d.pipeline_id:null});}
 const num=v=>Number(String(v??'').replace(/,/g,''))||0,details=o=>({agent:'',terms:'',comments:'',currency:'THB',end_time:'',event_date:'',group_size:'',start_time:'',event_title:'',sender_name:'',terms_style:'structured',valid_until:'',sender_email:'',sender_phone:'',document_title:'ใบเสนอราคา',signature_mode:'none',minimum_guarantee:'',...o});
 function price(q){const round=v=>Math.round((v+Number.EPSILON)*100)/100,lines=(q.lines||[]).map(l=>{const qty=num(l.qty),rate=num(l.rate),pct=num(l.discount_pct),gross=round(qty*rate),cut=round(gross*pct/100);return{...l,qty,rate,discount_pct:pct,gross_total:gross,line_discount:cut,line_total:round(gross-cut)};}),discount=num(q.discount),vat=q.vat===''||q.vat===null||q.vat===undefined?null:num(q.vat);
  return{lines,discount,vat,tax_mode:q.tax_mode,totals:{...crmQuoteTotals({lines,discount,vat,tax_mode:q.tax_mode}),currency:'THB'}};}
 function addQuote(c,o){const q={id:uuid(),lead:c.id,date:day(),address:c.address||'',recipient:c.company||c.name,external_ref:'',issued_at:null,issued_by:null,template_version:null,status:'Draft',...T0(),...o,...price(o)};q.details=details({sender_name:profile.display_name,sender_email:profile.email,sender_phone:profile.phone,...o.details});q.number=o.number||'INT-Q-'+String(++numbers).padStart(7,'0');DB.quotes.unshift(q);return q;}
 const TERMS='ตัวอย่างเงื่อนไข: ยืนยันจำนวนคนล่วงหน้า 7 วัน ชำระมัดจำก่อนวันเข้าชม';
 function seed(){
  const firmCase=(k,o={})=>{const f=firm(k),p=people(k)[0];return addCase({name:f.crm.company_name,company:f.crm.company_name,email:p.email,phone:p.phone,contact_id:p.id,ref:p.id,refKind:'contact',company_key:k,categories:[f.cat],...o});};
  const hotel=firmCase('C5'),school=firmCase('C4'),agent=firmCase('C3'),coco=firmCase('C2'),blue=firmCase('C1',{stage:'Quotation',address:'99 ถนนตัวอย่าง อ.บางละมุง จ.ชลบุรี'});
  const g=addDeal(hotel,{name:'หาดทราย (2AD) - '+day(-3),pipeline_id:'66200270',stage_id:'Closed won',amount:1800,guests:2,visit_date:day(-3)});
  addDeal(school,{name:'ดาวทะเล ทัศนศึกษา ป.5',pipeline_id:'2470683862',stage_id:'Warm Lead',amount:60000,guests:120,visit_date:day(40)});
  const a=addDeal(agent,{name:'ฟ้าใส ทราเวล (2AD+1CHD) - '+day(1),pipeline_id:'68810941',stage_id:'Closed won',amount:2500,guests:3,visit_date:day(1)});
  const m=addDeal(coco,{name:'มะพร้าวน้อย Team building 40 ท่าน',pipeline_id:'65221851',stage_id:'Hot Lead',amount:40000,guests:40,visit_date:day(21)});
  const b=addDeal(blue,{name:'ฟ้าใส Outing พนักงาน 80 ท่าน',pipeline_id:'65221851',stage_id:'Presentation & Quotation',amount:104000,guests:80,visit_date:day(28)});
  addQuote(agent,{deal_id:a.id,number:'AQ-Q-EX-0000001',external_ref:'AQ-Q-EX-0000001',status:'Accepted',date:day(-6),issued_at:at(-6),issued_by:ME,template_version:'aquaverse-hubspot-v1',created_at:at(-6),tax_mode:'net_as_quoted',vat:null,discount:0,lines:[{description:ITEMS[4][0],qty:2,rate:900},{description:ITEMS[5][0],qty:1,rate:700}],details:{agent:agent.company,event_date:day(1),group_size:'3',terms:TERMS}});
  addQuote(hotel,{deal_id:g.id,number:'AQ-Q-EX-0000002',external_ref:'AQ-Q-EX-0000002',status:'Accepted',date:day(-5),issued_at:at(-5),issued_by:ME,template_version:'aquaverse-hubspot-v1',created_at:at(-5),tax_mode:'net_as_quoted',vat:null,discount:0,lines:[{description:ITEMS[4][0],qty:2,rate:900}],details:{event_date:day(-3),group_size:'2',terms:TERMS}});
  addQuote(blue,{deal_id:b.id,number:'AQ-Q-EX-0000003',external_ref:'AQ-Q-EX-0000003',status:'Pending',date:day(-3),issued_at:at(-3),issued_by:ME,template_version:'aquaverse-hubspot-v1',created_at:at(-3),tax_mode:'net_as_quoted',vat:null,discount:0,lines:[{description:ITEMS[0][0],qty:80,rate:1000},{description:ITEMS[2][0],qty:80,rate:300}],details:{event_title:b.name,event_date:b.visit_date,group_size:'80',terms:TERMS}});
  const task=(c,d,title,due,o={})=>DB.tasks.push({id:uuid(),lead:c.id,deal_id:d.id,owner:ME,title,due_at:due,status:'open',priority:'normal',...T0(),...o});
  task(coco,m,'โทรถามจำนวนคนและเมนูอาหาร',at(-1));task(blue,b,'โทรถามผลใบเสนอราคา',at(0,'16:00'));task(school,DB.deals.find(d=>d.case_id===school.id),'ส่งโปรแกรมทัศนศึกษาให้ครูแอม',at(5));
  DB.activities.push({id:uuid(),lead:blue.id,deal_id:b.id,channel:'phone',direction:'outbound',outcome:'contacted',happened_at:at(-2,'15:30'),responsible_id:ME,text:'คุณเมย์ขอดูเมนูอาหารก่อนตัดสินใจ',actor_id:ME,created_by:ME,created_at:at(-2,'15:32'),voided_at:null,version:1});
  DB.bookings.push({id:uuid(),date:day(1),lead:agent.id,size:3,time:'10:00',owner:ME,quote:DB.quotes.find(q=>q.deal_id===a.id).id,status:'Confirmed',deal_id:a.id,package:'Day pass',payment:'Unpaid',...T0()});
  DB.bookings.push({id:uuid(),date:day(-3),lead:hotel.id,size:2,time:'11:00',owner:ME,quote:DB.quotes.find(q=>q.deal_id===g.id).id,status:'Confirmed',deal_id:g.id,package:'Day pass',payment:'Unpaid',...T0()});
  const talk=(c,o,lines)=>DB.talks.push({id:uuid(),version:1,lead:c.id,status:'open',unread:false,company_key:c.company_key,customer_name:c.company,assigned_to:ME,historical:false,last_message_at:lines.at(-1)[1],...o,messages:lines.map(([side,when,sender,to,body,subject])=>({id:uuid(),direction:side,received_at:when,sender,recipients:[to],subject:subject||'',body,kind:'text',state:side==='outbound'?'accepted':'',attachments:[]}))});
  talk(blue,{subject:'Re: ใบเสนอราคา Outing 80 ท่าน',channel:'email',origin:'email',source:'Gmail',unread:true},[['outbound',at(-3,'11:05'),profile.email,blue.email,'เรียนคุณเมย์\n\nแนบใบเสนอราคา Outing 80 ท่านมาให้พิจารณาครับ/ค่ะ','ใบเสนอราคา Outing 80 ท่าน'],['inbound',at(-1,'14:20'),blue.email,profile.email,'ขอบคุณค่ะ ขอปรับเมนูอาหารกลางวันเป็นฮาลาล 5 ท่านได้ไหมคะ\n\nคุณเมย์ (ตัวอย่าง)','Re: ใบเสนอราคา Outing 80 ท่าน']]);
  talk(agent,{subject:'คุณบีม (ตัวอย่าง)',channel:'line',origin:'line',source:'LINE'},[['inbound',at(-2,'09:40'),'คุณบีม (ตัวอย่าง)','Aquaverse','พรุ่งนี้มีลูกค้า 3 ท่าน ขอใบเสนอราคาด้วยค่ะ']]);
  DB.facts[b.id]={deposit:20000,event_type:'company_outing',lost_reason:'',lost_detail:'',version:1,updated_at:at(-2),updated_by:profile.display_name};
  const old=(type,title,when,o={})=>DB.old.push({id:uuid(),title,amount:null,run_id:id('cc',1),archived:false,coverage:{normalized:true,source_archived:true},currency:null,event_at:when,stage_id:null,read_only:true,source_id:'practice',historical:true,updated_at:when,contact_ids:['C1-P1'],object_type:type,pipeline_id:null,stage_label:'',company_keys:['C1'],source_owner:'ฟ้า (ตัวอย่าง)',source_account:'practice',source_owner_id:null,source_created_at:when,source_updated_at:when,...o});
  old('deals','ฟ้าใส Outing ปีที่แล้ว 60 ท่าน',at(-290),{amount:60000,currency:'THB',stage_label:'Closed won'});old('emails','ขอใบเสนอราคา Outing พนักงาน 60 ท่าน',at(-310),{body:'สวัสดีค่ะ\n\nบริษัทฟ้าใสสนใจจัด Outing พนักงาน 60 ท่าน ขอใบเสนอราคาพร้อมอาหารกลางวันด้วยค่ะ\n\nคุณเมย์ (ตัวอย่าง)'});old('calls','โทรยืนยันจำนวนคนก่อนวันงาน',at(-295),{body:'ลูกค้ายืนยัน 60 ท่าน ขออาหารฮาลาล 5 ที่'});
 }

 // ---- answers in the shape the pages expect
 const page=(rows,b,size=25)=>{const s=Number(b?.page_size)||size,n=Math.max(1,Math.ceil(rows.length/s)),p=Math.min(Math.max(1,Number(b?.page)||1),n);return{page:p,items:clone(rows.slice((p-1)*s,p*s)),pages:n,total:rows.length,page_size:s};};
 const low=s=>String(s??'').toLowerCase().trim(),caseOf=i=>DB.cases.find(c=>c.id===i),name=o=>staff().find(s=>s.username===o)?.display_name||'';
 const full=d=>{const c=caseOf(d.case_id)||{},s=stage(d.pipeline_id,d.stage_id);return{...c,...d,stage:c.stage,case_version:c.version,sales_version:1,owner_name:name(d.owner),stage_label:s.label,stage_type:s.stage_type,pipeline_label:pipe(d.pipeline_id).label};};
 const inside=(v,f)=>(!f.date_from||String(v||'')>=f.date_from)&&(!f.date_to||!!v&&String(v)<=f.date_to);
 const dealRows=(f={})=>DB.deals.map(full).filter(d=>(!f.q||low([d.name,d.company,d.email].join(' ')).includes(low(f.q)))&&(!f.pipeline_id||d.pipeline_id===String(f.pipeline_id))&&(!f.stage_id||d.stage_id===String(f.stage_id))&&(!f.owner||d.owner===f.owner)&&(!f.categories?.length||f.categories.some(c=>d.categories.includes(c)))&&inside(d.visit_date,f)&&(!f.company_key||d.company_key===f.company_key));
 const sums=rows=>rows.length?[{amount:rows.reduce((s,d)=>s+num(d.amount),0),currency:'THB'}]:[];
 function deals(b){const f=b.filters||{},rows=dealRows(f),all=dealRows({...f,stage_id:''}),count={};for(const d of all)count[d.stage_id]=(count[d.stage_id]||0)+1;return{...page(rows,b),stage_counts:Object.entries(count).map(([stage_id,n])=>({stage_id,count:n})),source_status:'PRACTICE',values_by_currency:sums(rows)};}
 const taskOut=t=>({...t,case_name:caseOf(t.lead)?.name||'',owner_name:name(t.owner)});
 function tasks(b){const f=b.filters||{},today=day();return page(DB.tasks.filter(t=>(!f.status||t.status===f.status)&&(!f.q||low(t.title+' '+caseOf(t.lead)?.name).includes(low(f.q)))&&(!f.owner||t.owner===f.owner)&&(f.due!=='overdue'||t.due_at.slice(0,10)<today)&&(f.due!=='today'||t.due_at.slice(0,10)===today)&&(f.due!=='upcoming'||t.due_at.slice(0,10)>today)&&inside(t.due_at.slice(0,10),f)).sort((x,y)=>x.due_at.localeCompare(y.due_at)).map(taskOut),b);}
 function directory(b){const words=low(b.q).split(/\s+/).filter(Boolean),hit=s=>words.every(w=>s.includes(w)),cats=b.categories||[];
  const rows=companies.map(c=>{const mine=people(c.key),match=mine.filter(p=>hit(p.search));return{c,mine,match,ok:(!words.length||hit(c.search)||match.length>0)&&(!cats.length||cats.includes(c.cat))};}).filter(x=>x.ok),out=page(rows.map(({c,mine,match})=>({company:bare(c),contacts:(match.length?match:mine).slice(0,3),preview_count:mine.length,recommendation:null,matching_contacts:match.length||mine.length})),b);
  return{mode:'directory',sort:'name',...out,channel_set:'',matching_contacts:rows.reduce((s,x)=>s+x.mine.length,0),channel_filter_version:1,recommendation_version:null,directory_page_size_max:100,recommendation_supported:false,groups_with_matching_contacts:rows.length,groups_without_linked_contacts:0};}
 const email=()=>({items:[],limit:200,total:0,version:3,mailboxes:[{id:'brevo_primary',email:'',ready:false,enabled:false,provider:'brevo',reply_to:profile.email,attachments:false,open_signal:false,click_signal:false,display_name:'Brevo',reply_receiving:{scope:'reply_evidence_only',status:'RECEIVER_NOT_CONFIGURED',healthy:false,configured:false},last_worker_seen:null,readiness_reason:'PRACTICE',reply_sync_error:''}],capabilities:{send:false,brevo:true,provider:'universal',reply_sync:false,attachments:false,open_signal:false,click_signal:false,read_confirmation:false,automatic_interest:false,delivery_confirmation:false}});
 const state=()=>clone({v4:{version:'4.0.0',training_active:false},email:email(),leads:DB.cases,notes:DB.notes,staff:staff(),quotes:DB.quotes,profile,team_v3:{profile:true,version:'3.0.0',team_management:manager,universal_email:true},bookings:DB.bookings,messages:DB.messages,sales_v2:{funnel:true,version:'2.0.0',activities:true,quote_issue:true,quote_sender_fields:true},sales_progress:DB.cases.map(c=>({lead:c.id,owner:c.owner,deal_at:DB.deals.some(d=>d.case_id===c.id)?c.created_at:null,contacted_at:DB.activities.find(a=>a.lead===c.id)?.happened_at||null,responded_at:null,interested_at:null})),sales_activities:DB.activities,sales_activity_total:DB.activities.length,sales_activities_truncated:false});
 const summary=()=>({owners:[],schema:'PRACTICE',backend:'PRACTICE',batches:[],sources:['HubSpot CRM'],version:'PRACTICE',segments:[],countries:['','Thailand'],industries:[],dashboard:{},inventory:{companies:companies.length,contacts:contacts.length},original_companies:companies.length,mass_companies:0,company_groups_with_contacts:companies.length,company_groups_without_contacts:0,unlinked_contacts:0,name_counts:{CRM_NAME:contacts.length,MISSING_NAME:0,NAME_REVIEW:0},research_through:'',research_updated_at:'',no_candidate_slots:0,companies_with_pending:0,metrics:{routes:{NO_CANDIDATE:0,NOT_ATTEMPTED:0},contacts:contacts.length,companies:companies.length,held_slots:0,pending_slots:0,profile_types:{},profile_states:{},segment_review:0,pending_by_kind:{},upstream_coverage:{},no_candidate_slots:0,no_candidate_routes:[],companies_with_pending:0}});
 const FILTERS=['q','categories','owner','team','market','pipeline_id','stage_id','date_from','date_to'];
 const bootstrap=()=>({phase2:{teams:[],markets:[],version:'4.1.0',capabilities:{inbox:true,teams:false,history:true,pricing:false,segments:false,duplicates:false,file_download:false,scoped_records:true,data_management:false,matching_review:false,recommendations:false,team_management:false,product_metadata:false,unified_line_inbox:true},segment_fields:[],addendum_version:'4.1.1',segment_operators:[],duplicate_matching:{automatic_merge:false,identity_inferred:false},migration_complete:false,filter_capabilities:{deals:FILTERS,tasks:[...FILTERS,'status','due'],quotes:[...FILTERS,'status'],bookings:[...FILTERS,'status'],overview:FILTERS,directory:FILTERS.slice(1),activities:[...FILTERS,'status'],history_list:[...FILTERS,'status']}},version:'4.0.0',training:{active:false},tutorial:{locale:'th',version:0,completed:[],dismissed:true,guide_version:'4.0'},migration:{complete:false,live_storage_authorized:true},pipelines:clone(pipelines),categories,permissions:{manager,edit_products:false,edit_templates:false},saved_views:[]});
 const TEMPLATES=[['practice_quote_th','ส่งใบเสนอราคา (ตัวอย่าง)','th','ใบเสนอราคา Aquaverse สำหรับ {{customer_name}}','เรียนคุณ {{customer_name}}\n\nขอบคุณที่สนใจ Columbia Pictures Aquaverse ค่ะ/ครับ\nทีมงานแนบใบเสนอราคามาให้พิจารณาในอีเมลฉบับนี้\n\nหากต้องการปรับจำนวนคนหรือเมนูอาหาร ตอบกลับอีเมลนี้ได้เลย\n\n{{sales_name}}'],['practice_follow_th','ติดตามผล (ตัวอย่าง)','th','สอบถามความคืบหน้าเรื่องงานที่ Aquaverse','เรียนคุณ {{customer_name}}\n\nขออนุญาตสอบถามความคืบหน้าเรื่องวันเข้าชมค่ะ/ครับ\n\n{{sales_name}}'],['practice_follow_en','Follow-up (example)','en','Following up on your Aquaverse inquiry','Dear {{customer_name}},\n\nMay I follow up on your inquiry?\n\n{{sales_name}}']].map(([tid,n,locale,subject,body])=>({id:tid,name:n,locale,subject,body,version:1,approved:true,category:'corporate',variables:['customer_name','sales_name'],updated_at:now()}));

 // ---- changes
 const need=(row,v)=>{if(!row)throw say('This record is gone. Reload the practice ground.','ไม่พบรายการนี้แล้ว โหลดสนามซ้อมใหม่');if(v!==undefined&&Number(v)!==row.version)throw say('Record changed. Open it again.','มีการแก้รายการนี้แล้ว เปิดใหม่อีกครั้ง');return row;},touch=r=>{r.version++;r.updated_at=now();return r;};
 function dealSave(b){
  let c=b.case_id?caseOf(b.case_id):null,d=b.id?need(DB.deals.find(x=>x.id===b.id),b.version):null;const s=stage(b.pipeline_id,b.stage_id);if(!s)throw say('Choose a stage.','เลือกขั้นตอน');if(!String(b.name||'').trim())throw say('Fill in the name.','กรอกชื่อดีล');
  if(d)c=caseOf(d.case_id);if(!c&&b.company_key)c=DB.cases.find(x=>x.company_key===b.company_key);
  if(!c){const f=b.company_key&&firm(b.company_key),p=b.company_key?people(b.company_key)[0]:null;c=addCase({name:b.customer_name||b.company||b.name,company:b.company||'',email:b.email||p?.email||'',phone:b.phone||p?.phone||'',address:b.address||'',company_key:b.company_key||null,contact_id:b.contact_id||p?.id||null,categories:f?[f.cat]:pipe(b.pipeline_id).categories});}
  const v={name:b.name.trim(),pipeline_id:String(b.pipeline_id),amount:num(b.amount),currency:b.currency||'THB',visit_date:b.visit_date||null,guests:b.guests??null,owner:b.owner||ME};
  if(!d)d=addDeal(c,{...v,stage_id:s.id});else{const from=d.stage_id;Object.assign(d,v,{stage_id:s.id});touch(d);if(from!==s.id)moved(d,from);}
  return{id:d.id,deal:clone(full(d)),customer_case:clone(c)};}
 function dealStage(b){const d=need(DB.deals.find(x=>x.id===b.id),b.version),s=stage(b.pipeline_id,b.stage_id),from=d.stage_id;if(!s)throw say('Choose a stage.','เลือกขั้นตอน');d.stage_id=s.id;touch(d);moved(d,from);return{id:d.id,deal:clone(full(d)),customer_case:clone(caseOf(d.case_id))};}
 function taskSave(b){let t=b.id?need(DB.tasks.find(x=>x.id===b.id),b.version):null;if(!t){if(!caseOf(b.lead))throw say('Choose the customer.','เลือกลูกค้า');t={id:uuid(),lead:b.lead,deal_id:b.deal_id||null,owner:ME,...T0()};DB.tasks.push(t);}else touch(t);Object.assign(t,{title:b.title,due_at:b.due_at,priority:b.priority||'normal',status:b.status||'open',owner:b.owner||t.owner});return{id:t.id,task:clone(taskOut(t))};}
 function quoteSave(b){
  let q=b.id?need(DB.quotes.find(x=>x.id===b.id),b.version):null;const c=caseOf(b.lead);if(!c)throw say('Choose the customer.','เลือกลูกค้า');
  if(q?.issued_at){Object.assign(q,{status:b.status||q.status});touch(q);}
  else if(q){Object.assign(q,{recipient:b.recipient,address:b.address,external_ref:b.external_ref||'',date:b.date,details:details({...q.details,...b.details}),...price(b)});touch(q);}
  else{q=addQuote(c,{...b,id:uuid(),status:'Draft',deal_id:b.deal_id||null});c.stage='Quotation';}
  return q.id;}
 function issue(b){const q=need(DB.quotes.find(x=>x.id===b.id),b.version),n='AQ-Q-EX-'+String(issuedNo++).padStart(7,'0');Object.assign(q,{number:n,external_ref:n,status:'Pending',issued_at:now(),issued_by:ME,template_version:'aquaverse-hubspot-v1'});touch(q);return q.id;}
 const OPS={quote_save:quoteSave,quote_issue:issue,
  sales_activity_add:b=>{const a={id:uuid(),lead:b.lead,deal_id:b.deal_id||null,channel:b.channel,direction:b.direction,outcome:b.outcome,happened_at:b.happened_at||now(),responsible_id:b.responsible_id||ME,text:b.text||'',actor_id:ME,created_by:ME,created_at:now(),voided_at:null,version:1};DB.activities.unshift(a);return a.id;},
  sales_activity_void:b=>{const a=DB.activities.find(x=>x.id===b.id);if(a)DB.activities.splice(DB.activities.indexOf(a),1);return b.id;},
  note_add:b=>{const n={id:uuid(),lead:b.lead,text:b.text,created_by:ME,created_at:now(),date:day()};DB.notes.unshift(n);return n.id;},
  message_add:b=>{const m={id:uuid(),lead:b.lead,channel:b.channel,direction:b.direction,text:b.text,created_by:ME,created_at:now(),status:'open'};DB.messages.unshift(m);return m.id;},
  message_handle:b=>{const m=DB.messages.find(x=>x.id===b.id);if(m)m.status='handled';return b.id;},
  case_save:b=>{const keep=['name','company','email','phone','address','next','followup'];let c=b.id?need(caseOf(b.id),b.version):null;const v=Object.fromEntries(keep.filter(k=>k in b).map(k=>[k,b[k]||'']));if(c){Object.assign(c,v);touch(c);}else c=addCase({...v,ref:b.ref||null,refKind:b.refKind||null,company_key:b.company_key||null,contact_id:b.contact_id||null,categories:b.company_key?[firm(b.company_key)?.cat].filter(Boolean):[]});return c.id;},
  booking_save:b=>{let k=b.id?need(DB.bookings.find(x=>x.id===b.id),b.version):null;const v={lead:b.lead,quote:b.quote||null,deal_id:b.deal_id||null,date:b.date,time:b.time||'',size:num(b.size),package:b.package||'',payment:b.payment||'Unpaid',status:b.status||'Confirmed'};if(k){Object.assign(k,v);touch(k);}else{k={id:uuid(),owner:ME,...T0(),...v};DB.bookings.push(k);}return k.id;},
  profile_save:b=>{for(const k of['display_name','phone','signature'])if(k in b)profile[k]=b[k];profile.version++;return ME;}};
 const talkRow=({messages,...t})=>t;
 const V4={bootstrap,
  inbox:b=>{const f=b.filters||{},v=b.view;return{...page(DB.talks.filter(t=>(!f.q||low(t.subject+' '+t.customer_name).includes(low(f.q)))&&(!f.channel||t.channel===f.channel)&&(v!=='unread'||t.unread)&&(v!=='closed'||t.status==='closed')&&(v!=='open'||t.status==='open')&&!['historical','unassigned'].includes(v)).sort((x,y)=>y.last_message_at.localeCompare(x.last_message_at)).map(talkRow),b),inbound:{verified:true,last_seen_at:at(0,'08:55')}};},
  inbox_detail:b=>{const t=need(DB.talks.find(x=>x.id===b.id));return{conversation:clone(talkRow(t)),messages:page(t.messages,b),notes:DB.notes.filter(n=>n.talk===t.id)};},
  inbox_update:b=>{const t=need(DB.talks.find(x=>x.id===b.id),b.version);if(b.mark_read!==undefined)t.unread=!b.mark_read;if(b.status)t.status=b.status;t.version++;return clone(talkRow(t));},
  inbox_note:b=>{DB.notes.unshift({id:uuid(),talk:b.id,lead:need(DB.talks.find(x=>x.id===b.id)).lead,text:b.text,body:b.text,author_name:profile.display_name,staff_id:ME,...T0()});return{};},
  data_status:()=>({complete:true,operational_counts:{},source_runs:[],exclusions:[]}),deals,tasks,products:b=>({...page([],b),scope:''}),email_templates:()=>({items:clone([...TEMPLATES,demoTemplate()]),policy:'practice'}),email_drafts:b=>page(DB.drafts,b),email_draft_save:b=>{const d={...b,id:b.id||uuid(),version:(b.version||0)+1,updated_at:now()};DB.drafts=DB.drafts.filter(x=>x.id!==d.id);DB.drafts.unshift(d);return{id:d.id,draft:clone(d)};},
  overview:b=>{const f=b.filters||{},rows=dealRows(f),open=DB.tasks.filter(t=>t.status==='open'),count=c=>companies.filter(x=>x.cat===c).length;return{deals:rows.length,scope:'Practice ground',contacts:contacts.length,companies:companies.length,tasks_due:open.filter(t=>t.due_at.slice(0,10)<=day()).length,categories:categories.map(c=>({id:c.id,count:count(c.id)})).filter(c=>c.count),filter_scope:{},source_status:'PRACTICE',tasks_overdue:open.filter(t=>t.due_at.slice(0,10)<day()).length,filters_applied:f,bookings_upcoming:DB.bookings.filter(k=>k.date>=day()&&k.status!=='Cancelled').length,quotations_pending:DB.quotes.filter(q=>q.status==='Pending').length,values_by_currency:sums(rows)};},
  deal_detail:b=>{const d=need(DB.deals.find(x=>x.id===b.id)),of=a=>a.filter(x=>x.deal_id===d.id),c=d.case_id,by=a=>a.filter(x=>x.lead===c);return clone({deal:full(d),tasks:of(DB.tasks),quotes:of(DB.quotes),archive:[],history:of(DB.moves),bookings:of(DB.bookings),customer_case:caseOf(c),archive_status:'PRACTICE',customer_shared:{notes:by(DB.notes),scope:'',tasks:by(DB.tasks),quotes:by(DB.quotes),bookings:by(DB.bookings),activities:by(DB.activities)}});},
  deal_save:dealSave,deal_stage:dealStage,task_save:taskSave,quote_lines_preview:b=>{const r=price(b);return{...r,details:details(b.details)};},
  scoped_records:b=>{const f=b.filters||{},book=b.module==='bookings',calls=b.module==='activities',rows=(book?DB.bookings:calls?DB.activities:DB.quotes).filter(x=>(!f.status||(calls?x.outcome:x.status)===f.status)&&(!f.q||low([x.number,x.recipient,caseOf(x.lead)?.name].join(' ')).includes(low(f.q)))&&inside(calls?String(x.happened_at).slice(0,10):x.date,f)&&(!f.pipeline_id||DB.deals.find(d=>d.id===x.deal_id)?.pipeline_id===String(f.pipeline_id))),out=page(rows,b,50);return{...out,historical:false,customer_cases:clone(DB.cases.filter(c=>out.items.some(x=>x.lead===c.id))),date_semantics:book?'Booking visit date':calls?'Activity time':'Quotation document date',filters_applied:f};},
  customer360:b=>{const k=b.company_key,ids=DB.cases.filter(c=>c.company_key===k||c.id===b.case_id).map(c=>c.id),by=a=>a.filter(x=>ids.includes(x.lead)),f=firm(k);return clone({deals:{...page(DB.deals.filter(d=>ids.includes(d.case_id)).map(full),{}),stage_counts:[],source_status:'PRACTICE',values_by_currency:[]},email:{items:[],limit:100,scope:'visible_customer_cases',total:0,truncated:false,signal_notice:''},phone:f?.phone||'',tasks:by(DB.tasks),quotes:by(DB.quotes),archive:[],company:f?bare(f):null,bookings:by(DB.bookings),contacts:people(k),messages:by(DB.messages),activities:by(DB.activities),categories:f?[f.cat]:[],historical:{...page(DB.old.filter(o=>o.company_keys.includes(k)).map(({body,...o})=>o),{}),read_only:true},contact_page:1,contact_pages:1,history_limit:100,archive_status:'PRACTICE'});},
  history_list:b=>({...page(DB.old.filter(o=>(!b.contact_id||o.contact_ids.includes(b.contact_id))&&(!b.company_key&&!b.filters?.company_key||o.company_keys.includes(b.company_key||b.filters.company_key))&&(!b.object_type||o.object_type===b.object_type)&&(!b.filters?.q||low(o.title).includes(low(b.filters.q)))).sort((x,y)=>y.event_at.localeCompare(x.event_at)).map(({body,...o})=>o),b),source:'HubSpot preserved history',read_only:true,date_semantics:'',filters_applied:{},migration_complete:false}),
  history_detail:b=>{const o=need(DB.old.find(x=>x.id===b.id)),{body='',...record}=o;return clone({body,record,summary:{owner:o.source_owner,status:'',direction:'',source_type:o.object_type},documents:[],properties:{},associations:[],property_history:{},property_pagination:{page:1,pages:1,total:0,page_size:50},associations_truncated:false,sensitive_url_fields_omitted:true});},
  recommendations:b=>({...page([],b),method:'',objective:b.objective||''}),tutorial_save:()=>({}),saved_view_delete:()=>({})};
 const ROUTES={session:()=>({...profile,version_release:'3.0.0'}),overview:summary,state,directory,company:b=>{const f=firm(b.company_key);if(!f)throw say('Not found','ไม่พบบริษัท');return{phone:f.phone,company:bare(f),contacts:people(f.key),contact_page:1,contact_pages:1};},contact:b=>{const c=contacts.find(x=>x.id===b.contact_id);if(!c)throw say('Not found','ไม่พบผู้ติดต่อ');return{company:bare(firm(c.company_key)),contact:c};},review:b=>page([],b),
  team_state:()=>({invites:[],members:manager?staff().map((s,i)=>({...s,id:s.username,email:i?'fah@aquaverse.example':profile.email,active:true,version:1,phone:'',signature:''})):[],profile,version:'3.0.0',email_settings:null,allowed_email_domains:['aquaverse.example']}),
  line_inbox:b=>page([],b),draft:()=>{throw off();},
  action:b=>{if(b.op==='v4'){const f=V4[b.action];if(!f)throw off('v4 '+b.action);return f(b);}const f=OPS[b.op];if(!f)throw off('op '+b.op);const r=f(b);return{id:r,state:state()};}};
 async function call(route,b={}){await wait();if(!ready){ready=true;seed();}const f=ROUTES[route];if(!f)throw off('route '+route);return clone(f(b||{}));}

 // ---- sales tools: item names, prices, deposit, files
 const TOOLS={ready:()=>({items:ITEMS,added:[],version:1,replaced:{}}),
  customer:b=>{const ids=b.lead?[b.lead]:DB.cases.filter(c=>c.company_key===b.company_key).map(c=>c.id),seen=new Map();for(const q of DB.quotes)if(ids.includes(q.lead)&&q.issued_at)for(const l of q.lines)if(!seen.has(l.description))seen.set(l.description,{at:q.date,qty:l.qty,rate:l.rate,times:1,title:l.description,others:[]});return{items:[...seen.values()],own_only:false,last_order:null};},
  deal:b=>({facts:DB.facts[b.deal_id]||null,files:DB.files[b.deal_id]||[],hubspot:null,can_edit:true}),
  facts_save:b=>{const f=DB.facts[b.deal_id]||{deposit:null,event_type:'',lost_reason:'',lost_detail:'',version:0};if(Number(b.version||0)!==f.version)throw say('Record changed. Open it again.','มีการแก้รายการนี้แล้ว เปิดใหม่อีกครั้ง');for(const k of['event_type','lost_reason','lost_detail'])if(k in b)f[k]=b[k];if('deposit'in b)f.deposit=b.deposit===''?null:num(b.deposit);DB.facts[b.deal_id]={...f,version:f.version+1,updated_at:now(),updated_by:profile.display_name};return{deal_id:b.deal_id,version:f.version+1};},
  file_remove:b=>{for(const k in DB.files)DB.files[k]=DB.files[k].filter(f=>f.id!==b.id);return{};}};
 async function tools(a,b={}){await wait();const f=TOOLS[a];if(!f)throw off('tools '+a);return clone(f(b));}
 async function dealFileAdd({deal,kind,filename,bytes}){await wait();const f={id:uuid(),filename,kind,bytes:bytes?.byteLength||bytes?.size||bytes?.length||51200,by:profile.display_name,at:day(),mine:true,from:'crm'};(DB.files[deal]=DB.files[deal]||[]).unshift(f);return{id:f.id};}

 // ---- e-mail: shown, never sent
 async function mail(a){await wait();if(a==='status')return{enabled:true,attachments:true,max_attachment_bytes:5242880,send_scope:'internal',suppressed:0,queue:{waiting:0,uncertain:0},jobs:[],mailbox:{state:'connected',email:profile.email}};throw off();}
 const box=k=>'https://mail.google.com/mail/#'+k;
 async function mailDraft(){await wait();return{url:box('drafts')};}
 async function mailSend(d){await wait();OPS.sales_activity_add({lead:d.lead,channel:'Email',direction:'Outbound',outcome:'contacted',text:'To: '+d.to.join(', ')+'\nSubject: '+d.subject+'\n\n'+d.text});return{result:'sent',reason:'',url:box('sent')};}

 // ---- new leads, for managers
 const ago=n=>new Date(Date.now()-n*3600e3).toISOString(),L=(n,nm,co,mail_,src,form,h_,text)=>({id:'practice-lead-'+n,version:1,name:nm,company:co,email:mail_,phone:'081-000-00'+n,source:src,form_name:form,submitted_at:ago(h_),resent:0,flags:[],candidates:0,status:'new',mode:'own',answers:text?[{name:'message',label:'ข้อความ',value:text}]:[],matches:[],consent:{asked:false},detail:{}});
 const LEADS=[L(11,'คุณพลอย (ตัวอย่าง)','บริษัท ปะการัง (ตัวอย่าง)','ploy@pakarang.example','website','Corporate',3,'สนใจจัด Outing พนักงาน 120 ท่าน วันศุกร์ปลายเดือน'),L(12,'คุณเมย์ (ตัวอย่าง)','บริษัท ฟ้าใส (ตัวอย่าง)','may@fahsai.example','website','Contact us',20,''),L(13,'ครูแอม (ตัวอย่าง)','โรงเรียนดาวทะเล (ตัวอย่าง)','am@daotalay.example','meta','School trip',27,'')];
 async function leads(a,b={}){await wait();if(!manager)throw say('Only managers','เฉพาะผู้จัดการ');if(a==='summary')return{new:LEADS.length,suspect:0,mine:0,last_web:ago(3),last_meta:ago(27),settings:{web_enabled:true,meta_enabled:false,version:1}};if(a==='list')return clone({items:LEADS,total:LEADS.length,page:1,page_size:25});if(a==='detail')return clone(LEADS.find(x=>x.id===b.id));throw off();}

 // A draft that is ready to be issued, for the lesson about issuing.
 function example(){const d=DB.deals.find(x=>/Team building/.test(x.name)),c=DB.cases.find(x=>x.id===d.case_id);addQuote(c,{deal_id:d.id,tax_mode:'net_as_quoted',vat:null,discount:0,lines:[{description:ITEMS[0][0],qty:40,rate:1000}],details:{event_title:d.name,event_date:d.visit_date,group_size:'40',terms:TERMS}});}
 // Every lesson starts from the same example work.
// Included in practice.js only. Never request a mailbox or accept a real address.
 const bulkSamples=()=>['a','b'].map((key,n)=>({
  id:'sample-'+key,email:key+'@example.com',name:'Demo '+key.toUpperCase(),
  company:T('Example Company '+key.toUpperCase(),'บริษัทตัวอย่าง '+(n?'ข':'ก'))
 }));
 const sampleLists=new Map();
 const demoTemplate=()=>({id:'practice_bulk',name:T('Event invitation (example)','เชิญร่วมงาน (ตัวอย่าง)'),
  locale:lang,subject:T('Invitation to our event','ขอเชิญร่วมงานกิจกรรมบริษัท'),
  body:T('Dear {{company_name}},\n\nWe invite your team to visit our venue.','เรียน {{company_name}}\n\nขอเชิญทีมงานของท่านเข้าเยี่ยมชมสถานที่จัดกิจกรรม'),
  approved:true,category:'corporate',variables:['company_name'],version:1});
 async function mailBatch(action,b={}){
  const people=bulkSamples(),lists=Array.from(sampleLists.values());
  if(action==='list')return {items:lists.map(l=>({...l,total:l.items.length,sent:0,left:l.items.length}))};
  if(action==='find')return {items:people.filter(p=>[p.company,p.name,p.email].join(' ').toLowerCase().includes((b.q||'').toLowerCase())),more:false};
  if(action==='check')return {items:people.filter(p=>b.emails.includes(p.email)),unknown:b.emails.filter(x=>!people.some(p=>p.email===x))};
  if(action==='make'){
   const items=b.people.map(({id,call},i)=>{
    const p=people.find(x=>x.id===id);if(!p)throw off();
    return {id:uuid(),n:i+1,state:'waiting',call,recipient:p.email,company:p.company,subject:b.subject,body:b.body.replaceAll('{{company_name}}',()=>call)};
   });
   sampleLists.set(b.id,{id:b.id,created_at:now(),subject:b.subject,body:b.body,files:b.files,cc:b.cc,mine:true,items,left_today:200});
   return {id:b.id};
  }
  if(action==='get'&&sampleLists.has(b.id))return clone(sampleLists.get(b.id));
  if(action==='stop'){sampleLists.delete(b.id);return {};}
  const item=lists.flatMap(l=>l.items).find(x=>x.id===b.item);
  if(item&&action==='item')return {...item,state:'held'};
  if(item&&['skip','unskip'].includes(action)){
   item.state=action==='skip'?'skipped':'waiting';item.block=action==='skip'?'PERSON':'';
   return clone(item);
  }
  throw off();
 }

 function reset(){sampleLists.clear();for(const k in DB)if(Array.isArray(DB[k]))DB[k].length=0;else for(const x in DB[k])delete DB[k][x];numbers=0;issuedNo=4;AQPractice.store.clear();seed();}
 const nothing=async()=>{throw off();},back=()=>{location.href='index.html';};
 return Object.freeze({practice:true,db:DB,reset,example,bulkSamples,mailBatch,missing,signIn:nothing,startGoogle:async()=>back(),googleCallback:async()=>false,call,salesAccess:async a=>a==='list'?{requests:[],items:[]}:nothing(),leads,tools,dealFileAdd,dealFileOpen:nothing,fileAccess:nothing,mail,mailStart:nothing,mailDraft,mailSend,mailCheck:async()=>({result:'sent',reason:'',url:box('sent')}),mailCancel:nothing,mailAttach:nothing,signOut:async()=>back(),clear(){},remember(){},restore:()=>true,sessionChanged:()=>false,sessionKey:'aq-practice',hasSavedSession:()=>false,isSignedIn:()=>true});
})();
