'use strict';
// Browser-scoped CRM auth session only. No customer records or passwords are persisted.
// With config.directRpc the CRM calls its own database function (like salesAccess below); LINE sending, the quotation PDF and the Gmail connection use the CRM's own Edge Functions.
const AQAuth = (() => {
  let access='', refresh='', expires=0, refreshing=null, epoch=0, remembered=false, sessionId='';
  function cfg(){
    const c=window.AQ_CONFIG||{};
    for(const v of [c.supabaseUrl,c.apiUrl]){const u=new URL(v);if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash||/YOUR-|REPLACE/i.test(v))throw Error('Configure the approved HTTPS project in config.js.');}
    if(!String(c.publishableKey||'').startsWith('sb_publishable_')||/REPLACE/i.test(c.publishableKey))throw Error('Configure a Supabase publishable key. Secret and legacy service-role keys are not accepted.');
    return c;
  }
  const sessionKey='aq-crm-cloud-v1-session', pkceKey='aq-crm-v1-google-pkce', callbackUrl='https://bunyatorn-debug.github.io/aquaverse-sales-crm/';
  function discardVerifier(){try{sessionStorage.removeItem(pkceKey)}catch{}}
  function discardLegacy(){try{sessionStorage.removeItem(sessionKey)}catch{}}
  function validTokens(a,r,e){return typeof a==='string'&&a.length>0&&a.length<=8192&&typeof r==='string'&&r.length>0&&r.length<=8192&&Number.isFinite(e)&&e>0;}
  function readSaved(){try{const d=JSON.parse(localStorage.getItem(sessionKey)||'null');return d?.v===2&&/^[A-Za-z0-9_-]{22}$/.test(d.sessionId)&&validTokens(d.access,d.refresh,d.expires)?d:null;}catch{return null;}}
  function discardSavedSession(force=false){try{const d=readSaved();if(force||(sessionId&&d?.sessionId===sessionId))localStorage.removeItem(sessionKey);}catch{}}
  function clear(force=false){discardSavedSession(force);epoch++;access='';refresh='';expires=0;refreshing=null;remembered=false;sessionId='';discardLegacy();discardVerifier();}
  function sessionChanged(){return remembered&&readSaved()?.sessionId!==sessionId;}
  function syncSaved(){if(!remembered)return;const d=readSaved();if(!d||d.sessionId!==sessionId){clear();throw Error('CRM session changed or ended. Sign in again.');}access=d.access;refresh=d.refresh;expires=d.expires;}
  function saveSession(){if(!remembered)return;try{localStorage.setItem(sessionKey,JSON.stringify({v:2,sessionId,access,refresh,expires}));}catch{discardSavedSession();remembered=false;sessionId='';}}
  function remember(){if(!validTokens(access,refresh,expires))return;if(remembered){if(sessionChanged()){clear();throw Error('CRM session changed or ended. Sign in again.');}return;}sessionId=b64url(crypto.getRandomValues(new Uint8Array(16)));remembered=true;saveSession();discardLegacy();}
  function restore(){
    // Require one new sign-in after upgrading an old tab-only build; do not resurrect old sessions after another tab signs out.
    discardLegacy();const d=readSaved();if(!d){discardSavedSession(true);return false;}
    epoch++;access=d.access;refresh=d.refresh;expires=d.expires;sessionId=d.sessionId;refreshing=null;remembered=true;return true;
  }
  function retryable(message,status){const e=Error(message);e.retryable=status===undefined||status===408||status===429||status>=500;return e;}
  const requestTimeoutMs=20000;
  async function request(url,opts,stage,ms=requestTimeoutMs){
    const controller=new AbortController();let timer,timedOut=false;
    const deadline=new Promise((_,reject)=>{timer=setTimeout(()=>{timedOut=true;controller.abort();reject(retryable(stage+' — request timed out. Refresh the status before repeating a change.'));},ms);});
    try{
      // All callers consume JSON; include response-body reads in the same deadline.
      const complete=async()=>{const r=await fetch(url,{...opts,signal:controller.signal});const body=await r.text();return {ok:r.ok,status:r.status,json:async()=>JSON.parse(body)};};
      return await Promise.race([complete(),deadline]);
    }catch{throw retryable(timedOut?stage+' — request timed out. Refresh the status before repeating a change.':stage+' — connection failed (network/CORS). Check service status or contact the administrator.');}
    finally{clearTimeout(timer);}
  }
  async function refreshUnderLock(renew){
    if(typeof navigator==='undefined'||!navigator.locks?.request)return renew();
    const controller=new AbortController();let timer,acquired=false;
    const deadline=new Promise((_,reject)=>{timer=setTimeout(()=>{if(!acquired){controller.abort();reject(retryable('Saved session refresh is waiting in another tab. Close that tab or retry this page.'));}},requestTimeoutMs);});
    try{return await Promise.race([navigator.locks.request(sessionKey+'-refresh',{signal:controller.signal},()=>{if(controller.signal.aborted)throw retryable('Saved session refresh timed out. Retry this page.');acquired=true;clearTimeout(timer);return renew();}),deadline]);}
    catch(e){if(controller.signal.aborted)throw retryable('Saved session refresh is waiting in another tab. Close that tab or retry this page.');throw e;}
    finally{clearTimeout(timer);}
  }
  function b64url(bytes){return btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');}
  async function startGoogle(){
    clear(true);const gen=epoch,c=cfg();const here=new URL(location.href),target=new URL(callbackUrl);
    if(here.origin!==target.origin||![target.pathname,target.pathname+'index.html'].includes(here.pathname))throw Error('Google sign-in is available at the approved CRM website only.');
    const verifier=b64url(crypto.getRandomValues(new Uint8Array(32)));
    const challenge=b64url(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier))));
    if(gen!==epoch)throw Error('Session changed');
    sessionStorage.setItem(pkceKey,JSON.stringify({verifier,created:Date.now()}));
    const url=new URL(c.supabaseUrl.replace(/\/$/,'')+'/auth/v1/authorize');
    url.search=new URLSearchParams({provider:'google',redirect_to:callbackUrl,code_challenge:challenge,code_challenge_method:'s256',prompt:'select_account'}).toString();
    location.assign(url.href);
  }
  async function googleCallback(){
    const url=new URL(location.href),q=url.searchParams,h=new URLSearchParams(url.hash.slice(1));
    if(!q.has('code')&&!q.has('error')&&!q.has('error_description')&&!h.has('error')&&!h.has('error_description')&&!h.has('access_token'))return false;
    let pending=null;try{pending=JSON.parse(sessionStorage.getItem(pkceKey)||'null')}catch{}
    clear();const gen=epoch;
    history.replaceState(null,'',url.pathname);
    if(q.has('error')||q.has('error_description')||h.has('error')||h.has('error_description')||h.has('access_token'))throw Error('Google sign-in was not completed. Check the approved redirect URL or use email and password.');
    const code=q.get('code');
    if(url.origin+url.pathname!==callbackUrl||!code||code.length>2048||q.getAll('code').length!==1||!pending||!/^[-_A-Za-z0-9]{43}$/.test(pending.verifier)||!Number.isFinite(pending.created)||Date.now()-pending.created>15*60*1000||pending.created>Date.now())throw Error('Google sign-in expired or was not started in this tab. Try again.');
    const d=await authRequest('token?grant_type=pkce',{auth_code:code,code_verifier:pending.verifier});
    if(gen!==epoch)throw Error('Session changed');install(d);return true;
  }
  async function authRequest(path,payload,token=''){
    const c=cfg(),headers={'Content-Type':'application/json',apikey:c.publishableKey};if(token)headers.Authorization='Bearer '+token;
    const r=await request(c.supabaseUrl.replace(/\/$/,'')+'/auth/v1/'+path,{method:'POST',headers,body:JSON.stringify(payload),cache:'no-store',credentials:'omit',redirect:'error'},'Supabase Auth');
    if(!r.ok)throw retryable(r.status===429?'Supabase Auth — too many sign-in attempts. Try again later.':'Supabase Auth — authentication failed (HTTP '+r.status+'). Check your account or sign in again.',r.status);
    if(r.status===204)return {};return await r.json();
  }
  function install(d){const seconds=Number(d.expires_in),end=Date.now()+seconds*1000;if(!Number.isFinite(seconds)||seconds<=0||!validTokens(d.access_token,d.refresh_token,end))throw Error('Invalid authentication response');access=d.access_token;refresh=d.refresh_token;expires=end;saveSession();}
  async function signIn(email,password){clear(true);const gen=epoch;const d=await authRequest('token?grant_type=password',{email,password});if(gen!==epoch)throw Error('Session changed');install(d);}
  async function currentToken(){
    if(!access)throw Error('Sign in required.');syncSaved();if(Date.now()<expires-60000)return access;
    if(!refreshing){const gen=epoch;
      const renew=async()=>{if(gen!==epoch)throw Error('Session changed');syncSaved();if(Date.now()<expires-60000)return access;
        const d=await authRequest('token?grant_type=refresh_token',{refresh_token:refresh});
        if(gen!==epoch)throw Error('Session changed');if(sessionChanged()){clear();throw Error('CRM session changed or ended. Sign in again.');}install(d);return access;};
      // Chrome Web Locks coordinates refresh-token rotation between CRM tabs.
      const pending=refreshUnderLock(renew);
      refreshing=pending.catch(e=>{if(gen===epoch&&!e.retryable)clear();throw e}).finally(()=>{if(gen===epoch)refreshing=null;});
    }return await refreshing;
  }
  // The database function checks the signed-in person and their role itself; this only chooses the way there.
  const dbRoutes=new Set(['session','team_state','profile','email_settings','overview','directory','company','contact','review','draft','state','action','line_inbox','line_thread','line_link','line_unlink','line_review']);
  const dbText={400:'Invalid request',403:'Access denied',404:'Record unavailable',409:'Record conflict',429:'Too many requests. Try again later.',503:'CRM not ready'};
  const viaDatabase=(c,route,body)=>c.directRpc===true&&dbRoutes.has(route)&&!(route==='action'&&body?.op==='email_queue'&&!c.mailService);
  const service=(c,name)=>c.supabaseUrl.replace(/\/$/,'')+'/functions/v1/'+name;
  // Cloud e-mail: one database function for the signed-in person, and two addresses of the mail service (PDF upload, Gmail connection).
  async function mailRequest(where,opts,text,limit,ask='',results=null){
    const c=cfg(),gen=epoch,token=await currentToken();if(gen!==epoch||sessionChanged())throw Error('CRM session changed or ended. Sign in again.');if(!c.mailService)throw Error('Mail service is not configured.');
    const url=where==='rpc'?c.supabaseUrl.replace(/\/$/,'')+'/rest/v1/rpc/aq_crm_mail_v1':service(c,c.mailService)+where+(ask&&'?ask='+ask);
    const r=await request(url,{method:'POST',...opts,headers:{...opts.headers,Authorization:'Bearer '+token,...(where==='rpc'?{apikey:c.publishableKey}:{})},cache:'no-store',credentials:'omit',redirect:'error'},'Mail service',limit);
    if(gen!==epoch||sessionChanged()){if(gen===epoch)clear();throw Error('CRM session changed or ended. Sign in again.');}
    if(r.status===401){syncSaved();if(access===token)clear();throw Error('Mail service — session rejected (HTTP 401). Sign in again.');}
    const d=await r.json().catch(()=>null),ours=!ask||d?.answer_to===ask;if(!r.ok||!d||typeof d!=='object'||!ours||results&&!results.includes(d.result)){const why=where==='rpc'?(/^PT[45]\d\d$/.test(d?.code)?d.message:''):d?.detail;const own=!r.ok&&ours&&typeof why==='string'&&!!why;throw retryable(own?why.slice(0,250):text+' (HTTP '+r.status+')',own?r.status:undefined);}return d;
  }
  const mail=(action,body={})=>mailRequest('rpc',{headers:{'Content-Type':'application/json'},body:JSON.stringify({p_action:action,p_body:body})},'The mail service did not answer. Refresh before repeating.');
  const mailStart=()=>mailRequest('/gmail/start',{},'Gmail connection could not be started.');
  const gmail=(where,mail,text,results)=>mailRequest('/gmail/'+where,{headers:{'Content-Type':'application/json'},body:JSON.stringify(mail)},text,120000,results?crypto.randomUUID():'',results);
  const mailDraft=mail=>gmail('draft',mail,'The draft could not be made in Gmail.'),mailSend=mail=>gmail('send',mail,'The mail service did not answer.',['sent','failed','uncertain','working','waiting']),mailCheck=id=>gmail('check',{request_id:id},'The result could not be checked.',['sent','failed','uncertain','working','closed']),mailCancel=id=>gmail('cancel',{request_id:id,looked:true},'The email could not be cancelled.',['sent','failed','uncertain']);
  const mailAttach=({lead,quote,filename,bytes})=>mailRequest('/attach',{headers:{'Content-Type':'application/pdf','x-aq-lead':lead,'x-aq-quote':quote,'x-aq-filename':encodeURIComponent(filename)},body:bytes},'The PDF could not be uploaded. Try again.');
  async function call(route,body={},retainUnenrolledSession=false){
    const c=cfg(),gen=epoch,token=await currentToken();if(gen!==epoch||sessionChanged())throw Error('CRM session changed or ended. Sign in again.');const outbound=['line_inspect','line_send'].includes(route);const ai=route==='line_ai_draft';const endpoint=ai&&c.lineAi?service(c,c.lineAi)+'/ai':ai?c.apiUrl.replace(/\/aq-crm-cloud-v[13]$/,'/aq-crm-line-ai-v15'):outbound?(c.lineService?service(c,c.lineService)+'/outbound':c.apiUrl.replace(/\/aq-crm-cloud-v[13]$/,'/aq-crm-line-outbound-v14')):c.apiUrl;if((outbound||ai)&&endpoint===c.apiUrl)throw Error('LINE endpoint not configured');const db=viaDatabase(c,route,body),stage=db?'CRM database':ai?'AI service':outbound&&c.lineService?'LINE service':'CRM API';const r=await request(db?c.supabaseUrl.replace(/\/$/,'')+'/rest/v1/rpc/aq_crm_gateway':endpoint,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token,...(db?{apikey:c.publishableKey}:{})},body:JSON.stringify(db?{p_route:route,p_body:body}:{route,body}),cache:'no-store',credentials:'omit',redirect:'error'},stage+' ('+route+')',ai?45000:undefined);
    if(gen!==epoch||sessionChanged()){if(gen===epoch)clear();throw Error('CRM session changed or ended. Sign in again.');}
    if(r.status===401){syncSaved();if(access===token)clear();throw Error(stage+' — session rejected (HTTP 401). Sign in again.');}
    let d=await r.json().catch(()=>null);if(db&&!r.ok)d={detail:/^PT[45]\d\d$/.test(d?.code)&&typeof d.message==='string'?d.message:dbText[r.status]||'Request failed'};if(r.status===403&&typeof d?.detail==='string'&&/^CRM access not granted(?:[. ]|$)/.test(d.detail)){
      if(route==='session'&&retainUnenrolledSession){const denied=Error('CRM access approval is required.');denied.accessApprovalRequired=true;throw denied;}
      clear();throw Error('CRM access was suspended or is not granted. Contact a manager.');
    }if(!r.ok)throw retryable(stage+' ('+route+') — HTTP '+r.status+(typeof d?.detail==='string'?': '+d.detail.slice(0,250):'. Check the workflow.'),r.status);if(gen!==epoch||sessionChanged()){if(gen===epoch)clear();throw Error('CRM session changed or ended. Sign in again.');}if(!d||typeof d!=='object')throw Error('Invalid CRM response');return d;
  }
  async function salesAccess(action,target=null){
    if(!['status','request','list','approve','reject'].includes(action))throw Error('Unsupported access action.');
    const c=cfg(), gen=epoch, token=await currentToken();
    if(gen!==epoch||sessionChanged())throw Error('Sign in again.');
    const response=await request(c.supabaseUrl.replace(/\/$/,'')+'/rest/v1/rpc/aq_crm_sales_access',{
      method:'POST',headers:{'Content-Type':'application/json',apikey:c.publishableKey,Authorization:'Bearer '+token},
      body:JSON.stringify({p_action:action,p_target:target}),cache:'no-store',credentials:'omit',redirect:'error'
    },'Sales access');
    if(gen!==epoch||sessionChanged())throw Error('Sign in again.');
    const data=await response.json().catch(()=>null);
    if(!response.ok||!data||typeof data!=='object')throw retryable('Sales access — '+(response.status===409&&data?.message?data.message:'please try again (HTTP '+response.status+').'),response.status);
    return data;
  }
  async function fileAccess(id){
    if(typeof id!=='string'||!/^([0-9a-f]{8}-)([0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id))throw Error('Choose a valid preserved document.');
    const c=cfg(),origin='https://bmwcmfsraixtmjnjzhtz.supabase.co';
    if(c.supabaseUrl.replace(/\/$/,'')!==origin)throw Error('Private file service is not configured for the approved CRM project.');
    const gen=epoch,token=await currentToken();if(gen!==epoch||sessionChanged())throw Error('CRM session changed or ended. Sign in again.');
    const r=await request(origin+'/functions/v1/aq-crm-file-access',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token,apikey:c.publishableKey},body:JSON.stringify({id}),cache:'no-store',credentials:'omit',redirect:'error'},'Private document service');
    if(gen!==epoch||sessionChanged()){if(gen===epoch)clear();throw Error('CRM session changed or ended. Sign in again.');}
    if(r.status===401){syncSaved();if(access===token)clear();throw Error('Private document service — session rejected (HTTP 401). Sign in again.');}
    const d=await r.json().catch(()=>null);
    if(!r.ok)throw retryable('Private document service — HTTP '+r.status+(typeof d?.detail==='string'?': '+d.detail.slice(0,250):typeof d?.error==='string'?': '+d.error.slice(0,250):'. The file could not be opened.'),r.status);
    if(gen!==epoch||sessionChanged()){if(gen===epoch)clear();throw Error('CRM session changed or ended. Sign in again.');}
    if(!d||d.id!==id||typeof d.download_url!=='string'||d.download_url.length>8192)throw Error('Invalid private document response.');
    let url;try{url=new URL(d.download_url);}catch{throw Error('Invalid private document URL.');}
    if(url.origin!==origin||url.protocol!=='https:'||url.username||url.password||!url.pathname.startsWith('/storage/v1/object/sign/aq-crm-documents/'))throw Error('Private document URL is outside the approved storage bucket.');
    const seconds=Number(d.expires_in);if(!Number.isFinite(seconds)||seconds<=0||seconds>120)throw Error('Invalid private document expiry.');
    return {id:d.id,filename:d.filename,bytes:d.bytes,download_url:url.href,expires_in:seconds};
  }
  // Lead queue: its own database function, same session and same rules as salesAccess above.
  async function leads(action,body={}){
    const c=cfg(),gen=epoch,token=await currentToken();
    if(gen!==epoch||sessionChanged())throw Error('Sign in again.');
    const response=await request(c.supabaseUrl.replace(/\/$/,'')+'/rest/v1/rpc/aq_crm_leads_v1',{
      method:'POST',headers:{'Content-Type':'application/json',apikey:c.publishableKey,Authorization:'Bearer '+token},
      body:JSON.stringify({p_action:action,p_body:body}),cache:'no-store',credentials:'omit',redirect:'error'
    },'Leads');
    if(gen!==epoch||sessionChanged())throw Error('Sign in again.');
    const data=await response.json().catch(()=>null);
    if(response.status===404&&data?.code==='PGRST202'){const e=Error('The lead queue is not installed yet.');e.notInstalled=true;throw e;}
    if(!response.ok||!data||typeof data!=='object')throw retryable('Leads — '+([400,403,404,409,413,429].includes(response.status)&&typeof data?.message==='string'?data.message.slice(0,200):'please try again (HTTP '+response.status+').'),response.status);
    return data;
  }
  // Sales tools (prices per customer, corrections, deposit, files of a deal): one database function. Not installed: the page hides these parts.
  async function tools(action,body={},fn='aq_crm_sales_tools_v1'){
    const c=cfg(),gen=epoch,token=await currentToken();if(gen!==epoch||sessionChanged())throw Error('CRM session changed or ended. Sign in again.');
    const r=await request(c.supabaseUrl.replace(/\/$/,'')+'/rest/v1/rpc/'+fn,{method:'POST',headers:{'Content-Type':'application/json',apikey:c.publishableKey,Authorization:'Bearer '+token},body:JSON.stringify({p_action:action,p_body:body}),cache:'no-store',credentials:'omit',redirect:'error'},'Sales tools');
    if(gen!==epoch||sessionChanged()){if(gen===epoch)clear();throw Error('CRM session changed or ended. Sign in again.');}
    if(r.status===401){syncSaved();if(access===token)clear();throw Error('Sales tools — session rejected (HTTP 401). Sign in again.');}
    const d=await r.json().catch(()=>null);
    if(r.status===404&&d?.code==='PGRST202'){const e=Error('The sales tools are not installed yet.');e.notInstalled=true;throw e;}
    if(!r.ok||!d||typeof d!=='object'){const e=retryable(/^PT[45]\d\d$/.test(d?.code)&&typeof d.message==='string'?d.message.slice(0,250):'Sales tools — please try again (HTTP '+r.status+').',r.status);e.status=r.status;throw e;}
    return d;
  }
  // Files of a deal: the file service checks the rights in the database, stores privately and answers with a one-minute address.
  async function dealFile(where,opts,ms){
    const c=cfg(),origin='https://bmwcmfsraixtmjnjzhtz.supabase.co';if(c.supabaseUrl.replace(/\/$/,'')!==origin)throw Error('File service is not configured for the approved CRM project.');
    const gen=epoch,token=await currentToken();if(gen!==epoch||sessionChanged())throw Error('CRM session changed or ended. Sign in again.');
    const r=await request(origin+'/functions/v1/aq-crm-deal-files'+where,{method:'POST',...opts,headers:{...opts.headers,apikey:c.publishableKey,Authorization:'Bearer '+token},cache:'no-store',credentials:'omit',redirect:'error'},'File service',ms);
    if(gen!==epoch||sessionChanged()){if(gen===epoch)clear();throw Error('CRM session changed or ended. Sign in again.');}
    if(r.status===401){syncSaved();if(access===token)clear();throw Error('File service — session rejected (HTTP 401). Sign in again.');}
    const d=await r.json().catch(()=>null);if(!r.ok||!d||typeof d!=='object')throw retryable(typeof d?.detail==='string'?d.detail.slice(0,250):'File service — please try again (HTTP '+r.status+').',r.status);return d;
  }
  const dealFileAdd=({deal,kind,filename,request:key,bytes})=>dealFile('/upload',{headers:{'Content-Type':'application/octet-stream','x-aq-deal':deal,'x-aq-kind':kind,'x-aq-filename':encodeURIComponent(filename),'x-aq-request':key},body:bytes},90000);
  async function dealFileOpen(id){
    const d=await dealFile('/open',{headers:{'Content-Type':'application/json'},body:JSON.stringify({id})});let url;try{url=new URL(d.download_url);}catch{throw Error('File service — invalid answer.');}
    if(d.id!==id||url.origin!=='https://bmwcmfsraixtmjnjzhtz.supabase.co'||url.username||url.password||!url.pathname.startsWith('/storage/v1/object/sign/aq-crm-documents/deals/')||!(Number(d.expires_in)>0&&Number(d.expires_in)<=120))throw Error('File service — the address is outside the approved storage.');
    return{id:d.id,filename:d.filename,bytes:d.bytes,download_url:url.href};
  }
  async function signOut(){try{syncSaved()}catch{}const t=access;clear();if(t){try{await authRequest('logout?scope=local',{},t)}catch{}}}
  return Object.freeze({signIn,startGoogle,googleCallback,call,salesAccess,leads,tools:(action,body)=>tools(action,body),packages:(action,body)=>tools(action,body,'aq_crm_packages_v1'),mailBatch:(action,body)=>tools(action,body,'aq_crm_mail_batch_v1'),english:(action,body)=>tools(action,body,'aq_crm_english_v1'),englishFind:(action,body)=>tools(action,body,'aq_crm_english_find_v1'),dealRemove:(action,body)=>tools(action,body,'aq_crm_deal_remove_v1'),timeline:(action,body)=>tools(action,body,'aq_crm_timeline_v1'),leadLists:(action,body)=>tools(action,body,'aq_crm_lead_lists_v1'),dealFileAdd,dealFileOpen,fileAccess,mail,mailStart,mailDraft,mailSend,mailCheck,mailCancel,mailAttach,signOut,clear,remember,restore,sessionChanged,sessionKey,hasSavedSession:()=>remembered,isSignedIn:()=>!!access});
})();
