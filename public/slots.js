'use strict';
/* Dragon’s Vault, Savannah Gold, Tiger’s Fortune, Thunder Buffalo, Enchanted Forest, Pharaoh’s Treasure: animated 5×3 / 9-line video slots. Outcomes come from the server; this file only presents them. */
(function(){
const LINES=[[1,1,1,1,1],[0,0,0,0,0],[2,2,2,2,2],[0,1,2,1,0],[2,1,0,1,2],[0,0,1,2,2],[2,2,1,0,0],[1,0,1,2,1],[1,2,1,0,1]];
/* Prize tables (multiples of the line stake for 3 / 4 / 5 symbols), the same as the server: BULL style (top prize 300-400) and CAT style (top prize 650-1,250) */
const ORDER=[0,1,8,9,2,3,4,5];
const TABLES={bull:{0:[3,10,75],1:[3,10,90],8:[15,40,150],9:[25,50,200],2:[30,70,250],3:[35,80,300],4:[45,100,350],5:[70,170,400]},cat:{0:[3,10,75],1:[3,10,85],8:[15,40,250],9:[25,50,400],2:[30,70,550],3:[35,80,650],4:[45,100,800],5:[75,175,1250]}};
const STYLE={dragon:'bull',safari:'bull',tiger:'bull',buffalo:'cat',egypt:'cat',forest:'cat',kemet:'cat',climber:'bull'};
const PAYS={};for(const g in STYLE){PAYS[g]=[];for(const k of ORDER)PAYS[g][k]=TABLES[STYLE[g]][k]}
const BASE={dragon:'dragon',safari:'safari',tiger:'dragon',buffalo:'safari',forest:'dragon',egypt:'safari',kemet:'dragon',climber:'dragon'};
const PAY=new Proxy([],{get:(_,k)=>(PAYS[typeof current==='string'&&PAYS[current]?current:'dragon'])[k]});
const COLORS=['#ffd24a','#ff6b9d','#6be3ff','#8aff7a','#ff9a3d','#b58cff','#ffffff','#ff5959','#5affd0'];
const THEMES={
  dragon:{title:'DRAGON’S VAULT',fs:'DRAGON FIRE SPINS',cheer:'FORTUNE!',bg:'dragon',names:['10','J','Golden koi','Phoenix','Treasure chest','Red dragon','Wild','Free','Q','K'],low:['10','J','Q','K'],img:{10:'sym-jackpot',2:'sym-dragon-2',3:'sym-dragon-3',4:'sym-dragon-4',5:'sym-dragon-5',6:'sym-dragon-6',7:'sym-dragon-7'}},
  safari:{title:'SAVANNAH GOLD',fs:'SAFARI SPINS',cheer:'ROAAAR!',bg:'safari',names:['J','Q','Giraffe','Zebra','Elephant','Lion','Wild','Free','K','A'],low:['J','Q','K','A'],img:{10:'sym-jackpot',2:'sym-safari-2',3:'sym-safari-3',4:'sym-safari-4',5:'sym-safari-5',6:'sym-safari-6',7:'sym-safari-7'}},
  tiger:{title:'TIGER’S FORTUNE',fs:'TIGER SPINS',cheer:'GRRR!',bg:'tiger',names:['10','J','Peacock','Elephant','White tiger','Golden tiger','Wild','Free','Q','A'],low:['10','J','Q','A'],img:{10:'sym-jackpot',2:'sym-tiger-2',3:'sym-tiger-3',4:'sym-tiger-4',5:'sym-tiger-5',6:'sym-tiger-6',7:'sym-tiger-7'}},
  buffalo:{title:'THUNDER BUFFALO',fs:'THUNDER SPINS',cheer:'YEEHAW!',bg:'buffalo',names:['10','J','Stag','Wolf','Eagle','Buffalo','Wild','Free','K','A'],low:['10','J','K','A'],img:{10:'sym-jackpot',2:'sym-buffalo-2',3:'sym-buffalo-3',4:'sym-buffalo-4',5:'sym-buffalo-5',6:'sym-buffalo-wild2',7:'sym-buffalo-free2',g:'sym-buffalo-gold'}},
  egypt:{title:'PHARAOH’S TREASURE',fs:'PHARAOH SPINS',cheer:'BLESSED!',bg:'egypt',names:['10','J','Scarab','Eye of Horus','Sphinx','Queen of the Nile','Wild','Free','K','A'],low:['10','J','K','A'],img:{10:'sym-jackpot',2:'sym-egypt-2',3:'sym-egypt-3',4:'sym-egypt-4',5:'sym-egypt-5',6:'sym-egypt-6',7:'sym-egypt-7'}},
  kemet:{title:'CROWNS OF KEMET',fs:'KEMET SPINS',cheer:'BLESSED!',bg:'kemet',names:['10','J','Scarab','Royal collar','Ankh','Eye of Horus','Wild','Free','K','A'],low:['10','J','K','A'],img:{10:'sym-jackpot',2:'sym-kemet-2',3:'sym-kemet-3',4:'sym-kemet-4',5:'sym-kemet-5',6:'sym-kemet-6',7:'sym-kemet-7'}},
  climber:{title:'ROCK CLIMBER',fs:'SUMMIT SPINS',cheer:'EXCELSIOR!',bg:'climber',names:['Boots','Rope hook','Tent','Crystal','Old climber','Yeti','Wild','Free','Pickaxe','Helmet'],img:{10:'sym-jackpot',0:'sym-climber-low0',1:'sym-climber-low1',8:'sym-climber-low8',9:'sym-climber-low9',2:'sym-climber-2',3:'sym-climber-3',4:'sym-climber-4',5:'sym-climber-5',6:'sym-climber-6',7:'sym-climber-7'}},
  forest:{title:'ENCHANTED FOREST',fs:'MAGIC SPINS',cheer:'MAGIC!',bg:'forest',names:['10','Q','Fox','Owl','Stag','Forest queen','Wild','Free','K','A'],low:['10','Q','K','A'],img:{10:'sym-jackpot',2:'sym-forest-2',3:'sym-forest-3',4:'sym-forest-4',5:'sym-forest-5',6:'sym-forest-6',7:'sym-forest-7'}}
};
window.slotArt=id=>{const T=THEMES[id];return T?['/art/'+T.bg+'.jpg',...Object.values(T.img||{}).map(n=>'/art/'+n+'.jpg')]:[]};
let theme=THEMES.dragon,cell=80,cw=80,reels=[],lastGrid=null,winTimer=0,auto=false,autoLeft=0,turbo=false,spinning=false,driving=false,quick=false,alive=false,fsTotal=0,inFree=false,ro=null,wrap=null;

const svgWrap=inner=>`<svg viewBox="0 0 100 100" aria-hidden="true">${inner}</svg>`;
const SVG={
  gem:g=>svgWrap(`<path d="M30 16h40l22 24-42 48L8 40z" fill="url(#${g})" stroke="#fff" stroke-opacity=".75" stroke-width="2.5" stroke-linejoin="round"/><path d="M8 40h84M30 16l20 72M70 16 50 88M36 40l14-24 14 24" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="1.6"/><path d="M24 30l10-9" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".9"/>`),
  lantern:()=>svgWrap(`<rect x="36" y="6" width="28" height="9" rx="3" fill="url(#gGold)"/><path d="M50 15C22 15 14 34 14 48s8 32 36 32 36-18 36-32S78 15 50 15z" fill="url(#gRed)" stroke="url(#gGold)" stroke-width="3.5"/><path d="M50 15C37 24 32 36 32 48s5 24 18 32M50 15c13 9 18 21 18 33s-5 24-18 32" fill="none" stroke="#ffc6b0" stroke-opacity=".65" stroke-width="2"/><rect x="36" y="78" width="28" height="8" rx="3" fill="url(#gGold)"/><path d="M50 86v11M43 86l-4 10M57 86l4 10" stroke="#ffd36b" stroke-width="3.5" stroke-linecap="round"/><path d="M30 34q4-8 12-11" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none" opacity=".7"/>`),
  coin:()=>svgWrap(`<circle cx="50" cy="50" r="40" fill="url(#gGold)" stroke="#fff4b8" stroke-width="3"/><circle cx="50" cy="50" r="32" fill="none" stroke="#a8650d" stroke-width="2.5" stroke-opacity=".7"/><rect x="38" y="38" width="24" height="24" rx="2" fill="#7a3d0c" stroke="#fff4b8" stroke-width="2.5"/><path d="M26 26l10 6" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".8"/>`),
  ingot:()=>svgWrap(`<path d="M6 46h88l-15 34H21z" fill="url(#gGold)" stroke="#fff4b8" stroke-width="3" stroke-linejoin="round"/><path d="M18 46c6-18 20-26 32-26s26 8 32 26z" fill="url(#gGold)" stroke="#fff4b8" stroke-width="3" stroke-linejoin="round"/><path d="M28 60h44" stroke="#9a5a0a" stroke-width="3.5" stroke-linecap="round"/><path d="M34 34q6-8 16-9" stroke="#fff" stroke-width="3.5" stroke-linecap="round" fill="none" opacity=".85"/>`),
  drum:()=>svgWrap(`<path d="M18 34c0 20 4 40 6 46 6 8 46 8 52 0 2-6 6-26 6-46z" fill="url(#gWood)" stroke="#ffd98a" stroke-width="3"/><ellipse cx="50" cy="34" rx="32" ry="12" fill="#f3d9a4" stroke="#ffd98a" stroke-width="3"/><path d="M22 46l10 18 10-18 10 18 10-18 10 18 6-12" fill="none" stroke="#ffe07a" stroke-width="3.5" stroke-linejoin="round"/><path d="M30 22l-8-12M70 22l8-12" stroke="#c07a35" stroke-width="5" stroke-linecap="round"/>`),
  sun:()=>svgWrap(`<g stroke="#ffe08a" stroke-width="4" stroke-linecap="round">${Array.from({length:12},(_,i)=>`<path d="M50 6v12" transform="rotate(${i*30} 50 50)"/>`).join('')}</g><circle cx="50" cy="50" r="28" fill="url(#gSun)" stroke="#fff3b0" stroke-width="3"/><circle cx="50" cy="50" r="17" fill="none" stroke="#c0541a" stroke-width="3" stroke-opacity=".6"/><path d="M40 44h5M56 44h5M42 58q8 7 16 0" stroke="#7a2d0c" stroke-width="3.5" stroke-linecap="round" fill="none"/>`),
  acacia:()=>svgWrap(`<circle cx="50" cy="52" r="40" fill="url(#gSun)" stroke="#fff3b0" stroke-width="3"/><path d="M12 62h76" stroke="#5a2a0c" stroke-width="3"/><path d="M48 62c0-10 1-16 5-24M52 46c-12-1-26-8-30-12 14-8 30-8 40-2 8-4 18-2 24 4-8 8-20 12-34 10z" fill="#5a2a0c" stroke="#3a1805" stroke-width="2" stroke-linejoin="round"/>`),
  wild:()=>svgWrap(`<path d="M50 4l10 22 24-6-8 24 22 12-24 10 6 24-24-8-6 24-10-22-24 6 8-24L4 52l24-10-6-24 24 8z" transform="translate(0 -2) scale(.97)" fill="url(#gGold)" stroke="#fff4b8" stroke-width="2.5" stroke-linejoin="round"/><circle cx="50" cy="50" r="27" fill="#4a1d6b" stroke="url(#gGold)" stroke-width="3"/><text x="50" y="57" text-anchor="middle" font-family="Georgia,serif" font-weight="900" font-size="21" fill="url(#gGold)" stroke="#3b1500" stroke-width=".8">WILD</text>`),
  scatter:()=>svgWrap(`<circle cx="50" cy="50" r="42" fill="url(#gOrb)" stroke="#f1d4ff" stroke-width="3"/><path d="M50 14l9 24 26 2-20 17 7 25-22-14-22 14 7-25L15 40l26-2z" fill="url(#gGold)" stroke="#fff4b8" stroke-width="2" stroke-linejoin="round"/><text x="50" y="92" text-anchor="middle" font-family="Georgia,serif" font-weight="900" font-size="15" fill="#fff" stroke="#3a0c78" stroke-width="3" paint-order="stroke">FREE</text>`)
};
function symbolHTML(t,n){
  const T=THEMES[t];
  if(T.img[n])return `<img src="/art/${T.img[n]}.jpg" alt="" draggable="false">${n===10?'<b class="jt-lbl">JACKPOT</b>':''}`;
  const li=[0,1,8,9].indexOf(n);if(T.low&&li>=0)return `<b class="ltr">${T.low[li]}</b>`;
  if(n===6)return SVG.wild();if(n===7)return SVG.scatter();
  if(t==='dragon')return [SVG.gem('gJade'),SVG.lantern(),SVG.coin(),SVG.ingot()][n];
  return [SVG.gem('gRuby'),SVG.drum(),SVG.sun(),SVG.acacia()][n];
}
const WILD_ROUNDS=5,isPaid=b=>!!b&&b.game==='buffalo'&&(b.mode==='w1'||b.mode==='w2');
const faceCls=(t,n)=>'face s'+n+(THEMES[t].img[n]?' pic':'');
const sym=n=>`<div class="sym"><div class="face s${n}">${symbolHTML(theme.id,n)}</div></div>`;
const randSym=()=>{const x=Math.random();if(x<.04)return 7;if(x<.09)return 6;if(x>.985&&curBet()>=JP_MIN)return 10;return ORDER[Math.floor(Math.random()*8)]};
const randGrid=()=>Array.from({length:5},()=>Array.from({length:3},randSym));

/* ---------- bet-based jackpots (shared by every slot, decided by the server) ---------- */
const JPH=30,JPT=[['minor','MINOR',50],['grand','GRAND',200],['major','MAJOR',100]],JP_MIN=50;
const fm2=n=>Number(n).toLocaleString('en-US',{maximumFractionDigits:2});
let jpTimer=0,jpBet=-1;
const curBet=()=>{try{return typeof bet==='number'?bet:1}catch{return 1}};
function paintJP(force){
  const h=$('#jp-hud');if(!h)return;const b=curBet(),locked=b<JP_MIN;
  if(!force&&b===jpBet&&h.firstChild)return;jpBet=b;
  if(!h.firstChild||h.dataset.locked!==String(locked)){h.dataset.locked=locked;h.innerHTML=JPT.map(([k,n])=>`<div class="jp ${k}${locked?' locked':''}"><small>${n}</small><b data-k="${k}"></b>${locked?'<i class="jp-chain"></i><i class="jp-lock"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10V7a5 5 0 0 1 10 0v3" fill="none" stroke="#e9eaf2" stroke-width="2.4" stroke-linecap="round"/><rect x="4.5" y="10" width="15" height="11" rx="2.5" fill="url(#vaGold)" stroke="#6a3d00" stroke-width="1.2"/><circle cx="12" cy="15.2" r="1.7" fill="#5a2a00"/></svg></i>':''}</div>`).join('');
    h.onclick=()=>{if(curBet()<JP_MIN)toast('Jackpots unlock at a bet of '+JP_MIN+' or more.')}}
  JPT.forEach(([k,n,m])=>{const e=h.querySelector(`[data-k="${k}"]`);if(e)e.textContent=fm2(b*m)});
  h.title=locked?'Bet '+JP_MIN+' or more to unlock the jackpots':'JACKPOT tiles in a row from the left: 3 = MINOR, 4 = MAJOR, 5 = GRAND';
}
async function fetchJP(){paintJP()}
function jackpotWin(j){
  const ov=$('#overlay');
  ov.innerHTML=`<div class="jp-win ${j.tier}"><div class="jp-rays"></div><div class="jp-card"><small>${j.mult?j.mult+'× YOUR BET':'JACKPOT'}</small><h2>${j.name} JACKPOT</h2><div class="jp-amt"><span class="coin">V</span><b id="jp-amt">0</b></div><p>You won the ${j.name.toLowerCase()} jackpot!</p><button class="btn-gold wide" id="pop-ok">COLLECT</button></div></div>`;
  ov.classList.remove('hidden');sfx.big();
  return new Promise(res=>{
    const e=$('#jp-amt'),t0=performance.now(),dur=reduceMotion?10:2600;
    const st=now=>{const f=Math.min(1,(now-t0)/dur);e.textContent=fmt(Math.round(j.amount*f*f));if(f<1&&e.isConnected)requestAnimationFrame(st)};requestAnimationFrame(st);
    let n=0;const iv=setInterval(()=>{sfx.coins(6);Fx.confetti(innerWidth*(.2+Math.random()*.6),innerHeight*.35,40);if(++n>5)clearInterval(iv)},450);
    try{Fx.rain(90,3200)}catch{}
    const done=()=>{clearInterval(iv);ov.classList.add('hidden');ov.innerHTML='';res()};$('#pop-ok').onclick=done;if(auto)setTimeout(done,4200);
  });
}
/* ---------- Thunder Buffalo: golden buffalo tiles and the Lucky Spin wheel ---------- */
const LUCKY_SEGS=[['free',15],['jp',2],['wild1',5],['free',5],['jp',3],['free',10],['wild2',5],['jp',1]];
const LUCKY_COL=['#ff2d6f','#ffb300','#00b8ff','#8b2dff','#00d46a','#ff6a00','#e61fd0','#2f6bff'];
const LUCKY_TXT=[['15 FREE','SPINS'],['MAJOR'],['EXPANDING','WILD'],['5 FREE','SPINS'],['GRAND'],['10 FREE','SPINS'],['DOUBLE','EXPANDING','WILD'],['MINOR']];
const JP_OF=['','minor','major','grand'],JP_N={minor:'MINOR',major:'MAJOR',grand:'GRAND'},JP_X={minor:50,major:100,grand:200};
function showBulls(r){
  $$('.bull-tile').forEach(x=>x.remove());
  (r.bulls||[]).forEach(([c,row],n)=>{const f=faceAt(c,row);if(f){const i=document.createElement('i');i.className='bull-tile'+(r.lucky?' hot':'');i.style.animationDelay=(n*90)+'ms';i.innerHTML='<img src="/art/sym-buffalo-gold.jpg" alt="" draggable="false"><b>BONUS</b>';f.appendChild(i)}});
}
function luckyWheel(r){
  const k=r.lucky.seg,N=LUCKY_SEGS.length,A=360/N,locked=r.bet<JP_MIN,CX=200,R=176;
  const pt=(deg,rad)=>{const a=(deg-90)*Math.PI/180;return [CX+rad*Math.cos(a),CX+rad*Math.sin(a)]};
  const wedges=LUCKY_SEGS.map((sg,i)=>{
    const a0=i*A,a1=(i+1)*A,[x0,y0]=pt(a0,R),[x1,y1]=pt(a1,R),lk=locked&&sg[0]==='jp',col=lk?'#4a4a5c':LUCKY_COL[i],mid=a0+A/2,lines=LUCKY_TXT[i].concat(lk?['LOCKED']:[]);
    const ml=Math.max(...lines.map(t=>t.length)),fs=Math.round(Math.min(lines.length>=3?24:31,128/(ml*.74))*10)/10,lh=fs*1.1;
    const flip=mid>180,tx=lines.map((t,n)=>{const off=(n-(lines.length-1)/2)*lh;return `<text transform="translate(${flip?-off-fs*.35:off+fs*.35} ${-112}) rotate(${flip?90:-90})" text-anchor="middle" font-size="${fs}">${t}</text>`}).join('');
    return `<path d="M${CX} ${CX}L${x0.toFixed(2)} ${y0.toFixed(2)}A${R} ${R} 0 0 1 ${x1.toFixed(2)} ${y1.toFixed(2)}Z" fill="${col}" stroke="#fff6c8" stroke-width="3"/><path d="M${CX} ${CX}L${x0.toFixed(2)} ${y0.toFixed(2)}A${R} ${R} 0 0 1 ${x1.toFixed(2)} ${y1.toFixed(2)}Z" fill="url(#lwShade)"/><g transform="translate(${CX} ${CX}) rotate(${mid})"><g class="lw-t" font-family="Georgia,'Times New Roman',serif" font-weight="900" fill="#fff" stroke="#2a0a40" stroke-width="5" paint-order="stroke" stroke-linejoin="round">${tx}</g></g>`;
  }).join('');
  const bulbs=Array.from({length:24},(_,i)=>{const [x,y]=pt(i*15,187);return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.2" class="lw-b${i%2}"/>`}).join('');
  const svg=`<svg viewBox="0 0 400 400" aria-hidden="true"><defs><radialGradient id="lwShade" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fff" stop-opacity=".28"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></radialGradient><linearGradient id="lwGold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6b0"/><stop offset=".5" stop-color="#ffc21f"/><stop offset="1" stop-color="#b86a00"/></linearGradient></defs><circle cx="200" cy="200" r="197" fill="url(#lwGold)"/><circle cx="200" cy="200" r="180" fill="#3a0a5c"/>${wedges}<circle cx="200" cy="200" r="${R}" fill="none" stroke="#ffe27a" stroke-width="3"/>${bulbs}</svg>`;
  const sub=r.echo?'BONUS ECHO! The golden buffalo are back!':(r.bulls||[]).length+' GOLDEN BUFFALO!';
  const ov=$('#overlay');
  ov.innerHTML=`<div class="lw"><div class="lw-rays"></div><div class="lw-side lw-l"><h2>LUCKY SPIN</h2><p>${sub}</p></div><div class="lw-stage"><div class="lw-pointer"></div><div class="lw-disc" id="lw-disc">${svg}</div><button class="lw-go" id="lw-go" aria-label="Spin the wheel"><span>SPIN</span></button></div><div class="lw-side lw-r"><div class="lw-res" id="lw-res"></div></div></div>`;
  ov.classList.remove('hidden');
  try{sfx.big()}catch{}
  return new Promise(res=>{
    const w=$('#lw-disc'),go=$('#lw-go');let spun=false;
    const finish=()=>{ov.classList.add('hidden');ov.innerHTML='';res()};
    const run=()=>{
      if(spun)return;spun=true;go.disabled=true;go.classList.add('off');
      void w.offsetWidth;const turn=360*7+(360-(k*A+A/2));
      const dur=reduceMotion?300:5200;w.style.transition=`transform ${dur}ms cubic-bezier(.1,.7,.1,1)`;w.style.transform=`rotate(${turn}deg)`;
      let n=0;const tk=setInterval(()=>sfx.wheel(n++),120);
      setTimeout(()=>{
        clearInterval(tk);sfx.big();Fx.confetti(innerWidth/2,innerHeight/2,70);
        const L=r.lucky;
        const txt=L.type==='jp'?`<b>${L.jackpot.name} JACKPOT</b><span>${fmt(L.jackpot.amount)} VC</span>`:L.type==='free'?`<b>${L.value} FREE SPINS</b><span>free of charge</span>`:L.type==='wild1'?`<b>EXPANDING WILD</b><span>${L.spins} rounds · played with your VC</span>`:`<b>DOUBLE EXPANDING WILD</b><span>${L.spins} rounds · played with your VC</span>`;
        $('#lw-res').innerHTML=txt;$('#lw-res').classList.add('on');go.classList.add('done');
        setTimeout(()=>{if(!alive){res();return}finish()},reduceMotion?600:2600);
      },dur+150);
    };
    go.onclick=()=>{try{sfx.unlock()}catch{}run()};
    if(auto)setTimeout(run,1300);
  });
}

/* ---------- dialogs ---------- */
function popup(html,btn='CONTINUE',autoMs=0){
  const ov=$('#overlay');ov.innerHTML=`<div class="pop">${html}<button class="btn-gold wide" id="pop-ok">${btn}</button></div>`;ov.classList.remove('hidden');
  return new Promise(res=>{const done=()=>{clearTimeout(t);ov.classList.add('hidden');ov.innerHTML='';res()};const t=autoMs?setTimeout(done,autoMs):0;$('#pop-ok').onclick=done;$('#pop-ok').focus?.()});
}
function wheelBonus(r){
  const vals=[2,3,5,10],k=vals.indexOf(r.wheel),cols=['#8a2be2','#e5304f','#ff9a1f','#19b97a'];
  const ov=$('#overlay');
  ov.innerHTML=`<div class="pop wheel-pop"><h3>BONUS WHEEL</h3><div class="wheel-wrap"><div class="wheel-pointer">▼</div><div class="wheel" id="wheel" style="background:conic-gradient(${vals.map((_,i)=>`${cols[i]} ${i*90}deg ${(i+1)*90}deg`).join(',')})">${vals.map((v,i)=>`<span style="transform:rotate(${i*90+45}deg) translateY(-62px)">${v}×</span>`).join('')}<i class="wheel-hub">✦</i></div></div><p id="wheel-text">Spinning…</p><button class="btn-gold wide hidden" id="pop-ok">COLLECT</button></div>`;
  ov.classList.remove('hidden');
  return new Promise(res=>{
    const w=$('#wheel');void w.offsetWidth;const turn=360*5+(360-(k*90+45));
    const dur=reduceMotion?200:3600;w.style.transition=`transform ${dur}ms cubic-bezier(.12,.75,.12,1)`;w.style.transform=`rotate(${turn}deg)`;
    let n=0;const tk=setInterval(()=>sfx.wheel(n++),140);
    setTimeout(()=>{clearInterval(tk);sfx.big();Fx.confetti(innerWidth/2,innerHeight/2,40);$('#wheel-text').innerHTML=`<b>${r.wheel}×</b> your bet — <b>${fmt(r.wheel*r.bet)}</b> VC`;$('#pop-ok').classList.remove('hidden');
      const done=()=>{ov.classList.add('hidden');ov.innerHTML='';res()};$('#pop-ok').onclick=done;if(auto)setTimeout(done,2200)},dur+150);
  });
}

/* ---------- reel animation ---------- */
function layout(){
  const stage=$('#game-stage'),scene=stage.firstElementChild;if(!scene)return;
  const w=stage.clientWidth,h=stage.clientHeight;
  const wide=w>h*1.25;scene.classList.toggle('wide',wide);
  if(wide){
    /* landscape: the reels take the full height of the stage; title and footer are hidden */
    cell=Math.floor(Math.max(44,Math.min(150,(h-26-JPH)/3)));
    cw=Math.floor(Math.max(44,Math.min(cell*1.2,(w-46)/5)));
  }else{
    cell=Math.floor(Math.max(44,Math.min(130,(w-56)/5,(h-92-JPH)/3.1)));cw=cell;
  }
  scene.style.setProperty('--cell',cell+'px');scene.style.setProperty('--cw',cw+'px');T.forEach(paintTape);
}
/* Reels are a JavaScript-driven "tape": a floating scroll position, five pooled cells and translate3d only.
   No CSS animation, blur or filters while spinning, so every reel keeps moving smoothly on low-end phones. */
const T=[];let tapeRaf=0,tapeLast=0;
const mod5=n=>((n%5)+5)%5;
function buildTapes(){
  T.length=0;
  reels.forEach(reel=>{
    const strip=reel.firstElementChild;strip.innerHTML='';
    const els=[];for(let k=0;k<5;k++){const e=document.createElement('div');e.className='sym';e.innerHTML='<div class="face"></div>';e._n=NaN;strip.appendChild(e);els.push(e)}
    T.push({reel,els,syms:{},p:0,v:0,vmax:16,mode:'idle'});
  });
}
function tapeSym(t,n){let v=t.syms[n];if(v===undefined){v=randSym();t.syms[n]=v}return v}
function paintTape(t){
  const f=Math.floor(t.p);
  for(let n=f-3;n<=f+1;n++){
    const e=t.els[mod5(n)],v=tapeSym(t,n);
    if(e._n!==n){e._n=n;if(e._s!==v){e._s=v;const face=e.firstChild;face.className=faceCls(theme.id,v);face.innerHTML=symbolHTML(theme.id,v)}}
    e.style.transform='translate3d(0,'+((t.p-n)*cell).toFixed(1)+'px,0)';
  }
}
function renderGrid(g){
  g.forEach((col,i)=>{const t=T[i];if(!t)return;t.mode='idle';t.v=0;t.p=0;t.syms={0:col[0],'-1':col[1],'-2':col[2]};t.els.forEach(e=>{e._n=NaN});paintTape(t)});
  lastGrid=g;
}
function faceAt(c,row){const t=T[c];return t&&t.els[mod5(Math.round(t.p)-row)].firstChild}
function tapeFrame(now){
  const dt=Math.min(.05,Math.max(0,(now-tapeLast)/1000));tapeLast=now;let live=false;
  for(let i=0;i<T.length;i++){
    const t=T[i];
    if(t.mode==='idle')continue;
    live=true;
    if(t.mode==='wait'){if(now<t.start)continue;t.mode='spin';t.t0=now}
    if(t.mode==='spin'){const r=Math.min(1,(now-t.t0)/260);t.v=t.vmax*r*(2-r);t.p+=t.v*dt}
    else if(t.mode==='stop'){
      const e=(now-t.s0)/1000;
      if(e>=t.T){t.p=t.P;t.mode='idle';t.v=0;paintTape(t);t.done&&t.done();t.done=null;continue}
      t.p=t.p0+t.v0*e-(t.v0/(2*t.T))*e*e;
    }
    paintTape(t);
  }
  tapeRaf=live?requestAnimationFrame(tapeFrame):0;
}
function tapeKick(){if(!tapeRaf){tapeLast=performance.now();tapeRaf=requestAnimationFrame(tapeFrame)}}
function startReels(){
  $$('.bull-chip').forEach(x=>x.remove());
  const now=performance.now();
  T.forEach((t,i)=>{
    const vis=[0,1,2].map(r=>tapeSym(t,Math.round(t.p)-r));
    t.syms={0:vis[0],'-1':vis[1],'-2':vis[2]};t.p=0;t.els.forEach(e=>{e._n=NaN});
    t.reel.classList.remove('expanded','anticipate','landed');t.reel.querySelector('.wcol')?.remove();
    t.vmax=turbo?26:16;t.v=0;t.mode='wait';t.start=now+i*45;paintTape(t);
  });
  tapeKick();
}
function stopReel(i,col,extra){
  const t=T[i];t.reel.classList.remove('anticipate');
  return new Promise(res=>{
    if(!t||t.mode==='idle'){res();return}
    if(t.mode==='wait'){t.mode='spin';t.t0=performance.now();t.v=t.vmax*.5}
    const v0=Math.max(8,t.v||t.vmax),P=Math.ceil(t.p)+extra,D=P-t.p;
    t.syms[P]=col[0];t.syms[P-1]=col[1];t.syms[P-2]=col[2];
    for(let n=P-2;n<=P;n++)t.els[mod5(n)]._n=NaN;
    t.p0=t.p;t.P=P;t.v0=v0;t.T=2*D/v0;t.s0=performance.now();t.mode='stop';
    t.done=()=>{sfx.stop(i);t.reel.classList.add('landed');setTimeout(()=>t.reel.classList.remove('landed'),280);res()};
    tapeKick();
  });
}
async function landReels(r,t0){
  await sleep(Math.max(0,((turbo||quick)?420:900)-(performance.now()-t0)));
  const stops=[];
  for(let i=0;i<5;i++){
    const fast=turbo||quick;
    if(i>=2&&!fast){const sc=Math.max(r.grid.slice(0,i).flat().filter(x=>x===7).length,r.grid.slice(0,i).flat().filter(x=>x===10).length);if(sc>=2){reels[i].classList.add('anticipate');$('.slot-scene')?.classList.add('shake');sfx.anticipate();await sleep(i===4?750:520);$('.slot-scene')?.classList.remove('shake')}}
    stops.push(stopReel(i,r.grid[i],fast?3:5));
    await sleep(quick?60:turbo?110:260);
  }
  await Promise.all(stops);lastGrid=r.grid;
}

/* ---------- character cheer and last-spin pills ---------- */
let hist=[];
function hero(level){
  const sc=$('.slot-scene');if(!sc||reduceMotion)return;const img=theme.img[5];if(!img)return;
  sc.querySelector('.hero-pop')?.remove();
  const h=document.createElement('div');h.className='hero-pop lv'+Math.min(3,level);
  h.innerHTML=`<img src="/art/${img}.jpg" alt=""><b>${theme.cheer||'WIN!'}</b>`;sc.appendChild(h);setTimeout(()=>h.remove(),level>1?2200:1500);
}
function pushHist(r){
  hist.push({won:r.payout,bet:r.bet,fs:r.awarded>0,free:!!r.freeSpin});if(hist.length>12)hist.shift();paintHist();
}
function paintHist(){
  const el=$('#slot-hist');if(!el)return;
  el.innerHTML=hist.slice().reverse().map(h=>{const m=h.bet?h.won/h.bet:0;return `<i class="${h.fs?'fs':h.won>0?(m>=5?'big':'win'):'zero'}" title="${h.free?'Free spin · ':''}${h.won>0?'Won '+fmt(h.won)+' VC':'No win'}">${h.fs?'FS':h.won>0?(m>=10?Math.round(m)+'×':'+'+fmt(h.won)):'·'}</i>`}).join('');
}

/* ---------- win presentation ---------- */
function clearWin(){
  clearInterval(winTimer);winTimer=0;const svg=$('#lines-svg');if(svg)svg.innerHTML='';
  wrap?.classList.remove('has-win');$$('.face.win').forEach(f=>f.classList.remove('win'));
}
function lineSvg(w,idx){
  const col=COLORS[w.line%COLORS.length];
  const pts=Array.from({length:w.count},(_,c)=>[reels[c].offsetLeft+cw/2,reels[c].offsetTop+LINES[w.line][c]*cell+cell/2]);
  return `<g class="ln" style="color:${col}"><polyline points="${pts.map(p=>p.join(',')).join(' ')}" fill="none" stroke="${col}" stroke-width="${Math.max(3,cell/18)}" stroke-linecap="round" stroke-linejoin="round"/>${pts.map(p=>`<circle cx="${p[0]}" cy="${p[1]}" r="${Math.max(3,cell/14)}" fill="${col}"/>`).join('')}</g>`;
}
function showWins(r){
  clearWin();const cells=new Set();
  r.wins.forEach(w=>{for(let c=0;c<w.count;c++)cells.add(c*3+LINES[w.line][c])});
  if(r.scatters>=3)r.grid.forEach((col,c)=>{if((r.freeReels||[0,1,2,3,4]).includes(c))col.forEach((n,row)=>{if(n===7)cells.add(c*3+row)})});
  const jw=r.jackpot?[{line:r.jackpot.line,count:r.jackpot.count,jp:1}]:[];jw.forEach(w=>{for(let c=0;c<w.count;c++)cells.add(c*3+LINES[w.line][c])});
  if(!cells.size)return;
  wrap.classList.add('has-win');
  cells.forEach(k=>{const c=Math.floor(k/3),row=k%3;faceAt(c,row)?.classList.add('win')});
  const svg=$('#lines-svg');svg.setAttribute('width',wrap.clientWidth);svg.setAttribute('height',wrap.clientHeight);
  const all=[...jw,...r.wins];if(!all.length)return;
  svg.innerHTML=all.map(lineSvg).join('');
  if(all.length>1){
    let i=-1;setTimeout(()=>{if(!winTimer&&alive)winTimer=setInterval(()=>{i=(i+1)%all.length;svg.innerHTML=lineSvg(all[i],i)},1100)},1400);
  }
}

/* ---------- one spin ---------- */
async function doSpin(){
  const free=freeBonus(),paid=isPaid(free);
  if(paid&&free.bet!==bet){bet=free.bet;try{refreshControls()}catch{}}
  if((!free||paid)&&me.balance<bet){const m=paid?'Your Expanding Wild bonus is saved. Add VC to your wallet and come back to play it.':'Not enough VC. Open the Wallet to deposit.';message(m,'lose');toast(m);return null}
  lock(true);spinning=true;quick=false;clearWin();setWin(0,false);
  message(paid?`Expanding Wild · round ${WILD_ROUNDS-free.remaining+1} of ${WILD_ROUNDS}`:free?'Free spin!':'Good luck!');refresh();
  const t0=performance.now();startReels();sfx.spin();
  let data;
  try{data=await startRound({},{deduct:!free||paid})}
  catch(e){
    if(lastGrid)renderGrid(lastGrid);
    if(!e.silent)message(e.message,'lose');if(!e.silent)toast(e.message);
    spinning=false;lock(false);return null;
  }
  const r=data.round;round=r;if(r.pf)window.lastPF={...r.pf,game:r.game};
  bonuses=bonuses.filter(x=>x.game!==r.game);if(r.remaining>0)bonuses.push({game:r.game,remaining:r.remaining,bet:r.bet,mode:r.fmode});
  await landReels(r,t0);
  if(!alive){return r}
  (r.expandedCols&&r.expandedCols.length?r.expandedCols:(r.expanded>=0?[r.expanded]:[])).forEach(c=>{if(reels[c]){reels[c].classList.add('expanded');const wc=document.createElement('div');wc.className='wcol';wc.innerHTML='<b>W</b><b>I</b><b>L</b><b>D</b>';reels[c].appendChild(wc)}});
  if(r.bulls&&r.bulls.length){showBulls(r);if(!r.lucky){message(`${r.bulls.length} golden buffalo — land 3 for the Lucky Spin!`)}}
  fetchJP();
  if(r.lucky){message('GOLDEN BUFFALO BONUS!','win');await sleep(reduceMotion?200:1100);if(!alive)return r;await luckyWheel(r);if(!alive)return r}
  const level=r.payout>0?winLevel(r.payout,r.bet):0;let bw=null;
  setBalance(data.balance,true);
  if(r.payout>0){
    showWins(r);
    const lines=r.wins.length;
    message(`${fmt(r.payout)} VC${lines?` · ${lines} winning line${lines>1?'s':''}`:''}${r.wheel?` · ${r.wheel}× wheel`:''}`,'win');
    sfx.win(level+1);sfx.coins(Math.min(14,4+level*4));
    const rc=wrap.getBoundingClientRect();Fx.burst(rc.left+rc.width/2,rc.top+rc.height/2,12+level*22,1+level*.3);
    Fx.rain(Math.min(34,8+level*8),1000+level*300);if(level>0&&!r.jackpot&&!(r.lucky&&r.lucky.jackpot))bw=bigWin(r.payout,r.bet);else if(!r.jackpot&&!(r.lucky&&r.lucky.jackpot))hero(level);
    await setWin(r.payout);
  }else{
    if(r.scatters>=3)showWins(r);
    message(r.expanded>=0?(r.expandedCols&&r.expandedCols.length>1?'Double expanding wild — no line win':'Expanding wild reel — no line win'):r.freeSpin?'No win on this free spin':'No win this time. Try again!');
  }
  spinning=false;pushHist(r);
  if(inFree)fsTotal+=r.payout;
  if(bw)await bw;
  if(!alive)return r;
  if(r.jackpot){await jackpotWin(r.jackpot);if(!alive)return r}
  if(r.lucky&&r.lucky.jackpot){await jackpotWin(r.lucky.jackpot);if(!alive)return r}
  if(r.wheel>0){await wheelBonus(r);if(!alive)return r}
  if(r.awarded>0){
    sfx.big();Fx.confetti(innerWidth/2,innerHeight*.4,50);
    if(r.lucky&&r.lucky.paid){
      await popup(`<div class="pop-icon">✦</div><h3>${r.lucky.type==='wild2'?'DOUBLE EXPANDING WILD':'EXPANDING WILD'}</h3><p>${r.awarded} rounds. ${r.lucky.type==='wild2'?'Two full wild reels':'A full wild reel'} start${r.lucky.type==='wild2'?'':'s'} on the right and move left every round. <b>Each round is played with your own VC: ${fmt(r.bet)} VC per round.</b> If you run short, your bonus waits for you.</p>`,'PLAY WILD ROUNDS',auto?2500:0);
    }else{
      await popup(`<div class="pop-icon">✦</div><h3>${r.awarded} FREE SPINS</h3><p>${r.freeSpin?'Retriggered! ':''}Free spins use your current stake and cost nothing.${BASE[r.game]==='safari'&&r.game!=='buffalo'?' An expanding wild reel sweeps across the free spins.':''}</p>`,'START FREE SPINS',auto?2500:0);
    }
    if(!inFree){inFree=true;fsTotal=0}
  }
  if(r.freeSpin&&r.remaining===0&&inFree){
    inFree=false;sfx.big();
    await popup(`<div class="pop-icon">🏆</div><h3>${r.paid?'EXPANDING WILD COMPLETE':'FREE SPINS COMPLETE'}</h3><div class="pop-total"><span class="coin">V</span><b>${fmt(fsTotal)}</b></div><p>Total won during the ${r.paid?'wild rounds':'free spins'}.</p>`,'CONTINUE',auto?2500:0);
    fsTotal=0;
  }
  lock(false);refresh();
  return r;
}
async function drive(){
  if(driving)return;driving=true;let r;
  try{
    r=await doSpin();
    while(alive&&r){
      const free=freeBonus();
      if(free){await sleep(turbo?250:650);if(!alive)break;r=await doSpin();continue}
      if(auto&&autoLeft>0){
        autoLeft--;paintAuto();
        if(r.payout>0&&winLevel(r.payout,r.bet)>=2){stopAuto();break}
        await sleep(turbo?220:600);if(!alive||!auto)break;r=await doSpin();continue;
      }
      break;
    }
  }finally{driving=false;if(auto&&autoLeft<=0)stopAuto();refresh()}
}
function stopAuto(){auto=false;autoLeft=0;paintAuto();refresh()}
function paintAuto(){const b=$('#auto-btn');if(!b)return;b.classList.toggle('on',auto);b.querySelector('span').textContent=auto?autoLeft+' LEFT':'AUTO'}
function refresh(){
  const b=$('#spin-btn');if(!b)return;const free=freeBonus();
  const pw=isPaid(free);b.classList.toggle('free',!!free&&!pw);b.classList.toggle('stop',driving&&auto);b.classList.toggle('going',spinning);
  b.querySelector('span').textContent=driving&&auto?'STOP':free?(pw?'PLAY':'FREE'):'SPIN';
  const bn=$('#slot-banner');if(bn){if(free||inFree){bn.textContent=pw?`EXPANDING WILD · ${free.remaining} ROUND${free.remaining>1?'S':''} LEFT${fsTotal>0?' · WON '+fmt(fsTotal):''}`:`${theme.fs||'FREE SPINS'} · ${free?free.remaining:0} LEFT${fsTotal>0?' · WON '+fmt(fsTotal):''}`;bn.classList.remove('hidden')}else bn.classList.add('hidden')}
  $('.slot-scene')?.classList.toggle('free-mode',!!free||inFree);
}

/* ---------- module ---------- */
function slotRules(tab='payouts'){
  const lines=LINES,names=theme.names;
  let html='<div class="rule-tabs"><button data-rule="payouts">Payouts</button><button data-rule="lines">Paylines</button><button data-rule="bonus">Bonuses</button></div>';
  if(tab==='payouts')html+=`<p>Five reels × three rows. Nine fixed paylines. Match 3, 4 or 5 symbols <strong>consecutively from the leftmost reel</strong>. Line stake = total bet ÷ 9. Highest matching symbol award per line; winning lines add together. The table shows what 3, 4 or 5 of a kind pay, as multiples of the line stake.</p><table class="pay-table"><tr><th>SYMBOL</th><th>3</th><th>4</th><th>5</th></tr>${ORDER.slice().reverse().map(i=>`<tr><td><span class="payout-symbol"><div class="${faceCls(theme.id,i)}">${symbolHTML(theme.id,i)}</div></span> ${names[i]}</td>${PAY[i].map(p=>`<td>${p}×</td>`).join('')}</tr>`).join('')}<tr><td><span class="payout-symbol"><div class="${faceCls(theme.id,10)}">${symbolHTML(theme.id,10)}</div></span> Jackpot</td><td>MINOR<br>50× bet</td><td>MAJOR<br>100× bet</td><td>GRAND<br>200× bet</td></tr><tr><td><span class="payout-symbol"><div class="${faceCls(theme.id,6)}">${symbolHTML(theme.id,6)}</div></span> Wild</td><td colspan="3">Substitutes for regular symbols (not FREE, not JACKPOT)</td></tr><tr><td><span class="payout-symbol"><div class="${faceCls(theme.id,7)}">${symbolHTML(theme.id,7)}</div></span> Free</td><td colspan="3">3 / 4 / 5+ anywhere = 5 / 8 / 12 free spins</td></tr></table><p class="pay-ex">Example: with your current bet of <b>${fmt(bet)} VC</b> each line stakes <b>${(bet/9).toFixed(2)} VC</b>. Three ${names[3]} pay ${PAY[3][0]}× that, which is <b>${fmt(Math.round(bet/9*PAY[3][0]))} VC</b>; five pay ${PAY[3][2]}×, which is <b>${fmt(Math.round(bet/9*PAY[3][2]))} VC</b>.</p><p>Multipliers apply to the <strong>line stake</strong>, not the total bet. All returns include the stake; there is no separate stake refund. Return to player is measured over millions of simulated spins, about ${Math.round(((window.RTP&&window.RTP[current])||.9)*100)}%. This pilot has not undergone independent RTP certification.</p>`;
  if(tab==='lines')html+=`<p>These nine paths are always active. A win starts at reel 1 and continues left to right. Lines pay independently.</p><div class="line-diagrams">${lines.map((line,i)=>`<div>LINE ${i+1}<svg viewBox="0 0 180 80">${Array.from({length:5},(_,c)=>Array.from({length:3},(_,r)=>`<circle cx="${15+c*37}" cy="${15+r*25}" r="3" fill="#675579"/>`).join('')).join('')}<polyline points="${line.map((r,c)=>`${15+c*37},${15+r*25}`).join(' ')}" fill="none" stroke="${COLORS[i]}" stroke-width="3"/></svg></div>`).join('')}</div>`;
  const isBuf=current==='buffalo',walk=BASE[current]==='safari'&&!isBuf;
  if(tab==='bonus')html+=`<p><strong>FREE symbols:</strong> FREE symbols must land on <b>neighbouring reels in a row</b> (reels 1-2-3, 2-3-4 or 3-4-5): 3 reels in a row award <b>5</b> free spins; 4 in a row award <b>8</b>; all 5 award <b>12</b>. FREE symbols that are not side by side (for example reels 1, 2 and 4) award nothing. Free spins use the triggering bet, cost no VC, run automatically and are stored on your account. They may retrigger; at most 30 spins can be queued.</p>${walk?'<p><strong>Bonus wheel:</strong> 3 or more FREE reels in a row also award 2×, 3×, 5× or 10× the total bet, each equally likely.</p><p><strong>Expanding wild:</strong> each free spin replaces a whole reel with wilds. It moves right to left, then repeats. FREE symbols on the replaced reel no longer count.</p>':isBuf?'':`<p>${meta(current).name} free spins use the same reel weights and line rules as paid spins.</p>`}${isBuf?`<p><strong>Golden buffalo &amp; Lucky Spin:</strong> a golden buffalo tile can land on any position. <b>3 or more golden buffalo</b> open the full-screen Lucky Spin wheel (nothing else opens it; FREE symbols only give free spins). It is a <b>very rare bonus</b> and it sometimes comes back a few spins later. Press <b>SPIN</b> in the middle of the wheel and the prize it stops on is played: <b>MINOR</b>, <b>MAJOR</b> or <b>GRAND</b> jackpot, <b>FREE 5 / 10 / 15</b> spins (free of charge), <b>EXPANDING WILD</b> or <b>DOUBLE EXPANDING WILD</b>.</p><p><strong>Expanding Wild:</strong> 5 rounds, each round a full reel of wilds moves forward one space, from reel 5 to reel 1. <strong>Double Expanding Wild:</strong> two full wild reels start on reels 4 and 5; when they have moved across, one column is kept and the other lands on a random reel. <b>Wild rounds are played with your own VC</b> (the bet of the spin that won them, every round). If your balance is too low, the game waits for you: you can leave, deposit and come back to carry on from the round where you stopped. The jackpot segments are locked when your bet is below ${JP_MIN}.</p>`:''}<p>Auto-spin and turbo only change how quickly results are shown. There are no paid bonus buys.</p><p><strong>JACKPOT tile (every slot):</strong> land <b>3 JACKPOT tiles in a row from the left on a payline for MINOR (50× your bet), 4 for MAJOR (100×) and 5 for GRAND (200×)</b>. Bet 50 = 2,500 / 5,000 / 10,000, bet 100 = 5,000 / 10,000 / 20,000. Jackpots can be won only with a <b>bet of ${JP_MIN} or more</b>; below that they are locked behind chains. Free spins cannot win a jackpot tile prize.</p><div class="jp-rule">${JPT.map(([k,n,m])=>`<div class="jp ${k}"><small>${n}</small><b>${m}× bet</b></div>`).join('')}</div>`;
  modal(meta(current).name+' · Rules',html);
  $$('[data-rule]').forEach(b=>{b.classList.toggle('selected',b.dataset.rule===tab);b.onclick=()=>slotRules(b.dataset.rule)});
}
function open(){
  theme={...THEMES[current],id:current};sfx.theme(current);alive=true;auto=false;autoLeft=0;turbo=false;spinning=false;driving=false;inFree=false;fsTotal=0;
  $('#game-stage').innerHTML=`<div class="slot-scene ${current}${theme.img[2]?' rich':''}" style="--bg:url(/art/${theme.bg}.jpg)"><div class="slot-bg"></div><div class="slot-title">${theme.title}</div><div class="slot-banner hidden" id="slot-banner"></div><div class="slot-hist" id="slot-hist" aria-label="Last spins"></div><div class="jp-hud" id="jp-hud"></div><div class="slot-machine"><div class="reels-wrap" id="reels">${Array.from({length:5},()=>'<div class="reel"><div class="strip"></div></div>').join('')}<svg class="lines-svg" id="lines-svg"></svg></div></div><div class="slot-foot">9 PAYLINES · MATCH LEFT TO RIGHT · WILD SUBSTITUTES</div></div>`;
  $('#game-actions').innerHTML=`<div class="slot-controls"><button class="side-btn" id="auto-btn" aria-label="Auto spin"><i>⟳</i><span>AUTO</span></button><button class="spin-btn" id="spin-btn" aria-label="Spin"><span>SPIN</span></button><button class="side-btn" id="turbo-btn" aria-label="Turbo spin"><i>⚡</i><span>TURBO</span></button></div>`;
  Object.values(THEMES[current].img).forEach(n=>{new Image().src='/art/'+n+'.jpg'});wrap=$('#reels');reels=$$('#reels .reel');buildTapes();
  ro?.disconnect();ro=new ResizeObserver(()=>{layout();if(!spinning)clearWin()});ro.observe($('#game-stage'));layout();
  renderGrid(lastGrid||randGrid());
  $('#spin-btn').onclick=()=>{
    sfx.unlock();
    if(driving){if(auto){stopAuto();toast('Auto-spin will stop after this spin.')}else if(spinning)quick=true;return}
    drive();
  };
  $('#auto-btn').onclick=()=>{
    if(auto){stopAuto();return}
    auto=true;autoLeft=25;paintAuto();sfx.click();if(!driving)drive();
  };
  $('#turbo-btn').onclick=()=>{turbo=!turbo;$('#turbo-btn').classList.toggle('on',turbo);sfx.click();toast(turbo?'Turbo on':'Turbo off')};
  const free=freeBonus();if(free){if(isPaid(free)){message(`Your Expanding Wild bonus is waiting: ${free.remaining} round${free.remaining>1?'s':''} left, ${fmt(free.bet)} VC each. Tap PLAY to continue.`);inFree=true}else message(`You have ${free.remaining} free spins waiting. Tap FREE to continue.`)}
  paintHist();refresh();paintJP();fetchJP();clearInterval(jpTimer);jpTimer=setInterval(()=>{if(alive)paintJP()},250);
}
function close(){alive=false;clearInterval(jpTimer);sfx.theme(null);auto=false;autoLeft=0;clearWin();ro?.disconnect();$('#overlay').classList.add('hidden');$('#overlay').innerHTML='';$('#bigwin').classList.add('hidden');wrap=null;reels=[];cancelAnimationFrame(tapeRaf);tapeRaf=0;T.length=0}
META.splice(2,0,{id:'tiger',name:'Tiger’s Fortune',cat:'slots',sub:'Golden tigers · Free spins',img:'tile-tiger',badge:'NEW'});
BANNERS.splice(2,0,{img:'banner-tiger',eyebrow:'NEW SLOT',title:'Tiger’s Fortune',text:'Golden tigers · Free spins · Jade wilds',game:'tiger',cta:'PLAY NOW'});
META.splice(3,0,{id:'buffalo',name:'Thunder Buffalo',cat:'slots',sub:'Wild West · Golden buffalo · Jackpots',img:'tile-buffalo',badge:'NEW'},{id:'forest',name:'Enchanted Forest',cat:'slots',sub:'Elf archer · Magic free spins',img:'tile-forest',badge:'NEW'});
BANNERS.splice(3,0,{img:'banner-buffalo',eyebrow:'NEW SLOT',title:'Thunder Buffalo',text:'Golden buffalo · Lucky Spin · Jackpots',game:'buffalo',cta:'PLAY NOW'},{img:'banner-forest',eyebrow:'NEW SLOT',title:'Enchanted Forest',text:'Elf archer · Magical free spins',game:'forest',cta:'PLAY NOW'});
META.splice(2,0,{id:'egypt',name:'Pharaoh’s Treasure',cat:'slots',sub:'Anubis wilds · Bonus wheel · Free spins',img:'tile-egypt',badge:'NEW'});
BANNERS.splice(2,0,{img:'banner-egypt',eyebrow:'NEW SLOT',title:'Pharaoh’s Treasure',text:'Anubis wilds · Bonus wheel · Free spins',game:'egypt',cta:'PLAY NOW'});
META.splice(2,0,{id:'kemet',name:'Crowns of Kemet',cat:'slots',sub:'Anubis guards · Free spins · Jackpots',img:'tile-kemet',badge:'NEW'},{id:'climber',name:'Rock Climber',cat:'slots',sub:'Mountain quest · Summit free spins',img:'tile-climber',badge:'NEW'});
BANNERS.splice(2,0,{img:'banner-kemet',eyebrow:'NEW SLOT',title:'Crowns of Kemet',text:'Anubis guards · Free spins · Jackpots',game:'kemet',cta:'PLAY NOW'},{img:'banner-climber',eyebrow:'NEW SLOT',title:'Rock Climber',text:'Climb the mountain · Summit free spins',game:'climber',cta:'PLAY NOW'});
window.SlotsDbg={jackpotWin,luckyWheel,showBulls,renderGrid,showWins,slotRules,wcols:cols=>{reels.forEach(r=>{r.classList.remove('expanded');r.querySelector('.wcol')?.remove()});cols.forEach(c=>{reels[c].classList.add('expanded');const wc=document.createElement('div');wc.className='wcol';wc.innerHTML='<b>W</b><b>I</b><b>L</b><b>D</b>';reels[c].appendChild(wc)})}};
Games.dragon=Games.safari=Games.tiger=Games.buffalo=Games.forest=Games.egypt=Games.kemet=Games.climber={open,close,refresh,rules:slotRules,holdBet:()=>driving&&(auto||inFree)};
})();
