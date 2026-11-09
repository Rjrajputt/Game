'use strict';
/* Boot: restore an existing session if there is one. */
(async()=>{
  const A=$('#auth'),done=()=>A.classList.remove('booting');
  /* tell the Android app the page is painted so it can remove its loading picture (no blank page in between) */
  const ready=()=>requestAnimationFrame(()=>requestAnimationFrame(()=>{window.__booted=true;try{window.VelvetNative&&VelvetNative.ready&&VelvetNative.ready()}catch{}}));
  window.__ready=ready;
  try{
  try{const data=await api('/api/me');await signedIn(data.user,data.safety)}
  catch(e){
    if(e.status!==401){$('#qp-error').textContent=e.message||'Cannot reach the server. Check your connection.';done();return}
    let auto=true;try{auto=kvGet('velvet-auto')!=='0'}catch{}
    if(auto){A.classList.add('booting');
      try{await window.deviceSignIn();done();return}
      catch(x){$('#qp-error').textContent=/no account is linked/i.test(x.message||'')?'':(x.message||'Cannot reach the server. Check your connection.')}
    }
    /* not signed in: show the window; offer CONTINUE when this phone already has an account */
    try{const r=await api('/api/device/peek',{device:deviceId()});window.showContinue(r.uid)}catch{const d=window.deviceLogin&&deviceLogin();window.showContinue(d&&d.id)}
    done()}
  }finally{ready()}
})();
