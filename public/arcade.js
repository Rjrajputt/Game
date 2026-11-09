'use strict';
/* Chicken Crossing, Prism Plinko and Skybound. Outcomes always come from the server; animation only presents them. */

/* ================= CHICKEN CROSSING ================= */
(function(){
const LANE_W=76,LANES=12,PROB={easy:.85,medium:.72,hard:.6};
const multAt=(d,n)=>Math.floor(.96/Math.pow(PROB[d]||.85,n)*100)/100;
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
const CHICK=`<svg viewBox="0 0 60 64" width="46" height="50"><ellipse cx="30" cy="60" rx="16" ry="3" fill="#0004"/><path d="M14 36c0-14 8-24 18-24s16 8 16 20c0 12-8 24-18 24S14 48 14 36z" fill="#fff" stroke="#c9c9d6" stroke-width="1.5"/><path d="M10 34c2-4 6-3 8 1l-2 12c-4 0-8-6-6-13z" fill="#f1f1f8" stroke="#c9c9d6"/><circle cx="38" cy="20" r="11" fill="#fff" stroke="#c9c9d6" stroke-width="1.5"/><path d="M33 10c0-6 4-7 5-3 1-4 5-4 5 1 0 3-3 4-6 4z" fill="#e5304f"/><path d="M47 20l9 3-9 4z" fill="#ffb41f"/><path d="M44 29c3 1 4 4 2 7-2-1-3-4-2-7z" fill="#e5304f"/><circle cx="40" cy="18" r="2.600" fill="#222"/><circle cx="41" cy="17" r="1" fill="#fff"/><path d="M26 58v4M36 58v4M22 62h8M32 62h8" stroke="#ffb41f" stroke-width="2.500" stroke-linecap="round"/></svg>`;
const difficulty=()=>$('#difficulty')?.value||'easy';
const VEH=[
 c=>`<svg viewBox="0 0 34 70"><rect x="3" y="2" width="28" height="40" rx="4" fill="#f4f4f6" stroke="#b9b9c4" stroke-width="1.5"/><rect x="5" y="4" width="24" height="3" fill="#ff6fa8"/><rect x="3" y="44" width="28" height="24" rx="5" fill="${c}"/><rect x="7" y="48" width="20" height="9" rx="2" fill="#bfe8ff"/><rect x="5" y="62" width="6" height="4" fill="#ffe27a"/><rect x="23" y="62" width="6" height="4" fill="#ffe27a"/></svg>`,
 c=>`<svg viewBox="0 0 34 70"><rect x="3" y="4" width="28" height="62" rx="9" fill="${c}" stroke="#0004" stroke-width="1.5"/><rect x="7" y="14" width="20" height="12" rx="3" fill="#bfe8ff"/><rect x="7" y="42" width="20" height="10" rx="3" fill="#8fc8e8"/><rect x="5" y="3" width="7" height="4" rx="1" fill="#ffe27a"/><rect x="22" y="3" width="7" height="4" rx="1" fill="#ffe27a"/></svg>`,
 c=>`<svg viewBox="0 0 34 70"><rect x="3" y="2" width="28" height="66" rx="5" fill="${c}" stroke="#0004" stroke-width="1.5"/><rect x="6" y="6" width="22" height="8" rx="2" fill="#bfe8ff"/><path d="M7 20h20M7 30h20M7 40h20M7 50h20M7 60h20" stroke="#fff8" stroke-width="2"/></svg>`];
const VCOL=['#2f7cff','#e5304f','#ffb41f','#19b97a','#8a2be2','#ff7a2f'];
const vehicle=(i,k)=>`<span class="car-ico">${VEH[(i+k)%3](VCOL[(i*2+k*3)%VCOL.length])}</span>`;
function laneHTML(i){
  if(i===0)return `<div class="lane start" data-i="0"><span class="lane-tag">START</span><i class="curb"></i></div>`;
  if(i===LANES+1)return `<div class="lane finish" data-i="${i}"><span class="lane-tag">GOLDEN COOP</span><b class="coop">🏠</b></div>`;
  const down=i%2===1,dur=(2.2+((i*7)%5)*.55).toFixed(2);
  const cars=[0,1].map(k=>`<span class="car ${down?'down':'up'}" data-dir="${down?1:-1}" data-dur="${dur}" data-ph="${(((k*1.15+((i*13)%7)*.3)/dur)%1).toFixed(3)}">${vehicle(i,k)}</span>`).join('');
  return `<div class="lane road" data-i="${i}"><span class="badge" data-badge="${i}">${multAt('easy',i).toFixed(2)}×</span><i class="dash"></i>${cars}<span class="mark">✓</span></div>`;
}
function badges(){const d=difficulty();$$('[data-badge]').forEach(b=>b.textContent=multAt(d,+b.dataset.badge).toFixed(2)+'×')}
function place(i,hop=true){
  const ch=$('#chick');if(!ch)return;pos=i;
  ch.style.transform=`translateX(${i*LANE_W+LANE_W/2-26}px)`;
  if(hop){ch.classList.remove('hop');void ch.offsetWidth;ch.classList.add('hop')}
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
  sfx.splat();const ch=$('#chick');ch.classList.add('dead');ch.firstElementChild.textContent='💥';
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
  $$('.lane').forEach(l=>l.classList.remove('passed','next','dead'));const ch=$('#chick');ch.classList.remove('dead');ch.firstElementChild.innerHTML=CHICK;place(0,false);hud(null);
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
  $('#difficulty').onchange=()=>{badges();sfx.click()};
  $('#game-stage').innerHTML=`<div class="chicken-scene"><div class="cx-hud"><div><small>MULTIPLIER</small><b id="cx-mult">1.00×</b></div><div class="cx-title"></div><div><small>CASH OUT</small><b id="cx-cash">0</b></div></div><div class="road-scroll" id="road-scroll"><div class="road-inner" id="road-inner" style="width:${(LANES+2)*LANE_W}px">${Array.from({length:LANES+2},(_,i)=>laneHTML(i)).join('')}<div class="chick" id="chick"><span>${CHICK}</span></div></div></div></div>`;
  $('#game-actions').innerHTML=`<div class="act" id="cx-idle"><button class="btn-gold big" id="cx-start">PLAY</button></div><div class="act hidden" id="cx-play"><button class="btn-gold" id="cx-go">NEXT LANE ➜</button><button class="btn-outline" id="cx-collect">COLLECT</button></div>`;
  $('#cx-start').onclick=start;$('#cx-go').onclick=()=>act('step');$('#cx-collect').onclick=()=>act('collect');
  const fit=()=>{const h=$('#game-stage').clientHeight;carH=Math.max(190,h);$('#road-inner')?.style.setProperty('--h',carH+'px')};
  ro?.disconnect();ro=new ResizeObserver(fit);ro.observe($('#game-stage'));fit();
  place(0,false);badges();hud(null);buttons();carsStart();
}
async function restore(r,balance){
  $('#difficulty').value=r.difficulty;badges();lock(true);
  try{await present({round:r,balance},{animate:false});buttons()}finally{lock(false);buttons()}
}
Games.chicken={open,close(){document.body.classList.remove('cx-mode');alive=false;cancelAnimationFrame(carRaf);ro?.disconnect()},refresh:()=>{if($('#cx-start'))buttons()},restore};
})();

/* ================= PRISM PLINKO ================= */
(function(){
const TABLES={low:[7,3,1.6,1.2,1.1,.8,.5,.8,1.1,1.2,1.6,3,7],medium:[20,6,3,1.5,1,.7,.4,.7,1,1.5,3,6,20],high:[100,20,5,2,.8,.4,.1,.4,.8,2,5,20,100]};
let canvas,ctx2,ro=null,flash={},ball=null,trail=[],hitBin=-1,raf=0,hist=[],alive=false;
const risk=()=>$('#risk')?.value||'medium';
const binColor=m=>m>=10?'#ff4d6d':m>=3?'#ff8a3d':m>=1?'#ffcf4a':m>0?'#8a7bff':'#4a4a78';
function geom(){
  const W=canvas.clientWidth,H=canvas.clientHeight,dx=Math.min(46,(W-14)/13.4),top=34,dy=Math.max(14,Math.min(36,(H-top-70)/12.4));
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
function draw(){
  if(!canvas)return;size();const g=geom(),c=ctx2,now=performance.now(),tbl=TABLES[risk()];
  c.clearRect(0,0,g.W,g.H);
  for(let row=0;row<12;row++)for(let j=0;j<=row;j++){
    const p=peg(g,row,j),f=flash[row+','+j],k=f?Math.max(0,1-(now-f)/260):0;
    c.beginPath();c.fillStyle=k?'#fff2b0':'#cdbdf5';c.shadowColor=k?'#ffd24a':'#9a7bff';c.shadowBlur=6+k*16;c.arc(p.x,p.y,3.2+k*2.6,0,7);c.fill();
  }
  c.shadowBlur=0;
  const by=g.top+12*g.dy+2,bw=g.dx*.88,bh=Math.min(38,g.dy*1.6);
  tbl.forEach((m,i)=>{
    const x=g.cx+(i-6)*g.dx-bw/2,hit=i===hitBin,k=hit?(Math.sin(now/90)*.5+.5):0;
    c.fillStyle=binColor(m);c.globalAlpha=hit?1:.88;rr(c,x,by+(hit?3:0),bw,bh,6);c.fill();c.globalAlpha=1;
    if(hit){c.strokeStyle='#fff';c.lineWidth=2;c.stroke();c.fillStyle=`rgba(255,255,255,${.25*k})`;c.fill()}
    c.fillStyle=m>=1?'#2b1600':'#fff';c.font=`800 ${Math.max(8,Math.min(12,g.dx*.3))}px system-ui,sans-serif`;c.textAlign='center';c.textBaseline='middle';
    c.fillText(m+'×',x+bw/2,by+bh/2+(hit?3:0));
  });
  trail.forEach((t,i)=>{c.beginPath();c.fillStyle=`rgba(255,214,120,${(i+1)/trail.length*.35})`;c.arc(t.x,t.y,2+i*.5,0,7);c.fill()});
  if(ball){c.beginPath();c.shadowColor='#ffd24a';c.shadowBlur=18;const gr=c.createRadialGradient(ball.x-2,ball.y-2,1,ball.x,ball.y,Math.max(6,g.dx*.2));gr.addColorStop(0,'#fff6c8');gr.addColorStop(.6,'#ffc83c');gr.addColorStop(1,'#c27a0a');c.fillStyle=gr;c.arc(ball.x,ball.y,Math.max(6,g.dx*.2),0,7);c.fill();c.shadowBlur=0}
}
function loop(){draw();raf=(ball||Object.keys(flash).length||hitBin>=0)?requestAnimationFrame(loop):0}
function kick(){if(!raf)raf=requestAnimationFrame(loop)}
async function animate(r){
  const g=geom(),step=320;flash={};hitBin=-1;trail=[];
  let rights=0;const pts=[Q(g,0,0)];
  for(let k=0;k<12;k++){if(r.path[k])rights++;pts.push(Q(g,k+1,rights))}
  const pegs=[];rights=0;for(let k=0;k<12;k++){pegs.push([k,rights]);if(r.path[k])rights++}
  ball={...pts[0]};sfx.drop();kick();await sleep(260);
  for(let k=0;k<12;k++){
    const a=pts[k],b=pts[k+1];flash[pegs[k][0]+','+pegs[k][1]]=performance.now();sfx.tick(k);
    const t0=performance.now();
    await new Promise(res=>{const f=now=>{const t=Math.min(1,(now-t0)/step);ball={x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t-Math.sin(Math.PI*t)*g.dy*.42};trail.push({...ball});if(trail.length>7)trail.shift();t<1?requestAnimationFrame(f):res()};requestAnimationFrame(f)});
  }
  // settle into pocket
  const last=pts[12];ball={x:last.x,y:g.top+12*g.dy+12};hitBin=r.bin;trail=[];sfx.chip();kick();
  await sleep(reduceMotion?0:380);ball=null;
  setTimeout(()=>{hitBin=-1;flash={}},1700);
}
function renderHist(){const el=$('#plinko-hist');if(el)el.innerHTML=hist.map(v=>`<i style="background:${binColor(v)};color:${v>=1?'#2b1600':'#fff'}">${v}×</i>`).join('')}
function pushHist(m){hist.unshift(m);hist=hist.slice(0,7);renderHist()}
async function drop(){
  if(busy)return;lock(true);setWin(0,false);message('Dropping…');
  let data;
  try{data=await startRound({risk:risk()})}
  catch(e){if(!e.silent){message(e.message,'lose');toast(e.message)}lock(false);return}
  const r=data.round;round=r;
  try{
    await animate(r);setBalance(data.balance,true);pushHist(r.multiplier);
    const won=r.payout>r.bet;
    if(won){sfx.win(Math.min(3,winLevel(r.payout,r.bet)+1));sfx.coins(7);const rc=canvas.getBoundingClientRect(),g=geom();Fx.burst(rc.left+g.cx+(r.bin-6)*g.dx,rc.top+g.top+12*g.dy,20+winLevel(r.payout,r.bet)*20);await setWin(r.payout)}
    else if(r.payout===r.bet){sfx.click()}else sfx.lose();
    message(`${r.multiplier}× pocket · ${fmt(r.payout)} VC returned`,won?'win':r.payout<r.bet?'lose':'');
    
  }finally{lock(false)}
}
function open(){
  alive=true;flash={};ball=null;hitBin=-1;
  $('#extra-controls').innerHTML='<select id="risk" aria-label="Risk level"><option value="low">Low risk</option><option value="medium" selected>Medium risk</option><option value="high">High risk</option></select>';
  $('#game-stage').innerHTML='<div class="plinko-scene"><div class="plinko-tag">PRISM PLINKO · 12 ROWS · 13 POCKETS</div><div class="plinko-hist" id="plinko-hist"></div><canvas id="plinko-canvas" aria-label="Plinko board"></canvas></div>';
  canvas=$('#plinko-canvas');ctx2=canvas.getContext('2d');
  $('#risk').onchange=()=>{draw();sfx.click()};
  $('#game-actions').innerHTML='<div class="act"><button class="btn-gold big" id="drop-btn">DROP BALL</button></div>';
  $('#drop-btn').onclick=drop;
  ro?.disconnect();ro=new ResizeObserver(()=>draw());ro.observe($('#game-stage'));
  renderHist();draw();
}
Games.plinko={open,close(){alive=false;ro?.disconnect();cancelAnimationFrame(raf);raf=0},refresh:()=>{const b=$('#drop-btn');if(b)b.disabled=busy}};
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
  const g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,'#0b0f3a');g.addColorStop(.6,'#2a1360');g.addColorStop(1,'#6a1f5e');c.fillStyle=g;c.fillRect(0,0,W,H);
  // rotating sunburst
  const speed=fl&&state==='fly'?1+Math.log(m)*1.2:.4;
  c.save();c.translate(0,H);c.rotate(t*.05*speed);c.fillStyle='rgba(255,190,120,.055)';
  for(let i=0;i<14;i++){c.rotate(Math.PI*2/14);c.beginPath();c.moveTo(0,0);c.lineTo(W*1.6,-40);c.lineTo(W*1.6,40);c.closePath();c.fill()}
  c.restore();
  // stars
  const drift=(fl&&state==='fly'?t*speed*18:t*5);
  c.fillStyle='#fff';seed.forEach(s=>{const x=((s.x*W-drift*s.z)%W+W)%W;c.globalAlpha=.25+.5*Math.abs(Math.sin(t*s.z+s.x*9));c.fillRect(x,s.y*H*.8,s.z,s.z)});c.globalAlpha=1;
  // clouds
  seed.slice(0,6).forEach((s,i)=>{const x=(((s.x*W*1.4)-drift*(5+i*2.4)*.8)%(W+160)+W+160)%(W+160)-80,y=H*(.55+s.y*.4);c.fillStyle=`rgba(255,200,220,${.07+i*.012})`;c.beginPath();c.ellipse(x,y,46+i*7,12+i*2,0,0,7);c.ellipse(x+22,y-7,28+i*4,11,0,0,7);c.fill()});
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
