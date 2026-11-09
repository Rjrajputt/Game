'use strict';
/* Piggy bank (gulak). Every promotional bonus is kept here and released little by little as the player plays.
   The server decides everything (see promo.js); this file only shows it. */
(()=>{
let G={g:0,k:0,rate:.25,wagerX:2},ov=null;
const fm=n=>fmt(n),fd=n=>Number(n||0).toLocaleString('en-US',{maximumFractionDigits:1}),whole=()=>Math.floor((G.g||0)+1e-9);
const label=()=>{const t=G.g+G.k;return t>=100000?Math.round(t/1000)+'K':fd(t)};
function paint(){
  document.querySelectorAll('.pg-btn').forEach(b=>{b.classList.toggle('ready',whole()>0);b.querySelector('b').textContent=label();b.title=whole()>0?'Bonus ready to collect':'Piggy bank'});
  if(ov)win(true);
}
function mount(){
  if(typeof me==='undefined'||!me||me.role!=='player')return;
  const mk=cls=>{const b=document.createElement('button');b.type='button';b.className='pg-btn '+cls;b.setAttribute('aria-label','Piggy bank bonus');b.innerHTML=`<span class="pg-ico">${VArt.ico('pot')}</span><b>${label()}</b><i class="pg-dot"></i>`;b.onclick=()=>{sfx.click();open()};return b};
  const ll=document.querySelector('#lobby-l .ll-top'),more=document.getElementById('ll-more');
  if(ll&&more&&!ll.querySelector('.pg-btn'))ll.insertBefore(mk('pg-l'),more);
  const tr=document.querySelector('#app .top-right');
  if(tr&&!tr.querySelector('.pg-btn'))tr.insertBefore(mk('pg-p'),tr.firstChild);
}
function closeWin(){if(ov){ov.remove();ov=null}}
const RULES=()=>`<ul><li>Every bonus you earn (VIP gifts, check-in, tasks, scratch cards, promo codes) is stored in your piggy bank.</li>
<li>The more you play, the more is released: <b>${Math.round(G.rate*100)}%</b> of every VC you wager unlocks that much bonus.</li>
<li>Press <b>Collect</b> to move the unlocked VC to your wallet (whole VC; the small part waits until it adds up to 1).</li>
<li>Collected bonus must be played <b>${G.wagerX}×</b> before it can be withdrawn.</li></ul>`;
function win(keep){
  const tot=G.g+G.k,pct=tot?Math.round(G.g/tot*100):0,need=Math.ceil(G.k/G.rate-1e-9);
  const html=`<div class="pg-win"><button class="x-red pg-x" aria-label="Close">✕</button><button class="pg-i" aria-label="How it works">i</button>
   <h2 class="pg-title">BONUS</h2>
   <div class="pg-stage"><div class="pg-rug"></div><div class="pg-pot">${VArt.ico('pot')}</div><div class="pg-coin c1">${VArt.ico('coins')}</div><div class="pg-tag"><small>STORED</small>${fd(tot)} VC</div></div>
   <div class="pg-side"><div class="pg-meter"><i style="width:${pct}%"></i><span>${fd(G.g)} ready · ${fd(G.k)} locked</span></div>
   <p class="pg-sub">${G.k>0?`Play <b>${fm(need)} VC</b> more to unlock the rest. Every VC you play releases ${Math.round(G.rate*100)}%.`:tot>0?(whole()>0?'Everything is unlocked. Collect it!':'Almost there. You can collect once 1 VC is ready.'):'Your piggy bank is empty. Claim gifts, check in and scratch your daily card to fill it.'}</p>
   <button class="pg-collect" ${whole()>0?'':'disabled'}><small>CASH: ${fm(whole())} VC</small><b>Collect</b></button></div></div>`;
  if(!ov){ov=document.createElement('div');ov.className='pg-ov';ov.setAttribute('role','dialog');document.body.appendChild(ov);ov.onclick=e=>{if(e.target===ov)closeWin()}}
  ov.innerHTML=html;
  ov.querySelector('.pg-x').onclick=closeWin;
  ov.querySelector('.pg-i').onclick=()=>{ov.querySelector('.pg-win').insertAdjacentHTML('beforeend',`<div class="pg-info"><h3>HOW THE PIGGY BANK WORKS</h3>${RULES()}<button class="pm-btn big" id="pg-ok">OKAY</button></div>`);ov.querySelector('#pg-ok').onclick=e=>e.currentTarget.parentNode.remove()};
  ov.querySelector('.pg-collect').onclick=async e=>{
    const b=e.currentTarget;b.disabled=true;
    try{
      const d=await api('/api/piggy/collect',{},crypto.randomUUID());
      if(d.balance!=null)setBalance(d.balance,true);
      G.g=d.piggy.ready;G.k=d.piggy.locked;paint();
      toast(`+${fm(d.amount)} VC collected · play it ${G.wagerX}× to withdraw`);
      try{sfx.win(2);sfx.coins(10);Fx.rain(40,1400)}catch{}
    }catch(err){toast(err.message);b.disabled=whole()<=0}
  };
}
async function open(){
  closeWin();
  try{const d=await api('/api/piggy');if(d.on===false&&d.locked==null){toast('Bonuses are switched off right now.');return}G={g:d.ready,k:d.locked,rate:d.rate,wagerX:d.wagerX}}catch{}
  win();paint();
}
async function refresh(){try{const d=await api('/api/piggy');G={g:d.ready||0,k:d.locked||0,rate:d.rate||.25,wagerX:d.wagerX||2};paint()}catch{}}
window.Piggy={set:(g,k)=>{if(g!==G.g||k!==G.k){G.g=g;G.k=k;paint()}},refresh,open,mount,get:()=>G};
setInterval(mount,900);
})();
