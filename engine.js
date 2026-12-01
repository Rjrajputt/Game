'use strict';
const {randomInt}=require('node:crypto');
const ri=n=>randomInt(n);
/* unbiased whole-VC rounding: 2.4 pays 2 (60%) or 3 (40%), so small bets keep the exact expected return */
const payRound=(x,rng)=>{const f=Math.floor(x+1e-9),fr=x-f;return fr>1e-9&&(rng?rng(1000000):randomInt(1000000))<fr*1000000?f+1:f;};
const LINES=[[1,1,1,1,1],[0,0,0,0,0],[2,2,2,2,2],[0,1,2,1,0],[2,1,0,1,2],[0,0,1,2,2],[2,2,1,0,0],[1,0,1,2,1],[1,2,1,0,1]];
/* Pay tables: line-stake multipliers for 3 / 4 / 5 symbols (line stake = bet / 9). Eight paying symbols per game, ids 0-5, 8 and 9
   (ORDER lists them from the cheapest to the dearest). 6 = WILD, 7 = FREE, 10 = JACKPOT tile (never random: the server places it).
   Two prize styles, three games each: BULL (top prize 300-400 for five of a kind) and CAT (top prize 650-1250). The reel weights
   in WGT were solved with tools/tune.js and checked by tools/gen-rtp.js so every game returns about 90%. */
const ORDER=[0,1,8,9,2,3,4,5];
const TABLES={
  bull:{0:[3,10,75],1:[3,10,90],8:[15,40,150],9:[25,50,200],2:[30,70,250],3:[35,80,300],4:[45,100,350],5:[70,170,400]},
  cat:{0:[3,10,75],1:[3,10,85],8:[15,40,250],9:[25,50,400],2:[30,70,550],3:[35,80,650],4:[45,100,800],5:[75,175,1250]}
};
const STYLE={dragon:'bull',safari:'bull',tiger:'bull',buffalo:'cat',egypt:'cat',forest:'cat',kemet:'cat',climber:'bull'};
const PAYS={};for(const g in STYLE){PAYS[g]=[];for(const k of ORDER)PAYS[g][k]=TABLES[STYLE[g]][k]}
const PAY=PAYS.dragon;
/* reel weights by symbol id 0..10 (x100 so the sum is 6400) */
const WGT={"dragon":[1156,1074,661,496,331,207,297,360,992,826,0],"safari":[1170,1087,669,502,334,209,230,360,1003,836,0],"egypt":[1178,1094,673,505,337,210,191,360,1010,842,0],"forest":[1165,1082,666,499,333,208,257,360,998,832,0],"buffalo":[1166,1082,666,499,333,208,255,360,999,832,0],"tiger":[1156,1074,661,496,331,207,297,360,992,826,0],"kemet":[1165,1082,666,499,333,208,257,360,998,832,0],"climber":[1156,1074,661,496,331,207,297,360,992,826,0]};
const WSUM={};for(const g in WGT)WSUM[g]=WGT[g].reduce((a,b)=>a+b,0);
function symbol(rng=ri,g='dragon'){const W=WGT[g]||WGT.dragon;let n=rng(WSUM[g]||WSUM.dragon);for(let i=0;i<W.length;i++){n-=W[i];if(n<0)return i;}return 0;}
function evaluateSlots(grid,bet,pay=PAY,rng=null){let wins=[],payout=0;LINES.forEach((line,index)=>{const row=line.map((r,c)=>grid[c][r]);let best={amount:0,count:0,symbol:0};for(const s of ORDER){let count=0;for(const x of row){if(x===s||x===6)count++;else break;}if(count>=3){const amount=bet/9*pay[s][count-3];if(amount>best.amount)best={amount,count,symbol:s};}}if(best.amount){wins.push({line:index,...best});payout+=best.amount;}});return {wins,payout:payRound(payout,rng)};}
const SLOTBASE={tiger:'dragon',buffalo:'safari',forest:'dragon',egypt:'safari',kemet:'dragon',climber:'dragon'};
/* JACKPOT tile (id 10): three in a row from the leftmost reel on a payline = MINOR, four = MAJOR, five = GRAND, only with a bet of JACKPOT_MIN_BET
   or more. The server rolls the chances (jackpot.js) and passes opts.jp; the engine then lays the tiles on a random payline. Now and then one or two
   tiles show up on their own as a tease (never three, so they can never pay by accident). */
const JACKPOT_X={minor:50,major:100,grand:200},JACKPOT_MIN_BET=50,JACKPOT_NAMES={minor:'MINOR',major:'MAJOR',grand:'GRAND'},JACKPOT_COUNT={minor:3,major:4,grand:5},JP_TEASE=22;
/* Thunder Buffalo golden buffalo bonus. 3 or more golden buffalo open the Lucky Spin wheel (nothing else does). It is rare: one natural trigger in BULL_ODDS
   spins. After a natural trigger there is a BULL_ECHO chance that the bonus comes back once more 3 to 8 spins later (the server keeps that countdown
   and passes opts.force on the echo spin). Teaser buffalo (1 or 2, never 3) appear now and then on ordinary spins.
   Wheel: MINOR / MAJOR / GRAND jackpots (only with a bet of JACKPOT_MIN_BET or more), FREE 5 / 10 / 15 (plain free spins, no cost),
   EXPANDING WILD (5 paid rounds, one full reel moves across) and DOUBLE EXPANDING WILD (5 paid rounds, two full reels move across). The wild rounds are
   played with the player's own VC: every round takes the bet again. FREE symbols on the reels (3 / 4 / 5 reels in a row) give 5 / 10 / 15 plain free spins and never open the wheel. */
const RETRIG_ODDS=5,BULL_ODDS=2400,BULL_ECHO=.25,BULL_TEASE=150,WILD_ROUNDS=5;
const LUCKY=[['free',15],['jp',2],['wild1',WILD_ROUNDS],['free',5],['jp',3],['free',10],['wild2',WILD_ROUNDS],['jp',1]];
const LUCKY_W=[8,4,22,24,1,16,17,8];
const JP_TIERS=['minor','major','grand'];
function luckyPick(rng,bet){const ok=LUCKY.map((s,i)=>s[0]!=='jp'||bet>=JACKPOT_MIN_BET?LUCKY_W[i]:0),tot=ok.reduce((a,b)=>a+b,0);let n=rng(tot);for(let i=0;i<ok.length;i++){n-=ok[i];if(n<0)return i}return 0}
/* reels that turn wild in a paid wild round: EXPANDING WILD starts on reel 5 and moves one reel left every round; DOUBLE EXPANDING WILD starts on reels 4 and 5,
   moves left, and on the last round one column stays on reel 1 while the other lands on a random reel */
function wildCols(mode,step,rng){if(mode==='w2'){if(step<4)return [3-step,4-step];return [0,1+rng(4)]}return [Math.max(0,4-step)]}
/* longest run of neighbouring reels that each show at least one FREE tile (id 7): returns its length and the reel numbers */
function freeRun(grid){let best=0,reels=[],cur=[];for(let c=0;c<5;c++){if(grid[c].includes(7)){cur.push(c);if(cur.length>best){best=cur.length;reels=cur.slice()}}else cur=[]}return {run:best,reels}}
function slots(game,bet,freeStep=null,rng=ri,opts=null){
  const orig=game;game=SLOTBASE[game]||game;const base=freeStep===null;
  const grid=Array.from({length:5},()=>Array.from({length:3},()=>symbol(rng,orig)));
  const fmode=(opts&&opts.mode)||(orig==='buffalo'?'plain':'w1');
  const wildRound=orig==='buffalo'&&!base&&(fmode==='w1'||fmode==='w2');
  let expandedCols=[];
  if(wildRound)expandedCols=wildCols(fmode,freeStep,rng);
  else if(!base&&game==='safari'&&orig!=='buffalo')expandedCols=[4-freeStep%5];
  expandedCols.forEach(c=>{grid[c]=[6,6,6]});
  /* v61: free spins can add more free spins, but only rarely: when FREE tiles line up during a free spin, 4 times out of 5 the middle reel of the run loses its FREE tiles */
  if(!base&&!wildRound){const f0=freeRun(grid);if(f0.run>=3&&rng(RETRIG_ODDS)!==0){const c=f0.reels[Math.floor(f0.reels.length/2)];for(let r=0;r<3;r++)if(grid[c][r]===7){let x=7;while(x===7)x=symbol(rng,orig);grid[c][r]=x}}}
  const expanded=expandedCols.length?expandedCols[0]:-1;
  /* jackpot tiles */
  let jackpot=null;const jpCells=new Set();
  if(base&&opts&&opts.jp&&JACKPOT_COUNT[opts.jp]){const n=JACKPOT_COUNT[opts.jp],line=rng(9);for(let c=0;c<n;c++){grid[c][LINES[line][c]]=10;jpCells.add(c*3+LINES[line][c])}jackpot={tier:opts.jp,name:JACKPOT_NAMES[opts.jp],mult:JACKPOT_X[opts.jp],amount:bet*JACKPOT_X[opts.jp],line,count:n}}
  else if(base&&bet>=JACKPOT_MIN_BET&&rng(JP_TEASE)===0){const n=1+(rng(3)===0?1:0);for(let i=0;i<n;i++){const k=rng(15),c=Math.floor(k/3),r=k%3;grid[c][r]=10;jpCells.add(k)}}
  const evaluated=evaluateSlots(grid,bet,PAYS[orig]||PAY,rng===ri?null:rng);
  const fr=freeRun(grid),scatters=fr.run;                 /* FREE counts only when its tiles sit on reels IN A ROW (1-2-3, 2-3-4, 3-4-5 ...) */
  let free=wildRound?0:scatters>=5?15:scatters===4?10:scatters===3?5:0;
  const wheel=0;                                         /* v61: the post-free-spin bonus wheel is gone; only Thunder Buffalo has a wheel (its own Lucky Spin) */
  let bulls=[],lucky=null,extra=0,fs=free,lmode=null;
  if(orig==='buffalo'){
    const trig=base&&(!!(opts&&opts.force)||rng(BULL_ODDS)===0);
    if(trig){const cells=Array.from({length:15},(_,i)=>i).filter(k=>!jpCells.has(k));for(let i=cells.length-1;i>0;i--){const j=rng(i+1);[cells[i],cells[j]]=[cells[j],cells[i]]}const n=3+(rng(6)===0?1:0);bulls=cells.slice(0,n).map(k=>[Math.floor(k/3),k%3]);
      const k=luckyPick(rng,bet),[type,v]=LUCKY[k];lucky={seg:k,type,value:v};
      if(type==='jp'){const tier=JP_TIERS[v-1];extra=bet*JACKPOT_X[tier];lucky.jackpot={tier,name:JACKPOT_NAMES[tier],amount:extra,mult:JACKPOT_X[tier]};}
      else if(type==='free'){fs+=v;lmode='plain'}
      else{fs=v;lmode=type==='wild1'?'w1':'w2';lucky.spins=v;lucky.paid=true}}
    else if(base){for(let c=0;c<5&&bulls.length<2;c++)for(let r=0;r<3&&bulls.length<2;r++)if(!jpCells.has(c*3+r)&&rng(BULL_TEASE)===0)bulls.push([c,r]);}
  }
  const out={grid,...evaluated,payout:evaluated.payout+bet*wheel+extra+(jackpot?jackpot.amount:0),scatters,freeReels:fr.run>=3?fr.reels:[],free:fs,wheel,expanded,expandedCols};
  if(jackpot)out.jackpot=jackpot;
  if(orig==='buffalo'){out.bulls=bulls;if(wildRound)out.paid=true;if(lucky){out.lucky=lucky;out.mode=lmode}else if(fs>0)out.mode='plain'}
  return out;
}
function deck(rng=ri){const d=[];for(let s=0;s<4;s++)for(let n=1;n<=13;n++)d.push({n,s});for(let i=d.length-1;i>0;i--){let j=rng(i+1);[d[i],d[j]]=[d[j],d[i]];}return d;}
function total(hand){let a=0,n=0;for(const c of hand){if(c.n===1){a++;n+=11;}else n+=Math.min(10,c.n);}while(n>21&&a){a--;n-=10;}return n;}
function blackjackFinish(st){const p=total(st.player),d=total(st.dealer),pn=p===21&&st.player.length===2,dn=d===21&&st.dealer.length===2;let factor=0,label='Dealer wins';if(p>21)label='You went over 21';else if(pn&&dn){factor=1;label='Push — two blackjacks';}else if(dn)label='Dealer blackjack';else if(pn){factor=2.5;label='Blackjack!';}else if(d>21||p>d){factor=2;label=d>21?'Dealer busts — you win!':'You win!';}else if(p===d){factor=1;label='Push — stake returned';}return {payout:payRound(st.stake*factor),label};}
function trioRank(cards){const nums=cards.map(c=>c.n===1?14:c.n).sort((a,b)=>b-a);const counts={};nums.forEach(n=>counts[n]=(counts[n]||0)+1);const flush=cards.every(c=>c.s===cards[0].s),straight=nums[0]-nums[2]===2&&new Set(nums).size===3||nums.join(',')==='14,3,2';const top=nums.join(',')==='14,3,2'?3:nums[0];if(Object.values(counts).includes(3))return [4,nums[0]];if(straight&&flush)return [5,top];if(straight)return [3,top];if(flush)return [2,...nums];if(Object.values(counts).includes(2)){const pair=+Object.keys(counts).find(n=>counts[n]===2);return [1,pair,...nums.filter(n=>n!==pair)];}return [0,...nums];}
function compare(a,b){for(let i=0;i<Math.max(a.length,b.length);i++){if((a[i]||0)!==(b[i]||0))return Math.sign((a[i]||0)-(b[i]||0));}return 0;}
const TRIO_NAMES=['High card','Pair','Flush','Straight','Three of a kind','Straight flush'];
const TRIO_BONUS={3:1,4:4,5:5};
const trioQualifies=r=>r[0]>=1||r[1]>=12;
function trioResolve(player,dealer,ante){
  const pr=trioRank(player),dr=trioRank(dealer),cmp=compare(pr,dr),q=trioQualifies(dr),bonusX=TRIO_BONUS[pr[0]]||0,bonus=bonusX*ante;
  let payout,result,label;
  if(!q){payout=3*ante+bonus;result='nq';label='House does not qualify — ante pays 1:1, raise returned';}
  else if(cmp>0){payout=4*ante+bonus;result='win';label='Your hand wins — ante and raise pay 1:1';}
  else if(cmp===0){payout=2*ante+bonus;result='tie';label='Tie — ante and raise returned';}
  else{payout=bonus;result='lose';label='House hand wins';}
  if(bonusX)label+=' · ante bonus '+bonusX+'×';
  return {payout,result,label,qualifies:q,bonusX,bonus,playerRank:TRIO_NAMES[pr[0]],dealerRank:TRIO_NAMES[dr[0]]};
}
const PLINKO={low:[7,3,1.6,1.2,1.1,.8,.5,.8,1.1,1.2,1.6,3,7],medium:[20,6,3,1.5,1,.7,.4,.7,1,1.5,3,6,20],high:[100,20,5,2,.8,.4,.1,.4,.8,2,5,20,100]};
function plinko(bet,risk,rng=ri){const path=Array.from({length:12},()=>rng(2)),bin=path.reduce((a,b)=>a+b,0),multiplier=PLINKO[risk][bin];return {path,bin,multiplier,payout:payRound(bet*multiplier)};}
function crashPoint(rng=ri){return Math.min(25,Math.max(1,Math.floor(.96/((rng(1000000)+1)/1000001)*100)/100));}
module.exports={RETRIG_ODDS,freeRun,BULL_ODDS,BULL_ECHO,WILD_ROUNDS,LUCKY,LUCKY_W,JACKPOT_X,JACKPOT_MIN_BET,JACKPOT_COUNT,JACKPOT_NAMES,ORDER,TABLES,STYLE,WGT,wildCols,payRound,ri,LINES,PAY,PAYS,slots,evaluateSlots,deck,total,blackjackFinish,trioRank,compare,TRIO_NAMES,TRIO_BONUS,trioQualifies,trioResolve,PLINKO,plinko,crashPoint};
