'use strict';
/* Blackjack and Trio Royale: animated card tables. The server decides every card; this file animates the deal. */
(function(){
const SUITS=['♠','♥','♦','♣'],RANK=n=>n===1?'A':n===11?'J':n===12?'Q':n===13?'K':String(n);
let shown={P:[],D:[]},els={P:[],D:[]},alive=false,pendingHole=[];
const total=h=>{let a=0,n=0;for(const c of h){if(!c)continue;if(c.n===1){a++;n+=11}else n+=Math.min(10,c.n)}while(n>21&&a){a--;n-=10}return n};
const isTrio=()=>current==='trio';

function cardEl(c,{hole=false}={}){
  const el=document.createElement('div');
  const red=c&&(c.s===1||c.s===2);
  el.className='pcard'+(red?' red':'')+(hole?' hole':'');
  el.innerHTML=c?`<div class="card-inner"><div class="cf front"><b>${RANK(c.n)}</b><i>${SUITS[c.s]}</i><span class="pip">${SUITS[c.s]}</span></div><div class="cf back"><em>✦</em></div></div>`:`<div class="card-inner"><div class="cf front"></div><div class="cf back"><em>✦</em></div></div>`;
  return el;
}
function scene(){return $('.table-scene')}
let sayTimer=0;
function say(text,ms=0){const el=$('#dealer-say');if(!el)return;el.textContent=text;el.classList.add('show');clearTimeout(sayTimer);if(ms)sayTimer=setTimeout(()=>el.classList.remove('show'),ms)}
function sizeCards(){const sc=scene();if(!sc)return;const h=sc.clientHeight,w=sc.clientWidth;sc.style.setProperty('--cw',Math.round(Math.max(40,Math.min(80,h*.135,w*.19)))+'px')}
function totals(extra){
  const p=shown.P.filter(Boolean),d=shown.D.filter((c,i)=>c&&!els.D[i]?.classList.contains('hole'));
  if(!isTrio()){
    $('#tot-P').textContent=p.length?total(p):'';$('#tot-D').textContent=d.length?total(d)+(els.D.some(e=>e.classList.contains('hole'))?'+':''):'';
    $('#tot-P').classList.toggle('bust',total(p)>21);$('#tot-D').classList.toggle('bust',total(d)>21);
  }
  if(extra){if(extra.P)$('#tot-P').textContent=extra.P;if(extra.D)$('#tot-D').textContent=extra.D}
}
async function addCard(zone,c,{hole=false,gap=300}={}){
  const el=cardEl(c,{hole});el.classList.add('dealing');$(`#hand-${zone}`).appendChild(el);
  shown[zone].push(c);els[zone].push(el);sfx.card();totals();
  await sleep(reduceMotion?0:gap);el.classList.remove('dealing');
}
function reveal(zone,i,card){
  const el=els[zone][i];if(!el)return;
  if(card){shown[zone][i]=card;const red=card.s===1||card.s===2;el.classList.toggle('red',red);el.querySelector('.front').innerHTML=`<b>${RANK(card.n)}</b><i>${SUITS[card.s]}</i><span class="pip">${SUITS[card.s]}</span>`}
  el.classList.remove('hole');sfx.flip();totals();
}
function clearTable(){
  const sc=scene();if(!sc)return;
  [...sc.querySelectorAll('.pcard')].forEach(c=>c.classList.add('sweep'));
  const old=[...sc.querySelectorAll('.pcard')];setTimeout(()=>old.forEach(c=>c.remove()),260);
  shown={P:[],D:[]};els={P:[],D:[]};
  $('#table-banner').className='table-banner hidden';$('#tot-P').textContent='';$('#tot-D').textContent='';
  $('#rank-P').textContent='';$('#rank-D').textContent='';
  $('#raise-pill')?.classList.add('hidden');
}
function buttons(){
  const act=roundActive();
  $('#act-deal').classList.toggle('hidden',act);$('#act-play').classList.toggle('hidden',!act);
  const d=$('#deal-btn');if(d){d.disabled=busy;d.textContent=(round&&round.status==='done'?'DEAL AGAIN':isTrio()?'ANTE & DEAL':'DEAL')}
  if(act&&!isTrio()){$$('#act-play button').forEach(b=>b.disabled=busy);$('#double-btn').classList.toggle('hidden',!round.canDouble);$('#double-btn').disabled=busy||me.balance<round.stake}
  if(act&&isTrio()){$('#fold-btn').disabled=busy;const rb=$('#raise-btn');rb.disabled=busy||me.balance<round.ante;rb.textContent='RAISE +'+fmt(round.ante)}
  const pill=$('#bet-badge');if(pill)pill.textContent=act?fmt(isTrio()?round.ante:round.stake*(round.doubled?2:1)):fmt(bet);
}
function banner(r){
  const b=$('#table-banner'),won=r.payout>r.bet,push=r.payout===r.bet,kind=won?'win':push?'push':'lose';
  b.className='table-banner '+kind;b.innerHTML=`<b>${esc(r.label||'')}</b><span>${r.payout?(won?'+':'')+fmt(r.payout):'0'}</span>`;
}
async function finish(r,data){
  const won=r.payout>r.bet;
  banner(r);setBalance(data.balance,true);
  if(won){sfx.win(2);sfx.coins(8);const rc=scene().getBoundingClientRect();Fx.burst(rc.left+rc.width/2,rc.top+rc.height*.55,24+winLevel(r.payout,r.bet)*18);await setWin(r.payout)}
  else if(r.payout===r.bet){sfx.click();await setWin(r.payout,false)}
  else sfx.lose();
  say(won?'Congratulations — you win!':r.payout===r.bet?'A push. Your bet comes back.':r.folded?'Folded. Better luck next hand.':'House wins this one. Care to try again?',3500);
  message(`${r.label} · ${fmt(r.payout)} VC returned`,won?'win':r.payout===r.bet?'':'lose');
  
}
/* Bring the displayed table in line with a server round, animating every new card. */
async function present(data,{animate=true}={}){
  const r=data.round;round=r;
  const P=r.player,D=r.dealer;
  const initial=!shown.P.length&&!shown.D.length;
  const gap=animate?(initial?260:360):0;
  if(isTrio()){
    if(initial){
      for(let i=0;i<3;i++){await addCard('P',P[i],{gap});await addCard('D',null,{hole:true,gap})}
      await sleep(animate?300:0);
      $('#rank-P').textContent=r.playerRank;
    }
    $('#raise-pill').classList.toggle('hidden',!r.raised);$('#raise-amt').textContent=fmt(r.ante);
    if(r.status==='done'){
      say(r.folded?'Folded. Better luck next hand.':'Let\'s see the house…');
      await sleep(animate?450:0);
      for(let i=0;i<3;i++){reveal('D',i,D[i]);await sleep(animate?420:0)}
      $('#rank-D').textContent=r.dealerRank;await sleep(animate?250:0);
    }
  }else if(initial){
    await addCard('P',P[0],{gap});await addCard('D',D[0],{gap});await addCard('P',P[1],{gap});await addCard('D',D[1]||null,{hole:true,gap});
    if(r.status==='done'){await sleep(animate?300:0);reveal('D',1,D[1]);for(let i=2;i<D.length;i++)await addCard('D',D[i],{gap:420})}
  }else{
    for(let i=shown.P.length;i<P.length;i++)await addCard('P',P[i],{gap});
    if(r.status==='done'){
      if(els.D[1]?.classList.contains('hole')){await sleep(animate?350:0);reveal('D',1,D[1])}
      for(let i=shown.D.length;i<D.length;i++){await sleep(animate?250:0);await addCard('D',D[i],{gap:420})}
    }
  }
  if(!isTrio()){totals();if(r.status==='done'){$('#tot-D').textContent=r.dealerTotal}$('#tot-P').textContent=r.playerTotal}
  if(r.status==='done'){await finish(r,data)}
  else if(isTrio()){setBalance(data.balance,false);say(`You hold ${r.playerRank}. Fold, or raise?`);message(`${r.playerRank} · FOLD loses the ante · RAISE +${fmt(r.ante)}`)}
  else{setBalance(data.balance,false);say('Hit, stand or double?');message('Your move — hit, stand or double.');}
}
async function deal(){
  if(busy)return;
  lock(true);clearTable();setWin(0,false);message(isTrio()?'Ante placed — dealing…':'Dealing…');say('Cards coming out. Good luck!');
  let data;
  try{await sleep(reduceMotion?0:240);data=await startRound({})}
  catch(e){if(!e.silent){message(e.message,'lose');toast(e.message)}lock(false);buttons();return}
  try{await present(data)}finally{lock(false);buttons();refreshControls()}
}
async function act(name){
  if(busy||!roundActive())return;
  lock(true);const stake=isTrio()?round.ante:round.stake;
  if(name==='double'||name==='raise'){if(me.balance<stake){toast('Not enough VC for that.');lock(false);return}showBal(me.balance-stake,true)}
  let data;
  try{data=await sendAction(name)}
  catch(e){showBal(me.balance,true);if(!e.silent){message(e.message,'lose');toast(e.message)}lock(false);buttons();return}
  if(name==='double')round={...round,doubled:true};
  data.round.doubled=name==='double';if(name==='raise')say('Raise accepted. Showing the house…');
  try{await present(data)}finally{lock(false);buttons();refreshControls()}
}
function open(){
  alive=true;shown={P:[],D:[]};els={P:[],D:[]};
  const t=isTrio();
  const img=t?'/art/table-trio.jpg':'/art/table-blackjack.jpg';
  $('#game-stage').innerHTML=`<div class="table-scene ${current}">
    <img class="dealer-img" src="${img}" alt="${t?'Dealer Aria':'Dealer Mia'} at the table" draggable="false">
    <div class="say" id="dealer-say" role="status"></div>
    <div class="zone dealer"><div class="zone-label"><span>${t?'HOUSE':'DEALER'}</span><b id="tot-D" class="tot"></b><em id="rank-D" class="rank"></em></div><div class="hand" id="hand-D"></div></div>
    <div class="table-mid"><div id="table-banner" class="table-banner hidden"></div></div>
    <div class="zone player"><div class="hand" id="hand-P"></div><div class="zone-label"><span>YOU</span><b id="tot-P" class="tot"></b><em id="rank-P" class="rank"></em></div>
      <div class="zone-side">${t?'<span class="bet-pill raise hidden" id="raise-pill"><span class="coin sm">V</span>RAISE <b id="raise-amt"></b></span>':''}<span class="bet-pill" id="bet-pill"><span class="coin sm">V</span>${t?'ANTE ':'BET '}<b id="bet-badge">${fmt(bet)}</b></span></div></div>
  </div>`;
  $('#game-actions').innerHTML=t
    ?`<div class="act" id="act-deal"><button class="btn-gold big" id="deal-btn">ANTE &amp; DEAL</button></div><div class="act hidden" id="act-play"><button class="btn-outline fold" id="fold-btn" data-a="fold">FOLD</button><button class="btn-gold" id="raise-btn" data-a="raise">RAISE</button></div>`
    :`<div class="act" id="act-deal"><button class="btn-gold big" id="deal-btn">DEAL</button></div><div class="act hidden" id="act-play"><button class="btn-gold" data-a="hit">HIT</button><button class="btn-outline" data-a="stand">STAND</button><button class="btn-outline" id="double-btn" data-a="double">DOUBLE</button></div>`;
  $('#deal-btn').onclick=deal;$$('#act-play button').forEach(b=>b.onclick=()=>act(b.dataset.a));
  const upd=()=>{const el=$('#bet-badge');if(el&&!roundActive())el.textContent=fmt(bet)};
  open.obs=new MutationObserver(upd);open.obs.observe($('#bet-value'),{childList:true,characterData:true,subtree:true});
  open.ro?.disconnect();open.ro=new ResizeObserver(sizeCards);open.ro.observe($('#game-stage'));sizeCards();
  say(t?'Welcome to the showdown. Place your ante!':'Welcome to the table. Place your bet!');
  buttons();
}
async function restore(r,balance){lock(true);try{await present({round:r,balance},{animate:false})}finally{lock(false);buttons()}}
Games.blackjack=Games.trio={open,close(){alive=false;open.obs?.disconnect();open.ro?.disconnect();clearTimeout(sayTimer)},refresh:()=>{if($('#deal-btn'))buttons()},restore};
})();
