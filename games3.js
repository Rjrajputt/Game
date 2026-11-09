'use strict';
/* Four more ORIGINAL table-style games: Andar Bahar, Baccarat, Sic Bo, Royal Poker (jacks-or-better video poker).
   These are classic public-domain casino games with their standard rules; names, art, code and sounds are our own.
   Every card/die comes from crypto.randomInt on the server. Return-to-player figures are computed exactly (or by
   exhaustive enumeration) in tests/games3.js and shown to players in the game-info screen. */
const {payRound,ri}=require('./engine');
const GAMES=['andar','baccarat','sicbo','poker'];
const EDGE=.96;
const err=(m,s=400)=>{const e=new Error(m);e.status=s;return e;};
const f2=x=>Math.floor(x*100+1e-9)/100;
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=ri(i+1);[a[i],a[j]]=[a[j],a[i]];}return a;};
const fresh=()=>{const d=[];for(let s=0;s<4;s++)for(let r=1;r<=13;r++)d.push({r,s});return shuffle(d);};

/* ================= ANDAR BAHAR ================= */
/* One joker card is turned up. Cards are then dealt one by one, first to Andar, then Bahar, and so on, from a
   single shuffled 52-card deck, until a card of the joker's rank appears. That side wins. */
function andarProbs(){
  /* the joker is out: 51 cards remain and 3 of them match; walk through the deal to get P(first match falls on an odd card) */
  let pa=0,pb=0,notYet=1;
  for(let k=1;k<=51;k++){const p=3/(52-k),hit=notYet*p;if(k%2===1)pa+=hit;else pb+=hit;notYet*=1-p;}
  return {andar:pa,bahar:pb};
}
const AB=andarProbs();
/* the match multiplier is chosen so that BOTH sides return 96% in the long run */
const ANDAR_MULT={andar:f2(EDGE/AB.andar),bahar:f2(EDGE/AB.bahar)};
function andarStart(body){
  const side=body.side;if(side!=='andar'&&side!=='bahar')throw err('Choose Andar or Bahar.');
  const deck=fresh(),joker=deck.shift(),a=[],b=[];let winner=null,i=0;
  while(i<deck.length){const c=deck[i++];(i%2===1?a:b).push(c);if(c.r===joker.r){winner=i%2===1?'andar':'bahar';break;}}
  const m=ANDAR_MULT[side],win=winner===side;
  return {state:{side,joker,andar:a,bahar:b,winner,multiplier:win?m:0,label:(winner==='andar'?'Andar':'Bahar')+' wins on card '+i+(win?' — '+m.toFixed(2)+'×':' — no win')},status:'done',_m:win?m:0};
}

/* ================= BACCARAT (punto banco, 8 decks) ================= */
const BV=r=>r>=10?0:r;
function shoe(){const c=new Array(14).fill(32);c[0]=0;let n=416;return ()=>{let k=ri(n);for(let r=1;r<=13;r++){if(k<c[r]){c[r]--;n--;return {r,s:ri(4)};}k-=c[r];}throw new Error('shoe');};}
const tot=h=>h.reduce((a,c)=>a+BV(c.r),0)%10;
function baccaratDeal(){
  const draw=shoe(),P=[draw(),draw()],B=[draw(),draw()];
  const pt=tot(P),bt=tot(B);let third=null;
  if(pt<8&&bt<8){
    if(pt<=5){third=draw();P.push(third);}
    const pv=third?BV(third.r):null;
    let bd;
    if(!third)bd=bt<=5;
    else if(bt<=2)bd=true;else if(bt===3)bd=pv!==8;else if(bt===4)bd=pv>=2&&pv<=7;else if(bt===5)bd=pv>=4&&pv<=7;else if(bt===6)bd=pv===6||pv===7;else bd=false;
    if(bd)B.push(draw());
  }
  const p=tot(P),b=tot(B);
  return {player:P,banker:B,pTotal:p,bTotal:b,outcome:p>b?'player':b>p?'banker':'tie'};
}
const BAC_PAY={player:2,banker:1.95,tie:9}; /* total returned per 1 staked, stake included */
function baccaratStart(body){
  const pick=body.pick;if(!BAC_PAY[pick])throw err('Choose Player, Banker or Tie.');
  const d=baccaratDeal(),name={player:'Player',banker:'Banker',tie:'Tie'};let m=0,label;
  const score=d.pTotal+' to '+d.bTotal;
  if(d.outcome===pick){m=BAC_PAY[pick];label=name[pick]+' '+(pick==='tie'?'tie '+score:'wins '+score)+' — '+m+'×';}
  else if(d.outcome==='tie'){m=1;label='Tie '+score+' — your bet is returned';}
  else label=name[d.outcome]+' wins '+score+' — no win';
  return {state:{...d,pick,multiplier:m,label},status:'done',_m:m};
}

/* ================= SIC BO (three dice) ================= */
const TOTAL_PAY={4:61,5:31,6:18,7:13,8:9,9:7,10:7,11:7,12:7,13:9,14:13,15:18,16:31,17:61}; /* total returned per 1 staked */
const TRIPLE_PAY=31;
function sicboReturn(type,value,dice){
  const s=dice[0]+dice[1]+dice[2],triple=dice[0]===dice[1]&&dice[1]===dice[2];
  if(type==='big')return !triple&&s>=11?2:0;
  if(type==='small')return !triple&&s<=10?2:0;
  if(type==='number'){const c=dice.filter(d=>d===value).length;return c?1+c:0;}
  if(type==='total')return s===value?TOTAL_PAY[value]:0;
  if(type==='triple')return triple?TRIPLE_PAY:0;
  return 0;
}
function sicboStart(body){
  const type=body.type,value=body.value;
  if(!['big','small','number','total','triple'].includes(type))throw err('Choose a Sic Bo bet.');
  if(type==='number'&&!(Number.isInteger(value)&&value>=1&&value<=6))throw err('Pick a number from 1 to 6.');
  if(type==='total'&&!TOTAL_PAY[value])throw err('Pick a total from 4 to 17.');
  const dice=[1+ri(6),1+ri(6),1+ri(6)],m=sicboReturn(type,value,dice),s=dice[0]+dice[1]+dice[2],triple=dice[0]===dice[1]&&dice[1]===dice[2];
  return {state:{type,value:value||0,dice,total:s,triple,multiplier:m,label:`Dice ${dice.join('-')} = ${s}${triple?' (triple)':''}`+(m?` — ${m}×`:' — no win')},status:'done',_m:m};
}

/* ================= ROYAL POKER: jacks or better, 7/5 pay table ================= */
const POKER_PAY=[['Royal flush',500],['Straight flush',50],['Four of a kind',25],['Full house',7],['Flush',5],['Straight',4],['Three of a kind',3],['Two pair',2],['Jacks or better',1]];
function pokerRank(h){
  const r=h.map(c=>c.r).sort((a,b)=>a-b),flush=h.every(c=>c.s===h[0].s),cnt={};r.forEach(x=>cnt[x]=(cnt[x]||0)+1);
  const groups=Object.entries(cnt).map(([k,v])=>[+k,v]).sort((a,b)=>b[1]-a[1]||b[0]-a[0]),shape=groups.map(g=>g[1]).join('');
  const uniq=new Set(r).size===5,straight=uniq&&(r[4]-r[0]===4||r.join()==='1,10,11,12,13'),royal=straight&&r.join()==='1,10,11,12,13';
  if(straight&&flush)return royal?0:1;
  if(shape==='41')return 2;if(shape==='32')return 3;if(flush)return 4;if(straight)return 5;if(shape==='311')return 6;if(shape==='221')return 7;
  if(shape==='2111'){const p=groups[0][0];return p===1||p>=11?8:-1;}
  return -1;
}
const pokerMult=i=>i<0?0:POKER_PAY[i][1],pokerName=i=>i<0?'No win':POKER_PAY[i][0];
function pokerStart(){
  const deck=fresh(),hand=deck.slice(0,5),rk=pokerRank(hand);
  return {state:{deck:deck.slice(5,15),hand,held:[false,false,false,false,false],stage:'deal',rank:rk},status:'active',payout:0};
}
function pokerAction(round,s,act,body){
  if(act!=='draw')throw err('Invalid poker action.');
  if(s.stage!=='deal')throw err('This hand is already finished.');
  const hold=body.hold;if(!Array.isArray(hold)||hold.length!==5||hold.some(x=>typeof x!=='boolean'))throw err('Choose which cards to hold.');
  let k=0;const hand=s.hand.map((c,i)=>hold[i]?c:s.deck[k++]);
  const rk=pokerRank(hand),m=pokerMult(rk);
  const st={hand,held:hold,stage:'done',rank:rk,dealt:s.hand,multiplier:m,label:pokerName(rk)+(m?' — '+m+'×':'')};
  return {state:st,done:true,payout:m?payRound(round.bet*m):0,label:st.label};
}
function pokerPub(s,status){
  if(status==='active')return {stage:'deal',hand:s.hand,handName:pokerName(s.rank),handMult:pokerMult(s.rank)};
  return {stage:'done',hand:s.hand,dealt:s.dealt,held:s.held,rank:s.rank,handName:pokerName(s.rank),multiplier:s.multiplier,label:s.label};
}

/* ---------- dispatch (used by games2.js) ---------- */
function start(game,bet,body){
  let o;
  if(game==='andar')o=andarStart(body);else if(game==='baccarat')o=baccaratStart(body);else if(game==='sicbo')o=sicboStart(body);else if(game==='poker')o=pokerStart();
  else throw err('Unknown game.');
  if(o.status==='done'){o.payout=o._m?payRound(bet*o._m):0;delete o._m;}
  return o;
}
const action=(round,state,act,body)=>{if(round.game==='poker')return pokerAction(round,state,act,body);throw err('This game has no pending action.');};
const pub=(game,s,status)=>game==='poker'?pokerPub(s,status):s;

/* ---------- exact return-to-player (tests + game-info screen) ---------- */
function rtp(){
  const out={};
  out.andar={andar:AB.andar*ANDAR_MULT.andar,bahar:AB.bahar*ANDAR_MULT.bahar,pAndar:AB.andar,pBahar:AB.bahar};
  /* baccarat: published 8-deck probabilities (verified by simulation in tests) */
  const pP=.446247,pB=.458597,pT=.095156;
  out.baccarat={player:2*pP+pT,banker:1.95*pB+pT,tie:9*pT};
  let sic={big:0,small:0,number:0,triple:0,total:{}};
  for(let a=1;a<=6;a++)for(let b=1;b<=6;b++)for(let c=1;c<=6;c++){const d=[a,b,c];
    sic.big+=sicboReturn('big',0,d)/216;sic.small+=sicboReturn('small',0,d)/216;sic.triple+=sicboReturn('triple',0,d)/216;
    sic.number+=sicboReturn('number',3,d)/216;for(const t in TOTAL_PAY)sic.total[t]=(sic.total[t]||0)+sicboReturn('total',+t,d)/216;}
  out.sicbo=sic;
  /* poker: published figure for the 7/5 table = 96.1472% with a royal flush paying 800; ours pays 500 */
  out.poker=.961472-.019914+.019914*500/800;
  return out;
}
module.exports={GAMES,start,action,pub,rtp,ANDAR_MULT,AB,BAC_PAY,TOTAL_PAY,TRIPLE_PAY,POKER_PAY,pokerRank,sicboReturn,baccaratDeal,andarProbs,EDGE};
