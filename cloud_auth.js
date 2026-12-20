'use strict';
// Session tokens remain in memory, not browser storage. All business data calls use n8n.
const AQAuth = (() => {
  let access='', refresh='', expires=0, refreshing=null, epoch=0;
  function cfg(){
    const c=window.AQ_CONFIG||{};
    for(const v of [c.supabaseUrl,c.apiUrl]){const u=new URL(v);if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash||/YOUR-|REPLACE/i.test(v))throw Error('Configure the approved HTTPS project and n8n endpoints in config.js.');}
    if(!String(c.publishableKey||'').startsWith('sb_publishable_')||/REPLACE/i.test(c.publishableKey))throw Error('Configure a Supabase publishable key. Secret and legacy service-role keys are not accepted.');
    return c;
  }
  function clear(){epoch++;access='';refresh='';expires=0;refreshing=null;}
  async function authRequest(path,payload,token=''){
    const c=cfg(),headers={'Content-Type':'application/json',apikey:c.publishableKey};if(token)headers.Authorization='Bearer '+token;
    const r=await fetch(c.supabaseUrl.replace(/\/$/,'')+'/auth/v1/'+path,{method:'POST',headers,body:JSON.stringify(payload),cache:'no-store',credentials:'omit',redirect:'error'});
    if(!r.ok)throw Error(r.status===429?'Too many sign-in attempts. Try again later.':'Authentication failed. Check your account or sign in again.');
    if(r.status===204)return {};return await r.json();
  }
  function install(d){if(typeof d.access_token!=='string'||typeof d.refresh_token!=='string'||!Number.isFinite(Number(d.expires_in))||Number(d.expires_in)<=0)throw Error('Invalid authentication response');access=d.access_token;refresh=d.refresh_token;expires=Date.now()+Number(d.expires_in)*1000;}
  async function signIn(email,password){clear();const gen=epoch;const d=await authRequest('token?grant_type=password',{email,password});if(gen!==epoch)throw Error('Session changed');install(d);}
  async function currentToken(){
    if(!access)throw Error('Sign in required.');if(Date.now()<expires-60000)return access;
    if(!refreshing){const gen=epoch;refreshing=authRequest('token?grant_type=refresh_token',{refresh_token:refresh}).then(d=>{if(gen!==epoch)throw Error('Session changed');install(d);return access}).catch(e=>{if(gen===epoch)clear();throw e}).finally(()=>{if(gen===epoch)refreshing=null;});}return await refreshing;
  }
  async function call(route,body={}){
    const c=cfg(),token=await currentToken();const r=await fetch(c.apiUrl,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({route,body}),cache:'no-store',credentials:'omit',redirect:'error'});
    if(r.status===401){clear();throw Error('Session expired. Sign in again.');}
    const d=await r.json().catch(()=>null);if(!r.ok)throw Error(typeof d?.detail==='string'?d.detail:'CRM service unavailable. Try again.');if(!d||typeof d!=='object')throw Error('Invalid CRM response');return d;
  }
  async function signOut(){const t=access;clear();if(t){try{await authRequest('logout?scope=local',{},t)}catch{}}}
  return Object.freeze({signIn,call,signOut,clear,isSignedIn:()=>!!access});
})();
