'use strict';
/* Ten more original games: Gem Mines, Sky Tower, Hi-Lo Cards, Lucky Dice, Star Limbo, Royal Coin,
   Fortune Wheel, Lucky Keno, Golden Scratch, Fruit Frenzy. Outcomes always come from the server;
   animation only presents them. All motion is driven by JavaScript (requestAnimationFrame), so it keeps
   working on phones that turn system animations off. */
(function(){
/* ---------- registration (lobby, banners, rules) ---------- */
META.push(
 {id:'mines',name:'Gem Mines',cat:'arcade',sub:'Find gems · Avoid mines',img:'tile-mines',badge:'NEW'},
 {id:'tower',name:'Sky Tower',cat:'arcade',sub:'Climb floors · Cash out',img:'tile-tower',badge:'NEW'},
 {id:'hilo',name:'Hi-Lo Cards',cat:'cards',sub:'Higher or lower · Build a streak',img:'tile-hilo',badge:'NEW'},
 {id:'dice',name:'Lucky Dice',cat:'arcade',sub:'Roll under or over · You set the odds',img:'tile-dice',badge:'NEW'},
 {id:'limbo',name:'Star Limbo',cat:'arcade',sub:'Pick a target · Beat the star',img:'tile-limbo',badge:'NEW'},
 {id:'coin',name:'Royal Coin',cat:'arcade',sub:'Heads or tails · 1.92×',img:'tile-coin',badge:'NEW'},
 {id:'wheel',name:'Fortune Wheel',cat:'arcade',sub:'Spin the wheel · 3 risk levels',img:'tile-wheel',badge:'NEW'},
 {id:'keno',name:'Lucky Keno',cat:'arcade',sub:'Pick up to 10 · 10 balls drawn',img:'tile-keno',badge:'NEW'},
 {id:'scratch',name:'Golden Scratch',cat:'arcade',sub:'Scratch · Match three gems',img:'tile-scratch',badge:'NEW'},
 {id:'fruit',name:'Fruit Frenzy',cat:'slots',sub:'3 reels · Classic fruit slot',img:'tile-fruit',badge:'NEW'}
);
BANNERS.push(
 {img:'banner-mines',eyebrow:'NEW ARCADE',title:'Gem Mines',text:'Open gems, dodge mines, cash out',game:'mines',cta:'PLAY NOW'},
 {img:'banner-tower',eyebrow:'NEW ARCADE',title:'Sky Tower',text:'Climb 8 floors · Pick the safe tile',game:'tower',cta:'CLIMB'},
 {img:'banner-hilo',eyebrow:'NEW CARDS',title:'Hi-Lo Cards',text:'Higher or lower · Build a streak',game:'hilo',cta:'PLAY NOW'},
 {img:'banner-dice',eyebrow:'NEW ARCADE',title:'Lucky Dice',text:'Set your own win chance',game:'dice',cta:'ROLL'},
 {img:'banner-limbo',eyebrow:'NEW ARCADE',title:'Star Limbo',text:'Aim high · Beat the star',game:'limbo',cta:'PLAY NOW'},
 {img:'banner-coin',eyebrow:'NEW ARCADE',title:'Royal Coin',text:'Heads or tails · Pays 1.92×',game:'coin',cta:'FLIP'},
 {img:'banner-wheel',eyebrow:'NEW ARCADE',title:'Fortune Wheel',text:'Up to 20× on one spin',game:'wheel',cta:'SPIN'},
 {img:'banner-keno',eyebrow:'NEW ARCADE',title:'Lucky Keno',text:'Pick your numbers · Up to 500×',game:'keno',cta:'PLAY NOW'},
 {img:'banner-scratch',eyebrow:'NEW ARCADE',title:'Golden Scratch',text:'Scratch and match three gems',game:'scratch',cta:'SCRATCH'},
 {img:'banner-fruit',eyebrow:'NEW SLOT',title:'Fruit Frenzy',text:'Classic 3 reels · Up to 500×',game:'fruit',cta:'SPIN'}
);
Object.assign(RULES,{
 mines:'<p>The board has 25 tiles hiding gems and mines. Choose from 1 to 24 mines, press START, then open tiles one at a time. Every gem raises your multiplier; more mines raise it faster.</p><ul><li>Cash out any time after your first gem.</li><li>Opening a mine loses the stake.</li><li>Mine positions are set by the server when the round starts and cannot change.</li><li>Maximum multiplier 500×.</li></ul>',
 tower:'<p>Climb 8 floors. On each floor tap one tile; some tiles are broken. Easy: 1 broken in 4. Medium: 1 in 3. Hard: 1 in 2. Expert: 2 in 3.</p><ul><li>Each safe floor raises the multiplier.</li><li>Cash out after any floor.</li><li>The server decides the floor only when you tap, so a pattern cannot be guessed.</li><li>Maximum multiplier 500×.</li></ul>',
 hilo:'<p>A card is shown. Guess whether the next card is higher or lower. A matching rank counts as a win for either guess, so the odds shown on each button already include it.</p><ul><li>Each correct guess multiplies your winnings by 0.96 ÷ chance.</li><li>Cash out after any correct guess.</li><li>You can skip to a new card for free (up to 20 times a round).</li><li>A guess that cannot lose (higher on an Ace, lower on a King) is disabled.</li></ul>',
 dice:'<p>The server rolls a number from 0.00 to 99.99. Choose Roll Under or Roll Over and set your win chance from 2% to 95%. A smaller chance pays more: payout = bet × 96 ÷ chance.</p><p>Example: 50% chance pays 1.92×; 10% pays 9.60×.</p>',
 limbo:'<p>Choose a target multiplier from 1.01× to 500×. The server then decides how high the star climbs. If the star reaches your target, you win bet × target. Chance of winning = 96 ÷ target.</p>',
 coin:'<p>Pick heads or tails. The server flips a fair coin. Win and you get 1.92× your bet.</p>',
 wheel:'<p>The wheel has 30 segments. Pick low, medium or high risk: low has more small wins, high has many empty segments but pays up to 20×. The server picks the segment; the wheel then stops on it.</p>',
 keno:'<p>Pick 1 to 10 numbers from 1 to 40. The server draws 10 numbers. The more of your picks are drawn, the more you win; the paytable below the board updates with the number of picks you made. Maximum 500×.</p>',
 scratch:'<p>A 3×3 card with nine hidden gems. Scratch with your finger or tap REVEAL ALL. Three matching gems win the prize shown for that gem (2× up to 500×). The result is decided by the server before you scratch.</p>',
 fruit:'<p>Three reels, one payline in the middle. Three matching symbols win: cherry 8×, lemon 12×, orange 20×, grape 40×, bell 80×, star 200×, seven 500×. Any two cherries on the line pay 2×.</p>'
});
let CFG=null;
async function cfg(){if(CFG)return CFG;CFG=await api('/api/games2');return CFG}

/* ---------- helpers ---------- */
const tween=(ms,fn,ease=t=>t)=>new Promise(res=>{const t0=performance.now();const f=now=>{const t=Math.min(1,(now-t0)/ms);fn(ease(t),t);t<1?requestAnimationFrame(f):res()};requestAnimationFrame(f)});
const easeOut=t=>1-Math.pow(1-t,3),easeIO=t=>t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;
const f2=x=>Math.floor(x*100+1e-9)/100;
const x2=n=>Number(n).toFixed(2)+'×';
const num=n=>String(n);
function fail(e){if(!e.silent){message(e.message,'lose');toast(e.message)}}
async function settleFx(r,balance,el){
  setBalance(balance,true);
  const won=r.payout>r.bet;
  if(r.payout>0){
    sfx.win(won?Math.min(3,winLevel(r.payout,r.bet)+1):1);sfx.coins(won?8:3);
    if(el){const rc=el.getBoundingClientRect();Fx.burst(rc.left+rc.width/2,rc.top+rc.height/2,won?20+winLevel(r.payout,r.bet)*20:10)}
    await setWin(r.payout);
  }else sfx.lose();
  message(`${r.label} · ${fmt(r.payout)} VC returned`,won?'win':(r.payout<r.bet?'lose':''));
  
}
async function instant(extra,animate,el){
  if(busy)return;lock(true);setWin(0,false);
  let data;
  try{data=await startRound(extra)}catch(e){fail(e);lock(false);return}
  round=data.round;
  try{await animate(data.round);await settleFx(data.round,data.balance,typeof el==='function'?el():el)}
  catch(e){fail(e)}finally{lock(false)}
}
const stage=html=>{$('#game-stage').innerHTML=`<div class="g2">${html}</div>`};
const actions=html=>{$('#game-actions').innerHTML=`<div class="act">${html}</div>`};
const hud=(a,b,c)=>`<div class="g2-hud"><div><small>${a[0]}</small><b id="${a[1]}">${a[2]}</b></div><div class="mid"><small>${b[0]}</small><b id="${b[1]}">${b[2]}</b></div><div><small>${c[0]}</small><b id="${c[1]}">${c[2]}</b></div></div>`;
const GEM='💎',BOMB='💣';

/* ================= GEM MINES ================= */
(function(){
let ro=null,minesN=3;
const MM=(k,n)=>{let m=.96;for(let i=0;i<n;i++)m*=(25-i)/(25-k-i);return Math.min(500,Math.floor(m*100+1e-9)/100)};
const CHEST=`<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M6 28c0-12 11-20 26-20s26 8 26 20z" fill="url(#vaWood)" stroke="#3a1e08" stroke-width="1.500"/><rect x="6" y="28" width="52" height="27" rx="3" fill="url(#vaWood)" stroke="#3a1e08" stroke-width="1.500"/><path d="M6 28h52M18 9v19M46 9v19M18 28v27M46 28v27" stroke="url(#vaGold)" stroke-width="4"/><rect x="26" y="24" width="12" height="12" rx="2" fill="url(#vaGold)" stroke="#7a4a08" stroke-width="1.500"/></svg>`;
const sel=()=>minesN;
let MLIST=Array.from({length:24},(_,i)=>i+1);
function ladder(){const el=$('#mn-ladder');if(!el)return;const k=sel(),got=round&&round.game==='mines'&&round.status==='active'?round.picked.length:(round&&round.game==='mines'&&round.status==='done'?round.picked.length:0);
  const max=Math.min(25-k,12);el.innerHTML=Array.from({length:max},(_,i)=>`<div class="mn-step ${i<got?'done':i===got?'now':''}"><i>${CHEST}</i><b>${i+1}</b><small>${MM(k,i+1).toFixed(2)}</small></div>`).join('');const n=el.querySelector('.now');if(n)el.scrollLeft=Math.max(0,n.offsetLeft-el.clientWidth/2)}
function paint(r){
  $$('#mn-grid .mn-t').forEach(b=>{const i=+b.dataset.i;const open=r&&r.picked.includes(i);b.classList.toggle('gem',!!open);b.innerHTML=open?CHEST:'';b.classList.remove('bomb','ghost','boom');
    if(r&&r.status==='done'&&r.bombs&&r.bombs.includes(i)){b.classList.add(i===r.hit?'boom':'ghost');b.textContent=BOMB}});
  const act0=r&&r.status==='active',nx=act0&&r.next?r.next:(r?null:MM(sel(),1));
  const nm=$('#mn-nextcash');if(nm)nm.textContent=fmt(Math.floor(bet*(r&&r.status==='active'&&r.next?r.next:MM(sel(),1))));
  const mc=$('#mn-minecount');if(mc)mc.textContent=sel();
  ladder();
  $('#mn-mult').textContent=r&&r.picked.length?x2(r.multiplier):'0×';
  $('#mn-next').textContent=r&&r.status==='active'&&r.next?x2(r.next):(r&&r.status==='active'?'—':x2(MM(sel(),1)));
  $('#mn-cash').textContent=r&&r.picked.length?fmt(Math.floor(r.bet*r.multiplier)):'0';
  const c=$('#mn-collect');if(c)c.textContent=r&&r.picked.length?'COLLECT '+fmt(Math.floor(r.bet*r.multiplier)):'COLLECT';
  $$('#mn-grid .mn-t').forEach(b=>b.disabled=!(r&&r.status==='active')||busy||b.classList.contains('gem'));
}
function buttons(){
  const act=roundActive()&&round.game==='mines';
  $('#mn-idle').classList.toggle('hidden',act);$('#mn-play').classList.toggle('hidden',!act);
  $('#mn-start').disabled=busy;$('#mn-start').textContent=round&&round.status==='done'&&round.game==='mines'?'PLAY AGAIN':'START';
  if(act){$('#mn-collect').disabled=busy||!round.picked.length;$('#mn-rand').disabled=busy;paint(round)}
}
async function start(){
  if(busy)return;lock(true);setWin(0,false);paint(null);message('Placing mines…');
  try{const data=await startRound({mines:sel()});round=data.round;setBalance(data.balance,false);message('Open a tile to find a gem. '+round.mines+' mines hidden.');paint(round)}
  catch(e){fail(e)}finally{lock(false);buttons()}
}
async function pick(i){
  if(busy||!roundActive())return;lock(true);
  try{
    const data=await sendAction('pick',{index:i});round=data.round;const r=round;
    if(r.status==='active'){sfx.tick(r.picked.length);paint(r);message(`${r.picked.length} gem${r.picked.length>1?'s':''} · next tile pays ${x2(r.next)}`)}
    else if(r.payout>0){sfx.tick(r.picked.length);paint(r);await settleFx(r,data.balance,$('#mn-grid'))}
    else{paint(r);const t=$(`#mn-grid .mn-t[data-i="${i}"]`);sfx.boom();const rc=t.getBoundingClientRect();Fx.confetti(rc.left+rc.width/2,rc.top+rc.height/2,30);await sleep(300);await settleFx(r,data.balance,null)}
  }catch(e){fail(e)}finally{lock(false);buttons();refreshControls()}
}
async function collect(){
  if(busy||!roundActive())return;lock(true);
  try{const data=await sendAction('collect');round=data.round;paint(round);await settleFx(round,data.balance,$('#mn-grid'))}
  catch(e){fail(e)}finally{lock(false);buttons();refreshControls()}
}
function rand(){if(busy||!roundActive())return;const free=$$('#mn-grid .mn-t').filter(b=>!b.classList.contains('gem'));if(free.length)pick(+free[Math.floor(Math.random()*free.length)].dataset.i)}
function open(){
  document.body.classList.add('mn-mode');
  cfg().then(c=>{if(c&&c.mines&&c.mines.length)MLIST=c.mines}).catch(()=>{});
  $('#extra-controls').innerHTML='';
  stage(`<div class="mn2"><div class="mn-grid" id="mn-grid">${Array.from({length:25},(_,i)=>`<button class="mn-t" data-i="${i}" aria-label="Tile ${i+1}" disabled></button>`).join('')}</div>
   <div class="mn-side"><div class="mn-ladder" id="mn-ladder"></div>
    <div class="mn-mines"><button id="mn-minus" aria-label="Fewer mines">\u2212</button><div><i class="mn-bomb">\u{1F4A3}</i><small>Mines</small><b id="mn-minecount">3</b></div><button id="mn-plus" aria-label="More mines">+</button></div>
    <div class="mn-win"><div class="nw"><small>Next Win</small><span><i>${CHEST}</i><b id="mn-next">1.09×</b></span><em><u></u><span id="mn-nextcash">0</span></em></div><div class="yw"><small>You Win</small><span><i>${CHEST}</i><b id="mn-mult">0×</b></span><em><u></u><span id="mn-cash">0</span></em></div></div></div></div>`);
  const chg=d=>{if(busy||roundActive())return;let i=MLIST.indexOf(minesN);i=Math.max(0,Math.min(MLIST.length-1,i+d));minesN=MLIST[i];sfx.click();paint(null)};
  $('#mn-minus').onclick=()=>chg(-1);$('#mn-plus').onclick=()=>chg(1);
  $$('#mn-grid .mn-t').forEach(b=>b.onclick=()=>pick(+b.dataset.i));
  actions('<div class="act2" id="mn-idle"><button class="btn-gold big" id="mn-start">START</button></div><div class="act2 hidden" id="mn-play"><button class="btn-outline" id="mn-rand">RANDOM TILE</button><button class="btn-gold big" id="mn-collect">COLLECT</button></div>');
  $('#mn-start').onclick=start;$('#mn-collect').onclick=collect;$('#mn-rand').onclick=rand;
  paint(null);buttons();
}
async function restore(r,balance){
  await cfg().catch(()=>{});minesN=r.mines;lock(true);
  try{round=r;paint(r);message(r.status==='active'?`${r.picked.length} gems found · next tile pays ${r.next?x2(r.next):'—'}`:r.label)}finally{lock(false);buttons()}
}
Games.mines={open,close(){document.body.classList.remove('mn-mode')},refresh:()=>{if($('#mn-start')){buttons();if(!roundActive())paint(round&&round.game==='mines'&&round.status==='done'?round:null)}},restore};
})();

/* ================= SKY TOWER ================= */
(function(){
const mult=(c,d,n)=>Math.min(c.max,f2(c.edge/Math.pow((c.tower[d].w-c.tower[d].b)/c.tower[d].w,n)));
const diff=()=>$('#tw-diff')?.value||'easy';
let C=null,width=4;
const DESC={easy:'Easy · 1 broken tile in 4',medium:'Medium · 1 broken in 3',hard:'Hard · 1 broken in 2',expert:'Expert · 2 broken in 3'};
function build(d){
  width=C.tower[d].w;const F=C.floors;
  $('#tw-floors').innerHTML=Array.from({length:F},(_,k)=>{const fl=F-k;return `<div class="tw-row" data-f="${fl}"><span class="tw-n">${fl}</span><div class="tw-tiles" style="grid-template-columns:repeat(${width},1fr)">${Array.from({length:width},(_,c)=>`<button class="tw-t" data-f="${fl}" data-c="${c}" disabled></button>`).join('')}</div><span class="tw-m">${x2(mult(C,d,fl))}</span></div>`}).join('');
  $$('#tw-floors .tw-t').forEach(b=>b.onclick=()=>pick(+b.dataset.c));
}
function paint(r){
  if(!C)return;
  const F=C.floors;
  $$('#tw-floors .tw-row').forEach(row=>{
    const fl=+row.dataset.f,done=r&&fl<=r.picks.length,cur=r&&r.status==='active'&&fl===r.picks.length+1;
    row.classList.toggle('cur',!!cur);row.classList.toggle('done',!!done);
    [...row.querySelectorAll('.tw-t')].forEach(b=>{const c=+b.dataset.c;b.className='tw-t';b.textContent='';b.disabled=!(cur&&!busy);
      if(done){const bombs=r.history[fl-1]||[];if(bombs.includes(c))b.classList.add('bad');b.textContent=bombs.includes(c)?'✕':(r.picks[fl-1]===c?'★':'');if(r.picks[fl-1]===c)b.classList.add('mine');}});
  });
  $('#tw-mult').textContent=x2(r?.multiplier||1);$('#tw-next').textContent=r&&r.status==='active'&&r.next?x2(r.next):'—';
  $('#tw-cash').textContent=r&&r.picks.length?fmt(Math.floor(r.bet*r.multiplier)):'0';
  const c=$('#tw-collect');if(c)c.textContent=r&&r.picks.length?'COLLECT '+fmt(Math.floor(r.bet*r.multiplier)):'COLLECT';
}
function buttons(){
  const act=roundActive()&&round.game==='tower';
  $('#tw-idle').classList.toggle('hidden',act);$('#tw-play').classList.toggle('hidden',!act);
  $('#tw-start').disabled=busy;$('#tw-start').textContent=round&&round.status==='done'&&round.game==='tower'?'PLAY AGAIN':'START CLIMB';
  if(act){$('#tw-collect').disabled=busy||!round.picks.length;paint(round)}
}
async function start(){
  if(busy)return;lock(true);setWin(0,false);
  try{await cfg();C=CFG;build(diff());paint(null);const data=await startRound({difficulty:diff()});round=data.round;setBalance(data.balance,false);paint(round);message('Pick a tile on floor 1.')}
  catch(e){fail(e)}finally{lock(false);buttons()}
}
async function pick(c){
  if(busy||!roundActive())return;lock(true);
  try{
    const data=await sendAction('pick',{index:c});round=data.round;const r=round;
    if(r.fell){paint(r);sfx.boom();const rc=$('#tw-floors').getBoundingClientRect();Fx.confetti(rc.left+rc.width/2,rc.top+rc.height/2,26);await sleep(300);await settleFx(r,data.balance,null)}
    else if(r.status==='done'){sfx.hop();paint(r);await settleFx(r,data.balance,$('#tw-floors'))}
    else{sfx.hop();paint(r);message(`Floor ${r.picks.length} cleared · next floor pays ${x2(r.next)}`)}
  }catch(e){fail(e)}finally{lock(false);buttons();refreshControls()}
}
async function collect(){
  if(busy||!roundActive())return;lock(true);
  try{const data=await sendAction('collect');round=data.round;paint(round);await settleFx(round,data.balance,$('#tw-floors'))}
  catch(e){fail(e)}finally{lock(false);buttons();refreshControls()}
}
async function open(){
  $('#extra-controls').innerHTML=`<select id="tw-diff" aria-label="Difficulty">${Object.keys(DESC).map(k=>`<option value="${k}">${DESC[k]}</option>`).join('')}</select>`;
  stage(hud(['MULTIPLIER','tw-mult','1.00×'],['NEXT FLOOR','tw-next','—'],['CASH OUT','tw-cash','0'])+'<div class="tw-floors" id="tw-floors"></div>');
  actions('<div class="act2" id="tw-idle"><button class="btn-gold big" id="tw-start">START CLIMB</button></div><div class="act2 hidden" id="tw-play"><button class="btn-gold big" id="tw-collect">COLLECT</button></div>');
  $('#tw-start').onclick=start;$('#tw-collect').onclick=collect;
  $('#tw-diff').onchange=async()=>{sfx.click();if(!roundActive()){await cfg();C=CFG;build(diff());paint(null)}};
  try{await cfg();C=CFG;build(diff());paint(null)}catch(e){fail(e)}
  buttons();
}
async function restore(r,balance){
  await cfg();C=CFG;$('#tw-diff').value=r.difficulty;build(r.difficulty);lock(true);
  try{round=r;paint(r);message(r.status==='active'?`Floor ${r.picks.length} cleared · next floor pays ${r.next?x2(r.next):'—'}`:r.label)}finally{lock(false);buttons()}
}
Games.tower={open,close(){},refresh:()=>{if($('#tw-start'))buttons()},restore};
})();

/* ================= HI-LO CARDS ================= */
(function(){
const R=['A','2','3','4','5','6','7','8','9','10','J','Q','K'],S=['♠','♥','♦','♣'];
let suitSeed=0;
const suit=(n)=>S[(n*3+suitSeed)%4],red=s=>s==='♥'||s==='♦';
const face=(rank)=>{const s=suit(rank);return `<span class="hl-r ${red(s)?'red':''}">${R[rank-1]}</span><span class="hl-s ${red(s)?'red':''}">${s}</span>`};
function paint(r){
  const c=$('#hl-card');c.classList.remove('back');c.innerHTML=r?face(r.card):'<span class="hl-q">?</span>';if(!r)c.classList.add('back');
  $('#hl-mult').textContent=x2(r?.multiplier||1);
  $('#hl-cash').textContent=r&&r.steps?fmt(Math.floor(r.bet*r.multiplier)):'0';
  $('#hl-trail').innerHTML=(r?.trail||[]).slice(-8).map(t=>`<i class="${t.ok===false?'bad':''}">${R[t.from-1]}${t.dir==='hi'?'↑':'↓'}${R[t.to-1]}</i>`).join('');
  const act=r&&r.status==='active';
  const hi=$('#hl-hi'),lo=$('#hl-lo');
  if(hi){hi.disabled=!act||busy||r.hiNext==null;lo.disabled=!act||busy||r.loNext==null;
    hi.innerHTML=act&&r.hiNext!=null?`HIGHER OR SAME<small>${(r.hiChance*100).toFixed(0)}% · ${x2(r.hiNext)}</small>`:'HIGHER OR SAME<small>—</small>';
    lo.innerHTML=act&&r.loNext!=null?`LOWER OR SAME<small>${(r.loChance*100).toFixed(0)}% · ${x2(r.loNext)}</small>`:'LOWER OR SAME<small>—</small>';
    $('#hl-skip').disabled=!act||busy||r.skips>=20;$('#hl-collect').disabled=!act||busy||!r.steps;
    $('#hl-collect').textContent=r&&r.steps?'COLLECT '+fmt(Math.floor(r.bet*r.multiplier)):'COLLECT';}
}
async function flip(html){const c=$('#hl-card');await tween(160,t=>{c.style.transform=`scaleX(${1-t})`},easeOut);c.innerHTML=html;await tween(180,t=>{c.style.transform=`scaleX(${t})`},easeOut);c.style.transform=''}
function buttons(){
  const act=roundActive()&&round.game==='hilo';
  $('#hl-idle').classList.toggle('hidden',act);$('#hl-play').classList.toggle('hidden',!act);
  $('#hl-start').disabled=busy;$('#hl-start').textContent=round&&round.status==='done'&&round.game==='hilo'?'PLAY AGAIN':'DEAL CARD';
  if(act)paint(round);
}
async function start(){
  if(busy)return;lock(true);setWin(0,false);suitSeed=Math.floor(Math.random()*4);
  try{const data=await startRound({});round=data.round;setBalance(data.balance,false);sfx.card();paint(round);message('Will the next card be higher or lower?')}
  catch(e){fail(e)}finally{lock(false);buttons()}
}
async function guess(dir){
  if(busy||!roundActive())return;lock(true);
  try{
    const prev=round.card;const data=await sendAction(dir);const r=data.round;
    suitSeed=(suitSeed+1)%4;sfx.card();await flip(face(r.card));
    round=r;
    if(r.status==='active'){sfx.win(1);paint(r);message(`Correct! ${x2(r.multiplier)} so far — go on or collect`)}
    else if(r.payout>0){paint(r);await settleFx(r,data.balance,$('#hl-card'))}
    else{if(r.trail.length)r.trail[r.trail.length-1].ok=false;paint(r);$('#hl-card').classList.add('shake');await sleep(350);$('#hl-card').classList.remove('shake');await settleFx(r,data.balance,null)}
  }catch(e){fail(e)}finally{lock(false);buttons();refreshControls()}
}
async function skip(){
  if(busy||!roundActive())return;lock(true);
  try{const data=await sendAction('skip');suitSeed=(suitSeed+1)%4;sfx.card();await flip(face(data.round.card));round=data.round;paint(round)}
  catch(e){fail(e)}finally{lock(false);buttons();refreshControls()}
}
async function collect(){
  if(busy||!roundActive())return;lock(true);
  try{const data=await sendAction('collect');round=data.round;paint(round);await settleFx(round,data.balance,$('#hl-card'))}
  catch(e){fail(e)}finally{lock(false);buttons();refreshControls()}
}
function open(){
  $('#extra-controls').innerHTML='';
  stage(hud(['MULTIPLIER','hl-mult','1.00×'],['HI-LO','hl-title','CARDS'],['CASH OUT','hl-cash','0'])+'<div class="hl-table"><div class="hl-card back" id="hl-card"><span class="hl-q">?</span></div><div class="hl-trail" id="hl-trail"></div></div>');
  actions('<div class="act2" id="hl-idle"><button class="btn-gold big" id="hl-start">DEAL CARD</button></div><div class="act2 hl-pl hidden" id="hl-play"><div class="hl-row"><button class="btn-outline hl-b up" id="hl-hi">HIGHER OR SAME</button><button class="btn-outline hl-b dn" id="hl-lo">LOWER OR SAME</button></div><div class="hl-row"><button class="btn-outline" id="hl-skip">SKIP CARD</button><button class="btn-gold" id="hl-collect">COLLECT</button></div></div>');
  $('#hl-start').onclick=start;$('#hl-hi').onclick=()=>guess('hi');$('#hl-lo').onclick=()=>guess('lo');$('#hl-skip').onclick=skip;$('#hl-collect').onclick=collect;
  buttons();
}
async function restore(r){lock(true);try{round=r;paint(r);message(r.status==='active'?`${x2(r.multiplier)} so far — go on or collect`:r.label)}finally{lock(false);buttons()}}
Games.hilo={open,close(){},refresh:()=>{if($('#hl-start'))buttons()},restore};
})();

/* ================= LUCKY DICE ================= */
(function(){
let dir='under';
const chance=()=>+($('#dc-chance')?.value||50);
const mult=()=>f2(.96*100/chance());
function info(){
  const ch=chance();$('#dc-ch').textContent=ch+'%';$('#dc-mu').textContent=x2(mult());
  $('#dc-under').classList.toggle('on',dir==='under');$('#dc-over').classList.toggle('on',dir==='over');
  const z=$('#dc-zone');if(dir==='under'){z.style.left='0';z.style.right=(100-ch)+'%'}else{z.style.right='0';z.style.left=(100-ch)+'%'}
  $('#dc-lbl').textContent=dir==='under'?`Roll UNDER ${ch.toFixed(2)}`:`Roll OVER ${(100-ch).toFixed(2)} or higher`;
}
async function roll(){
  await instant({dir,chance:chance()},async r=>{
    const num=$('#dc-num'),mk=$('#dc-mark');num.className='dc-num';mk.style.opacity='0';
    sfx.spin();
    await tween(900,(t)=>{num.textContent=(Math.random()*99.99).toFixed(2);if(Math.random()<.35)sfx.tick(Math.floor(Math.random()*8))});
    num.textContent=r.roll.toFixed(2);mk.style.left=r.roll+'%';mk.style.opacity='1';mk.className='dc-mark '+(r.win?'win':'lose');
    num.className='dc-num '+(r.win?'win':'lose');sfx.chip();await sleep(250);
  },()=>$('#dc-num'));
}
function open(){
  dir='under';
  $('#extra-controls').innerHTML='';
  stage(`<div class="dc"><div class="dc-top"><div><small>WIN CHANCE</small><b id="dc-ch">50%</b></div><div><small>PAYOUT</small><b id="dc-mu">1.92×</b></div></div><div class="dc-num" id="dc-num">00.00</div><div class="dc-lbl" id="dc-lbl"></div><div class="dc-track"><i class="dc-zone" id="dc-zone"></i><i class="dc-mark" id="dc-mark"></i></div><div class="dc-scale"><span>0</span><span>25</span><span>50</span><span>75</span><span>100</span></div><div class="dc-ctl"><div class="dc-dir"><button id="dc-under" class="btn-outline on">ROLL UNDER</button><button id="dc-over" class="btn-outline">ROLL OVER</button></div><input type="range" id="dc-chance" min="2" max="95" step="1" value="50" aria-label="Win chance"></div></div>`);
  actions('<button class="btn-gold big" id="dc-go">ROLL DICE</button>');
  $('#dc-go').onclick=roll;$('#dc-chance').oninput=()=>{info();sfx.tick(Math.round(chance()/12))};
  $('#dc-under').onclick=()=>{dir='under';info();sfx.click()};$('#dc-over').onclick=()=>{dir='over';info();sfx.click()};
  info();
}
Games.dice={open,close(){},refresh:()=>{const g=$('#dc-go');if(g){g.disabled=busy;$('#dc-chance').disabled=busy;$('#dc-under').disabled=busy;$('#dc-over').disabled=busy}}};
})();

/* ================= STAR LIMBO ================= */
(function(){
const target=()=>{const v=parseFloat($('#lb-target')?.value);return Number.isFinite(v)?Math.round(v*100)/100:NaN};
function info(){const t=target();const ok=t>=1.01&&t<=500;$('#lb-ch').textContent=ok?(96/t).toFixed(t>=20?2:1)+'%':'—';$('#lb-pay').textContent=ok?fmt(Math.floor(bet*t)):'—';$('#lb-go').disabled=busy||!ok}
async function go(){
  const t=target();if(!(t>=1.01&&t<=500)){toast('Choose a target between 1.01× and 500×.');return}
  const big=$('#lb-big'),star=$('#lb-star');
  await instant({target:t},async r=>{
    big.className='lb-big';big.textContent='1.00×';sfx.drop();
    const top=r.result,ms=Math.min(2600,700+Math.log10(Math.max(1.01,top))*900);
    await tween(ms,(p)=>{const m=Math.pow(top,p);big.textContent=x2(Math.max(1,m));star.style.bottom=(8+Math.min(1,Math.log(m)/Math.log(Math.max(2,Math.min(500,Math.max(top,t*1.05)))))*70)+'%';if(Math.random()<.2)sfx.tick(Math.min(12,Math.floor(Math.log2(m+1)*2)))},easeOut);
    big.textContent=x2(top);big.className='lb-big '+(r.win?'win':'lose');if(r.win)sfx.chip();
    await sleep(250);
  },()=>$('#lb-big'));
  star.style.bottom='8%';
}
function open(){
  $('#extra-controls').innerHTML='';
  stage(`<div class="lb"><div class="lb-sky"><i class="lb-line" id="lb-line"></i><i class="lb-star" id="lb-star">★</i></div><div class="lb-big" id="lb-big">1.00×</div><div class="lb-ctl"><label>TARGET<input id="lb-target" type="number" inputmode="decimal" min="1.01" max="500" step="0.01" value="2.00"></label><div><small>WIN CHANCE</small><b id="lb-ch">48%</b></div><div><small>PAYOUT</small><b id="lb-pay">—</b></div></div><div class="lb-pre">${[1.5,2,3,5,10,50,100].map(v=>`<button class="btn-outline" data-t="${v}">${v}×</button>`).join('')}</div></div>`);
  actions('<button class="btn-gold big" id="lb-go">LAUNCH STAR</button>');
  $('#lb-go').onclick=go;$('#lb-target').oninput=info;$$('.lb-pre [data-t]').forEach(b=>b.onclick=()=>{$('#lb-target').value=(+b.dataset.t).toFixed(2);info();sfx.click()});
  info();
}
Games.limbo={open,close(){},refresh:()=>{if($('#lb-go')){$('#lb-target').disabled=busy;info()}}};
})();

/* ================= ROYAL COIN ================= */
(function(){
let pick='heads',angle=0;
const draw=a=>{const c=$('#cn-coin');if(c)c.style.transform=`translateY(${-Math.sin(((a%360)/360)*Math.PI)*0}px) rotateY(${a}deg)`};
async function flip(){
  await instant({pick},async r=>{
    const coin=$('#cn-coin'),shadow=$('#cn-shadow'),cur=angle%360,end=angle-cur+360*(5+Math.floor(Math.random()*2))+(r.side==='tails'?180:0);
    sfx.flip();
    await tween(1700,(t)=>{const a=angle+(end-angle)*t,lift=Math.sin(Math.PI*t)*110;coin.style.transform=`translateY(${-lift}px) rotateY(${a}deg)`;shadow.style.transform=`scale(${1-lift/260})`;shadow.style.opacity=String(.6-lift/260);if(Math.random()<.14)sfx.tick(6)},easeOut);
    angle=end;coin.style.transform=`rotateY(${angle}deg)`;sfx.chip();
  },()=>$('#cn-coin'));
}
function sel(){$('#cn-h').classList.toggle('on',pick==='heads');$('#cn-t').classList.toggle('on',pick==='tails')}
function open(){
  pick='heads';angle=0;$('#extra-controls').innerHTML='';
  stage(`<div class="cn"><div class="cn-arena"><div class="cn-coin" id="cn-coin"><div class="cn-face f">♛<small>HEADS</small></div><div class="cn-face b">★<small>TAILS</small></div></div><i class="cn-shadow" id="cn-shadow"></i></div><div class="cn-pick"><button id="cn-h" class="btn-outline on">♛ HEADS</button><button id="cn-t" class="btn-outline">★ TAILS</button></div><div class="cn-pay">Win pays <b>1.92×</b></div></div>`);
  actions('<button class="btn-gold big" id="cn-go">FLIP COIN</button>');
  $('#cn-go').onclick=flip;$('#cn-h').onclick=()=>{pick='heads';sel();sfx.click()};$('#cn-t').onclick=()=>{pick='tails';sel();sfx.click()};
}
Games.coin={open,close(){},refresh:()=>{const g=$('#cn-go');if(g){g.disabled=busy;$('#cn-h').disabled=busy;$('#cn-t').disabled=busy}}};
})();

/* ================= FORTUNE WHEEL ================= */
(function(){
let lastHit=-1,canvas,c,rot=0,segs=[],ro=null,hist=[],spinning=false,lastMult=null,idleT=0;
const risk=()=>$('#wh-risk')?.value||'medium';
const col=m=>m===0?['#2a1a55','#3a2670']:m<2?['#6a4cf0','#8a6cff']:m<3?['#18b6c8','#38d6e8']:m<6?['#2fdc8a','#5fe8a8']:m<12?['#ffb02e','#ffd36b']:['#ff4d6d','#ff8aa0'];
function size(){const dpr=Math.min(2,devicePixelRatio||1),w=canvas.clientWidth,h=canvas.clientHeight;if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)}c.setTransform(dpr,0,0,dpr,0,0);return {W:w,H:h}}
function draw(hit=-1){
  if(!canvas)return;const {W,H}=size();c.clearRect(0,0,W,H);
  const T=performance.now()/1000,n=segs.length||30,a=Math.PI*2/n,R=Math.min(W,H-58)/2-18,cx=W/2,cy=H/2+16;
  /* backdrop: glow + slow light beams */
  const bg=c.createRadialGradient(cx,cy,R*.3,cx,cy,Math.max(W,H)*.75);bg.addColorStop(0,'#4a1a9a');bg.addColorStop(.55,'#1c0a4a');bg.addColorStop(1,'#07020f');c.fillStyle=bg;c.fillRect(0,0,W,H);
  c.save();c.translate(cx,cy);c.rotate(T*.08);c.fillStyle='rgba(255,210,120,.06)';for(let i=0;i<12;i++){c.rotate(Math.PI/6);c.beginPath();c.moveTo(0,0);c.lineTo(Math.max(W,H),-34);c.lineTo(Math.max(W,H),34);c.closePath();c.fill()}c.restore();
  for(let i=0;i<26;i++){const x=(i*97.3)%W,y=(i*53.7+T*6*(1+i%3))%H;c.fillStyle='rgba(255,255,255,'+(.15+.25*Math.abs(Math.sin(T*1.3+i)))+')';c.fillRect(x,y,1.6,1.6)}
  c.save();c.translate(cx,cy);
  /* gold rim with chasing bulbs */
  const rg=c.createLinearGradient(-R,-R,R,R);rg.addColorStop(0,'#fff0a8');rg.addColorStop(.5,'#d9971a');rg.addColorStop(1,'#fff0a8');
  c.shadowColor='rgba(255,180,40,.8)';c.shadowBlur=26;c.beginPath();c.arc(0,0,R+18,0,7);c.fillStyle=rg;c.fill();c.shadowBlur=0;
  c.beginPath();c.arc(0,0,R+12,0,7);c.fillStyle='#2a0f52';c.fill();
  const fast=spinning?10:2.5;
  for(let i=0;i<n*1;i++){const ang=i*a-Math.PI/2,lit=((i+Math.floor(T*fast))%2)===0;c.beginPath();c.arc(Math.cos(ang)*(R+15),Math.sin(ang)*(R+15),3.1,0,7);c.fillStyle=lit?'#fffbe0':'#8a5a10';if(lit){c.shadowColor='#ffe27a';c.shadowBlur=9}c.fill();c.shadowBlur=0}
  c.save();c.rotate(rot);
  for(let i=0;i<n;i++){
    const m=segs[i]??0,[c1,c2]=col(m),a0=i*a-a/2-Math.PI/2,a1=(i+1)*a-a/2-Math.PI/2;
    c.beginPath();c.moveTo(0,0);c.arc(0,0,R,a0,a1);c.closePath();
    const g=c.createRadialGradient(0,0,R*.15,0,0,R);g.addColorStop(0,c1);g.addColorStop(.75,c2);g.addColorStop(1,c1);c.fillStyle=g;c.fill();
    /* gloss */
    const gl=c.createLinearGradient(0,-R,0,0);gl.addColorStop(0,'rgba(255,255,255,.28)');gl.addColorStop(.5,'rgba(255,255,255,0)');c.fillStyle=gl;c.fill();
    if(i===hit){c.fillStyle='rgba(255,255,255,.45)';c.fill()}
    c.lineWidth=1.4;c.strokeStyle='rgba(255,226,140,.85)';c.stroke();
    c.save();c.rotate(i*a);
    if(m>0){const txt=(m%1?m.toFixed(1):m)+'×',big=m>=6;c.font=`900 ${Math.max(10,R*(big?.12:.1))}px system-ui,sans-serif`;c.textAlign='center';c.textBaseline='middle';c.lineWidth=Math.max(2.5,R*.022);c.strokeStyle='rgba(20,5,40,.85)';c.lineJoin='round';c.strokeText(txt,0,-R*.8);c.fillStyle=m>=12?'#fff4a8':'#fff';c.fillText(txt,0,-R*.8);
      if(m>=6){c.fillStyle='#fff8c0';c.font=`${Math.max(8,R*.07)}px system-ui`;c.fillText('★',0,-R*.62)}}
    else{c.fillStyle='rgba(255,255,255,.28)';c.font=`900 ${Math.max(9,R*.09)}px system-ui,sans-serif`;c.textAlign='center';c.textBaseline='middle';c.fillText('✕',0,-R*.8)}
    c.restore();
  }
  /* pegs */
  for(let i=0;i<n;i++){const ang=i*a-a/2-Math.PI/2;c.beginPath();c.arc(Math.cos(ang)*(R-3),Math.sin(ang)*(R-3),2.6,0,7);c.fillStyle='#fff3b0';c.shadowColor='#ffcf4a';c.shadowBlur=5;c.fill();c.shadowBlur=0}
  c.restore();
  /* hub */
  const hr=R*.24,hg=c.createRadialGradient(-hr*.3,-hr*.3,2,0,0,hr);hg.addColorStop(0,'#fff6c8');hg.addColorStop(.5,'#f0b72a');hg.addColorStop(1,'#8a5200');
  c.beginPath();c.arc(0,0,hr+5,0,7);c.fillStyle='#2a0f52';c.fill();c.beginPath();c.arc(0,0,hr,0,7);c.fillStyle=hg;c.fill();c.lineWidth=2;c.strokeStyle='#fff3b0';c.stroke();
  c.textAlign='center';c.textBaseline='middle';
  if(lastMult!=null&&!spinning){c.fillStyle='#3a1a00';c.font=`900 ${hr*.8}px system-ui,sans-serif`;c.fillText((lastMult%1?lastMult.toFixed(1):lastMult)+'×',0,1)}
  else{c.fillStyle='#7a3a00';c.font=`900 ${hr*1.2}px system-ui,sans-serif`;c.fillText('★',0,2)}
  /* pointer: wobbles as the pegs pass it */
  const wob=spinning?Math.sin((((-rot%a)+a)%a)/a*Math.PI)*.35:0;
  c.save();c.translate(0,-R-6);c.rotate(wob);c.shadowColor='rgba(0,0,0,.7)';c.shadowBlur=8;c.shadowOffsetY=3;
  c.beginPath();c.moveTo(0,22);c.lineTo(-13,-8);c.quadraticCurveTo(0,-18,13,-8);c.closePath();const pg=c.createLinearGradient(0,-14,0,22);pg.addColorStop(0,'#fff6c8');pg.addColorStop(1,'#d08a10');c.fillStyle=pg;c.fill();c.shadowBlur=0;c.shadowOffsetY=0;c.lineWidth=1.5;c.strokeStyle='#7a4a00';c.stroke();
  c.beginPath();c.arc(0,-2,4.2,0,7);c.fillStyle='#e5304f';c.fill();c.restore();
  c.restore();
}
function renderHist(){const el=$('#wh-hist');if(el)el.innerHTML=hist.map(v=>{const [c1]=col(v);return `<i style="background:${c1};color:${v>=3&&v<12?'#2b1600':'#fff'}">${v}×</i>`}).join('')}
async function setRisk(){await cfg();segs=CFG.wheel[risk()];draw()}
async function spin(){
  await instant({risk:risk()},async r=>{
    segs=r.segments;const n=segs.length,a=Math.PI*2/n,spins=5+Math.floor(Math.random()*2);
    const target=-(r.segment*a)+(Math.random()-.5)*a*.7,from=rot;
    const final=from-(from%(Math.PI*2))+Math.PI*2*(spins)+(((target)%(Math.PI*2))+Math.PI*2)%(Math.PI*2);
    let last=-1;sfx.spin();spinning=true;lastHit=-1;
    await tween(4200,(t)=>{rot=from+(final-from)*t;draw();const k=Math.floor(((-rot%(Math.PI*2))+Math.PI*2)/a+.5);if(k!==last){last=k;sfx.wheel(k)}},t=>1-Math.pow(1-t,4));
    rot=final;spinning=false;lastHit=r.segment;draw(r.segment);sfx.chip();lastMult=r.multiplier;hist.unshift(r.multiplier);hist=hist.slice(0,7);renderHist();draw(r.segment);await sleep(300);
  },()=>$('#wh-canvas'));
  draw();
}
function open(){
  rot=0;lastMult=null;clearInterval(idleT);$('#extra-controls').innerHTML='<select id="wh-risk" aria-label="Risk level"><option value="low">Low risk · up to 3×</option><option value="medium" selected>Medium risk · up to 10×</option><option value="high">High risk · up to 20×</option></select>';
  stage('<div class="wh"><div class="wh-hist" id="wh-hist"></div><canvas id="wh-canvas" aria-label="Fortune wheel"></canvas></div>');
  canvas=$('#wh-canvas');c=canvas.getContext('2d');actions('<button class="btn-gold big" id="wh-go">SPIN WHEEL</button>');
  $('#wh-go').onclick=spin;$('#wh-risk').onchange=()=>{sfx.click();setRisk()};
  ro?.disconnect();ro=new ResizeObserver(()=>draw());ro.observe($('#game-stage'));
  renderHist();setRisk().catch(fail);
  idleT=setInterval(()=>{if(canvas&&!spinning&&document.body.contains(canvas))draw(lastHit)},110);
}
Games.wheel={open,close(){ro?.disconnect();clearInterval(idleT)},refresh:()=>{const g=$('#wh-go');if(g){g.disabled=busy;$('#wh-risk').disabled=busy||roundActive()}}};
})();

/* ================= LUCKY KENO ================= */
(function(){
let picks=new Set(),T=null;
function pay(){
  const n=picks.size,el=$('#kn-pay');if(!el)return;
  if(!n||!CFG){el.innerHTML='<span>Pick 1–10 numbers</span>';return}
  const t=CFG.keno[n];el.innerHTML=Object.keys(t).map(h=>`<span><small>${h} HIT${h>1?'S':''}</small><b>${t[h]}×</b></span>`).join('');
}
function paint(){
  $$('#kn-grid .kn').forEach(b=>{const i=+b.dataset.n;b.classList.toggle('sel',picks.has(i))});
  $('#kn-count').textContent=picks.size+' / 10 picked';pay();
  const g=$('#kn-go');if(g)g.disabled=busy||!picks.size;
}
function toggle(i){if(busy)return;if(picks.has(i))picks.delete(i);else{if(picks.size>=10){toast('Maximum 10 numbers.');return}picks.add(i)}sfx.tick(picks.size);paint()}
async function play(){
  if(!picks.size)return;
  const mine=[...picks];
  $$('#kn-grid .kn').forEach(b=>b.classList.remove('hit','miss','drawn'));
  await instant({picks:mine},async r=>{
    for(let k=0;k<r.drawn.length;k++){
      const n=r.drawn[k],b=$(`#kn-grid .kn[data-n="${n}"]`),hit=picks.has(n);
      b.classList.add(hit?'hit':'drawn');hit?(sfx.chip(),sfx.tick(8)):sfx.tick(k);await sleep(230);
    }
    $('#kn-hits').textContent=r.hits.length+' of '+mine.length+' matched';
  },()=>$('#kn-grid'));
}
function open(){
  picks=new Set();$('#extra-controls').innerHTML='';
  stage(`<div class="kn-wrap"><div class="kn-top"><b id="kn-count">0 / 10 picked</b><span id="kn-hits">Pick your numbers</span></div><div class="kn-grid" id="kn-grid">${Array.from({length:40},(_,i)=>`<button class="kn" data-n="${i+1}">${i+1}</button>`).join('')}</div><div class="kn-pay" id="kn-pay"></div></div>`);
  actions('<button class="btn-outline" id="kn-clear">CLEAR</button><button class="btn-outline" id="kn-quick">QUICK PICK</button><button class="btn-gold big" id="kn-go">PLAY</button>');
  $$('#kn-grid .kn').forEach(b=>b.onclick=()=>toggle(+b.dataset.n));
  $('#kn-clear').onclick=()=>{if(busy)return;picks.clear();$$('#kn-grid .kn').forEach(b=>b.classList.remove('hit','miss','drawn'));$('#kn-hits').textContent='Pick your numbers';paint();sfx.click()};
  $('#kn-quick').onclick=()=>{if(busy)return;picks.clear();$$('#kn-grid .kn').forEach(b=>b.classList.remove('hit','miss','drawn'));const n=picks.size||5;while(picks.size<5)picks.add(1+Math.floor(Math.random()*40));$('#kn-hits').textContent='Pick your numbers';paint();sfx.click()};
  $('#kn-go').onclick=play;
  cfg().then(()=>paint()).catch(()=>{});paint();
}
Games.keno={open,close(){},refresh:()=>{if($('#kn-go')){paint();['#kn-clear','#kn-quick'].forEach(s=>$(s).disabled=busy)}}};
})();

/* ================= GOLDEN SCRATCH ================= */
(function(){
const SYM=['🍒','🍋','🍇','🔔','⭐','💎','👑'];
let cv,cx,scratching=false,done=true,res=null,balanceNext=0,revealing=false;
function cover(){
  const g=$('#sc-grid');cv.width=g.clientWidth;cv.height=g.clientHeight;cx=cv.getContext('2d');cx.globalCompositeOperation='source-over';
  const gr=cx.createLinearGradient(0,0,cv.width,cv.height);gr.addColorStop(0,'#cfc3ff');gr.addColorStop(.35,'#ffe9a8');gr.addColorStop(.7,'#ffc84a');gr.addColorStop(1,'#d9a017');
  cx.fillStyle=gr;cx.fillRect(0,0,cv.width,cv.height);
  cx.fillStyle='rgba(255,255,255,.28)';for(let i=0;i<260;i++){cx.fillRect(Math.random()*cv.width,Math.random()*cv.height,2,2)}
  cx.fillStyle='rgba(90,50,0,.35)';cx.font='900 14px system-ui';cx.textAlign='center';cx.fillText('SCRATCH HERE',cv.width/2,cv.height/2);
  cv.style.opacity='1';cv.style.pointerEvents='auto';
}
function pos(e){const rc=cv.getBoundingClientRect(),p=e.touches?e.touches[0]:e;return {x:(p.clientX-rc.left)*(cv.width/rc.width),y:(p.clientY-rc.top)*(cv.height/rc.height)}}
let lastP=null,tick=0,cleared=0;
function dot(e){
  if(done||!res)return;const p=pos(e);cx.globalCompositeOperation='destination-out';cx.lineCap='round';cx.lineWidth=34;
  cx.beginPath();if(lastP){cx.moveTo(lastP.x,lastP.y)}else cx.moveTo(p.x-.1,p.y);cx.lineTo(p.x,p.y);cx.stroke();lastP=p;
  if(++tick%6===0){sfx.tick(2+tick%5);check()}
}
function check(){
  try{const d=cx.getImageData(0,0,cv.width,cv.height).data;let n=0;for(let i=3;i<d.length;i+=64)if(d[i]<40)n++;cleared=n/(d.length/64);if(cleared>.5)reveal()}catch{}
}
async function reveal(){
  if(done||revealing||!res)return;revealing=true;done=true;
  await tween(350,t=>{cv.style.opacity=String(1-t)});cv.style.pointerEvents='none';
  const r=res.round;
  if(r.winSymbol>=0)$$('#sc-grid .sc-c').forEach((el,i)=>{if(r.cells[i]===r.winSymbol)el.classList.add('win')});
  await settleFx(r,res.balance,$('#sc-grid'));
  revealing=false;lock(false);const g=$('#sc-go');if(g)g.disabled=false;
}
async function start(){
  if(busy)return;lock(true);setWin(0,false);
  let data;
  try{data=await startRound({})}catch(e){fail(e);lock(false);return}
  round=data.round;res=data;done=false;revealing=false;lastP=null;tick=0;
  $$('#sc-grid .sc-c').forEach((el,i)=>{el.classList.remove('win');el.textContent=SYM[data.round.cells[i]]});
  cover();setBalance(data.balance-data.round.payout,false);sfx.card();
  message('Scratch the card with your finger — or tap REVEAL ALL.');
  $('#sc-go').disabled=true;$('#sc-all').disabled=false;
}
function open(){
  done=true;res=null;$('#extra-controls').innerHTML='';
  stage(`<div class="sc"><div class="sc-title">GOLDEN SCRATCH · MATCH 3 GEMS</div><div class="sc-card"><div class="sc-grid" id="sc-grid">${Array.from({length:9},()=>'<div class="sc-c">?</div>').join('')}<canvas id="sc-cv"></canvas></div></div><div class="sc-pt" id="sc-pt"></div></div>`);
  cv=$('#sc-cv');
  actions('<button class="btn-outline" id="sc-all" disabled>REVEAL ALL</button><button class="btn-gold big" id="sc-go">BUY CARD</button>');
  $('#sc-go').onclick=start;$('#sc-all').onclick=()=>{if(!done)reveal()};
  const ev=(t,f)=>cv.addEventListener(t,f,{passive:false});
  ev('pointerdown',e=>{if(done)return;e.preventDefault();cv.setPointerCapture?.(e.pointerId);scratching=true;lastP=null;dot(e)});
  ev('pointermove',e=>{if(scratching){e.preventDefault();dot(e)}});
  ev('pointerup',e=>{scratching=false;lastP=null;check()});ev('pointercancel',()=>{scratching=false;lastP=null});
  requestAnimationFrame(()=>{if(cv.clientWidth){cover()}});
  cfg().then(c=>{$('#sc-pt').innerHTML=c.scratch.map((s,i)=>`<span>${SYM[i]}<b>${s.m}×</b></span>`).join('')}).catch(()=>{});
}
Games.scratch={open,close(){},refresh:()=>{const g=$('#sc-go');if(g)g.disabled=busy;const a=$('#sc-all');if(a)a.disabled=done||revealing}};
})();

/* ================= FRUIT FRENZY ================= */
(function(){
const SY=['🍒','🍋','🍊','🍇','🔔','⭐','7️⃣'];let CELL=64;
let reels=[],spinSt=null,frRo=null;
function fit(){const st=$('#game-stage'),fr=$('.fr');if(!st||!fr)return;const H=st.clientHeight,W=st.clientWidth,pt=H>=330;fr.classList.toggle('nopt',!pt);CELL=Math.max(40,Math.min(130,Math.floor(Math.min((H-(pt?150:70))/3,(W-70)/3.7))));fr.style.setProperty('--cell',CELL+'px');reels.forEach(put)}
function build(){
  $('#fr-reels').innerHTML=[0,1,2].map(i=>`<div class="fr-reel" data-r="${i}"><div class="fr-strip">${Array.from({length:5},()=>'<div class="fr-sym"></div>').join('')}</div></div>`).join('');
  reels=$$('#fr-reels .fr-reel').map(el=>({el,strip:el.querySelector('.fr-strip'),syms:[...el.querySelectorAll('.fr-sym')],off:0,vis:[0,1,2,3,4].map(()=>Math.floor(Math.random()*7))}));
  reels.forEach(r=>{r.vis=[0,1,2].map(()=>Math.floor(Math.random()*7));r.vis=[r.vis[0],r.vis[1],r.vis[2]];put(r)});
}
function put(r){
  /* strip shows 5 symbols; r.vis = [top, middle, bottom]; cells -1 and 3 are the extra rows used while moving */
  const all=[r.ext||0,...r.vis,r.ext2||0];r.syms.forEach((s,i)=>{s.textContent=SY[all[i]]});
  r.strip.style.transform=`translateY(${-CELL+r.off}px)`;
}
const rnd=()=>Math.floor(Math.random()*7);
async function spin(){
  await instant({},async r=>{
    const win=$('#fr-win');win.classList.remove('on');$$('#fr-reels .fr-reel').forEach(e=>e.classList.remove('hit'));
    sfx.spin();
    const stopAt=[900,1400,1900],t0=performance.now(),stopped=[false,false,false],speed=.9;
    await new Promise(res=>{
      const f=now=>{
        const t=now-t0;
        reels.forEach((rl,i)=>{
          if(stopped[i])return;
          if(t>=stopAt[i]){stopped[i]=true;rl.vis=[r.above[i],r.reels[i],r.below[i]];rl.ext=rnd();rl.ext2=rnd();rl.off=0;put(rl);
            tween(160,p=>{rl.strip.style.transform=`translateY(${-CELL+Math.sin(p*Math.PI)*8}px)`},easeOut).then(()=>put(rl));sfx.stop(i);return}
          rl.off+=CELL*speed*.5;if(rl.off>=CELL){rl.off-=CELL;const top=rl.ext??rnd(),gone=rl.vis[2];rl.vis=[top,rl.vis[0],rl.vis[1]];rl.ext=rnd();rl.ext2=gone}
          put(rl);
        });
        if(stopped.every(Boolean))res();else requestAnimationFrame(f);
      };requestAnimationFrame(f);
    });
    if(r.multiplier>0){$$('#fr-reels .fr-reel').forEach(e=>e.classList.add('hit'));$('#fr-win').classList.add('on')}
    await sleep(200);
  },()=>$('#fr-reels'));
}
async function open(){
  $('#extra-controls').innerHTML='';
  stage(`<div class="fr"><div class="fr-mq">★ FRUIT FRENZY ★</div><div class="fr-cab"><div class="fr-reels" id="fr-reels"></div><i class="fr-win" id="fr-win"></i></div><div class="fr-pt" id="fr-pt"></div></div>`);
  actions('<button class="btn-gold big" id="fr-go">SPIN</button>');
  $('#fr-go').onclick=spin;build();frRo?.disconnect();frRo=new ResizeObserver(fit);frRo.observe($('#game-stage'));fit();
  try{const c=await cfg();$('#fr-pt').innerHTML=c.fruitPay.map((m,i)=>`<span>${SY[i]}${SY[i]}${SY[i]}<b>${m}×</b></span>`).join('')+`<span>${SY[0]}${SY[0]}<b>2×</b></span>`}catch{}
}
Games.fruit={open,close(){frRo?.disconnect()},refresh:()=>{const g=$('#fr-go');if(g)g.disabled=busy}};
})();

/* ======================================================================
   v13 · ANDAR BAHAR, BACCARAT, SIC BO, ROYAL POKER
   Classic casino rules, original art/sounds/code. Every card and die comes from the server.
   ====================================================================== */
META.push(
 {id:'andar',name:'Andar Bahar',cat:'cards',sub:'Pick a side · Match the joker',img:'tile-andar',badge:'NEW'},
 {id:'baccarat',name:'Baccarat',cat:'cards',sub:'Player · Banker · Tie',img:'tile-baccarat',badge:'NEW'},
 {id:'sicbo',name:'Sic Bo',cat:'arcade',sub:'Three dice · Big, small, totals',img:'tile-sicbo',badge:'NEW'},
 {id:'poker',name:'Royal Poker',cat:'cards',sub:'Jacks or better · Hold and draw',img:'tile-poker',badge:'NEW'}
);
BANNERS.push(
 {img:'banner-andar',eyebrow:'NEW CARDS',title:'Andar Bahar',text:'Pick a side · First match wins',game:'andar',cta:'PLAY NOW'},
 {img:'banner-baccarat',eyebrow:'NEW CARDS',title:'Baccarat',text:'Player, Banker or Tie',game:'baccarat',cta:'DEAL'},
 {img:'banner-sicbo',eyebrow:'NEW DICE',title:'Sic Bo',text:'Three dice · Big, small & totals',game:'sicbo',cta:'ROLL'},
 {img:'banner-poker',eyebrow:'NEW CARDS',title:'Royal Poker',text:'Jacks or better · Up to 500×',game:'poker',cta:'PLAY NOW'}
);
Object.assign(RULES,{
 andar:'<p>One <b>joker</b> card is turned up. Cards are then dealt one at a time — first to <b>Andar</b>, then <b>Bahar</b>, and so on — from one shuffled 52-card deck until a card of the joker\'s rank appears. The side that receives it wins.</p><ul><li>Pick Andar or Bahar, then press DEAL.</li><li>Andar is dealt first, so it wins slightly more often (51.5%). Its payout is a little lower to keep both sides equal for the player.</li><li>Win = bet × the multiplier shown on your side. Everything is decided by the server.</li></ul>',
 baccarat:'<p>Standard punto banco with 8 decks. Bet on <b>Player</b>, <b>Banker</b> or <b>Tie</b>. The hand closest to 9 wins; tens and picture cards count 0, an ace counts 1. Third-card rules are the standard ones.</p><ul><li>Player pays 1 to 1 (bet 100, get 200).</li><li>Banker pays 0.95 to 1 (1 to 1 minus 5% commission: bet 100, get 195).</li><li>Tie pays 8 to 1 (bet 100, get 900). If the hands tie, a Player or Banker bet is returned.</li><li>Player Pair / Banker Pair pay 11 to 1: the first two cards of that hand have the same rank (bet 100, get 1,200).</li><li>You can bet on several zones in the same round: tap a zone to add a chip, UNDO or CLEAR to change.</li></ul><p><b>How to read the odds:</b> “X to 1” means you win X times your bet <i>and</i> your stake comes back. Example: bet 100 on an 8 to 1 win, you get 900 back (800 profit).</p>',
 sicbo:'<p>Three dice are rolled. Place chips on as many bets as you like, then ROLL. Tabs: Main, Number, Double · Triple, Two Dice, Total.</p><ul><li><b>Small</b> (total 4–10), <b>Big</b> (11–17), <b>Odd</b> and <b>Even</b> pay 1 to 1. Any triple makes all four lose.</li><li><b>Number</b> 1–6: pays 1 to 1 if one die matches, 2 to 1 for two dice, 3 to 1 for three.</li><li><b>Specific double</b> (two or more dice show that number) pays 10 to 1.</li><li><b>Specific triple</b> (all three dice show that number) pays 180 to 1.</li><li><b>Any triple</b> pays 30 to 1.</li><li><b>Two dice</b> (both numbers appear among the dice) pays 5 to 1.</li><li><b>Total</b> 4–17: pays the odds shown on the button (up to 60 to 1).</li></ul><p><b>How to read the odds:</b> “X to 1” means you win X times your bet <i>and</i> your stake comes back. Example: bet 100 on an 8 to 1 win, you get 900 back (800 profit).</p>',
 poker:'<p>Jacks-or-better video poker. You are dealt five cards. Tap the cards you want to <b>HOLD</b>, then press DRAW: the others are replaced once. The final hand is paid by the table above the cards (bet × multiplier).</p><ul><li>Royal flush 500×, straight flush 50×, four of a kind 25×, full house 7×, flush 5×, straight 4×, three of a kind 3×, two pair 2×, jacks or better 1×.</li><li>A pair of tens or lower pays nothing.</li><li>The replacement cards are fixed by the server when the hand is dealt, so holding or discarding cannot change what comes.</li></ul>'
});
let C3=null;async function cfg3(){return C3||(C3=await api('/api/games3'))}
const SUITS3=['♠','♥','♦','♣'],RK3=['A','2','3','4','5','6','7','8','9','10','J','Q','K'];
const cardHTML=(c,cls='')=>`<div class="g3c ${c.s===1||c.s===2?'red':''} ${cls}"><b>${RK3[c.r-1]}</b><i>${SUITS3[c.s]}</i></div>`;
const backHTML=(cls='')=>`<div class="g3c back ${cls}"></div>`;

/* ================= ANDAR BAHAR ================= */
(function(){
let side='andar',mult={andar:1.86,bahar:1.97};
function sel(){$('#ab-sa').classList.toggle('on',side==='andar');$('#ab-sb').classList.toggle('on',side==='bahar');$('#ab-la').classList.toggle('mine',side==='andar');$('#ab-lb').classList.toggle('mine',side==='bahar')}
async function play(){
  await instant({side},async r=>{
    $('#ab-ca').innerHTML='';$('#ab-cb').innerHTML='';$('#ab-la').classList.remove('win');$('#ab-lb').classList.remove('win');
    $('#ab-joker').innerHTML=cardHTML(r.joker,'big glow');$('#ab-jk').textContent=RK3[r.joker.r-1];sfx.flip();await sleep(650);
    const seq=[];for(let i=0;i<Math.max(r.andar.length,r.bahar.length);i++){if(r.andar[i])seq.push(['a',r.andar[i]]);if(r.bahar[i])seq.push(['b',r.bahar[i]])}
    const gap=seq.length>18?60:seq.length>9?105:190;
    for(let i=0;i<seq.length;i++){const [w,c]=seq[i],last=i===seq.length-1;$(w==='a'?'#ab-ca':'#ab-cb').insertAdjacentHTML('beforeend',cardHTML(c,'deal'+(last?' hit':'')));last?sfx.win(1):sfx.card();await sleep(last?500:gap)}
    $('#ab-l'+(r.winner==='andar'?'a':'b')).classList.add('win');
  },()=>$('#ab-joker'));
}
function open(){
  side='andar';$('#extra-controls').innerHTML='';
  stage(hud(['ANDAR PAYS','ab-ma',x2(mult.andar)],['JOKER','ab-jk','?'],['BAHAR PAYS','ab-mb',x2(mult.bahar)])+
   `<div class="ab"><div class="ab-joker" id="ab-joker">${backHTML('big')}</div>
    <div class="ab-lane mine" id="ab-la"><span class="ab-tag">ANDAR</span><div class="ab-cards" id="ab-ca"></div></div>
    <div class="ab-lane" id="ab-lb"><span class="ab-tag">BAHAR</span><div class="ab-cards" id="ab-cb"></div></div>
    <div class="ab-pick"><button class="btn-outline on" id="ab-sa">ANDAR</button><button class="btn-outline" id="ab-sb">BAHAR</button></div></div>`);
  actions('<button class="btn-gold big" id="ab-go">DEAL</button>');
  $('#ab-go').onclick=play;$('#ab-sa').onclick=()=>{if(busy)return;side='andar';sel();sfx.click()};$('#ab-sb').onclick=()=>{if(busy)return;side='bahar';sel();sfx.click()};
  cfg3().then(c=>{mult=c.andar;if($('#ab-ma')){$('#ab-ma').textContent=x2(mult.andar);$('#ab-mb').textContent=x2(mult.bahar)}}).catch(()=>{});
  message('Pick a side, then deal.');
}
Games.andar={open,close(){},refresh:()=>{const g=$('#ab-go');if(g){g.disabled=busy;$('#ab-sa').disabled=busy;$('#ab-sb').disabled=busy}}};
})();

/* ===== multi-zone stakes shared by Baccarat and Sic Bo: tap a zone = one chip of the selected amount, like a real table ===== */
function Stakes(onChange){
  const st={},hist=[];
  const total=()=>Object.values(st).reduce((a,b)=>a+b,0);
  return {st,total,
    add(k){if(busy)return false;if(total()+bet>me.balance){toast('Not enough VC for that chip.');return false}
      if((st[k]||0)+bet>10000||total()+bet>50000){toast('Table limit reached for this bet.');return false}
      st[k]=(st[k]||0)+bet;hist.push([k,bet]);sfx.chip&&sfx.chip();onChange();return true},
    undo(){if(busy||!hist.length)return;const [k,v]=hist.pop();st[k]-=v;if(st[k]<=0)delete st[k];onChange()},
    clear(){if(busy)return;for(const k in st)delete st[k];hist.length=0;onChange()},
    hasHist:()=>hist.length>0};
}
const stakeBadge=(el,v)=>{let s=el.querySelector('.zst');if(v>0){if(!s){s=document.createElement('i');s.className='zst';el.appendChild(s)}s.textContent=v>=10000?(v/1000)+'K':v>=1000?(v/1000).toFixed(v%1000?1:0)+'K':v}else if(s)s.remove();el.classList.toggle('on',v>0);try{window.ChipMess&&ChipMess.set(el,v)}catch(e){}};

/* ================= BACCARAT ================= */
(function(){
const val=c=>c.r>=10?0:c.r;
const ZONES=[['player','PLAYER','1 to 1'],['tie','TIE','8 to 1'],['banker','BANKER','0.95 to 1'],['ppair','PLAYER PAIR','11 to 1'],['bpair','BANKER PAIR','11 to 1']];
const S=Stakes(()=>paint());
function paint(){
  $$('.bc-zones button').forEach(b=>stakeBadge(b,S.st[b.dataset.z]||0));
  const t=S.total();const tt=$('#bc-pick');if(tt)tt.textContent=t?fmt(t)+' VC':'—';
  const g=$('#bc-go');if(g)g.disabled=busy||!t;
  const u=$('#bc-undo'),c=$('#bc-clear');if(u)u.disabled=busy||!S.hasHist();if(c)c.disabled=busy||!t;
}
async function play(){
  const bets=ZONES.filter(z=>S.st[z[0]]).map(z=>({pick:z[0],amount:S.st[z[0]]}));
  if(!bets.length){message('Tap a zone to place chips first.');return}
  const total=S.total();
  await instant({bets,bet:total},async r=>{
    $('#bc-pc').innerHTML='';$('#bc-bc').innerHTML='';$('#bc-pt').textContent='0';$('#bc-bt').textContent='0';$$('.bc-side').forEach(s=>s.classList.remove('win'));$$('.bc-zones button').forEach(b=>b.classList.remove('won','push','lost'));
    const seq=[['p',r.player[0]],['b',r.banker[0]],['p',r.player[1]],['b',r.banker[1]]];if(r.player[2])seq.push(['p',r.player[2]]);if(r.banker[2])seq.push(['b',r.banker[2]]);
    let tp=0,tb=0,n=0;
    for(const [w,c] of seq){$(w==='p'?'#bc-pc':'#bc-bc').insertAdjacentHTML('beforeend',cardHTML(c,'deal'));sfx.card();if(w==='p'){tp=(tp+val(c))%10;$('#bc-pt').textContent=tp}else{tb=(tb+val(c))%10;$('#bc-bt').textContent=tb}await sleep(n++<4?330:620)}
    await sleep(250);
    if(r.outcome!=='tie')$('.bc-side.'+(r.outcome==='player'?'p':'b')).classList.add('win');
    (r.bets||[]).forEach(x=>{const b=$('.bc-zones button[data-z="'+x.pick+'"]');if(b)b.classList.add(x.m>1?'won':x.m===1?'push':'lost')});
    message(r.label||'Round complete');
  },()=>$('.bc-side.p'));
  paint();
}
function open(){
  S.clear();$('#extra-controls').innerHTML='';
  stage(hud(['PLAYER','bc-pt','0'],['TOTAL BET','bc-pick','—'],['BANKER','bc-bt','0'])+
   `<div class="bc"><div class="bc-side p"><span class="bc-tag">PLAYER</span><div class="bc-cards" id="bc-pc"></div></div><div class="bc-side b"><span class="bc-tag">BANKER</span><div class="bc-cards" id="bc-bc"></div></div></div>
    <div class="bc-zones">${ZONES.slice(0,3).map(z=>`<button data-z="${z[0]}"><b>${z[1]}</b><small>${z[2]}</small></button>`).join('')}</div>
    <div class="bc-zones bc-pairs">${ZONES.slice(3).map(z=>`<button data-z="${z[0]}"><b>${z[1]}</b><small>${z[2]}</small></button>`).join('')}</div>`);
  actions('<button class="btn-outline" id="bc-undo">UNDO</button><button class="btn-outline" id="bc-clear">CLEAR</button><button class="btn-gold big" id="bc-go">DEAL</button>');
  $('#bc-go').onclick=play;$('#bc-undo').onclick=()=>{S.undo();sfx.click()};$('#bc-clear').onclick=()=>{S.clear();sfx.click()};
  $$('.bc-zones button').forEach(b=>b.onclick=()=>{S.add(b.dataset.z);$$('.bc-zones button').forEach(x=>x.classList.remove('won','push','lost'))});
  paint();message('Tap Player, Banker, Tie or a Pair to place chips (tap again to add more), then deal.');
}
Games.baccarat={open,close(){},refresh:paint};
})();

/* ================= SIC BO ================= */
(function(){
let TP={4:61,5:31,6:18,7:13,8:9,9:7,10:7,11:7,12:7,13:9,14:13,15:18,16:31,17:61},tab='main';
const PIPS={1:[4],2:[0,8],3:[0,4,8],4:[0,2,6,8],5:[0,2,4,6,8],6:[0,2,3,5,6,8]};
const die=v=>Array.from({length:9},(_,i)=>`<i class="${PIPS[v].includes(i)?'p':''}"></i>`).join('');
const key=(t,v)=>t+':'+(v||0);
const S=Stakes(()=>paint());
const six=[1,2,3,4,5,6];
const COMBOS=[];for(let a=1;a<=6;a++)for(let b=a+1;b<=6;b++)COMBOS.push(a*10+b);
function zonesFor(t){
  if(t==='main')return [['small',0,'SMALL','4–10 · 1 to 1'],['big',0,'BIG','11–17 · 1 to 1'],['odd',0,'ODD','1 to 1'],['even',0,'EVEN','1 to 1'],['triple',0,'ANY TRIPLE','30 to 1']];
  if(t==='num')return six.map(n=>['number',n,n,'1 · 2 · 3 to 1']);
  if(t==='dbl')return six.map(n=>['double',n,n+'·'+n,'double 10 to 1']).concat(six.map(n=>['trip',n,n+'·'+n+'·'+n,'triple 180 to 1']));
  if(t==='cmb')return COMBOS.map(c=>['combo',c,Math.floor(c/10)+' · '+c%10,'5 to 1']);
  return Object.keys(TP).map(n=>['total',+n,n,(TP[n]-1)+' to 1']);
}
const TABS=[['main','MAIN'],['num','NUMBER'],['dbl','DOUBLE · TRIPLE'],['cmb','TWO DICE'],['tot','TOTAL']];
const inTab=(t,k)=>{const ty=k.split(':')[0];return t==='main'?['small','big','odd','even','triple'].includes(ty):t==='num'?ty==='number':t==='dbl'?ty==='double'||ty==='trip':t==='cmb'?ty==='combo':ty==='total'};
function panel(){
  $('#sb-zones').innerHTML=zonesFor(tab).map(z=>`<button data-t="${z[0]}" data-v="${z[1]}" class="z-${z[0]}"><b>${z[2]}</b><small>${z[3]}</small></button>`).join('');
  $$('#sb-zones button').forEach(b=>b.onclick=()=>{S.add(key(b.dataset.t,+b.dataset.v));$$('.sb-die').forEach(d=>d.classList.remove('win'));$$('#sb-zones button').forEach(x=>x.classList.remove('won','lost'))});
  paint();
}
function paint(){
  $$('#sb-zones button').forEach(b=>stakeBadge(b,S.st[key(b.dataset.t,+b.dataset.v)]||0));
  $$('.sb-tabs button').forEach(b=>{b.classList.toggle('cur',b.dataset.k===tab);b.classList.toggle('has',Object.keys(S.st).some(k=>inTab(b.dataset.k,k)))});
  const t=S.total(),n=Object.keys(S.st).length;
  const a=$('#sb-bet');if(a)a.textContent=t?fmt(t)+' VC':'—';const p=$('#sb-pays');if(p)p.textContent=n;
  const g=$('#sb-go');if(g)g.disabled=busy||!t;const u=$('#sb-undo'),c=$('#sb-clear');if(u)u.disabled=busy||!S.hasHist();if(c)c.disabled=busy||!t;
}
async function play(){
  const bets=Object.keys(S.st).map(k=>{const [type,v]=k.split(':');return {type,value:+v||0,amount:S.st[k]}}).map(b=>b.value?b:{type:b.type,amount:b.amount});
  if(!bets.length){message('Tap a zone to place chips first.');return}
  await instant({bets,bet:S.total()},async r=>{
    $$('.sb-die').forEach(d=>d.classList.remove('win'));$('#sb-total').textContent='…';
    const ds=[0,1,2].map(i=>$('#sb-d'+i));ds.forEach(d=>d.classList.add('roll'));
    const t0=performance.now();let k=0;
    while(performance.now()-t0<1100){ds.forEach(d=>d.innerHTML=die(1+Math.floor(Math.random()*6)));if(k++%2===0)sfx.tick(k%7);await sleep(85)}
    for(let i=0;i<3;i++){ds[i].classList.remove('roll');ds[i].innerHTML=die(r.dice[i]);sfx.chip();await sleep(260)}
    $('#sb-total').textContent=r.total+(r.triple?' · TRIPLE':'');
    if(r.multiplier>0)ds.forEach(d=>d.classList.add('win'));
    const won=new Set((r.bets||[]).filter(x=>x.m>0).map(x=>key(x.type,x.value)));
    $$('#sb-zones button').forEach(b=>{const kk=key(b.dataset.t,+b.dataset.v);if(S.st[kk])b.classList.add(won.has(kk)?'won':'lost')});
    message(r.label||'Round complete');
  },()=>$('#sb-dice'));
  paint();
}
function open(){
  S.clear();tab='main';$('#extra-controls').innerHTML='';
  stage(hud(['TOTAL BET','sb-bet','—'],['DICE TOTAL','sb-total','—'],['BETS','sb-pays','0'])+
   `<div class="sb2"><div class="sb-dice" id="sb-dice">${[0,1,2].map(i=>`<div class="sb-die" id="sb-d${i}">${die([2,5,6][i])}</div>`).join('')}</div>
    <div class="sb2-board"><div class="sb-tabs">${TABS.map(t=>`<button data-k="${t[0]}">${t[1]}</button>`).join('')}</div><div class="sb-zones" id="sb-zones"></div></div></div>`);
  actions('<button class="btn-outline" id="sb-undo">UNDO</button><button class="btn-outline" id="sb-clear">CLEAR</button><button class="btn-gold big" id="sb-go">ROLL DICE</button>');
  $('#sb-go').onclick=play;$('#sb-undo').onclick=()=>{S.undo();sfx.click()};$('#sb-clear').onclick=()=>{S.clear();sfx.click()};
  $$('.sb-tabs button').forEach(b=>b.onclick=()=>{tab=b.dataset.k;sfx.click();panel()});
  panel();
  cfg3().then(c=>{if(c.sicbo&&c.sicbo.total){TP=c.sicbo.total;if(tab==='tot')panel()}}).catch(()=>{});
  message('Tap zones to place chips on as many bets as you like, then roll.');
}
Games.sicbo={open,close(){},refresh:paint};
})();

/* ================= ROYAL POKER ================= */
(function(){
const PAY=[['Royal flush',500],['Straight flush',50],['Four of a kind',25],['Full house',7],['Flush',5],['Straight',4],['Three of a kind',3],['Two pair',2],['Jacks or better',1]];
let hold=[false,false,false,false,false],shown=null;
const ptHTML=(hi=-1)=>PAY.map((p,i)=>`<div class="${i===hi?'hi':''}"><span>${p[0]}</span><b>${p[1]}×</b></div>`).join('');
function slot(i,c,held,cls=''){return `<button class="pk-slot ${held?'held':''}" data-i="${i}">${c?cardHTML(c,cls):backHTML(cls)}<em>HELD</em></button>`}
function paint(r,animateIdx=null){
  const act=r&&r.status==='active',done=r&&r.status==='done';
  $('#pk-cards').innerHTML=(r?r.hand:[0,1,2,3,4].map(()=>null)).map((c,i)=>slot(i,c,act?hold[i]:(done&&r.held?r.held[i]:false),animateIdx&&animateIdx.includes(i)?'deal':'')).join('');
  $('#pk-pt').innerHTML=ptHTML(r&&r.handName&&r.handName!=='No win'?PAY.findIndex(p=>p[0]===r.handName):-1);
  $('#pk-hand').textContent=r&&r.handName?r.handName.toUpperCase():'—';
  $('#pk-mult').textContent=r?(r.status==='active'?(r.handMult?r.handMult+'×':'—'):(r.multiplier?r.multiplier+'×':'—')):'—';
  $('#pk-held').textContent=act?String(hold.filter(Boolean).length):(done&&r.held?String(r.held.filter(Boolean).length):'0');
  $$('.pk-slot').forEach(b=>b.onclick=()=>{if(busy||!roundActive()||round.game!=='poker')return;const i=+b.dataset.i;hold[i]=!hold[i];sfx.click();paint(round)});
  buttons();
}
function buttons(){
  const act=roundActive()&&round.game==='poker',g=$('#pk-go');if(!g)return;
  g.disabled=busy;g.textContent=act?'DRAW':(round&&round.game==='poker'&&round.status==='done'?'DEAL AGAIN':'DEAL');
}
async function go(){
  if(busy)return;
  if(roundActive()&&round.game==='poker'){
    lock(true);
    try{
      const prev=round.hand.map(c=>c),h=hold.slice();
      const data=await sendAction('draw',{hold:h});const r=data.round;
      const idx=[0,1,2,3,4].filter(i=>!h[i]);
      /* flip the replaced cards one by one */
      for(const i of idx){const s=$('.pk-slot[data-i="'+i+'"]');if(s){s.innerHTML=backHTML('')+'<em>HELD</em>'}}
      sfx.card();await sleep(200);
      round=r;
      for(const i of idx){const s=$('.pk-slot[data-i="'+i+'"]');if(s){s.querySelector('.g3c')?.remove();s.insertAdjacentHTML('afterbegin',cardHTML(r.hand[i],'deal'));sfx.card()}await sleep(160)}
      paint(r);
      await settleFx(r,data.balance,$('#pk-cards'));
    }catch(e){fail(e)}finally{lock(false);buttons();refreshControls()}
    return;
  }
  lock(true);setWin(0,false);
  try{
    hold=[false,false,false,false,false];
    const data=await startRound({});round=data.round;setBalance(data.balance,false);
    $('#pk-cards').innerHTML=[0,1,2,3,4].map(i=>slot(i,null,false)).join('');
    for(let i=0;i<5;i++){const s=$('.pk-slot[data-i="'+i+'"]');s.querySelector('.g3c').remove();s.insertAdjacentHTML('afterbegin',cardHTML(round.hand[i],'deal'));sfx.card();await sleep(150)}
    paint(round);message('Tap the cards you want to keep, then press DRAW.');
  }catch(e){fail(e)}finally{lock(false);buttons();refreshControls()}
}
function open(){
  hold=[false,false,false,false,false];$('#extra-controls').innerHTML='';
  stage(hud(['HAND','pk-hand','—'],['PAYS','pk-mult','—'],['HELD','pk-held','0'])+`<div class="pk"><div class="pk-pt" id="pk-pt">${ptHTML()}</div><div class="pk-cards" id="pk-cards"></div><p class="pk-tip">Tap a card to HOLD it. The rest are replaced once.</p></div>`);
  actions('<button class="btn-gold big" id="pk-go">DEAL</button>');
  $('#pk-go').onclick=go;paint(null);message('Press DEAL to receive five cards.');
}
async function restore(r){lock(true);try{round=r;hold=[false,false,false,false,false];paint(r);message(r.status==='active'?'Tap the cards you want to keep, then press DRAW.':r.label)}finally{lock(false);buttons()}}
Games.poker={open,close(){},refresh:()=>{if($('#pk-go'))buttons()},restore};
})();

window.G2H={instant,stage,actions,hud,settleFx,cardHTML,backHTML,x2,RK3,SUITS3,cfg3};
})();
