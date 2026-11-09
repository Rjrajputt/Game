'use strict';
/* v14 games: Teen Patti Classic, Muflis Patti, Joker Patti, Red vs Black, Card War, Jhandi Munda, Royal Derby, Rally Wheel.
   Traditional open rules, original art. Every card, die and result comes from the server; this file only presents it. */
(function(){
const {instant,stage,actions,hud,cardHTML,backHTML,x2,RK3}=window.G2H;
let C4=null;async function cfg4(){return C4||(C4=await api('/api/games4'))}
META.push(
 {id:'patti',name:'Teen Patti Classic',cat:'cards',sub:'3 cards · Beat the dealer',img:'tile-patti',badge:'NEW'},
 {id:'muflis',name:'Muflis Patti',cat:'cards',sub:'Lowest hand wins',img:'tile-muflis',badge:'NEW'},
 {id:'jokerpatti',name:'Joker Patti',cat:'cards',sub:'A · K · 4 · 7 are wild',img:'tile-jokerpatti',badge:'NEW'},
 {id:'redblack',name:'Red vs Black',cat:'cards',sub:'Pick the winning hand',img:'tile-redblack',badge:'HOT'},
 {id:'war',name:'Card War',cat:'cards',sub:'Higher card wins',img:'tile-war',badge:'NEW'},
 {id:'jhandi',name:'Jhandi Munda',cat:'arcade',sub:'Six dice · Six symbols',img:'tile-jhandi',badge:'NEW'},
 {id:'horse',name:'Royal Derby',cat:'arcade',sub:'Pick the winning horse',img:'tile-horse',badge:'NEW'},
 {id:'rally',name:'Rally Wheel',cat:'arcade',sub:'Spin · Pick your vehicle',img:'tile-rally',badge:'NEW'}
);
BANNERS.push(
 {img:'banner-patti',eyebrow:'NEW CARDS',title:'Teen Patti Classic',text:'Three cards · Beat the dealer',game:'patti',cta:'PLAY NOW'},
 {img:'banner-redblack',eyebrow:'HOT CARDS',title:'Red vs Black',text:'Two hands · Pick the winner',game:'redblack',cta:'PLAY NOW'},
 {img:'banner-muflis',eyebrow:'NEW CARDS',title:'Muflis Patti',text:'The lowest hand wins',game:'muflis',cta:'PLAY NOW'},
 {img:'banner-jokerpatti',eyebrow:'NEW CARDS',title:'Joker Patti',text:'A · K · 4 · 7 are wild',game:'jokerpatti',cta:'PLAY NOW'},
 {img:'banner-war',eyebrow:'NEW CARDS',title:'Card War',text:'Higher card wins 2×',game:'war',cta:'DEAL'},
 {img:'banner-jhandi',eyebrow:'NEW DICE',title:'Jhandi Munda',text:'Six dice · up to 15×',game:'jhandi',cta:'ROLL'},
 {img:'banner-horse',eyebrow:'NEW RACE',title:'Royal Derby',text:'Six horses · Up to 12× odds',game:'horse',cta:'RACE'},
 {img:'banner-rally',eyebrow:'NEW WHEEL',title:'Rally Wheel',text:'Eight vehicles · Up to 23×',game:'rally',cta:'SPIN'}
);
const PATTI_RANKS='<ul><li><b>Trail</b> (three of a kind) — highest</li><li><b>Pure sequence</b> (straight flush)</li><li><b>Sequence</b> (straight)</li><li><b>Color</b> (flush)</li><li><b>Pair</b></li><li><b>High card</b> — lowest</li></ul><p>A-K-Q is the highest sequence; A-2-3 is the lowest sequence. Suits never break a tie.</p>';
Object.assign(RULES,{
 patti:'<p>You and the dealer each get three cards. The better hand wins. Your bet returns <b>1.92×</b> if you win, and is returned if the hands tie.</p>'+PATTI_RANKS,
 muflis:'<p>Muflis is Teen Patti with the ranking <b>reversed: the LOWEST hand wins</b>. Aces count low, so A-2-4 is the best possible hand and a trail or pure sequence is the worst.</p><p>Your bet returns <b>1.92×</b> if your hand is lower than the dealer\'s. A tie returns your bet.</p>'+PATTI_RANKS.replace('— highest','— worst').replace('— lowest','— best'),
 jokerpatti:'<p>Like Teen Patti Classic, but every <b>Ace, King, 4 and 7</b> is a joker (★) and counts as whatever card makes the best hand. Because hands are strong, ties are more common. Your bet returns <b>1.92×</b> if you win; a tie returns your bet.</p>'+PATTI_RANKS,
 redblack:'<p>Two three-card hands, <b>Red</b> and <b>Black</b>, are dealt. Bet on the hand you think will win, or on <b>Pair Plus</b>.</p><ul><li>Red or Black: 1.92× when your hand is better. A tie loses.</li><li>Pair Plus: 2.15× when the winning hand is a pair or better.</li></ul>'+PATTI_RANKS,
 war:'<p>You and the dealer each get one card; aces are high. The higher card wins <b>2×</b>. If both cards have the same rank, <b>half your bet is returned</b>.</p>',
 jhandi:'<p>Pick one of six symbols, then roll six dice. Each die shows one symbol. Your return depends on how many dice match your symbol:</p><ul><li>1 match: 1× (bet back) · 2 matches: 1.8× · 3: 2.8× · 4: 4× · 5: 8× · 6: 15×</li></ul><p>No match: no win.</p>',
 horse:'<p>Six horses race. Pick the horse you think will win. Faster horses win more often and pay less; outsiders pay more. The finishing order is decided by the server before the race starts and the race animation follows it.</p>',
 rally:'<p>The wheel has 24 segments. Each vehicle owns a different number of them: common vehicles pay less, rare ones pay a lot more. Pick a vehicle and spin. The server chooses the winning segment, then the wheel turns to it.</p>'
});
const SUIT_RED=s=>s===1||s===2;
const WILDR=new Set([1,13,4,7]);
const hand=(cards,id,wild)=>cards.map((c,i)=>`<span class="g4-slot">${backHTML('g4-bk')}</span>`).join('');
const face=(c,wild,cls='')=>cardHTML(c,'deal '+cls+(wild&&WILDR.has(c.r)?' g4-wild':''));

/* ---------- Teen Patti family ---------- */
function patti(id){
  const MODE={patti:'CLASSIC',muflis:'LOWEST WINS',jokerpatti:'A K 4 7 WILD'}[id],wild=id==='jokerpatti';
  async function play(){
    await instant({},async r=>{
      const dl=$('#g4-d'),pl=$('#g4-p');dl.innerHTML='';pl.innerHTML='';$('#g4-dc').textContent='—';$('#g4-pc').textContent='—';
      dl.className='g4-row';pl.className='g4-row';
      for(let i=0;i<3;i++){pl.insertAdjacentHTML('beforeend',face(r.player[i],wild));sfx.card();await sleep(170);dl.insertAdjacentHTML('beforeend',backHTML('deal g4-bk'));sfx.card();await sleep(170)}
      await sleep(450);sfx.flip();dl.innerHTML=r.dealer.map(c=>face(c,wild)).join('');$('#g4-pc').textContent=r.pCat;$('#g4-dc').textContent=r.dCat;await sleep(350);
      (r.result==='win'?pl:r.result==='lose'?dl:null)?.classList.add('g4-win');
    },()=>$('#g4-p'));
  }
  return {open(){
    $('#extra-controls').innerHTML='';
    stage(hud(['YOUR HAND','g4-pc','—'],[MODE,'g4-mode','VS DEALER'],['DEALER','g4-dc','—'])+`<div class="g4"><div class="g4-lab">DEALER</div><div class="g4-row" id="g4-d">${hand([0,1,2])}</div><div class="g4-lab">YOU</div><div class="g4-row" id="g4-p">${hand([0,1,2])}</div></div>`);
    actions('<button class="btn-gold big" id="g4-go">DEAL</button>');$('#g4-go').onclick=play;message('Press DEAL. Winning pays 1.92×.');
  },close(){},refresh(){const g=$('#g4-go');if(g)g.disabled=busy}};
}
Games.patti=patti('patti');Games.muflis=patti('muflis');Games.jokerpatti=patti('jokerpatti');

/* ---------- Red vs Black ---------- */
(function(){
let pick='red';
const sel=()=>{$$('.g4-zones button').forEach(b=>b.classList.toggle('on',b.dataset.z===pick));$('#g4-pick').textContent=pick==='pair'?'PAIR PLUS':pick.toUpperCase()};
async function play(){
  await instant({pick},async r=>{
    const R=$('#g4-r'),B=$('#g4-b');R.innerHTML='';B.innerHTML='';$('#g4-rc').textContent='—';$('#g4-bc').textContent='—';$$('.g4-side').forEach(s=>s.classList.remove('g4-win'));
    for(let i=0;i<3;i++){R.insertAdjacentHTML('beforeend',face(r.red[i]));sfx.card();await sleep(160);B.insertAdjacentHTML('beforeend',face(r.black[i]));sfx.card();await sleep(160)}
    $('#g4-rc').textContent=r.rCat;$('#g4-bc').textContent=r.bCat;await sleep(300);
    if(r.winner!=='tie')$('.g4-side.'+r.winner).classList.add('g4-win');
  },()=>$('#g4-r'));
}
Games.redblack={open(){
  pick='red';$('#extra-controls').innerHTML='';
  stage(hud(['RED','g4-rc','—'],['YOUR BET','g4-pick','RED'],['BLACK','g4-bc','—'])+`<div class="g4 rb"><div class="g4-side red"><span class="g4-tag">RED</span><div class="g4-row" id="g4-r">${hand([0,1,2])}</div></div><div class="g4-side black"><span class="g4-tag">BLACK</span><div class="g4-row" id="g4-b">${hand([0,1,2])}</div></div></div>
   <div class="g4-zones"><button data-z="red" class="on"><b>RED</b><small>pays 1.92×</small></button><button data-z="pair"><b>PAIR PLUS</b><small>pays 2.15×</small></button><button data-z="black"><b>BLACK</b><small>pays 1.92×</small></button></div>`);
  actions('<button class="btn-gold big" id="g4-go">DEAL</button>');$('#g4-go').onclick=play;
  $$('.g4-zones button').forEach(b=>b.onclick=()=>{if(busy)return;pick=b.dataset.z;sel();sfx.click()});message('Pick Red, Black or Pair Plus, then deal.');
},close(){},refresh(){const g=$('#g4-go');if(g){g.disabled=busy;$$('.g4-zones button').forEach(b=>b.disabled=busy)}}};
})();

/* ---------- Card War ---------- */
Games.war={open(){
  $('#extra-controls').innerHTML='';
  stage(hud(['YOU','g4-yc','—'],['PAYS','g4-wp','2×'],['DEALER','g4-hc','—'])+`<div class="g4 war"><div class="g4-wc"><div class="g4-lab">YOU</div><div id="g4-wy">${backHTML('g4-big')}</div></div><div class="g4-vs">VS</div><div class="g4-wc"><div class="g4-lab">DEALER</div><div id="g4-wd">${backHTML('g4-big')}</div></div></div>`);
  actions('<button class="btn-gold big" id="g4-go">DEAL</button>');
  $('#g4-go').onclick=async()=>{await instant({},async r=>{
    $('#g4-wy').innerHTML=backHTML('g4-big');$('#g4-wd').innerHTML=backHTML('g4-big');$('#g4-yc').textContent='—';$('#g4-hc').textContent='—';await sleep(250);
    sfx.flip();$('#g4-wy').innerHTML=cardHTML(r.player,'deal g4-big');$('#g4-yc').textContent=RK3[r.player.r-1];await sleep(600);
    sfx.flip();$('#g4-wd').innerHTML=cardHTML(r.dealer,'deal g4-big');$('#g4-hc').textContent=RK3[r.dealer.r-1];await sleep(350);
  },()=>$('#g4-wy'))};
  message('Higher card wins 2×. Same rank returns half.');
},close(){},refresh(){const g=$('#g4-go');if(g)g.disabled=busy}};

/* ---------- Jhandi Munda ---------- */
(function(){
let pick=0,PAY=[0,1,1.8,2.8,4,8,15];
const GLYPH=['♠','♥','♦','♣','⚑','♛'],COL=['#dfe6ff','#ff5a7a','#ff5a7a','#dfe6ff','#ffd36b','#ffd36b'];
const sym=i=>`<i style="color:${COL[i]}">${GLYPH[i]}</i>`;
const sel=()=>{$$('.g4-sym').forEach(b=>b.classList.toggle('on',+b.dataset.s===pick));$('#g4-jp').textContent=['Spade','Heart','Diamond','Club','Flag','Crown'][pick].toUpperCase()};
async function play(){
  await instant({symbol:pick},async r=>{
    const ds=$$('.g4-die');ds.forEach(d=>{d.classList.remove('hit');d.classList.add('roll')});$('#g4-jm').textContent='…';
    const t0=performance.now();let k=0;while(performance.now()-t0<1000){ds.forEach(d=>d.innerHTML=sym(Math.floor(Math.random()*6)));if(k++%2===0)sfx.tick(k%7);await sleep(80)}
    for(let i=0;i<6;i++){ds[i].classList.remove('roll');ds[i].innerHTML=sym(r.dice[i]);if(r.dice[i]===pick)ds[i].classList.add('hit');sfx.chip();await sleep(170)}
    $('#g4-jm').textContent=r.matches+' MATCH'+(r.matches===1?'':'ES');
  },()=>$('#g4-dice'));
}
Games.jhandi={open(){
  pick=0;$('#extra-controls').innerHTML='';
  stage(hud(['YOUR SYMBOL','g4-jp','SPADE'],['DICE','g4-jm','—'],['TOP PAY','g4-jt','15×'])+`<div class="g4 jm"><div class="g4-dice" id="g4-dice">${[0,1,2,3,4,5].map(i=>`<div class="g4-die">${sym(i)}</div>`).join('')}</div>
   <div class="g4-syms">${GLYPH.map((g,i)=>`<button class="g4-sym ${i===0?'on':''}" data-s="${i}">${sym(i)}</button>`).join('')}</div>
   <p class="g4-pays">1 match 1× · 2 matches 1.8× · 3 matches 2.8× · 4 matches 4× · 5 matches 8× · 6 matches 15×</p></div>`);
  actions('<button class="btn-gold big" id="g4-go">ROLL DICE</button>');$('#g4-go').onclick=play;
  $$('.g4-sym').forEach(b=>b.onclick=()=>{if(busy)return;pick=+b.dataset.s;sel();sfx.click()});message('Pick a symbol, then roll the six dice.');
},close(){},refresh(){const g=$('#g4-go');if(g){g.disabled=busy;$$('.g4-sym').forEach(b=>b.disabled=busy)}}};
})();

/* ---------- Royal Derby ---------- */
(function(){
let pick=0,H=[{name:'Thunder'},{name:'Comet'},{name:'Zephyr'},{name:'Ember'},{name:'Willow'},{name:'Dusty'}],ODDS=[3.2,4.36,5.64,7.38,9.6,12],hist=[],JPV={};
const COLS=['#ff5a7a','#4fa3ff','#2fdc8a','#ffb02e','#b58cff','#ff8ad0'],COAT=['#6a3a1c','#2a2a30','#b8743a','#8a5a2a','#d9c7a0','#4a2a18'];
const fm2=n=>Number(n).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const horseSVG=(i)=>`<svg viewBox="0 0 70 40" aria-hidden="true"><g class="hb"><path d="M10 17c-6 2-8 8-6 14 3-5 6-7 10-8z" fill="${COAT[i]}" opacity=".85"/></g><g class="hb2"><rect x="18" y="22" width="3.4" height="15" rx="1.600" fill="${COAT[i]}"/><rect x="24" y="22" width="3.4" height="15" rx="1.600" fill="${COAT[i]}"/></g><g class="hf"><rect x="38" y="22" width="3.4" height="15" rx="1.600" fill="${COAT[i]}"/><rect x="44" y="22" width="3.4" height="15" rx="1.600" fill="${COAT[i]}"/></g><ellipse cx="32" cy="20" rx="18" ry="8.500" fill="${COAT[i]}"/><path d="M44 16l9-11c3-2 7 0 8 4l5 6c1 3-1 5-4 5l-5-1-8 5z" fill="${COAT[i]}"/><path d="M46 14l8-9" stroke="#1a0c06" stroke-width="3" stroke-linecap="round"/><circle cx="59" cy="9" r="1.200" fill="#fff"/><rect x="24" y="8" width="11" height="13" rx="4" fill="${COLS[i]}" stroke="#fff" stroke-width="1"/><circle cx="31" cy="5" r="4" fill="#f4c9a0"/><path d="M27 4a4 4 0 0 1 8 0z" fill="${COLS[i]}"/></svg>`;
const sel=()=>{$$('.hr2-cell').forEach(b=>b.classList.toggle('on',+b.dataset.h===pick));const n=$('#g4-hn');if(n)n.textContent=H[pick].name.toUpperCase();const o=$('#g4-ho');if(o)o.textContent=x2(ODDS[pick]);paintBet()};
const paintBet=()=>{try{paintJP()}catch{}$$('.hr2-cell').forEach(b=>{const on=+b.dataset.h===pick;b.querySelector('.hr2-bet').innerHTML=on?`<i class="hr2-chip">${bet>=1000?bet/1000+'K':bet}</i>`:''})};
function paintJP(){const h=$('#hr2-jp');if(!h)return;const locked=bet<50,LK='<i class="jp-chain"></i><i class="jp-lock"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10V7a5 5 0 0 1 10 0v3" fill="none" stroke="#e9eaf2" stroke-width="2.4" stroke-linecap="round"/><rect x="4.5" y="10" width="15" height="11" rx="2.5" fill="url(#vaGold)" stroke="#6a3d00" stroke-width="1.2"/><circle cx="12" cy="15.2" r="1.7" fill="#5a2a00"/></svg></i>';h.innerHTML=[['minor','MINOR',50],['grand','GRAND',200],['major','MAJOR',100]].map(([k,n,m])=>`<div class="jp ${k}${locked?' locked':''}"><small>${n}</small><b>${fm2(bet*m)}</b>${locked?LK:''}</div>`).join('');h.title=locked?'Bet 50 or more to unlock the jackpots':'Jackpots: MINOR 50x, MAJOR 100x, GRAND 200x your bet'}
async function fetchJP(){paintJP()}
function paintHist(){const h=$('#hr2-hist');if(h)h.innerHTML=hist.slice(-10).map(w=>`<i style="background:${COLS[w]}">${w+1}</i>`).join('')}
async function countdown(){
  const o=document.createElement('div');o.className='hr2-cd';$('#g4-track').appendChild(o);
  for(const n of [3,2,1]){o.innerHTML=`<b>${n}</b>`;sfx.tick?.(n);await sleep(reduceMotion?60:650)}
  o.innerHTML='<b class="go">GO!</b>';sfx.click?.();await sleep(reduceMotion?10:320);o.remove();
}
async function play(){
  await instant({horse:pick},async r=>{
    const run=$$('.hr2-runner');const track=$('#g4-track');
    $$('.hr2-lane').forEach(e=>e.classList.remove('g4-win'));$$('.hr2-cell').forEach(e=>e.classList.remove('won'));
    const runW=Math.max(100,$('.hr2-lane').clientWidth-96);run.forEach(e=>{e.style.transform='translateX(0)'});
    await countdown();
    const T=r.order.map((h,place)=>[h,3.6+place*.42]);const time={};T.forEach(([h,t])=>time[h]=t);
    const ph=H.map(()=>Math.random()*6);const t0=performance.now();let lastTick=0;
    await new Promise(res=>{(function f(){const t=(performance.now()-t0)/1000;let done=true;
      run.forEach((e,i)=>{const T_=time[i];let u=Math.min(1,t/T_);let x=u<1?(u*(.85+.15*u)+Math.sin(t*3+ph[i])*.025*(1-u)):1;x=Math.max(0,Math.min(1,x));if(u<1)done=false;
        e.style.transform=`translateX(${x*runW}px) translateY(${u<1?Math.sin(t*16+ph[i])*1.6:0}px)`;e.style.setProperty('--g',u<1?Math.sin(t*16+ph[i])*30:0)});
      if(t-lastTick>.18){sfx.hop?.();lastTick=t}
      if(done)res();else requestAnimationFrame(f)})()});
    $('.hr2-lane[data-i="'+r.winner+'"]').classList.add('g4-win');$('.hr2-cell[data-h="'+r.winner+'"]').classList.add('won');sfx.win(1);
    hist.push(r.winner);paintHist();await sleep(300);
    if(r.jackpot){await SlotsDbg.jackpotWin(r.jackpot)}
    fetchJP();
  },()=>$('#g4-track'));
}
Games.horse={open(){
  pick=0;$('#extra-controls').innerHTML='';document.body.classList.add('hr2-mode');
  stage(`<div class="hr2"><div class="hr2-top"><div class="hr2-jp jp-hud" id="hr2-jp"></div><div class="hr2-hist" id="hr2-hist" title="Last winners"></div></div>
   <div class="hr2-track" id="g4-track">${H.map((h,i)=>`<div class="hr2-lane" data-i="${i}"><b style="background:${COLS[i]}">${i+1}</b><div class="hr2-runner">${horseSVG(i)}</div><i class="hr2-flag"></i></div>`).join('')}</div>
   <div class="hr2-cells">${H.map((h,i)=>`<button class="hr2-cell ${i===0?'on':''}" data-h="${i}" style="--c:${COLS[i]}"><b class="hr2-n">${i+1}</b><span class="hr2-ic">${horseSVG(i)}</span><span class="hr2-nm">${h.name}</span><em>${x2(ODDS[i])}</em><span class="hr2-bet"></span></button>`).join('')}</div>
   <div class="hr2-hud"><span>YOUR HORSE <b id="g4-hn">THUNDER</b></span><span>ODDS <b id="g4-ho">3.20×</b></span></div></div>`);
  actions('<button class="btn-gold big" id="g4-go">START RACE</button>');$('#g4-go').onclick=play;
  $$('.hr2-cell').forEach(b=>b.onclick=()=>{if(busy)return;pick=+b.dataset.h;sel();sfx.click()});
  cfg4().then(c=>{H=c.horse.horses;ODDS=c.horse.odds;if($('#g4-hn')){$$('.hr2-cell').forEach((b,i)=>{b.querySelector('.hr2-nm').textContent=H[i].name;b.querySelector('em').textContent=x2(ODDS[i])});sel()}}).catch(()=>{});
  paintJP();fetchJP();paintHist();sel();
  message('Tap a horse to back it, then start the race.');
},close(){document.body.classList.remove('hr2-mode')},refresh(){const g=$('#g4-go');if(g){g.disabled=busy;$$('.hr2-cell').forEach(b=>b.disabled=busy)}paintBet()}};
})();

/* ---------- Rally Wheel ---------- */
(function(){
let pick=0,CF={cars:['Phantom','Viper','Comet','Nomad','Bolt','Rover','Pixie','Buggy'],slots:[1,1,2,2,3,3,6,6],pay:[23,23,11.5,11.5,7.68,7.68,3.84,3.84],wheel:null},rot=0;
const ICON=['🏎️','🚙','🚓','🚕','🚐','🛻','🏍️','🛺'],COLS=['#ff5a7a','#4fa3ff','#2fdc8a','#ffb02e','#b58cff','#ff8ad0','#59e0e0','#c9d64a'];
function wheelOrder(){if(CF.wheel)return CF.wheel;const q=CF.slots.slice(),out=[];let i=0;while(out.length<24){if(q[i%8]>0){out.push(i%8);q[i%8]--}i++}return out}
function wheelHTML(){const W=wheelOrder();const stops=W.map((c,i)=>`${COLS[c]} ${i*15}deg ${(i+1)*15}deg`).join(',');
  return `<div class="g4-wheel" id="g4-wheel" style="background:conic-gradient(${stops})">${W.map((c,i)=>`<span style="transform:rotate(${i*15+7.5}deg) translateY(calc(var(--wr) * -.78))"><em style="transform:rotate(${-(i*15+7.5)}deg)">${ICON[c]}</em></span>`).join('')}<div class="g4-hub"></div></div><div class="g4-ptr"></div>`}
const sel=()=>{$$('.g4-cp').forEach(b=>b.classList.toggle('on',+b.dataset.c===pick));$('#g4-cn').textContent=CF.cars[pick].toUpperCase();$('#g4-co').textContent=x2(CF.pay[pick])};
async function play(){
  await instant({car:pick},async r=>{
    const w=$('#g4-wheel');const target=360*6-(r.segment*15+7.5);rot=Math.ceil(rot/360)*360+target;
    w.style.transition='transform 4.2s cubic-bezier(.12,.62,.08,1)';w.style.transform=`rotate(${rot}deg)`;
    let k=0;const iv=setInterval(()=>{sfx.tick(k++%7)},120);await sleep(4300);clearInterval(iv);sfx.flip();
    $('#g4-cw').textContent=CF.cars[r.winner].toUpperCase();
  },()=>$('#g4-wheel'));
}
Games.rally={open(){
  pick=0;$('#extra-controls').innerHTML='';
  stage(hud(['YOUR VEHICLE','g4-cn','PHANTOM'],['PAYS','g4-co','23×'],['LAST WINNER','g4-cw','—'])+`<div class="g4 rl"><div class="g4-wheelbox">${wheelHTML()}</div>
   <div class="g4-cpick">${CF.cars.map((n,i)=>`<button class="g4-cp ${i===0?'on':''}" data-c="${i}" style="--c:${COLS[i]}"><i>${ICON[i]}</i><b>${n}</b><small>${x2(CF.pay[i])}</small></button>`).join('')}</div></div>`);
  actions('<button class="btn-gold big" id="g4-go">SPIN</button>');$('#g4-go').onclick=play;
  $$('.g4-cp').forEach(b=>b.onclick=()=>{if(busy)return;pick=+b.dataset.c;sel();sfx.click()});
  cfg4().then(c=>{CF=c.rally;if($('#g4-wheel')){$('#g4-wheel').parentElement.innerHTML=wheelHTML();$$('.g4-cp').forEach((b,i)=>{b.querySelector('small').textContent=x2(CF.pay[i])});sel();rot=0}}).catch(()=>{});
  message('Pick a vehicle, then spin the wheel.');
},close(){},refresh(){const g=$('#g4-go');if(g){g.disabled=busy;$$('.g4-cp').forEach(b=>b.disabled=busy)}}};
})();
})();
