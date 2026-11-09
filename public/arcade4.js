'use strict';
/* v14 games: Teen Patti Classic, Muflis Patti, Joker Patti, Red vs Black, Card War, Jhandi Munda, Royal Derby, Rally Wheel.
   Traditional open rules, original art. Every card, die and result comes from the server; this file only presents it. */
(function(){
const {instant,stage,actions,hud,cardHTML,backHTML,x2,RK3}=window.G2H;
let C4=null;async function cfg4(){return C4||(C4=await api('/api/games4'))}
META.push(
 {id:'patti',name:'Teen Patti Classic',cat:'cards',sub:'Real table · Bots & players',img:'tile-patti',badge:'NEW'},
 {id:'muflis',name:'Muflis Patti',cat:'cards',sub:'Lowest hand wins',img:'tile-muflis',badge:'NEW'},
 {id:'jokerpatti',name:'Joker Patti',cat:'cards',sub:'A · K · 4 · 7 are wild',img:'tile-jokerpatti',badge:'NEW'},
 {id:'redblack',name:'Red vs Black',cat:'cards',sub:'Pick the winning hand',img:'tile-redblack',badge:'HOT'},
 {id:'war',name:'Card War',cat:'cards',sub:'Higher card wins',img:'tile-war',badge:'NEW'},
 {id:'jhandi',name:'Jhandi Munda',cat:'arcade',sub:'Six dice · Six symbols',img:'tile-jhandi',badge:'NEW'},
 {id:'horse',name:'Royal Derby',cat:'arcade',sub:'Pick the winning horse',img:'tile-horse',badge:'NEW'},
 {id:'rally',name:'Rally Wheel',cat:'arcade',sub:'Spin · Pick your vehicle',img:'tile-rally',badge:'NEW'}
);
BANNERS.push(
 {img:'banner-patti',eyebrow:'NEW CARDS',title:'Teen Patti Classic',text:'Real table · Bots & players',game:'patti',cta:'PLAY NOW'},
 {img:'banner-redblack',eyebrow:'HOT CARDS',title:'Red vs Black',text:'Two hands · Pick the winner',game:'redblack',cta:'PLAY NOW'},
 {img:'banner-muflis',eyebrow:'NEW CARDS',title:'Muflis Patti',text:'The lowest hand wins',game:'muflis',cta:'PLAY NOW'},
 {img:'banner-jokerpatti',eyebrow:'NEW CARDS',title:'Joker Patti',text:'A · K · 4 · 7 are wild',game:'jokerpatti',cta:'PLAY NOW'},
 {img:'banner-war',eyebrow:'NEW CARDS',title:'Card War',text:'Higher card wins 2×',game:'war',cta:'DEAL'},
 {img:'banner-jhandi',eyebrow:'NEW DICE',title:'Jhandi Munda',text:'Six dice · up to 15×',game:'jhandi',cta:'ROLL'},
 {img:'banner-horse',eyebrow:'NEW RACE',title:'Royal Derby',text:'Six horses · Up to 12× odds',game:'horse',cta:'RACE'},
 {img:'banner-rally',eyebrow:'NEW WHEEL',title:'Rally Wheel',text:'Ten vehicles · Up to 23×',game:'rally',cta:'SPIN'}
);
const PATTI_RANKS='<ul><li><b>Trail</b> (three of a kind) — highest</li><li><b>Pure sequence</b> (straight flush)</li><li><b>Sequence</b> (straight)</li><li><b>Color</b> (flush)</li><li><b>Pair</b></li><li><b>High card</b> — lowest</li></ul><p>A-K-Q is the highest sequence; A-2-3 is the lowest sequence. Suits never break a tie.</p>';
Object.assign(RULES,{
 patti:'<p>A real table of up to 5 players. Everyone puts in the <b>boot</b>; each player gets three cards face down. On your turn you can play <b>blind</b> (cards unseen) or <b>see</b> your cards, then: <b>Chaal</b> (call: blind pays the current stake, seen pays double), <b>Raise</b> (doubles the stake), <b>Side show</b> (seen players ask the previous seen player to compare hands — the lower hand packs), <b>Show</b> (when two players are left — the hands are compared, and if equal the player who asked for the show loses) or <b>Pack</b> (fold). Last player left, or the best hand at a show, wins the pot. The house keeps 4% of each pot.</p><p>Real players share the table. If fewer than 4 real players are seated, house bots (named, marked BOT) sit with you; they play with their own cards only and can win or lose like anyone else. When 4 or more real players are present, no bots sit.</p>'+PATTI_RANKS,
 muflis:'<p>Muflis is Teen Patti with the ranking <b>reversed: the LOWEST hand wins</b>. Aces count low, so A-2-4 is the best possible hand and a trail or pure sequence is the worst.</p><p>Same table, same actions — but at a show the <b>lower</b> hand wins.</p>'+PATTI_RANKS.replace('— highest','— worst').replace('— lowest','— best'),
 jokerpatti:'<p>Like Teen Patti Classic, but every <b>Ace, King, 4 and 7</b> is a joker (★) and counts as whatever card makes the best hand. Played at the same real table with the same actions as Teen Patti Classic.</p>'+PATTI_RANKS,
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
const LITE=['#bf7d45','#4a4a56','#dd8a4a','#8e5a30','#f2efe8','#f0cc8a'],DARK=['#5e3416','#111116','#85421a','#3a1f0c','#a8a49a','#b88a44'],MANE=['#1c110a','#0a0a0e','#f0d28c','#120a06','#7c7c86','#f8f0d8'];
const leg=(sx,sy,kx,ky,fx,fy,cls,col,sock,dim)=>`<g class="lg ${cls}" style="transform-origin:${sx}px ${sy}px"><path d="M${sx} ${sy}L${kx} ${ky}" stroke="${dim?DK_FAR:col}" stroke-width="6" stroke-linecap="round" fill="none"/><g class="kn" style="transform-origin:${kx}px ${ky}px"><path d="M${kx} ${ky}L${fx} ${fy}" stroke="${dim?DK_FAR:col}" stroke-width="4.2" stroke-linecap="round" fill="none"/>${sock?`<path d="M${kx+(fx-kx)*.45} ${ky+(fy-ky)*.45}L${fx} ${fy}" stroke="#fff" stroke-width="4.4" stroke-linecap="round" fill="none"/>`:''}<path d="M${fx-2.6} ${fy+.5}h5.6l.8 3.2h-7.2z" fill="#1a0c06"/></g></g>`;
const DK_FAR='#00000055';
const horseSVG=(i)=>{
  const coat=`url(#hc${i})`,cl=DARK[i],mane=MANE[i],S=COLS[i],S2=['#fff','#ffe27a','#fff','#1a1a2a','#fff','#1a1a2a'][i],sock=i%2===1,blaze=i%2===0;
  return `<svg viewBox="0 0 120 80" aria-hidden="true"><defs><linearGradient id="hc${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${LITE[i]}"/><stop offset=".5" stop-color="${COAT[i]}"/><stop offset="1" stop-color="${cl}"/></linearGradient></defs><ellipse cx="60" cy="77.5" rx="42" ry="2.4" fill="#0004"/>`
  +leg(76,48,80,63,79,75,'p',cl,false,true)+leg(27,48,22,62,23,75,'m',cl,sock,true)
  +`<g class="tl" style="transform-origin:26px 34px"><path d="M27 31C16 27 6 33 3 49c-1 8 4 13 7 9 0-8 4-16 17-18z" fill="${mane}"/></g>`
  +`<path d="M22 38C21 28 34 22 54 23c16-1 28 1 34 9 4 8 0 18-12 22-16 4-38 2-48-4-3-4-6-8-6-12z" fill="${coat}" stroke="${cl}" stroke-width=".8"/><path d="M30 28c10-5 26-6 40-3" stroke="#fff" stroke-opacity=".28" stroke-width="3" stroke-linecap="round" fill="none"/>`
  +`<path d="M80 28C84 18 90 10 98 5l10 6c-6 7-8 19-14 33-4 6-10 8-16 4z" fill="${coat}" stroke="${cl}" stroke-width=".8"/>`
  +`<g class="hd"><ellipse cx="106" cy="14" rx="10.5" ry="6" transform="rotate(38 106 14)" fill="${coat}" stroke="${cl}" stroke-width=".8"/><ellipse cx="114" cy="23" rx="5.2" ry="4.2" transform="rotate(20 114 23)" fill="${cl}"/>${blaze?'<path d="M104 6l5 5 7 10-4 1-7-10z" fill="#fff" opacity=".92"/>':''}<path d="M100 7l3-8 4 9z" fill="${coat}" stroke="${cl}" stroke-width=".8"/><circle cx="107" cy="12" r="1.8" fill="#14080a"/><circle cx="107.6" cy="11.4" r=".6" fill="#fff"/><circle cx="116" cy="24" r="1" fill="#2a120a"/><path d="M100 12l13 10" stroke="#1a0c06" stroke-width="1.2" fill="none"/><path d="M99 4C90 4 82 12 78 29c6-9 12-14 22-18z" fill="${mane}"/></g>`
  +`<path d="M113 22C102 31 96 30 86 27" stroke="#1a0c06" stroke-width=".9" fill="none"/>`
  +`<g class="jk"><path d="M52 27l5 13" stroke="#f4f4f8" stroke-width="3.6" stroke-linecap="round"/><path d="M57 38l4 5" stroke="#1a0c06" stroke-width="3.2" stroke-linecap="round"/><rect x="49" y="30" width="15" height="10" rx="2.4" fill="${S}" stroke="#fff" stroke-width=".7"/><text x="56.5" y="38" font-size="7.6" font-weight="900" fill="${S2}" text-anchor="middle" font-family="system-ui">${i+1}</text><path d="M44 23C50 9 65 7 75 13c4 6-4 13-18 15z" fill="${S}" stroke="#fff" stroke-width=".7"/><path d="M71 19l17 8" stroke="${S}" stroke-width="3.4" stroke-linecap="round"/><circle cx="88.5" cy="27.4" r="1.9" fill="#f1c9a0"/><circle cx="77" cy="13.5" r="4.6" fill="#f1c9a0"/><path d="M72 13a5 5 0 0 1 10 0z" fill="${S}" stroke="#fff" stroke-width=".6"/><path d="M80 12.4l5 .8-4 1.4z" fill="${S2}"/></g>`
  +leg(82,48,86,63,86,75,'m',COAT[i],false,false)+leg(32,48,28,62,29,75,'p',COAT[i],sock,false)
  +`</svg>`;
};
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
let pick=0,CF={cars:['Bugatti','Lamborghini','Ferrari','Porsche','McLaren','Mercedes','BMW','Toyota','Honda','Suzuki'],slots:[1,1,2,2,2,3,3,3,3,4],pay:[23.04,23.04,11.52,11.52,11.52,7.68,7.68,7.68,7.68,5.76],wheel:null},rot=0,ro=null,spinning=false,idle=0;
/* top-down vehicles: body colour, accent colour and body type */
const V=[{c:'#1f58e8',a:'#0a1a4a',t:'super'},{c:'#ffc400',a:'#111',t:'super'},{c:'#e3182d',a:'#ffe27a',t:'super'},{c:'#d9dbe6',a:'#c0202c',t:'coupe'},{c:'#ff7a00',a:'#222',t:'super'},{c:'#8fa3bd',a:'#1a2740',t:'sedan'},{c:'#f4f6fb',a:'#2a6fe0',t:'sedan'},{c:'#c9222f',a:'#fff',t:'hatch'},{c:'#eceef4',a:'#e3182d',t:'hatch'},{c:'#2fc2a0',a:'#111',t:'bike'}];
const dk='#0b0818';
function carG(i){
  const v=V[i]||V[0],c=v.c,a=v.a;
  if(v.t==='bike')return `<g><rect x="-3.5" y="-40" width="7" height="17" rx="3" fill="${dk}"/><rect x="-3.5" y="24" width="7" height="17" rx="3" fill="${dk}"/><path d="M-5 -26 C-9 -10 -8 14 -4 26 L4 26 C8 14 9 -10 5 -26Z" fill="${c}" stroke="${dk}" stroke-width="1.2"/><rect x="-5" y="-6" width="10" height="16" rx="4" fill="${a}"/><rect x="-17" y="-28" width="34" height="4" rx="2" fill="${dk}"/><circle cx="-17" cy="-26" r="3" fill="#ffe27a"/><circle cx="17" cy="-26" r="3" fill="#ffe27a"/><circle cx="0" cy="-12" r="5" fill="#f4c9a0"/><path d="M-6 -8h12v12h-12z" fill="${a}" opacity=".8"/></g>`;
  const w=v.t==='super'?17:v.t==='coupe'?16:v.t==='sedan'?15:15.5,nose=v.t==='super'?-42:-40,tail=v.t==='hatch'?36:v.t==='sedan'?42:40;
  let g=`<g><rect x="${-w-4}" y="-27" width="5" height="14" rx="2" fill="${dk}"/><rect x="${w-1}" y="-27" width="5" height="14" rx="2" fill="${dk}"/><rect x="${-w-4}" y="18" width="5" height="14" rx="2" fill="${dk}"/><rect x="${w-1}" y="18" width="5" height="14" rx="2" fill="${dk}"/>`;
  g+=`<path d="M0 ${nose} C${w*.8} ${nose} ${w} ${nose+14} ${w} -12 L${w} ${tail-14} C${w} ${tail-2} ${w*.6} ${tail} 0 ${tail} C${-w*.6} ${tail} ${-w} ${tail-2} ${-w} ${tail-14} L${-w} -12 C${-w} ${nose+14} ${-w*.8} ${nose} 0 ${nose}Z" fill="${c}" stroke="${dk}" stroke-width="1.3"/>`;
  g+=`<path d="M${-w*.62} -15 L${w*.62} -15 L${w*.52} -3 L${-w*.52} -3Z" fill="#bfe8ff" stroke="${dk}" stroke-width=".8"/><rect x="${-w*.52}" y="-3" width="${w*1.04}" height="${v.t==='hatch'?15:17}" rx="3" fill="${a}" opacity=".92"/><path d="M${-w*.5} ${v.t==='hatch'?12:14} L${w*.5} ${v.t==='hatch'?12:14} L${w*.62} ${v.t==='hatch'?20:23} L${-w*.62} ${v.t==='hatch'?20:23}Z" fill="#9ad8ff" stroke="${dk}" stroke-width=".8"/>`;
  if(v.t==='super'){g+=`<rect x="-3" y="${nose}" width="6" height="${tail-nose}" fill="${a}" opacity=".75"/><rect x="${-w-2}" y="${tail-6}" width="${w*2+4}" height="5" rx="1.5" fill="${a}" stroke="${dk}" stroke-width=".8"/>`}
  if(v.t==='coupe'||v.t==='sedan'){g+=`<rect x="-1.6" y="${nose+2}" width="3.2" height="22" fill="${a}" opacity=".6"/>`}
  g+=`<circle cx="${-w*.6}" cy="${nose+7}" r="2.6" fill="#fff6a8"/><circle cx="${w*.6}" cy="${nose+7}" r="2.6" fill="#fff6a8"/><rect x="${-w*.8}" y="${tail-3}" width="${w*.55}" height="2.6" fill="#ff3b4e"/><rect x="${w*.25}" y="${tail-3}" width="${w*.55}" height="2.6" fill="#ff3b4e"/></g>`;
  return g;
}
const carSVG=(i,vb='-24 -46 48 92')=>`<svg viewBox="${vb}" aria-hidden="true">${carG(i)}</svg>`;
function wheelOrder(){if(CF.wheel)return CF.wheel;const n=CF.cars.length,q=CF.slots.slice(),out=[];let i=0;while(out.length<24){if(q[i%n]>0){out.push(i%n);q[i%n]--}i++}return out}
function wheelHTML(){
  const W=wheelOrder(),R=176,r0=34,pt=(r,d)=>[(r*Math.sin(d*Math.PI/180)).toFixed(2),(-r*Math.cos(d*Math.PI/180)).toFixed(2)];
  let wedge='',cars='',bulbs='';
  W.forEach((c,i)=>{
    const d0=i*15-7.5,d1=i*15+7.5,[x0,y0]=pt(R,d0),[x1,y1]=pt(R,d1),[x2,y2]=pt(r0,d1),[x3,y3]=pt(r0,d0),p=`M${x0} ${y0}A${R} ${R} 0 0 1 ${x1} ${y1}L${x2} ${y2}A${r0} ${r0} 0 0 0 ${x3} ${y3}Z`;
    wedge+=`<path class="rw-w" data-i="${i}" d="${p}" fill="${i%2?'#2a1a66':'#1c1048'}"/><path d="${p}" fill="${V[c].c}" fill-opacity=".2"/><path d="M${x0} ${y0}A${R} ${R} 0 0 1 ${x1} ${y1}" fill="none" stroke="${V[c].c}" stroke-width="7"/>`;
    cars+=`<g transform="rotate(${i*15}) translate(0,-106) scale(.78)">${carG(c)}</g>`;
    const [bx,by]=pt(R+12,i*15);bulbs+=`<circle class="rw-b b${i%2}" cx="${bx}" cy="${by}" r="3.4"/>`;
  });
  return `<div class="rw-wheel" id="g4-wheel"><svg viewBox="-200 -200 400 400"><defs><linearGradient id="rwg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff0a8"/><stop offset=".5" stop-color="#d9971a"/><stop offset="1" stop-color="#fff0a8"/></linearGradient><radialGradient id="rwh" cx=".35" cy=".3"><stop offset="0" stop-color="#fff6c8"/><stop offset=".55" stop-color="#f0b72a"/><stop offset="1" stop-color="#8a5200"/></radialGradient></defs><circle r="198" fill="url(#rwg)"/><circle r="188" fill="#241050"/>${bulbs}${wedge}${cars}<circle r="${r0+4}" fill="#241050"/><circle r="${r0}" fill="url(#rwh)" stroke="#fff3b0" stroke-width="2"/><path d="M0 -17 L5 -5 L18 -5 L8 3 L12 16 L0 8 L-12 16 L-8 3 L-18 -5 L-5 -5Z" fill="#7a3a00"/></svg></div><div class="rw-ptr"><svg viewBox="-16 -6 32 44"><defs><linearGradient id="rwp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6c8"/><stop offset="1" stop-color="#d08a10"/></linearGradient></defs><path d="M0 36 L-13 6 Q0 -6 13 6Z" fill="url(#rwp)" stroke="#7a4a00" stroke-width="1.5"/><circle cx="0" cy="10" r="4.5" fill="#e5304f"/></svg></div>`;
}
const sel=()=>{$$('.g4-cp').forEach(b=>b.classList.toggle('on',+b.dataset.c===pick));const n=$('#g4-cn');if(n)n.textContent=CF.cars[pick].toUpperCase();const o=$('#g4-co');if(o)o.textContent=x2(CF.pay[pick])};
function optsHTML(){return CF.cars.map((n,i)=>`<button class="g4-cp ${i===pick?'on':''}" data-c="${i}" style="--c:${V[i].c}"><i class="rw-ic">${carSVG(i)}</i><b>${n}</b><small>${x2(CF.pay[i])}</small></button>`).join('')}
function mount(){
  $('#rw-left').innerHTML=wheelHTML();$('#rw-opts').innerHTML=optsHTML();
  $$('.g4-cp').forEach(b=>b.onclick=()=>{if(busy)return;pick=+b.dataset.c;sel();sfx.click()});sel();
}
function fit(){const st=$('#game-stage'),box=$('#rw-left');if(!st||!box)return;const H=st.clientHeight,W=st.clientWidth;const s=Math.max(120,Math.min(H-10,Math.floor(W*(W>H?.52:.96))));box.style.setProperty('--wr',s+'px')}
async function play(){
  await instant({car:pick},async r=>{
    const w=$('#g4-wheel');w.querySelectorAll('.rw-w.hit').forEach(e=>e.classList.remove('hit'));spinning=true;document.body.classList.add('rw-spin');
    const target=360*6-(r.segment*15);rot=Math.ceil(rot/360)*360+target;
    w.style.transition='transform 4.6s cubic-bezier(.12,.62,.08,1)';w.style.transform=`rotate(${rot}deg)`;
    let k=0;const iv=setInterval(()=>{sfx.tick(k++%7)},120);await sleep(4700);clearInterval(iv);sfx.flip();
    spinning=false;document.body.classList.remove('rw-spin');
    const hit=w.querySelector(`.rw-w[data-i="${r.segment}"]`);if(hit)hit.classList.add('hit');
    $('#g4-cw').textContent=CF.cars[r.winner].toUpperCase();
    const bn=$('#rw-win');if(bn){bn.innerHTML=`<i>${carSVG(r.winner)}</i><span><small>${r.winner===pick?'YOU WIN':'WINNER'}</small><b>${CF.cars[r.winner]}</b></span>`;bn.classList.add('on');setTimeout(()=>bn.classList.remove('on'),2600)}
  },()=>$('#g4-wheel'));
}
Games.rally={open(){
  pick=0;rot=0;$('#extra-controls').innerHTML='';document.body.classList.add('rw-mode');
  stage(`<div class="rw"><div class="rw-left" id="rw-left"></div><div class="rw-right"><div class="rw-bar"><span>YOUR VEHICLE <b id="g4-cn">—</b></span><span>PAYS <b id="g4-co">—</b></span><span>LAST <b id="g4-cw">—</b></span></div><div class="rw-opts" id="rw-opts"></div></div><div class="rw-win" id="rw-win"></div></div>`);
  actions('<button class="btn-gold big" id="g4-go">SPIN</button>');$('#g4-go').onclick=play;
  mount();ro?.disconnect();ro=new ResizeObserver(fit);ro.observe($('#game-stage'));fit();
  cfg4().then(c=>{CF=c.rally;if($('#rw-left')){mount();fit()}}).catch(()=>{});
  message('Pick a vehicle, then spin the wheel.');
},close(){ro?.disconnect();document.body.classList.remove('rw-mode')},refresh(){const g=$('#g4-go');if(g){g.disabled=busy;$$('.g4-cp').forEach(b=>b.disabled=busy)}}};
})();
})();
