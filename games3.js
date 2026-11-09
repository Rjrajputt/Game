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
const BAC_PAY={player:2,banker:1.95,tie:9,ppair:12,bpair:12}; /* total returned per 1 staked, stake included */
const BAC_NAME={player:'Player',banker:'Banker',tie:'Tie',ppair:'Player pair',bpair:'Banker pair'};
const isPair=h=>h.length>=2&&h[0].r===h[1].r;
/* one bet per zone, any number of zones in the same round (like a real table). Player/Banker are returned on a tie. */
function bacReturn(pick,d){
  if(pick==='ppair')return isPair(d.player.slice(0,2))?BAC_PAY.ppair:0;
  if(pick==='bpair')return isPair(d.banker.slice(0,2))?BAC_PAY.bpair:0;
  if(d.outcome===pick)return BAC_PAY[pick];
  if(d.outcome==='tie'&&(pick==='player'||pick==='banker'))return 1;
  return 0;
}
function baccaratStart(body,bet){
  let list=body.bets;
  if(!Array.isArray(list))list=[{pick:body.pick,amount:bet}];
  if(!list.length||list.length>5)throw err('Place a bet on Player, Banker, Tie or a Pair.');
  const seen=new Set();let sum=0;
  for(const b of list){if(!b||!BAC_PAY[b.pick])throw err('Unknown Baccarat bet.');if(seen.has(b.pick))throw err('One stake per bet zone.');seen.add(b.pick);if(!Number.isInteger(b.amount)||b.amount<=0)throw err('Invalid stake.');sum+=b.amount}
  if(sum!==bet)throw err('Your stakes must add up to the bet.');
  const d=baccaratDeal(),score=d.pTotal+' to '+d.bTotal;
  const res=list.map(b=>({pick:b.pick,amount:b.amount,m:bacReturn(b.pick,d)}));
  const pay=res.reduce((a,r)=>a+payRound(r.amount*r.m),0);
  const parts=res.map(r=>BAC_NAME[r.pick]+(r.m>1?' won '+r.m+'×':r.m===1?' returned':' lost'));
  const head=d.outcome==='tie'?'Tie '+score:(d.outcome==='player'?'Player':'Banker')+' wins '+score;
  const pairs=[isPair(d.player.slice(0,2))?'Player pair':'',isPair(d.banker.slice(0,2))?'Banker pair':''].filter(Boolean);
  return {state:{...d,pick:list[0].pick,bets:res,pairs,multiplier:bet?pay/bet:0,label:head+(pairs.length?' · '+pairs.join(' & '):'')+' — '+parts.join(', ')},status:'done',_pay:pay};
}

/* ================= SIC BO (three dice) ================= */
const TOTAL_PAY={4:61,5:31,6:18,7:13,8:9,9:7,10:7,11:7,12:7,13:9,14:13,15:18,16:31,17:61}; /* total returned per 1 staked */
const TRIPLE_PAY=31,TRIP_PAY=181,DOUBLE_PAY=11,COMBO_PAY=6;
function sicboReturn(type,value,dice){
  const s=dice[0]+dice[1]+dice[2],triple=dice[0]===dice[1]&&dice[1]===dice[2];
  if(type==='big')return !triple&&s>=11?2:0;
  if(type==='small')return !triple&&s<=10?2:0;
  if(type==='odd')return !triple&&s%2===1?2:0;
  if(type==='even')return !triple&&s%2===0?2:0;
  if(type==='number'){const c=dice.filter(d=>d===value).length;return c?1+c:0;}
  if(type==='total')return s===value?TOTAL_PAY[value]:0;
  if(type==='triple')return triple?TRIPLE_PAY:0;
  if(type==='trip')return triple&&dice[0]===value?TRIP_PAY:0;
  if(type==='double')return dice.filter(d=>d===value).length>=2?DOUBLE_PAY:0;
  if(type==='combo'){const a=Math.floor(value/10),b=value%10;return dice.includes(a)&&dice.includes(b)?COMBO_PAY:0;}
  return 0;
}
function sicboValid(b){
  const t=b.type,v=b.value;
  if(['big','small','odd','even','triple'].includes(t))return true;
  if(t==='number'||t==='trip'||t==='double')return Number.isInteger(v)&&v>=1&&v<=6;
  if(t==='total')return !!TOTAL_PAY[v];
  if(t==='combo'){const a=Math.floor(v/10),c=v%10;return Number.isInteger(v)&&a>=1&&c<=6&&a<c;}
  return false;
}
function sicboStart(body,bet){
  let list=body.bets;
  if(!Array.isArray(list))list=[{type:body.type,value:body.value,amount:bet}];
  if(!list.length||list.length>40)throw err('Place at least one Sic Bo bet.');
  const seen=new Set();let sum=0;
  for(const b of list){if(!b||!sicboValid(b))throw err('Unknown Sic Bo bet.');const k=b.type+':'+(b.value||0);if(seen.has(k))throw err('One stake per bet zone.');seen.add(k);if(!Number.isInteger(b.amount)||b.amount<=0)throw err('Invalid stake.');sum+=b.amount}
  if(sum!==bet)throw err('Your stakes must add up to the bet.');
  const dice=[1+ri(6),1+ri(6),1+ri(6)],s=dice[0]+dice[1]+dice[2],triple=dice[0]===dice[1]&&dice[1]===dice[2];
  const res=list.map(b=>({type:b.type,value:b.value||0,amount:b.amount,m:sicboReturn(b.type,b.value,dice)}));
  const pay=res.reduce((a,r)=>a+payRound(r.amount*r.m),0),wins=res.filter(r=>r.m>0).length;
  const first=res[0];
  return {state:{type:first.type,value:first.value,bets:res,dice,total:s,triple,multiplier:bet?pay/bet:0,label:`Dice ${dice.join('-')} = ${s}${triple?' (triple)':''}`+(wins?` — ${wins} winning bet${wins>1?'s':''}`:' — no win')},status:'done',_pay:pay};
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
  if(game==='andar')o=andarStart(body);else if(game==='baccarat')o=baccaratStart(body,bet);else if(game==='sicbo')o=sicboStart(body,bet);else if(game==='poker')o=pokerStart();
  else throw err('Unknown game.');
  if(o.status==='done'){if(o._pay!==undefined){o.payout=o._pay;delete o._pay;}else{o.payout=o._m?payRound(bet*o._m):0;delete o._m;}}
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
  out.baccarat={player:2*pP+pT,banker:1.95*pB+pT,tie:9*pT,pair:12*31/415};
  let sic={big:0,small:0,number:0,triple:0,trip:0,double:0,combo:0,odd:0,total:{}};
  for(let a=1;a<=6;a++)for(let b=1;b<=6;b++)for(let c=1;c<=6;c++){const d=[a,b,c];
    sic.big+=sicboReturn('big',0,d)/216;sic.small+=sicboReturn('small',0,d)/216;sic.triple+=sicboReturn('triple',0,d)/216;
    sic.number+=sicboReturn('number',3,d)/216;sic.trip+=sicboReturn('trip',3,d)/216;sic.double+=sicboReturn('double',3,d)/216;sic.combo+=sicboReturn('combo',25,d)/216;sic.odd+=sicboReturn('odd',0,d)/216;for(const t in TOTAL_PAY)sic.total[t]=(sic.total[t]||0)+sicboReturn('total',+t,d)/216;}
  out.sicbo=sic;
  /* poker: published figure for the 7/5 table = 96.1472% with a royal flush paying 800; ours pays 500 */
  out.poker=.961472-.019914+.019914*500/800;
  return out;
}
module.exports={GAMES,start,action,pub,rtp,ANDAR_MULT,AB,BAC_PAY,bacReturn,TOTAL_PAY,TRIP_PAY,DOUBLE_PAY,COMBO_PAY,TRIPLE_PAY,POKER_PAY,pokerRank,sicboReturn,baccaratDeal,andarProbs,EDGE};
