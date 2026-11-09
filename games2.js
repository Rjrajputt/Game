'use strict';
/* Ten additional ORIGINAL games: Gem Mines, Sky Tower, Hi-Lo Cards, Lucky Dice, Star Limbo, Royal Coin,
   Fortune Wheel, Lucky Keno, Golden Scratch, Fruit Frenzy.
   Every outcome comes from crypto.randomInt on the server. Return-to-player is below 100% for every game and
   is verified by tests/games2.test.js. Step games keep their secret layout in the saved round and reveal it only at the end. */
const {payRound,ri}=require('./engine');
const G3=require('./games3');
const G4=require('./games4');
const GAMES=['mines','tower','hilo','dice','limbo','coin','wheel','keno','scratch','fruit',...G3.GAMES,...G4.GAMES];
const EDGE=.96,MAXX=500;
const err=(m,s=400)=>{const e=new Error(m);e.status=s;return e;};
const f2=x=>Math.floor(x*100+1e-9)/100;
const shuffle=(a,rng=ri)=>{for(let i=a.length-1;i>0;i--){const j=rng(i+1);[a[i],a[j]]=[a[j],a[i]];}return a;};

/* ---------- Gem Mines: 5x5 grid ---------- */
const MINE_OPTIONS=Array.from({length:24},(_,i)=>i+1);
const minesMult=(k,s)=>{let m=EDGE;for(let i=0;i<s;i++)m*=(25-i)/(25-k-i);return Math.min(MAXX,f2(m));};
const minesStart=body=>{const k=+body.mines;if(!MINE_OPTIONS.includes(k))throw err('Choose 1 to 24 mines.');const cells=shuffle(Array.from({length:25},(_,i)=>i));return {state:{mines:k,bombs:cells.slice(0,k).sort((a,b)=>a-b),picked:[]},status:'active',payout:0};};
function minesAction(round,s,action,body){
  if(action==='collect'){if(!s.picked.length)throw err('Reveal at least one gem before collecting.');const m=minesMult(s.mines,s.picked.length);return {state:s,done:true,payout:payRound(round.bet*m),label:'Collected '+m.toFixed(2)+'×'};}
  if(action!=='pick')throw err('Invalid mines action.');
  const i=body.index;if(!Number.isInteger(i)||i<0||i>24)throw err('Pick one of the 25 tiles.');if(s.picked.includes(i))throw err('That tile is already open.');
  if(s.bombs.includes(i)){s.hit=i;return {state:s,done:true,payout:0,label:'Boom! You hit a mine'};}
  s.picked.push(i);const m=minesMult(s.mines,s.picked.length);
  if(s.picked.length===25-s.mines||m>=MAXX){return {state:s,done:true,payout:payRound(round.bet*m),label:'All safe tiles found! '+m.toFixed(2)+'×'};}
  return {state:s,done:false};
}
const minesPub=(s,st)=>({mines:s.mines,picked:s.picked,multiplier:s.picked.length?minesMult(s.mines,s.picked.length):1,next:(s.picked.length<25-s.mines)?minesMult(s.mines,s.picked.length+1):null,hit:s.hit,bombs:st==='done'?s.bombs:undefined});

/* ---------- Sky Tower: 8 floors ---------- */
const TOWER={easy:{w:4,b:1},medium:{w:3,b:1},hard:{w:2,b:1},expert:{w:3,b:2}},FLOORS=8;
const towerProb=d=>(TOWER[d].w-TOWER[d].b)/TOWER[d].w;
const towerMult=(d,n)=>Math.min(MAXX,f2(EDGE/Math.pow(towerProb(d),n)));
const towerStart=body=>{const d=body.difficulty||'easy';if(!TOWER[d])throw err('Unknown difficulty.');return {state:{difficulty:d,floors:[],picks:[]},status:'active',payout:0};};
function towerAction(round,s,action,body){
  const cfg=TOWER[s.difficulty];
  if(action==='collect'){if(!s.picks.length)throw err('Climb at least one floor before collecting.');const m=towerMult(s.difficulty,s.picks.length);return {state:s,done:true,payout:payRound(round.bet*m),label:'Collected '+m.toFixed(2)+'×'};}
  if(action!=='pick')throw err('Invalid tower action.');
  const c=body.index;if(!Number.isInteger(c)||c<0||c>=cfg.w)throw err('Pick one of the tiles on the current floor.');
  const bombs=shuffle(Array.from({length:cfg.w},(_,i)=>i)).slice(0,cfg.b).sort((a,b)=>a-b);
  s.floors.push(bombs);s.picks.push(c);
  if(bombs.includes(c)){s.fell=true;return {state:s,done:true,payout:0,label:'The tile broke on floor '+s.picks.length};}
  const n=s.picks.length,m=towerMult(s.difficulty,n);
  if(n===FLOORS||m>=MAXX)return {state:s,done:true,payout:payRound(round.bet*m),label:'You reached the top! '+m.toFixed(2)+'×'};
  return {state:s,done:false};
}
const towerPub=(s,st)=>{const n=s.picks.length;return {difficulty:s.difficulty,width:TOWER[s.difficulty].w,bombsPerFloor:TOWER[s.difficulty].b,floorsTotal:FLOORS,picks:s.picks,history:s.floors,fell:!!s.fell,multiplier:n?towerMult(s.difficulty,n):1,next:(n<FLOORS)?towerMult(s.difficulty,n+1):null};};

/* ---------- Hi-Lo Cards (infinite deck, tie counts as a win) ---------- */
const hiloProb=(r,dir)=>dir==='hi'?(14-r)/13:r/13;
const hiloStep=(r,dir)=>f2(EDGE/hiloProb(r,dir));
const hiloStart=()=>({state:{card:1+ri(13),steps:0,mult:1,skips:0,trail:[]},status:'active',payout:0});
function hiloAction(round,s,action,body){
  if(action==='collect'){if(!s.steps)throw err('Make one correct guess before collecting.');return {state:s,done:true,payout:payRound(round.bet*s.mult),label:'Collected '+s.mult.toFixed(2)+'×'};}
  if(action==='skip'){if(s.skips>=20)throw err('No more skips in this round.');s.skips++;s.card=1+ri(13);return {state:s,done:false};}
  if(action!=='hi'&&action!=='lo')throw err('Invalid card action.');
  const p=hiloProb(s.card,action);if(p>=1)throw err('That guess cannot lose — choose the other one or skip.');
  const next=1+ri(13),win=action==='hi'?next>=s.card:next<=s.card;
  s.trail.push({from:s.card,to:next,dir:action});if(s.trail.length>12)s.trail.shift();
  if(!win){s.card=next;s.lost=true;return {state:s,done:true,payout:0,label:'Wrong guess — the card was '+RANKS[next-1]};}
  /* multiplier is the exact product of (1/p) over all guesses times 0.96 */
  s.raw=(s.raw||1)/p;s.steps++;s.card=next;s.mult=Math.min(MAXX,f2(EDGE*s.raw));
  if(s.mult>=MAXX)return {state:s,done:true,payout:payRound(round.bet*s.mult),label:'Maximum reached! '+s.mult.toFixed(2)+'×'};
  return {state:s,done:false};
}
const RANKS=['A','2','3','4','5','6','7','8','9','10','J','Q','K'];
const hiloPub=(s,st)=>({card:s.card,steps:s.steps,multiplier:s.steps?s.mult:1,skips:s.skips,trail:s.trail,hiNext:hiloProb(s.card,'hi')<1?f2(EDGE*(s.raw||1)/hiloProb(s.card,'hi')):null,loNext:hiloProb(s.card,'lo')<1?f2(EDGE*(s.raw||1)/hiloProb(s.card,'lo')):null,hiChance:hiloProb(s.card,'hi'),loChance:hiloProb(s.card,'lo'),lost:!!s.lost});

/* ---------- Lucky Dice: roll 0.00 – 99.99 ---------- */
const diceMult=chance=>f2(EDGE*100/chance);
function diceStart(body,bet){
  const dir=body.dir,chance=body.chance;
  if(dir!=='under'&&dir!=='over')throw err('Choose Roll Under or Roll Over.');
  if(!Number.isInteger(chance)||chance<2||chance>95)throw err('Win chance must be a whole number from 2 to 95.');
  const roll=ri(10000),win=dir==='under'?roll<chance*100:roll>=10000-chance*100,m=diceMult(chance),payout=win?payRound(bet*m):0;
  return {state:{dir,chance,roll:roll/100,win,multiplier:m,label:win?'Rolled '+(roll/100).toFixed(2)+' — you win '+m.toFixed(2)+'×':'Rolled '+(roll/100).toFixed(2)+' — no win'},status:'done',payout};
}

/* ---------- Star Limbo ---------- */
function limboStart(body,bet){
  const t=body.target;if(typeof t!=='number'||!Number.isFinite(t)||t<1.01||t>MAXX||Math.abs(t*100-Math.round(t*100))>1e-6)throw err('Choose a target between 1.01× and 500×.');
  const u=(ri(1000000)+1)/1000001,result=Math.min(MAXX,Math.max(1,Math.floor(EDGE/u*100)/100)),win=result>=t;
  return {state:{target:t,result,win,label:win?'Star reached '+result.toFixed(2)+'× — target '+t.toFixed(2)+'× hit':'Star stopped at '+result.toFixed(2)+'× — below '+t.toFixed(2)+'×'},status:'done',payout:win?payRound(bet*t):0};
}

/* ---------- Royal Coin ---------- */
function coinStart(body,bet){
  const pick=body.pick;if(pick!=='heads'&&pick!=='tails')throw err('Pick heads or tails.');
  const side=ri(2)?'heads':'tails',win=side===pick;
  return {state:{pick,side,win,label:win?'It landed '+side+' — you win 1.92×':'It landed '+side+' — no win'},status:'done',payout:win?payRound(bet*1.92):0};
}

/* ---------- Fortune Wheel: 30 segments ---------- */
const WHEEL={
  low:[[0,10],[1.2,12],[1.5,5],[2,2],[3,1]],
  medium:[[0,19],[1.5,6],[2,2],[2.8,1],[3,1],[10,1]],
  high:[[0,26],[1.8,1],[2,1],[5,1],[20,1]]
};
function wheelLayout(risk){
  /* spread the paying segments evenly around the wheel, zeros fill the gaps */
  const cells=[];for(const [m,c] of WHEEL[risk])for(let i=0;i<c;i++)cells.push(m);
  const nz=cells.filter(x=>x>0).sort((a,b)=>b-a),zs=cells.filter(x=>x===0),out=new Array(30).fill(null),step=30/nz.length;
  nz.forEach((m,i)=>{let p=Math.floor(i*step+step/2)%30;while(out[p]!==null)p=(p+1)%30;out[p]=m;});
  let z=0;for(let i=0;i<30;i++)if(out[i]===null)out[i]=zs[z++];
  return out;
}
const WHEEL_SEG={low:wheelLayout('low'),medium:wheelLayout('medium'),high:wheelLayout('high')};
function wheelStart(body,bet){
  const risk=body.risk||'medium';if(!WHEEL[risk])throw err('Unknown risk level.');
  const seg=ri(30),m=WHEEL_SEG[risk][seg];
  return {state:{risk,segment:seg,multiplier:m,segments:WHEEL_SEG[risk],label:m>0?'The wheel stopped on '+m+'×':'The wheel stopped on 0×'},status:'done',payout:payRound(bet*m)};
}

/* ---------- Lucky Keno: 40 numbers, 10 drawn ---------- */
const KENO={"1":{"1":3.8},"2":{"2":16},"3":{"2":3.1,"3":43},"4":{"2":1.3,"3":9.2,"4":132},"5":{"2":0.5,"3":3.6,"4":28,"5":500},"6":{"3":2.8,"4":11,"5":96,"6":500},"7":{"3":1.6,"4":5.8,"5":36,"6":337,"7":500},"8":{"3":0.5,"4":3.8,"5":20,"6":144,"7":500,"8":500},"9":{"3":0.3,"4":2.2,"5":11,"6":61,"7":500,"8":500,"9":500},"10":{"3":0.2,"4":1.2,"5":6.1,"6":34,"7":248,"8":500,"9":500,"10":500}};
function kenoStart(body,bet){
  const p=body.picks;if(!Array.isArray(p)||p.length<1||p.length>10||p.some(n=>!Number.isInteger(n)||n<1||n>40)||new Set(p).size!==p.length)throw err('Pick between 1 and 10 different numbers from 1 to 40.');
  const drawn=shuffle(Array.from({length:40},(_,i)=>i+1)).slice(0,10),hits=p.filter(n=>drawn.includes(n)),m=KENO[p.length][hits.length]||0;
  return {state:{picks:[...p].sort((a,b)=>a-b),drawn,hits:hits.sort((a,b)=>a-b),multiplier:m,table:KENO[p.length],label:hits.length+' of '+p.length+' matched'+(m?' — '+m+'×':' — no win')},status:'done',payout:payRound(bet*m)};
}

/* ---------- Golden Scratch: 3x3, match three ---------- */
const SCRATCH_SYMS=[{m:2,p:1300},{m:3,p:590},{m:5,p:380},{m:10,p:140},{m:25,p:36},{m:100,p:5},{m:500,p:1}];
function scratchStart(body,bet){
  const roll=ri(10000);let acc=0,win=-1;for(let i=0;i<SCRATCH_SYMS.length;i++){acc+=SCRATCH_SYMS[i].p;if(roll<acc){win=i;break;}}
  const counts=new Array(7).fill(0),cells=[];
  if(win>=0){for(let k=0;k<3;k++)cells.push(win);counts[win]=3;}
  while(cells.length<9){const s=ri(7);if(counts[s]>=2)continue;counts[s]++;cells.push(s);}
  shuffle(cells);const m=win>=0?SCRATCH_SYMS[win].m:0;
  return {state:{cells,winSymbol:win,multiplier:m,label:m?'Three matching gems — '+m+'×':'No three matching gems'},status:'done',payout:m?payRound(bet*m):0};
}

/* ---------- Fruit Frenzy: 3 reels, centre line ---------- */
const FRUIT_W=[26,22,18,14,10,7,3],FRUIT_TRI=[8,12,20,40,80,200,500],FRUIT_CHERRY2=2;
const fruitSym=()=>{let n=ri(100);for(let i=0;i<FRUIT_W.length;i++){n-=FRUIT_W[i];if(n<0)return i;}return 0;};
function fruitEval(r){if(r[0]===r[1]&&r[1]===r[2])return FRUIT_TRI[r[0]];if(r.filter(x=>x===0).length===2)return FRUIT_CHERRY2;return 0;}
function fruitStart(body,bet){
  const reels=[fruitSym(),fruitSym(),fruitSym()],m=fruitEval(reels);
  return {state:{reels,above:[ri(7),ri(7),ri(7)],below:[ri(7),ri(7),ri(7)],multiplier:m,label:m?(m+'× line win'):'No win this spin'},status:'done',payout:m?payRound(bet*m):0};
}

/* ---------- dispatch ---------- */
const starters={mines:minesStart,tower:towerStart,hilo:hiloStart,dice:diceStart,limbo:limboStart,coin:coinStart,wheel:wheelStart,keno:kenoStart,scratch:scratchStart,fruit:fruitStart};
function start(game,bet,body){if(G3.GAMES.includes(game))return G3.start(game,bet,body||{});if(G4.GAMES.includes(game))return G4.start(game,bet,body||{});return starters[game](body||{},bet);}
function action(round,state,act,body){
  if(round.game==='mines')return minesAction(round,state,act,body);
  if(round.game==='tower')return towerAction(round,state,act,body);
  if(round.game==='hilo')return hiloAction(round,state,act,body);
  if(G3.GAMES.includes(round.game))return G3.action(round,state,act,body);if(G4.GAMES.includes(round.game))return G4.action(round,state,act,body);
  throw err('This game has no pending action.');
}
function pub(game,s,status){
  if(G3.GAMES.includes(game))return G3.pub(game,s,status);if(G4.GAMES.includes(game))return G4.pub(game,s,status);
  if(game==='mines')return minesPub(s,status);
  if(game==='tower')return towerPub(s,status);
  if(game==='hilo')return hiloPub(s,status);
  return s;
}
/* exact RTP helpers for tests / admin info */
function rtp(){
  const out={};
  const C=(n,k)=>{let r=1;for(let i=1;i<=k;i++)r=r*(n-k+i)/i;return r;};
  out.coin=.5*1.92;
  out.dice50=.5*diceMult(50);
  out.wheel=Object.fromEntries(Object.entries(WHEEL).map(([k,v])=>[k,v.reduce((a,[m,c])=>a+m*c,0)/30]));
  out.keno=Object.fromEntries(Object.entries(KENO).map(([p,t])=>[p,Object.entries(t).reduce((a,[h,m])=>a+m*C(10,+h)*C(30,+p-+h)/C(40,+p),0)]));
  out.scratch=SCRATCH_SYMS.reduce((a,s)=>a+s.m*s.p/10000,0);
  let f=0;for(let a=0;a<7;a++)for(let b=0;b<7;b++)for(let c=0;c<7;c++)f+=FRUIT_W[a]*FRUIT_W[b]*FRUIT_W[c]/1e6*fruitEval([a,b,c]);out.fruit=f;
  Object.assign(out,G3.rtp());Object.assign(out,G4.rtp());
  return out;
}
module.exports={GAMES,start,action,pub,rtp,minesMult,towerMult,towerProb,hiloProb,diceMult,KENO,WHEEL,WHEEL_SEG,FRUIT_W,FRUIT_TRI,SCRATCH_SYMS,MINE_OPTIONS,TOWER,FLOORS,RANKS,EDGE,MAXX};
