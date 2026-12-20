'use strict';
// Tab-scoped CRM session survives reload. Never persist customer records or credentials beyond the browser tab. All business calls use n8n.
const AQAuth = (() => {
  let access='', refresh='', expires=0, refreshing=null, epoch=0, remembered=false;
  function cfg(){
    const c=window.AQ_CONFIG||{};
    for(const v of [c.supabaseUrl,c.apiUrl]){const u=new URL(v);if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash||/YOUR-|REPLACE/i.test(v))throw Error('Configure the approved HTTPS project and n8n endpoints in config.js.');}
    if(!String(c.publishableKey||'').startsWith('sb_publishable_')||/REPLACE/i.test(c.publishableKey))throw Error('Configure a Supabase publishable key. Secret and legacy service-role keys are not accepted.');
    return c;
  }
  const sessionKey='aq-crm-cloud-v1-session', pkceKey='aq-crm-v1-google-pkce', callbackUrl='https://bunyatorn-debug.github.io/aquaverse-sales-crm/';
  function discardVerifier(){try{sessionStorage.removeItem(pkceKey)}catch{}}
  function discardSavedSession(){try{sessionStorage.removeItem(sessionKey)}catch{}}
  function clear(){epoch++;access='';refresh='';expires=0;refreshing=null;remembered=false;discardSavedSession();discardVerifier();}
  function validTokens(a,r,e){return typeof a==='string'&&a.length>0&&a.length<=8192&&typeof r==='string'&&r.length>0&&r.length<=8192&&Number.isFinite(e)&&e>0;}
  function saveSession(){if(!remembered)return;try{sessionStorage.setItem(sessionKey,JSON.stringify({v:1,access,refresh,expires}));}catch{remembered=false;discardSavedSession();}}
  function remember(){if(validTokens(access,refresh,expires)){remembered=true;saveSession();}}
  function restore(){
    let d;try{d=JSON.parse(sessionStorage.getItem(sessionKey)||'null')}catch{discardSavedSession();return false;}
    if(!d)return false;
    if(d.v!==1||!validTokens(d.access,d.refresh,d.expires)){discardSavedSession();return false;}
    epoch++;access=d.access;refresh=d.refresh;expires=d.expires;refreshing=null;remembered=true;return true;
  }
  function retryable(message,status){const e=Error(message);e.retryable=status===undefined||status===408||status===429||status>=500;return e;}
  async function request(url,opts,stage){try{return await fetch(url,opts)}catch{throw retryable(stage+' — connection failed (network/CORS). Check service status or contact the administrator.')}}
  function b64url(bytes){return btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');}
  async function startGoogle(){
    clear();const gen=epoch,c=cfg();const here=new URL(location.href),target=new URL(callbackUrl);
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
  async function signIn(email,password){clear();const gen=epoch;const d=await authRequest('token?grant_type=password',{email,password});if(gen!==epoch)throw Error('Session changed');install(d);}
  async function currentToken(){
    if(!access)throw Error('Sign in required.');if(Date.now()<expires-60000)return access;
    if(!refreshing){const gen=epoch;refreshing=authRequest('token?grant_type=refresh_token',{refresh_token:refresh}).then(d=>{if(gen!==epoch)throw Error('Session changed');install(d);return access}).catch(e=>{if(gen===epoch&&!e.retryable)clear();throw e}).finally(()=>{if(gen===epoch)refreshing=null;});}return await refreshing;
  }
  async function call(route,body={}){
    const c=cfg(),token=await currentToken();const r=await request(c.apiUrl,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({route,body}),cache:'no-store',credentials:'omit',redirect:'error'},'n8n CRM API ('+route+')');
    if(r.status===401){clear();throw Error('n8n CRM API — session rejected (HTTP 401). Sign in again.');}
    const d=await r.json().catch(()=>null);if(!r.ok)throw retryable('n8n CRM API ('+route+') — HTTP '+r.status+(typeof d?.detail==='string'?': '+d.detail.slice(0,250):'. Check the workflow.'),r.status);if(!d||typeof d!=='object')throw Error('Invalid CRM response');return d;
  }
  async function signOut(){const t=access;clear();if(t){try{await authRequest('logout?scope=local',{},t)}catch{}}}
  return Object.freeze({signIn,startGoogle,googleCallback,call,signOut,clear,remember,restore,hasSavedSession:()=>remembered,isSignedIn:()=>!!access});
})();
