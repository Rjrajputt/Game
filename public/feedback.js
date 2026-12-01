'use strict';
/* Feedback box: players send ideas, problems and "something looks wrong" messages. They arrive in the admin Support inbox
   under "Feedback & suggestions", and the player can read replies in Service. */
(function(){
const TYPES=[['idea','💡','Idea / suggestion'],['bug','🐞','Something is not working'],['wrong','⚠️','Something looks wrong']];
let ov=null,type='idea';
function close(){if(ov){ov.remove();ov=null}document.removeEventListener('keydown',onKey)}
function onKey(e){if(e.key==='Escape')close()}
function open(){
  close();type='idea';ov=document.createElement('div');ov.className='fb-ov';ov.setAttribute('role','dialog');ov.setAttribute('aria-modal','true');
  ov.innerHTML=`<div class="fb-win"><button class="x-red fb-x" aria-label="Close">\u2715</button>
   <div class="fb-head"><i class="fb-bulb">💡</i><div><h2>Feedback</h2><p>Tell us what to improve, or what is not working. We read every message.</p></div></div>
   <div class="fb-types">${TYPES.map(t=>`<button type="button" data-t="${t[0]}" class="${t[0]===type?'on':''}"><i>${t[1]}</i><span>${t[2]}</span></button>`).join('')}</div>
   <textarea id="fb-text" maxlength="1000" rows="4" placeholder="Write here. For a problem, tell us which game or page and what happened."></textarea>
   <div class="fb-foot"><small id="fb-n">0 / 1000</small><button class="fb-send" id="fb-send">SEND</button></div>
   <p class="fb-note">Never write your password or transaction password here.</p></div>`;
  document.body.appendChild(ov);document.addEventListener('keydown',onKey);
  const ta=ov.querySelector('#fb-text'),n=ov.querySelector('#fb-n'),btn=ov.querySelector('#fb-send');
  ov.querySelector('.fb-x').onclick=close;ov.onclick=e=>{if(e.target===ov)close()};
  ov.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{type=b.dataset.t;ov.querySelectorAll('[data-t]').forEach(x=>x.classList.toggle('on',x===b));try{sfx.click()}catch{}});
  ta.oninput=()=>{n.textContent=ta.value.length+' / 1000'};
  btn.onclick=async()=>{
    const text=ta.value.trim();if(text.length<5){toast('Please write a little more.');return}
    btn.disabled=true;btn.textContent='SENDING…';
    try{
      const label=(TYPES.find(t=>t[0]===type)||TYPES[0])[2];
      const r=await api('/api/support/open',{category:'feedback'},crypto.randomUUID());
      await api('/api/support/send',{threadId:r.id,text:'['+label+'] '+text},crypto.randomUUID());
      ov.querySelector('.fb-win').innerHTML=`<button class="x-red fb-x" aria-label="Close">\u2715</button><div class="fb-done"><i>🎉</i><h2>Thank you!</h2><p>Your message has been sent to the team. If we need to ask something or reply, you will see it in <b>Service</b>.</p><button class="fb-send" id="fb-ok">OK</button></div>`;
      ov.querySelector('.fb-x').onclick=close;ov.querySelector('#fb-ok').onclick=close;
    }catch(e){toast(e.message||'Could not send. Try again.');btn.disabled=false;btn.textContent='SEND'}
  };
  setTimeout(()=>ta.focus(),50);
}
window.openFeedback=open;
})();
