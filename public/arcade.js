'use strict';
/* Chicken Crossing, Prism Plinko and Skybound. Outcomes always come from the server; animation only presents them. */

/* ================= CHICKEN CROSSING ================= */
(function(){
const LANE_W=76,AHEAD=6,PROB={easy:.85,medium:.72,hard:.6};
const multAt=(d,n)=>Math.min(50,Math.floor(.96/Math.pow(PROB[d]||.85,n)*100)/100);
const maxN=d=>Math.ceil(Math.log(.96/50)/Math.log(PROB[d]||.85)-1e-9);
let built=0;
let ro=null,pos=0,alive=false,carRaf=0,carList=[],carH=260;
/* Cars are driven by JavaScript (not CSS animation) so they keep moving even when the phone has system animations turned off. */
function carsLoop(t){
  if(!alive)return;
  for(let k=0;k<carList.length;k++){
    const c=carList[k],p=((t/1000/c.dur+c.ph)%1),span=carH+100;
    const y=c.dir>0?-70+p*span:carH+30-p*span;
    c.el.style.transform='translate3d(0,'+y.toFixed(1)+'px,0) rotate('+(c.dir>0?180:0)+'deg)';
  }
  carRaf=requestAnimationFrame(carsLoop);
}
function carsStart(){
  cancelAnimationFrame(carRaf);
  carList=$$('#road-inner .car').map(el=>({el,dir:+el.dataset.dir,dur:+el.dataset.dur,ph:+el.dataset.ph}));
  carRaf=requestAnimationFrame(carsLoop);
}
const CHICK=`<svg class="ck" viewBox="0 0 100 100" width="66" height="66"><defs><radialGradient id="ckb" cx=".4" cy=".3" r=".9"><stop offset="0" stop-color="#fff"/><stop offset=".7" stop-color="#fbf3df"/><stop offset="1" stop-color="#e9d9b4"/></radialGradient><linearGradient id="ckw" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff4d8"/><stop offset="1" stop-color="#e2c68c"/></linearGradient></defs><ellipse cx="50" cy="93" rx="27" ry="4" fill="#0005"/><g class="ck-leg l"><path d="M44 66v21" stroke="#f08a12" stroke-width="4.5" stroke-linecap="round"/><path d="M44 87l-9 3M44 87l8 3M44 87l-1 4" stroke="#f08a12" stroke-width="3.2" stroke-linecap="round"/></g><g class="ck-leg r"><path d="M57 66v21" stroke="#ffa826" stroke-width="4.5" stroke-linecap="round"/><path d="M57 87l-9 3M57 87l8 3M57 87l-1 4" stroke="#ffa826" stroke-width="3.2" stroke-linecap="round"/></g><g class="ck-body"><g class="ck-tail"><path d="M26 50C12 46 8 30 12 20c8 6 14 14 18 24z" fill="#e0872a" stroke="#a85a14" stroke-width="1.2"/><path d="M26 54C10 56 2 44 3 34c9 3 18 9 24 18z" fill="#f2b43a" stroke="#a85a14" stroke-width="1.2"/><path d="M27 46C18 36 20 22 28 14c4 9 5 20 3 31z" fill="#c4521e" stroke="#8a3410" stroke-width="1.2"/></g><path d="M24 54C23 38 38 30 54 35c15 4 24 16 19 30-5 13-32 17-43 6-4-4-6-10-6-17z" fill="url(#ckb)" stroke="#cdb78a" stroke-width="1.6"/><path d="M34 52c8-8 24-7 28 4-5 10-22 12-31 3z" fill="url(#ckw)" stroke="#c9a864" stroke-width="1.3" class="ck-wing"/><path d="M38 56c6 2 12 1 17-3M40 61c6 1 11 0 15-3" stroke="#c9a864" stroke-width="1.2" fill="none" stroke-linecap="round"/><g class="ck-head"><path d="M58 40c4-6 8-14 10-18 8-1 14 6 13 15-2 9-8 15-18 12z" fill="url(#ckb)" stroke="#cdb78a" stroke-width="1.6"/><circle cx="72" cy="32" r="14" fill="url(#ckb)" stroke="#cdb78a" stroke-width="1.6"/><path d="M63 21c-3-9 4-12 7-6 2-8 11-7 10 1 5-4 10 3 5 9-6 1-16 1-22-4z" fill="#e5304f" stroke="#a81a35" stroke-width="1.2"/><path d="M82 30l15 5-15 6z" fill="#ffb41f" stroke="#c27a00" stroke-width="1.2" stroke-linejoin="round"/><path d="M82 35h14" stroke="#c27a00" stroke-width="1"/><path d="M81 43c5 1 7 6 4 10-4-1-6-4-4-10z" fill="#e5304f" stroke="#a81a35" stroke-width="1"/><g class="eye-o"><circle cx="76" cy="29" r="3.6" fill="#1b1030"/><circle cx="77.2" cy="27.8" r="1.2" fill="#fff"/></g><g class="eye-x"><path d="M72 25l8 8M80 25l-8 8" stroke="#1b1030" stroke-width="2.4" stroke-linecap="round"/></g><circle cx="70" cy="38" r="3.4" fill="#ff9aa8" opacity=".55"/></g></g></svg>`;
const difficulty=()=>$('#difficulty')?.value||'easy';
const VEH=[
 c=>`<svg viewBox="0 0 34 70"><rect x="3" y="2" width="28" height="40" rx="4" fill="#f4f4f6" stroke="#b9b9c4" stroke-width="1.5"/><rect x="5" y="4" width="24" height="3" fill="#ff6fa8"/><rect x="3" y="44" width="28" height="24" rx="5" fill="${c}"/><rect x="7" y="48" width="20" height="9" rx="2" fill="#bfe8ff"/><rect x="5" y="62" width="6" height="4" fill="#ffe27a"/><rect x="23" y="62" width="6" height="4" fill="#ffe27a"/></svg>`,
 c=>`<svg viewBox="0 0 34 70"><rect x="3" y="4" width="28" height="62" rx="9" fill="${c}" stroke="#0004" stroke-width="1.5"/><rect x="7" y="14" width="20" height="12" rx="3" fill="#bfe8ff"/><rect x="7" y="42" width="20" height="10" rx="3" fill="#8fc8e8"/><rect x="5" y="3" width="7" height="4" rx="1" fill="#ffe27a"/><rect x="22" y="3" width="7" height="4" rx="1" fill="#ffe27a"/></svg>`,
 c=>`<svg viewBox="0 0 34 70"><rect x="3" y="2" width="28" height="66" rx="5" fill="${c}" stroke="#0004" stroke-width="1.5"/><rect x="6" y="6" width="22" height="8" rx="2" fill="#bfe8ff"/><path d="M7 20h20M7 30h20M7 40h20M7 50h20M7 60h20" stroke="#fff8" stroke-width="2"/></svg>`];
const VCOL=['#2f7cff','#e5304f','#ffb41f','#19b97a','#8a2be2','#ff7a2f'];
const vehicle=(i,k)=>`<span class="car-ico">${VEH[(i+k)%3](VCOL[(i*2+k*3)%VCOL.length])}</span>`;
function laneHTML(i){
  if(i===0)return `<div class="lane start" data-i="0"><span class="lane-tag">START</span><i class="curb"></i></div>`;
  if(i>maxN(difficulty()))return `<div class="lane finish" data-i="${i}"><span class="lane-tag">GOLDEN COOP</span><b class="coop">🏠</b></div>`;
  const down=i%2===1,dur=(2.2+((i*7)%5)*.55).toFixed(2);
  const cars=[0,1].map(k=>`<span class="car ${down?'down':'up'}" data-dir="${down?1:-1}" data-dur="${dur}" data-ph="${(((k*1.15+((i*13)%7)*.3)/dur)%1).toFixed(3)}">${vehicle(i,k)}</span>`).join('');
  return `<div class="lane road" data-i="${i}"><span class="badge" data-badge="${i}">${multAt(difficulty(),i).toFixed(2)}×</span><i class="dash"></i>${cars}<span class="mark">✓</span></div>`;
}
/* roads are laid down just ahead of the chicken, up to the 50× cap */
function ensure(n){
  const end=Math.min(n,maxN(difficulty())+1),box=$('#lanes');if(!box)return;
  if(built>=end)return;let h='';for(let i=built+1;i<=end;i++)h+=laneHTML(i);
  built=end;box.insertAdjacentHTML('beforeend',h);
  $('#road-inner').style.width=(built+1)*LANE_W+'px';
  const cur=$$('#road-inner .car'),known=new Set(carList.map(c=>c.el));
  cur.forEach(el=>{if(!known.has(el))carList.push({el,dir:+el.dataset.dir,dur:+el.dataset.dur,ph:+el.dataset.ph})});
  const d=difficulty();$$('.lane.road').forEach(l=>{const i=+l.dataset.i;l.classList.toggle('passed',!!round&&round.status==='active'&&i<=round.steps)});
}
function rebuild(){
  const box=$('#lanes');if(!box)return;box.innerHTML='';built=-1;carList=[];
  box.insertAdjacentHTML('beforeend',laneHTML(0));built=0;ensure(AHEAD+1);
}
function badges(){const d=difficulty();$$('[data-badge]').forEach(b=>b.textContent=multAt(d,+b.dataset.badge).toFixed(2)+'×')}
function relane(){rebuild();place(0,false);badges()}
function place(i,hop=true){
  const ch=$('#chick');if(!ch)return;pos=i;
  ensure(i+AHEAD);ch.style.transform=`translateX(${i*LANE_W+LANE_W/2-33}px)`;
  if(hop){ch.classList.remove('hop');void ch.offsetWidth;ch.classList.add('hop');ch.classList.add('walk');clearTimeout(ch._w);ch._w=setTimeout(()=>ch.classList.remove('walk'),460)}
  const sc=$('#road-scroll');sc.scrollTo({left:Math.max(0,i*LANE_W-sc.clientWidth/2+LANE_W),behavior:reduceMotion?'auto':'smooth'});
}
function hud(r){
  const m=r?.multiplier||1;$('#cx-mult').textContent=m.toFixed(2)+'×';
  $('#cx-cash').textContent=r&&r.steps?fmt(Math.floor(r.bet*m)):'0';
  const c=$('#cx-collect');if(c)c.textContent=r&&r.steps?`COLLECT ${fmt(Math.floor(r.bet*m))}`:'COLLECT';
}
function buttons(){
  const act=roundActive();
  $('#cx-idle').classList.toggle('hidden',act);$('#cx-play').classList.toggle('hidden',!act);
  $('#cx-start').disabled=busy;$$('#cx-play button').forEach(b=>b.disabled=busy);
  if(act&&round.steps===0)$('#cx-collect').disabled=true;
  $('#cx-start').textContent=round&&round.status==='done'?'PLAY AGAIN':'PLAY';
}
async function strike(){
  const lane=$(`.lane[data-i="${pos}"]`);if(!lane)return;
  const car=document.createElement('span');car.className='car strike';car.innerHTML=vehicle(1,1).replace('#e5304f','#2f7cff');lane.appendChild(car);
  sfx.honk();await sleep(reduceMotion?0:300);
  sfx.splat();const ch=$('#chick');ch.classList.add('dead');
  const rc=ch.getBoundingClientRect();Fx.confetti(rc.left+rc.width/2,rc.top+20,26);
  lane.classList.add('dead');await sleep(reduceMotion?0:600);car.remove();
}
async function present(data,{animate=true}={}){
  const r=data.round;round=r;badges();
  $$('.lane.road').forEach(l=>{const i=+l.dataset.i;l.classList.toggle('passed',i<=r.steps);l.classList.toggle('next',r.status==='active'&&i===r.steps+1)});
  const target=r.alive?r.steps:r.steps+1;
  if(animate&&target!==pos){sfx.hop()}
  place(target,animate&&target!==pos);
  if(animate)await sleep(420);
  if(!r.alive){hud({...r,multiplier:1,steps:0});await strike()}else hud(r);
  if(r.status==='active'){setBalance(data.balance,false);message(`Lane ${r.steps} cleared · next lane pays ${r.nextMultiplier.toFixed(2)}×`);return}
  setBalance(data.balance,true);
  const won=r.payout>0;
  if(won){sfx.win(2);sfx.coins(8);const rc=$('.chicken-scene').getBoundingClientRect();Fx.burst(rc.left+rc.width/2,rc.top+rc.height*.5,30+winLevel(r.payout,r.bet)*15);await setWin(r.payout)}
  else sfx.lose();
  message(`${r.label} · ${fmt(r.payout)} VC returned`,won?'win':'lose');
  
}
async function start(){
  if(busy)return;
  lock(true);setWin(0,false);
  $$('.lane').forEach(l=>l.classList.remove('passed','next','dead'));const ch=$('#chick');ch.classList.remove('dead');ch.firstElementChild.innerHTML=CHICK;relane();hud(null);
  message('Crossing the first lane…');
  let data;
  try{data=await startRound({difficulty:difficulty()})}
  catch(e){if(!e.silent){message(e.message,'lose');toast(e.message)}lock(false);buttons();return}
  round=data.round;
  try{
    setBalance(data.balance,false);buttons();
    // First lane is crossed immediately; cash-out becomes available after one clear lane.
    let step=await sendAction('step');
    await present(step);
  }catch(e){if(!e.silent){message(e.message+' Tap Recover if shown.','lose');toast(e.message)}}
  finally{lock(false);buttons();refreshControls()}
}
async function act(name){
  if(busy||!roundActive())return;
  lock(true);
  try{const data=await sendAction(name);await present(data)}
  catch(e){if(!e.silent){message(e.message,'lose');toast(e.message)}}
  finally{lock(false);buttons();refreshControls()}
}
function open(){
  alive=true;pos=0;document.body.classList.add('cx-mode');
  $('#extra-controls').innerHTML='<select id="difficulty" aria-label="Difficulty"><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option></select>';
  $('#difficulty').onchange=()=>{if(!roundActive()){relane()}sfx.click()};
  $('#game-stage').innerHTML=`<div class="chicken-scene"><div class="cx-hud"><div><small>MULTIPLIER</small><b id="cx-mult">1.00×</b></div><div class="cx-title"></div><div><small>CASH OUT</small><b id="cx-cash">0</b></div></div><div class="road-scroll" id="road-scroll"><div class="road-inner" id="road-inner"><div id="lanes" class="lanes"></div><div class="chick" id="chick"><span>${CHICK}</span></div></div></div></div>`;
  $('#game-actions').innerHTML=`<div class="act" id="cx-idle"><button class="btn-gold big" id="cx-start">PLAY</button></div><div class="act hidden" id="cx-play"><button class="btn-gold" id="cx-go">NEXT LANE ➜</button><button class="btn-outline" id="cx-collect">COLLECT</button></div>`;
  $('#cx-start').onclick=start;$('#cx-go').onclick=()=>act('step');$('#cx-collect').onclick=()=>act('collect');
  const fit=()=>{const h=$('#game-stage').clientHeight;carH=Math.max(190,h);$('#road-inner')?.style.setProperty('--h',carH+'px')};
  ro?.disconnect();ro=new ResizeObserver(fit);ro.observe($('#game-stage'));fit();
  built=-1;rebuild();place(0,false);hud(null);buttons();carsStart();
}
async function restore(r,balance){
  $('#difficulty').value=r.difficulty;rebuild();ensure(r.steps+AHEAD);badges();lock(true);
  try{await present({round:r,balance},{animate:false});buttons()}finally{lock(false);buttons()}
}
Games.chicken={open,close(){document.body.classList.remove('cx-mode');alive=false;cancelAnimationFrame(carRaf);ro?.disconnect()},refresh:()=>{if($('#cx-start'))buttons()},restore};
})();

/* ================= PRISM PLINKO ================= */
(function(){
const TABLES={low:[7,3,1.6,1.2,1.1,.8,.5,.8,1.1,1.2,1.6,3,7],medium:[20,6,3,1.5,1,.7,.4,.7,1,1.5,3,6,20],high:[100,20,5,2,.8,.4,.1,.4,.8,2,5,20,100]};
let canvas,ctx2,ro=null,flash={},binHit={},balls=[],raf=0,hist=[],alive=false;
let svBal=0,pendPay=0,inflight=0,seq=0,lastSeq=0,streakWin=0,streakOn=false,autoOn=false,autoTimer=0,errShown=0;
const MAXBALLS=60,STEP=300,T0=200;
let rk='medium';const risk=()=>rk;
const binColor=m=>m>=10?'#ff4d6d':m>=3?'#ff8a3d':m>=1?'#ffcf4a':m>0?'#8a7bff':'#4a4a78';
function geom(){
  const W=canvas.clientWidth,H=canvas.clientHeight,top=22,dy=Math.max(14,Math.min(40,(H-top-52)/12.5)),dx=Math.min(46,(W-10)/13.4,dy*1.5);
  return {W,H,dx,dy,top,cx:W/2};
}
function rr(c,x,y,w,h,r){c.beginPath();if(c.roundRect){c.roundRect(x,y,w,h,r);return}c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()}
const peg=(g,row,j)=>({x:g.cx+(j-row/2)*g.dx,y:g.top+row*g.dy});
const Q=(g,k,r)=>({x:g.cx+(r-k/2)*g.dx,y:g.top+k*g.dy-g.dy*.55});
function size(){
  const dpr=Math.min(2,devicePixelRatio||1),w=canvas.clientWidth,h=canvas.clientHeight;
  if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)}
  ctx2.setTransform(dpr,0,0,dpr,0,0);
}
/* where a ball is right now: it hops from peg to peg, one row every STEP ms */
function ballPos(b,g,now){
  const el=now-b.start-T0;if(el<0)return {x:Q(g,0,0).x,y:Q(g,0,0).y-Math.min(30,-el/10),k:-1};
  const k=Math.floor(el/STEP);if(k>=12)return null;
  const t=(el-k*STEP)/STEP,a=Q(g,k,b.rs[k]),c=Q(g,k+1,b.rs[k+1]);
  return {x:a.x+(c.x-a.x)*t,y:a.y+(c.y-a.y)*t-Math.sin(Math.PI*t)*g.dy*.42,k};
}
function draw(){
  if(!canvas)return;size();const g=geom(),c=ctx2,now=performance.now(),tbl=TABLES[risk()];
  c.clearRect(0,0,g.W,g.H);
  for(let row=0;row<12;row++)for(let j=0;j<=row;j++){
    const p=peg(g,row,j),f=flash[row+','+j],k=f?Math.max(0,1-(now-f)/260):0;
    c.beginPath();c.fillStyle=k?'#fff2b0':'#cdbdf5';if(k){c.shadowColor='#ffd24a';c.shadowBlur=6+k*14}c.arc(p.x,p.y,3.2+k*2.6,0,7);c.fill();if(k)c.shadowBlur=0;
  }
  const by=g.top+12*g.dy+2,bw=g.dx*.88,bh=Math.min(38,g.dy*1.6);
  tbl.forEach((m,i)=>{
    const h0=binHit[i],hk=h0?Math.max(0,1-(now-h0)/1400):0,x=g.cx+(i-6)*g.dx-bw/2;
    c.fillStyle=binColor(m);c.globalAlpha=hk?1:.88;rr(c,x,by+hk*3,bw,bh,6);c.fill();c.globalAlpha=1;
    if(hk){c.strokeStyle='#fff';c.lineWidth=2;c.stroke();c.fillStyle=`rgba(255,255,255,${.3*hk*(Math.sin(now/80)*.5+.5)})`;c.fill()}
    c.fillStyle=m>=1?'#2b1600':'#fff';c.font=`800 ${Math.max(8,Math.min(12,g.dx*.3))}px system-ui,sans-serif`;c.textAlign='center';c.textBaseline='middle';
    c.fillText(m+'×',x+bw/2,by+bh/2+hk*3);
  });
  const rad=Math.max(5.5,g.dx*.19),glow=balls.length<=8;
  for(const b of balls){
    const p=b.p;if(!p)continue;
    c.beginPath();if(glow){c.shadowColor='#ffd24a';c.shadowBlur=10}
    c.fillStyle=b.gold?'#ffdf6a':'#ffc83c';c.arc(p.x,p.y,rad,0,7);c.fill();c.shadowBlur=0;
    c.beginPath();c.fillStyle='rgba(255,246,200,.85)';c.arc(p.x-rad*.3,p.y-rad*.3,rad*.38,0,7);c.fill();
  }
}
function loop(){
  const g=geom(),now=performance.now();
  for(const b of balls){
    const p=ballPos(b,g,now);b.p=p;
    if(!p){b.landed=true;continue}
    if(p.k>b.lastK&&p.k>=0){b.lastK=p.k;flash[p.k+','+b.rs[p.k]]=now;if(balls.length<=6||p.k%4===0)sfx.tick(p.k)}
  }
  const done=balls.filter(b=>b.landed);if(done.length){balls=balls.filter(b=>!b.landed);done.forEach(land)}
  for(const k in flash)if(now-flash[k]>300)delete flash[k];
  for(const k in binHit)if(now-binHit[k]>1500)delete binHit[k];
  draw();
  raf=(balls.length||Object.keys(flash).length||Object.keys(binHit).length)?requestAnimationFrame(loop):0;
}
function kick(){if(!raf)raf=requestAnimationFrame(loop)}
function shownBal(){return svBal-pendPay}
function land(b){
  const r=b.r;binHit[r.bin]=performance.now();sfx.chip();
  pendPay=Math.max(0,pendPay-r.payout);if(!alive)return;
  setBalance(shownBal()-inflight*r.bet,true);pushHist(r.multiplier);
  const won=r.payout>r.bet;streakWin+=r.payout;setWin(streakWin,false);
  if(won){sfx.win(Math.min(3,winLevel(r.payout,r.bet)+1));const rc=canvas.getBoundingClientRect(),g=geom();Fx.burst(rc.left+g.cx+(r.bin-6)*g.dx,rc.top+g.top+12*g.dy,Math.min(24,10+winLevel(r.payout,r.bet)*8))}
  else if(r.payout<r.bet)sfx.lose();
  message(`${r.multiplier}× pocket · ${fmt(r.payout)} VC returned${balls.length?' · '+balls.length+' ball'+(balls.length>1?'s':'')+' falling':''}`,won?'win':r.payout<r.bet?'lose':'');
  if(!balls.length&&!inflight){streakOn=false}
}
function renderHist(){const el=$('#plinko-hist');if(el)el.innerHTML=hist.map(v=>`<i style="background:${binColor(v)};color:${v>=1?'#2b1600':'#fff'}">${v}×</i>`).join('')}
function pushHist(m){hist.unshift(m);hist=hist.slice(0,7);renderHist()}
/* one ball = one paid round; balls never wait for each other, so you can send as many as your VC allows */
async function dropOne(){
  if(!alive)return false;
  if(balls.length+inflight>=MAXBALLS){message('Plenty of balls in the air — wait a moment.');return false}
  const stake=bet;
  if(!balls.length&&!inflight){svBal=me.balance;pendPay=0}
  if(shownBal()-inflight*stake<stake){autoStop();const e='Not enough VC. Open the Wallet to deposit.';if(Date.now()-errShown>2500){errShown=Date.now();message(e,'lose');toast(e)}return false}
  if(!streakOn){streakOn=true;streakWin=0;setWin(0,false)}
  inflight++;const my=++seq;setBalance(shownBal()-inflight*stake,true);
  const key=crypto.randomUUID(),body={game:'plinko',bet:stake,risk:risk()};
  let data;
  try{try{data=await api('/api/play',body,key)}catch(e){if(!e.status){await sleep(400);data=await api('/api/play',body,key)}else throw e}}
  catch(e){inflight--;autoStop();if(Date.now()-errShown>2500){errShown=Date.now();message(e.message||'Could not drop the ball','lose');toast(e.message||'Could not drop the ball')}setBalance(shownBal()-inflight*stake,true);return false}
  inflight--;const r=data.round;round=r;
  if(my>lastSeq){lastSeq=my;svBal=data.balance}
  pendPay+=r.payout;
  if(!alive){return true}
  const rs=[0];for(let k=0;k<12;k++)rs.push(rs[k]+(r.path[k]?1:0));
  balls.push({r,rs,start:performance.now(),lastK:-1,landed:false,p:null});sfx.drop();kick();
  setBalance(shownBal()-inflight*stake,true);
  return true;
}
async function dropMany(n){for(let i=0;i<n&&alive;i++){if(!(await dropOne()))break;await sleep(130)}}
function autoStop(){autoOn=false;clearInterval(autoTimer);autoTimer=0;const b=$('#auto-drop');if(b){b.classList.remove('on');b.textContent='AUTO'}}
function autoToggle(){
  if(autoOn){autoStop();return}
  autoOn=true;const b=$('#auto-drop');b.classList.add('on');b.textContent='STOP';
  autoTimer=setInterval(()=>{if(!alive){autoStop();return}dropOne()},420);dropOne();
}
function open(){
  alive=true;flash={};binHit={};balls=[];inflight=0;pendPay=0;streakOn=false;
  rk='medium';$('#extra-controls').innerHTML='';
  $('#game-stage').innerHTML='<div class="plk"><div class="plk-side l"><small>RISK</small><button class="plk-r" data-r="low">LOW</button><button class="plk-r on" data-r="medium">MEDIUM</button><button class="plk-r" data-r="high">HIGH</button><div class="plinko-hist" id="plinko-hist"></div></div><div class="plk-board"><canvas id="plinko-canvas" aria-label="Plinko board"></canvas></div><div class="plk-side r"><button class="btn-gold big" id="drop-btn">DROP BALL</button><button class="btn-outline" id="drop-5">×5</button><button class="btn-outline" id="drop-10">×10</button><button class="btn-outline" id="auto-drop">AUTO</button></div></div>';
  canvas=$('#plinko-canvas');ctx2=canvas.getContext('2d');
  $$('.plk-r').forEach(b=>b.onclick=()=>{rk=b.dataset.r;$$('.plk-r').forEach(x=>x.classList.toggle('on',x===b));draw();sfx.click()});
  $('#game-actions').innerHTML='';
  $('#drop-btn').onclick=()=>{dropOne()};$('#drop-5').onclick=()=>dropMany(5);$('#drop-10').onclick=()=>dropMany(10);$('#auto-drop').onclick=autoToggle;
  ro?.disconnect();ro=new ResizeObserver(()=>draw());ro.observe($('#game-stage'));
  renderHist();draw();
}
Games.plinko={open,close(){alive=false;autoStop();ro?.disconnect();cancelAnimationFrame(raf);raf=0;balls=[]},refresh:()=>{}};
})();

/* ================= SKYBOUND (crash-style flight) ================= */
(function(){
const K=.18;
let canvas,c,ro=null,raf=0,poll=0,fl=null,hist=[],alive=false,lastTxt=0,seed=[],end=null;
const colorFor=m=>m>=10?'#ff4d6d':m>=2?'#ffcf4a':'#8fd3ff';
function size(){const dpr=Math.min(2,devicePixelRatio||1),w=canvas.clientWidth,h=canvas.clientHeight;if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)}c.setTransform(dpr,0,0,dpr,0,0);return {W:w,H:h}}
const serverNow=()=>Date.now()+(fl?fl.offset:0);
const multNow=()=>fl?Math.max(1,Math.floor(Math.exp(K*Math.max(0,serverNow()-fl.started)/1000)*100)/100):1;
function pos(W,H,m){const p=Math.min(1,Math.log(Math.max(1,m))/Math.log(9));const x=44+(W-130)*p,y=H-46-(H-120)*Math.pow(p,.85);return {x,y,p}}
const SKY=[['#ff9a5a','#8a3a8a','#2a1360'],['#2d7be0','#5cb4f0','#bfe6ff'],['#0b1c64','#1d3f9a','#4a77d0'],['#02030f','#0b0f3a','#1a0b4a']];
const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
function skyAt(q){const x=Math.min(2.999,q*3),i=Math.floor(x),f=x-i;return SKY[i].map((c0,k)=>{const a=hex(c0),b=hex(SKY[i+1][k]);return 'rgb('+a.map((v,j)=>Math.round(v+(b[j]-v)*f)).join(',')+')'})}
function drawPlane(x,y,ang,t,crashed){
  c.save();c.translate(x,y);c.rotate(ang);
  c.shadowColor='rgba(255,140,80,.6)';c.shadowBlur=14;
  // fuselage
  c.fillStyle='#f4f4f8';c.beginPath();c.ellipse(0,0,27,8,0,0,7);c.fill();
  c.fillStyle='#e0364a';c.beginPath();c.ellipse(-6,0,17,8,0,Math.PI*1.1,Math.PI*1.9);c.fill();
  // tail
  c.fillStyle='#e0364a';c.beginPath();c.moveTo(-22,-2);c.lineTo(-34,-15);c.lineTo(-28,-2);c.closePath();c.fill();
  c.beginPath();c.moveTo(-24,3);c.lineTo(-34,9);c.lineTo(-20,6);c.closePath();c.fill();
  // wings (biplane)
  c.shadowBlur=0;c.fillStyle='#ffd24a';c.strokeStyle='#8a5a00';c.lineWidth=1.2;
  c.beginPath();c.moveTo(-6,2);c.lineTo(4,2);c.lineTo(14,24);c.lineTo(0,24);c.closePath();c.fill();c.stroke();
  c.beginPath();c.moveTo(-4,-5);c.lineTo(6,-5);c.lineTo(10,-22);c.lineTo(-4,-22);c.closePath();c.fill();c.stroke();
  // cockpit
  c.fillStyle='#7cc7ff';c.beginPath();c.ellipse(4,-5,6,4,0,0,7);c.fill();
  // propeller
  c.fillStyle='rgba(220,230,255,.65)';c.beginPath();c.ellipse(30,0,3,15*Math.abs(Math.cos(t*.045))+2,0,0,7);c.fill();
  c.fillStyle='#444';c.beginPath();c.arc(28,0,3,0,7);c.fill();
  c.restore();
}
function scene(m,now,state){
  const {W,H}=size(),t=now/1000;
  /* sky changes with altitude: sunset ground -> blue sky -> deep blue -> space */
  const q=Math.min(1,Math.log(Math.max(1,m))/Math.log(25)),sp=skyAt(q);
  const g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,sp[0]);g.addColorStop(.55,sp[1]);g.addColorStop(1,sp[2]);c.fillStyle=g;c.fillRect(0,0,W,H);
  const speed=fl&&state==='fly'?1+Math.log(m)*1.2:.4,drift=(fl&&state==='fly'?t*speed*18:t*5);
  // sun / moon
  const sunY=H*(.62+q*.5),sunA=Math.max(0,1-q*1.6);
  if(sunA>0){const sg=c.createRadialGradient(W*.78,sunY,4,W*.78,sunY,H*.5);sg.addColorStop(0,`rgba(255,226,150,${.85*sunA})`);sg.addColorStop(.25,`rgba(255,150,90,${.35*sunA})`);sg.addColorStop(1,'rgba(255,120,80,0)');c.fillStyle=sg;c.fillRect(0,0,W,H);c.fillStyle=`rgba(255,244,200,${sunA})`;c.beginPath();c.arc(W*.78,sunY,16,0,7);c.fill()}
  // rotating rays (very faint)
  c.save();c.translate(W*.78,sunY);c.rotate(t*.04*speed);c.fillStyle=`rgba(255,220,150,${.05*sunA})`;
  for(let i=0;i<10;i++){c.rotate(Math.PI*2/10);c.beginPath();c.moveTo(0,0);c.lineTo(W*1.4,-30);c.lineTo(W*1.4,30);c.closePath();c.fill()}c.restore();
  // stars appear as it gets dark
  const starA=Math.max(0,Math.min(1,(q-.25)/.45));
  if(starA>0){c.fillStyle='#fff';seed.forEach(s=>{const x=((s.x*W-drift*s.z*.5)%W+W)%W;c.globalAlpha=starA*(.25+.5*Math.abs(Math.sin(t*s.z+s.x*9)));c.fillRect(x,s.y*H*.85,s.z,s.z)});c.globalAlpha=1}
  // aurora + planet in space
  const spA=Math.max(0,(q-.6)/.4);
  if(spA>0){
    c.save();c.globalAlpha=spA*.5;for(let k=0;k<3;k++){const ag=c.createLinearGradient(0,H*.1,0,H*.5);ag.addColorStop(0,'rgba(80,255,200,0)');ag.addColorStop(.5,['rgba(80,255,200,.45)','rgba(150,120,255,.4)','rgba(80,200,255,.35)'][k]);ag.addColorStop(1,'rgba(80,255,200,0)');c.fillStyle=ag;c.beginPath();c.moveTo(0,H*(.2+k*.05));for(let x=0;x<=W;x+=20)c.lineTo(x,H*(.2+k*.05)+Math.sin(x*.012+t*.7+k*2)*14);c.lineTo(W,H*.5);c.lineTo(0,H*.5);c.closePath();c.fill()}c.restore();
    c.save();c.globalAlpha=spA;const px=W*.2,py=H*.28,pr=Math.min(W,H)*.14,pg=c.createRadialGradient(px-pr*.35,py-pr*.35,pr*.1,px,py,pr);pg.addColorStop(0,'#ffd9a8');pg.addColorStop(.6,'#c4623e');pg.addColorStop(1,'#4a1a3a');c.fillStyle=pg;c.beginPath();c.arc(px,py,pr,0,7);c.fill();c.strokeStyle='rgba(255,230,190,.55)';c.lineWidth=3;c.beginPath();c.ellipse(px,py,pr*1.6,pr*.32,-.35,0,7);c.stroke();c.restore();
  }
  // shooting stars
  if(starA>0&&state==='fly'){const k=(t*.6)%3;if(k<.5){const sx=W*(1-k*2.2)-40,sy=H*.1+k*H*.5;c.strokeStyle=`rgba(255,255,255,${.8-k})`;c.lineWidth=2;c.beginPath();c.moveTo(sx,sy);c.lineTo(sx+60,sy-24);c.stroke()}}
  // clouds slide down and away as you climb
  const cloudA=Math.max(0,1-q*1.3);
  if(cloudA>0)seed.slice(0,9).forEach((s,i)=>{const x=(((s.x*W*1.4)-drift*(5+i*2.4)*.8)%(W+200)+W+200)%(W+200)-100,y=H*(.5+s.y*.42)+q*H*.9*(.4+s.z*.3);if(y>H+40)return;const al=cloudA*(.5+i*.04);c.fillStyle=`rgba(255,255,255,${al*.55})`;c.beginPath();c.ellipse(x,y,50+i*8,13+i*2,0,0,7);c.ellipse(x+26,y-9,32+i*4,13,0,0,7);c.ellipse(x-24,y-5,26+i*3,10,0,0,7);c.fill()});
  // ground: hills and little city lights scroll away downwards
  const gy=q*H*1.3;if(gy<H){c.save();c.translate(0,gy);c.fillStyle='#1b1045';c.beginPath();c.moveTo(0,H);for(let x=0;x<=W;x+=16)c.lineTo(x,H-28-Math.sin(x*.02+3)*14-Math.sin(x*.057)*8);c.lineTo(W,H);c.closePath();c.fill();c.fillStyle='#120a33';c.beginPath();c.moveTo(0,H);for(let x=0;x<=W;x+=16)c.lineTo(x,H-12-Math.sin(x*.035+1)*9);c.lineTo(W,H);c.closePath();c.fill();c.fillStyle='rgba(255,210,120,.8)';for(let i=0;i<22;i++){const x=(i*W/22+((i*37)%19))%W;c.fillRect(x,H-9-((i*13)%7),2,2)}c.restore()}
  // altitude meter on the right
  {const mx=W-18,top=34,bot=H-40,ticks=[[1,'0 m'],[2,'400 m'],[3,'800 m'],[5,'1.7 km'],[10,'3.8 km'],[25,'10 km']];
   c.save();c.fillStyle='rgba(6,3,28,.55)';c.strokeStyle='rgba(255,255,255,.3)';c.lineWidth=1;c.beginPath();c.roundRect?c.roundRect(mx-7,top-10,14,bot-top+20,7):c.rect(mx-7,top-10,14,bot-top+20);c.fill();c.stroke();
   const yAt=v=>bot-(bot-top)*Math.min(1,Math.log(v)/Math.log(25));
   const mg=c.createLinearGradient(0,top,0,bot);mg.addColorStop(0,'#ff4d6d');mg.addColorStop(.5,'#ffcf4a');mg.addColorStop(1,'#4be39a');c.fillStyle=mg;const my=yAt(Math.max(1,m));c.globalAlpha=.9;c.fillRect(mx-3,my,6,bot-my);c.globalAlpha=1;
   c.font='700 8px system-ui,sans-serif';c.textAlign='right';c.textBaseline='middle';
   ticks.forEach(([v,l])=>{const y=yAt(v);c.fillStyle='rgba(255,255,255,.55)';c.fillRect(mx-10,y,4,1.5);c.fillText(l,mx-13,y)});
   c.fillStyle='#fff';c.beginPath();c.moveTo(mx-9,my);c.lineTo(mx-17,my-5);c.lineTo(mx-17,my+5);c.closePath();c.fill();
   c.restore();
   const alt=Math.round((Math.max(1,m)-1)*420);c.textAlign='left';c.textBaseline='alphabetic';c.fillStyle='rgba(255,255,255,.75)';c.font='800 10px system-ui,sans-serif';c.fillText('ALTITUDE',10,28);c.font='900 17px system-ui,sans-serif';c.fillStyle='#ffe9a8';c.fillText(alt.toLocaleString('en-US')+' m',10,46);
   c.font='700 9px system-ui,sans-serif';c.fillStyle='rgba(255,255,255,.6)';c.fillText(q<.25?'LOW SKY':q<.55?'CLOUD LEVEL':q<.8?'STRATOSPHERE':'SPACE',10,59);
  }
  // path
  const p=pos(W,H,m);
  const bx=36,by=H-30;
  const cx1=bx+(p.x-bx)*.6,cy1=by;
  const col=state==='crash'?'#ff5d73':state==='cash'?'#4be39a':'#ff4466';
  c.beginPath();c.moveTo(bx,by);c.quadraticCurveTo(cx1,cy1,p.x,p.y);
  c.lineTo(p.x,H);c.lineTo(bx,H);c.closePath();
  const fillG=c.createLinearGradient(0,p.y,0,H);fillG.addColorStop(0,state==='cash'?'rgba(60,220,150,.4)':'rgba(255,60,100,.42)');fillG.addColorStop(1,'rgba(255,60,100,0)');c.fillStyle=fillG;c.fill();
  c.beginPath();c.moveTo(bx,by);c.quadraticCurveTo(cx1,cy1,p.x,p.y);c.strokeStyle=col;c.lineWidth=4;c.lineCap='round';c.shadowColor=col;c.shadowBlur=14;c.stroke();c.shadowBlur=0;
  // axes ticks
  c.fillStyle='rgba(255,255,255,.35)';c.font='600 10px system-ui,sans-serif';c.textAlign='left';
  c.fillText('SERVER CLOCK · SOLO FLIGHT',10,14);
  // plane
  if(state==='idle'){drawPlane(bx+22,by-12,-.04,now,false)}
  else if(state==='fly'||state==='cash'){
    const dx=p.x-cx1,dy=p.y-cy1,ang=Math.atan2(dy,dx)+Math.sin(t*3)*.03;
    const bob=p.p>=1?Math.sin(t*2.4)*5:0;
    drawPlane(p.x,p.y+bob,ang,now,false);
  }else if(state==='crash'&&end){
    const k=Math.min(1,(now-end.t)/900);
    c.save();c.globalAlpha=1-k;c.fillStyle='#ffb347';c.beginPath();c.arc(p.x,p.y,10+k*70,0,7);c.fill();c.fillStyle='#ff4466';c.beginPath();c.arc(p.x,p.y,6+k*40,0,7);c.fill();c.restore();
    drawPlane(p.x+k*(W-p.x+60),p.y-k*80,-.5-k*.4,now,true);
  }
  // multiplier text
  c.textAlign='center';c.textBaseline='middle';
  const label=m.toFixed(2)+'×';c.font=`900 ${Math.min(64,W*.16)}px system-ui,sans-serif`;
  c.fillStyle=state==='crash'?'#ff5d73':state==='cash'?'#4be39a':'#fff';c.shadowColor=state==='crash'?'#ff2d55':'#7a5cff';c.shadowBlur=18;c.fillText(label,W/2,H*.3);c.shadowBlur=0;
  c.font='700 12px system-ui,sans-serif';c.fillStyle='rgba(255,255,255,.75)';
  c.fillText(state==='idle'?'READY FOR TAKEOFF':state==='fly'?'IN FLIGHT · COLLECT BEFORE IT FLIES AWAY':state==='cash'?'CASHED OUT':'FLEW AWAY!',W/2,H*.3+Math.min(42,W*.1));
}
function frame(now){
  if(!canvas){raf=0;return}
  if(fl&&fl.live){
    const m=multNow();scene(m,now,'fly');
    sfx.engineSet(m);
    if(now-lastTxt>90){lastTxt=now;const b=$('#cr-collect');if(b)b.textContent=`COLLECT ${fmt(Math.floor(round.bet*m))}`;
      if(m>=25&&!fl.capped){fl.capped=true;pollNow()}}
    raf=requestAnimationFrame(frame);return;
  }
  if(end&&now-end.t<1100){scene(end.m,now,end.state);raf=requestAnimationFrame(frame);return}
  scene(end?end.m:1,now,end?(end.state==='crash'?'crash':end.state):'idle');
  raf=requestAnimationFrame(frame);
}
function renderHist(){const el=$('#crash-hist');if(el)el.innerHTML=hist.map(x=>`<i style="color:${colorFor(x)}">${x.toFixed(2)}×</i>`).join('')}
function pushHist(v){hist.unshift(v);hist=hist.slice(0,8);renderHist()}
function buttons(){
  const act=roundActive();
  $('#cr-idle').classList.toggle('hidden',act);$('#cr-play').classList.toggle('hidden',!act);
  $('#cr-start').disabled=busy;$('#cr-collect').disabled=busy&&!fl;
  $('#cr-start').textContent=round&&round.status==='done'?'FLY AGAIN':'START FLIGHT';
}
async function finalize(r,balance,collectedNow){
  if(!fl||fl.done)return;fl.done=true;fl.live=false;clearInterval(poll);poll=0;
  sfx.engineStop();round=r;
  const won=r.payout>0,crashM=r.crashAt??r.multiplier;
  end={t:performance.now(),m:won?r.multiplier:crashM,state:won?'cash':'crash'};
  pushHist(r.crashAt??r.multiplier);
  if(won){sfx.win(2);sfx.coins(8);setBalance(balance,true);const rc=canvas.getBoundingClientRect();Fx.burst(rc.left+rc.width/2,rc.top+rc.height*.35,26+winLevel(r.payout,r.bet)*16);await setWin(r.payout);message(`${r.label} · ${fmt(r.payout)} VC returned`,'win')}
  else{sfx.boom();setBalance(balance,true);message(`${r.label} · ${fmt(r.payout)} VC returned`,'lose')}
  buttons();refreshControls();
  
}
async function pollNow(){
  if(!fl||fl.done||fl.polling)return;fl.polling=true;const id=round.id;
  try{const data=await api('/api/round/'+id);if(fl&&!fl.done&&round.id===id){if(data.round.status==='done'){await finalize(data.round,data.balance)}else{fl.offset=data.round.serverTime-Date.now()}}}
  catch{if(fl&&!fl.done)message('Connection interrupted — the flight clock keeps running on the server. Reconnecting…')}
  finally{if(fl)fl.polling=false}
}
function beginFlight(r){
  fl={started:r.started,offset:r.serverTime-Date.now(),live:true,done:false,polling:false,capped:false,collecting:false};
  end=null;buttons();sfx.engineStart();
  clearInterval(poll);poll=setInterval(()=>{if(!fl.collecting)pollNow()},380);
  message('Collect before it flies away!');
}
async function start(){
  if(busy)return;lock(true);setWin(0,false);end=null;message('Preparing for takeoff…');
  let data;
  try{const au=+($('#cr-auto')?.value||0);data=await startRound(au>0?{auto:au}:{})}
  catch(e){if(!e.silent){message(e.message,'lose');toast(e.message)}lock(false);buttons();return}
  round=data.round;setBalance(data.balance,false);
  lock(false);
  if(round.status==='done'){fl={offset:0,started:round.started,live:false,done:false};await finalize(round,data.balance);return}
  beginFlight(round);buttons();
}
async function collect(){
  if(busy||!fl||fl.done)return;
  fl.collecting=true;lock(true);
  try{const data=await sendAction('collect');lock(false);await finalize(data.round,data.balance,true)}
  catch(e){lock(false);if(fl)fl.collecting=false;if(!e.silent){message(e.message,'lose');toast(e.message)}}
  finally{buttons()}
}
function open(){
  alive=true;fl=null;end=null;
  $('#game-stage').innerHTML='<div class="flight-scene"><div class="crash-hist" id="crash-hist"></div><canvas id="flight-canvas" aria-label="Flight"></canvas></div>';
  canvas=$('#flight-canvas');c=canvas.getContext('2d');
  seed=Array.from({length:60},(_,i)=>({x:Math.random(),y:Math.random(),z:1+Math.floor(Math.random()*2.4)}));
  $('#game-actions').innerHTML='<div class="act" id="cr-idle"><select id="cr-auto" aria-label="Auto cash-out"><option value="0">AUTO CASH-OUT · OFF</option><option value="1.5">AUTO at 1.5×</option><option value="2">AUTO at 2×</option><option value="3">AUTO at 3×</option><option value="5">AUTO at 5×</option><option value="10">AUTO at 10×</option><option value="25">AUTO at 25×</option></select><button class="btn-gold big" id="cr-start">START FLIGHT</button></div><div class="act hidden" id="cr-play"><button class="btn-gold big collect" id="cr-collect">COLLECT</button></div>';
  $('#cr-start').onclick=start;$('#cr-collect').onclick=collect;
  ro?.disconnect();ro=new ResizeObserver(()=>size());ro.observe($('#game-stage'));
  renderHist();
  cancelAnimationFrame(raf);raf=requestAnimationFrame(frame);buttons();
}
async function restore(r,balance){
  if(r.status==='active'){beginFlight(r);message('Your flight is still in the air — collect!')}
}
function close(){alive=false;cancelAnimationFrame(raf);raf=0;clearInterval(poll);poll=0;sfx.engineStop();ro?.disconnect();fl=null;end=null;canvas=null}
Games.crash={open,close,restore,refresh:()=>{if($('#cr-start'))buttons()},resume:()=>{if(fl&&!fl.done)pollNow()}};
})();
