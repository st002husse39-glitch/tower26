(() => {
  "use strict";
  const build = document.querySelector('meta[name="tower26-build"]').content;
  const DIRTY = 'input:not([type=button]):not([type=submit]):not([type=hidden]),textarea,select,[contenteditable=true]';
  let pending = 0, desired = '', request = null, armed = false, formActive = false, retried = false;
  const originalAlert = window.alert, originalConfirm = window.confirm, originalPrompt = window.prompt;
  function blocked() {
    if (pending || formActive || document.activeElement?.matches(DIRTY)) return true;
    return !!document.querySelector('dialog[open],[aria-modal=true],.vc-modal,.popov, input[type=file]') && [...document.querySelectorAll('dialog[open],[aria-modal=true],.vc-modal,.popov,input[type=file]')].some(e => e.matches('input[type=file]') ? !!e.files?.length : !!e.getClientRects().length);
  }
  function maybe() {
    if (!desired || blocked() || document.visibilityState !== 'visible' || !navigator.onLine) return false;
    const url = new URL(location.href);
    if (url.searchParams.get('t26build') === desired) return false;
    url.searchParams.set('t26build', desired);
    location.replace(url.href);
    return true;
  }
  const changed = () => queueMicrotask(maybe);
  function guard() { pending++; let done=false; return () => { if(done)return; done=true; pending--; changed(); }; }
  window.t26Guard = guard;
  window.t26FormFinished = () => { formActive=false; changed(); };
  for (const [key,fn] of [['alert',originalAlert],['confirm',originalConfirm],['prompt',originalPrompt]]) {
    window[key] = (...args) => { const finish=guard();try{return fn.apply(window,args);}finally{finish();} };
  }
  for (const event of ['input','change','focusin']) document.addEventListener(event,e=>{if(e.target.matches?.(DIRTY))formActive=true;},true);
  for (const event of ['click','focusout','keydown']) document.addEventListener(event,()=>setTimeout(maybe,0),true);
  async function check() {
    if(request) return request;
    request=(async()=>{
      if(!navigator.onLine)return false;
      try {
        const url = new URL('version.json',document.baseURI);
        url.searchParams.set('check',Date.now().toString(36));
        const r = await fetch(url, {cache:'no-store',redirect:'error',signal:AbortSignal.timeout(8000)});
        if(!r.ok)return false;
        const v=(await r.json()).version;
        if(typeof v!=='string'||!/^[a-z0-9][a-z0-9.-]{0,40}$/.test(v))return false;
        desired=v===build?'':v;
        return maybe();
      } catch {
        // Slow mobile networks: one retry before giving up for this session.
        if (!retried) { retried = true; setTimeout(() => { if (document.visibilityState === 'visible') void check(); }, 5000); }
        return false;
      }
    })().finally(()=>{request=null;});
    return request;
  }
  window.t26Boot = check();
  function resume() { if (document.visibilityState==='visible') void check(); }
  document.addEventListener('visibilitychange',resume);
  window.addEventListener('pageshow',e=>{if(e.persisted)resume();});
  // Poll while the tab stays visible so a long-open screen also picks up a release.
  setInterval(()=>{ if (document.visibilityState==='visible') void check(); }, 300000);
})();
