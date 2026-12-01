'use strict';
/* Landscape lobby (phones held sideways): top wallet bar, category rail, featured tile, two-row scrolling game grid,
   bottom shortcut strip with Refer & Earn. Same games, same wallet; only the layout differs from the portrait lobby. */
(function(){
const root=document.getElementById('lobby-l');if(!root)return;
/* BIG TILE SLIDER (above Refer & Earn): at most 5 slides. To swap a slide for an advert, replace one line:
     {game:'trio'}                                              a game slide (any game id)
     {ad:true,img:'/art/my-ad.jpg',url:'https://example.com',title:'Big offer'}   an advert slide (img = a picture on the server or a full https link) */
const SLIDES=[{game:'trio'},{game:'patti'},{game:'dragon'},{game:'crash'},{game:'horse'}].slice(0,5);
const PROMOS=[['vip','🎁','VIP Gift'],['bonus','💰','Free Bonus'],['scratch','🎟️','Scratch'],['cards','💳','Cards']];
const CATS=[['all','🔥','All'],['slots','🎰','Slots'],['live','🎡','Live'],['cards','🃏','Cards'],['arcade','🚀','Arcade']];
let filter='all',built=false,fi=0,fTimer=0;
const ph=g=>/\//.test(g.img)?g.img:'/art/'+g.img+'.jpg';
const tile=g=>`<button class="ll-tile" data-play="${g.id}" aria-label="Play ${esc(g.name)}"><img src="/art/s/${g.img}.jpg?w=240" alt="" loading="lazy" decoding="async">${g.badge?`<em class="ll-badge ${g.badge.toLowerCase()}">${g.badge}</em>`:''}<span class="ll-nm"><b>${esc(g.name)}</b><small>Sitara Studios</small></span></button>`;
function meta2(id){return META.find(g=>g.id===id)}
function slideHTML(sl,i){
  if(sl.ad){const src=/^https?:/.test(sl.img||'')?sl.img:(sl.img||'');return `<div class="ll-sl" data-ad="${i}" role="link" tabindex="0"><img src="${esc(src)}" alt="" decoding="async">${sl.title?`<span class="ll-nm big"><b>${esc(sl.title)}</b></span>`:''}<span class="ll-adtag">AD</span></div>`}
  const g=meta2(sl.game);if(!g)return '';
  return `<div class="ll-sl" data-play="${g.id}" role="button" tabindex="0" aria-label="Play ${esc(g.name)}"><img src="/art/s/${g.img}.jpg?w=320" alt="" decoding="async"><em class="ll-badge ${(g.badge||'hot').toLowerCase()}">${g.badge||'HOT'}</em><span class="ll-nm big"><b>${esc(g.name)}</b><small>${esc(g.sub||'')}</small></span><span class="ll-play">PLAY</span></div>`}
function paintFeatured(){const f=document.getElementById('ll-feat');if(!f||f.dataset.built)return;f.dataset.built='1';
  const list=SLIDES.filter(sl=>sl.ad||meta2(sl.game));
  f.innerHTML=`<div class="ll-fs" id="ll-fs">${list.map(slideHTML).join('')}</div><div class="ll-fd" id="ll-fd">${list.map((_,i)=>`<i data-d="${i}" class="${i?'':'on'}"></i>`).join('')}</div>`;
  const fs=f.querySelector('#ll-fs'),dots=[...f.querySelectorAll('#ll-fd i')];
  const go=i=>{fs.scrollTo({left:i*fs.clientWidth,behavior:'smooth'})};
  fs.addEventListener('scroll',()=>{const i=Math.round(fs.scrollLeft/Math.max(1,fs.clientWidth));fi=i;dots.forEach((d,k)=>d.classList.toggle('on',k===i))},{passive:true});
  f.querySelector('#ll-fd').onclick=e=>{const d=e.target.closest('[data-d]');if(d){e.stopPropagation();go(+d.dataset.d)}};
  fs.onclick=e=>{const a=e.target.closest('[data-ad]');if(!a)return;e.stopPropagation();const sl=SLIDES[+a.dataset.ad]||{};if(!/^https:\/\//.test(sl.url||''))return;try{if(window.VelvetNative&&VelvetNative.openUrl&&VelvetNative.openUrl(sl.url))return}catch{}window.open(sl.url,'_blank','noopener')};
  let hold=0;['touchstart','pointerdown'].forEach(ev=>fs.addEventListener(ev,()=>{hold=Date.now()+9000},{passive:true}));
  clearInterval(fTimer);fTimer=setInterval(()=>{if(document.hidden||!root.getClientRects().length||Date.now()<hold||list.length<2)return;go((Math.round(fs.scrollLeft/Math.max(1,fs.clientWidth))+1)%list.length)},4500);
}
function paintTop(){
  const u=(typeof me!=='undefined'&&me)||{};const n=document.getElementById('ll-name'),id=document.getElementById('ll-id'),av=document.getElementById('ll-av');
  if(n)n.textContent=u.name||'Player';if(id)id.textContent='ID: '+(u.uid||u.id||'');if(av)av.innerHTML=window.avatarHTML?avatarHTML(u.avatar,String(u.name||'P').trim().charAt(0).toUpperCase()||'P'):'P';
  const b=document.getElementById('balance'),lb=document.getElementById('ll-bal');if(b&&lb)lb.textContent=b.textContent;
}
function build(){
  built=true;
  root.innerHTML=`<div class="ll-top"><button class="ll-who" id="ll-profile" type="button"><span class="ll-av" id="ll-av">P</span><span><b id="ll-id">ID</b><small id="ll-name">Player</small></span></button>
    <div class="ll-wallet"><span class="ll-coin">VC</span><b id="ll-bal">—</b><button class="ll-add" id="ll-addbtn" type="button">ADD</button></div>
    <button class="ll-wd" id="ll-wdbtn" type="button">Withdraw</button>
    <div class="ll-mq"><span>📢</span><div class="mq-view"><div class="mq-track" id="ll-mq"></div></div></div>
    <button class="ll-more" id="ll-more" type="button"><i></i><i></i><i></i><i></i><span>More</span></button></div>
   <div class="ll-mid"><nav class="ll-rail" id="ll-rail">${PROMOS.map(c=>`<button data-promo="${c[0]}"><i>${c[1]}</i><span>${c[2]}</span></button>`).join('')}</nav>
    <div class="ll-feat" id="ll-feat"></div>
    <div class="ll-main"><div class="ll-pills" id="ll-pills">${CATS.map(c=>`<button data-f="${c[0]}" class="${c[0]==='all'?'on':''}">${c[2]}</button>`).join('')}</div><div class="ll-gridwrap"><div class="ll-grid" id="ll-grid"></div></div></div><button class="ll-next" id="ll-next" type="button" aria-label="More games">›</button></div>
   <div class="ll-bot"><button class="ll-refer" id="ll-refer" type="button"><b>REFER &amp; EARN</b><small>Invite friends · earn commission</small></button>
    <button class="ll-sc" data-go="rewards"><i>📅</i><span>Check-in</span></button><button class="ll-sc" data-go="support"><i>🎧</i><span>Service</span></button><button class="ll-sc" data-go="feedback"><i>💡</i><span>Feedback</span></button><button class="ll-sc" data-go="records"><i>🧾</i><span>Activity</span></button><button class="ll-sc" data-go="trust"><i>🛡️</i><span>Fair Play</span></button>
    <button class="ll-cash" id="ll-cash" type="button">ADD CASH</button></div>`;
  const $l=s=>root.querySelector(s);
  $l('#ll-pills').onclick=e=>{const b=e.target.closest('[data-f]');if(!b)return;sfx.click();filter=b.dataset.f;paintGrid()};
  $l('#ll-rail').onclick=e=>{const b=e.target.closest('[data-promo]');if(!b)return;sfx.click();if(window.openPromo)window.openPromo(b.dataset.promo);else toast('Please close and reopen the app to finish updating.')};
  $l('#ll-next').onclick=()=>{sfx.click();const g=$l('#ll-grid');g.scrollBy({left:g.clientWidth*.8,behavior:'smooth'})};
  root.onclick=e=>{const o=e.target.closest('[data-play]');if(o){sfx.click();openGame(o.dataset.play);return}
    const g=e.target.closest('[data-go]');if(g){sfx.click();if(g.dataset.go==='feedback')return window.openFeedback&&window.openFeedback();if(g.dataset.go==='records')return window.goPage('records','bets');return window.goPage(g.dataset.go)}};
  $l('#ll-addbtn').onclick=$l('#ll-cash').onclick=()=>{sfx.click();window.openWallet('deposit')};
  $l('#ll-wdbtn').onclick=()=>{sfx.click();window.openWallet('withdraw')};
  $l('#ll-refer').onclick=()=>{sfx.click();window.goPage('agent')};
  $l('#ll-profile').onclick=()=>{sfx.click();window.openProfilePopup?window.openProfilePopup():window.goPage('profile')};
  $l('#ll-more').onclick=()=>{sfx.click();document.getElementById('menu-btn').click()};
  const mq=document.getElementById('mq-track'),lm=$l('#ll-mq');
  if(mq){const cp=()=>{lm.innerHTML=mq.innerHTML};cp();new MutationObserver(cp).observe(mq,{childList:true,characterData:true,subtree:true})}
  const bal=document.getElementById('balance');if(bal)new MutationObserver(paintTop).observe(bal,{childList:true,characterData:true,subtree:true});
}
function paintGrid(){
  const list=META.filter(g=>filter==='all'||g.cat===filter||(filter==='live'&&g.live));
  const grid=document.getElementById('ll-grid');if(!grid)return;grid.innerHTML=list.map(tile).join('')+(filter==='all'?'<div class="ll-tile ll-soon" role="note" aria-label="More games coming soon"><i>\u2605</i><b>MORE GAMES</b><em>COMING SOON</em></div>':'');grid.scrollLeft=0;
  $$('#ll-pills [data-f]').forEach(b=>b.classList.toggle('on',b.dataset.f===filter));
}
function render(){if(typeof me==='undefined'||!me)return;if(!built)build();paintTop();paintGrid();paintFeatured()}
/* hook into the existing lobby renderer */
const orig=window.renderLobby;
window.renderLobby=function(f){orig&&orig.apply(this,arguments);try{render()}catch(e){console.error(e)}};
window.addEventListener('resize',()=>{if(built)paintTop()});
})();
