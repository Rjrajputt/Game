'use strict';
/* Eight more ORIGINAL games built on traditional, public-domain rules:
   Teen Patti Classic, Muflis Patti, Joker Patti (A-K-4-7 wild), Red vs Black, Card War, Jhandi Munda,
   Royal Derby (horse racing) and Rally Wheel (vehicle wheel).
   Names, art, code and sounds are our own. Every card, die and spin comes from crypto.randomInt on the server.
   Return-to-player figures are computed exactly (enumeration) and are checked in tests/games4.js. */
const {payRound,ri}=require('./engine');
const GAMES=['patti','muflis','jokerpatti','redblack','war','jhandi','horse','rally'];
const EDGE=.96;
const err=(m,s=400)=>{const e=new Error(m);e.status=s;return e;};
const f2=x=>Math.floor(x*100+1e-9)/100;
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=ri(i+1);[a[i],a[j]]=[a[j],a[i]];}return a;};
const fresh=()=>{const d=[];for(let s=0;s<4;s++)for(let r=1;r<=13;r++)d.push({r,s});return shuffle(d);};

/* ================= three-card hands (Teen Patti family) ================= */
const CAT=['','High card','Pair','Color','Sequence','Pure sequence','Trail'];
const val=(c,low)=>c.r===1?(low?1:14):c.r;
/* rank = category*1e6 + tie-break. Ace is high (A-K-Q best); A-2-3 is the lowest sequence. In Muflis the ace is low. */
function rank3(cards,low){
  const v=cards.map(c=>val(c,low)).sort((a,b)=>b-a);
  const flush=cards[0].s===cards[1].s&&cards[1].s===cards[2].s;
  let top=0;
  if(v[0]-v[1]===1&&v[1]-v[2]===1)top=v[0];else if(!low&&v[0]===14&&v[1]===3&&v[2]===2)top=3;
  if(v[0]===v[2])return 6e6+v[0];
  if(flush&&top)return 5e6+top;
  if(top)return 4e6+top;
  if(flush)return 3e6+v[0]*1e4+v[1]*100+v[2];
  if(v[0]===v[1]||v[1]===v[2])return 2e6+v[1]*100+(v[0]===v[1]?v[2]:v[0]);
  return 1e6+v[0]*1e4+v[1]*100+v[2];
}
const WILD=new Set([1,13,4,7]);
const ALL52=[];for(let s=0;s<4;s++)for(let r=1;r<=13;r++)ALL52.push({r,s});
/* Joker Patti: every A, K, 4 and 7 is wild and becomes whatever card makes the best hand. */
function rankJoker(cards){
  const fixed=cards.filter(c=>!WILD.has(c.r)),k=3-fixed.length;
  if(k===3)return 6e6+14;
  if(k===2)return 6e6+val(fixed[0]);
  if(k===0)return rank3(cards,false);
  if(k===1){let best=0;for(const w of ALL52){const x=rank3([fixed[0],fixed[1],w],false);if(x>best)best=x;}return best;}
  return rank3(cards,false);
}
const rankOf=(mode,cards)=>mode==='jokerpatti'?rankJoker(cards):rank3(cards,mode==='muflis');
const better=(mode,a,b)=>mode==='muflis'?a<b:a>b;     /* is rank a better than rank b? */
const catName=rk=>CAT[Math.floor(rk/1e6)];
const cmpMode=(mode,a,b)=>a===b?0:better(mode,a,b)?1:-1;

/* hands that win pay PATTI_PAY[mode]; a tie returns the bet; the multipliers below make every mode return about 96% */
const PATTI_PAY={patti:1.92,muflis:1.92,jokerpatti:1.92};
const RB_PAY={side:1.92,pair:2.15};

function pattiStart(mode){
  const d=fresh(),pl=d.slice(0,3),dl=d.slice(3,6),pr=rankOf(mode,pl),dr=rankOf(mode,dl),c=cmpMode(mode,pr,dr);
  const m=c>0?PATTI_PAY[mode]:c===0?1:0;
  const res=c>0?'win':c===0?'tie':'lose';
  return {state:{player:pl,dealer:dl,pCat:catName(pr),dCat:catName(dr),result:res,multiplier:m,
    label:c>0?`You win with ${catName(pr)} — ${m}×`:c===0?`Tie (${catName(pr)}) — your bet is returned`:`Dealer wins with ${catName(dr)} — no win`},status:'done',_m:m};
}
function redblackStart(body){
  const pick=body.pick;if(!['red','black','pair'].includes(pick))throw err('Choose Red, Black or Pair Plus.');
  const d=fresh(),red=d.slice(0,3),black=d.slice(3,6),rr=rank3(red,false),br=rank3(black,false);
  const winner=rr>br?'red':br>rr?'black':'tie',best=Math.max(rr,br);
  let m=0;if(pick==='pair')m=best>=2e6?RB_PAY.pair:0;else m=winner===pick?RB_PAY.side:0;
  const name={red:'Red',black:'Black',tie:'Tie'};
  return {state:{red,black,rCat:catName(rr),bCat:catName(br),winner,pick,multiplier:m,
    label:`${winner==='tie'?'Tie':name[winner]+' wins'} (${catName(best)})`+(m?` — ${m}×`:' — no win')},status:'done',_m:m};
}
/* exact distribution of (win, tie, lose, winner-has-pair-or-better) for two disjoint random hands, by enumeration */
function pattiOdds(mode){
  const hands=[];for(let a=0;a<50;a++)for(let b=a+1;b<51;b++)for(let c=b+1;c<52;c++){
    const cards=[ALL52[a],ALL52[b],ALL52[c]];
    hands.push({lo:(a<26?1<<a:0)|(b<26?1<<b:0)|(c<26?1<<c:0),hi:(a>=26?1<<(a-26):0)|(b>=26?1<<(b-26):0)|(c>=26?1<<(c-26):0),r:rankOf(mode,cards)});}
  const n=hands.length,lo=new Int32Array(n),hi=new Int32Array(n),r=new Float64Array(n);
  hands.forEach((h,i)=>{lo[i]=h.lo;hi[i]=h.hi;r[i]=h.r;});
  let win=0,tie=0,lose=0,pairPlus=0,total=0,tieBestPair=0;
  for(let i=0;i<n;i++){const l=lo[i],h=hi[i],ri_=r[i];
    for(let j=0;j<n;j++){if((l&lo[j])|(h&hi[j]))continue;total++;
      const rj=r[j];if(ri_===rj)tie++;else if(better(mode,ri_,rj))win++;else lose++;
      const bestRank=mode==='muflis'?Math.min(ri_,rj):Math.max(ri_,rj);if(Math.floor(bestRank/1e6)>=2)pairPlus++;}}
  return {win:win/total,tie:tie/total,lose:lose/total,pairPlus:pairPlus/total};
}

/* ================= CARD WAR ================= */
/* One card each, ace high. Higher card wins 2x; equal cards return half the bet. Exact return = 97.06%. */
const WAR={win:2,tie:.5};
function warStart(){
  const d=fresh(),p=d[0],h=d[1],v=c=>c.r===1?14:c.r,a=v(p),b=v(h);
  const m=a>b?WAR.win:a===b?WAR.tie:0;
  return {state:{player:p,dealer:h,multiplier:m,label:a>b?`Your ${p.r===1?'A':p.r} beats the dealer — ${m}×`:a===b?'Same rank — half your bet is returned':'Dealer card is higher — no win'},status:'done',_m:m};
}
const warRtp=()=>{const t=3/51,w=(1-t)/2;return w*WAR.win+t*WAR.tie;};

/* ================= JHANDI MUNDA ================= */
/* Six dice, each showing one of six symbols. Pick a symbol; the return depends on how many dice show it. */
const SYMBOLS=['Spade','Heart','Diamond','Club','Flag','Crown'];
const JM_PAY=[0,1,1.8,2.8,4,8,15];
function jhandiStart(body){
  const s=Number(body.symbol);if(!Number.isInteger(s)||s<0||s>5)throw err('Choose one of the six symbols.');
  const dice=Array.from({length:6},()=>ri(6)),matches=dice.filter(x=>x===s).length,m=JM_PAY[matches];
  return {state:{symbol:s,dice,matches,multiplier:m,label:`${matches} × ${SYMBOLS[s]}`+(m?` — ${m}×`:' — no win')},status:'done',_m:m};
}
const jhandiRtp=()=>{const C=[1,6,15,20,15,6,1];let t=0;for(let k=0;k<=6;k++)t+=C[k]*Math.pow(5,6-k)/46656*JM_PAY[k];return t;};

/* ================= ROYAL DERBY (horse racing) ================= */
const HORSES=[
  {name:'Thunder',p:.30},{name:'Comet',p:.22},{name:'Zephyr',p:.17},{name:'Ember',p:.13},{name:'Willow',p:.10},{name:'Dusty',p:.08}];
const HORSE_ODDS=HORSES.map(h=>f2(EDGE/h.p));
function horseStart(body){
  const h=Number(body.horse);if(!Number.isInteger(h)||h<0||h>5)throw err('Choose a horse.');
  /* finishing order: repeatedly draw the next place with probability proportional to strength */
  const left=HORSES.map((x,i)=>i),order=[];
  while(left.length){const tot=left.reduce((a,i)=>a+HORSES[i].p,0);let u=ri(1e9)/1e9*tot,k=0;for(;k<left.length-1;k++){u-=HORSES[left[k]].p;if(u<0)break;}order.push(left.splice(k,1)[0]);}
  const win=order[0]===h,m=win?HORSE_ODDS[h]:0;
  return {state:{horse:h,order,winner:order[0],multiplier:m,label:`${HORSES[order[0]].name} wins`+(win?` — ${m}×`:' — no win')},status:'done',_m:m};
}
const horseRtp=()=>HORSES.map((x,i)=>x.p*HORSE_ODDS[i]);

/* ================= RALLY WHEEL (vehicle wheel) ================= */
const CARS=['Bugatti','Lamborghini','Ferrari','Porsche','McLaren','Mercedes','BMW','Toyota','Honda','Suzuki'];
const CAR_SLOTS=[1,1,2,2,2,3,3,3,3,4];                 /* how many of the 24 wheel segments each vehicle owns */
const WHEEL=(()=>{const q=CAR_SLOTS.slice(),out=[];let i=0;while(out.length<24){if(q[i%CARS.length]>0){out.push(i%CARS.length);q[i%CARS.length]--;}i++;}return out;})();
const CAR_PAY=CAR_SLOTS.map(n=>f2(EDGE*24/n));
function rallyStart(body){
  const c=Number(body.car);if(!Number.isInteger(c)||c<0||c>=CARS.length)throw err('Choose a vehicle.');
  const seg=ri(24),car=WHEEL[seg],win=car===c,m=win?CAR_PAY[c]:0;
  return {state:{car:c,segment:seg,winner:car,multiplier:m,label:`${CARS[car]} wins`+(win?` — ${m}×`:' — no win')},status:'done',_m:m};
}
const rallyRtp=()=>CAR_SLOTS.map((n,i)=>n/24*CAR_PAY[i]);

/* ---------- dispatch (used by games2.js) ---------- */
function start(game,bet,body){
  let o;
  if(game==='patti'||game==='muflis'||game==='jokerpatti')o=pattiStart(game);
  else if(game==='redblack')o=redblackStart(body);
  else if(game==='war')o=warStart();
  else if(game==='jhandi')o=jhandiStart(body);
  else if(game==='horse')o=horseStart(body);
  else if(game==='rally')o=rallyStart(body);
  else throw err('Unknown game.');
  o.payout=o._m?payRound(bet*o._m):0;delete o._m;
  return o;
}
const action=()=>{throw err('This game has no pending action.');};
const pub=(game,s)=>s;

/* odds are enumerated once, lazily (about 3 s per mode), and only by the tests and tools/gen-rtp.js */
let ODDS=null;
function rtp(){
  if(!ODDS){ODDS={};for(const m of ['patti','muflis','jokerpatti'])ODDS[m]=pattiOdds(m);}
  const out={};
  for(const m of ['patti','muflis','jokerpatti']){const o=ODDS[m];out[m]={win:o.win,tie:o.tie,rtp:o.win*PATTI_PAY[m]+o.tie};}
  const c=ODDS.patti;
  out.redblack={side:c.win*RB_PAY.side,pair:c.pairPlus*RB_PAY.pair,pPair:c.pairPlus,pWin:c.win,pTie:c.tie};
  out.war=warRtp();out.jhandi=jhandiRtp();out.horse=horseRtp();out.rally=rallyRtp();
  return out;
}
module.exports={GAMES,start,action,pub,rtp,rank3,rankJoker,rankOf,pattiOdds,PATTI_PAY,RB_PAY,WAR,JM_PAY,SYMBOLS,HORSES,HORSE_ODDS,CARS,CAR_SLOTS,CAR_PAY,WHEEL,CAT,EDGE};
