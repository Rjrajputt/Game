'use strict';
/* Scratch Card window. One kind of card: every recharge of Rs 100 or more gives scratch cards (bigger recharge = more cards), one card can be scratched per day, cards never expire.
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
   <li><b>VIP levels:</b> every VIP level you reach gives <b>${s.levelCards||30} cards</b>.</li><li><b>Recharge, get more cards:</b> ${s.ladder.map(([a,c])=>'Rs '+fm(a)+' = '+c).join(' · ')}. Scratch <b>one card every day</b>. Cards never expire.</li>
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
const ICO_COIN='<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18" fill="#e9a321" stroke="#7a4300" stroke-width="2.5"/><circle cx="20" cy="20" r="13" fill="#ffd36b" stroke="#b9770f" stroke-width="1.6"/><path d="M14 20h12M20 14v12" stroke="#b9770f" stroke-width="2.4" stroke-linecap="round"/><ellipse cx="14" cy="13" rx="5" ry="3" fill="#fff" opacity=".55" transform="rotate(-30 14 13)"/></svg>';
const layers=n=>{const k=Math.min(7,n);return Array.from({length:k},(_,i)=>`<div class="sy-lay${i===k-1?' top':''}" style="--k:${k-1-i}">${i===k-1?'<span>SCRATCH</span>':''}</div>`).join('')};
const cardHTML=n=>`<div class="sy-card" id="sy-card"><div class="sy-ban"><b>SITARA ROYALE</b><small>SCRATCH &amp; WIN</small></div>
  <div class="sy-panel"><div class="sy-cells sx-cells" id="sx-cells">${[0,1,2].map(i=>`<div class="sx-cell" data-i="${i}"><span>?</span></div>`).join('')}<canvas id="sx-foil"></canvas></div></div>
  <div class="sy-foot"><span>\u2605 \u2605 \u2605</span><span>No. ${String(n).padStart(4,'0')}</span></div><i class="sy-coin" id="sy-coin">${ICO_COIN}</i></div>`;
let pulled=false;
function build(){
  const s=P.scratch;cur=null;started=false;prize=null;done=false;foilReady=false;pulled=false;
  const n=s.unscratched,has=n>0,locked=has&&!s.canScratch,canTap=has&&!locked;
  const slotMsg=!has?`<div class="sy-msg"><b>No cards yet</b><span>Every VIP level gives ${s.levelCards||30} cards, and a recharge of Rs ${fm(s.ladder[0][0])} or more gives more.<br>Scratch one every day.</span></div>`
   :locked?`<div class="sy-msg"><b>NEXT CARD IN <em id="sc-cd">${hms(s.resetAt-Date.now())}</em></b><span>One card per day. Come back tomorrow.</span></div>`
   :`<div class="sy-msg first"><i class="sy-arrow">\u279c</i><b>Tap a card</b><span>Take the top card</span></div>`;
  ov.querySelector('.sx-win').innerHTML=`<button class="x-red sx-x sc-x" aria-label="Close">\u2715</button>
   <h2 class="sx-title"><i class="sx-star">\u2605</i><span>Scratch Card</span><i class="sx-star r">\u2605</i></h2>
   <div class="sx-stage sy-stage">
    <div class="sy-left"><div class="sy-holder${canTap?' can':''}" id="sy-holder" ${canTap?'role="button" tabindex="0" aria-label="Take a scratch card"':''}>
      <div class="sy-back"></div><div class="sy-stack" id="sy-stack">${layers(n)}</div><div class="sy-front"><span>SCRATCH CARDS</span></div>${locked?'<i class="sy-lock">\ud83d\udd12</i>':''}</div>
     <div class="sx-count"><b>${n}</b> CARD${n===1?'':'S'}</div></div>
    <div class="sy-table" id="sy-table"><div class="sy-slot" id="sy-slot">${slotMsg}</div></div>
    <button class="sx-rules" id="sc-rules">REWARD<br>RULES</button>
   </div>${shelf()}`;
  ov.querySelector('.sc-x').onclick=close;ov.querySelector('#sc-rules').onclick=rules;
  clearInterval(tick);
  if(canTap){const h=ov.querySelector('#sy-holder');h.onclick=pull;h.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();pull()}}}
  if(locked||!has)tick=setInterval(()=>{const e=document.getElementById('sc-cd');if(!e&&has)return clearInterval(tick);const left=P.scratch.resetAt-Date.now();if(left<=0){clearInterval(tick);load().then(build).catch(()=>{});return}if(e)e.textContent=hms(left)},20000);
}
/* take the top card out of the holder: it flies over to the table, then it can be scratched */
function pull(){
  if(pulled)return;pulled=true;sfx.click?.();
  const s=P.scratch,n=s.unscratched,hold=ov.querySelector('#sy-holder'),stack=ov.querySelector('#sy-stack'),top=stack.querySelector('.sy-lay.top'),slot=ov.querySelector('#sy-slot');
  hold.classList.remove('can');hold.onclick=null;hold.removeAttribute('role');
  const r0=top?top.getBoundingClientRect():hold.getBoundingClientRect();
  slot.innerHTML=cardHTML(Math.max(1,P.scratch.total-n+1));slot.classList.add('on');
  const card=slot.querySelector('#sy-card'),r1=card.getBoundingClientRect();
  stack.innerHTML=layers(n-1);ov.querySelector('.sx-count').innerHTML=`<b>${n-1}</b> CARD${n-1===1?'':'S'}`;
  cur={};const cv=document.getElementById('sx-foil');cv.style.pointerEvents='none';
  const land=()=>{card.classList.add('landed');cv.style.pointerEvents='auto'};
  setupFoil(false);cv.style.pointerEvents='none';
  if(reduceMotion||!card.animate){land();return}
  const dx=(r0.left+r0.width/2)-(r1.left+r1.width/2),dy=(r0.top+r0.height/2)-(r1.top+r1.height/2),k=Math.max(.3,r0.width/r1.width);
  card.style.zIndex=30;
  const an=card.animate([
   {transform:`translate(${dx}px,${dy}px) scale(${k}) rotate(-7deg)`,boxShadow:'0 2px 4px #0006',offset:0},
   {transform:`translate(${dx*.45}px,${dy*.45-34}px) scale(${Math.min(1.15,k+.5)}) rotate(4deg)`,boxShadow:'0 26px 34px #000a',offset:.5,easing:'ease-in'},
   {transform:'translate(0,0) scale(1.05) rotate(-1.5deg)',boxShadow:'0 18px 26px #0009',offset:.82},
   {transform:'translate(0,0) scale(1) rotate(0)',boxShadow:'0 12px 24px #0008',offset:1}
  ],{duration:820,easing:'cubic-bezier(.25,.8,.3,1)'});
  an.onfinish=()=>{card.style.zIndex='';land();sfx.coins?.(1)};
}
function fillCells(cash,bonus){
  const o=crypto.getRandomValues(new Uint32Array(3)),slots=[0,1,2].sort((a,b)=>o[a]-o[b]);
  const items=[];if(cash>0)items.push('cash');if(bonus>0)items.push('bonus');
  const kinds=[null,null,null];items.forEach((k,i)=>kinds[slots[i]]=k);
  ov.querySelectorAll('.sx-cell').forEach((c,i)=>{const k=kinds[i];
    if(k==='cash'){c.classList.add('prize','cash');c.innerHTML=`<span class="sx-pi">${icoFor(cash,'cash')}</span><b>${fm(cash)}</b><small>VC</small>`}
    else if(k==='bonus'){c.classList.add('prize','bonus');c.innerHTML=`<span class="sx-pi">${icoFor(bonus,'bonus')}</span><b>${fm(bonus)}</b><small>BONUS</small>`}
    else{c.classList.add('empty');c.innerHTML='<span>\u2716</span>'}});
}
async function reveal(){
  if(done)return;done=true;
  const cv=document.getElementById('sx-foil');if(cv){cv.classList.add('gone');setTimeout(()=>cv.remove(),700)}
  document.getElementById('sx-hand')?.remove();ov.querySelector('.sx-reveal')?.remove();ov.querySelector('.sy-hintcoin')?.remove();document.getElementById('sy-card')?.classList.add('won');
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
  const cv=document.getElementById('sx-foil'),box=document.getElementById('sx-cells'),r=box.getBoundingClientRect(),dpr=Math.min(3,Math.max(2,devicePixelRatio||1));
  const W=Math.round(r.width),H=Math.round(r.height);
  cv.width=W*dpr;cv.height=H*dpr;
  const x=cv.getContext('2d',{willReadFrequently:true});x.scale(dpr,dpr);x.imageSmoothingEnabled=true;
  /* metal foil: silver-gold base, brushed lines, fine grain, engraved lettering */
  const g=x.createLinearGradient(0,0,W,H);[['#c9ccd8',0],['#f4f5fa',.18],['#aeb2c4',.36],['#eceef6',.55],['#b9a98a',.78],['#f1ead6',1]].forEach(([c,p])=>g.addColorStop(p,c));
  x.fillStyle=g;x.fillRect(0,0,W,H);
  for(let y=0;y<H;y+=1.5){x.fillStyle=Math.random()<.5?'rgba(255,255,255,'+(Math.random()*.16)+')':'rgba(60,70,100,'+(Math.random()*.07)+')';x.fillRect(0,y,W,1)}
  for(let i=0;i<W*H/9;i++){x.fillStyle='rgba('+(Math.random()<.5?'255,255,255':'70,80,110')+','+(Math.random()*.22)+')';x.fillRect(Math.random()*W,Math.random()*H,1,1)}
  const st=Math.max(18,H*.34);x.strokeStyle='rgba(255,255,255,.35)';x.lineWidth=1;
  for(let j=0,gy=-st/2;gy<H+st;gy+=st/2,j++)for(let gx=(j%2?st/2:0);gx<W+st;gx+=st){const q=st*.26;x.beginPath();x.moveTo(gx,gy-q);x.lineTo(gx+q,gy);x.lineTo(gx,gy+q);x.lineTo(gx-q,gy);x.closePath();x.stroke()}
  const sh=x.createLinearGradient(0,0,W,0);sh.addColorStop(0,'rgba(255,255,255,0)');sh.addColorStop(.4,'rgba(255,255,255,.55)');sh.addColorStop(.5,'rgba(255,255,255,.08)');sh.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=sh;x.fillRect(0,0,W,H);
  const fs=Math.round(Math.min(H*.3,W/6.2));x.textAlign='center';x.textBaseline='middle';x.font='900 '+fs+'px Georgia,serif';
  x.fillStyle='rgba(255,255,255,.95)';x.fillText('SCRATCH',W/2+1,H/2-fs*.1+1.5);
  x.fillStyle='rgba(88,98,135,.78)';x.fillText('SCRATCH',W/2,H/2-fs*.1);
  x.font='800 '+Math.round(fs*.34)+'px system-ui,sans-serif';x.fillStyle='rgba(88,98,135,.7)';x.fillText('HERE WITH YOUR FINGER',W/2,H/2+fs*.55);
  x.strokeStyle='rgba(255,255,255,.8)';x.lineWidth=2;x.strokeRect(1,1,W-2,H-2);
  if(locked){cv.style.pointerEvents='none';return}
  x.globalCompositeOperation='destination-out';x.lineCap='round';x.lineJoin='round';
  const rad=Math.max(12,Math.min(21,H*.2));x.lineWidth=rad*2;
  let down=false,last=null,mid=null,checking=false;
  const coin=document.getElementById('sy-coin'),card=document.getElementById('sy-card');
  const pos=e=>{const b=cv.getBoundingClientRect();return{x:(e.clientX-b.left)*(W/b.width),y:(e.clientY-b.top)*(H/b.height)}};
  const moveCoin=p=>{if(!coin)return;const b=cv.getBoundingClientRect(),c=card.getBoundingClientRect();coin.style.left=(b.left-c.left+p.x*(b.width/W))+'px';coin.style.top=(b.top-c.top+p.y*(b.height/H))+'px';coin.classList.add('on')};
  const seg=p=>{if(!last){last=p;mid=p;x.beginPath();x.arc(p.x,p.y,rad,0,7);x.fill();return}
    const m={x:(last.x+p.x)/2,y:(last.y+p.y)/2};x.beginPath();x.moveTo(mid.x,mid.y);x.quadraticCurveTo(last.x,last.y,m.x,m.y);x.stroke();mid=m;last=p};
  const small=document.createElement('canvas');small.width=48;small.height=24;const sx=small.getContext('2d',{willReadFrequently:true});
  const cleared=()=>{sx.clearRect(0,0,48,24);sx.drawImage(cv,0,0,48,24);const d=sx.getImageData(0,0,48,24).data;let n=0;for(let i=3;i<d.length;i+=4)if(d[i]<60)n++;return n/(48*24)};
  const check=()=>{if(done||checking)return;checking=true;requestAnimationFrame(()=>{checking=false;if(!done&&cleared()>.5){foilReady=true;if(prize!=null)reveal()}})};
  const spark=p=>{const now=performance.now();if(now-lastSpark<40||reduceMotion)return;lastSpark=now;const s=document.createElement('i');s.className='sx-spark';s.style.left=(p.x/W*100)+'%';s.style.top=(p.y/H*100)+'%';s.style.setProperty('--dx',(Math.random()*44-22)+'px');s.style.setProperty('--dy',(Math.random()*30+10)+'px');box.appendChild(s);setTimeout(()=>s.remove(),650)};
  cv.onpointerdown=e=>{e.preventDefault();cv.setPointerCapture?.(e.pointerId);down=true;last=null;ov.querySelector('.sy-hintcoin')?.remove();begin();const p=pos(e);seg(p);spark(p);moveCoin(p);sfx.click?.()};
  cv.onpointermove=e=>{if(!down)return;e.preventDefault();const evs=e.getCoalescedEvents?e.getCoalescedEvents():[e];for(const ev of (evs.length?evs:[e]))seg(pos(ev));const p=pos(e);spark(p);moveCoin(p);check()};
  const up=()=>{down=false;last=null;coin&&coin.classList.remove('on');check()};cv.onpointerup=cv.onpointercancel=up;cv.style.touchAction='none';
  const hc=document.createElement('i');hc.className='sy-hintcoin';hc.innerHTML=ICO_COIN;box.appendChild(hc);
  const tap=document.createElement('button');tap.className='sx-reveal sy-tapreveal';tap.textContent='TAP TO REVEAL';tap.onclick=()=>{begin();foilReady=true;if(prize!=null)reveal()};document.getElementById('sy-table').appendChild(tap);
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
