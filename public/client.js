'use strict';
try{window.VelvetNative?.orientation('free')}catch{}
/* Sitara Royale — core: API, wallet, lobby, navigation. Game logic lives in slots.js, cards.js, arcade.js */
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const fmt=n=>Number(n).toLocaleString('en-US');
const reduceMotion=false;
const Games={};
const META=[
 {id:'dragon',name:'Dragon’s Vault',cat:'slots',sub:'5 reels · 9 lines · Free spins',img:'tile-dragon',badge:'HOT'},
 {id:'safari',name:'Savannah Gold',cat:'slots',sub:'Expanding wilds · Free spins',img:'tile-safari',badge:'HOT'},
 {id:'crash',name:'Skybound',cat:'arcade',sub:'Fly high · Collect in time',img:'tile-crash',badge:'LIVE'},
 {id:'chicken',name:'Chicken Crossing',cat:'arcade',sub:'Cross lanes · Cash out',img:'tile-chicken',badge:'NEW'},
 {id:'plinko',name:'Prism Plinko',cat:'arcade',sub:'Drop the ball · 3 risk levels',img:'tile-plinko',badge:''},
 {id:'roulette',name:'Royal Roulette',cat:'live',live:true,sub:'Shared table · 38 pockets',img:'tile-roulette',badge:'LIVE'},
 {id:'dragontiger',name:'Dragon vs Tiger',cat:'cards',live:true,sub:'One card each · Shared table',img:'tile-dragontiger',badge:'LIVE'},
 {id:'updown',name:'7 Up Down',cat:'live',live:true,sub:'Two dice · Shared table',img:'tile-updown',badge:'LIVE'},
 {id:'blackjack',name:'Sitara Blackjack',cat:'cards',live:true,sub:'4 seats · Live dealer',img:'tile-blackjack',badge:'LIVE'},
 {id:'trio',name:'Trio Royale',cat:'cards',live:true,sub:'4 seats · Blind raise slider',img:'tile-trio',badge:'LIVE'}
];
const CATNAME={all:'All games',slots:'Slots',cards:'Card room',live:'Live tables',arcade:'Arcade'};
let me=null,current=null,round=null,bet=100,busy=false,bonuses=[],pending=null,sound=true,audio=null,lastFocus=null,shown=0,balRaf=0;
try{pending=JSON.parse(localStorage.getItem('velvet-pending'))}catch{}
try{sound=localStorage.getItem('velvet-sound')!=='0'}catch{}

/* ---------- network ---------- */
async function api(path,body,key){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),(body&&/\/api\/(login|register)/.test(path))?30000:20000);
  try{
    const res=await fetch(path,{method:body?'POST':'GET',credentials:'same-origin',headers:body?{'Content-Type':'application/json','X-Velvet-Client':'pilot',...(key?{'X-Request-ID':key}:{})}:{},body:body?JSON.stringify(body):undefined,signal:controller.signal});
    let data;try{data=await res.json()}catch{throw Error('Server response unavailable. Reconnect to check the round.')}
    if(!res.ok){const e=Error(data.error||'Request failed');e.status=res.status;if(data.code){e.code=data.code;if(data.code==='deposit_required'&&window.showDepositGate)window.showDepositGate()}throw e}
    return data;
  }catch(e){if(e.name==='AbortError')throw Error('The server is slow to respond ('+path.replace('/api/','')+'). Check your internet and try again — your VC and rounds are safe.');throw e}
  finally{clearTimeout(timer)}
}
function savePending(value){pending=value;try{if(value)localStorage.setItem('velvet-pending',JSON.stringify(value));else localStorage.removeItem('velvet-pending')}catch{}$('#recovery').classList.toggle('hidden',!pending)}
let inflight=0;
async function mutation(path,body,key){
  key=key||crypto.randomUUID();savePending({path,body,key,userId:me.id});inflight++;
  try{const data=await api(path,body,key);savePending(null);return data}
  catch(e){if(e.status&&e.status<500)savePending(null);throw e}
  finally{inflight--}
}

/* ---------- wallet display ---------- */
function paintBal(){const t=fmt(shown);$('#balance').textContent=t;$('#game-balance').textContent=t}
function showBal(n,tween=false){
  cancelAnimationFrame(balRaf);
  if(!tween||reduceMotion||n===shown){shown=n;paintBal();return}
  const from=shown,t0=performance.now(),d=Math.min(1400,350+Math.abs(n-from)*.6);
  const step=now=>{const k=Math.min(1,(now-t0)/d);shown=Math.round(from+(n-from)*(1-Math.pow(1-k,3)));paintBal();if(k<1)balRaf=requestAnimationFrame(step)};
  balRaf=requestAnimationFrame(step);
}
function setBalance(n,tween=false){if(me)me.balance=n;showBal(n,tween)}
function countUp(el,to,ms=900,suffix=''){
  const t0=performance.now();to=Number(to)||0;
  if(reduceMotion||to===0){el.textContent=fmt(to)+suffix;return Promise.resolve()}
  return new Promise(res=>{const step=now=>{const k=Math.min(1,(now-t0)/ms);el.textContent=fmt(Math.round(to*(1-Math.pow(1-k,3))))+suffix;k<1?requestAnimationFrame(step):res()};requestAnimationFrame(step)});
}
function setWin(n,tween=true){const el=$('#game-win');el.parentElement.classList.toggle('lit',n>0);if(tween&&n>0)return countUp(el,n,Math.min(1600,500+n*.5));el.textContent=fmt(n);return Promise.resolve()}
function message(text,kind=''){const el=$('#result');el.textContent=text;el.className='g-msg'+(kind?' '+kind:'')}

/* ---------- toast / modal ---------- */
function toast(text){const t=$('#toast');t.textContent=text;t.classList.add('visible');clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove('visible'),3600)}
function modal(title,html){lastFocus=document.activeElement;$('#modal-title').textContent=title;$('#modal-content').innerHTML=html;$('#modal').classList.remove('hidden');$('#close-modal').focus()}
$('#close-modal').onclick=()=>{$('#modal').classList.add('hidden');lastFocus?.focus?.()};
$('#modal').onclick=e=>{if(e.target===$('#modal'))$('#close-modal').click()};
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){if(!$('#modal').classList.contains('hidden'))$('#close-modal').click();else if(current)leaveGame()}
  if(e.key==='Tab'&&!$('#modal').classList.contains('hidden')){const nodes=[...$('#modal').querySelectorAll('button,input,a')].filter(n=>!n.disabled&&n.offsetParent!==null),first=nodes[0],last=nodes.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}
});



document.addEventListener('pointerdown',()=>{if(sound)sfx.unlock()},{passive:true});

/* ---------- auth ---------- */
let authMode='login';
const DEV='velvet-device';
/* storage that survives a change of server address: the Android app keeps these natively, a browser uses localStorage */
const NV=()=>window.VelvetNative;
const kvGet=k=>{try{if(NV()&&NV().kvGet){const v=NV().kvGet(k)||'';if(v)return v;const l=localStorage.getItem(k)||'';if(l)NV().kvSet(k,l);return l}}catch{}try{return localStorage.getItem(k)||''}catch{return''}};
const kvSet=(k,v)=>{const s=v==null?'':String(v);try{if(NV()&&NV().kvSet)NV().kvSet(k,s)}catch{}try{s?localStorage.setItem(k,s):localStorage.removeItem(k)}catch{}};
window.kvGet=kvGet;window.kvSet=kvSet;
/* the secret id of this phone: the app derives it from the phone itself (the same after reinstalling); a browser makes a random one */
const deviceId=()=>{try{if(NV()&&NV().deviceId){const d=NV().deviceId();if(d)return d}}catch{}let d=kvGet('velvet-did');if(!/^[a-f0-9]{32}$/.test(d)){d=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');kvSet('velvet-did',d)}return d};
window.deviceId=deviceId;
const dev=()=>{try{const d=JSON.parse(kvGet(DEV)||'null');return d&&d.id&&d.pw?d:null}catch{return null}};
const setDev=d=>kvSet(DEV,d?JSON.stringify(d):'');
window.deviceLogin=dev;window.setDeviceLogin=setDev;
function authView(v){const a=$('#auth');a.dataset.view=v;$('#auth-error').textContent='';$('#qp-error').textContent=''}
function authMeta(){const reg=authMode==='register';$('#ref-wrap').classList.toggle('hidden',!reg);$$('[data-auth]').forEach(x=>x.classList.toggle('selected',x.dataset.auth===authMode));$('#terms').classList.toggle('hidden',!reg);$('#accepted').required=reg;
  $('#auth-title').textContent=reg?'Create your account':'Welcome back';$('#auth-caption').textContent=reg?'Create your account with an email, then add VC in the Wallet to play.':'Enter your ID (or email) and password.';
  $('#auth-submit').textContent=reg?'CREATE ACCOUNT':'LOGIN';$('#password').autocomplete=reg?'new-password':'current-password';$('#email-label').firstChild.textContent=reg?'Email address':'ID or email';$('#email').placeholder=reg?'name@gmail.com':'Your ID, e.g. 1005';$('#email').inputMode=reg?'email':'text';$('#password').placeholder=reg?'At least 10 characters':'Your password';$('#auth-error').textContent=''}
$$('[data-auth]').forEach(b=>b.onclick=()=>{authMode=b.dataset.auth;authMeta()});
$('#go-login').onclick=()=>{authMode='login';authMeta();authView('form');const d=dev();if(d&&!$('#email').value)$('#email').value=d.id;$('#email').focus()};
$('#go-register').onclick=e=>{e.preventDefault();authMode='register';authMeta();authView('form')};
$('#back-home').onclick=e=>{e.preventDefault();authView('home')};
(()=>{let r='';try{r=new URLSearchParams(location.search).get('ref')||'';if(/^\d{3,8}$/.test(r))localStorage.setItem('velvet-ref',r);else r=localStorage.getItem('velvet-ref')||''}catch{}
  if(/^\d{3,8}$/.test(r)){$('#ref-code').value=r;$('#qp-ref').value=r;$('#qp-ref-wrap').classList.remove('hidden')}})();
window.showContinue=uid=>{$('#auth').classList.toggle('has-dev',!!uid);if(uid)$('#qp-cont-id').textContent='Player ID '+uid};
$('#show-password').onclick=()=>$('#password').type=$('#password').type==='password'?'text':'password';
$('#login-form').onsubmit=async e=>{
  e.preventDefault();$('#auth-submit').disabled=true;$('#auth-error').textContent='';
  try{const v=$('#email').value.trim(),isId=/^\d{4,9}$/.test(v);
    const body=authMode==='login'?{...(isId?{id:v}:{email:v}),password:$('#password').value,device:deviceId()}:{email:v,password:$('#password').value,device:deviceId(),accepted:$('#accepted').checked,...($('#ref-code').value.trim()?{ref:$('#ref-code').value.trim()}:{})};
    const data=await api('/api/'+authMode,body);const pw=$('#password').value;$('#password').value='';try{localStorage.removeItem('velvet-ref')}catch{}kvSet('velvet-auto','1');
    if(data.user&&data.user.role==='player')setDev({id:String(data.user.uid),pw});
    await signedIn(data.user,data.safety)}
  catch(err){$('#auth-error').textContent=err.message}finally{$('#auth-submit').disabled=false}
};
/* Quick play: the server creates the ID and password, this device remembers them */
$('#qp-btn').onclick=async()=>{
  const err=$('#qp-error');err.textContent='';
  const b=$('#qp-btn');b.disabled=true;
  try{const ref=$('#qp-ref').value.trim();const data=await api('/api/guest',{accepted:true,device:deviceId(),...(ref?{ref}:{})});
    if(data.password)setDev({id:String(data.user.uid),pw:data.password});try{localStorage.removeItem('velvet-ref')}catch{}kvSet('velvet-auto','1');
    await signedIn(data.user,data.safety);if(data.restored)toast('Welcome back, Player '+data.user.uid+'. This phone keeps its own ID.');else window.showMyLogin&&window.showMyLogin(true)}
  catch(e){err.textContent=e.message}finally{b.disabled=false}
};
$('#qp-cont').onclick=async()=>{
  const err=$('#qp-error');err.textContent='';const b=$('#qp-cont');b.disabled=true;
  try{await window.deviceSignIn();}
  catch(e){err.textContent=e.message||'Cannot reach the server.'}finally{b.disabled=false}
};
/* sign in as the account that belongs to this phone (or with the ID and password this phone saved) */
window.deviceSignIn=async()=>{
  let r;
  try{r=await api('/api/device/login',{device:deviceId()})}
  catch(e){
    if(e.status!==404)throw e;
    const d=dev();if(!d)throw Error('No account is linked to this phone yet. Use QUICK PLAY.');
    try{r=await api('/api/login',{id:d.id,password:d.pw,device:deviceId()})}
    catch(x){if(x.status===401){setDev(null);window.showContinue(null);throw Error('This saved login no longer works. Use LOGIN, or QUICK PLAY.')}throw x}
  }
  kvSet('velvet-auto','1');await signedIn(r.user,r.safety);return r;
};
async function signedIn(u,safety){
  me=u;if(safety&&window.setSafe)setSafe(safety);else if(safety)window.SAFE=safety;if(u.role==='admin'){location.href='/admin';return}
  if(safety&&safety.needVerify&&window.verifyGate){window.SAFE=safety;$('#auth').classList.add('hidden');safety=await verifyGate(safety);me=u}
  $('#auth').classList.add('hidden');$('#app').classList.remove('hidden');
  $('#profile-button').textContent=String((u.name||'P')[0]).toUpperCase();window.onMe&&window.onMe();kvSet('velvet-auto','1');
  if(pending&&pending.userId!==me.id)savePending(null);else savePending(pending);
  showBal(u.balance);renderLobby();startCarousel();window.__ready&&window.__ready();await sync();
  const data=await api('/api/active');
  if(data.round){round=data.round;openGame(round.game,true);await Games[round.game].restore?.(data.round,data.balance);if(round.status==='active')toast('Your unfinished round has been restored.')}
}
async function sync(){
  const data=await api('/api/me');me=data.user;bonuses=data.bonuses;if(data.safety){window.SAFE=data.safety;window.setSafe&&setSafe(data.safety)}window.onMe&&window.onMe();
  if(!busy)showBal(me.balance);
  $('#notice').classList.toggle('hidden',!data.maintenance);$('#notice').textContent='New rounds are temporarily paused. Existing rounds can still finish.';
  if(current)refreshControls();
}

/* ---------- lobby ---------- */
const BANNERS=[
 {img:'banner-dragon',eyebrow:'SIGNATURE SLOT',title:'Dragon’s Vault',text:'9 paylines · Free spins · Golden wilds',game:'dragon',cta:'PLAY NOW'},
 {img:'banner-safari',eyebrow:'WILD COLLECTION',title:'Savannah Gold',text:'Expanding wilds · Up to 15 free spins',game:'safari',cta:'PLAY NOW'},
 {img:'banner-3',eyebrow:'ARCADE HIT',title:'Skybound',text:'Take off, climb, collect before the crash',game:'crash',cta:'FLY NOW'},
 {img:'banner-chicken',eyebrow:'ARCADE',title:'Chicken Crossing',text:'Cross the lanes · Cash out any time',game:'chicken',cta:'PLAY NOW'},
 {img:'banner-plinko',eyebrow:'ARCADE',title:'Prism Plinko',text:'Drop the ball · 3 risk levels',game:'plinko',cta:'DROP NOW'},
 {img:'banner-roulette',eyebrow:'LIVE TABLE',title:'Royal Roulette',text:'One shared wheel · 38 pockets',game:'roulette',cta:'JOIN TABLE'},
 {img:'banner-dragontiger',eyebrow:'LIVE TABLE',title:'Dragon vs Tiger',text:'One card each · Pick the winner',game:'dragontiger',cta:'JOIN TABLE'},
 {img:'banner-updown',eyebrow:'LIVE TABLE',title:'7 Up Down',text:'Two dice · Up, down or lucky seven',game:'updown',cta:'JOIN TABLE'},
 {img:'banner-blackjack',eyebrow:'LIVE CARDS',title:'Sitara Blackjack',text:'4 seats · Beat the dealer to 21',game:'blackjack',cta:'TAKE A SEAT'},
 {img:'banner-trio',eyebrow:'LIVE CARDS',title:'Trio Royale',text:'4 seats · Blind raise slider',game:'trio',cta:'TAKE A SEAT'}
];
const RIBBON={slots:'SLOT',cards:'CARDS',live:'LIVE',arcade:'ARCADE'};
const tileHTML=g=>`<button class="tile3" data-open="${g.id}" aria-label="Play ${esc(g.name)}"><span class="t3-img"><img src="/art/s/${g.img}.jpg?w=240" alt="" loading="lazy" decoding="async">${g.badge?`<em class="t3-badge ${g.badge.toLowerCase()}">${g.badge}</em>`:''}<span class="t3-rib">${RIBBON[g.live&&g.cat==='live'?'live':g.cat]}</span></span><b>${esc(g.name)}</b><small class="t3-st">Sitara Studios</small></button>`;
const soonTile=()=>`<div class="tile3 soon" role="note" aria-label="More games coming soon"><span class="t3-img"><span class="soon-in"><i>★</i><b>MORE GAMES</b><em>COMING SOON</em></span></span><b>New games</b><small class="t3-st">On the way</small></div>`;
function renderLobby(filter='all'){
  const list=META.filter(g=>filter==='all'||g.cat===filter||(filter==='live'&&g.live));
  $('#section-name').textContent=CATNAME[filter];$('#section-count').textContent=list.length+(list.length===1?' game':' games');
  $('#game-grid').innerHTML=list.map(tileHTML).join('')+(filter==='all'?soonTile():'');
  $('#hot-row').innerHTML=META.filter(g=>g.badge==='HOT'||g.badge==='LIVE'||g.badge==='NEW').concat(META.filter(g=>!g.badge)).map(tileHTML).join('')+soonTile();
  $$('[data-open]').forEach(b=>{if(!b.closest('#slides'))b.onclick=()=>{sfx.click();openGame(b.dataset.open)}});
}
$('#hot-prev').onclick=()=>$('#hot-row').scrollBy({left:-$('#hot-row').clientWidth*.8,behavior:'smooth'});
$('#hot-next').onclick=()=>$('#hot-row').scrollBy({left:$('#hot-row').clientWidth*.8,behavior:'smooth'});
$('#hot-more').onclick=()=>{sfx.click();$$('[data-filter]').forEach(x=>x.classList.toggle('selected',x.dataset.filter==='all'));renderLobby('all');$('#grid-anchor').scrollIntoView({behavior:'smooth',block:'start'})};
$$('[data-filter]').forEach(b=>b.onclick=()=>{$$('[data-filter]').forEach(x=>x.classList.toggle('selected',x===b));renderLobby(b.dataset.filter);sfx.click();$('#grid-anchor').scrollIntoView({behavior:'smooth',block:'start'})});
let carouselTimer=0,slide=0;
function startCarousel(){
  const box=$('#slides');
  box.innerHTML=BANNERS.map((b,i)=>`<div class="slide" data-i="${i}"><img ${i<2?`src="/art/s/${b.img}.jpg?w=640"`:`data-src="/art/s/${b.img}.jpg?w=800"`} alt="" decoding="async"><div class="slide-text"><small>${b.eyebrow}</small><h2>${b.title}</h2><p>${b.text}</p><button class="btn-gold small" data-open="${b.game}">${b.cta}</button></div></div>`).join('');
  $('#dots').innerHTML=BANNERS.map((_,i)=>`<i data-d="${i}"></i>`).join('');
  $$('#slides [data-open]').forEach(b=>b.onclick=()=>openGame(b.dataset.open));
  const warm=i=>[i,i+1,i+2].forEach(k=>{const im=box.querySelector(`.slide[data-i="${k}"] img[data-src]`);if(im){im.src=im.dataset.src;im.removeAttribute('data-src')}});
  const paint=()=>{const i=Math.round(box.scrollLeft/Math.max(1,box.clientWidth));slide=i;warm(i);$$('#dots i').forEach((d,j)=>d.classList.toggle('on',j===i))};
  box.addEventListener('scroll',paint,{passive:true});paint();
  clearInterval(carouselTimer);carouselTimer=setInterval(()=>{if(current||document.hidden)return;slide=(slide+1)%BANNERS.length;box.scrollTo({left:slide*box.clientWidth,behavior:'smooth'})},4800);
}

/* ---------- game shell ---------- */
const meta=id=>META.find(g=>g.id===id);
const maintenanceBlocked=()=>false;
const isSlot=()=>meta(current)?.cat==='slots';
const betSteps=()=>isSlot()?[1,5,10,50,100,500,1000]:[10,20,50,100,500,1000,5000,10000];
const freeBonus=()=>bonuses.find(x=>x.game===current&&x.remaining>0);
const roundActive=()=>round?.status==='active';
const canChangeBet=()=>!busy&&!roundActive()&&!freeBonus()&&!Games[current]?.holdBet?.();
function setBet(v){bet=v;$('#bet-value').textContent=fmt(v);$$('.chip').forEach(c=>c.classList.toggle('on',+c.dataset.v===v))}
function changeBet(dir){if(!canChangeBet())return;const s=betSteps();setBet(s[Math.max(0,Math.min(s.length-1,s.indexOf(bet)+dir))]);sfx.click()}
$('#bet-minus').onclick=()=>changeBet(-1);$('#bet-plus').onclick=()=>changeBet(1);
function refreshControls(){
  if(!current)return;
  const free=freeBonus();if(free&&isSlot())setBet(free.bet);
  const ok=canChangeBet();$('#bet-minus').disabled=!ok;$('#bet-plus').disabled=!ok;
  $$('.chip').forEach(c=>c.disabled=!ok);
  $$('#extra-controls select').forEach(x=>x.disabled=busy||roundActive());
  $('#free-badge').classList.toggle('hidden',!free);if(free)$('#free-badge').textContent=free.remaining+(free.game==='buffalo'&&(free.mode==='w1'||free.mode==='w2')?' WILD':' FREE');
  Games[current]?.refresh?.();
}
function lock(on){busy=on;document.body.classList.toggle('busy',on);refreshControls()}
const CHIP_GAMES=['crash','plinko','mines','tower','limbo','coin','keno','scratch','andar','baccarat','sicbo','poker','patti','muflis','jokerpatti','redblack','war','jhandi','horse','rally'];
function openGame(id,resume=false){
  document.body.classList.toggle('chips-only',CHIP_GAMES.includes(id));
  if(!resume&&window.SAFE&&SAFE.needVerify&&window.openVerify){toast('Verify your email to play (free, 1 minute).');openVerify();return}
  if(busy){toast('Please wait for this action to finish.');return}
  if(meta(id)?.live){if(maintenanceBlocked())return;Games[current]?.close?.();if(Live.active())Live.close(true);if(round?.status==='active'){toast('Finish your '+meta(round.game).name+' round first.');openGame(round.game,true);return}document.body.classList.add('in-game');$('#lobby').classList.add('hidden');$('#bottomnav').classList.add('hidden');Music.play(id);Live.open(id);return}
  if(round?.status==='active'&&!resume&&round.game!==id){toast('Finish your '+meta(round.game).name+' round first.');openGame(round.game,true);return}
  Games[current]?.close?.();
  if(!resume&&round?.status!=='active')round=null;
  current=id;document.body.classList.add('in-game');$('#lobby').classList.add('hidden');$('#bottomnav').classList.add('hidden');$('#game-screen').classList.remove('hidden');
  const g=meta(id);$('#game-name').textContent=g.name;$('#game-category').textContent=g.sub.toUpperCase();
  $('#game-stage').innerHTML='';$('#extra-controls').innerHTML='';$('#game-actions').innerHTML='';$('#chip-row').innerHTML='';
  $('#chip-row').classList.toggle('hidden',isSlot());
  if(!isSlot())$('#chip-row').innerHTML=betSteps().map(v=>`<button class="chip" data-v="${v}">${v>=1000?(v/1000)+'K':v}</button>`).join('');
  $$('.chip').forEach(c=>c.onclick=()=>{if(canChangeBet()){setBet(+c.dataset.v);sfx.click()}});
  setBet(resume&&round?round.bet:10);setWin(0,false);
  message('Choose your bet and play.');$('#round-reference').textContent='SERVER-VERIFIED PLAY';
  Games[id].open();refreshControls();window.scrollTo(0,0);Music.play(id);try{window.House&&House.mountSolo(id)}catch(e){}
}
function leaveGame(){try{window.gfxClose&&window.gfxClose()}catch{}
  if(!current)return;
  if(Live.active()){Live.close();Music.play('lobby');current=null;round=null;document.body.classList.remove('in-game');$('#lobby').classList.remove('hidden');$('#bottomnav').classList.remove('hidden');sync().then(()=>showBal(me.balance,true)).catch(()=>{});return}
  if(busy){toast('Wait for the current action to finish.');return}
  if(round?.status==='active'){toast('Finish your round first. It stays saved if you close the app.');return}
  if(Games[current]?.canLeave&&!Games[current].canLeave())return;
  Games[current]?.close?.();try{window.House&&House.unmount()}catch(e){}current=null;round=null;Music.play('lobby');
  document.body.classList.remove('in-game','chips-only');$('#game-screen').classList.add('hidden');$('#lobby').classList.remove('hidden');$('#bottomnav').classList.remove('hidden');
  $('#game-stage').innerHTML='';
  sync().then(()=>showBal(me.balance,true)).catch(()=>toast('Connection interrupted. Reconnect before playing.'));
}
$('#leave-game').onclick=leaveGame;

/* generic helper used by every game to start a round */
async function startRound(extra={},{deduct=true}={}){
  if(pending&&!(await autoRecover())){toast('No connection. Check your internet, then try again.');throw Object.assign(Error('pending'),{silent:true})}
  const stake=extra.bet??bet;
  if(deduct&&me.balance<stake){const e=Error('Not enough VC. Open the Wallet to deposit.');e.needVC=true;throw e}
  if(deduct)showBal(me.balance-stake,true);
  try{return await mutation('/api/play',{game:current,bet,...extra})}
  catch(e){showBal(me.balance,true);throw e}
}
async function sendAction(name,extra={}){
  if(pending&&!(await autoRecover())){toast('No connection. Check your internet, then try again.');throw Object.assign(Error('pending'),{silent:true})}
  return mutation('/api/action',{id:round.id,action:name,...extra});
}
/* A request whose answer never arrived (network drop, app in the background) is replayed with the SAME id, so the server never plays it twice.
   This runs on its own before the next bet, when the app comes back, and when the player taps "Recover round". */
let recovering=null;
function autoRecover(){
  if(!pending)return Promise.resolve(true);
  if(recovering)return recovering;
  recovering=(async()=>{
    for(let w=0;inflight&&w<110;w++)await new Promise(r=>setTimeout(r,200));   /* let a request that is still on its way finish first */
    if(!pending)return true;
    const p=pending;
    try{
      const data=await api(p.path,p.body,p.key);
      savePending(null);
      if(data&&data.balance!=null)try{setBalance(data.balance,true)}catch{}
      if(data&&data.round&&data.round.status==='active'&&Games[data.round.game]){round=data.round;const was=busy;busy=false;try{openGame(round.game,true);busy=true;await Games[round.game].restore?.(data.round,data.balance)}finally{busy=was}}
      try{await sync()}catch{}
      toast('Your last request was recovered. No bet was placed twice.');
      return true;
    }catch(e){
      if(e&&e.status){savePending(null);try{await sync()}catch{}return true}   /* the server answered: nothing is left hanging */
      return false;                                                              /* still offline: keep it and try again later */
    }finally{recovering=null}
  })();
  return recovering;
}
$('#retry-request').onclick=async()=>{if(!pending)return;const ok=await autoRecover();if(!ok)toast('Still no connection. Check your internet.')};
window.addEventListener('online',()=>{if(pending&&!inflight)autoRecover()});
setInterval(()=>{if(pending&&me&&!inflight&&!document.hidden)autoRecover()},15000);

/* ---------- account, history, help, rules ---------- */
function profile(){
  modal('Your account',`<div class="profile-card"><div class="avatar big">${String(me.id).padStart(2,'0')}</div><div><b>Player #${me.id}</b><br><span class="muted">${esc(me.phone)} · phone not verified</span></div></div><div class="profile-bal"><span class="coin">V</span><b>${fmt(me.balance)}</b><small>VC</small></div><p class="muted">Use the Wallet to deposit or withdraw VC.</p><p class="muted">Do not share your password. To reset it, contact the administrator.</p><div class="btn-row"><button class="btn-outline" id="profile-history">MY ACTIVITY</button><button class="btn-outline danger" id="logout">SIGN OUT</button></div>`);
  $('#profile-history').onclick=history;
  $('#logout').onclick=async()=>{if(busy){toast('Wait for the current action to finish.');return}try{await api('/api/logout',{});location.reload()}catch(e){toast(e.message)}};
}

async function history(){
  try{const data=await api('/api/history');
    modal('Your play history',`<p class="muted">Returns include the stake. A return below the bet is a net loss.</p><div class="history-scroll"><table><thead><tr><th>GAME</th><th>BET</th><th>RETURN</th><th>STATUS</th></tr></thead><tbody>${data.rounds.map(r=>`<tr><td>${esc(meta(r.game)?.name)}<br><code>${esc(r.id.slice(0,8))}</code></td><td>${fmt(r.bet)}</td><td class="${r.payout>r.bet?'plus':''}">${fmt(r.payout)}</td><td>${esc(r.status)}</td></tr>`).join('')||'<tr><td colspan="4">Your first round is waiting.</td></tr>'}</tbody></table><h3>VC ledger</h3><table>${data.ledger.map(l=>`<tr><td>${esc(l.kind.replaceAll('_',' '))}<br><small>${esc(l.reason)}</small></td><td class="${l.delta>0?'plus':'minus'}">${l.delta>0?'+':''}${fmt(l.delta)}</td><td>${fmt(l.balance)}</td></tr>`).join('')}</table></div>`)
  }catch(e){toast(e.message)}
}

function help(){
  modal('How to play',`<ul class="plain"><li>Games are played with <b>VC</b> (virtual coins). Open the <b>Wallet</b> to deposit or withdraw VC; the administrator checks each request.</li><li><b>Bets start from 1 VC.</b> At the live tables pick a chip, then tap the table to place it; tap again to add more.</li><li><b>Withdrawals:</b> link an Easypaisa, JazzCash or bank account, set a transaction password, then choose 500, 1,000, 2,000, 3,000 or 5,000 VC. Deposited VC must be played through once (the wager) before it can be withdrawn; bonus and agent-commission VC has no wager.</li><li><b>Invite friends:</b> share your link from the Agent page. When a friend makes a first deposit you earn a commission, stored apart until you move it to your wallet.</li><li>Pick a game, choose a bet and play. Open the <b>?</b> button inside any game for its rules and paytable.</li><li>All outcomes are decided by the server. A lost connection never cancels a round — reconnect and it is restored.</li><li>Card, crossing and flight rounds are saved. Flight time keeps running while you are away.</li><li><b>All games are trusted</b> — every result is decided by the server, never by your device.</li><li>Phone numbers are unverified; keep your password private.</li><li>To report a problem, send the administrator the round ID from your activity.</li></ul><p class="muted">All games are trusted. Players must be 18 or older.</p>`);
}

const RULES={
 blackjack:'<p>A freshly shuffled single 52-card deck for every hand. Get closer to 21 than the dealer without going over. Aces count as 1 or 11; face cards count as 10.</p><ul><li>Dealer checks for natural blackjack and stands on all 17s, including soft 17.</li><li>Hit takes one card. Stand ends your turn. Reaching 21 ends your turn automatically.</li><li>Double is available with your first two cards: it charges one additional initial bet, draws exactly one card, then stands.</li><li>A natural two-card blackjack returns 2.5× the stake (rounded to whole VC). Ordinary wins return 2×. A tie returns 1×. A loss returns zero.</li><li>No splitting, insurance or surrender in this pilot.</li></ul>',
 trio:'<p>A <strong>three-card showdown against the house</strong>.</p><ul><li><strong>ANTE:</strong> your bet is the ante. You and the house each get three cards from a fresh shuffled deck; the house cards stay face-down.</li><li><strong>FOLD:</strong> give up the ante and the round ends. The house cards are shown.</li><li><strong>RAISE:</strong> place a second wager equal to your ante to face the house.</li><li>The house <strong>qualifies</strong> with Queen-high or better. If it does not qualify, the ante pays 1:1 and the raise is returned.</li><li>If it qualifies, the better hand wins: the ante and the raise both pay 1:1. A tie returns both wagers. A house win loses both.</li><li><strong>Ante bonus</strong> (paid on any raised hand, even if the house wins): straight 1×, three of a kind 4×, straight flush 5× the ante.</li></ul><p>Strongest to weakest: straight flush → three of a kind → straight → flush → pair → high card (ranks follow the standard three-card order, so a straight beats a flush). Ace is high, except A-2-3 is the lowest straight. Suits never break ties.</p><p>Rules are fixed and published here; the optimal-play house edge is about 3.4% of the ante (virtual coins only).</p>',
 chicken:'<p>Choose easy (85% safe per step), medium (72%), or hard (60%). Every lane is decided independently by the server at the moment you tap.</p><p>Cross at least one lane, then collect or continue. A collision loses the entire stake. New roads are laid down as the chicken moves forward. The multiplier is capped at 50×; reaching the cap (25 roads on Easy, 13 on Medium, 8 on Hard) collects automatically.</p><p>Return multiplier after n safe steps is min(50, floor(0.96 ÷ pⁿ × 100) ÷ 100), where p is the selected safety probability. Returned VC are rounded down. Decorations and car positions do not predict outcomes; there is no timing skill component.</p>',
 plinko:'<p>A ball takes 12 independent, equally likely left/right steps. The number of right steps selects one of 13 pockets. All outcomes are generated on the server; the animation follows that path.</p><p>Select low, medium, or high risk before dropping. The board shows every pocket’s total-return multiplier. Return = bet × pocket multiplier, rounded to whole VC.</p><p>Pockets are <strong>not equally likely</strong>: central pockets occur more often. High risk has rarer large returns and a zero-return center pocket. The outcome cannot be changed by tapping during the animation.</p>',
 crash:'<p>A solo flight. Start a round and collect before its predetermined crash. The multiplier increases as exp(0.18 × elapsed seconds). Your payout is determined when the collect request reaches the server, not when you tap.</p><p>Some flights end immediately at 1.00×. A crash before collection loses the stake. Surviving to 25× automatically collects. Returns are rounded to whole VC (a half-VC rounds up or down at random, so small bets are treated fairly).</p><p>The flight clock continues while the app is in the background or disconnected. Display updates can lag the server; network delay can make a late collection fail.</p><p>Crash point = min(25, max(1, floor(0.96 ÷ U × 100) ÷ 100)), where U is sampled uniformly from a million-point grid between zero and one. Past results do not predict future rounds.</p>'
};
$('#game-rules').onclick=()=>{
  if(!current)return;
  if(Games[current].rules){Games[current].rules();window.gameInfoAdd&&gameInfoAdd(current);return}
  modal(meta(current).name+' · Rules',RULES[current]);window.gameInfoAdd&&gameInfoAdd(current);
};

window.addEventListener('online',()=>{if(me)sync().catch(()=>{});Games[current]?.resume?.()});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){audio?.suspend?.()}
  else{if(sound)audio?.resume?.();if(me&&!busy)sync().catch(()=>{});Games[current]?.resume?.()}
});

/* keep focused fields visible when the on-screen keyboard shrinks a landscape screen */
document.addEventListener('focusin',e=>{if(/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)&&matchMedia('(orientation:landscape) and (max-height:520px)').matches)setTimeout(()=>{try{e.target.scrollIntoView({block:'center',behavior:'smooth'})}catch{}},350)});

/* fit-to-screen: phones held sideways are often only ~290 px tall once the browser bars are counted.
   Each screen has a design size; when the window is smaller the whole screen is scaled down so nothing is cut off. */
(()=>{const root=document.documentElement.style,DES=[['g',380,700],['l',340,640],['p',320,600]];
function fit(){const vw=window.innerWidth,vh=window.innerHeight;
  for(const [k,dh,dw] of DES){const f=Math.min(1,vh/dh,vw/dw);root.setProperty('--f'+k,f.toFixed(4));root.setProperty('--w'+k,(vw/f).toFixed(1)+'px');root.setProperty('--h'+k,(vh/f).toFixed(1)+'px')}}
fit();addEventListener('resize',fit);addEventListener('orientationchange',()=>setTimeout(fit,200));if(window.visualViewport)visualViewport.addEventListener('resize',fit);})();
/* fit-to-stage: a few games draw taller than the stage in short landscape; scale just that content down to fit (no scrolling in games) */
(()=>{const mq=matchMedia('(orientation:landscape) and (max-height:520px)');let raf=0,busyFit=false;
function fitStage(){raf=0;const st=document.getElementById('game-stage');if(!st||busyFit)return;const kid=st.firstElementChild;if(!kid)return;busyFit=true;
  kid.style.transform='';kid.style.width='';kid.style.transformOrigin='';kid.style.marginBottom='';
  if(mq.matches&&st.clientHeight>0){let nat=kid.scrollHeight;const H=st.clientHeight;if(nat>H+1){let s=Math.max(.35,H/nat);kid.style.transformOrigin='0 0';
    for(let i=0;i<5;i++){kid.style.width=(100/s)+'%';nat=kid.scrollHeight;if(nat*s<=H+1||s<=.35)break;s=Math.max(.35,s*H/(nat*s))}
    kid.style.transform='scale('+s.toFixed(4)+')';kid.style.marginBottom='-'+Math.ceil(nat*(1-s))+'px'}}
  busyFit=false}
const queue=()=>{if(!raf)raf=requestAnimationFrame(fitStage)};
const start=()=>{const st=document.getElementById('game-stage');if(!st)return setTimeout(start,400);new MutationObserver(queue).observe(st,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});queue()};
start();addEventListener('resize',queue);if(mq.addEventListener)mq.addEventListener('change',queue);setInterval(queue,1500)})();
