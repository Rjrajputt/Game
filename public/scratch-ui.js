'use strict';
/* Scratch Card window. One kind of card: every level-up gives a pack of 30 cards, one card can be scratched per day, cards never expire.
   A card shows one prize (VC or BONUS) on low levels, and some cards show both on higher levels. The server decides the prizes when the first scratch happens. */
(()=>{
const ICONS=['coins','bronze','pouch','silver','chest','gold','bull'];
let P=null,ov=null,cur=null,started=false,prize=null,done=false,tick=0,foilReady=false,lastSpark=0;
const fm=n=>Number(n||0).toLocaleString('en-US',{maximumFractionDigits:1});
const rng=r=>r[0]===r[1]?fm(r[0]):fm(r[0])+'\u2013'+fm(r[1]);
const hms=ms=>{const s=Math.max(0,Math.floor(ms/1000)),h=Math.floor(s/3600),m=Math.floor(s%3600/60);return h+'h '+String(m).padStart(2,'0')+'m'};
const tierIdx=(v,kind)=>{const t=P.scratch.tiers;let k=-1;for(let i=0;i<t.length;i++){if(t[i][2]!==kind)continue;if(k<0)k=i;if(v<=t[i][1]+1e-9){k=i;break}}return Math.max(0,k)};
const icoFor=(v,kind)=>VArt.ico(ICONS[tierIdx(v,kind)]);
function close(){clearInterval(tick);if(ov){ov.remove();ov=null}document.removeEventListener('keydown',esc)}
function esc(e){if(e.key==='Escape')close()}
const HAND='<svg viewBox="0 0 90 100" aria-hidden="true"><path d="M30 8c4-3 9 0 9 5v32l6-3c4-2 8 0 8 4l3-2c4-2 8 0 8 4l2-1c4-2 8 0 8 5v22c0 14-10 24-24 24H44c-10 0-17-6-21-14L8 62c-2-4 1-8 5-8 3 0 5 2 7 4l5 7V13c0-2 2-4 5-5z" fill="#fff" stroke="#3d4a73" stroke-width="3" stroke-linejoin="round"/><path d="M30 57v-8M44 58v-9M58 58v-7" stroke="#aeb8d8" stroke-width="2.4" stroke-linecap="round"/><path d="M14 74h56v14c0 3-2 5-5 5H25c-6 0-11-4-11-10z" fill="#e4ecff" stroke="#3d4a73" stroke-width="3" stroke-linejoin="round"/><path d="M42 74l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z" fill="#38c04a" stroke="#176a22" stroke-width="2" stroke-linejoin="round"/></svg>';
function rules(){
  const s=P.scratch;
  ov.querySelector('.sx-win').insertAdjacentHTML('beforeend',`<div class="sc-rulebox"><h3>REWARD RULES</h3><ol>
   <li><b>Level up, get a pack of 30 cards.</b> Scratch <b>one card every day</b>. Cards never expire: use them whenever you open the game.</li>
   <li><b>Prizes:</b> CASH goes to your wallet, BONUS goes to your Piggy Bank. Low levels show <b>one prize</b> on a card. From level 4 some cards show <b>both</b> (${s.levels.filter(l=>l.both>0).map(l=>'L'+l.level+' '+Math.round(l.both*100)+'%').join(' · ')}).</li>
   <li><b>Prizes grow with your level:</b> 0.1 up to ${fm(s.max)} now (level ${s.level}). Max by level: ${s.levels.map(l=>'L'+l.level+' '+fm(l.max)).join(' · ')}. Big prizes are rare.</li>
   <li>VC fractions add up and are paid at 1 VC. Cash and collected bonus must be played ${P.wagerX}\u00d7 before withdrawing. Prizes are virtual coins.</li></ol>
   <button class="pm-btn big" id="sc-rok">OKAY</button></div>`);
  ov.querySelector('#sc-rok').onclick=e=>e.currentTarget.parentNode.remove();
}
function shelf(hit){
  const t=P.scratch.tiers;
  return `<div class="sx-shelf">${t.map((r,i)=>`<div class="sx-ped${hit&&hit.includes(i)?' hit':''}"><span class="sx-pi">${VArt.ico(ICONS[i])}</span><i class="sx-disc"></i><em class="${r[2]}">${r[2]==='cash'?'CASH':'BONUS'}</em><b>${rng(r)}</b></div>`).join('')}</div>`;
}
function build(){
  const s=P.scratch;cur=s.unscratched>0?{}:null;started=false;prize=null;done=false;foilReady=false;
  const locked=cur&&!s.canScratch;
  const cells=[0,1,2].map(i=>`<div class="sx-cell" data-i="${i}"><span>?</span></div>`).join('');
  const body=cur?`<div class="sx-cells" id="sx-cells">${cells}<canvas id="sx-foil"></canvas>${locked?`<div class="sx-lockmsg"><b>NEXT CARD IN <em id="sc-cd">${hms(s.resetAt-Date.now())}</em></b><small>One card per day</small></div>`:`<div class="sx-hand" id="sx-hand">${HAND}</div>`}</div>`
   :`<div class="sx-cells empty"><div class="sx-none"><b>No cards yet</b><span>Reach level ${s.nextLevel||s.level} to get a pack of ${s.pack} scratch cards.<br>Scratch one every day.</span></div></div>`;
  ov.querySelector('.sx-win').innerHTML=`<button class="x-red sx-x sc-x" aria-label="Close">\u2715</button>
   <h2 class="sx-title"><i class="sx-star">\u2605</i><span>Scratch Card</span><i class="sx-star r">\u2605</i></h2>
   <div class="sx-stage">
    <div class="sx-left"><div class="sx-deck"><div class="sx-box"></div>${[5,4,3,2,1,0].map(i=>`<div class="sx-c" style="--i:${i}"></div>`).join('')}<div class="sx-c top"><span>SCRATCH</span></div></div><div class="sx-count"><b>${s.unscratched}</b> CARD</div></div>
    <div class="sx-ticket"><div class="sx-tl"><i class="sx-gem"></i><i class="sx-st"></i><i class="sx-st"></i><i class="sx-st"></i><i class="sx-st"></i></div>${body}</div>
    <button class="sx-rules" id="sc-rules">REWARD<br>RULES</button>
   </div>${shelf()}`;
  ov.querySelector('.sc-x').onclick=close;ov.querySelector('#sc-rules').onclick=rules;
  clearInterval(tick);
  if(cur)setupFoil(locked);
  if(locked||!cur)tick=setInterval(()=>{const e=document.getElementById('sc-cd');if(!e)return clearInterval(tick);const left=P.scratch.resetAt-Date.now();if(left<=0){clearInterval(tick);load().then(build).catch(()=>{});return}e.textContent=hms(left)},20000);
}
function fillCells(cash,bonus){
  const o=crypto.getRandomValues(new Uint32Array(3)),slots=[0,1,2].sort((a,b)=>o[a]-o[b]);
  const items=[];if(cash>0)items.push('cash');if(bonus>0)items.push('bonus');
  const kinds=[null,null,null];items.forEach((k,i)=>kinds[slots[i]]=k);
  ov.querySelectorAll('.sx-cell').forEach((c,i)=>{const k=kinds[i];
    if(k==='cash'){c.classList.add('prize','cash');c.innerHTML=`<span class="sx-pi">${icoFor(cash,'cash')}</span><b>${fm(cash)}</b><small>VC</small>`}
    else if(k==='bonus'){c.classList.add('prize','bonus');c.innerHTML=`<span class="sx-pi">${icoFor(bonus,'bonus')}</span><b>${fm(bonus)}</b><small>BONUS</small>`}
    else{c.classList.add('empty');c.innerHTML='<span>Empty</span>'}});
}
async function reveal(){
  if(done)return;done=true;
  const cv=document.getElementById('sx-foil');if(cv){cv.classList.add('gone');setTimeout(()=>cv.remove(),700)}
  document.getElementById('sx-hand')?.remove();ov.querySelector('.sx-reveal')?.remove();
  sfx.win(3);sfx.coins(8);try{Fx.confetti(innerWidth/2,innerHeight/2,50)}catch{}
  ov.querySelectorAll('.sx-cell.prize').forEach(c=>c.classList.add('hit'));
  const hit=[];if(prize.cash>0)hit.push(tierIdx(prize.cash,'cash'));if(prize.bonus>0)hit.push(tierIdx(prize.bonus,'bonus'));
  const sh=ov.querySelector('.sx-shelf');if(sh)sh.outerHTML=shelf(hit);
  const bar=document.createElement('div');bar.className='sx-got';
  bar.innerHTML=`<span>${prize.cash>0?`<b>+${fm(prize.cash)} VC</b> to your wallet`:''}${prize.cash>0&&prize.bonus>0?'<br>':''}${prize.bonus>0?`<b>+${fm(prize.bonus)} BONUS</b> in your Piggy Bank`:''}</span><button class="pm-btn" id="sc-next">OKAY</button>`;
  ov.querySelector('.sx-stage').insertAdjacentElement('afterend',bar);
  bar.querySelector('#sc-next').onclick=async()=>{try{await load()}catch{}build()};
  if(window.Piggy)Piggy.refresh();
}
async function begin(){
  if(started)return;started=true;
  try{
    const d=await api('/api/promo/scratch',{},crypto.randomUUID());
    prize={cash:d.cash,bonus:d.bonus};if(d.balance!=null)setBalance(d.balance,true);fillCells(d.cash,d.bonus);
    P.scratch.unscratched=d.left;P.scratch.dailyDone=true;P.scratch.canScratch=false;if(d.resetAt)P.scratch.resetAt=d.resetAt;
    const n=ov.querySelector('.sx-count b');if(n)n.textContent=d.left;
    if(foilReady)reveal();
  }catch(e){toast(e.message);started=false;done=false;try{await load()}catch{}build()}
}
function setupFoil(locked){
  const cv=document.getElementById('sx-foil'),box=document.getElementById('sx-cells'),r=box.getBoundingClientRect(),dpr=Math.min(2,devicePixelRatio||1);
  cv.width=Math.round(r.width*dpr);cv.height=Math.round(r.height*dpr);
  const x=cv.getContext('2d',{willReadFrequently:true});x.scale(dpr,dpr);
  const W=r.width,H=r.height;
  /* holographic foil: rainbow base, diamond pattern, shine, name plate */
  const g=x.createLinearGradient(0,0,W,H);[['#ffd0ec',0],['#c9dcff',.22],['#d4f6e6',.42],['#e3cdff',.6],['#ffe8c2',.8],['#bfe8ff',1]].forEach(([c,p])=>g.addColorStop(p,c));
  x.fillStyle=g;x.fillRect(0,0,W,H);
  const step=Math.max(26,H*.3);x.strokeStyle='rgba(255,255,255,.55)';x.lineWidth=1.4;x.fillStyle='rgba(255,255,255,.18)';
  for(let j=0,gy=0;gy<H+step;gy+=step/2,j++)for(let gx=(j%2?step/2:0);gx<W+step;gx+=step){const s=step*.3;x.beginPath();x.moveTo(gx,gy-s);x.lineTo(gx+s,gy);x.lineTo(gx,gy+s);x.lineTo(gx-s,gy);x.closePath();x.fill();x.stroke()}
  const sh=x.createLinearGradient(0,0,W,0);sh.addColorStop(0,'rgba(255,255,255,0)');sh.addColorStop(.45,'rgba(255,255,255,.5)');sh.addColorStop(.55,'rgba(255,255,255,.1)');sh.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=sh;x.fillRect(0,0,W,H);
  const pw=W*.66,ph=Math.min(H*.36,46),px=(W-pw)/2,py=(H-ph)/2;
  x.fillStyle='rgba(88,110,190,.38)';x.strokeStyle='rgba(255,255,255,.7)';x.lineWidth=2;x.beginPath();x.roundRect?x.roundRect(px,py,pw,ph,10):x.rect(px,py,pw,ph);x.fill();x.stroke();
  x.fillStyle='rgba(255,255,255,.92)';x.shadowColor='rgba(60,70,140,.8)';x.shadowBlur=4;x.font='900 '+Math.round(Math.min(ph*.52,W/12))+'px Georgia,serif';x.textAlign='center';x.textBaseline='middle';x.fillText('SCRATCH OFF',W/2,py+ph/2+1);x.shadowBlur=0;
  if(locked){cv.style.pointerEvents='none';return}
  x.globalCompositeOperation='destination-out';x.lineCap='round';x.lineJoin='round';
  const rad=Math.max(15,Math.min(26,H*.17));x.lineWidth=rad*2;
  let down=false,last=null,mid=null,checking=false;
  const pos=e=>{const b=cv.getBoundingClientRect();return{x:(e.clientX-b.left)*(W/b.width),y:(e.clientY-b.top)*(H/b.height)}};
  const seg=p=>{ /* smooth: quadratic curve through the midpoints of the finger path */
    if(!last){last=p;mid=p;x.beginPath();x.arc(p.x,p.y,rad,0,7);x.fill();return}
    const m={x:(last.x+p.x)/2,y:(last.y+p.y)/2};x.beginPath();x.moveTo(mid.x,mid.y);x.quadraticCurveTo(last.x,last.y,m.x,m.y);x.stroke();mid=m;last=p};
  const small=document.createElement('canvas');small.width=40;small.height=20;const sx=small.getContext('2d',{willReadFrequently:true});
  const cleared=()=>{sx.clearRect(0,0,40,20);sx.drawImage(cv,0,0,40,20);const d=sx.getImageData(0,0,40,20).data;let n=0;for(let i=3;i<d.length;i+=4)if(d[i]<60)n++;return n/800};
  const check=()=>{if(done||checking)return;checking=true;requestAnimationFrame(()=>{checking=false;if(!done&&cleared()>.5){foilReady=true;if(prize!=null)reveal()}})};
  const spark=(p)=>{const now=performance.now();if(now-lastSpark<45||reduceMotion)return;lastSpark=now;const s=document.createElement('i');s.className='sx-spark';s.style.left=(p.x/W*100)+'%';s.style.top=(p.y/H*100)+'%';s.style.setProperty('--dx',(Math.random()*40-20)+'px');s.style.setProperty('--dy',(Math.random()*30+8)+'px');box.appendChild(s);setTimeout(()=>s.remove(),650)};
  cv.onpointerdown=e=>{e.preventDefault();cv.setPointerCapture?.(e.pointerId);down=true;last=null;document.getElementById('sx-hand')?.remove();begin();const p=pos(e);seg(p);spark(p);sfx.click?.()};
  cv.onpointermove=e=>{if(!down)return;e.preventDefault();const evs=e.getCoalescedEvents?e.getCoalescedEvents():[e];for(const ev of (evs.length?evs:[e])){const p=pos(ev);seg(p)}spark(pos(e));check()};
  const up=()=>{down=false;last=null;check()};cv.onpointerup=cv.onpointercancel=up;cv.style.touchAction='none';
  const tap=document.createElement('button');tap.className='sx-reveal';tap.textContent='TAP TO REVEAL';tap.onclick=()=>{begin();foilReady=true;if(prize!=null)reveal()};box.parentNode.parentNode.appendChild(tap);
}
async function load(){P=await api('/api/promo')}
async function open(){
  await load();
  close();ov=document.createElement('div');ov.className='sc-ov';ov.setAttribute('role','dialog');ov.setAttribute('aria-modal','true');ov.innerHTML='<div class="sx-win"></div>';
  document.body.appendChild(ov);ov.onclick=e=>{if(e.target===ov)close()};document.addEventListener('keydown',esc);
  if(!P.on){ov.querySelector('.sx-win').innerHTML='<button class="x-red sx-x sc-x">\u2715</button><h2 class="sx-title"><span>Scratch Card</span></h2><p class="pm-note">Promotions are switched off right now.</p>';ov.querySelector('.sc-x').onclick=close;return}
  build();
}
const prev=window.openPromo;
window.openPromo=async k=>{if(k==='scratch'){try{await open()}catch(e){console.error(e);toast((e&&e.message)||'Could not open this. Please try again.')}return}return prev&&prev(k)};
window.ScratchUI={open};
})();
