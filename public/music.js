'use strict';
/* Procedural background music (WebAudio, no audio files) + the Settings dialog.
   One theme per game; every theme is synthesised live by a small look-ahead step sequencer. */
const Music=(()=>{
  let cur=null,gain=null,bus=null,timer=0,next=0,step=0,want='lobby',on=true,vol=.6,nbuf=null,now=null;
  try{const s=JSON.parse(localStorage.getItem('velvet-music')||'{}');if(s.on===false)on=false;if(typeof s.vol==='number')vol=Math.min(1,Math.max(0,s.vol))}catch{}
  const save=()=>{try{localStorage.setItem('velvet-music',JSON.stringify({on,vol}))}catch{}};
  const mtof=m=>440*Math.pow(2,(m-69)/12);
  const rng=seed=>{let a=seed>>>0;return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}};

  /* ---- instruments ---- */
  function out(){return gain}
  function tone(m,t,d,o){
    const c=audio,osc=c.createOscillator(),g=c.createGain(),f=c.createBiquadFilter(),v=o.v||.1,a=o.a||.008;
    osc.type=o.w||'triangle';osc.frequency.value=mtof(m);if(o.det)osc.detune.value=o.det;
    f.type='lowpass';f.frequency.setValueAtTime(o.cut||3200,t);if(o.cutTo)f.frequency.exponentialRampToValueAtTime(o.cutTo,t+d);
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(v,t+a);g.gain.setTargetAtTime(.0001,t+a+Math.max(.02,d*(o.hold||.55)),Math.max(.03,d*.25));
    osc.connect(f);f.connect(g);g.connect(out());osc.start(t);osc.stop(t+d+.4);
  }
  function noise(t,d,type,fr,v,fto){
    const c=audio;if(!nbuf){nbuf=c.createBuffer(1,c.sampleRate,c.sampleRate);const a=nbuf.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1}
    const s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();s.buffer=nbuf;s.loop=true;
    f.type=type;f.frequency.setValueAtTime(fr,t);if(fto)f.frequency.exponentialRampToValueAtTime(fto,t+d);f.Q.value=type==='bandpass'?1.2:.7;
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(v,t+.006);g.gain.exponentialRampToValueAtTime(.0001,t+d);
    s.connect(f);f.connect(g);g.connect(out());s.start(t,Math.random()*.5);s.stop(t+d+.05);
  }
  function sweep(t,d,f0,f1,v,w){
    const c=audio,o=c.createOscillator(),g=c.createGain();o.type=w||'sine';o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+d);
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(v,t+.006);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g);g.connect(out());o.start(t);o.stop(t+d+.05);
  }
  const D={
    kick:(t,v)=>sweep(t,.2,130,42,v*1.1,'sine'),
    snare:(t,v)=>{noise(t,.16,'bandpass',1900,v*.8);sweep(t,.1,230,150,v*.5,'triangle')},
    hat:(t,v)=>noise(t,.045,'highpass',7500,v*.5),
    ohat:(t,v)=>noise(t,.2,'highpass',6500,v*.45),
    shaker:(t,v)=>noise(t,.07,'highpass',5200,v*.4),
    clap:(t,v)=>{noise(t,.03,'bandpass',1300,v*.7);noise(t+.014,.03,'bandpass',1300,v*.6);noise(t+.03,.14,'bandpass',1200,v*.6)},
    rim:(t,v)=>{sweep(t,.04,900,700,v*.5,'square')},
    tom:(t,v)=>sweep(t,.34,150,78,v*1.05,'sine'),
    tom2:(t,v)=>sweep(t,.3,210,120,v*.95,'sine'),
    taiko:(t,v)=>{sweep(t,.5,105,50,v*1.2,'sine');noise(t,.08,'lowpass',700,v*.5)},
    wood:(t,v)=>sweep(t,.06,1500,900,v*.5,'triangle'),
    ride:(t,v)=>noise(t,.28,'highpass',9000,v*.35)
  };

  /* ---- themes ---- */
  const M=(r,...c)=>({r,c});  /* chord: root offset + intervals */
  const THEMES={
    lobby:{bpm:92,root:60,scale:[0,2,4,7,9],seed:11,v:.9,
      prog:[M(0,0,4,7,12),M(-3,0,3,7,12),M(-7,0,4,7,12),M(-5,0,4,7,11)],
      hat:'....x.......x...',shaker:'..x...x...x...x.',kick:'x.......x.......',
      pad:{p:'x...............',w:'triangle',v:.05,a:.5,d:16,oct:0,cut:1800},
      bass:{p:'x.......x.....x.',w:'sine',v:.16,oct:-24,d:3},
      lead:{p:'x.x.x.x.x.x.x.x.',w:'sine',v:.07,oct:12,d:2.6,src:'chord',cut:3500}},
    dragon:{bpm:76,root:50,scale:[0,3,5,7,10],seed:7,v:1,
      prog:[M(0,0,7,12),M(0,0,7,12),M(-2,0,7,12),M(3,0,7,10)],
      taiko:['x.......x.......','x.......x...x.x.'],tom:'............x...',hat:'....x...x...x...',
      pad:{p:'x...............',w:'sawtooth',v:.028,a:.9,d:16,oct:0,cut:900},
      bass:{p:'x...............',w:'sine',v:.2,oct:-24,d:12},
      lead:{p:['..x...x.x.......','x.....x...x.x...'],w:'triangle',v:.13,oct:12,d:2.4,src:'scale',cut:2600,hold:.3}},
    safari:{bpm:104,root:55,scale:[0,2,4,7,9],seed:23,v:1,
      prog:[M(0,0,4,7),M(-5,0,4,7),M(-3,0,3,7),M(-5,0,4,7)],
      tom:'x..x..x...x..x..',tom2:'..x..x..x..x..x.',shaker:'x.x.x.x.x.x.x.x.',clap:'....x.......x...',
      bass:{p:'x.....x.x.......',w:'sine',v:.2,oct:-24,d:3},
      pad:{p:'x...............',w:'triangle',v:.035,a:.4,d:16,oct:0,cut:1500},
      lead:{p:['x.x.xx..x.x.xx..','x..xx.x.x..xx.x.'],w:'sine',v:.15,oct:12,d:1.2,src:'scale',cut:4200,hold:.25}},
    blackjack:{bpm:104,swing:.67,root:48,scale:[0,2,3,5,7,9,10],seed:31,v:.95,
      prog:[M(2,0,3,7,10),M(7,0,4,7,10),M(0,0,4,7,11),M(9,0,4,7,10)],
      ride:'x..xx..xx..xx..x',hat:'....x.......x...',kick:'x...............',
      bass:{p:'x...x...x...x...',w:'triangle',v:.2,oct:-24,d:3.4,walk:true,cut:900},
      comp:{p:['..x.......x.....','....x.....x.....'],w:'triangle',v:.045,d:2.2,oct:12,cut:2600},
      lead:{p:['x..x..x.....x...','..x...x.x.......','x.....x..x.x....','..x.......x.....'],w:'sine',v:.1,oct:12,d:2,src:'scale',cut:3000}},
    trio:{bpm:68,root:45,scale:[0,2,3,5,7,8,10],seed:41,v:1,
      prog:[M(0,0,3,7,12),M(-4,0,4,7,12),M(3,0,4,7,12),M(-1,0,4,7,10)],
      kick:'x.......',hat:'..............x.',rim:'........x.......',
      pad:{p:'x...............',w:'sawtooth',v:.03,a:.9,d:16,oct:0,cut:700},
      bass:{p:'x...............',w:'sine',v:.2,oct:-24,d:14},
      lead:{p:['x...........x...','......x.........','....x.......x...','..........x.....'],w:'triangle',v:.13,oct:12,d:4.2,src:'scale',cut:2400,hold:.4}},
    chicken:{bpm:126,root:53,scale:[0,2,4,5,7,9,11],seed:53,v:1.3,
      prog:[M(0,0,4,7),M(-5,0,4,7),M(-3,0,3,7),M(-7,0,4,7)],
      kick:'x.......x.......',snare:'....x.......x...',hat:'x.x.x.x.x.x.x.x.',wood:'..x...x...x...xx',
      bass:{p:'x.......x.......',w:'square',v:.1,oct:-24,d:1.4,cut:700},
      comp:{p:'..x...x...x...x.',w:'square',v:.03,d:1.1,oct:0,cut:1800,hold:.3},
      lead:{p:['x.x.x.x.x..x.x..','x..xx.x.x.x...x.'],w:'square',v:.045,oct:12,d:1.1,src:'scale',cut:3600,hold:.3}},
    plinko:{bpm:118,root:52,scale:[0,2,4,7,9],seed:67,v:1.3,
      prog:[M(0,0,4,7),M(-3,0,3,7),M(-7,0,4,7),M(-5,0,4,7)],
      kick:'x...x...x...x...',hat:'..x...x...x...x.',clap:'........x.......',
      bass:{p:'x.x.x.x.x.x.x.x.',w:'square',v:.075,oct:-24,d:1,cut:600,hold:.5},
      pad:{p:'xxxxxxxxxxxxxxxx',w:'square',v:.018,a:.004,d:.9,oct:12,cut:2800,arp:true,hold:.4},
      lead:{p:['x...x.x...x.x...','..x...x.x.......'],w:'square',v:.045,oct:24,d:1.6,src:'scale',cut:5000,hold:.3}},
    crash:{bpm:128,root:47,scale:[0,3,5,7,8,10],seed:79,v:1.5,
      prog:[M(0,0,3,7),M(0,0,3,7),M(-4,0,4,7),M(-2,0,3,7)],
      kick:'x...x...x...x...',hat:'..x...x...x...xx',snare:'............x...',
      bass:{p:'xxxxxxxxxxxxxxxx',w:'sawtooth',v:.07,oct:-24,d:.9,cut:500,cutTo:260,hold:.45},
      pad:{p:'x.x.x.x.x.x.x.x.',w:'sawtooth',v:.016,a:.01,d:1.4,oct:12,cut:1500,arp:true,rise:true},
      lead:{p:['x...x...x..x....','..x...x.x.......'],w:'sawtooth',v:.028,oct:24,d:1.2,src:'scale',cut:3200,hold:.3},
      riser:4},
    roulette:{bpm:112,root:53,scale:[0,2,4,7,9],seed:83,v:.95,
      prog:[M(0,0,4,7,11),M(2,0,3,7,10),M(7,0,4,7,10),M(0,0,4,7,11)],
      rim:'x..x..x...x..x..',shaker:'x.x.x.x.x.x.x.x.',kick:'x.....x...x.....',
      bass:{p:'x..x..x...x..x..',w:'sine',v:.2,oct:-24,d:2.4},
      comp:{p:['..x.......x.....','.....x.......x..'],w:'triangle',v:.04,d:2.4,oct:12,cut:2400},
      lead:{p:['x...x...x.x.....','..x...x.....x...'],w:'sine',v:.11,oct:12,d:3.5,src:'chord',cut:4800,bell:true,hold:.3}},
    dragontiger:{bpm:92,root:46,scale:[0,2,3,5,7,8,11],seed:97,v:1,
      prog:[M(0,0,3,7),M(-2,0,4,7),M(-4,0,4,7),M(-5,0,4,7)],
      taiko:['x.......x.x.....','x...x...x.x.x...'],tom:'..x...x...x...x.',tom2:'.......x.......x',hat:'x.x.x.x.x.x.x.x.',snare:'............x...',
      pad:{p:'x...............',w:'sawtooth',v:.04,a:.35,d:15,oct:-12,cut:850,cutTo:500},
      bass:{p:'x.x.x.x.x.x.x.x.',w:'sawtooth',v:.07,oct:-24,d:1.6,cut:420},
      lead:{p:['x.....x.x.......','x.x.....x...x...'],w:'sawtooth',v:.04,oct:0,d:3,src:'scale',cut:1500,hold:.5}},
    updown:{bpm:112,root:55,scale:[0,3,5,6,7,10],seed:101,v:1.2,
      prog:[M(0,0,3,7,10),M(0,0,3,7,10),M(5,0,4,7,10),M(0,0,3,7,10)],
      kick:'x.....x.x.......',snare:'....x.......x...',hat:'x.xxx.xxx.xxx.xx',clap:'....x.......x...',
      bass:{p:['x..x..x...x.x...','x..x.xx...x.x..x'],w:'square',v:.1,oct:-24,d:1.1,cut:620,hold:.4},
      comp:{p:['..x...x...x...x.','x...x...x..x....'],w:'sawtooth',v:.026,d:1,oct:0,cut:2400,hold:.3},
      lead:{p:['x.x.x...x..x....','..x...xx..x.x...'],w:'triangle',v:.1,oct:12,d:1.6,src:'scale',cut:3400,hold:.3}}
  };
  /* themes for the ten newer games: each reuses a base groove with its own key, tempo and mode */
  [['mines','plinko',48,[0,3,5,7,10],98,101],['tower','dragon',55,[0,2,4,7,9],104,103],['hilo','trio',50,[0,2,3,5,7,8,10],76,107],['dice','chicken',57,[0,2,4,5,7,9,11],122,109],['limbo','crash',52,[0,2,4,7,9],132,113],['coin','lobby',53,[0,2,4,7,9],100,127],['wheel','roulette',58,[0,2,4,5,7,9,11],118,131],['keno','updown',51,[0,2,4,7,9],108,137],['scratch','lobby',62,[0,4,7,9],112,139],['fruit','safari',60,[0,2,4,7,9],124,149]]
    .forEach(([id,base,root,scale,bpm,seed])=>{THEMES[id]=Object.assign({},THEMES[base],{root,bpm,seed})});
  /* v13 casino games */
  [['andar','trio',50,[0,2,3,5,7,8,10],84,131],['baccarat','blackjack',48,[0,2,4,5,7,9,11],80,137],['sicbo','dragon',52,[0,2,4,7,9],96,139],['poker','trio',55,[0,2,4,5,7,9,11],92,149]]
    .forEach(([id,base,root,scale,bpm,seed])=>{THEMES[id]=Object.assign({},THEMES[base],{root,bpm,seed})});
  [['patti','trio',50,[0,2,3,5,7,8,10],88,151],['muflis','blackjack',46,[0,2,3,5,7,9,10],82,157],['jokerpatti','dragon',53,[0,2,4,7,9],100,163],['redblack','dragontiger',49,[0,2,4,5,7,9,11],104,167],['war','blackjack',52,[0,2,4,7,9],92,173],['jhandi','dice',54,[0,2,4,5,7,9,11],118,179],['horse','chicken',51,[0,2,4,7,9],126,181],['rally','crash',50,[0,2,4,7,9],110,191]]
    .forEach(([id,base,root,scale,bpm,seed])=>{THEMES[id]=Object.assign({},THEMES[base]||THEMES.lobby,{root,bpm,seed})});
  THEMES.tiger={bpm:88,root:52,scale:[0,2,3,7,8],seed:201,v:1,
      prog:[M(0,0,3,7,12),M(-2,0,3,7,12),M(-4,0,4,7,12),M(-7,0,3,7,12)],
      taiko:['x...x...x...x...','x.x.x...x..xx...'],wood:'..x...x...x...x.',hat:'x.x.x.x.x.x.x.x.',
      pad:{p:'x...............',w:'sawtooth',v:.03,a:.7,d:16,oct:0,cut:1100},
      bass:{p:'x...x...x...x...',w:'sine',v:.2,oct:-24,d:3},
      lead:{p:['x.x..x..x.x..x..','..x.x...x..x.x..'],w:'triangle',v:.12,oct:12,d:1.4,src:'scale',cut:3000,hold:.25}};
  THEMES.buffalo={bpm:92,root:45,scale:[0,3,5,7,10],seed:203,v:1,
      prog:[M(0,0,3,7),M(-2,0,4,7),M(3,0,4,7),M(-4,0,3,7)],
      tom:'x.xx.xx.x.xx.xx.',tom2:'..x...x...x...x.',clap:'....x.......x...',shaker:'x.x.x.x.x.x.x.x.',
      bass:{p:'x..x..x.x..x..x.',w:'triangle',v:.2,oct:-24,d:2.2,cut:700},
      pad:{p:'x...............',w:'sawtooth',v:.026,a:.5,d:16,oct:0,cut:800},
      lead:{p:['x...x.x.x...x...','..x.x...x.x...x.'],w:'sawtooth',v:.075,oct:12,d:.9,src:'scale',cut:1900,hold:.2}};
  THEMES.egypt={bpm:84,root:50,scale:[0,1,4,5,7,8,10],seed:211,v:1,
      prog:[M(0,0,4,7),M(1,0,4,7),M(0,0,4,7),M(-2,0,3,7)],
      tom:'x..x..x...x.x...',tom2:'..x...x...x...x.',clap:'....x.......x...',shaker:'x.xxx.xxx.xxx.xx',
      bass:{p:'x..x....x..x..x.',w:'triangle',v:.2,oct:-24,d:2,cut:650},
      pad:{p:'x...............',w:'sawtooth',v:.024,a:.6,d:16,oct:0,cut:900},
      lead:{p:['x.x..x.x....x...','..x.x...x.x.x...'],w:'triangle',v:.1,oct:12,d:1,src:'scale',cut:2400,hold:.2}};
  THEMES.forest={bpm:66,root:57,scale:[0,2,4,6,7,9,11],seed:207,v:.95,
      prog:[M(0,0,4,7,11),M(-3,0,4,7,11),M(-5,0,4,7,12),M(2,0,4,7,9)],
      hat:'........x.......',shaker:'..x...x...x...x.',wood:'x.......x.......',
      pad:{p:'x...............',w:'triangle',v:.05,a:1,d:16,oct:0,cut:2200},
      bass:{p:'x...............',w:'sine',v:.16,oct:-24,d:12},
      lead:{p:['x.x.x.x.x.x.x.x.','x.x.x.xxx.x.x.x.'],w:'sine',v:.1,oct:12,d:3,src:'chord',cut:5000}};
  THEMES.kemet=Object.assign({},THEMES.egypt,{root:53,bpm:80,seed:221});THEMES.climber=Object.assign({},THEMES.buffalo,{root:50,scale:[0,2,4,7,9],bpm:100,seed:223});
  const pick=(p,bar)=>Array.isArray(p)?p[bar%p.length]:p;

  function bar(T,b){/* cached 8-bar melody for the theme */
    T._mel=T._mel||{};const k=b%8;if(T._mel[k])return T._mel[k];
    const r=rng(T.seed*131+k*17),pat=pick(T.lead.p,k),ch=T.prog[b%T.prog.length],sc=T.scale,out=Array(16).fill(null);
    let idx=Math.floor(r()*sc.length);
    for(let s=0;s<16;s++){const ch2=pat[s%pat.length];if(ch2!=='x')continue;
      if(T.lead.src==='chord'){out[s]=T.root+T.lead.oct+ch.r+ch.c[Math.floor(r()*ch.c.length)]}
      else{const mv=r();idx=Math.max(0,Math.min(sc.length-1,idx+(mv<.35?-1:mv<.7?1:mv<.85?2:-2)));out[s]=T.root+T.lead.oct+sc[idx]}}
    return T._mel[k]=out;
  }

  function play(T,b,s,t){
    const ch=T.prog[b%T.prog.length],has=(p)=>{const x=pick(p,b);return x&&x[s%x.length]==='x'},v=T.v;
    for(const k of ['kick','snare','hat','ohat','shaker','clap','rim','tom','tom2','taiko','wood','ride'])if(T[k]&&has(T[k]))D[k](t,.16*v*(k==='hat'||k==='shaker'||k==='ride'?.9:1));
    const bs=T.bass;if(bs&&has(bs.p)){
      const sd=60/T.bpm/4;let m=T.root+ch.r+bs.oct;if(bs.walk)m=T.root+ch.r+bs.oct+[0,ch.c[2]||7,ch.c[1]||4,ch.c[2]||7][(s>>2)%4]+(s>=12?-2:0);
      tone(m+12,t,bs.d*sd,{w:bs.w,v:bs.v*v,cut:bs.cut||900,cutTo:bs.cutTo,hold:bs.hold||.6,a:.01})}
    const pd=T.pad;if(pd&&has(pd.p)){const sd=60/T.bpm/4;
      if(pd.arp){const n=ch.c[(s>>(pd.rise?0:1))%ch.c.length]+(pd.rise?12*((b%4)>>1):0);tone(T.root+ch.r+pd.oct+n,t,pd.d*sd,{w:pd.w,v:pd.v*v,a:pd.a,cut:pd.cut,hold:pd.hold||.5})}
      else ch.c.forEach((n,i)=>tone(T.root+ch.r+pd.oct+n,t,pd.d*sd,{w:pd.w,v:pd.v*v,a:pd.a,cut:pd.cut,cutTo:pd.cutTo,det:i*5-6,hold:.9}))}
    const cp=T.comp;if(cp&&has(cp.p)){const sd=60/T.bpm/4;ch.c.forEach(n=>tone(T.root+ch.r+cp.oct+n,t,cp.d*sd,{w:cp.w,v:cp.v*v,cut:cp.cut,hold:cp.hold||.4}))}
    const ld=T.lead,mel=ld?bar(T,b)[s]:null;if(mel!=null){const sd=60/T.bpm/4;
      tone(mel,t,ld.d*sd,{w:ld.w,v:ld.v*v,cut:ld.cut,hold:ld.hold||.5,a:.006});
      if(ld.bell)tone(mel+19,t,ld.d*sd*.6,{w:'sine',v:ld.v*v*.25,hold:.2})}
    if(T.riser&&s===0&&b%T.riser===T.riser-1){const sd=60/T.bpm/4;noise(t,sd*16,'bandpass',500,.05*v,5000)}
  }

  function tick(){
    if(!cur||!audio||audio.state!=='running')return;
    const T=cur.T,sd=60/T.bpm/4,ct=audio.currentTime;if(next<ct-.5)next=ct+.05;
    while(next<ct+.35){const b=Math.floor(step/16),s=step%16;try{play(T,b,s,next+((s%4===2)?(T.swing||0)*sd:0))}catch{}step++;next+=sd}
  }
  function stopCur(fade){
    if(!cur)return;const c=cur;cur=null;
    try{c.g.gain.cancelScheduledValues(audio.currentTime);c.g.gain.setTargetAtTime(0,audio.currentTime,fade||.25);setTimeout(()=>{try{c.g.disconnect()}catch{}},(fade||.25)*1000*6)}catch{}
  }
  function start(id){
    const T=THEMES[id]||THEMES.lobby;if(!audio||audio.state==='closed')return;
    if(cur&&cur.id===id)return;
    stopCur(.35);
    if(!bus){bus=audio.createGain();const comp=audio.createDynamicsCompressor();comp.threshold.value=-18;comp.ratio.value=4;bus.connect(comp);comp.connect(audio.destination)}
    bus.gain.value=vol*.8;
    const g=audio.createGain();g.gain.setValueAtTime(.0001,audio.currentTime);g.gain.linearRampToValueAtTime(1,audio.currentTime+1.2);g.connect(bus);
    gain=g;cur={id,T,g};step=0;next=audio.currentTime+.12;
    if(!timer)timer=setInterval(tick,60);tick();
  }
  function sync(){
    if(!on){if(cur)stopCur(.2);return}
    if(!audio||typeof me==='undefined'||!me||me.role!=='player')return;
    if(audio.state==='suspended'&&!document.hidden){try{audio.resume().then(()=>{if(audio.state==='running')sync()}).catch(()=>{})}catch{}}
    if(audio.state==='running'&&want&&(!cur||cur.id!==want))start(want);
  }
  return {
    get on(){return on},get vol(){return vol},
    play(id){want=id;sync()},get want(){return want},
    kick(){if(on&&want){try{sfx.unlock()}catch{}sync()}},
    setOn(v){on=!!v;save();if(on){try{sfx.unlock()}catch{}sync()}else stopCur(.2)},
    setVol(v){vol=Math.min(1,Math.max(0,v));save();if(bus)bus.gain.setTargetAtTime(vol*.8,audio.currentTime,.05)},
    themes:Object.keys(THEMES),
    async _render(id,sec){/* offline render for self-tests */
      const real=audio,sg=gain,sn=nbuf;const off=new OfflineAudioContext(2,44100*sec,44100);audio=off;nbuf=null;
      const T=THEMES[id],b0=off.createGain();b0.gain.value=vol*.8;const comp=off.createDynamicsCompressor();comp.threshold.value=-18;comp.ratio.value=4;b0.connect(comp);comp.connect(off.destination);gain=b0;
      const sd=60/T.bpm/4;let st=0;try{for(let t=.05;t<sec;t+=sd,st++){const s=st%16;play(T,Math.floor(st/16),s,t+((s%4===2)?(T.swing||0)*sd:0))}return await off.startRendering()}finally{audio=real;gain=sg;nbuf=sn}},
    get current(){return cur&&cur.id}
  };
})();

/* ---- Settings dialog: music, sound effects, music volume ---- */
function openSettings(){
  const pct=Math.round(Music.vol*100);
  modal('Settings',`<div class="set-list">
    <div class="set-row col"><div><b>🌐 Language · زبان</b><small>Choose the language of the whole game</small></div><div class="lang-pick"><button type="button" data-lang="en" class="${window.LANG&&LANG.ur?'':'on'}">English</button><button type="button" data-lang="ur" class="${window.LANG&&LANG.ur?'on':''}">اردو</button></div></div>
    <div class="set-row"><div><b>🎵 Music</b><small>Background music that changes with each game</small></div><button class="tgl ${Music.on?'on':''}" id="set-music" role="switch" aria-checked="${Music.on}" aria-label="Music"><i></i></button></div>
    <div class="set-row"><div><b>🔊 Sound effects</b><small>Spins, chips, wins and button clicks</small></div><button class="tgl ${sound?'on':''}" id="set-sfx" role="switch" aria-checked="${!!sound}" aria-label="Sound effects"><i></i></button></div>
    <div class="set-row col"><div><b>Sound effects volume</b><small id="set-spct">${Math.round(sfx.vol*100)}%</small></div><input type="range" id="set-svol" min="0" max="100" value="${Math.round(sfx.vol*100)}" aria-label="Sound effects volume"></div>
    <div class="set-row col"><div><b>Music volume</b><small id="set-pct">${pct}%</small></div><input type="range" id="set-vol" min="0" max="100" value="${pct}" aria-label="Music volume"></div>
    <p class="muted small">Your choices are saved on this device.</p></div>`);
  const tg=(el,on)=>{el.classList.toggle('on',on);el.setAttribute('aria-checked',on)};
  $$('.lang-pick button').forEach(b=>b.onclick=()=>{if(window.LANG&&(b.dataset.lang==='ur')!==LANG.ur)LANG.set(b.dataset.lang)});
  $('#set-music').onclick=e=>{Music.setOn(!Music.on);tg(e.currentTarget,Music.on)};
  $('#set-sfx').onclick=e=>{sound=!sound;try{localStorage.setItem('velvet-sound',sound?'1':'0')}catch{}tg(e.currentTarget,sound);if(sound){sfx.unlock();sfx.click()}else sfx.stopAll?.();paintSound()};
  $('#set-svol').oninput=e=>{sfx.setVol(e.target.value/100);$('#set-spct').textContent=e.target.value+'%'};$('#set-svol').onchange=()=>{sfx.unlock();sfx.chip()};
  $('#set-vol').oninput=e=>{Music.setVol(e.target.value/100);$('#set-pct').textContent=e.target.value+'%';if(!Music.on&&Number(e.target.value)>0){Music.setOn(true);tg($('#set-music'),true)}};
}
window.openSettings=openSettings;
function paintSound(){const quiet=!sound&&!Music.on;$$('.sound-btn').forEach(b=>{b.textContent='⚙️';b.classList.toggle('off',quiet);b.setAttribute('aria-label','Settings: music and sound')});const t=document.querySelector('#t-snd');if(t){t.textContent='⚙️';t.setAttribute('aria-label','Settings: music and sound')}}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('.sound-btn,#t-snd');if(b){e.preventDefault();e.stopPropagation();openSettings()}},true);
document.addEventListener('pointerdown',()=>Music.kick(),{passive:true});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)setTimeout(()=>Music.kick(),150)});
setInterval(()=>{if(!document.hidden&&Music.on)Music.play(Music.want)},2000);
paintSound();
