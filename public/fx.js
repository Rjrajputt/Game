'use strict';
/* Synthesised sound effects, coin particles and the big-win presentation. No external assets. */
const sfx=(()=>{
  let master,eng=null,vol=.85;
  try{const v=parseFloat(localStorage.getItem('velvet-sfxvol'));if(isFinite(v))vol=Math.min(1,Math.max(0,v))}catch{}
  function ctx(){
    if(!audio){audio=new(window.AudioContext||window.webkitAudioContext)();master=audio.createGain();master.gain.value=vol;master.connect(audio.destination)}
    if(audio.state==='suspended')audio.resume();
    return audio;
  }
  function tone(f,d,o={}){
    if(!sound)return;
    try{const c=ctx(),t=c.currentTime+(o.at||0),osc=c.createOscillator(),g=c.createGain();
      osc.type=o.type||'sine';osc.frequency.setValueAtTime(f,t);
      if(o.slide)osc.frequency.exponentialRampToValueAtTime(Math.max(30,f+o.slide),t+d);
      g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(o.vol||.12,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+d);
      osc.connect(g);g.connect(master);osc.start(t);osc.stop(t+d+.03)}catch{}
  }
  let nbuf=null;
  function noise(d,o={}){
    if(!sound)return;
    try{const c=ctx();if(!nbuf){nbuf=c.createBuffer(1,c.sampleRate,c.sampleRate);const a=nbuf.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1}
      const t=c.currentTime+(o.at||0),src=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();
      src.buffer=nbuf;src.loop=true;f.type=o.type||'bandpass';f.frequency.setValueAtTime(o.lo||1000,t);if(o.to)f.frequency.exponentialRampToValueAtTime(o.to,t+d);
      g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(o.vol||.08,t+.01);g.gain.exponentialRampToValueAtTime(.0001,t+d);
      src.connect(f);f.connect(g);g.connect(master);src.start(t);src.stop(t+d+.03)}catch{}
  }
  const arp=(notes,step,o={})=>notes.forEach((n,i)=>tone(n,o.d||.28,{type:o.type||'triangle',vol:o.vol||.1,at:i*step}));
  const D={
    spin(){noise(.55,{vol:.05,lo:400,to:1800});tone(160,.5,{type:'sawtooth',vol:.025,slide:260})},
    stop(i=0){tone(170+i*26,.14,{vol:.16,slide:-70});noise(.06,{vol:.05,lo:1400})},
    anticipate(){tone(300,.5,{type:'sawtooth',vol:.04,slide:500});tone(450,.5,{type:'triangle',vol:.05,slide:600})},
    win(level=1){const base=[523,659,784,1047,1319];arp(base.slice(0,Math.min(5,2+level)),.09,{d:.3,vol:.1});if(level>1)noise(.4,{vol:.04,lo:3000})},
    coins(n=6){for(let i=0;i<n;i++)tone(1500+Math.random()*900,.09,{type:'square',vol:.03,at:i*.055})},
    big(){arp([392,523,659,784,1047,1319,1568],.11,{d:.45,vol:.11});noise(1.2,{vol:.05,lo:900,to:4000})},
    wheel(i=0){tone(700+(i%4)*60,.03,{type:'square',vol:.035})}
  };
  const rnd=(a,b)=>a+Math.random()*(b-a);
  const bell=(f,d,v,at=0)=>{tone(f,d,{vol:v,at});tone(f*2.76,d*.6,{vol:v*.4,at});tone(f*5.4,d*.3,{vol:v*.18,at})};
  const pluck=(f,d,v,at=0,type='triangle')=>{tone(f,d,{type,vol:v,at});tone(f*2,d*.5,{type:'sine',vol:v*.35,at})};
  /* one sound personality per slot: spin whoosh, reel stops, wins, coins, big win all differ */
  const PROF={
    dragon:{ /* gong + guzheng */
      sc:[587,659,784,880,988,1175,1319],
      spin(){noise(.7,{vol:.05,lo:300,to:1400,type:'lowpass'});tone(78,.6,{vol:.08,slide:70})},
      stop(i=0){bell(150+i*14,.5,.11);noise(.05,{vol:.04,lo:900})},
      anticipate(){tone(110,.8,{type:'sawtooth',vol:.04,slide:110});bell(440,.8,.05)},
      win(l=1){const n=Math.min(7,3+l);this.sc.slice(0,n).forEach((f,i)=>pluck(f,.4,.1,i*.08));bell(392,.7,.06,.05)},
      coins(n=6){for(let i=0;i<n;i++)tone(rnd(2000,2800),.2,{vol:.03,at:i*.06})},
      big(){bell(98,1.8,.2);this.sc.forEach((f,i)=>pluck(f*(i>3?1:.5),.5,.1,.15+i*.1));noise(1.2,{vol:.04,lo:900,to:3500})}
    },
    safari:{ /* djembe + marimba */
      sc:[523,587,659,784,880,1047,1175],
      spin(){for(let i=0;i<6;i++)tone(120+(i%2)*40,.09,{vol:.09,at:i*.08,slide:-40});noise(.45,{vol:.03,lo:700,to:2200})},
      stop(i=0){tone(135+i*10,.16,{vol:.2,slide:-70});noise(.07,{vol:.07,lo:500,to:300})},
      anticipate(){for(let i=0;i<8;i++)tone(130,.07,{vol:.1,at:i*.06})},
      win(l=1){const n=Math.min(7,3+l);this.sc.slice(0,n).forEach((f,i)=>{tone(f,.28,{vol:.14,at:i*.075});tone(f*4,.08,{vol:.04,at:i*.075})})},
      coins(n=6){for(let i=0;i<n;i++)tone(rnd(900,1300),.05,{type:'square',vol:.035,at:i*.06})},
      big(){for(let i=0;i<10;i++)tone(120+(i%3)*30,.1,{vol:.15,at:i*.09,slide:-40});this.sc.forEach((f,i)=>tone(f,.4,{vol:.12,at:.3+i*.09}));noise(1,{vol:.04,lo:1500,to:5000})}
    },
    tiger:{ /* taiko + bell */
      sc:[659,698,880,988,1047,1319,1397],
      spin(){tone(65,.7,{type:'sawtooth',vol:.05,slide:55});noise(.6,{vol:.05,lo:200,to:900,type:'lowpass'})},
      stop(i=0){tone(92,.25,{vol:.24,slide:-45});noise(.05,{vol:.05,lo:600,to:250});if(i===4)bell(660,.5,.06)},
      anticipate(){tone(70,.9,{type:'sawtooth',vol:.06,slide:130});noise(.9,{vol:.04,lo:250,to:1500,type:'lowpass'})},
      win(l=1){const n=Math.min(7,3+l);this.sc.slice(0,n).forEach((f,i)=>bell(f,.6,.07,i*.1))},
      coins(n=6){for(let i=0;i<n;i++)tone(rnd(2400,3400),.14,{vol:.028,at:i*.05})},
      big(){for(let i=0;i<4;i++)tone(88,.3,{vol:.25,at:i*.22,slide:-40});this.sc.forEach((f,i)=>bell(f,.8,.08,.5+i*.1));noise(1.4,{vol:.05,lo:700,to:4000})}
    },
    buffalo:{ /* thunder + banjo */
      sc:[440,523,587,659,784,880,1047],
      spin(){noise(.8,{vol:.07,lo:120,to:700,type:'lowpass'});for(let i=0;i<5;i++)tone(70,.08,{vol:.1,at:i*.1})},
      stop(i=0){tone(75+i*6,.2,{vol:.22,slide:-30,type:'triangle'});noise(.1,{vol:.07,lo:350,type:'lowpass'})},
      anticipate(){noise(1,{vol:.09,lo:90,to:500,type:'lowpass'});tone(55,1,{type:'sawtooth',vol:.04,slide:40})},
      win(l=1){const n=Math.min(7,3+l);this.sc.slice(0,n).forEach((f,i)=>pluck(f,.22,.12,i*.07,'sawtooth'))},
      coins(n=6){for(let i=0;i<n;i++)tone(rnd(1500,2100),.07,{type:'triangle',vol:.05,at:i*.05})},
      big(){noise(1.2,{vol:.2,lo:900,to:80,type:'lowpass'});tone(60,1,{vol:.2,slide:-30});this.sc.forEach((f,i)=>pluck(f,.35,.1,.45+i*.09,'sawtooth'))}
    },
    egypt:{ /* oud, sistrum and desert drums */
      sc:[392,415,523,554,659,698,784],
      spin(){noise(.7,{vol:.05,lo:3500,to:7000,type:'highpass'});tone(98,.6,{type:'triangle',vol:.1,slide:40})},
      stop(i=0){tone(110+i*9,.2,{type:'triangle',vol:.22,slide:-35});noise(.04,{vol:.05,lo:2500,type:'highpass'})},
      anticipate(){for(let i=0;i<10;i++)tone(2200+(i%2)*400,.05,{type:'square',vol:.025,at:i*.07});tone(82,.9,{type:'sawtooth',vol:.04,slide:90})},
      win(l=1){const n=Math.min(7,3+l);this.sc.slice(0,n).forEach((f,i)=>pluck(f,.3,.12,i*.08,'triangle'))},
      coins(n=6){for(let i=0;i<n;i++)tone(rnd(2800,3800),.1,{type:'square',vol:.018,at:i*.045})},
      big(){for(let i=0;i<3;i++)tone(80,.35,{vol:.25,at:i*.25,slide:-30});this.sc.concat(this.sc.map(f=>f*2)).forEach((f,i)=>pluck(f,.4,.1,.5+i*.07,'triangle'));noise(1.2,{vol:.04,lo:3500,to:8000,type:'highpass'})}
    },
    forest:{ /* harp + glass chimes */
      sc:[523,587,659,740,784,880,988,1175],
      spin(){noise(.8,{vol:.04,lo:2500,to:6000,type:'highpass'});tone(330,.7,{vol:.03,slide:330})},
      stop(i=0){tone(480+i*40,.16,{vol:.1,slide:-110});tone(1400+i*90,.2,{vol:.03})},
      anticipate(){for(let i=0;i<8;i++)tone(900+i*130,.3,{vol:.04,at:i*.07})},
      win(l=1){const n=Math.min(8,4+l);this.sc.slice(0,n).forEach((f,i)=>{tone(f,.5,{vol:.09,at:i*.065});tone(f*2,.35,{type:'triangle',vol:.03,at:i*.065})})},
      coins(n=6){for(let i=0;i<n;i++)tone(rnd(2600,4200),.28,{vol:.025,at:i*.06})},
      big(){this.sc.concat(this.sc.map(f=>f*2)).forEach((f,i)=>tone(f,.7,{vol:.08,at:i*.07}));noise(1.4,{vol:.03,lo:3000,to:7000,type:'highpass'})}
    }
  };
  PROF.kemet=PROF.egypt;PROF.climber=PROF.buffalo;
  let P=null;
  const wrap=n=>(...a)=>(P&&P[n]?P[n]:D[n]).apply(P,a);
  return {
    theme(id){P=PROF[id]||null},
    ...Object.fromEntries(Object.keys(D).map(n=>[n,wrap(n)])),
    unlock(){try{ctx()}catch{}},
    setVol(v){vol=Math.min(1,Math.max(0,v));try{localStorage.setItem('velvet-sfxvol',String(vol))}catch{}if(master)master.gain.setTargetAtTime(vol,audio.currentTime,.03)},
    get vol(){return vol},
    click(){tone(560,.05,{type:'triangle',vol:.06})},
    lose(){arp([300,250,200],.1,{d:.2,vol:.05,type:'sine'})},
    card(){noise(.07,{vol:.09,lo:2600,type:'highpass'});tone(220,.05,{vol:.04,type:'triangle'})},
    flip(){noise(.09,{vol:.08,lo:3200,to:1500});tone(330,.08,{vol:.04,type:'triangle'})},
    chip(){tone(1200,.05,{type:'square',vol:.04});tone(1700,.07,{type:'square',vol:.03,at:.03})},
    tick(i=0){tone(520+i*45,.035,{type:'square',vol:.035})},
    hop(){tone(300,.12,{type:'sine',vol:.1,slide:420})},
    honk(){tone(220,.18,{type:'sawtooth',vol:.07});tone(277,.18,{type:'sawtooth',vol:.05})},
    splat(){noise(.25,{vol:.18,lo:700,to:150});tone(120,.3,{vol:.15,slide:-70,type:'sawtooth'})},
    boom(){noise(.9,{vol:.28,lo:900,to:90});tone(95,.7,{vol:.22,slide:-60,type:'sawtooth'})},
    drop(){tone(900,.2,{vol:.1,slide:-500})},
    engineStart(){
      if(!sound||eng)return;
      try{const c=ctx(),o=c.createOscillator(),o2=c.createOscillator(),g=c.createGain(),f=c.createBiquadFilter();o.type='sawtooth';o2.type='triangle';f.type='lowpass';f.frequency.value=700;g.gain.value=.0001;
        o.frequency.value=90;o2.frequency.value=45;o.connect(f);o2.connect(f);f.connect(g);g.connect(master);o.start();o2.start();g.gain.exponentialRampToValueAtTime(.05,c.currentTime+.3);eng={o,o2,g,f}}catch{}
    },
    engineSet(m){if(!eng||!audio)return;const k=Math.min(1,Math.log(Math.max(1,m))/Math.log(25));try{eng.o.frequency.setTargetAtTime(90+k*260,audio.currentTime,.1);eng.o2.frequency.setTargetAtTime(45+k*130,audio.currentTime,.1);eng.f.frequency.setTargetAtTime(700+k*2200,audio.currentTime,.1)}catch{}},
    engineStop(){if(!eng||!audio)return;const e=eng;eng=null;try{e.g.gain.exponentialRampToValueAtTime(.0001,audio.currentTime+.25);e.o.stop(audio.currentTime+.3);e.o2.stop(audio.currentTime+.3)}catch{}},
    stopAll(){this.engineStop()}
  };
})();

const Fx=(()=>{
  const canvas=$('#fx'),c=canvas.getContext('2d');let parts=[],raf=0,dpr=1;
  function size(){dpr=Math.min(1.25,window.devicePixelRatio||1);canvas.width=innerWidth*dpr;canvas.height=innerHeight*dpr;canvas.style.width=innerWidth+'px';canvas.style.height=innerHeight+'px'}
  size();addEventListener('resize',size);
  /* coins are drawn from one pre-rendered sprite (no gradient per coin per frame) and the canvas is capped at 1.25x, so big wins stay smooth on phones */
  const spr=document.createElement('canvas');spr.width=spr.height=40;
  (()=>{const g=spr.getContext('2d'),gr=g.createLinearGradient(0,0,40,0);gr.addColorStop(0,'#a86a10');gr.addColorStop(.5,'#ffe27a');gr.addColorStop(1,'#c88a1e');g.fillStyle=gr;g.beginPath();g.arc(20,20,18,0,7);g.fill();g.strokeStyle='#fff1b0';g.lineWidth=2.5;g.stroke();g.fillStyle='rgba(120,70,0,.55)';g.beginPath();g.arc(20,20,9,0,7);g.fill()})();
  function loop(){
    c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,canvas.width,canvas.height);
    parts=parts.filter(p=>p.life>0&&p.y<innerHeight+40);
    for(const p of parts){
      p.vy+=p.g;p.x+=p.vx;p.y+=p.vy;p.life--;p.spin+=p.vs;
      const squash=Math.abs(Math.cos(p.spin));
      c.globalAlpha=Math.min(1,p.life/20);
      if(p.kind==='coin'){const w=p.r*2*Math.max(.18,squash);c.setTransform(dpr,0,0,dpr,p.x*dpr,p.y*dpr);c.drawImage(spr,-w/2,-p.r,w,p.r*2)}
      else{c.setTransform(dpr*Math.cos(p.spin),dpr*Math.sin(p.spin),-dpr*Math.sin(p.spin),dpr*Math.cos(p.spin),p.x*dpr,p.y*dpr);c.fillStyle=p.color;c.fillRect(-p.r/2,-p.r/4,p.r,p.r/2)}
    }
    c.globalAlpha=1;
    raf=parts.length?requestAnimationFrame(loop):0;
    if(!raf)c.clearRect(0,0,canvas.width,canvas.height);
  }
  function add(p){if(parts.length>120)return;parts.push(p);if(!raf)raf=requestAnimationFrame(loop)}
  return {
    burst(x,y,n=24,power=1){
      if(reduceMotion)return;n=Math.min(n,48);
      for(let i=0;i<n;i++){const a=-Math.PI/2+(Math.random()-.5)*2.4,s=(4+Math.random()*7)*power;
        add({kind:'coin',x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,g:.28,r:6+Math.random()*6,life:90+Math.random()*50,spin:Math.random()*6,vs:.2+Math.random()*.25})}
    },
    rain(n=60,ms=1800){
      if(reduceMotion)return;let k=0;const t=setInterval(()=>{for(let i=0;i<2&&k<n;i++,k++)add({kind:'coin',x:Math.random()*innerWidth,y:-20,vx:(Math.random()-.5)*2,vy:2+Math.random()*3,g:.12,r:7+Math.random()*6,life:200,spin:Math.random()*6,vs:.15+Math.random()*.2});if(k>=n)clearInterval(t)},ms/(n/4));
    },
    confetti(x,y,n=30){
      if(reduceMotion)return;const cols=['#ffd36b','#ff5d8f','#7be3ff','#9b7bff','#7bffb2'];
      for(let i=0;i<n;i++){const a=Math.random()*7,s=3+Math.random()*7;add({kind:'conf',x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-3,g:.2,r:8,life:80,spin:Math.random()*6,vs:.3,color:cols[i%5]})}
    }
  };
})();

function winLevel(payout,stake){const r=payout/stake;return r>=15?3:r>=8?2:r>=3?1:0}
const WIN_TITLES=['','BIG WIN','MEGA WIN','SUPER WIN'],BW_BADGE=['','★ ★ ★','★ ★ ★ ★ ★','👑'];
/* Slots only. Shown at once for notable wins (3× / 8× / 15× the bet). Resolves when the player taps or after a few seconds. */
function bigWin(payout,stake){
  const level=winLevel(payout,stake);if(!level)return Promise.resolve();
  const box=$('#bigwin'),card=box.querySelector('.bw-card'),x=payout/stake;
  $('#bw-title').textContent=WIN_TITLES[level];$('#bw-badge').textContent=BW_BADGE[level];$('#bw-mult').textContent=(x>=10?Math.round(x):x.toFixed(1))+'× YOUR BET';
  box.dataset.level=level;$('#bw-amount').textContent='0';box.classList.remove('hidden');
  card.style.animation='none';void card.offsetWidth;card.style.animation='';
  sfx.big();Fx.rain(40+level*25,1800);Fx.burst(innerWidth/2,innerHeight*.5,24+level*14,1.2);
  return new Promise(res=>{
    const done=()=>{clearTimeout(t);box.removeEventListener('click',done);box.classList.add('hidden');res()};
    const t=setTimeout(done,2800+level*600);box.addEventListener('click',done);
    countUp($('#bw-amount'),payout,1300);
  });
}
