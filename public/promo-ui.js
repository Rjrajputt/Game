'use strict';
/* Promotion pop-ups: VIP Gift, Free Bonus tasks, Scratch Cards, Weekly/Monthly Cards and the profile summary.
   The server decides every amount; this file only shows it. Promotional VC must be wagered before it can be withdrawn. */
(()=>{
let P=null,ov=null,kind='';
const fm=n=>fmt(n);
const hms=ms=>{const s=Math.max(0,Math.floor(ms/1000)),h=Math.floor(s/3600),m=Math.floor(s%3600/60);return h>=24?Math.floor(h/24)+'d '+h%24+'h':h+'h '+String(m).padStart(2,'0')+'m'};
function close(){if(ov){ov.remove();ov=null}document.removeEventListener('keydown',esc_)}
function esc_(e){if(e.key==='Escape')close()}
function shell(title,html,cls=''){
  close();ov=document.createElement('div');ov.className='pm-ov';ov.setAttribute('role','dialog');ov.setAttribute('aria-modal','true');
  ov.innerHTML=`<div class="pm-box ${cls}"><button class="pm-x" aria-label="Close">✕</button><h2 class="pm-t">${title}</h2><div class="pm-b">${html}</div></div>`;
  document.body.appendChild(ov);ov.onclick=e=>{if(e.target===ov)close()};ov.querySelector('.pm-x').onclick=close;document.addEventListener('keydown',esc_);return ov;
}
async function load(){P=await api('/api/promo');return P}
const off=()=>`<p class="pm-note">Promotions are switched off right now.</p>`;
const wagerNote=()=>`<p class="pm-note">Promotional VC must be played ${P.wagerX}× before it can be withdrawn. Prizes are virtual coins.</p>`;
async function act(path,body,after){try{const d=await api(path,body,crypto.randomUUID());if(d.balance!=null)setBalance(d.balance,true);toast('+'+fm(d.amount||d.prize||d.now||0)+' VC stored in your Piggy Bank 🐷');if(window.Piggy)Piggy.refresh();await after(d)}catch(e){toast(e.message)}}

const cd=ms=>{const s=Math.max(0,Math.ceil(ms/1000)),d=Math.floor(s/86400),h=Math.floor(s%86400/3600),m=Math.floor(s%3600/60),x=s%60;return d>0?d+'d '+h+'h '+String(m).padStart(2,'0')+'m':String(h).padStart(2,'0')+':'+String(m).padStart(2,'0')+':'+String(x).padStart(2,'0')};
async function vip(){
  await load();if(!P.on)return shell('VIP Gift',off());const v=P.vip,names={daily:'Daily Bonus',weekly:'Weekly Bonus',monthly:'Monthly Bonus'},per={daily:'24 hours',weekly:'7 days',monthly:'30 days'};
  const btn=g=>g.state==='locked'?'<button class="pm-btn" disabled>LOCKED</button>':g.state==='wait'?(g.collectedToday?`<button class="pm-btn" disabled>COLLECTED</button>`:`<button class="pm-btn" disabled data-cd="${g.waitMs}">OPENS IN <span>${cd(g.waitMs)}</span></button>`):g.state==='empty'?'<button class="pm-btn" disabled>PLAY TO EARN</button>':'<button class="pm-btn" data-g="'+g.kind+'">COLLECT</button>';
  const note=g=>g.state==='locked'?'Deposit to reach VIP 1':g.state==='wait'?(g.collectedToday?'Next gift in '+cd(g.waitMs):`Not open today`):`Open now \u2013 collect today`;
  shell(`VIP ${v.level} Gift`,`<p class="pm-sub">Each gift opens on its own day: daily every day, weekly every Friday, monthly on the 1st. Collect it on that day. A higher VIP level means bigger gifts.</p>
   <div class="pm-3">${v.gifts.map(g=>`<div class="pm-gift ${g.kind}"><b>${names[g.kind]}</b><i>🎁</i><strong>${fm(g.state==='locked'?g.cap||0:g.amount)} VC</strong>${btn(g)}<small>${note(g)}</small><small class="pm-s2">${g.when||'Every '+per[g.kind]}</small></div>`).join('')}</div>${wagerNote()}`);
  ov.querySelectorAll('[data-g]').forEach(b=>b.onclick=()=>{b.disabled=true;act('/api/promo/vip',{kind:b.dataset.g},vip)});
  const els=[...ov.querySelectorAll('[data-cd]')];
  if(els.length){const t1=Date.now(),ends=els.map(e=>t1+ +e.dataset.cd);
    const tm=setInterval(()=>{if(!ov||!document.body.contains(els[0])){clearInterval(tm);return}let fin=false;els.forEach((e,i)=>{const l=ends[i]-Date.now();if(l<=0)fin=true;else e.querySelector('span').textContent=cd(l)});if(fin){clearInterval(tm);vip()}},1000)}
}
async function bonus(){
  await load();if(!P.on)return shell('Free Bonus',off());const t=P.tasks,ck=P.checkin;
  shell('FREE BONUS',`<p class="pm-sub">Complete all the tasks to get a free bonus</p><div class="pm-big">${fm(t.reward)} VC</div>
   <div class="pm-tasks">${t.items.map(i=>`<div class="pm-task"><span>${esc(i.title)}${i.target>1?` <em>(${fm(i.progress)}/${fm(i.target)})</em>`:''}</span><button class="pm-btn ${i.done?'done':''}" data-t="${i.id}" data-game="${i.game||''}" ${i.done?'disabled':''}>${i.done?'DONE':'GO'}</button></div>`).join('')}</div>
   <button class="pm-btn big" id="pm-tcollect" ${t.allDone&&!t.claimed?'':'disabled'}>${t.claimed?'COLLECTED':'COLLECT '+fm(t.reward)+' VC'}</button>${wagerNote()}`);
  ov.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{const id=b.dataset.t;close();if(id==='email')window.goPage('verify');else if(id==='bank')window.goPage('bank');else if(b.dataset.game)openGame(b.dataset.game)});
  ov.querySelector('#pm-tcollect').onclick=e=>{e.currentTarget.disabled=true;act('/api/promo/tasks',{},bonus)};
}
async function checkin(){
  await load();if(!P.on)return shell('Daily Check-in',off());const ck=P.checkin;
  shell('DAILY CHECK-IN',`<div class="pm-ck"><b>DAY ${Math.min(ck.done+(ck.today?0:1),7)} OF 7 · ${ck.streak} DAY STREAK</b><div class="pm-ckg">${ck.rewards.map((v,i)=>`<div class="${i<ck.done?'done':i===ck.done&&!ck.today?'now':''}"><small>Day ${i+1}</small><span>${i<ck.done?'✓':fm(v)}</span></div>`).join('')}</div><button class="pm-btn big" id="pm-ck" ${ck.today?'disabled':''}>${ck.today?'CHECKED IN · BACK IN '+hms(ck.resetAt-Date.now()):'CHECK IN · +'+fm(ck.next)+' VC'}</button></div>
   <hr class="pm-hr"><div class="pm-quick"><button data-pk="vip"><i>\u{1F451}</i>VIP Gift</button><button data-pk="bonus"><i>\u{1F381}</i>Free Bonus</button><button data-pk="scratch"><i>\u{1F39F}\uFE0F</i>Scratch</button><button data-pk="cards"><i>\u{1F4C5}</i>Cards</button></div>
   <hr class="pm-hr"><p class="pm-sub">Have a promo code?</p><div class="pm-code"><input id="pm-code" maxlength="20" placeholder="Promo code" autocomplete="off" autocapitalize="characters"><button class="pm-btn" id="pm-cgo">REDEEM</button></div>${wagerNote()}`);
  ov.querySelectorAll('[data-pk]').forEach(b=>b.onclick=()=>{const k=b.dataset.pk;try{sfx.click?.()}catch{};window.openPromo(k)});
  ov.querySelectorAll('[data-pk]').forEach(b=>b.onclick=()=>{const k=b.dataset.pk;try{sfx.click&&sfx.click()}catch{};window.openPromo(k)});
  ov.querySelector('#pm-ck').onclick=e=>{e.currentTarget.disabled=true;act('/api/promo/checkin',{},checkin)};
  ov.querySelector('#pm-cgo').onclick=e=>{const v=ov.querySelector('#pm-code').value.trim();if(!v){toast('Enter a promo code.');return}e.currentTarget.disabled=true;act('/api/promo/code',{code:v},checkin)};
}
async function scratch(){if(window.ScratchUI)return ScratchUI.open()}
function noMethod(){
  const d=document.createElement('div');d.className='pp-dlg';d.setAttribute('role','alertdialog');d.setAttribute('aria-modal','true');
  d.innerHTML='<div class="pp-db"><button class="pp-dx" aria-label="Close">\u2715</button><h3>Payment not available</h3><p class="pp-p">No payment method is available for now.<br>JazzCash and EasyPaisa will be added later.</p><button class="pp-go" id="nm-ok">OK</button></div>';
  const shut=()=>d.remove();d.onclick=e=>{if(e.target===d)shut()};d.querySelector('.pp-dx').onclick=shut;d.querySelector('#nm-ok').onclick=shut;document.body.appendChild(d);
}
async function cards(){
  await load();if(!P.on)return shell('Cards',off());const c=P.cards;
  shell('Weekly & Monthly Cards',`<div class="pm-2">${c.plans.map(p=>{const mine=c.mine.find(x=>x.plan===p.id&&x.running);
    return `<div class="pm-plan ${p.id}"><em>${p.id==='weekly'?'7 days':'30 days'}</em><b>${p.name}</b><strong>${fm(p.total)} VC</strong><ul><li>Get ${fm(p.now)} VC now</li><li>Get ${fm(p.daily)} VC a day for ${p.days} days</li></ul>
     ${mine?`<button class="pm-btn" data-cl="${mine.id}" ${mine.canClaim?'':'disabled'}>${mine.canClaim?'COLLECT '+fm(p.daily)+' VC':mine.today?'COLLECTED TODAY':'STARTS TOMORROW'}</button><small>${mine.claimed}/${p.days} collected</small>`
     :`<button class="pm-btn buy" data-buy="${p.id}">BUY</button><small>Rs ${fm(p.price)} · returns ${fm(p.total)} VC over ${p.days} days</small>`}</div>`}).join('')}</div>
   <p class="pm-note">Cards are bought with real money only (JazzCash and EasyPaisa coming soon). The daily VC is collected once per day (Pakistan time), starting the day after you buy, and must be played ${P.wagerX}× before withdrawing. Missed days are not carried over.</p>`);
  ov.querySelectorAll('[data-buy]').forEach(b=>b.onclick=()=>noMethod());
  ov.querySelectorAll('[data-cl]').forEach(b=>b.onclick=()=>{b.disabled=true;act('/api/promo/card/claim',{id:+b.dataset.cl},cards)});
}

/* ---------- small window: bind a phone number / an email (the email is proven with a 6-digit code) ---------- */
window.phoneSheet=done=>bindDialog('phone',{},done||(()=>{}));
function bindDialog(kind,s,done){
  const d=document.createElement('div');d.className='pp-dlg';d.setAttribute('role','dialog');d.setAttribute('aria-modal','true');
  const shut=()=>{clearInterval(tm);d.remove()};let tm=0,email='';
  d.onclick=e=>{if(e.target===d)shut()};
  const box=h=>{d.innerHTML=`<div class="pp-db"><button class="pp-dx" aria-label="Close">✕</button>${h}</div>`;d.querySelector('.pp-dx').onclick=shut};
  const err=m=>{const e=d.querySelector('.pp-err');if(e)e.textContent=m||''};
  function phoneStep(){
    box(`<h3>${s.mobile?'Change phone number':'Verify phone number'}</h3><p class="pp-p">Enter your mobile number. We will send a 6-digit code by SMS.</p>
     <input id="pp-in" type="tel" inputmode="tel" autocomplete="tel" placeholder="03001234567 or +923001234567" maxlength="20" value="">
     <div class="pp-err" role="alert"></div><button class="pp-go" id="pp-go">SEND CODE</button>`);
    const inp=d.querySelector('#pp-in'),go=d.querySelector('#pp-go');setTimeout(()=>inp.focus(),50);
    const save=async()=>{go.disabled=true;err('');try{const r=await api('/api/phone/send',{phone:inp.value},crypto.randomUUID());
      if(r.verified){toast('Phone already verified');shut();done();return}
      if(r.sent===false){err(r.error||'Please wait before asking for another code.');smsStep(r.mobile,r.resendIn,false);return}
      smsStep(r.mobile,r.resendIn,r.byAdmin)}catch(e){err(e.message);go.disabled=false}};
    go.onclick=save;inp.onkeydown=e=>{if(e.key==='Enter')save()};
  }
  function smsStep(masked,wait,byAdmin){
    let left=wait||0;
    box(`<h3>Enter the code</h3><p class="pp-p">${byAdmin?'SMS sending is not switched on yet. Ask <b>Customer Support</b> for your code for <b>'+esc(masked)+'</b>.':'We sent a 6-digit SMS code to <b>'+esc(masked)+'</b>.'} The code works for 10 minutes and allows 5 tries.</p>
     <input id="pp-in" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="••••••" class="pp-code">
     <div class="pp-err" role="alert"></div><button class="pp-go" id="pp-go">VERIFY</button>
     <div class="pp-links"><button id="pp-rs" disabled>Resend code</button><button id="pp-ch">Change number</button></div>`);
    const inp=d.querySelector('#pp-in'),go=d.querySelector('#pp-go'),rs=d.querySelector('#pp-rs');setTimeout(()=>inp.focus(),50);
    const fmtT=t=>t>=120?Math.ceil(t/60)+' min':t+'s';
    const tick=()=>{rs.disabled=left>0;rs.textContent=left>0?`Resend code (${fmtT(left)})`:'Resend code'};tick();clearInterval(tm);tm=setInterval(()=>{if(left>0){left--;tick()}},1000);
    const ok=async()=>{go.disabled=true;err('');try{await api('/api/phone/confirm',{code:inp.value},crypto.randomUUID());toast('Phone number verified ✓');shut();try{const m=await api('/api/me');me=m.user;window.onMe&&window.onMe()}catch{}done()}catch(e){err(e.message);go.disabled=false}};
    go.onclick=ok;inp.onkeydown=e=>{if(e.key==='Enter')ok()};
    rs.onclick=async()=>{rs.disabled=true;err('');try{const r=await api('/api/phone/send',{},crypto.randomUUID());left=r.resendIn||60;if(r.sent===false)err(r.error||'');else toast('New code sent');tick()}catch(e){err(e.message);left=5;tick()}};
    d.querySelector('#pp-ch').onclick=()=>{clearInterval(tm);phoneStep()};
  }
  function emailStep(){
    box(`<h3>Bind email</h3><p class="pp-p">Enter your email address. We will send a 6-digit code to it.</p>
     <input id="pp-in" type="email" inputmode="email" autocomplete="email" placeholder="name@gmail.com" maxlength="120" value="${esc(email)}">
     <div class="pp-err" role="alert"></div><button class="pp-go" id="pp-go">SEND CODE</button>`);
    const inp=d.querySelector('#pp-in'),go=d.querySelector('#pp-go');setTimeout(()=>inp.focus(),50);
    const send=async()=>{go.disabled=true;err('');try{const r=await api('/api/bind/email/send',{email:inp.value},crypto.randomUUID());email=inp.value.trim().toLowerCase();codeStep(r.email,r.resendIn||60)}catch(e){err(e.message);go.disabled=false}};
    go.onclick=send;inp.onkeydown=e=>{if(e.key==='Enter')send()};
  }
  function codeStep(masked,wait){
    let left=wait;
    box(`<h3>Enter the code</h3><p class="pp-p">We sent a 6-digit code to <b>${esc(masked)}</b>. Check Spam too.</p>
     <input id="pp-in" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="••••••" class="pp-code">
     <div class="pp-err" role="alert"></div><button class="pp-go" id="pp-go">VERIFY &amp; BIND</button>
     <div class="pp-links"><button id="pp-rs" disabled>Resend code</button><button id="pp-ch">Change email</button></div>`);
    const inp=d.querySelector('#pp-in'),go=d.querySelector('#pp-go'),rs=d.querySelector('#pp-rs');setTimeout(()=>inp.focus(),50);
    const tick=()=>{rs.disabled=left>0;rs.textContent=left>0?`Resend code (${left}s)`:'Resend code'};tick();clearInterval(tm);tm=setInterval(()=>{if(left>0){left--;tick()}},1000);
    const ok=async()=>{go.disabled=true;err('');try{await api('/api/bind/email/confirm',{email,code:inp.value},crypto.randomUUID());toast('Email bound ✓');shut();try{const m=await api('/api/me');me=m.user;window.onMe&&window.onMe()}catch{}done()}catch(e){err(e.message);go.disabled=false}};
    go.onclick=ok;inp.onkeydown=e=>{if(e.key==='Enter')ok()};
    rs.onclick=async()=>{rs.disabled=true;err('');try{const r=await api('/api/bind/email/send',{email},crypto.randomUUID());left=r.resendIn||60;toast('New code sent');tick()}catch(e){err(e.message);left=5;tick()}};
    d.querySelector('#pp-ch').onclick=()=>{clearInterval(tm);emailStep()};
  }
  document.body.appendChild(d);
  if(kind==='phone'){api('/api/phone/status').then(st=>{if(st.hasMobile&&!st.verified&&st.resendIn>0)smsStep(st.mobile,st.resendIn,st.byAdmin);else phoneStep()}).catch(phoneStep)}else emailStep();
}
/* ---------- profile panel (ID, password, picture, balances, log out) ---------- */
const AV_COUNT=10;
window.avatarHTML=(n,letter)=>n>0&&n<=AV_COUNT?`<img src="/art/av/${n}.jpg" alt="" draggable="false">`:esc(letter||'P');
async function profile(){
  let s,pws;try{[s,pws]=await Promise.all([api('/api/promo/summary'),api('/api/password/show').catch(()=>({password:null}))])}catch(e){toast(e.message);return}
  const dv=(window.deviceLogin&&deviceLogin())||null;let pw=(pws&&pws.password)||(dv&&String(dv.id)===String(s.uid)?dv.pw:'');
  close();ov=document.createElement('div');ov.className='pp-ov';ov.setAttribute('role','dialog');ov.setAttribute('aria-modal','true');document.body.appendChild(ov);
  ov.onclick=e=>{if(e.target===ov)close()};document.addEventListener('keydown',esc_);
  let showPw=false;const letter=String(s.name||'P').charAt(0).toUpperCase();
  const row=(a,b)=>`<div class="pp-row"><span>${a}</span><b>${b}</b></div>`;
  const cell=(a,v)=>`<div class="pp-cell"><span>${a}</span><b>${fm(v)} VC</b></div>`;
  const contact=(a,v,k,btn)=>`<div class="pp-row pp-ct"><span>${a}</span><b>${v}</b>${btn?`<button class="pp-bind" data-bind="${k}">${btn}</button>`:''}</div>`;
  function paint(){
    ov.innerHTML=`<aside class="pp-panel"><button class="pp-x" aria-label="Close">✕</button>
     <div class="pp-body"><section class="pp-card"><div class="pp-nm"><b id="pp-nm">${esc(s.name)}</b><button class="pp-ed" id="pp-ed" aria-label="Change name">✎</button></div>
      <div class="pp-mid"><button class="pp-av" id="pp-av" aria-label="Change picture"><span class="pp-img">${avatarHTML(s.avatar,letter)}</span><em>Edit</em></button>
       <div class="pp-in"><div class="pp-vip">VIP${s.level}</div><small>${esc(s.levelName)}</small>
        <div class="pp-id">ID: <b>${s.uid}</b></div>
        <div class="pp-pw">Password: ${pw?`<b id="pp-pwv">${showPw?esc(pw):'\u2022'.repeat(Math.min(pw.length,10))}</b><button id="pp-eye" type="button" aria-label="${showPw?'Hide':'Show'} password">${showPw?'\u{1F648}':'\u{1F441}'}</button><button id="pp-cp" type="button" aria-label="Copy password">\u29C9</button>`:'<span class="pp-ask">Ask Customer Service for a new password</span>'}</div></div></div></section><div class="pp-right"><div class="pp-rows"><div class="pp-grp">${row('Deposited',fm(s.deposited)+' VC')}${row('Winnings',fm(s.winnings)+' VC')}${row('Game wallet',fm(s.cash)+' VC')}${row('Bonus',fm(s.bonus)+' VC')}</div>${s.wager>0?row('Wager left',fm(s.wager)+' VC'):''}</div>
     <button class="pp-out" id="pp-out">LOG OUT</button></div></div></aside>`;
    ov.querySelector('.pp-x').onclick=close;
    ov.querySelector('#pp-out').onclick=async()=>{try{await api('/api/logout',{});kvSet('velvet-auto','0');location.reload()}catch(e){toast(e.message)}};
    ov.querySelector('#pp-av').onclick=pick;
    ov.querySelectorAll('[data-bind]').forEach(b=>b.onclick=()=>{const k=b.dataset.bind;if(k==='email'&&s.emailState==='unverified'){close();if(window.openVerify)openVerify();else toast('Open Menu → Verify email.');return}bindDialog(k,s,()=>profile())});
    ov.querySelector('#pp-ed').onclick=rename;
    const cp=ov.querySelector('#pp-cp');if(cp)cp.onclick=async()=>{try{await navigator.clipboard.writeText(pw);toast('Password copied')}catch{toast(pw)}};
    const eye=ov.querySelector('#pp-eye');if(eye)eye.onclick=()=>{showPw=!showPw;paint()};
  }
  function pick(){
    ov.innerHTML=`<aside class="pp-panel"><button class="pp-x" aria-label="Close">✕</button><h3 class="pp-h">Choose your character</h3>
     <div class="pp-grid"><button data-a="0" class="${s.avatar===0?'on':''}"><span class="pp-img l">${esc(letter)}</span></button>${Array.from({length:AV_COUNT},(_,i)=>`<button data-a="${i+1}" class="${s.avatar===i+1?'on':''}"><span class="pp-img"><img src="/art/av/${i+1}.jpg" alt="Character ${i+1}" draggable="false"></span></button>`).join('')}</div>
     <button class="pp-out pp-back" id="pp-back">← BACK</button></aside>`;
    ov.querySelector('.pp-x').onclick=close;ov.querySelector('#pp-back').onclick=paint;
    ov.querySelectorAll('[data-a]').forEach(b=>b.onclick=async()=>{const n=+b.dataset.a;b.disabled=true;
      try{const d=await api('/api/profile',{avatar:n},crypto.randomUUID());me=d.user;s.avatar=n;window.onMe&&window.onMe();try{renderLobby()}catch{}toast('Picture saved');paint()}catch(e){toast(e.message);b.disabled=false}});
  }
  function rename(){
    const nm=ov.querySelector('.pp-nm');nm.innerHTML=`<input id="pp-nin" maxlength="20" value="${esc(s.name)}" autocomplete="nickname"><button class="pp-ok" id="pp-nok">SAVE</button>`;
    const inp=nm.querySelector('input');inp.focus();inp.select();
    const save=async()=>{try{const d=await api('/api/profile',{name:inp.value},crypto.randomUUID());me=d.user;s.name=d.user.name;window.onMe&&window.onMe();try{renderLobby()}catch{}toast('Name saved');paint()}catch(e){toast(e.message)}};
    nm.querySelector('#pp-nok').onclick=save;inp.onkeydown=e=>{if(e.key==='Enter')save()};
  }
  paint();
}
/* ---------- first-deposit gate: shown when a player with no deposit presses BET ---------- */
let gateEl=null;
window.showDepositGate=()=>{
  if(gateEl)return;
  gateEl=document.createElement('div');gateEl.className='dg-ov';gateEl.setAttribute('role','dialog');gateEl.setAttribute('aria-modal','true');
  gateEl.innerHTML=`<div class="dg-card"><i class="dg-s s1">✦</i><i class="dg-s s2">✦</i><i class="dg-s s3">✦</i><i class="dg-s s4">✦</i>
   <button class="dg-x" aria-label="Close">✕</button>
   <div class="dg-coin"><span>💰</span></div>
   <div class="dg-body"><small class="dg-k">ALMOST THERE</small><h3>Make your first deposit<br>to start playing</h3>
   <ul><li><b>✓</b> Unlock every game in the arcade</li><li><b>✓</b> Your winnings can be withdrawn</li><li><b>✓</b> Earn VIP levels, scratch cards &amp; rewards</li></ul>
   <button class="dg-go" id="dg-go">DEPOSIT NOW</button><button class="dg-later" id="dg-later">Maybe later</button></div></div>`;
  document.body.appendChild(gateEl);
  const shut=()=>{if(gateEl){gateEl.remove();gateEl=null}};
  gateEl.onclick=e=>{if(e.target===gateEl)shut()};gateEl.querySelector('.dg-x').onclick=shut;gateEl.querySelector('#dg-later').onclick=shut;
  gateEl.querySelector('#dg-go').onclick=()=>{shut();try{document.querySelector('#toast').classList.remove('visible')}catch{}try{if(typeof closePromo==='function')closePromo()}catch{}if(window.openWallet)openWallet('deposit');else if(window.goPage)goPage('wallet')};
};
window.openPromo=async k=>{kind=k;try{await ({vip,bonus,scratch,cards,checkin}[k]||vip)()}catch(e){console.error(e);toast((e&&e.message)||'Could not open this. Please try again.')}};
window.openProfilePopup=profile;
})();
