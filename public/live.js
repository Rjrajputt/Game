'use strict';
/* Velvet Royale — live tables (landscape): roulette, dragon vs tiger, 7 up down, blackjack, trio royale.
   The server owns every round, card, die and payout. This file only draws the shared table and sends your chips and choices. */
const Live=(()=>{
const W=880,H=400,CHIPS=[10,20,50,100,500,1000,5000,10000];
const SUIT=['♠','♥','♦','♣'],RANK=n=>n===1?'A':n===11?'J':n===12?'Q':n===13?'K':String(n);
const WHEEL=['0','28','9','26','30','11','7','20','32','17','5','22','34','15','3','24','36','13','1','00','27','10','25','29','12','8','19','31','18','6','21','33','16','4','23','35','14','2'];
const REDS=new Set([1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36]);
const pocketColor=p=>p==='0'||p==='00'?'green':REDS.has(+p)?'red':'black';
const REVEAL={roulette:6750,dragontiger:3650,updown:3150};
const TITLES={roulette:'Royal Roulette',dragontiger:'Dragon vs Tiger',updown:'7 Up Down',blackjack:'Velvet Blackjack',trio:'Trio Royale'};
const SEATPOS=[[150,186],[330,216],[550,216],[730,186]];
const fmtc=n=>n>=1000?(n%1000?+(n/1000).toFixed(1):n/1000)+'K':String(n);
const denom=v=>[...CHIPS].reverse().find(c=>c<=v)||10;
const sum=o=>Object.values(o||{}).reduce((a,b)=>a+b,0);
let L=null,stageEl=null;

const RULES_LIVE={
 roulette:`<p>An American wheel with 38 pockets (1–36, 0 and 00). Everyone at the table shares the same spin. Rounds run automatically: place your chips before the countdown ends, then the wheel spins for everyone. The next countdown starts right after the result.</p><table><tr><th>Bet</th><th>Pays</th></tr><tr><td>Single number (straight up)</td><td>35 to 1</td></tr><tr><td>Split (2 numbers, tap the line between them)</td><td>17 to 1</td></tr><tr><td>Street (row of 3)</td><td>11 to 1</td></tr><tr><td>Corner (4 numbers)</td><td>8 to 1</td></tr><tr><td>Six line (2 rows)</td><td>5 to 1</td></tr><tr><td>Dozens, columns</td><td>2 to 1</td></tr><tr><td>Red/Black, Odd/Even, 1–18/19–36</td><td>1 to 1</td></tr></table><p>Tap <b>INSIDE BETS</b> to show the gold spots on the lines and corners of the board. 0 and 00 lose every outside bet. <b>How to read the odds:</b> “X to 1” means you win X times your bet <i>and</i> your stake comes back. Example: bet 100 on a 4 to 1 win, you get 500 back (400 profit). House edge is 5.26%. Table limit 50,000 per spot.</p>`,
 dragontiger:`<p>One card each for the Dragon and the Tiger. The higher card wins (Ace is low, King is high).</p><table><tr><th>Bet</th><th>Pays</th></tr><tr><td>Dragon / Tiger</td><td>1 to 1</td></tr><tr><td>Tie</td><td>11 to 1</td></tr></table><p>On a tie, Dragon and Tiger bets lose half. <b>How to read the odds:</b> “X to 1” means you win X times your bet <i>and</i> your stake comes back. Example: bet 100 on a 4 to 1 win, you get 500 back (400 profit). Cards come from eight shuffled decks. Everyone at the table sees the same cards. Rounds run automatically.</p>`,
 updown:`<p>Two dice are rolled for the whole table. Bet on the total.</p><table><tr><th>Bet</th><th>Total</th><th>Pays</th></tr><tr><td>Down</td><td>2–6</td><td>1 to 1</td></tr><tr><td>Seven</td><td>7</td><td>4 to 1</td></tr><tr><td>Up</td><td>8–12</td><td>1 to 1</td></tr></table><p>A 7 loses Up and Down bets. <b>How to read the odds:</b> “X to 1” means you win X times your bet <i>and</i> your stake comes back. Example: bet 100 on a 4 to 1 win, you get 500 back (400 profit). Rounds run automatically - the next countdown starts right after each result.</p>`,
 blackjack:`<p>Four seats and one dealer, shared by everyone at the table. Tap an empty seat, pick a chip and <b>tap the table</b> to place your bet (tap again to add more). Rounds start automatically when the countdown ends. Players act in seat order.</p><ul><li>Beat the dealer without going over 21. Face cards count 10, an Ace counts 1 or 11.</li><li>Blackjack (Ace + 10-value card) pays <b>3 to 2</b>. Wins pay 1 to 1. A tie returns your stake.</li><li><b>Hit</b> to take a card, <b>Stand</b> to keep your total.</li><li><b>Double</b> on your first two cards: double your bet and take exactly one card.</li><li><b>Split</b> two cards of the same value into two hands (matching bet). Up to 4 hands. You may double after a split. Split Aces get one card each. 21 after a split pays 1 to 1.</li><li><b>Insurance</b>: when the dealer shows an Ace you may bet half your stake. It pays 2 to 1 if the dealer has blackjack.</li><li><b>Surrender</b> on your first two cards to get half your bet back.</li><li>Dealer draws to 16 and stands on all 17s. The dealer checks for blackjack before you play.</li><li>If you do not act in time you automatically stand.</li></ul>`,
 trio:`<p>Four seats and one dealer. Everyone is dealt three cards. Beat the dealer's hand (Q-high or better qualifies).</p><ul><li><b>Ante</b>: pick a chip, then <b>tap the table</b> to place it (tap again to add more). The round starts by itself when the countdown ends.</li><li><b>See your cards</b>, then <b>Fold</b> (lose the ante) or <b>Raise</b> exactly one ante.</li><li>Or play <b>Blind</b>: before looking, drag the slider to raise between 1× and 3× your ante.</li><li>Dealer does not qualify: ante pays 1 to 1, raise is returned. You win: ante and raise pay 1 to 1. Tie: all returned.</li><li>Ante bonus on your hand: straight 1×, three of a kind 4×, straight flush 5×.</li></ul><p>Ranking: straight flush, three of a kind, straight, flush, pair, high card.</p>`
};

/* ---------- plumbing ---------- */
async function post(path,body){const key=crypto.randomUUID();try{return await api(path,body,key)}catch(e){if(!e.status){await sleep(500);return await api(path,body,key)}throw e}}
const sNow=()=>Date.now()+(L?.offset||0);
const $s=sel=>stageEl.querySelector(sel);
function avatar(p,cls=''){const h=(p.level||1)*37%360;return `<span class="lav ${cls}" style="--h:${h}">${esc(String(p.name||'P').trim()[0]||'P').toUpperCase()}</span>`}
function chipHTML(v,cls='chip3'){return `<button class="${cls} c${v}" data-chip="${v}" aria-label="Chip ${v}">${fmtc(v)}</button>`}
function stk(v,kind,style=''){return `<span class="stk c${denom(v)} ${kind}" style="${style}">${fmtc(v)}</span>`}
function cardEl(c,cls=''){const el=document.createElement('div');el.className='lc '+cls;setFace(el,c,true);return el}
function setFace(el,c,init){
  const key=c?c.n+'-'+c.s:'b';if(el.dataset.k===key)return;const had=el.dataset.k;el.dataset.k=key;
  el.classList.toggle('down',!c);el.classList.toggle('red',!!c&&(c.s===1||c.s===2));
  el.innerHTML=c?`<i class="f"><b>${RANK(c.n)}</b><u>${SUIT[c.s]}</u></i><i class="bk"></i>`:`<i class="f"></i><i class="bk"></i>`;
  if(!init&&had&&c){el.classList.remove('flip');void el.offsetWidth;el.classList.add('flip');sfx.flip()}
}
function syncCards(box,cards,cls=''){
  while(box.children.length>cards.length)box.lastChild.remove();
  cards.forEach((c,i)=>{let el=box.children[i];if(!el){el=cardEl(c,cls);box.appendChild(el);sfx.card()}else setFace(el,c)});
}
function fit(){
  if(!L)return;const s=Math.min(innerWidth/W,innerHeight/H);document.getElementById('ts-stage').style.setProperty('--s',s);
}
function timerPos(x,y){const t=$s('#t-timer');t.style.left=x+'px';t.style.top=y+'px'}
function banner(html,kind='',ms=2800){const b=$s('#t-banner');b.className='ts-banner show '+kind;b.innerHTML=html;clearTimeout(banner.t);banner.t=setTimeout(()=>b.classList.remove('show'),ms)}
function say(t){const m=$s('#t-msg');if(m.textContent!==t)m.textContent=t;m.style.display=t?'block':'none'}

/* ---------- open / close ---------- */
function open(game){
  if(L)close(true);
  const host=document.getElementById('table-screen');host.classList.remove('hidden');document.body.classList.add('in-table');
  host.innerHTML=`<div class="ts-fit"><div id="ts-stage"></div></div><div class="ts-rotate"><div class="ph"></div><b>Rotate your phone</b><p>${esc(TITLES[game])} is played in landscape so the whole table fits.</p><button id="t-rot-back">Back to lobby</button></div>`;
  stageEl=document.getElementById('ts-stage');
  L={game,s:null,offset:0,sel:10,pend:{},inflight:{},lastMine:null,timer:0,flush:0,doneNo:undefined,betNo:undefined,revealNo:undefined,fail:0,raf:0,acts:'',startedAt:Date.now(),cleanup:[],busy:false};
  current=game;try{window.VelvetNative?.orientation('landscape')}catch{}
  try{screen.orientation?.lock?.('landscape').catch(()=>{})}catch{}
  document.getElementById('t-rot-back').onclick=()=>leaveGame();
  build(game);try{window.House&&House.mountLive(game,stageEl)}catch(e){}fit();addEventListener('resize',fit);addEventListener('orientationchange',fit);
  L.cleanup.push(()=>{removeEventListener('resize',fit);removeEventListener('orientationchange',fit)});
  poll();
}
function close(silent){
  if(!L)return;try{window.House&&House.unmount()}catch(e){}const g=L.game,seated=L.s?.my?.seat>=0;
  clearTimeout(L.timer);clearTimeout(L.flush);cancelAnimationFrame(L.raf);L.cleanup.forEach(f=>f());L.dead=true;
  if(seated&&!silent)post('/api/table/'+g+'/leave',{}).catch(()=>{});
  L=null;stageEl=null;const host=document.getElementById('table-screen');host.classList.add('hidden');host.innerHTML='';document.body.classList.remove('in-table');
  try{window.VelvetNative?.orientation('free')}catch{}try{screen.orientation?.unlock?.()}catch{}
}

/* ---------- polling ---------- */
async function poll(){
  const mine=L;if(!mine)return;let delay=document.hidden?3500:1000;
  try{
    const t0=Date.now(),s=await api('/api/table/'+mine.game);const t1=Date.now();if(L!==mine)return;
    mine.offset=s.now-(t0+t1)/2;mine.fail=0;$s('.ts-conn').style.display='none';onState(s);
    if(!document.hidden){const ds=[s.endsAt,s.turnEnds].filter(x=>x>0).map(x=>x-sNow()).filter(d=>d>-4000&&d<1000);if(ds.length){const d=Math.min(...ds);delay=d>0?Math.max(120,d+70):200}}
  }catch(e){
    if(L!==mine)return;mine.fail++;if(e.status===401){location.reload();return}
    if(mine.fail>=2)$s('.ts-conn').style.display='block';delay=1500;
  }
  if(L===mine)mine.timer=setTimeout(poll,delay);
}
const pollSoon=()=>{if(!L)return;clearTimeout(L.timer);L.timer=setTimeout(poll,60)};

/* ---------- shell ---------- */
function build(game){
  const open3=['roulette','dragontiger','updown'].includes(game),seat=!open3;
  stageEl.dataset.game=game;
  stageEl.innerHTML=`<div class="ts-bg" id="t-bg"></div><div class="ts-scene" id="scene"></div>
  <div class="ts-top"><button id="t-back" aria-label="Back to lobby">‹</button><button id="t-rules" aria-label="Rules">?</button><button id="t-snd" aria-label="Sound"></button><div class="ts-title"><b>${esc(TITLES[game].toUpperCase())}</b><small id="t-online">Live table</small></div><div class="ts-bal"><span class="coin">V</span><b id="t-bal">${fmt(me.balance)}</b></div></div>
  <div class="ts-conn">Reconnecting…</div><div class="ts-msg" id="t-msg"></div><div class="ts-timer" id="t-timer"></div><div class="ts-banner" id="t-banner"></div>
  <div class="ts-bottom"><div class="ts-me">${avatar(me)}<div><b>${esc(me.name||'Player')}</b><small>LV ${me.level||1} · ID ${me.uid||''}</small></div></div><div class="ts-chips" id="t-chips">${CHIPS.map(v=>chipHTML(v)).join('')}</div><div class="ts-acts" id="t-acts"></div></div>`;
  $s('#t-back').onclick=()=>leaveGame();$s('#t-rules').onclick=()=>modal(TITLES[game]+' · Rules',RULES_LIVE[game]);
  const sn=$s('#t-snd');sn.textContent='⚙️';
  $s('#t-chips').addEventListener('click',e=>{const b=e.target.closest('[data-chip]');if(!b)return;const v=+b.dataset.chip;L.sel=v;sfx.click();paintChips()});
  ({roulette:buildRoulette,dragontiger:buildDT,updown:buildUD,blackjack:buildSeats,trio:buildSeats})[game](game);
  paintChips();
}
function paintChips(){
  if(!L)return;const s=L.s;
  [...stageEl.querySelectorAll('#t-chips [data-chip]')].forEach(b=>{const v=+b.dataset.chip;b.classList.toggle('sel',v===L.sel);b.disabled=!canBet()||(s&&s.balance-pendTotal()<v)});
}
const pendTotal=()=>sum(L.pend)+sum(L.inflight);
function canBet(){
  const s=L?.s;if(!s||s.maintenance)return false;
  if(!(s.phase==='betting'&&sNow()<s.endsAt-250))return false;
  if(s.type==='seat'&&!(s.my&&s.my.seat>=0&&!s.my.leaving))return false;
  return true;
}
function mineNow(){const s=L.s,o={...(s?.mine||{})};for(const src of [L.inflight,L.pend])for(const k in src)o[k]=(o[k]||0)+src[k];return o}

/* ---------- card tables: pick chips into a stake, then press BET ---------- */
function addStake(v){
  if(!canBet()){if(L.s?.my?.seat<0)toast('Tap an empty seat to join the table first.');return}
  const s=L.s,cur=sum(mineNow())+(L.stake||0);
  if(s.balance-pendTotal()-(L.stake||0)<v){toast('Not enough VC.');return}
  if(cur+v>s.limits.spot){toast('Table limit reached.');return}
  L.stake=(L.stake||0)+v;sfx.chip();paintChips();paintActs();seatState(s);
}
function placeStake(){
  if(!L||!L.stake||!canBet())return;const v=L.stake;L.stake=0;addBet('main',v);paintChips();paintActs();
}

/* ---------- betting ---------- */
function addBet(spot,amount){
  if(!canBet()){if(L.s?.type==='seat'&&L.s.my.seat<0)toast('Tap an empty seat to join the table first.');return}
  amount=amount||L.sel;const s=L.s;
  if(s.balance-pendTotal()<amount){toast('Not enough VC.');return}
  if((mineNow()[spot]||0)+amount>s.limits.spot){toast('Table limit reached for this spot.');return}
  if(sum(mineNow())+amount>s.limits.round){toast('Round limit reached.');return}
  L.pend[spot]=(L.pend[spot]||0)+amount;sfx.chip();renderBets(spot);paintBalance();paintChips();paintActs();
  clearTimeout(L.flush);L.flush=setTimeout(flush,320);
}
async function flush(){
  const mine=L;if(!mine||!Object.keys(mine.pend).length)return;if(mine.busy){mine.flush=setTimeout(flush,200);return}
  const batch=mine.pend;mine.pend={};for(const k in batch)mine.inflight[k]=(mine.inflight[k]||0)+batch[k];mine.busy=true;
  try{
    const r=await post('/api/table/'+mine.game+'/bet',{bets:Object.entries(batch).map(([spot,amount])=>({spot,amount}))});
    if(L!==mine)return;for(const k in batch){mine.inflight[k]-=batch[k];if(mine.inflight[k]<=0)delete mine.inflight[k];mine.s.mine[k]=(mine.s.mine[k]||0)+batch[k]}
    mine.s.balance=r.balance;mine.s.myTotal=sum(mine.s.mine);
  }catch(e){
    if(L!==mine)return;for(const k in batch){mine.inflight[k]-=batch[k];if(mine.inflight[k]<=0)delete mine.inflight[k]}toast(e.message);
  }finally{mine.busy=false;if(L===mine){renderBets();paintBalance();paintChips();paintActs();pollSoon()}}
}
async function clearAll(){
  if(!L)return;L.pend={};clearTimeout(L.flush);
  while(L.busy)await sleep(80);
  try{const r=await post('/api/table/'+L.game+'/clear',{});if(L){L.s.mine={};L.s.balance=r.balance;L.inflight={}}}catch(e){toast(e.message)}
  if(L){renderBets();paintBalance();paintActs();pollSoon()}
}
function rebet(mult=1){
  if(!canBet())return;
  if(L.s.type==='seat'){const v=L.lastMine?.main;if(!v){toast('No previous bet to repeat.');return}addBet('main',v);return}const src=mult===1?L.lastMine:{...mineNow()};
  if(!src||!sum(src)){toast(mult===1?'No previous bet to repeat.':'Place a bet first.');return}
  let total=0;for(const k in src)total+=src[k]*(mult===1?1:1);
  if(L.s.balance-pendTotal()<total){toast('Not enough VC.');return}
  for(const k in src){if((mineNow()[k]||0)+src[k]>L.s.limits.spot)continue;L.pend[k]=(L.pend[k]||0)+src[k]}
  sfx.chip();renderBets();paintBalance();paintActs();clearTimeout(L.flush);L.flush=setTimeout(flush,200);
}
function renderBets(only){
  const s=L.s;if(!s)return;if(s.type==='seat'){seatState(s);return}const mine=mineNow();
  const els=only?stageEl.querySelectorAll(`[data-spot="${only}"]`):stageEl.querySelectorAll('[data-spot]');
  els.forEach(el=>{
    const sp=el.dataset.spot,m=mine[sp]||0,tot=s.totals?.[sp]||0,srv=s.mine?.[sp]||0,oth=Math.max(0,tot-srv);
    const sig=m+'|'+oth;if(el.dataset.sig===sig)return;const grew=(+(el.dataset.sig||'0|0').split('|')[0])<m;el.dataset.sig=sig;
    if(el.offsetWidth>=60&&el.offsetHeight>=24){            /* big spot: chips land anywhere on it, like a real table */
      el.querySelectorAll('.stk').forEach(x=>x.remove());
      const pool0=el.querySelector('.pool');if(pool0)pool0.textContent=tot>0?'TABLE · '+fmt(tot):'';
      messChips(el,'mine',m);messChips(el,'oth',oth);
      if(el.classList.contains('z3')){let t=el.querySelector('.mtot');if(m>0){if(!t){t=document.createElement('i');t.className='mtot';el.appendChild(t)}t.textContent='YOU · '+fmt(m)}else if(t)t.remove()}
      return;
    }
    el.querySelectorAll('.stk').forEach(x=>x.remove());
    const big=el.classList.contains('z3');
    if(oth>0)el.insertAdjacentHTML('beforeend',stk(oth,'oth',big?'':'right:2px;top:2px'));
    if(m>0)el.insertAdjacentHTML('beforeend',stk(m,'mine'+(grew?' stkpop':'')+(oth>0&&big?' has-o':''),big?'':'left:50%;top:50%;margin:-13px 0 0 -13px'));
    const pool=el.querySelector('.pool');if(pool)pool.textContent=tot>0?'TABLE · '+fmt(tot):'';
  });
}
/* chips scattered over a betting spot. Each tap adds one chip at a random place (near the tap); a clear or a new round wipes them. */
const CHIPD=[10000,5000,1000,500,100,50,20,10];
function decomp(v,max){const out=[];for(const d of CHIPD){while(v>=d&&out.length<max){out.push(d);v-=d}}return out}
function noteTap(e,el){try{const r=el.getBoundingClientRect();L.tap={spot:el.dataset.spot,x:(e.clientX-r.left)/Math.max(1,r.width),y:(e.clientY-r.top)/Math.max(1,r.height),t:Date.now()}}catch{}}
function messChips(el,kind,total){
  const st=el._m||(el._m={mine:[],oth:[]}),list=st[kind];let have=list.reduce((a,c)=>a+c.v,0);
  if(total<have||total===0){list.forEach(c=>c.el.remove());list.length=0;have=0}
  if(total>have){
    const tap=kind==='mine'&&L.tap&&L.tap.spot===el.dataset.spot&&Date.now()-L.tap.t<900?L.tap:null;
    const small=el.offsetHeight<60,mx=small?.14:.1,my=small?.3:.16;
    decomp(total-have,Math.max(0,48-list.length)).forEach(v=>{
      let x=mx+Math.random()*(1-2*mx),y=my+Math.random()*(1-2*my);
      if(tap){x=Math.min(1-mx,Math.max(mx,tap.x+(Math.random()-.5)*.16));y=Math.min(1-my,Math.max(my,tap.y+(Math.random()-.5)*.3))}
      const c=document.createElement('span');c.className='mch '+kind+' c'+v+' new';c.textContent=fmtc(v);
      c.style.left=(x*100).toFixed(1)+'%';c.style.top=(y*100).toFixed(1)+'%';c.style.setProperty('--r',Math.round(Math.random()*360)+'deg');
      el.appendChild(c);setTimeout(()=>c.classList.remove('new'),350);list.push({v,el:c});
    });
  }
}
function paintBalance(){if(!L||!L.s)return;const v=L.s.balance-pendTotal();const b=$s('#t-bal');if(b)b.textContent=fmt(Math.max(0,v));if(me)me.balance=L.s.balance;}

/* ---------- action buttons (rebuilt only when their layout changes) ---------- */
function btn(label,cls,fn,disabled=false,sub=''){return {label,cls,fn,disabled,sub}}
function setActs(list){
  const sig=list.map(b=>b.label+'|'+b.cls+'|'+b.sub).join('~');const box=$s('#t-acts');
  if(sig!==L.acts){
    L.acts=sig;box.innerHTML='';
    list.forEach((b,i)=>{const el=document.createElement('button');el.className='tbtn '+b.cls;el.innerHTML=esc(b.label)+(b.sub?`<small>${esc(b.sub)}</small>`:'');el.onclick=()=>{sfx.click();L.actFns[i]?.()};box.appendChild(el)});
  }
  box.classList.toggle('many',list.length>3);
  L.actFns=list.map(b=>b.fn);[...box.children].forEach((el,i)=>el.disabled=!!list[i].disabled);
}
function paintActs(){
  if(!L||!L.s)return;const s=L.s,g=L.game,bet=canBet(),total=sum(mineNow());
    const showChips=(s.phase==='idle'||s.phase==='betting');
  $s('#t-chips').style.visibility=showChips?'visible':'hidden';
  if(s.type==='seat'){
    const my=s.my,hand=my.seat>=0?s.seats[my.seat]?.hand:null;
    if(my.seat<0){setActs([]);return}
    if(g==='blackjack'&&s.phase==='insure'&&hand?.insure){
      const ins=hand.insure;
      if(ins.choice){setActs([btn(hand.insurance?'INSURED ✓':'NO INSURANCE','dim',()=>{},true)]);return}
      setActs([btn('NO THANKS','red',()=>act('noinsure')),btn('INSURANCE','gold big',()=>act('insure'),!ins.canBuy,'−'+fmt(ins.cost)+' · pays 2:1')]);return;
    }
    if(g==='blackjack'&&s.phase==='playing'&&s.turn===my.seat&&hand?.state==='playing'&&hand.can){
      const c=hand.can,cp=hand.parts[hand.cur]||{};
      const list=[btn('STAND','red',()=>act('stand')),btn('HIT','green big',()=>act('hit'),!c.hit),btn('DOUBLE','gold',()=>act('double'),!c.double,'+'+fmt(c.cost))];
      if(c.split)list.push(btn('SPLIT','split',()=>act('split'),false,'+'+fmt(c.cost)));
      if(c.surrender)list.push(btn('SURRENDER','dim',()=>act('surrender'),false,'½ back'));
      setActs(list);return;
    }
    if(g==='trio'&&s.phase==='decide'&&hand&&!hand.action){
      if(!hand.seen){setActs([btn('FOLD','red',()=>act('fold')),btn('SEE CARDS','green big',()=>act('see')),btn('BLIND RAISE','gold',openBlind,s.balance<hand.ante,'1×–3×')]);}
      else{closeBlind();setActs([btn('FOLD','red big',()=>act('fold')),btn('RAISE','gold big',()=>act('raise'),s.balance<hand.ante,'+'+fmt(hand.ante))]);}
      return;
    }
    if(showChips){
      setActs([btn(my.leaving?'LEAVING…':'STAND UP','dim',leaveSeat,my.leaving),btn('CLEAR','',clearAll,!total||s.phase!=='betting'),btn('REBET','',()=>rebet(1),!bet||!L.lastMine||!!total),btn('×2','',()=>addBet('main',total),!bet||!total)]);
      return;
    }
    setActs([]);return;
  }
  if(showChips){setActs([btn('CLEAR','',clearAll,!total||s.phase!=='betting'),btn('REBET','',()=>rebet(1),!bet||!L.lastMine||!!total),btn('×2','',()=>rebet(2),!bet||!total)]);}
  else setActs([]);
}
async function act(action,extra={}){
  if(!L)return;const mine=L;
  try{const r=await post('/api/table/'+mine.game+'/act',{action,...extra});if(L===mine){mine.s.balance=r.balance;if(action==='see'){}}}catch(e){toast(e.message)}
  pollSoon();
}
async function leaveSeat(){
  try{const r=await post('/api/table/'+L.game+'/leave',{});if(r.message)toast(r.message)}catch(e){toast(e.message)}pollSoon();
}
async function sit(i){
  try{await post('/api/table/'+L.game+'/sit',{seat:i});sfx.click()}catch(e){toast(e.message)}pollSoon();
}
function openBlind(){
  const s=L.s,h=s.seats[s.my.seat].hand,box=$s('#blind');if(!box)return;
  const rng=box.querySelector('input');rng.min=h.ante;rng.max=h.ante*3;rng.step=10;rng.value=h.ante;
  const upd=()=>{box.querySelector('.val b').textContent=fmt(+rng.value);box.querySelector('.val span').textContent=(rng.value/h.ante).toFixed(1).replace('.0','')+'× ante'};
  rng.oninput=upd;upd();box.querySelector('.rmin').textContent=fmt(h.ante);box.querySelector('.rmax').textContent=fmt(h.ante*3);
  box.style.display='block';
  box.querySelector('[data-go]').onclick=()=>{box.style.display='none';act('blind',{amount:+rng.value})};
  box.querySelector('[data-no]').onclick=()=>{box.style.display='none'};
}
function closeBlind(){const b=$s('#blind');if(b)b.style.display='none'}

/* ---------- timer ---------- */
function paintTimer(){
  if(!L||!L.s){return}const s=L.s,el=$s('#t-timer');let end=0;
  if(s.phase==='betting')end=s.endsAt;else if(s.phase==='playing')end=s.turnEnds;else if(s.phase==='insure')end=s.endsAt;else if(s.phase==='decide')end=s.endsAt;else if(s.phase==='idle'&&s.endsAt>sNow())end=s.endsAt;
  if(!end){el.style.display='none';return}
  const left=Math.max(0,Math.ceil((end-sNow())/1000));el.style.display='grid';el.textContent=left;el.classList.toggle('hot',left<=4&&s.phase!=='idle');el.classList.toggle('next',s.phase==='idle');
  if(L.lastTick!==left&&left<=3&&left>0&&s.phase==='betting')sfx.tick(left);L.lastTick=left;
}

/* ---------- state ---------- */
function onState(s){
  const prev=L.s;L.s=s;
  $s('#t-online').textContent=`${s.online} at the table · live`;
  if(L.doneNo===undefined){L.doneNo=s.last?.no??0;L.betNo=s.phase==='betting'?s.no:-1;L.revealNo=['reveal','dealer','insure','playing','decide'].includes(s.phase)?s.no:-1;L.first=true}
  /* guard: keep what the player just tapped but the server has not seen yet */
  if(['reveal','dealer','insure','playing','decide'].includes(s.phase)&&sum(s.mine)&&s.no!==L.capturedNo){L.lastMine={...s.mine};L.capturedNo=s.no}
  if(s.type==='open')openState(s,prev);else seatState(s,prev);
  paintBalance();paintChips();paintActs();paintTimer();if(s.type==='open')renderBets();
  if(s.maintenance)say('New rounds are paused');
  L.first=false;try{window.House&&House.liveState(s)}catch(e){}
  if(!L.tickInt){L.tickInt=setInterval(()=>{if(!L){return}paintTimer()},250);L.cleanup.push(()=>clearInterval(L.tickInt))}
}
function outcome(last,extraWinSpots){
  const m=last?.mine;if(!m)return;
  if(m.payout>m.bet){banner(`<small>YOU WIN · ${fmt(m.payout)} RETURNED</small><b>+${fmt(m.payout-m.bet)}</b>`,'',3200);sfx.win(m.payout>=m.bet*8?3:m.payout>=m.bet*3?2:1);if(typeof Fx!=='undefined')Fx.rain(m.payout>=m.bet*5?60:24,1600);setBalance(L.s.balance)}
  else if(m.payout===m.bet&&m.bet>0)banner(`<small>PUSH</small><b>Stake returned</b>`,'lose',2200);
  else if(m.bet>0){banner(`<small>NO WIN THIS ROUND</small><b>−${fmt(m.bet-m.payout)}</b>`,'lose',2200);sfx.lose()}
}

/* ================= ROULETTE ================= */
/* inside-bet hot spots: an invisible grid on top of the board that has the same columns and rows, so each spot sits exactly on a line or corner */
function rlHot(){
  let h='<div class="rl-hot">';
  const hz=(spot,cls,tip)=>`<i class="hz ${cls}" data-spot="${spot}" title="${tip}"></i>`;
  const cell=(col,row,inner,span)=>`<div class="hc" style="grid-column:${col};grid-row:${row}${span?'/span '+span:''}">${inner}</div>`;
  h+=cell(1,1,hz('s0-00','hb','0 and 00 · pays 17 to 1'));
  for(let j=0;j<12;j++)for(let r=0;r<3;r++){
    const n=3*(j+1)-r;let inner='';
    if(j===0)inner+=hz(r===0?'s0-3':r===1?'s00-2':'s00-1','hl','Split · pays 17 to 1');
    if(j<11)inner+=hz('s'+n+'-'+(n+3),'hr','Split '+n+' / '+(n+3)+' · pays 17 to 1');
    if(r<2)inner+=hz('s'+(n-1)+'-'+n,'hb','Split '+(n-1)+' / '+n+' · pays 17 to 1');
    if(r<2&&j<11)inner+=hz('q'+(n-1),'hc2','Corner · pays 8 to 1');
    if(r===2)inner+=hz('t'+n,'hb st','Street '+n+'-'+(n+2)+' · pays 11 to 1');
    if(r===2&&j<11)inner+=hz('l'+n,'hc2 ln','Six line · pays 5 to 1');
    h+=cell(j+2,r+1,inner);
  }
  return h+'</div>';
}
function rlInside(sp){
  let m;if(m=/^s(00|\d+)-(00|\d+)$/.exec(sp))return [m[1],m[2]];
  if(m=/^t(\d+)$/.exec(sp)){const n=+m[1];return [n,n+1,n+2].map(String)}
  if(m=/^q(\d+)$/.exec(sp)){const n=+m[1];return [n,n+1,n+3,n+4].map(String)}
  if(m=/^l(\d+)$/.exec(sp)){const n=+m[1];return [0,1,2,3,4,5].map(i=>String(n+i))}
  return null;
}
/* tell the player which numbers a line touches and how the stake is divided */
function lineHint(sp){
  const nums=rlInside(sp);if(!nums||!L)return;
  const n=nums.length,amt=L.sel||0,each=amt/n,kind=/^s/.test(sp)?'SPLIT':/^t/.test(sp)?'STREET':/^q/.test(sp)?'CORNER':'SIX LINE';
  const pay=36/n-1,fx=v=>Number.isInteger(v)?String(v):v.toFixed(2).replace(/0+$/,'');
  let h=$s('#rl-hint');if(!h){h=document.createElement('div');h.id='rl-hint';h.className='rl-hint';$s('#scene').appendChild(h)}
  h.innerHTML='<b>'+kind+' · ÷'+n+'</b><span>'+nums.join(' · ')+'</span><small>'+fmt(amt)+' VC → '+fx(each)+' on each · pays '+fx(pay)+' to 1</small>';
  h.classList.remove('show');void h.offsetWidth;h.classList.add('show');
  clearTimeout(h._t);h._t=setTimeout(()=>{h.classList.remove('show');stageEl.querySelectorAll('.sp.touch').forEach(x=>x.classList.remove('touch'))},2600);
  stageEl.querySelectorAll('.sp.touch').forEach(x=>x.classList.remove('touch'));
  nums.forEach(x=>{const c=stageEl.querySelector('.sp[data-spot="n'+x+'"]');if(c)c.classList.add('touch')});
}
function buildRoulette(){
  stageEl.querySelector('#t-bg').style.background='radial-gradient(700px 400px at 30% 40%,#2a1060,#0a0418)';
  const sc=$s('#scene');
  const N=38,a=360/N,pt=(r,deg)=>[r*Math.sin(deg*Math.PI/180),-r*Math.cos(deg*Math.PI/180)];
  let wedges='',nums='';
  WHEEL.forEach((p,i)=>{
    const a0=i*a-a/2,a1=i*a+a/2,[x0,y0]=pt(126,a0),[x1,y1]=pt(126,a1),[x2,y2]=pt(98,a1),[x3,y3]=pt(98,a0),col=pocketColor(p);
    wedges+=`<path d="M${x0} ${y0}A126 126 0 0 1 ${x1} ${y1}L${x2} ${y2}A98 98 0 0 0 ${x3} ${y3}Z" fill="${col==='red'?'#c4203e':col==='green'?'#11833f':'#15151f'}" stroke="#d7a64a" stroke-width=".8"/>`;
    nums+=`<text transform="rotate(${i*a}) translate(0,-117)" text-anchor="middle" dominant-baseline="middle" fill="#fff" font-size="${p.length>1?7:8.5}" font-weight="800" font-family="system-ui">${p}</text>`;
  });
  let spokes='';for(let k=0;k<4;k++)spokes+=`<g transform="rotate(${k*90})"><rect x="-3.5" y="-52" width="7" height="46" rx="3" fill="url(#gGold)"/><circle cy="-52" r="6" fill="url(#gGold)"/></g>`;
  sc.innerHTML=`<div class="rl-wheel"><svg viewBox="-150 -150 300 300"><circle r="148" fill="url(#gWood)"/><circle r="140" fill="#3b1a09"/><circle r="133" fill="none" stroke="url(#gGold)" stroke-width="5"/>
  <g id="wheelrot">${wedges}<circle r="98" fill="#4a230d" stroke="#d7a64a" stroke-width="2"/><circle r="74" fill="url(#gWood)"/><circle r="56" fill="#e8d6a8" stroke="#d7a64a" stroke-width="2"/>${nums}${spokes}<circle r="12" fill="url(#gGold)" stroke="#fff3b0" stroke-width="1.5"/><circle id="ball" r="5.2" cx="0" cy="-123" fill="#fff" stroke="#bbb" stroke-width=".6" opacity="0"/></g></svg></div>
  <div class="rl-res" id="rl-res"></div>
  <div class="rl-board" id="rl-board"></div><div class="rl-hist" id="rl-hist"></div>`;
  const board=$s('#rl-board');let h='';
  h+=`<div class="sp green" data-spot="n0" style="grid-column:1;grid-row:1/span 1">0</div><div class="sp green" data-spot="n00" style="grid-column:1;grid-row:2/span 2">00</div>`;
  for(let j=0;j<12;j++)for(let r=0;r<3;r++){const n=3*(j+1)-r;h+=`<div class="sp ${REDS.has(n)?'red':'black'}" data-spot="n${n}" style="grid-column:${j+2};grid-row:${r+1}">${n}</div>`}
  [['c3',1],['c2',2],['c1',3]].forEach(([sp,r])=>h+=`<div class="sp out" data-spot="${sp}" style="grid-column:14;grid-row:${r}">2:1</div>`);
  [['d1','1st 12',2],['d2','2nd 12',6],['d3','3rd 12',10]].forEach(([sp,t,c])=>h+=`<div class="sp out" data-spot="${sp}" style="grid-column:${c}/span 4;grid-row:4">${t}</div>`);
  [['low','1–18'],['even','EVEN'],['red','RED'],['black','BLACK'],['odd','ODD'],['high','19–36']].forEach(([sp,t],i)=>h+=`<div class="sp out ${sp==='red'?'red':sp==='black'?'black':''}" data-spot="${sp}" style="grid-column:${2+i*2}/span 2;grid-row:5">${t}</div>`);
  board.innerHTML=h+rlHot();
  const tg=document.createElement('button');tg.type='button';tg.id='rl-in';tg.className='rl-in';tg.innerHTML='<b>LINE BETS</b><small>Tap any gold line · split over its numbers</small>';
  tg.onclick=()=>{const on=board.classList.toggle('inside');tg.classList.toggle('on',on);tg.querySelector('small').textContent=on?'Bright guides on · tap a line':'Tap any gold line · split over its numbers';sfx.click&&sfx.click()};
  sc.appendChild(tg);
  board.addEventListener('click',e=>{const el=e.target.closest('[data-spot]');if(el){noteTap(e,el);lineHint(el.dataset.spot);addBet(el.dataset.spot)}});
  const mg=$s('#t-msg');mg.style.top='9px';mg.style.left='520px';timerPos(262,56);L.wheel={ang:0,last:performance.now(),spin:null};
  const loop=now=>{
    if(!L)return;const w=L.wheel,dt=now-w.last;w.last=now;const g=document.getElementById('wheelrot'),ball=document.getElementById('ball');
    if(g){
      if(w.spin){
        const sp=w.spin,t=Math.max(0,sNow()-sp.start),T=sp.dur;w.ang+=dt*.06;const u=Math.min(1,t/T);
        const phi=sp.final-360*5*Math.pow(1-u,2.3);let r=u<.5?123:123-19*Math.pow((u-.5)/.5,.8)+Math.sin(u*70)*(1-u)*3.2;
        const [bx,by]=pt(r,phi);ball.setAttribute('cx',bx.toFixed(1));ball.setAttribute('cy',by.toFixed(1));ball.setAttribute('opacity','1');
        if(u<1&&Math.floor(phi/a)!==sp.k){sp.k=Math.floor(phi/a);if(u>.45&&Math.random()<.5)sfx.wheel(sp.k)}
        if(u>=1&&!sp.done){sp.done=true;sfx.stop(2);const res=$s('#rl-res');if(res){res.textContent=sp.pocket;res.className='rl-res show '+pocketColor(sp.pocket)}markWinners(sp.pocket)}
      }else w.ang+=dt*.008;
      g.setAttribute('transform','rotate('+w.ang.toFixed(2)+')');
    }
    L.raf=requestAnimationFrame(loop);
  };
  L.raf=requestAnimationFrame(loop);
}
function winSpotsRoulette(p){const out=[];stageEl.querySelectorAll('[data-spot]').forEach(el=>{const sp=el.dataset.spot;let m=0;if(rlInside(sp))m=rlInside(sp).includes(p)?1:0;else if(sp[0]==='n')m=sp.slice(1)===p?1:0;else if(p!=='0'&&p!=='00'){const n=+p;m={red:REDS.has(n),black:!REDS.has(n),odd:n%2===1,even:n%2===0,low:n<=18,high:n>=19,d1:n<=12,d2:n>=13&&n<=24,d3:n>=25,c1:n%3===1,c2:n%3===2,c3:n%3===0}[sp]?1:0}if(m)out.push(el)});return out}
function markWinners(p){stageEl.querySelectorAll('.sp.win').forEach(x=>x.classList.remove('win'));winSpotsRoulette(p).forEach(x=>x.classList.add('win'))}
function openState(s,prev){
  const g=L.game;
  if(s.phase==='betting'&&L.betNo!==s.no){L.betNo=s.no;newRoundVisuals(s);if(!L.first)sfx.click()}
  if(s.phase==='reveal'&&L.revealNo!==s.no){L.revealNo=s.no;startReveal(s)}
  if(s.phase==='idle'&&s.last&&L.doneNo!==s.last.no){
    const had=L.revealNo===s.last.no;L.doneNo=s.last.no;
    if(!had)staticResult(s.last.result);else outcome(s.last);
    L.lastShown=s.last.no;
  }
  if(L.first&&s.phase==='idle'&&s.last)staticResult(s.last.result);
  say(({idle:'NEXT ROUND SOON',betting:'PLACE YOUR BETS',reveal:g==='roulette'?'NO MORE BETS':'REVEALING…'})[s.phase]||'');
  if(s.phase==='reveal'&&L.revealNo===s.no&&L.first){startReveal(s)}
  renderHistory(s);renderPlayers(s);
}
function newRoundVisuals(s){
  stageEl.querySelectorAll('.win,.lose').forEach(x=>x.classList.remove('win','lose'));
  const res=$s('#rl-res');if(res)res.className='rl-res';
  const b=L.wheel;if(b){b.spin=null;const ball=document.getElementById('ball');if(ball)ball.setAttribute('opacity','0')}
  if(L.game==='dragontiger')resetDT();if(L.game==='updown')resetUD();
}
function startReveal(s){
  const g=L.game,rev=REVEAL[g],start=s.endsAt-rev;
  if(g==='roulette'){
    const idx=s.result.idx,T=rev-150;L.wheel.spin={start:start,dur:T,final:idx*(360/38),pocket:s.result.pocket,k:0,done:false};sfx.spin();
    const res=$s('#rl-res');if(res)res.className='rl-res';
  }
  if(g==='dragontiger')revealDT(s.result,start);
  if(g==='updown')revealUD(s.result,start);
}
function staticResult(r){
  if(L.game==='roulette'){const res=$s('#rl-res');if(res){res.textContent=r.pocket;res.className='rl-res show '+pocketColor(r.pocket)}markWinners(r.pocket);const ball=document.getElementById('ball');if(ball){const a=360/38*r.idx;ball.setAttribute('cx',(104*Math.sin(a*Math.PI/180)).toFixed(1));ball.setAttribute('cy',(-104*Math.cos(a*Math.PI/180)).toFixed(1));ball.setAttribute('opacity','1')}}
  if(L.game==='dragontiger')revealDT(r,0,true);
  if(L.game==='updown')revealUD(r,0,true);
}
function renderHistory(s){
  const h=s.history.slice().reverse();let html;
  if(L.game==='roulette'){const box=$s('#rl-hist');if(!box)return;html='<small>LAST</small>'+h.slice(0,14).map(x=>`<i class="${pocketColor(x.pocket)}">${x.pocket}</i>`).join('');if(box.dataset.h!==html){box.dataset.h=html;box.innerHTML=html}}
  else{const box=$s('#hist3');if(!box)return;const L2=L.game==='dragontiger'?x=>x.winner==='dragon'?['D','D']:x.winner==='tiger'?['T','T']:['E','=']:x=>[x.total<7?'d':x.total>7?'t':'e',x.total];
    html='<small>HISTORY</small>'+h.map(x=>{const [c,t]=L2(x);return `<i class="${c}">${t}</i>`}).join('');if(box.dataset.h!==html){box.dataset.h=html;box.innerHTML=html}}
}
function renderPlayers(s){
  return; /* real players are no longer drawn beside the table (house players use that space) */
  const list=s.players||[];
  if(L.game==='roulette'){return}
  const html=i=>list.slice(i?4:0,i?7:4).map(p=>`<div class="pl ${p.me?'me':''}">${avatar(p)}<b>${esc(p.name)}</b><em>${fmt(p.total)}</em></div>`).join('');
  const a=$s('#side-l'),b=$s('#side-r');if(!a)return;const ha=html(0),hb=html(1);if(a.dataset.h!==ha){a.dataset.h=ha;a.innerHTML=ha}if(b.dataset.h!==hb){b.dataset.h=hb;b.innerHTML=hb}
}

/* ================= THREE-ZONE TABLES ================= */
function zones(defs){
  return defs.map(d=>`<div class="z3 ${d.pos}" data-spot="${d.spot}"><div class="pool"></div><h3 style="color:${d.color||'#fff'}">${d.name}</h3><em>${d.odds}</em></div>`).join('');
}
function buildDT(){
  $s('#t-bg').style.cssText="background:#0b0518 url(/art/dt-bg.jpg) center/cover";
  $s('#scene').innerHTML=`<div class="dealer-av" style="background-image:url(/art/dealer.jpg);left:412px;top:40px"></div><div class="slot3" id="dt-d" style="left:316px;top:44px">DRAGON</div><div class="slot3" id="dt-t" style="left:508px;top:44px">TIGER</div>
  <div class="side l" id="side-l"></div><div class="side r" id="side-r"></div>${zones([{pos:'l',spot:'dragon',name:'DRAGON',odds:'PAYS 1 : 1<br>BET 100 → GET 200',color:'#bcd2ff'},{pos:'m',spot:'tie',name:'TIE',odds:'PAYS 11 : 1<br>BET 100 → GET 1,200',color:'#b9ffdc'},{pos:'r',spot:'tiger',name:'TIGER',odds:'PAYS 1 : 1<br>BET 100 → GET 200',color:'#ffd0bd'}])}<div class="hist3" id="hist3"></div>`;
  $s('#scene').addEventListener('click',e=>{const el=e.target.closest('[data-spot]');if(el){noteTap(e,el);addBet(el.dataset.spot)}});
  timerPos(417,100);$s('#t-timer').style.width='46px';
  $s('#t-msg').style.top='142px';
}
function resetDT(){['dt-d','dt-t'].forEach((id,i)=>{const el=$s('#'+id);el.innerHTML=i?'TIGER':'DRAGON';el.classList.remove('glow');el.style.display=''})}
function revealDT(r,start,instant){
  const place=(id,card,faceUp)=>{const el=$s('#'+id);el.innerHTML='';const c=cardEl(faceUp?card:null,'big');el.appendChild(c);return c};
  const dEl=$s('#dt-d'),tEl=$s('#dt-t');const sleepUntil=t=>Math.max(0,t-sNow());
  const show=(winner)=>{stageEl.querySelectorAll('.z3').forEach(z=>z.classList.remove('win','lose'));stageEl.querySelectorAll('.z3').forEach(z=>{const sp=z.dataset.spot;z.classList.add(sp===winner?'win':'lose')});if(winner==='dragon')dEl.classList.add('glow');if(winner==='tiger')tEl.classList.add('glow');if(winner==='tie'){dEl.classList.add('glow');tEl.classList.add('glow')}};
  if(instant){const a=place('dt-d',r.dragon,true),b=place('dt-t',r.tiger,true);a.style.animation=b.style.animation='none';show(r.winner);return}
  const my=L;const c1=place('dt-d',r.dragon,false),c2=place('dt-t',r.tiger,false);sfx.card();
  const steps=[[start+900,()=>{setFace(c1,r.dragon)}],[start+2300,()=>{setFace(c2,r.tiger)}],[start+3500,()=>{show(r.winner);sfx.stop(1)}]];
  steps.forEach(([t,fn])=>setTimeout(()=>{if(L===my)fn()},sleepUntil(t)));
}
function buildUD(){
  $s('#t-bg').style.cssText="background:radial-gradient(700px 360px at 50% 20%,#4a1d96,#0d0720 70%)";
  $s('#scene').innerHTML=`<div class="dealer-av" style="background-image:url(/art/dealer.jpg);left:284px;top:44px"></div><div class="die" id="die1" style="left:386px;top:46px"></div><div class="die" id="die2" style="left:464px;top:46px"></div><div class="die-total" id="die-total"></div>
  <div class="side l" id="side-l"></div><div class="side r" id="side-r"></div>${zones([{pos:'l',spot:'down',name:'DOWN',odds:'2 – 6 · PAYS 1 : 1<br>BET 100 → GET 200',color:'#bcd2ff'},{pos:'m',spot:'seven',name:'SEVEN',odds:'7 · PAYS 4 : 1<br>BET 100 → GET 500',color:'#b9ffdc'},{pos:'r',spot:'up',name:'UP',odds:'8 – 12 · PAYS 1 : 1<br>BET 100 → GET 200',color:'#ffd0bd'}])}<div class="hist3" id="hist3"></div>`;
  $s('#scene').addEventListener('click',e=>{const el=e.target.closest('[data-spot]');if(el){noteTap(e,el);addBet(el.dataset.spot)}});
  timerPos(594,48);$s('#t-msg').style.top='142px';
  setPips($s('#die1'),1);setPips($s('#die2'),1);
}
const PIPS={1:[4],2:[0,8],3:[0,4,8],4:[0,2,6,8],5:[0,2,4,6,8],6:[0,2,3,5,6,8]};
function setPips(el,n){el.innerHTML=Array.from({length:9},(_,i)=>`<i class="${PIPS[n].includes(i)?'on':''}"></i>`).join('')}
function resetUD(){const t=$s('#die-total');if(t)t.textContent='';['die1','die2'].forEach(id=>{const d=$s('#'+id);d.classList.remove('glow','rolling')})}
function revealUD(r,start,instant){
  const d1=$s('#die1'),d2=$s('#die2');
  const done=()=>{[d1,d2].forEach(d=>d.classList.remove('rolling'));setPips(d1,r.dice[0]);setPips(d2,r.dice[1]);d1.classList.add('glow');d2.classList.add('glow');$s('#die-total').textContent='TOTAL '+r.total;const w=r.total<7?'down':r.total>7?'up':'seven';stageEl.querySelectorAll('.z3').forEach(z=>z.classList.add(z.dataset.spot===w?'win':'lose'))};
  if(instant){done();return}
  const my=L;d1.classList.add('rolling');d2.classList.add('rolling');d1.classList.remove('glow');d2.classList.remove('glow');sfx.spin();
  let n=0;const iv=setInterval(()=>{if(L!==my){clearInterval(iv);return}setPips(d1,1+Math.floor(Math.random()*6));setPips(d2,1+Math.floor(Math.random()*6));if(n++%2===0)sfx.tick(n%6)},110);
  setTimeout(()=>{clearInterval(iv);if(L===my){done();sfx.stop(1)}},Math.max(0,start+3000-sNow()));
}

/* ================= SEAT TABLES (blackjack, trio) ================= */
function buildSeats(game){
  const bj=game==='blackjack';
  $s('#t-bg').style.cssText=`background:#0b0518 url(/art/${bj?'bj':'trio'}-bg.jpg) center/cover`;
  let h=`<div class="dealer-av" style="background-image:url(/art/dealer.jpg)"></div><div class="dealer-name">MAYA<small>YOUR DEALER</small></div><div class="dcards" id="dcards"></div><div class="dtot" id="dtot"></div>`;
  SEATPOS.forEach(([x,y],i)=>h+=`<div class="seat empty" id="seat${i}" style="left:${x}px;top:${y}px"><div class="tag"></div><div class="cards"></div><div class="stot"></div><div class="res"></div><div class="bet"></div><div class="who"></div><button class="sitbtn" data-sit="${i}">SIT HERE</button></div>`);
  h+=`<div class="hint" id="hint"></div><div class="blind" id="blind"><h4>BLIND RAISE</h4><p>Choose your raise before you look at your cards. Drag the slider. Pays 1 to 1 if you beat the dealer.</p><div class="val"><b>0</b><span></span></div><input type="range"><div class="rng"><span class="rmin"></span><span class="rmax"></span></div><div class="row"><button class="tbtn dim" data-no>CANCEL</button><button class="tbtn gold" data-go>CONFIRM RAISE</button></div></div>`;
  $s('#scene').innerHTML=h;
  $s('#scene').addEventListener('click',e=>{const b=e.target.closest('[data-sit]');if(b){sit(+b.dataset.sit);return}if(e.target.closest('button,.blind,input'))return;if(L?.s?.type==='seat'&&L.s.my.seat>=0&&canBet())addBet('main',L.sel)});
  timerPos(356,36);
}
function renderSplit(box,hand){
  box.classList.add('multi');const n=hand.parts.length;box.style.setProperty('--k',n>3?.56:n>2?.68:.84);
  while(box.children.length>n)box.lastChild.remove();
  hand.parts.forEach((p,i)=>{
    let sh=box.children[i];
    if(!sh||!sh.classList.contains('sh')){box.innerHTML='';hand.parts.forEach(()=>{const d=document.createElement('div');d.className='sh';d.innerHTML='<div class="shc"></div><div class="sht"></div>';box.appendChild(d)});sh=box.children[i]}
    sh.classList.toggle('act',!!p.active);sh.classList.toggle('bust',p.state==='bust');
    syncCards(sh.querySelector('.shc'),p.cards,'');
    const t=sh.querySelector('.sht');const txt=p.state==='bust'?'BUST '+p.total:p.state==='surrender'?'SURRENDER':p.total+(p.doubled?' ×2':'');
    if(t.textContent!==txt)t.textContent=txt;
  });
}
function seatState(s,prev){
  const g=L.game,bj=g==='blackjack',my=s.my;
  syncCards($s('#dcards'),s.dealer.cards,'');
  const dt=$s('#dtot');
  if(bj){dt.style.display=s.dealer.total?'block':'none';dt.textContent=s.dealer.natural?'BLACKJACK':s.dealer.total>21?'BUST '+s.dealer.total:s.dealer.total||''}
  else{dt.style.display=s.dealer.rank?'block':'none';dt.textContent=s.dealer.rank?(s.dealer.rank+(s.dealer.qualifies?'':' · does not qualify')):''}
  s.seats.forEach((v,i)=>{
    const el=$s('#seat'+i);el.classList.toggle('empty',!v);el.classList.toggle('you',!!v?.you);el.classList.toggle('turn',s.turn===i);
    const sit=el.querySelector('.sitbtn');sit.style.display=(!v&&my.seat<0)?'block':'none';if(!v)sit.parentElement.classList.add('empty');
    if(!v){el.querySelector('.cards').innerHTML='';el.querySelector('.stot').style.display='none';el.querySelector('.res').className='res';el.querySelector('.tag').style.display='none';return}
    const who=el.querySelector('.who'),wh=`${avatar(v)}<div><b>${esc(v.name)}</b><small>${v.you?'YOU · ':''}LV ${v.level}</small></div>`;if(who.dataset.h!==wh){who.dataset.h=wh;who.innerHTML=wh}
    const bet=el.querySelector('.bet'),betNow=v.hand?v.hand.bet:(v.you?sum(mineNow()):v.bet);
    bet.style.display=betNow>0?'flex':'none';const bt=`<span class="coin" style="width:14px;height:14px;font-size:8px">V</span>${fmt(betNow)}`;if(bet.dataset.h!==bt){bet.dataset.h=bt;bet.innerHTML=bt}
    const cards=el.querySelector('.cards'),hand=v.hand;
    if(bj&&hand&&hand.parts&&hand.parts.length>1)renderSplit(cards,hand);
    else{if(cards.classList.contains('multi')){cards.classList.remove('multi');cards.innerHTML=''}if(hand)syncCards(cards,hand.cards,'');else cards.innerHTML=''}
    const tot=el.querySelector('.stot'),res=el.querySelector('.res'),tag=el.querySelector('.tag');
    if(bj&&hand&&hand.parts&&hand.parts.length>1)tot.style.display='none';
    else if(bj&&hand){tot.style.display='block';tot.textContent=hand.natural?'BLACKJACK':hand.state==='bust'?'BUST '+hand.total:hand.total;tot.classList.toggle('bad',hand.state==='bust')}
    else if(!bj&&hand&&hand.rank&&hand.cards.every(Boolean)){tot.style.display='block';tot.textContent=hand.rank;tot.classList.remove('bad')}
    else tot.style.display='none';
    /* tag */
    let t='';if(!bj&&hand&&s.phase==='decide'){t=hand.action==='fold'?'FOLDED':hand.action==='blind'?'BLIND ×'+(hand.raise/hand.ante).toFixed(1).replace('.0',''):hand.action==='raise'?'RAISED':hand.seen?'DECIDING…':'CARDS DOWN'}
    if(bj&&hand&&hand.parts&&hand.parts.length>1)t='SPLIT ×'+hand.parts.length;else if(bj&&hand&&hand.doubled)t='DOUBLED';if(bj&&hand&&hand.insurance&&!t)t='INSURED';if(v.afk)t='AWAY';if(v.leaving&&!t)t='LEAVING';
    tag.style.display=t?'block':'none';tag.textContent=t;
    /* result */
    res.className='res';
    if(s.phase==='idle'&&hand&&hand.payout!==undefined){
      const pay=hand.payout,stake=hand.bet;const net=pay-stake;
      if(net>0){res.className='res win';res.textContent='+'+fmt(net)}else if(net===0){res.className='res push';res.textContent='PUSH'}else{res.className='res lose';res.textContent=!bj&&hand.action==='fold'?'FOLDED':'−'+fmt(-net)}
    }
  });
  /* outcomes */
  const mineSeat=my.seat>=0&&s.seats[my.seat]?.hand;
  if(s.phase==='idle'&&s.last&&L.doneNo!==s.last.no){const had=L.revealNo===s.last.no||L.sawRound===s.no;L.doneNo=s.last.no;if(had||!L.first)outcome(s.last)}
  if(s.active)L.sawRound=s.no;
  if(['reveal','dealer','insure','playing','decide','betting'].includes(s.phase))L.revealNo=s.no;
  const bank=bj?{idle:'NEXT ROUND SOON',betting:'PLACE YOUR BETS',insure:'DEALER SHOWS AN ACE · INSURANCE?',playing:'PLAYERS ACTING',dealer:'DEALER PLAYS'}:{idle:'NEXT ROUND SOON',betting:'PLACE YOUR ANTE',decide:s.phase==='decide'&&mineSeat&&!mineSeat.action?'LOOK, FOLD OR RAISE':'WAITING FOR PLAYERS',reveal:'SHOWDOWN'};
  let msg=bank[s.phase]||'';
  say(msg);
  const hint=$s('#hint');hint.textContent=my.seat<0&&s.phase!=='decide'?'Tap an empty seat to join the table':s.phase==='betting'&&my.seat>=0&&!s.myTotal&&!sum(mineNow())?'Pick a chip, then tap the table to bet':'';
  hint.style.top='196px';hint.style.display=hint.textContent?'block':'none';
  if(s.phase!=='decide')closeBlind();
}
return {open,close,active:()=>!!L,game:()=>L?.game};
})();
