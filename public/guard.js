/* Safety net: if the game has not appeared after 12 s, say so and offer a reload (and show the error, if any). */
(function(){var err='';
window.addEventListener('error',function(e){err=(e.message||'error')+(e.filename?' @'+String(e.filename).split('/').pop()+':'+e.lineno:'')});
window.addEventListener('unhandledrejection',function(e){err='promise: '+((e.reason&&e.reason.message)||e.reason)});
setTimeout(function(){if(window.__booted)return;
 var d=document.createElement('div');d.style.cssText='position:fixed;left:0;right:0;bottom:0;z-index:99999;padding:12px 14px calc(12px + env(safe-area-inset-bottom));background:#2a1650;color:#fff;font:13px sans-serif;text-align:center;border-top:1px solid #ffd36b';
 d.appendChild(document.createTextNode('Still loading… your connection looks slow. '));
 var b=document.createElement('button');b.textContent='RELOAD';b.style.cssText='margin-left:8px;padding:6px 14px;border:0;border-radius:8px;background:#ffd36b;color:#2a1650;font-weight:700';b.onclick=function(){location.reload()};d.appendChild(b);
 if(err){var s=document.createElement('div');s.style.cssText='margin-top:6px;opacity:.7;font-size:11px';s.textContent=err;d.appendChild(s)}
 document.body.appendChild(d);
 var t=setInterval(function(){if(window.__booted){d.remove();clearInterval(t)}},500);
},12000);})();
