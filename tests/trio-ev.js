// Monte Carlo through the real engine: house edge for a player using the optimal strategy (raise with Q-6-4 or better).
const E=require('../engine');
const N=Number(process.argv[2]||1000000);
function optimalRaise(p){const r=E.trioRank(p);if(r[0]>0)return true;return r[1]>12||(r[1]===12&&(r[2]>6||(r[2]===6&&r[3]>=4)));}
let net=0,wag=0,raises=0;
for(let i=0;i<N;i++){
  const d=E.deck(),p=d.splice(0,3),h=d.splice(0,3);wag+=1;
  if(!optimalRaise(p)){net-=1;continue;}
  raises++;const o=E.trioResolve(p,h,1);net+=o.payout-2;
}
const ev=net/N;console.log(JSON.stringify({rounds:N,playerEVperAnte:+(ev*100).toFixed(3)+'%',raiseRate:+(raises/N).toFixed(3)}));
if(!(ev<0&&ev>-.08)){console.error('Unexpected house edge');process.exit(1)}
