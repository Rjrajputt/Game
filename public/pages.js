'use strict';
/* Member pages: Member Center, Wallet (deposit / withdraw), bank accounts, security, profile,
   Agent (invite), Rewards, records, side drawer, big-win bar and the "not enough VC" prompt.
   No payment is processed here: deposits and withdrawals are checked and sent by the administrator. */
(()=>{
const native=!!window.VelvetNative;
const STATUS={pending:['WAITING','pending'],approved:['APPROVED','ok'],rejected:['REJECTED','bad'],cancelled:['CANCELLED','off']};
const METHOD={easypaisa:'Easypaisa',jazzcash:'JazzCash',bank:'Bank account'};
const when=t=>new Date(t).toLocaleString(undefined,{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
const day=t=>new Date(t).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'});
const short=v=>v>=1000&&v%1000===0?(v/1000)+'K':fmt(v);
const initial=()=>String((me.name||'P').trim()[0]||'P').toUpperCase();
const lv=l=>'lv'+Math.min(10,l);
const sgn=n=>(n>0?'+':n<0?'−':'')+fmt(Math.abs(n));
const cls=n=>n>0?'plus':n<0?'minus':'';
let stack=[],levels=[],W=null,tab='deposit',sel={amt:0,acc:0},busyBtn=false;

function screen(){let s=$('#page-screen');if(!s){s=document.createElement('section');s.id='page-screen';s.className='hidden';s.setAttribute('aria-label','Member pages');$('#app').appendChild(s)}return s}
function frame(title,sub,body,opt={}){
  return `<div class="g-head pg-head"><button class="icon-btn" id="pg-back" aria-label="Back">‹</button><div class="g-title"><b>${title}</b>${sub?`<small>${sub}</small>`:''}</div>${opt.right||'<span style="width:40px"></span>'}</div><div class="ac-scroll" id="pg-scroll">${body}</div>`;
}
const copyText=async(t,msg)=>{try{await navigator.clipboard.writeText(t);toast(msg)}catch{toast(t)}};
const keepFocusRender=(fn)=>{const y=$('#pg-scroll')?.scrollTop||0;fn();const e=$('#pg-scroll');if(e)e.scrollTop=y};

/* ---------- page stack ---------- */
const NAVOF={wallet:'wallet-nav',agent:'agent-nav'};
function setNav(id){$$('#bottomnav button').forEach(b=>b.classList.toggle('on',b.id===id))}
function show(){
  const s=screen();s.classList.remove('hidden');document.body.classList.add('in-page');$('#lobby').classList.add('hidden');$('#bottomnav').classList.remove('hidden');
}
async function go(name,arg,replace){
  if(!me||me.role!=='player')return;
  if(name==='member'){closeDrawer();return window.openProfilePopup&&openProfilePopup()}
  if(name==='rewards'){closeDrawer();return window.openPromo&&openPromo('checkin')}
  if(current){if(typeof leaveGame==='function')leaveGame();if(current){toast('Finish your round first.');return}}
  closeDrawer();
  if(replace&&stack.length)stack[stack.length-1]={name,arg};
  else if(!replace&&stack.length&&stack[stack.length-1].name===name&&stack[stack.length-1].arg===arg){}
  else{
    /* tab pages replace each other; sub pages stack */
    if(NAVOF[name])stack=[{name,arg}];else stack.push({name,arg});
  }
  show();await render();
}
function back(){
  if(stack.length>1){stack.pop();render();return}
  home();
}
function home(){
  if(window.__ori==='portrait'){window.__ori='free';try{window.VelvetNative&&VelvetNative.orientation&&VelvetNative.orientation('free')}catch{}}
  stack=[];document.body.classList.remove('in-chat');const s=$('#page-screen');if(s)s.classList.add('hidden');
  document.body.classList.remove('in-page');$('#lobby').classList.remove('hidden');setNav('home-nav');window.scrollTo(0,0);
}
window.closePage=()=>{if(!$('#page-screen')||$('#page-screen').classList.contains('hidden'))return false;home();return true};
window.openWallet=t=>{tab=t||'deposit';sel={amt:0,acc:0};return go('wallet')};
window.openMember=()=>window.openProfilePopup&&openProfilePopup();
const PAGES={};
const PORTRAIT_PAGES=new Set(['wallet','cwd','sellers','bank','security']);
async function render(){
  const cur=stack[stack.length-1];if(!cur)return;
  document.body.classList.toggle('in-chat',cur.name==='chat');if(cur.name!=='chat')clearInterval(typeof chatTimer==='undefined'?0:chatTimer);const sc=screen();setNav(NAVOF[cur.name]||(stack[0]&&NAVOF[stack[0].name])||'');
  const p=PAGES[cur.name];
  const wantOri=PORTRAIT_PAGES.has(cur.name)?'portrait':'free';if(window.__ori!==wantOri){window.__ori=wantOri;try{window.VelvetNative&&VelvetNative.orientation&&VelvetNative.orientation(wantOri)}catch{}}
  sc.innerHTML=frame('Loading…','','<div class="pg-load"><i></i></div>');$('#pg-back').onclick=back;
  try{await p(sc,cur.arg)}catch(e){if(e.status===401){location.reload();return}sc.innerHTML=frame('Something went wrong','',`<div class="ac-card"><p>${esc(e.message||'Could not load this page.')}</p><button class="btn-gold wide" id="pg-retry">TRY AGAIN</button></div>`);$('#pg-back').onclick=back;$('#pg-retry').onclick=render}
  if(sc.querySelector('#pg-back'))sc.querySelector('#pg-back').onclick=back;
}
const paint=(sc,html)=>{sc.innerHTML=html;$('#pg-back').onclick=back};
async function loadMe(){const d=await api('/api/me');me=d.user;if(d.safety){window.SAFE=d.safety}levels=d.levels||[];bonuses=d.bonuses;window.onMe&&window.onMe();return d}
async function loadWallet(){W=await api('/api/wallet');if(me){me.balance=W.balance;me.commission=W.commission;me.has_tx=W.hasTx;showBal(me.balance)}return W}

/* ---------- sign out ---------- */
async function logout(){if(busy){toast('Wait for the current action to finish.');return}try{await api('/api/logout',{});kvSet('velvet-auto','0');location.reload()}catch(e){toast(e.message)}}
/* ---------- Wallet ---------- */
const wagerBox=w=>{const pct=w.target?Math.min(100,Math.round(w.wagered/w.target*100)):100;return `<div class="wg-box"><div class="wg-top"><b>WAGER</b><span>${w.left>0?`<em>${fmt(w.left)} VC left to play</em>`:'<em class="ok">Completed ✓</em>'}</span></div><div class="lvl-bar"><i style="width:${pct}%"></i></div><small>Target ${fmt(w.target)} · Played ${fmt(w.wagered)}</small></div>`};
const reqRow=r=>{const [t,c]=STATUS[r.status]||[r.status,'off'];return `<div class="wl-req"><div><b>${r.kind==='deposit'?'Deposit':r.source==='commission'?'Commission withdrawal':'Withdrawal'} ${fmt(r.amount)} VC</b><small>${when(r.created)}</small>${r.details?`<small class="wl-d">${esc(r.details)}</small>`:''}${r.note?`<small class="wl-note">Admin: ${esc(r.note)}</small>`:''}</div><span class="st ${c}">${t}</span>${r.status==='pending'?`<button class="wl-cancel" data-cancel="${r.id}">CANCEL</button>`:''}</div>`};
const acctSheet=(accs,onPick,onManage)=>{const d=document.createElement('div');d.className='sheet-ov';
  d.innerHTML=`<div class="sheet"><div class="sheet-h"><b>Withdraw Method</b><button aria-label="Close">✕</button></div><div class="sheet-b">${accs.map(a=>`<button type="button" class="cwd-row" data-pick="${a.id}"><i>▤</i><span><b>${esc(METHOD[a.method])}${a.bank?' · '+esc(a.bank):''}</b><small>${esc(a.title)} · ${esc(a.number)}</small>${holdLeft(a)}</span><em>›</em></button>`).join('')}<button type="button" class="cwd-row" id="pick-add"><i>＋</i><span><b>Manage accounts</b></span><em>›</em></button></div></div>`;
  document.body.appendChild(d);const shut=()=>d.remove();d.onclick=e=>{if(e.target===d)shut()};d.querySelector('.sheet-h button').onclick=shut;
  d.querySelectorAll('[data-pick]').forEach(b=>b.onclick=()=>{shut();onPick(+b.dataset.pick)});d.querySelector('#pick-add').onclick=()=>{shut();onManage()}};
PAGES.wallet=async sc=>{
  await loadWallet();const c=W.config;
  const acc=W.accounts;if(!acc.find(a=>a.id===sel.acc))sel.acc=acc[0]?.id||0;
  const pending=W.requests.filter(r=>r.status==='pending');
  let pane='';
  if(tab==='deposit'){
    const prices=[500,1000,2000,5000,10000,20000].filter(v=>v>=c.dep_min&&v<=c.dep_max);
    pane=`<div class="dp"><h3 class="dp-h">CHIPS PRICES</h3><div class="dp-grid">${prices.map((v,i)=>`<div class="dp-tile t${Math.min(i,5)}"><div class="dp-g">${GFX.chips(i+1)}</div><b>Rs ${fmt(v)}</b><small>${fmt(v)} VC</small></div>`).join('')}</div>
    <button type="button" class="dp-seller" id="sl-open"><span class="dp-si">${GFX.shop}</span><span class="dp-st"><b>Official Chips Seller</b><small>Choose a seller and recharge</small></span><em>›</em></button><div id="sl-slot"></div></div>`;
  }
  else{
    const needTx=!W.hasTx,acct=acc.find(a=>a.id===sel.acc),L=W.limits.wd,left=L.daily-L.used;
    pane=`<div class="cwd cwd-fit"><section class="cwd-card"><div class="cwd-g">${GFX.bag}</div><small>Game balance</small><b>Rs${fmt(W.balance)}</b><p>${W.wager.left>0?`Play ${fmt(W.wager.left)} VC more to unlock withdrawals`:left>0?`${L.used}/${L.daily} withdrawals today`:'Daily limit reached. Try again tomorrow.'}</p>
    <div class="amt-grid">${c.wd_options.map(v=>`<button type="button" class="amt ${v===sel.amt?'on':''}" data-wamt="${v}" ${v>W.balance?'disabled':''}>${fmt(v)}</button>`).join('')}</div>
    ${needTx?`<button type="button" class="cwd-go ghostgo" id="wd-settx">SET TRANSACTION PASSWORD</button>`
    :`<form id="wd-form" novalidate><input id="wd-tx" type="password" autocomplete="off" maxlength="32" placeholder="Transaction password">
    <div class="form-error" id="wd-err" role="alert"></div><button class="cwd-go" id="wd-go" type="submit" ${sel.amt&&sel.acc&&left>0?'':'disabled'}>${sel.amt?`WITHDRAW ${fmt(sel.amt)} VC`:'SELECT AN AMOUNT'}</button></form>`}</section>
    <div class="cwd-m"><h4>Withdraw Method</h4><button type="button" class="cwd-row" id="wd-pick">${acct?`<i>▤</i><span><b>${esc(METHOD[acct.method])}${acct.bank?' · '+esc(acct.bank):''}</b><small>${esc(acct.title)} · ${esc(acct.number)}</small>${holdLeft(acct)}</span><em>›</em>`:'<i>＋</i><span><b>Link an account</b><small>Easypaisa, JazzCash or bank</small></span><em>›</em>'}</button></div></div>`;
  }
  paint(sc,frame('Wallet',`BALANCE ${fmt(W.balance)} VC`,`<div class="wl-tabs"><button data-tab="deposit" class="${tab==='deposit'?'on':''}">Deposit</button><button data-tab="withdraw" class="${tab==='withdraw'?'on':''}">Withdraw${pending.some(r=>r.kind==='withdraw'&&r.source!=='commission')?' <i>•</i>':''}</button></div>${pane}`,{right:tab==='withdraw'?'<button class="rf2-wd ghost" id="wl-rec">records</button>':''}));
  wireWallet();
};
function wireWallet(){
  $$('[data-tab]').forEach(b=>b.onclick=()=>{tab=b.dataset.tab;sel.amt=0;render()});
  if($('#wl-rec'))$('#wl-rec').onclick=()=>go('records','withdraw');if($('#sl-open'))$('#sl-open').onclick=()=>go('sellers');
  if($('#wd-pick'))$('#wd-pick').onclick=()=>{const accs=W.accounts;if(!accs.length){go('bank');return}acctSheet(accs,id=>{sel.acc=id;render()},()=>go('bank'))};
  $$('[data-wamt]').forEach(b=>b.onclick=()=>{sel.amt=+b.dataset.wamt;sfx.click();$$('[data-wamt]').forEach(x=>x.classList.toggle('on',x===b));const g=$('#wd-go');if(g){g.disabled=!sel.acc;g.textContent='WITHDRAW '+fmt(sel.amt)+' VC'}});
  if($('#wd-settx'))$('#wd-settx').onclick=()=>go('security');
  if($('#wd-form'))$('#wd-form').onsubmit=async e=>{e.preventDefault();const err=$('#wd-err');err.textContent='';
    if(!sel.acc){err.textContent='Link and select a payout account.';return}if(!sel.amt){err.textContent='Select an amount.';return}
    const txpw=$('#wd-tx').value;if(!txpw){err.textContent='Enter your transaction password.';return}
    const b=$('#wd-go');b.disabled=true;
    try{const d=await api('/api/wallet/withdraw',{amount:sel.amt,accountId:sel.acc,txpw},crypto.randomUUID());setBalance(d.balance);sel.amt=0;toast('Withdrawal request sent. The administrator will pay your account.');render()}
    catch(x){err.textContent=x.message;b.disabled=false}};
}

/* ---------- Bank accounts ---------- */
let newMethod='easypaisa';
const holdLeft=a=>{const h=(W.config.hold_hours||0)*3600000,left=a.created+h-Date.now();return h&&left>0?`<small class="bk-hold">⏳ Ready for withdrawals in ${left>3600000?Math.ceil(left/3600000)+' h':Math.ceil(left/60000)+' min'}</small>`:''};
PAGES.bank=async (sc,arg)=>{
  const scope=arg==='commission'?'commission':'game';
  await loadMe();await loadWallet();const acc=scope==='commission'?(W.cAccounts||[]):W.accounts;
  paint(sc,frame(scope==='commission'?'Commission Accounts':'Bank Accounts',scope==='commission'?'FOR COMMISSION WITHDRAWALS ONLY':'EASYPAISA · JAZZCASH · BANK',`
  <section class="ac-card"><h3>LINKED ACCOUNTS (${acc.length}/3)</h3>
    ${acc.length?`<div class="acc-list">${acc.map(a=>`<div class="acc-card static"><i>${a.method==='bank'?'🏦':'📱'}</i><span><b>${METHOD[a.method]}${a.bank?' · '+esc(a.bank):''}</b><small>${esc(a.title)} · ${esc(a.number)}</small></span><button class="wl-cancel" data-del="${a.id}">REQUEST REMOVAL</button></div>`).join('')}</div>`:(scope==='commission'?'<p class="muted">No commission account linked yet. Commission withdrawals are paid only to an account linked here. These accounts are separate from your game withdrawal accounts.</p>':'<p class="muted">No account linked yet. Withdrawals are paid only to a linked account. Commission withdrawals use their own accounts (Refer &amp; Earn → Withdraw).</p>')}
    ${acc.length?'<p class="muted small">For your safety only Support can remove a linked account (ID check). Tap REQUEST REMOVAL.</p>':''}
  </section>
  ${window.SAFE&&window.SAFE.configured&&!window.SAFE.verified?`<section class="ac-card"><h3>VERIFY YOUR EMAIL FIRST</h3><p class="muted">To link a payout account and withdraw, verify your email with a 6-digit code. It is free and takes a minute.</p><button class="btn-gold wide" id="bk-verify">VERIFY EMAIL</button></section>`:acc.length>=3?`<section class="ac-card"><p class="muted">You have linked the maximum of 3 accounts. Remove one to add another.</p></section>`
  :`<section class="ac-card"><h3>LINK A NEW ACCOUNT</h3>
    <div class="acc-methods">${Object.entries(METHOD).map(([k,v])=>`<button type="button" class="${k===newMethod?'on':''}" data-m="${k}"><i>${k==='bank'?'🏦':'📱'}</i>${v}</button>`).join('')}</div>
    <form id="ac-form" novalidate><label>ACCOUNT HOLDER NAME<input id="ac-title" maxlength="40" autocomplete="off" placeholder="Name on the account"></label>
    ${newMethod==='bank'?`<label>BANK NAME<input id="ac-bank" maxlength="40" autocomplete="off" placeholder="e.g. HBL, Meezan"></label><label>ACCOUNT NUMBER / IBAN<input id="ac-num" maxlength="40" autocomplete="off" placeholder="Account number or IBAN"></label>`
    :`<label>${METHOD[newMethod].toUpperCase()} MOBILE NUMBER<input id="ac-num" inputmode="tel" maxlength="16" autocomplete="off" placeholder="03001234567"></label>`}
    <label>ID CARD (CNIC) NUMBER · 13 DIGITS<input id="ac-cnic" inputmode="numeric" maxlength="15" autocomplete="off" placeholder="3520112345671"></label><p class="muted small" style="margin:4px 0 0">One ID card can be linked to one game account only. It is stored encrypted and only used to protect your money.</p>
    <div class="form-error" id="ac-err" role="alert"></div><button class="btn-gold wide" id="ac-go" type="submit">LINK ACCOUNT</button></form></section>`}
  <p class="muted small center">Double-check the number. Money is sent only to the account you select when you withdraw.</p>`));
  if($('#bk-verify'))$('#bk-verify').onclick=()=>go('verify');
  $$('[data-m]').forEach(b=>b.onclick=()=>{newMethod=b.dataset.m;render()});
  $$('[data-del]').forEach(b=>b.onclick=async()=>{sfx.click();b.disabled=true;try{const r=await api('/api/support/open',{category:'remove_account'},crypto.randomUUID());go('chat',r.id)}catch(e){toast(e.message);b.disabled=false}});
  if($('#ac-form'))$('#ac-form').onsubmit=async e=>{e.preventDefault();const err=$('#ac-err');err.textContent='';const b=$('#ac-go');b.disabled=true;
    try{const body={scope,method:newMethod,title:$('#ac-title').value.trim(),number:$('#ac-num').value,cnic:$('#ac-cnic').value};if(newMethod==='bank')body.bank=$('#ac-bank').value.trim();
      await api('/api/accounts/add',body,crypto.randomUUID());toast('Account linked');render()}catch(x){err.textContent=x.message;b.disabled=false}};
};

/* ---------- Security ---------- */
PAGES.security=async sc=>{
  await loadWallet();const has=W.hasTx;
  paint(sc,frame('Security Center','PASSWORDS',`
  <section class="ac-card"><h3>TRANSACTION PASSWORD ${has?'<span class="st ok">SET</span>':'<span class="st bad">NOT SET</span>'}</h3>
    <p class="muted small">Needed to link accounts and to withdraw. Use something different from your login password (6–32 characters).</p>
    ${has?`<form id="tx-form" novalidate><label>CURRENT TRANSACTION PASSWORD<input id="tx-cur" type="password" autocomplete="off" maxlength="32"></label>
      <label>NEW TRANSACTION PASSWORD<input id="tx-new" type="password" autocomplete="off" maxlength="32"></label>
      <label>REPEAT NEW<input id="tx-new2" type="password" autocomplete="off" maxlength="32"></label>
      <div class="form-error" id="tx-err" role="alert"></div><button class="btn-gold wide" id="tx-go" type="submit">CHANGE TRANSACTION PASSWORD</button></form>
      <p class="muted small">Forgot it? Ask the administrator to reset it.</p>`
    :`<form id="tx-form" novalidate><label>LOGIN PASSWORD (to confirm it is you)<input id="tx-login" type="password" autocomplete="current-password" maxlength="128"></label>
      <label>NEW TRANSACTION PASSWORD<input id="tx-new" type="password" autocomplete="off" maxlength="32"></label>
      <label>REPEAT<input id="tx-new2" type="password" autocomplete="off" maxlength="32"></label>
      <div class="form-error" id="tx-err" role="alert"></div><button class="btn-gold wide" id="tx-go" type="submit">SET TRANSACTION PASSWORD</button></form>`}
  </section>
  <section class="ac-card"><h3>LOGIN PASSWORD</h3>
    <form id="pw-form" novalidate><label>CURRENT PASSWORD<input id="pw-cur" type="password" autocomplete="current-password" maxlength="128"></label>
    <label>NEW PASSWORD (10+ CHARACTERS)<input id="pw-new" type="password" autocomplete="new-password" maxlength="128"></label>
    <label>REPEAT NEW PASSWORD<input id="pw-new2" type="password" autocomplete="new-password" maxlength="128"></label>
    <div class="form-error" id="pw-err" role="alert"></div><button class="btn-outline wide" id="pw-save" type="submit">UPDATE PASSWORD</button></form>
    <p class="muted small">Other devices are signed out when the password changes. If you forget it, ask the administrator for a temporary password.</p></section>`));
  $('#tx-form').onsubmit=async e=>{e.preventDefault();const err=$('#tx-err');err.textContent='';const a=$('#tx-new').value,b=$('#tx-new2').value;
    if(a.length<6||a.length>32){err.textContent='Use 6–32 characters.';return}if(a!==b){err.textContent='The two passwords do not match.';return}
    const btn=$('#tx-go');btn.disabled=true;
    try{if(has)await api('/api/txpw/change',{current:$('#tx-cur').value,password:a});else await api('/api/txpw/set',{login:$('#tx-login').value,password:a});toast(has?'Transaction password changed':'Transaction password set');me.has_tx=true;render()}
    catch(x){err.textContent=x.message;btn.disabled=false}};
  $('#pw-form').onsubmit=async e=>{e.preventDefault();const err=$('#pw-err');err.textContent='';const cur=$('#pw-cur').value,a=$('#pw-new').value,b=$('#pw-new2').value;
    if(!cur||!a){err.textContent='Fill in your current and new password.';return}if(a.length<10){err.textContent='The new password needs at least 10 characters.';return}if(a!==b){err.textContent='The two new passwords do not match.';return}
    const btn=$('#pw-save');btn.disabled=true;
    try{await api('/api/password',{current:cur,next:a});$('#pw-cur').value=$('#pw-new').value=$('#pw-new2').value='';{const dv=window.deviceLogin&&deviceLogin();if(dv&&me&&String(dv.id)===String(me.uid))setDeviceLogin({id:dv.id,pw:a});toast('Password updated · other devices signed out')}}catch(x){err.textContent=x.message}finally{btn.disabled=false}};
};

/* ---------- Refer & Earn (rail tabs: Chips Store · How To Earn · Commission · Ranking · Members · Templates) ---------- */
const inviteUrl=A=>(A.shareUrl||location.origin).replace(/\/+$/,'')+'/r/'+A.code;
let rfTab='commission',rfSub='bet',rfMem='players',rfTpl=0,rfSlide=0,rfQ='',rfOpenQ=false,rfAcc=0,rfAmt=0;
const RF_ALL=[['store','Chips Store'],['commission','Commission','HOT'],['members','My Team'],['ranking','Ranking'],['how','How To Earn'],['templates','Invite']];
const RF_TABS_FOR=A=>RF_ALL.filter(t=>t[0]!=='store'||A.seller);
const stack_=(cx,by,n,rx)=>Array.from({length:n},(_,i)=>{const y=by-i*8;return `<ellipse cx="${cx}" cy="${y+5}" rx="${rx}" ry="${rx*.36}" fill="#9a5606"/><ellipse cx="${cx}" cy="${y}" rx="${rx}" ry="${rx*.36}" fill="url(#gcn)" stroke="#a85f08" stroke-width="1.2"/><ellipse cx="${cx}" cy="${y}" rx="${rx*.62}" ry="${rx*.2}" fill="none" stroke="#fff3b8" stroke-width=".9" opacity=".8"/>`}).join('');
const GFX={
 defs:'<defs><linearGradient id="gcn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0a8"/><stop offset="1" stop-color="#f0a21f"/></linearGradient><linearGradient id="gbg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd36b"/><stop offset="1" stop-color="#d98412"/></linearGradient></defs>',
 get coins(){return `<svg viewBox="0 0 90 80" class="gfx-svg" aria-hidden="true">${this.defs}<ellipse cx="45" cy="72" rx="40" ry="6" fill="rgba(0,0,0,.25)"/>${stack_(30,62,5,22)}${stack_(64,64,3,17)}<path d="M72 12l2.6 6 6 2.6-6 2.6L72 29l-2.6-5.8-6-2.6 6-2.6z" fill="#fff6c8"/><path d="M14 18l1.8 4 4 1.8-4 1.8L14 30l-1.8-4.4-4-1.8 4-1.8z" fill="#fff6c8" opacity=".85"/></svg>`},
 get bag(){return `<svg viewBox="0 0 90 90" class="gfx-svg" aria-hidden="true">${this.defs}<ellipse cx="45" cy="84" rx="30" ry="5" fill="rgba(0,0,0,.2)"/><path d="M31 30Q8 50 14 70Q19 83 45 83Q71 83 76 70Q82 50 59 30Z" fill="url(#gbg)" stroke="#9a5606" stroke-width="2"/><path d="M33 30L27 12Q45 22 63 12L57 30Z" fill="#e8a02a" stroke="#9a5606" stroke-width="2"/><rect x="33" y="28" width="24" height="6" rx="3" fill="#7a4a00"/><text x="45" y="64" text-anchor="middle" font-family="Georgia,serif" font-weight="900" font-size="26" fill="#6b3a00">Rs</text><path d="M72 10l2 4.6 4.6 2-4.6 2-2 4.6-2-4.6-4.6-2 4.6-2z" fill="#fff6c8"/></svg>`},
 get shop(){return `<svg viewBox="0 0 90 80" class="gfx-svg" aria-hidden="true">${this.defs}<ellipse cx="45" cy="75" rx="38" ry="5" fill="rgba(0,0,0,.22)"/><rect x="12" y="34" width="66" height="40" rx="3" fill="#fff3d6" stroke="#9a5606" stroke-width="2"/><path d="M8 34L16 14H74L82 34Z" fill="#fff" stroke="#9a5606" stroke-width="2"/>${[0,1,2,3,4].map(i=>`<path d="M${8+i*14.8} 34L${16+i*11.6} 14H${27.6+i*11.6}L${22.8+i*14.8} 34Z" fill="${i%2?'#fff':'#e5304f'}"/>`).join('')}<rect x="20" y="44" width="22" height="16" rx="2" fill="#8fd3ff" stroke="#9a5606" stroke-width="1.5"/><rect x="50" y="44" width="20" height="30" rx="2" fill="#b4721a" stroke="#6b3a00" stroke-width="1.5"/><circle cx="54" cy="60" r="1.6" fill="#ffd36b"/><circle cx="31" cy="52" r="6" fill="url(#gcn)" stroke="#a85f08"/></svg>`}
};
GFX.chips=n=>{const cfg={1:[[45,62,1,24]],2:[[45,62,2,24]],3:[[45,62,3,24]],4:[[30,64,3,20],[62,64,2,18]],5:[[30,64,4,20],[62,64,3,18]],6:[[24,66,4,17],[48,62,5,19],[72,66,3,15]]}[Math.min(6,Math.max(1,n))];
  return `<svg viewBox="0 0 90 80" class="gfx-svg" aria-hidden="true">${GFX.defs}<ellipse cx="45" cy="74" rx="40" ry="5" fill="rgba(0,0,0,.28)"/>${cfg.map(([x,y,k,r])=>stack_(x,y,k,r)).join('')}${n>=3?'<path d="M76 8l2.4 5.4 5.4 2.4-5.4 2.4L76 24l-2.4-5.8-5.4-2.4 5.4-2.4z" fill="#fff6c8"/>':''}</svg>`};
Object.defineProperties(GFX,{
 trophy:{get(){return `<svg viewBox="0 0 90 80" class="gfx-svg" aria-hidden="true">${this.defs}<ellipse cx="45" cy="74" rx="26" ry="4" fill="rgba(0,0,0,.28)"/><path d="M26 10h38v22q0 20-19 22Q26 52 26 32z" fill="url(#gbg)" stroke="#9a5606" stroke-width="2"/><path d="M26 16H12q0 20 16 22M64 16h14q0 20-16 22" fill="none" stroke="#c4790f" stroke-width="4" stroke-linecap="round"/><rect x="40" y="52" width="10" height="10" fill="#e8a02a" stroke="#9a5606" stroke-width="1.6"/><rect x="28" y="62" width="34" height="9" rx="3" fill="#7a4a00" stroke="#4a2c00" stroke-width="1.5"/><path d="M45 18l4 8 9 1-6.6 6 1.8 9-8.2-4.4-8.2 4.4 1.8-9-6.6-6 9-1z" fill="#fff3b8"/></svg>`}},
 people:{get(){return `<svg viewBox="0 0 90 80" class="gfx-svg" aria-hidden="true"><defs><linearGradient id="gpa" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5aa8ff"/><stop offset="1" stop-color="#1f5fe0"/></linearGradient><linearGradient id="gpb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d27bff"/><stop offset="1" stop-color="#8a2fd8"/></linearGradient></defs><ellipse cx="45" cy="74" rx="38" ry="4" fill="rgba(0,0,0,.28)"/><circle cx="24" cy="30" r="10" fill="#ffd9a8"/><path d="M6 68q0-24 18-24t18 24z" fill="url(#gpa)"/><circle cx="66" cy="30" r="10" fill="#ffd9a8"/><path d="M48 68q0-24 18-24t18 24z" fill="url(#gpb)"/><circle cx="45" cy="24" r="12" fill="#ffe3bd" stroke="#e0a53a" stroke-width="2"/><path d="M25 70q0-28 20-28t20 28z" fill="url(#gbg)" stroke="#9a5606" stroke-width="2"/>${this.defs}<path d="M45 4l2 4.4 4.4 2-4.4 2-2 4.4-2-4.4-4.4-2 4.4-2z" fill="#fff6c8"/></svg>`}},
 mega:{get(){return `<svg viewBox="0 0 90 80" class="gfx-svg" aria-hidden="true">${this.defs}<ellipse cx="45" cy="74" rx="34" ry="4" fill="rgba(0,0,0,.28)"/><path d="M18 34l42-20v50L18 48z" fill="url(#gbg)" stroke="#9a5606" stroke-width="2.4" stroke-linejoin="round"/><rect x="8" y="32" width="14" height="18" rx="4" fill="#e8a02a" stroke="#9a5606" stroke-width="2"/><path d="M22 50l6 16h10l-4-14" fill="#c4790f" stroke="#9a5606" stroke-width="2" stroke-linejoin="round"/><path d="M68 28q8 12 0 24M75 20q14 20 0 40" fill="none" stroke="#fff6c8" stroke-width="3" stroke-linecap="round"/></svg>`}},
 chat:{get(){return `<svg viewBox="0 0 90 80" class="gfx-svg" aria-hidden="true">${this.defs}<ellipse cx="45" cy="74" rx="30" ry="4" fill="rgba(0,0,0,.28)"/><rect x="22" y="6" width="46" height="66" rx="9" fill="#1e1440" stroke="#ffd36b" stroke-width="3"/><rect x="27" y="14" width="36" height="46" rx="4" fill="#2f1e6a"/><rect x="31" y="20" width="24" height="9" rx="4.5" fill="#25d366"/><rect x="35" y="33" width="24" height="9" rx="4.5" fill="#ffd36b"/><rect x="31" y="46" width="18" height="9" rx="4.5" fill="#25d366"/><circle cx="45" cy="66" r="3" fill="#ffd36b"/></svg>`}}
});
const RF_TABS=RF_ALL;
const hourLabel=b=>{const d=new Date(b);return d.toLocaleDateString(undefined,{day:'2-digit',month:'short'})+' '+String(d.getHours()).padStart(2,'0')+':00'};
const money=n=>'Rs '+fmt(Math.round(n));
const pct=v=>(Math.round(v*100)/100)+'%';
const tplText=(A,i)=>{const url=inviteUrl(A);return [
  `Join me on Sitara Royale.\nInvite code: ${A.code}\n${url}`,
  `Sitara Royale: card, slot and arcade games with virtual coins.\nSign up with my invite code ${A.code}:\n${url}\n18+ only. Play responsibly.`,
  `Join Sitara Royale: ${url}`][i]};
/* open an outside address (WhatsApp, Facebook, a browser). The newest app opens it in the phone's own browser; older builds fall back to the share sheet */
window.openExternal=(url,fallbackText)=>{
  try{if(window.VelvetNative&&VelvetNative.openUrl){VelvetNative.openUrl(url);return true}}catch{}
  if(native){if(fallbackText&&VelvetNative.share){try{VelvetNative.share(fallbackText);return true}catch{}}return false}
  const w=window.open(url,'_blank','noopener');return !!w;
};
const shareBar=A=>`<div class="rf2-share"><button class="sb wa" data-sh="wa" aria-label="WhatsApp">WhatsApp</button><button class="sb fb" data-sh="fb" aria-label="Facebook">Facebook</button><button class="sb tg" data-sh="tg" aria-label="Telegram">Telegram</button><button class="sb more" data-sh="more" aria-label="More">•••</button></div>`;
const PERSON='<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><circle cx="12" cy="8" r="4.2" fill="currentColor"/><path d="M4 21c0-4.4 3.6-7.4 8-7.4s8 3 8 7.4z" fill="currentColor"/></svg>';
const rfWho=A=>`<div class="rf2-who"><span class="av">${initial()}</span><div><b>${esc(me.name||'Player')}</b><span class="tm" title="Players you invited">${PERSON}<em>${A.total}</em><i>invited</i></span></div></div>`;
const rfWallet=A=>`${rfWho(A)}<div class="rf2-white"><div class="rw-g">${GFX.coins}</div><div class="rw-t"><small>COMMISSION IN YOUR ACCOUNT</small><b>${money(A.stored)}</b><span>Earned so far ${money(A.earned)} · ID ${A.code}</span></div></div>`;
const rfBan=(g,t,sub)=>`<div class="rf2-ban"><div class="bn-g">${g}</div><div class="bn-t"><b>${t}</b><small>${sub}</small></div></div>`;
const rfUser=A=>`<div class="rf2-user"><span class="av">${initial()}</span><span><b>${esc(me.name||'Player')}</b><small>ID ${A.code}</small></span><span class="rf2-bal"><small>COMMISSION</small><b>${money(A.stored)}</b></span></div>`;
function rfSlides(A){
  const l1=A.rates.l1,l2=A.rates.l2,ex=10000,e1=Math.floor(ex*l1/100),e2=Math.floor(ex*l2/100);
  const svg=`<svg viewBox="0 0 520 250" class="rf2-tree" role="img" aria-label="Commission tree"><defs><linearGradient id="tg1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd36b"/><stop offset="1" stop-color="#e08a10"/></linearGradient></defs>
  <g stroke="#ffd36b" stroke-width="2" fill="none" opacity=".8"><path d="M260 58V80H140V100M260 80H380V100"/><path d="M140 148V168H70V188M140 168H210V188M380 148V168H380V188"/></g>
  <g font-family="sans-serif" text-anchor="middle"><circle cx="260" cy="32" r="26" fill="url(#tg1)"/><text x="260" y="38" font-size="18" font-weight="900" fill="#2a1700">YOU</text>
  ${[[140,'B1'],[380,'B2']].map(([x,t])=>`<circle cx="${x}" cy="124" r="24" fill="#2b7bff"/><text x="${x}" y="130" font-size="16" font-weight="900" fill="#fff">${t}</text><text x="${x}" y="162" font-size="15" font-weight="700" fill="#e4eeff">Level 1 · ${pct(l1)}</text>`).join('')}
  ${[[70,'C1'],[210,'C2'],[380,'C3']].map(([x,t])=>`<circle cx="${x}" cy="212" r="22" fill="#b43cff"/><text x="${x}" y="218" font-size="15" font-weight="900" fill="#fff">${t}</text>`).join('')}
  <text x="470" y="206" font-size="15" font-weight="700" fill="#f1d9ff">Level 2</text><text x="470" y="226" font-size="15" font-weight="700" fill="#f1d9ff">${pct(l2)}</text></g></svg>`;
  return [
   `<div class="rf2-slide"><div class="rf2-tut"><b>Agent tutorial</b>${svg}<p>Example: a Level 1 player bets ${fmt(ex)} VC → you earn <b>${fmt(e1)} VC</b>. A Level 2 player bets ${fmt(ex)} VC → you earn <b>${fmt(e2)} VC</b>.</p></div></div>`,
   `<div class="rf2-slide rf2-text pic"><div class="sl-pic">${GFX.people}</div><div class="sl-tx"><h4>How it works</h4><p>① Share your link or ID <b>${A.code}</b>.</p><p>② A friend signs up and deposits ${fmt(A.minDeposit)}+ VC (a “valid” member).</p><p>③ Every time that friend bets, you earn <b>${pct(l1)}</b> of the bet, and <b>${pct(l2)}</b> when a friend of your friend bets. It is added to your commission balance within the hour.</p><p>④ Withdraw from <b>${fmt(A.limits.cwd.min)}</b> to <b>${fmt(A.limits.cwd.max)}</b> VC per request, up to ${A.limits.cwd.daily} requests a day. No wager needed.</p></div></div>`,
   `<div class="rf2-slide rf2-text pic"><div class="sl-pic">${GFX.trophy}</div><div class="sl-tx"><h4>Fair use</h4><p>Only bets by friends who really deposited count. There is no commission on deposits.</p><p>Self-invites, duplicate accounts and farming are not allowed. We check before paying and can remove commission that was earned unfairly.</p><p>Invite honestly: no fake earnings claims. 18+ only, play responsibly.</p></div></div>`
  ];
}
const RFI={
 store:'<path d="M4 7h16l-1.5 5H5.5zM6 12v7h12v-7M9 19v-4h6v4"/>',
 commission:'<circle cx="12" cy="12" r="9"/><path d="M9 9.5c.5-1.2 1.6-1.8 3-1.8 1.7 0 3 .8 3 2.2 0 3-6 1.5-6 4.4 0 1.4 1.3 2.2 3 2.2 1.4 0 2.6-.6 3.1-1.8M12 6v1.7M12 16.3V18"/>',
 members:'<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6"/><circle cx="17" cy="9" r="2.5"/><path d="M17 14c2.5 0 4.5 2 4.5 5"/>',
 ranking:'<path d="M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3M12 14v4M8 20h8"/>',
 how:'<circle cx="12" cy="12" r="9"/><path d="M9.6 9.3a2.5 2.5 0 1 1 3.6 2.2c-.8.4-1.2 1-1.2 1.8M12 17v.1"/>',
 templates:'<path d="M4 5h16v11H9l-5 4z"/>',
 share:'<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M8.2 10.8l7.6-3.6M8.2 13.2l7.6 3.6"/>',
 wallet:'<path d="M4 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM4 7l2-3h10l1 3M16 14h2"/>',
 bet:'<rect x="3" y="7" width="18" height="12" rx="3"/><path d="M7 7V5M17 7V5M12 10v6M9.5 13h5"/>',
 up:'<path d="M4 17l6-6 4 4 6-8M15 7h5v5"/>',
 star:'<path d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-3-5.4 3 1.1-6L3.2 9.4l6.1-.8z"/>',
 search:'<circle cx="11" cy="11" r="6"/><path d="M16 16l4 4"/>',
 copy:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
 send:'<path d="M4 12l16-8-6 16-3-7z"/>'};
const ri=(k,s=20)=>`<svg class="rf3-i" viewBox="0 0 24 24" width="${s}" height="${s}" aria-hidden="true">${RFI[k]}</svg>`;
const rfDate=s=>{const m=String(s||'').match(/^(\d{4})-(\d{2})-(\d{2})/);if(!m)return esc(s||'');return new Date(+m[1],+m[2]-1,+m[3]).toLocaleDateString(undefined,{day:'2-digit',month:'short',year:'numeric'})};
const rfAgo=t=>{if(!t)return '—';const d=Math.floor((Date.now()-t)/86400000),s0=new Date().setHours(0,0,0,0);if(t>=s0)return 'Today';if(t>=s0-86400000)return 'Yesterday';return Math.max(2,Math.floor((s0-t)/86400000)+1)+' days ago'};
const rfLetter=n=>esc(String(n||'P').trim().charAt(0).toUpperCase()||'P');
/* one big box: fixed column titles, a body that scrolls, a footer with the totals */
const rfBox=(cls,head,rows,left,right,empty)=>`<div class="rf3-box"><div class="rf3-th ${cls}">${head.map(h=>`<span>${h}</span>`).join('')}</div><div class="rf3-scroll" tabindex="0">${rows||`<p class="rf3-empty">${empty}</p>`}</div>${rows?'<div class="rf3-fade"></div>':''}<div class="rf3-foot"><span>${left}</span><span>${right}</span></div></div>`;
function rfHow(A){
  const l1=A.rates.l1,l2=A.rates.l2,ex=10000,e1=Math.floor(ex*l1/100),e2=Math.floor(ex*l2/100),L=A.limits.cwd;
  return `<div class="rf3-steps">
   <div class="rf3-step"><i class="rf3-n">1</i><span class="rf3-ico">${ri('share',22)}</span><h3>Share your link</h3><p>Send your invite link or ID <b>${A.code}</b> to friends on WhatsApp, Facebook or Telegram.</p></div>
   <div class="rf3-step"><i class="rf3-n">2</i><span class="rf3-ico">${ri('wallet',22)}</span><h3>Friend joins &amp; deposits</h3><p>Once your friend deposits <b>${fmt(A.minDeposit)}</b> or more, they become a valid member of your team.</p></div>
   <div class="rf3-step"><i class="rf3-n">3</i><span class="rf3-ico">${ri('bet',22)}</span><h3>Earn on every bet</h3><p>Each time your team bets, a share goes to you. It is added to your balance within the hour.</p></div></div>
  <div class="rf3-lv"><div class="rf3-card l1"><small>LEVEL 1 · YOUR FRIENDS</small><b class="big">${pct(l1)}</b><p>of every bet your invited friends place.</p></div>
   <div class="rf3-card l2"><small>LEVEL 2 · THEIR FRIENDS</small><b class="big">${pct(l2)}</b><p>of every bet made by friends of your friends.</p></div>
   <div class="rf3-card eg"><small>EXAMPLE</small><p>A Level 1 player bets <b class="w">${money(ex)}</b> → you earn <b>${money(e1)}</b>.<br>A Level 2 player bets <b class="w">${money(ex)}</b> → you earn <b>${money(e2)}</b>.</p><p class="sm">Withdraw ${money(L.min)} – ${money(L.max)} · up to ${L.daily} times a day · no wager needed. Only real deposits count; fair play only. 18+.</p></div></div>`}
function rfCommission(A){
  const subs=[['bet','Bet Commission','NEW'],['day','Date Commission','']];
  const kp=(a,b,c,g)=>`<div class="rf3-kpi"><small>${a}</small><b class="${g?'g':''}">${b}</b><em>${c}</em></div>`;
  const top=`<div class="rf3-row"><div class="rf3-wallet"><div class="rf3-coin">Rs</div><div><small>COMMISSION IN YOUR ACCOUNT</small><b>${money(A.stored)}</b><span>Earned so far ${money(A.earned)} · Your ID ${A.code}</span></div></div>
   <div class="rf3-kpis">${kp("TODAY'S TEAM BETS",money(A.today.bet),'counted hourly')}${kp('EARNED TODAY',money(A.today.commission),A.activeNow+' active player'+(A.activeNow===1?'':'s'),1)}${kp('TOTAL EARNED',money(A.earned),'since you joined')}</div></div>
   <div class="rf3-row mid"><div class="rf3-seg">${subs.map(([k,n,b])=>`<button data-rfsub="${k}" class="${k===rfSub?'on':''}">${n}${b?`<i>${b}</i>`:''}</button>`).join('')}</div><span class="rf3-note"><i class="rf3-dot"></i>Counted every hour · newest first</span></div>`;
  let box;
  if(rfSub==='bet'){
    const cur=Math.floor(Date.now()/3600000)*3600000,tot=A.hours.reduce((s,h)=>s+h.commission,0);
    const rows=A.hours.map(h=>`<div class="rf3-tr rf3-c4"><span>${hourLabel(h.bucket)}${h.bucket===cur?'<em class="rf3-live">LIVE</em>':''}</span><span>${money(h.bet)}</span><span>${h.bettors}</span><span class="rf3-pos">+${money(h.commission)}</span></div>`).join('');
    box=rfBox('rf3-c4',['TIME','TEAM BETS','ACTIVE BETTORS','YOUR COMMISSION'],rows,`Last ${A.hours.length} records · <b>scroll</b> to see more ↓`,`Total in list: <b>${money(tot)}</b>`,'No bets from your team yet.<br>Share your link, commission is counted every hour.');
  }else{
    const tot=A.days.reduce((s,d)=>s+d.com,0);
    const rows=A.days.map(d=>`<div class="rf3-tr rf3-c4"><span>${rfDate(d.date)}</span><span>${money(d.bet)}</span><span class="rf3-pos">+${money(d.com-d.com2)}</span><span class="rf3-pos">+${money(d.com2)}</span></div>`).join('');
    box=rfBox('rf3-c4',['DATE','TEAM BETS','LEVEL 1','LEVEL 2'],rows,`Last ${A.days.length} day${A.days.length===1?'':'s'} · <b>scroll</b> to see more ↓`,`Total in list: <b>${money(tot)}</b>`,'Nothing earned in the last 30 days.');
  }
  return top+box}
function rfRanking(A){
  const R=A.ranking,me=R.find(r=>r.me),pod=i=>R[i]?`<b>${R[i].code}</b><span>${money(R[i].amount)}</span>`:'<b>—</b><span>&nbsp;</span>';
  const rows=R.map(r=>`<div class="rf3-tr rf3-rk ${r.me?'me':''}"><span><b class="rf3-rn r${r.rank<=3?r.rank:0}">${r.rank}</b></span><span>${r.code}${r.me?' <em class="rf3-chip v">YOU</em>':''}</span><span class="rf3-pos">${money(r.amount)}</span><span>${r.invites}</span></div>`).join('');
  let hint='Earn commission today to enter the ranking';
  if(me&&me.rank===1)hint='You are <b>#1</b> today. Keep it up!';
  else if(me){const up=R[me.rank-2];hint=`You are <b>#${me.rank}</b> today · ${money(up.amount-me.amount+1)} more to reach #${me.rank-1}`}
  return `<div class="rf3-rankwrap"><div class="rf3-pod"><h4>TODAY'S TOP AGENTS</h4><div class="p p2"><i class="medal m2">2</i>${pod(1)}</div><div class="p p1"><i class="medal m1">1</i>${pod(0)}</div><div class="p p3"><i class="medal m3">3</i>${pod(2)}</div></div>
   ${rfBox('rf3-rk',['RANK','AGENT','COMMISSION TODAY','INVITES'],rows,hint,'Resets at midnight','No commission earned today yet.<br>Be the first!')}</div>`}
function rfMembers(A){
  const q=rfQ.trim().toLowerCase(),F=x=>!q||String(x.uid).includes(q);
  const sum=(k,a,b,c)=>`<div class="rf3-kpi sm"><span class="rf3-ico">${ri(k,18)}</span><div><small>${a}</small><b class="${c||''}">${b}</b></div></div>`;
  const top=`<div class="rf3-sum">${sum('members','TOTAL INVITED',A.total)}${sum('star','VALID (DEPOSITED)',A.valid,'g')}${sum('up','ACTIVE TODAY',A.activeNow)}</div>
   <div class="rf3-row mid"><div class="rf3-seg"><button data-rfmem="players" class="${rfMem==='players'?'on':''}">Players · ${A.members.length}</button><button data-rfmem="agents" class="${rfMem==='agents'?'on':''}">Agents · ${A.agents.length}</button></div>
   <div class="rf3-sr">${ri('search',14)}<input id="rf-qi" inputmode="search" autocomplete="off" placeholder="Search by player ID" value="${esc(rfQ)}"></div></div>`;
  let box;
  if(rfMem==='players'){const L=A.members.filter(F);
    const rows=L.map(m=>`<div class="rf3-tr rf3-cm"><span class="rf3-tl"><b class="rf3-av">${rfLetter(m.name)}</b><span class="nm">${esc(m.name||'Player')}<small>ID ${m.uid}</small></span></span><span><em class="rf3-chip ${m.active?'ok':'off'}">${m.active?'Active':'Not active'}</em>${m.valid?' <em class="rf3-chip v">VALID</em>':''}</span><span>${day(m.joined)}</span><span>${rfAgo(m.last)}</span></div>`).join('');
    box=rfBox('rf3-cm',['PLAYER','STATUS','JOINED','LAST ONLINE'],rows,`${L.length} player${L.length===1?'':'s'}${q?' found':''}`,`Valid = deposited <b>${money(A.minDeposit)}+</b>`,q?'No player with that ID.':'No players yet.<br>Share your link to invite friends.');
  }else{const L=A.agents.filter(F);
    const rows=L.map(m=>`<div class="rf3-tr rf3-ca"><span class="rf3-tl"><b class="rf3-av">A</b><span class="nm">Agent<small>ID ${m.uid}</small></span></span><span>${m.today}</span><span>${m.total}</span><span>${money(m.rechargeToday)}</span><span>${money(m.recharge)}</span></div>`).join('');
    box=rfBox('rf3-ca',['AGENT','TODAY PLAYERS','TOTAL PLAYERS','TODAY RECHARGE','TOTAL RECHARGE'],rows,`${L.length} agent${L.length===1?'':'s'} · your Level 2 team`,'Agents = your players who invite others','None of your players has invited friends yet.<br>Those are your Level 2 players.');}
  return top+box}
function rfTemplates(A){const url=inviteUrl(A);
  return `<div class="rf3-invw"><div class="rf3-inv-l"><div class="rf3-idc"><small>YOUR INVITE CODE</small><div class="code">${A.code}</div><div class="rf3-lk"><span id="ag-link">${esc(url)}</span><button id="rf-copy">COPY</button></div></div>
   <div class="rf3-share"><button class="wa" data-sh="wa">${ri('templates',20)}WhatsApp</button><button class="fb" data-sh="fb">${ri('share',20)}Facebook</button><button class="tg" data-sh="tg">${ri('send',20)}Telegram</button><button class="mo" data-sh="more">${ri('share',20)}More</button></div>
   <div class="rf3-card tip"><small>TIP</small><p>Friends who deposit <b class="g">${money(A.minDeposit)}+</b> count as valid members. Every bet they place earns you <b class="gr">${pct(A.rates.l1)}</b>.</p></div>
   <p class="rf3-fine">Honest invitations only. No fake winnings or earnings claims. 18+ only.</p></div>
  <div class="rf3-msg"><div class="rf3-seg">${['Friendly','Detailed','Short'].map((n,i)=>`<button data-rftpl="${i}" class="${i===rfTpl?'on':''}">${n}</button>`).join('')}</div><div class="rf3-bubble">${esc(tplText(A,rfTpl))}</div><button class="rf3-copy" id="ag-copy">${ri('copy',16)}COPY MESSAGE</button></div></div>`}
function rfStore(A){return window.rfStoreBody?window.rfStoreBody(A):`<div class="rf2-panel rf2-soft"><h4>Chips Store</h4><p>The Chips Store is for approved Coin Sellers. Sellers buy chips in bulk and send them to players. Contact Customer Support to ask about becoming a seller.</p></div>`}
function rfGate(A){
  const g=A.gate;
  return `<div class="rf2-gate"><div class="rf2-panel"><h3>Create your Refer &amp; Earn account</h3><p>Earn commission on the bets of friends you invite. Two quick steps:</p>
  <div class="gate-step ${g.verified?'done':''}"><i>${g.verified?'✓':'1'}</i><div><b>Verify your phone number</b><small>${g.verified?'Verified '+esc(g.mobile):'We send a 6-digit SMS code to your number.'}</small></div>${g.verified?'':'<button class="btn-gold" id="rf-vphone">VERIFY</button>'}</div>
  <div class="gate-step ${g.joined?'done':''}"><i>2</i><div><b>Create your account</b><small>Unlocks your invite link, commission and withdrawals.</small></div><button class="btn-gold" id="rf-join" ${g.verified?'':'disabled'}>CREATE</button></div>
  <p class="rf2-note">Players who already have commission can withdraw it after these two steps. Deposit commission is no longer paid; you earn on bets (two levels).</p></div></div>`}
window.rfSetTab=t=>{rfTab=t};
async function frameRefer(sc,A){
  const url=inviteUrl(A);
  if(!A.gate.joined){paint(sc,frame('Refer & Earn','',rfGate(A)));
    if($('#rf-vphone'))$('#rf-vphone').onclick=()=>window.phoneSheet(()=>render());
    if($('#rf-join'))$('#rf-join').onclick=async e=>{e.currentTarget.disabled=true;try{await api('/api/agent/join',{},crypto.randomUUID());toast('Refer & Earn account created');render()}catch(x){toast(x.message);e.currentTarget.disabled=false}};
    return}
  const TABS=RF_TABS_FOR(A);if(!TABS.some(t=>t[0]===rfTab))rfTab='commission';
  const body={store:rfStore,commission:rfCommission,members:rfMembers,how:rfHow,ranking:rfRanking,templates:rfTemplates}[rfTab](A);
  paint(sc,frame('Refer & Earn','',`<div class="rf3"><nav class="rf3-rail" aria-label="Refer and earn sections">${TABS.map(([k,n,b])=>`<button data-rftab="${k}" class="${k===rfTab?'on':''}">${ri(k,22)}<span>${n}</span>${b?`<i>${b}</i>`:''}</button>`).join('')}</nav><div class="rf3-main t-${rfTab}">${body}</div></div>`,{right:`<span class="rf3-hr"><button class="rf3-invb" id="rf-inv">${ri('share',14)}Invite</button><button class="rf2-wd" id="rf-wd">Withdraw</button></span>`}));
  const re=()=>keepFocusRender(()=>PAGES.agent($('#page-screen')));
  $('#rf-wd').onclick=()=>{sfx.click();go('cwd')};
  $('#rf-inv').onclick=()=>{sfx.click();rfTab='templates';render()};
  $$('[data-rftab]').forEach(b=>b.onclick=()=>{rfTab=b.dataset.rftab;sfx.click();render()});
  $$('[data-rfsub]').forEach(b=>b.onclick=()=>{rfSub=b.dataset.rfsub;re()});
  $$('[data-rfmem]').forEach(b=>b.onclick=()=>{rfMem=b.dataset.rfmem;re()});
  $$('[data-rftpl]').forEach(b=>b.onclick=()=>{rfTpl=+b.dataset.rftpl;re()});
  $$('[data-rfslide]').forEach(b=>b.onclick=()=>{rfSlide=+b.dataset.rfslide;re()});
  if($('#rf-q'))$('#rf-q').onclick=()=>{rfOpenQ=!rfOpenQ;if(!rfOpenQ)rfQ='';re();setTimeout(()=>$('#rf-qi')&&$('#rf-qi').focus(),30)};
  if($('#rf-qi'))$('#rf-qi').oninput=e=>{rfQ=e.target.value;const p=e.target.selectionStart;re();const n=$('#rf-qi');if(n){n.focus();n.setSelectionRange(p,p)}};
  const text=tplText(A,rfTpl);
  if($('#rf-copy'))$('#rf-copy').onclick=()=>copyText(url,'Invite link copied');
  if($('#ag-link'))$('#ag-link').onclick=()=>copyText(url,'Invite link copied');
  if($('#ag-copy'))$('#ag-copy').onclick=()=>copyText(text,'Invite message copied');
  $$('[data-sh]').forEach(b=>b.onclick=async()=>{const k=b.dataset.sh,t=encodeURIComponent(text);
    if(k==='more'){if(window.VelvetNative?.share){try{VelvetNative.share(text);return}catch{}}if(navigator.share){try{await navigator.share({title:'Sitara Royale',text,url});return}catch(e){if(e.name==='AbortError')return}}copyText(text,'Invite message copied');return}
    const u=k==='wa'?'https://wa.me/?text='+t:k==='fb'?'https://www.facebook.com/sharer/sharer.php?u='+encodeURIComponent(url):'https://t.me/share/url?url='+encodeURIComponent(url)+'&text='+t;
    if(!openExternal(u,text))copyText(text,'Invite message copied')});
  window.rfStoreWire&&window.rfStoreWire(A,re);
}
PAGES.agent=async sc=>{const [A]=await Promise.all([api('/api/agent'),loadWallet()]);await loadMe();await frameRefer(sc,A)};

/* ---------- Withdraw Details (commission) ---------- */
const recStatus=r=>r.held?['Under review','wait']:r.status==='approved'?['Success','ok']:r.status==='rejected'?['Failed','bad']:r.status==='cancelled'?['Cancelled','off']:['Waiting','wait'];
const recCard=r=>{const [t,c]=recStatus(r);const ac=(()=>{try{return r.details||''}catch{return ''}})();
  return `<div class="rec2"><span class="rec2-st ${c}">${t}</span><small class="rec2-k">${r.kind==='deposit'?'Recharge':r.source==='commission'?'Commission extract':'Extract'}</small><b class="rec2-amt">Rs${fmt(r.amount)}.00</b>
  <div class="rec2-r"><span>Payment</span><b>${esc(String(ac).split(' · ')[0]||'—')}</b></div><div class="rec2-r"><span>Time</span><b>${new Date(r.created).toLocaleString()}</b></div><div class="rec2-r"><span>${r.kind==='deposit'?'Recharge':'Withdraw'} ID</span><b>${r.ref||String(r.id).padStart(8,'0')}</b></div>${String(ac).includes(' · ')?`<div class="rec2-r"><span>Name · Number</span><b>${esc(String(ac).split(' · ').slice(1).join(' · '))}</b></div>`:''}${r.note&&!r.held?`<div class="rec2-r"><span>Note</span><b>${esc(r.note)}</b></div>`:''}${r.status==='pending'&&!r.held?`<button class="wl-cancel" data-cancel="${r.id}">CANCEL REQUEST</button>`:''}</div>`};
PAGES.cwd=async sc=>{
  const [A]=await Promise.all([api('/api/agent'),loadWallet()]);
  if(!A.gate.joined){go('agent',undefined,true);return}
  const L=A.limits.cwd,left=L.daily-L.used,accs=A.accounts;if(!accs.find(a=>a.id===rfAcc))rfAcc=accs[0]?.id||0;
  const acc=accs.find(a=>a.id===rfAcc),enough=A.stored>=L.min,canGo=enough&&!A.block&&left>0;
  const hint=A.block||(!enough?`Reach Rs ${fmt(L.min)} to unlock withdrawals`:left<=0?`Daily limit reached (${L.daily} per day). Try again tomorrow.`:'');
  if(enough&&(!rfAmt||rfAmt>A.stored||rfAmt<L.min||rfAmt>L.max))rfAmt=Math.min(A.stored,L.max);
  paint(sc,frame('Withdraw Details','',`<div class="cwd cwd-fit"><div class="cwd-card cw2-card"><div class="cwd-g">${GFX.coins}</div><small>COMMISSION COLLECTED</small><b>Rs${A.stored.toLocaleString('en-US')}</b>
    ${enough?`<p>You can withdraw Rs ${fmt(L.min)} – Rs ${fmt(L.max)} each time</p><input id="rf-amt" inputmode="numeric" maxlength="6" autocomplete="off" aria-label="Amount" placeholder="Amount ${fmt(L.min)} – ${fmt(L.max)}" value="${rfAmt||''}">`:''}
    <div class="form-error" id="rf-err" role="alert"></div><button class="cwd-go ${canGo?'':'lock'}" id="rf-go" ${canGo?'':'disabled'}>${canGo?'WITHDRAW':'🔒 WITHDRAW'}</button>${hint?`<p class="rf-why">${esc(hint)}</p>`:''}</div>
    <div class="cwd-m"><h4>Withdraw Method</h4><button type="button" class="cwd-row" id="rf-pick">${acc?`<i>▤</i><span><b>${esc(METHOD[acc.method])}${acc.bank?' · '+esc(acc.bank):''}</b><small>${esc(acc.title)} · ${esc(acc.number)}</small></span><em>›</em>`:'<i>＋</i><span><b>Link account</b><small>Easypaisa, JazzCash or bank</small></span><em>›</em>'}</button></div>
</div>`,{right:'<button class="rf2-wd ghost" id="rf-rec2">records</button>'}));
  $('#rf-rec2').onclick=()=>go('records','commission');
  if($('#rf-amt'))$('#rf-amt').oninput=e=>{rfAmt=Number(String(e.target.value).replace(/\D/g,''))||0};
  $('#rf-pick').onclick=()=>{if(!accs.length){go('bank','commission');return}acctSheet(accs,id=>{rfAcc=id;render()},()=>go('bank','commission'))};
  if($('#rf-go'))$('#rf-go').onclick=async e=>{const err=$('#rf-err');err.textContent='';
    if(!rfAcc){toast('Link a commission payout account first.');go('bank','commission');return}
    if(!rfAmt||rfAmt<L.min||rfAmt>L.max){err.textContent='Enter an amount from '+fmt(L.min)+' to '+fmt(L.max)+' VC.';return}
    if(rfAmt>A.stored){err.textContent='Your commission balance is '+fmt(A.stored)+' VC.';return}
    const b=e.currentTarget;b.disabled=true;
    try{await api('/api/agent/withdraw',{amount:rfAmt,accountId:rfAcc},crypto.randomUUID());rfAmt=0;toast('Withdrawal request sent. The administrator will pay your account.');render()}catch(x){err.textContent=x.message;b.disabled=false}};
};

/* ---------- Rewards ---------- */

/* ---------- Leaderboard ---------- */
let bdPeriod='day',bdGame='all';
PAGES.board=async sc=>{
  const d=await api('/api/leaderboard?period='+bdPeriod+'&game='+bdGame);
  const P=[['day','Today'],['week','7 days'],['month','30 days']],G=[['all','All games'],['slots','Slots']];
  const medal=i=>['🥇','🥈','🥉'][i]||'#'+(i+1);
  paint(sc,frame('Leaderboard','TOP PLAYERS BY NET WINNINGS',`<div class="rec-chips">${P.map(p=>`<button data-bp="${p[0]}" class="${p[0]===bdPeriod?'on':''}">${p[1]}</button>`).join('')}</div><div class="rec-chips">${G.map(p=>`<button data-bg="${p[0]}" class="${p[0]===bdGame?'on':''}">${p[1]}</button>`).join('')}</div>
  ${d.prizes?`<section class="ac-card"><h3>PRIZES</h3><p class="small">${esc(d.prizes)}</p></section>`:''}
  <section class="ac-card bd-list"><h3>NET WINNINGS (WIN − STAKE)</h3>${d.top.length?d.top.map((t,i)=>`<div class="bd-row ${t.me?'me':''}"><span class="bd-rank">${medal(i)}</span><span class="bd-who">${esc(t.who)}${t.me?' <em>you</em>':''}</span><span class="bd-net"><span class="coin">V</span>${fmt(t.net)}</span></div>`).join(''):'<p class="muted small">No winners yet in this period. Play a few rounds to take the first place.</p>'}
  ${d.me?`<p class="small gold">Your rank: #${d.me.rank} · ${fmt(d.me.net)} VC</p>`:'<p class="muted small">You are not in the top 25 for this period yet.</p>'}</section>
  <p class="muted small">Names are partly hidden. Only wins above stakes count. Virtual coins, for fun.</p>`));
  $$('[data-bp]').forEach(b=>b.onclick=()=>{bdPeriod=b.dataset.bp;render()});$$('[data-bg]').forEach(b=>b.onclick=()=>{bdGame=b.dataset.bg;render()});
};

/* ---------- Records ---------- */
const REC=[['cash','Cash'],['bets','Bets'],['pnl','Profit/Loss'],['deposit','Deposits'],['withdraw','Withdrawals'],['commission','Commission'],['ledger','Transactions']];
const KIND={deposit:'Deposit approved',withdraw_hold:'Withdrawal requested',withdraw_refund:'Withdrawal returned',commission:'Commission moved',admin_grant:'Added by administrator',bonus:'Bonus',signup:'Welcome bonus',bet:'Bet',win:'Win',round:'Round'};
PAGES.records=async(sc,kind='bets')=>{
  const chips=`<div class="rec-chips">${REC.map(([k,n])=>`<button data-rec="${k}" class="${k===kind?'on':''}">${n}</button>`).join('')}</div>`;
  let body='',more=null;
  if(kind==='bets'){const d=await api('/api/records/bets');body=betRows(d.rows);more=d.more?{k:'bets',before:d.rows.at(-1).created}:null}
  else if(kind==='ledger'){const d=await api('/api/records/ledger');body=ledRows(d.rows);more=d.more?{k:'ledger',before:d.rows.at(-1).id}:null}
  else if(kind==='pnl'){const d=await api('/api/records/pnl?tz='+(-new Date().getTimezoneOffset()));body=pnl(d)}
  else if(kind==='cash'){const d=await api('/api/records/cash');body=`<div class="cash-list">${window.cashRows(d.rows)}</div>`}
  else{await loadWallet();const rows=kind==='commission'?W.requests.filter(r=>r.kind==='withdraw'&&r.source==='commission'):kind==='withdraw'?W.requests.filter(r=>r.kind==='withdraw'&&r.source!=='commission'):W.requests.filter(r=>r.kind===kind);body=rows.length?`<div class="ac-card">${rows.map(reqRow).join('')}</div>`:'<div class="ac-card"><p class="muted">Nothing here yet.</p></div>'}
  paint(sc,frame((kind==='commission'?'Commission':kind==='withdraw'?'Withdraw':REC.find(r=>r[0]===kind)[1])+' Records','',chips+`<div id="rec-body">${body}</div>${more?'<button class="btn-outline wide" id="rec-more" style="margin-top:12px">LOAD MORE</button>':''}`));
  $$('[data-rec]').forEach(b=>b.onclick=()=>go('records',b.dataset.rec,true));
  $$('[data-cancel]').forEach(b=>b.onclick=async()=>{b.disabled=true;try{const d=await api('/api/wallet/cancel',{id:+b.dataset.cancel},crypto.randomUUID());setBalance(d.balance);toast('Request cancelled');render()}catch(e){toast(e.message);b.disabled=false}});
  if(more)$('#rec-more').onclick=async e=>{const btn=e.currentTarget;btn.disabled=true;try{
    const d=await api('/api/records/'+more.k+'?before='+more.before);const h=document.createElement('div');h.innerHTML=more.k==='bets'?betRows(d.rows,true):ledRows(d.rows,true);$('#rec-body .rec-list').append(...h.children);
    if(d.more){more.before=more.k==='bets'?d.rows.at(-1).created:d.rows.at(-1).id;btn.disabled=false}else btn.remove()}catch(x){toast(x.message);btn.disabled=false}};
};
function betRows(rows,bare){
  if(!rows.length&&!bare)return '<div class="ac-card"><p class="muted">No bets yet. Pick a game and play!</p></div>';
  const items=rows.map(r=>{const net=r.status==='done'?r.payout-r.bet:0;return `<div class="rec-row"><div><b>${esc(r.name)}</b><small>${when(r.created)} · <code>${esc(String(r.id).slice(0,8))}</code></small></div><div class="rec-n"><small>BET ${fmt(r.bet)}</small><b class="${cls(net)}">${r.status==='done'?sgn(net):'IN PLAY'}</b></div></div>`}).join('');
  return bare?items:`<div class="ac-card rec-list">${items}</div>`;
}
function ledRows(rows,bare){
  if(!rows.length&&!bare)return '<div class="ac-card"><p class="muted">No transactions yet.</p></div>';
  const items=rows.map(r=>`<div class="rec-row"><div><b>${esc(r.reason||KIND[r.kind]||r.kind)}</b><small>${when(r.created)}</small></div><div class="rec-n"><b class="${cls(r.delta)}">${sgn(r.delta)}</b><small>BAL ${fmt(r.balance)}</small></div></div>`).join('');
  return bare?items:`<div class="ac-card rec-list">${items}</div>`;
}
function pnl(d){
  const t=d.total;
  return `<div class="ag-stats"><div><small>ROUNDS</small><b>${fmt(t.rounds)}</b></div><div><small>TOTAL BET</small><b>${fmt(t.wagered)}</b></div><div><small>TOTAL RETURNED</small><b>${fmt(t.returned)}</b></div><div><small>NET</small><b class="${cls(t.net)}">${sgn(t.net)}</b></div></div>
  <section class="ac-card"><h3>BY GAME (LAST 30 DAYS)</h3>${d.games.length?d.games.map(g=>`<div class="rec-row"><div><b>${esc(g.name)}</b><small>${fmt(g.rounds)} rounds · bet ${fmt(g.wagered)}</small></div><div class="rec-n"><b class="${cls(g.net)}">${sgn(g.net)}</b></div></div>`).join(''):'<p class="muted">No rounds yet.</p>'}</section>
  <section class="ac-card"><h3>BY DAY</h3>${d.days.length?d.days.map(g=>`<div class="rec-row"><div><b>${esc(g.day)}</b><small>${fmt(g.rounds)} rounds · bet ${fmt(g.wagered)}</small></div><div class="rec-n"><b class="${cls(g.net)}">${sgn(g.net)}</b></div></div>`).join(''):'<p class="muted">No rounds yet.</p>'}</section>`;
}

/* ---------- side drawer ---------- */
function drawer(){let d=$('#drawer');if(!d){d=document.createElement('div');d.id='drawer';d.className='drawer hidden';
  d.innerHTML=`<div class="dr-bg"></div><aside class="dr-panel"><div class="dr-head"><span class="brand-mark">★</span><div><b>SITARA ROYALE</b><small id="dr-who"></small></div></div><nav id="dr-nav"></nav></aside>`;$('#app').appendChild(d);d.querySelector('.dr-bg').onclick=closeDrawer}return d}
function openDrawer(){
  if(!me||me.role!=='player')return;const d=drawer();
  const items=[['🏦','Bank Accounts',()=>go('bank')],['🏅','Leaderboard',()=>go('board')],['🔒','Security',()=>go('security')],['⚙️','Settings',()=>window.openSettings&&openSettings()],['❓','How To Play',()=>help()],...(native?[]:[['📲','Download App',()=>{location.href='/app.apk'}]]),['🚪','Sign Out',()=>logout()]];
  $('#dr-who').textContent=me.name+' · UID '+me.uid;
  $('#dr-nav').innerHTML=items.map((it,i)=>`<button data-d="${i}"><i>${it[0]}</i>${it[1]}</button>`).join('');
  $$('#dr-nav button').forEach(b=>b.onclick=()=>{sfx.click();closeDrawer();items[+b.dataset.d][2]()});
  d.classList.remove('hidden');requestAnimationFrame(()=>d.classList.add('open'));
}
function closeDrawer(){const d=$('#drawer');if(!d)return;d.classList.remove('open');setTimeout(()=>{if(!d.classList.contains('open'))d.classList.add('hidden')},220)}
window.closeDrawer=closeDrawer;

/* ---------- entry points ---------- */
const tapGo=(id,fn)=>{const el=$('#'+id);if(el)el.onclick=()=>{sfx.click();fn()}};
tapGo('home-nav',()=>{if(current)leaveGame();if(!current)home()});
tapGo('wallet-nav',()=>openWallet('deposit'));tapGo('agent-nav',()=>go('agent'));tapGo('rewards-nav',()=>openPromo('checkin'));tapGo('me-nav',()=>openProfilePopup());
tapGo('menu-btn',openDrawer);
const pill=$('#wallet-pill');
if(pill){pill.onclick=e=>{if(e.target.closest('#bal-refresh'))return;sfx.click();openWallet('deposit')}}
const rb=$('#bal-refresh');if(rb)rb.onclick=async e=>{e.stopPropagation();rb.classList.add('spin');try{await sync();toast('Balance updated')}catch(x){toast(x.message)}setTimeout(()=>rb.classList.remove('spin'),600)};
if($('#profile-button'))$('#profile-button').onclick=()=>window.openProfilePopup&&window.openProfilePopup();
window.onMe=(()=>{const prev=window.onMe;return()=>{prev&&prev();if(me&&$('#profile-button'))$('#profile-button').textContent=initial();levelUp()}})();
function levelUp(){
  if(!me||!me.uid)return;const k='velvet.lv.'+me.uid,prev=Number(localStorage.getItem(k)||0);localStorage.setItem(k,String(me.level));
  if(prev&&me.level>prev){toast(`🎉 LEVEL UP! You are now Level ${me.level} · ${me.levelName}`);try{sfx.win(3);Fx.rain(60,1800)}catch{}}
}
$$('[data-apk]').forEach(b=>{if(native)b.classList.add('hidden');else b.onclick=()=>{location.href='/app.apk'}});

/* "Not enough VC" prompt */
let lastPrompt=0;
window.needVC=()=>{
  if(Date.now()-lastPrompt<15000||!me||me.role!=='player')return;lastPrompt=Date.now();
  modal('Not enough VC',`<p>Your balance is <b>${fmt(me.balance)} VC</b>. Add VC from the Wallet to keep playing.</p><div class="btn-row"><button class="btn-gold" id="nv-dep">＋ DEPOSIT</button><button class="btn-outline" id="nv-close">LATER</button></div>`);
  $('#nv-dep').onclick=()=>{$('#close-modal').click();setTimeout(()=>openWallet('deposit'),150)};$('#nv-close').onclick=()=>$('#close-modal').click();
};
const baseToast=window.toast;
window.toast=function(msg,...a){const r=baseToast.call(this,msg,...a);if(typeof msg==='string'&&/^Not enough VC/.test(msg)&&document.body.classList.contains('in-game'))setTimeout(window.needVC,350);return r};

/* announcement bar: real big wins from the server, names masked */
const FALLBACK='🔥 Big wins from the tables appear here as they happen';
function paintMarquee(items){
  const tr=$('#mq-track');if(!tr)return;
  const parts=items.length?items.slice(0,12).map(w=>`🔥 <b>${esc(w.who)}</b> won <b>${fmt(w.won)} VC</b> on ${esc(w.game)}`):[FALLBACK];
  const line=parts.join(' &nbsp;·&nbsp; ')+' &nbsp;·&nbsp; 💎 All games are trusted &nbsp;·&nbsp;&nbsp;';
  const html=`<span>${line}</span><span>${line}</span>`;
  if(tr.dataset.sig===html)return;tr.dataset.sig=html;tr.innerHTML=html;
  tr.style.animationDuration=Math.max(28,Math.round(line.replace(/<[^>]+>/g,'').length*.28))+'s';
}
async function winners(){try{if(!me||me.role!=='player'||document.hidden)return;const d=await api('/api/winners');paintMarquee(d.items||[])}catch{}}
setTimeout(winners,1500);setInterval(winners,60000);
const fastCheck=setInterval(()=>{if(me&&me.role==='player'){clearInterval(fastCheck);winners()}},700);

/* ================= v11: email verification, forgot password, customer support ================= */
const SAFEKEY='SAFE';
const setSafe=s=>{if(s){window.SAFE=s;paintVerify()}};
function paintVerify(){
  const bar=$('#verify-bar');if(!bar)return;const s=window.SAFE;
  const show=!!(me&&me.role==='player'&&s&&s.configured&&s.needVerify);
  bar.classList.toggle('hidden',!show);
  if(show)bar.querySelector('span').textContent='Verify your email to start playing';
  const nav=$('#me-nav');if(nav)nav.classList.toggle('dot',show||window.SPN>0);
}
window.setSafe=setSafe;window.openVerify=()=>go('verify');window.openSupport=()=>go('support');
if($('#verify-bar'))$('#verify-bar').onclick=()=>{sfx.click();go('verify')};

let vTimer=0;
const vfFrame=(sub,body)=>frame('Verify Email',sub,body);
PAGES.verify=async sc=>{
  await loadMe();const s=window.SAFE||{};
  if(s.verified){paint(sc,vfFrame('DONE',`<section class="ac-card sp-center"><div class="sp-big">✅</div><h3>EMAIL VERIFIED</h3><p class="muted">Your email is verified. You can link payout accounts and withdraw.</p></section>`));return}
  if(!s.configured){paint(sc,vfFrame('NOT ACTIVE',`<section class="ac-card sp-center"><div class="sp-big">🛠️</div><h3>NOT SWITCHED ON YET</h3><p class="muted">Email verification is not active right now. You can keep playing. We will ask you to verify when it is switched on.</p></section>`));return}
  let st={resendIn:0};try{st=await api('/api/verify/status')}catch{}
  let left=st.resendIn||0,sent=left>0;
  paint(sc,vfFrame('FREE · TAKES 1 MINUTE',`
   <section class="ac-card"><h3>CHECK YOUR EMAIL</h3>
    <p class="muted" id="vf-msg"></p>
    <label class="fp-l">6-DIGIT CODE<input id="vf-code" class="pg-in sp-code" inputmode="numeric" pattern="[0-9]*" autocomplete="one-time-code" maxlength="6" placeholder="• • • • • •"></label>
    <div class="form-error" id="vf-err" role="alert"></div>
    <button class="btn-gold wide" id="vf-go">VERIFY</button>
    <button class="btn-outline wide sp-gap" id="vf-send" type="button"></button>
    <p class="muted small">The email comes from Sitara Royale and can take up to a minute. Look in the <b>Spam / Junk</b> folder too. The code works for 15 minutes. Wrong email? Contact Customer Support.</p></section>`));
  const paintMsg=()=>{const m=$('#vf-msg'),b=$('#vf-send');if(!m||!b)return false;
    m.innerHTML=sent?`We sent a 6-digit code to <b>${esc(s.email||'your email')}</b>. Type it below.`:`Tap <b>SEND CODE</b> and we will email a 6-digit code to <b>${esc(s.email||'your email')}</b>.`;
    b.disabled=left>0;b.textContent=left>0?`RESEND IN ${left}s`:(sent?'SEND A NEW CODE':'SEND CODE');return true};
  paintMsg();clearInterval(vTimer);vTimer=setInterval(()=>{if(!paintMsg()){clearInterval(vTimer);return}if(left>0){left--;paintMsg()}},1000);
  $('#vf-send').onclick=async()=>{const err=$('#vf-err');err.textContent='';$('#vf-send').disabled=true;
    try{const d=await api('/api/verify/send',{});if(d.verified){setSafe({...s,verified:true,needVerify:false});render();return}sent=true;left=d.resendIn||60;paintMsg();toast('Code sent. Check your email.')}
    catch(e){err.textContent=e.message;const m=/(\d+) seconds/.exec(e.message);left=m?+m[1]:0;paintMsg()}};
  $('#vf-go').onclick=async()=>{const err=$('#vf-err');err.textContent='';const c=$('#vf-code').value.replace(/\D/g,'');if(c.length!==6){err.textContent='Type the 6-digit code from the email.';return}
    $('#vf-go').disabled=true;
    try{const d=await api('/api/verify/confirm',{code:c});clearInterval(vTimer);setSafe(d);toast('✅ Email verified');try{sfx.win(2)}catch{}render()}
    catch(e){err.textContent=e.message;$('#vf-go').disabled=false}};
  $('#vf-code').oninput=e=>{e.target.value=e.target.value.replace(/\D/g,'').slice(0,6)};
};

/* blocking verification screen: shown right after sign-up / sign-in until the emailed code is confirmed */
window.verifyGate=(info)=>new Promise(async resolve=>{
  let g=$('#verify-gate');if(!g){g=document.createElement('div');g.id='verify-gate';g.className='vgate';document.body.appendChild(g)}
  const email=esc((info&&info.email)||'your email');let left=0,sent=false,timer=0;
  g.innerHTML=`<section class="vgate-card" role="dialog" aria-modal="true" aria-labelledby="vg-title"><div class="vgate-ico">✉️</div><h2 id="vg-title">Verify your email</h2>
   <p class="muted" id="vg-msg">Sending a 6-digit code to <b>${email}</b>…</p>
   <input id="vg-code" class="pg-in sp-code" inputmode="numeric" pattern="[0-9]*" autocomplete="one-time-code" maxlength="6" placeholder="• • • • • •" aria-label="6-digit code">
   <div class="form-error" id="vg-err" role="alert"></div>
   <button class="btn-gold wide" id="vg-go" type="button">VERIFY &amp; ENTER</button>
   <button class="btn-outline wide sp-gap" id="vg-send" type="button" disabled>…</button>
   <p class="muted small">Check the <b>Spam / Junk</b> folder too. The code works for 15 minutes.<br>Wrong email address? <a href="#" id="vg-out" class="apk-link">Sign out</a> and create the account again with the correct one.</p></section>`;
  g.classList.add('show');document.body.classList.add('vg-open');
  const paint=()=>{const m=$('#vg-msg'),b=$('#vg-send');if(!m||!b)return false;
    m.innerHTML=sent?`We sent a 6-digit code to <b>${email}</b>. Type it below to enter the game.`:`Tap <b>SEND CODE</b> to get a 6-digit code at <b>${email}</b>.`;
    b.disabled=left>0;b.textContent=left>0?`SEND A NEW CODE IN ${left}s`:(sent?'SEND A NEW CODE':'SEND CODE');return true};
  const send=async(quiet)=>{const err=$('#vg-err');if(!quiet)err.textContent='';$('#vg-send').disabled=true;
    try{const d=await api('/api/verify/send',{});if(d.verified){done({...(window.SAFE||{}),verified:true,needVerify:false});return}sent=true;left=d.resendIn||60;paint()}
    catch(e){const m=/(\d+) seconds/.exec(e.message);if(m){sent=true;left=+m[1]}else if(!quiet)err.textContent=e.message;paint()}};
  const done=info2=>{clearInterval(timer);g.classList.remove('show');document.body.classList.remove('vg-open');g.innerHTML='';setSafe(info2);try{sfx.win(2)}catch{}resolve(info2)};
  $('#vg-go').onclick=async()=>{const err=$('#vg-err');err.textContent='';const c=$('#vg-code').value.replace(/\D/g,'');if(c.length!==6){err.textContent='Type the 6-digit code from the email.';return}
    $('#vg-go').disabled=true;try{const d=await api('/api/verify/confirm',{code:c});done({...(window.SAFE||{}),...d,needVerify:false,verified:true})}catch(e){err.textContent=e.message;$('#vg-go').disabled=false}};
  $('#vg-send').onclick=()=>send(false);
  $('#vg-code').oninput=e=>{e.target.value=e.target.value.replace(/\D/g,'').slice(0,6);if(e.target.value.length===6)$('#vg-go').click()};
  $('#vg-code').onkeydown=e=>{if(e.key==='Enter')$('#vg-go').click()};
  $('#vg-out').onclick=e=>{e.preventDefault();logout()};
  timer=setInterval(()=>{if(!$('#vg-send')){clearInterval(timer);return}if(left>0){left--;paint()}},1000);
  let st={resendIn:0};try{st=await api('/api/verify/status')}catch{}
  if(st.verified){done({...(window.SAFE||{}),verified:true,needVerify:false});return}
  if(st.resendIn>0){sent=true;left=st.resendIn;paint()}else{paint();await send(true)}
  setTimeout(()=>{const c=$('#vg-code');if(c)c.focus()},100);
});

/* forgot password (works before sign-in): email → 6-digit code → new password */
window.openForgot=()=>{
  modal('Forgot password',`<p>Type the email address of your account. We will email you a 6-digit code, then you choose a new password.</p><label class="fp-l">EMAIL ADDRESS<input id="fp-email" class="pg-in" type="email" inputmode="email" autocapitalize="none" spellcheck="false" maxlength="120" placeholder="name@gmail.com" value="${esc((($('#email')||{}).value)||'')}"></label><div class="form-error" id="fp-err" role="alert"></div><button class="btn-gold wide" id="fp-go">EMAIL ME A CODE</button>`);
  $('#fp-go').onclick=async()=>{
    const err=$('#fp-err');err.textContent='';const b=$('#fp-go');b.disabled=true;
    try{const email=$('#fp-email').value.trim();await api('/api/reset/start',{email});fpNew(email)}
    catch(e){err.textContent=e.message;b.disabled=false}};
};
function fpNew(email){
  $('#modal-content').innerHTML=`<p>If <b>${esc(email)}</b> has an account, we just sent a 6-digit code. Check the <b>Spam</b> folder too. It can take a minute.</p><label class="fp-l">6-DIGIT CODE<input id="fp-code" class="pg-in sp-code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="• • • • • •"></label><label class="fp-l">NEW PASSWORD (10+ characters)<input id="fp-pw" class="pg-in" type="password" autocomplete="new-password" maxlength="128"></label><label class="fp-l">REPEAT PASSWORD<input id="fp-pw2" class="pg-in" type="password" autocomplete="new-password" maxlength="128"></label><div class="form-error" id="fp-err" role="alert"></div><button class="btn-gold wide" id="fp-save">SAVE NEW PASSWORD</button><button class="btn-outline wide sp-gap" id="fp-again" type="button">SEND THE CODE AGAIN</button>`;
  $('#fp-code').oninput=e=>{e.target.value=e.target.value.replace(/\D/g,'').slice(0,6)};
  $('#fp-again').onclick=async()=>{const err=$('#fp-err');err.textContent='';try{await api('/api/reset/start',{email});toast('Code sent again')}catch(e){err.textContent=e.message}};
  $('#fp-save').onclick=async()=>{const err=$('#fp-err');err.textContent='';const c=$('#fp-code').value,a=$('#fp-pw').value,b2=$('#fp-pw2').value;
    if(c.length!==6){err.textContent='Type the 6-digit code from the email.';return}if(a.length<10){err.textContent='Use at least 10 characters.';return}if(a!==b2){err.textContent='The two passwords are different.';return}
    $('#fp-save').disabled=true;try{await api('/api/reset/complete',{email,code:c,password:a});$('#close-modal').click();toast('Password changed. Sign in with your new password.');if($('#email'))$('#email').value=email;if($('#password'))$('#password').focus()}catch(e){err.textContent=e.message;$('#fp-save').disabled=false}};
}
if($('#forgot-link'))$('#forgot-link').onclick=e=>{e.preventDefault();openForgot()};

/* ---------- support ---------- */
window.SPN=0;let spLast=0;
function paintSpDots(){$$('.sp-dot-host').forEach(e=>e.classList.toggle('has-dot',window.SPN>0));paintVerify()}
async function pollSupport(first){
  if(!me||me.role!=='player'||document.hidden)return;
  try{const d=await api('/api/support/unread');window.SPN=d.count;
    if(!first&&d.count>spLast){toast('💬 Support replied — open Menu → Customer Support');try{sfx.click()}catch{}}
    spLast=d.count;paintSpDots()}catch{}
}
setInterval(()=>pollSupport(false),25000);
const supTimer=setInterval(()=>{if(me&&me.role==='player'){clearInterval(supTimer);pollSupport(true)}},900);
const FAQ=[['My deposit has not arrived','Deposits are checked by hand and are usually added within a few minutes. If it takes longer, tap Talk to an agent and send the amount and the payment screenshot.'],
 ['How do I withdraw?','Open Withdraw, pick an amount, choose your linked account and enter your transaction password. Requests are paid by hand.'],
 ['What are scratch cards?','Every VIP level you reach gives you 30 scratch cards, and every recharge of Rs 100 or more gives extra cards. Open Scratch on the lobby to scratch one card each day.'],
 ['How do VIP gifts work?','VIP 1 gets 5 VC every day, 10 VC every week and 15 VC every month. The gifts grow with every VIP level (your level rises as you deposit). Each gift opens on its own day: the daily gift every day, the weekly gift every Friday and the monthly gift on the 1st of every month (Pakistan time). Tap Collect on that day; the VIP Gift window shows a countdown to the next one.'],
 ['I forgot my password','Use Forgot password on the sign-in screen. If that fails, tap Talk to an agent.']];
const STATUS_SP={open:['OPEN','pending'],resolved:['SOLVED','ok']};
PAGES.support=async sc=>{
  const [c,t]=await Promise.all([api('/api/support/categories'),api('/api/support/threads')]);
  paint(sc,frame('Customer Support','WE REPLY IN THIS CHAT',`
   <section class="ac-card sp-faq"><h3>QUICK ANSWERS</h3>${FAQ.map(([q,a])=>`<details><summary>${q}</summary><p>${a}</p></details>`).join('')}</section>
   <section class="ac-card"><h3>HOW CAN WE HELP?</h3><div class="sp-cats">${c.categories.map(x=>`<button class="sp-cat" data-c="${x.id}"><i>${x.icon}</i><span><b>${esc(x.label)}</b><small>${esc(x.blurb)}</small></span><em>›</em></button>`).join('')}</div></section>
   <section class="ac-card"><h3>MY CONVERSATIONS</h3>${t.threads.length?t.threads.map(x=>`<button class="sp-th" data-t="${x.id}"><i>${x.icon}</i><span><b>${esc(x.label)}</b><small>${esc(x.last||'')}</small></span><span class="sp-th-r"><small>${when(x.updated)}</small>${x.unread?`<u class="sp-n">${x.unread}</u>`:`<s class="wl-st ${STATUS_SP[x.status][1]}">${STATUS_SP[x.status][0]}</s>`}</span></button>`).join(''):'<p class="muted">No conversations yet. Pick a topic above.</p>'}</section>
   <p class="muted small center">Never share your password or transaction password — support will never ask for them.</p>`));
  window.SPN=t.threads.reduce((n,x)=>n+x.unread,0);spLast=window.SPN;paintSpDots();
  $$('.sp-cat').forEach(b=>b.onclick=async()=>{sfx.click();b.disabled=true;try{const r=await api('/api/support/open',{category:b.dataset.c},crypto.randomUUID());go('chat',r.id)}catch(e){toast(e.message);b.disabled=false}});
  $$('.sp-th').forEach(b=>b.onclick=()=>{sfx.click();go('chat',+b.dataset.t)});
};
const msgBubble=m=>`<div class="sp-b ${m.sender}" data-id="${m.id}">${m.sender==='admin'?'<small class="sp-who">Support</small>':''}${m.body?`<p>${esc(m.body)}</p>`:''}${m.file?`<img class="sp-img" data-zoom="${esc(m.file)}" src="/secure/support/${esc(m.file)}" alt="Photo" loading="lazy">`:''}<small>${m.sender==='system'?'':when(m.created)}</small></div>`;
function shrinkImage(file){return new Promise((res,rej)=>{
  if(!/^image\//.test(file.type))return rej(Error('Choose a photo (JPG or PNG).'));
  const fr=new FileReader();
  fr.onerror=()=>rej(Error('Could not read this photo.'));
  fr.onload=()=>{const img=new Image();
    img.onload=()=>{const k=Math.min(1,1600/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);c.getContext('2d').drawImage(img,0,0,c.width,c.height);c.toBlob(b=>b?res(b):rej(Error('Could not read this photo.')),'image/jpeg',.86)};
    img.onerror=()=>rej(Error('Could not read this photo.'));img.src=fr.result};
  fr.readAsDataURL(file)})}
async function uploadPhoto(file){const blob=await shrinkImage(file);
  const r=await fetch('/secure/upload',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'image/jpeg','X-Velvet-Client':'pilot'},body:blob});
  let d={};try{d=await r.json()}catch{}if(!r.ok)throw Error(d.error||'Upload failed. Try a smaller photo.');return d.id}
let chatTimer=0;
PAGES.chat=async(sc,id)=>{
  const d=await api('/api/support/thread/'+id);let lastId=0,photos=d.messages.filter(m=>m.sender==='user'&&m.file).length,att=null,status=d.thread.status;
  document.body.classList.add('in-chat');
  const prog=()=>d.thread.needsId?`<div class="sp-prog" id="sp-prog">${['ID front','ID back','Selfie with ID'].map((n,i)=>`<span class="${photos>i?'on':''}">${photos>i?'✓':i+1} ${n}</span>`).join('')}</div>`:'';
  paint(sc,frame(esc(d.thread.label),'CUSTOMER SUPPORT',`<div class="sp-wrap"><div class="sp-msgs" id="sp-msgs"></div>${prog()}<div class="sp-comp"><div id="sp-att" class="sp-att hidden"></div>
    <div class="sp-line"><label class="sp-cam" aria-label="Add a photo">📷<input type="file" id="sp-file" accept="image/*" hidden></label><textarea id="sp-text" rows="1" maxlength="1500" placeholder="Write a message…"></textarea><button class="sp-send" id="sp-send" aria-label="Send">➤</button></div></div></div>`));
  const sc2=$('#pg-scroll');sc2.classList.add('sp-scroll');
  const box=$('#sp-msgs'),add=(msgs)=>{if(!msgs.length)return;const stick=box.scrollHeight-box.scrollTop-box.clientHeight<90;box.insertAdjacentHTML('beforeend',msgs.map(msgBubble).join(''));lastId=msgs[msgs.length-1].id;if(stick)box.scrollTop=box.scrollHeight};
  add(d.messages);box.scrollTop=d.messages.length>1?box.scrollHeight:0;
  if(status==='resolved')box.insertAdjacentHTML('beforeend','<div class="sp-b system"><p>✅ Solved. Write a message to reopen this chat.</p></div>');
  box.onclick=e=>{const z=e.target.closest('[data-zoom]');if(z)modal('Photo',`<img src="/secure/support/${esc(z.dataset.zoom)}" alt="Photo" style="width:100%;border-radius:12px;display:block">`)};
  const ta=$('#sp-text');ta.oninput=()=>{ta.style.height='auto';ta.style.height=Math.min(120,ta.scrollHeight)+'px'};
  $('#sp-file').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;const a=$('#sp-att');a.classList.remove('hidden');a.textContent='Preparing photo…';
    try{att=await uploadPhoto(f);a.innerHTML=`<img src="/secure/support/${esc(att)}" alt="Photo to send"><span>Photo ready</span><button type="button" id="sp-noatt">✕</button>`;$('#sp-noatt').onclick=()=>{att=null;a.classList.add('hidden')}}catch(x){a.classList.add('hidden');att=null;toast(x.message)}};
  let sending=false;
  $('#sp-send').onclick=async()=>{if(sending)return;const text=ta.value.trim();if(!text&&!att){toast('Write a message or add a photo.');return}
    sending=true;$('#sp-send').disabled=true;
    try{await api('/api/support/send',{threadId:id,text,fileId:att||undefined},crypto.randomUUID());if(att){photos++;const p=$('#sp-prog');if(p)p.outerHTML=prog()}ta.value='';ta.style.height='auto';att=null;$('#sp-att').classList.add('hidden');const n=await api('/api/support/thread/'+id+'?after='+lastId);add(n.messages);box.scrollTop=box.scrollHeight;sfx.click()}
    catch(x){toast(x.message)}finally{sending=false;$('#sp-send').disabled=false}};
  clearInterval(chatTimer);let tick=0;
  chatTimer=setInterval(async()=>{if(!$('#sp-msgs')||document.hidden){if(!$('#sp-msgs'))clearInterval(chatTimer);return}
    try{const n=await api('/api/support/thread/'+id+'?after='+lastId);if(n.messages.length){add(n.messages);if(n.messages.some(m=>m.sender!=='user'))try{sfx.win(1)}catch{}}}catch{}},4000);
};


/* ---------- Trust & fair play ---------- */
let trTab='results',trGame='crash';
const TR_GAMES=()=>META.map(g=>[g.id,g.name]).filter(g=>!['blackjack','trio'].includes(g[0]));
PAGES.trust=async(sc,arg)=>{
  const tabs=[['results','Results'],['fair','Fair play'],['terms','Terms'],['safe','Responsible play'],['contact','Contact']];
  let body='';
  if(trTab==='results'){
    const d=await api('/api/results?game='+encodeURIComponent(trGame));
    body=`<div class="ac-card"><label class="muted small" for="tr-game">Game</label><select id="tr-game" class="tr-sel">${TR_GAMES().map(g=>`<option value="${g[0]}" ${g[0]===trGame?'selected':''}>${esc(g[1])}</option>`).join('')}</select>
      <p class="muted small">The last finished rounds. Each has an ID you can quote to support. Names are hidden.</p></div>
      <div class="ac-card rec-list">${d.items.length?d.items.map(r=>d.live?`<div class="rec-row"><div><b>${esc(r.summary)}</b><small>Round #${r.no} · ${when(r.at)} · <code>${esc(r.id)}</code></small></div></div>`:`<div class="rec-row"><div><b>${esc(r.who)}</b><small>${when(r.at)} · <code>${esc(r.id)}</code></small></div><div class="rec-n"><small>BET ${fmt(r.bet)}</small><b class="${cls(r.payout-r.bet)}">${sgn(r.payout-r.bet)}</b></div></div>`).join(''):'<p class="muted">No finished rounds yet.</p>'}</div>`;
  }else if(trTab==='fair'){
    body=`<div class="ac-card tr-txt"><h3>HOW RESULTS ARE DECIDED</h3>
      <ul><li><b>Server-side.</b> Every card, die, spin, ball and flight is generated on our server with a cryptographically secure random generator. Your phone only shows the result. It cannot change it.</li>
      <li><b>No second chances.</b> Your bet is taken before the round starts. The result is settled once, and your balance is updated in one step.</li>
      <li><b>Published return.</b> Open any game, tap the rules button and read the <b>Return to player</b>. The percentage is what the game pays back on average over a very large number of rounds. For slots it is measured by simulating millions of spins. For all other games it is calculated exactly from the rules.</li>
      <li><b>Round IDs.</b> Every finished round has an ID shown in Bet History and in Results. Quote it to support and an administrator can look up the round.</li>
      <li><b>Live tables.</b> Roulette, Dragon vs Tiger and 7 Up Down use one result for everyone at the table.</li></ul>
      <p class="muted small">These figures are our own calculations. They are not a certificate from an outside testing laboratory.</p></div>`;
  }else if(trTab==='terms'){
    body=`<div class="ac-card tr-txt"><h3>TERMS OF USE</h3>
      <ol><li><b>Age.</b> You must be 18 or older.</li>
      <li><b>One person, one account.</b> One national ID card (CNIC) is linked to one account. Duplicate or shared accounts may be closed.</li>
      <li><b>VC.</b> VC is the in-app credit used for play. Its value and the way you add or take out money are set out in the Wallet.</li>
      <li><b>Deposits.</b> Deposits are checked and credited by an administrator after payment is confirmed. Deposited VC must be wagered once before it can be withdrawn.</li>
      <li><b>Withdrawals.</b> Withdrawals go only to a payout account linked in your name, with your transaction password. New accounts have a holding period, and each request is checked by an administrator before it is paid.</li>
      <li><b>Fair use.</b> No bots, scripts, exploiting errors, collusion or abuse of bonuses or referrals. We may void affected rounds and close the account.</li>
      <li><b>Mistakes.</b> If a round or a balance is wrong because of a technical fault, we may correct it. Contact support with the round ID.</li>
      <li><b>Availability.</b> The service may be paused for maintenance. A round already in progress will be restored when you return.</li>
      <li><b>Your data.</b> Your email, CNIC and payout details are used only to run your account, verify withdrawals and prevent fraud.</li>
      <li><b>Changes.</b> We may update these terms. Continuing to play means you accept the current version.</li></ol></div>`;
  }else if(trTab==='safe'){
    body=`<div class="ac-card tr-txt"><h3>PLAY RESPONSIBLY</h3>
      <ul><li>Play for fun. Only use money you can afford to lose. Games always carry a house edge, so nobody wins every time.</li>
      <li>Decide your limit before you start, and stop when you reach it. Never chase losses.</li>
      <li>Take regular breaks. If playing stops being fun, take a longer one.</li>
      <li>Do not play when you are upset, tired or under pressure to win money.</li>
      <li>Players under 18 must not play.</li>
      <li>If you want a break or want your account closed, contact support and we will help.</li></ul></div>`;
  }else{
    body=`<div class="ac-card tr-txt"><h3>NEED HELP?</h3><p>Our support team handles deposits, withdrawals, account problems and questions about a round. Please include the round ID if you are asking about a game result.</p><button class="btn-gold wide" id="tr-sup">OPEN CUSTOMER SUPPORT</button></div>`;
  }
  paint(sc,frame('Fair Play & Trust','Sitara Studios',`<div class="rec-chips tr-tabs">${tabs.map(t=>`<button data-trt="${t[0]}" class="${t[0]===trTab?'on':''}">${t[1]}</button>`).join('')}</div>${body}`));
  $$('[data-trt]').forEach(b=>b.onclick=()=>{trTab=b.dataset.trt;sfx.click();render()});
  const sg=$('#tr-game');if(sg)sg.onchange=()=>{trGame=sg.value;render()};
  const su=$('#tr-sup');if(su)su.onclick=()=>go('support');
};
window.openTrust=tabName=>{if(tabName)trTab=tabName;go('trust')};
$$('[data-trust]').forEach(b=>b.onclick=()=>{sfx.click();window.openTrust(b.dataset.trust)});

window.showMyLogin=first=>{
  const dv=window.deviceLogin&&deviceLogin(),id=me&&me.uid;
  const has=dv&&String(dv.id)===String(id);
  modal(first?'Save your login':'My Login ID',`<div class="ml-box">${first?'<p class="small">Your account is ready. <b>Write these down</b>: you need them if you clear the app data or play on another phone. This phone keeps you signed in.</p>':'<p class="small">Use this ID to log in on any phone.</p>'}
  <div class="ml-row"><small>PLAYER ID</small><b id="ml-id">${esc(id)}</b><button class="btn-ghost ml-c" data-c="${esc(id)}">COPY</button></div>
  ${has?`<div class="ml-row"><small>PASSWORD</small><b id="ml-pw" data-pw="${esc(dv.pw)}">••••••••••••</b><button class="btn-ghost ml-s" id="ml-show">SHOW</button><button class="btn-ghost ml-c" data-c="${esc(dv.pw)}">COPY</button></div>`:'<p class="small muted">Your password is the one you chose (it is not stored on this phone).</p>'}
  <p class="muted small">Never share your password with anyone. You can change it in Security Center.</p></div>`);
  $$('.ml-c').forEach(b=>b.onclick=async()=>{try{await navigator.clipboard.writeText(b.dataset.c);toast('Copied')}catch{toast(b.dataset.c)}});
  const sh=$('#ml-show');if(sh)sh.onclick=()=>{const e=$('#ml-pw'),on=sh.dataset.shown!=='1';sh.dataset.shown=on?'1':'0';e.textContent=on?e.dataset.pw:'••••••••••••';sh.textContent=on?'HIDE':'SHOW'};
};
window.goPage=go;
window.pgx={GFX,PAGES,api,frame,paint,go,render:()=>render(),when,short,esc,fmt,$,$$,copyText,STATUS,toast:m=>toast(m),loadMe,get me(){return me}};
})();
