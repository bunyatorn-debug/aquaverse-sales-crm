/* Scoped public quotation viewer. No customer data or bearer token is stored locally. */
(function(){
  'use strict';
  const $=id=>document.getElementById(id), status=$('quote-status'), target=$('quote-document');
  const selector=$('quote-language'), download=$('quote-download'), print=$('quote-print');
  let token=location.hash.slice(1);
  if(location.hash)history.replaceState(null,'',location.pathname+location.search);
  const config=window.AQ_CONFIG||{};
  let quote=null,expiry=0,busy=false,sequence=0,timer=null;
  const tr=(th,en)=>selector.value==='th'?th:en;
  function clear(message){quote=null;expiry=0;target.replaceChildren();target.setAttribute('aria-busy','false');download.disabled=print.disabled=true;status.textContent=message;status.dataset.error='true';$('quote-expiry').textContent='';}
  function unavailable(){clear(tr('ลิงก์นี้ใช้ไม่ได้ หมดอายุ หรือถูกเพิกถอนแล้ว กรุณาติดต่อทีมฝ่ายขายเพื่อขอลิงก์ใหม่','This link is unavailable, expired or revoked. Please ask your Sales contact for a new link.'));}
  function render(){
    document.documentElement.lang=selector.value;
    $('quote-heading').textContent=tr('ใบเสนอราคา','Quotation');
    download.textContent=tr('ดาวน์โหลด PDF','Download PDF');print.textContent=tr('พิมพ์','Print');
    if(!quote)return;
    const model=window.AQQuoteDocument.buildModel(quote,{language:selector.value});
    target.replaceChildren(window.AQQuoteDocument.buildDocument(model));
    status.textContent=tr('ใบเสนอราคาฉบับที่ออกแล้ว','Issued quotation');delete status.dataset.error;
    $('quote-expiry').textContent=tr('ลิงก์เข้าถึงได้ถึง: ','Link expires: ')+new Date(expiry).toLocaleString(selector.value==='th'?'th-TH':'en-GB',{timeZone:'Asia/Bangkok'})+' (Asia/Bangkok)';
    download.disabled=print.disabled=busy;
  }
  async function load(options={}){
    const run=++sequence;
    if(!/^[a-f0-9]{64}$/.test(token)||config.supabaseUrl!=='https://bmwcmfsraixtmjnjzhtz.supabase.co'||!/^sb_publishable_[A-Za-z0-9_-]+$/.test(config.publishableKey||'')){unavailable();return false;}
    download.disabled=print.disabled=true;target.setAttribute('aria-busy','true');
    const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),15000);
    try{
      const response=await fetch(config.supabaseUrl+'/rest/v1/rpc/aq_crm_quote_public_v4',{method:'POST',headers:{apikey:config.publishableKey,'Content-Type':'application/json','Accept':'application/json'},body:JSON.stringify({p_token:token}),credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:controller.signal});
      if(run!==sequence)return false;
      if(!response.ok){unavailable();return false;}
      const result=await response.json();
      if(run!==sequence)return false;
      const until=Date.parse(result.public_share?.expires_at||'');
      if(!result.quote?.issued_at||!Number.isFinite(until)||until<=Date.now()||(result.quote.currency&&result.quote.currency!=='THB')){unavailable();return false;}
      // The server selects document fields from an immutable issued snapshot.
      quote=result.quote;expiry=until;render();
      if(timer)clearTimeout(timer);
      timer=setTimeout(()=>{if(expiry&&Date.now()>=expiry)unavailable();},Math.min(Math.max(0,expiry-Date.now()),2147483647));
      if(!options.quiet)$('quote-heading').focus();
      return true;
    }catch(_){if(run===sequence)clear(tr('ไม่สามารถโหลดใบเสนอราคาได้ในขณะนี้ โปรดเปิดลิงก์เดิมอีกครั้ง หรือติดต่อทีมฝ่ายขาย','The quotation could not be loaded. Reopen the original link or contact your Sales representative.'));return false;}
    finally{clearTimeout(timeout);if(run===sequence)target.setAttribute('aria-busy','false');}
  }
  selector.addEventListener('change',()=>{if(quote)render();else unavailable();});
  download.addEventListener('click',async()=>{
    if(busy||!quote)return;busy=true;
    try{if(!await load({quiet:true}))return;download.disabled=print.disabled=true;status.textContent=tr('กำลังสร้าง PDF…','Preparing PDF…');await window.AQQuoteDocument.downloadPdf(quote,{language:selector.value});status.textContent=tr('สร้าง PDF แล้ว','PDF prepared');}
    catch(_){status.textContent=tr('สร้าง PDF ไม่สำเร็จ กรุณาใช้ปุ่มพิมพ์','Unable to create PDF. Please use Print.');}
    finally{busy=false;if(quote)download.disabled=print.disabled=false;}
  });
  print.addEventListener('click',async()=>{if(busy||!quote)return;busy=true;try{if(await load({quiet:true})){await document.fonts.ready;window.print();}}finally{busy=false;if(quote)download.disabled=print.disabled=false;}});
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')load({quiet:true});});
  window.addEventListener('hashchange',()=>{if(location.hash){token=location.hash.slice(1);history.replaceState(null,'',location.pathname+location.search);quote=null;target.replaceChildren();load();}});
  window.addEventListener('pageshow',e=>{if(e.persisted)load({quiet:true});});
  load();
})();
