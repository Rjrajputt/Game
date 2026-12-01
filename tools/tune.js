'use strict';
/* Exact return-to-player of a slot's reel weights + pay table (no simulation): used to pick the reel weights in engine.js.
   node tools/tune.js  prints, for every game, the weight vector that gives the target return. */
const TABLES={
 bull:{0:[3,10,75],1:[3,10,90],8:[15,40,150],9:[25,50,200],2:[30,70,250],3:[35,80,300],4:[45,100,350],5:[70,170,400]},
 cat:{0:[3,10,75],1:[3,10,85],8:[15,40,250],9:[25,50,400],2:[30,70,550],3:[35,80,650],4:[45,100,800],5:[75,175,1250]}};
const ORDER=[0,1,8,9,2,3,4,5],PAYSYM=ORDER;
const LINES=[[1,1,1,1,1],[0,0,0,0,0],[2,2,2,2,2],[0,1,2,1,0],[2,1,0,1,2],[0,0,1,2,2],[2,2,1,0,0],[1,0,1,2,1],[1,2,1,0,1]];
const BASEW=[14,13,12,10,8,6,4,2.5];           // weights of ORDER symbols, lowest to highest
function weights(t,wild=3,scat=+process.env.SCAT||3.6){const w=new Array(11).fill(0);const raw=ORDER.map((s,i)=>BASEW[i]*Math.pow(t,i)),sum=raw.reduce((a,b)=>a+b,0),room=64-wild-scat;ORDER.forEach((s,i)=>w[s]=raw[i]/sum*room);w[6]=wild;w[7]=scat;return w}
function lineEV(dists,pay){ // dists: 5 arrays over ids 0..9, returns expected line pay in line-stakes
  const ids=[0,1,2,3,4,5,6,7,8,9];let ev=0;const cur=new Array(5);
  (function rec(c,p){
    if(c===5){let best=0;for(const s of PAYSYM){let n=0;for(const x of cur){if(x===s||x===6)n++;else break}if(n>=3){const a=pay[s][n-3];if(a>best)best=a}}ev+=p*best;return}
    for(const i of ids){const q=dists[c][i];if(q>0){cur[c]=i;rec(c+1,p*q)}}
  })(0,1);return ev;
}
const C=(n,k)=>{let r=1;for(let i=1;i<=k;i++)r=r*(n-k+i)/i;return r};
/* FREE pays only when FREE tiles sit on 3, 4 or 5 reels IN A ROW (any start reel): 1-2-3, 2-3-4, 3-4-5, ... A reel "has FREE" if any of its 3 cells does. */
function runDist(ps,block){ // longest run of consecutive FREE reels: returns P(run=k), k=0..5; block = a reel that is all wild (cannot carry FREE)
  const d=[0,0,0,0,0,0],q=1-Math.pow(1-ps,3);
  for(let m=0;m<32;m++){let p=1,run=0,best=0;for(let r=0;r<5;r++){const has=(m>>r)&1,qq=r===block?0:q;p*=has?qq:1-qq;if(has){run++;if(run>best)best=run}else run=0}d[best]+=p}
  return d;
}
const award=k=>k>=5?15:k===4?10:k===3?5:0;
const KEEP=+process.env.KEEP||1/5;                                       /* retrigger inside free spins happens only 1 time in 5 (engine RETRIG_ODDS) */
function rtp(w,pay,{walk,wheel}){
  const tot=w.reduce((a,b)=>a+b,0),p=w.map(x=>x/tot),ps=p[7];
  const norm=Array(5).fill(p);
  const L0=9*lineEV(norm,pay)/9;                      // 9 lines, each pays pay/9 of the bet; sum of 9 lines * (1/9) => lineEV per line * 9/9
  const aw=(block)=>{const d=runDist(ps,block);let a=0,w3=0;d.forEach((q,k)=>{a+=q*award(k);if(k>=3)w3+=q});return [a,w3]};
  const [A0,W0]=aw(-1);
  let Lf=L0,Af=A0*KEEP,Wf=W0*(wheel?5:0)*KEEP;
  if(walk){
    let ls=0,aa=0,ww=0;for(let e=0;e<5;e++){const d=norm.slice();d[e]=p.map((_,i)=>i===6?1:0);ls+=lineEV(d,pay);const [a12,w12]=aw(e);aa+=a12;ww+=w12}
    Lf=ls/5;Af=(aa/5)*KEEP;Wf=(ww/5)*(wheel?5:0)*KEEP;
  }
  const V=(Lf+Wf)/(1-Af);
  return {rtp:L0+(wheel?W0*5:0)+A0*V,base:L0,pFree:A0};
}
function tune(style,opt,target){
  let lo=.2,hi=6;for(let it=0;it<34;it++){const m=(lo+hi)/2,r=rtp(weights(1,m),TABLES[style],opt).rtp;if(r>target)hi=m;else lo=m}
  const wd=(lo+hi)/2;return {wild:wd,w:weights(1,wd),...rtp(weights(1,wd),TABLES[style],opt)};
}
module.exports={TABLES,ORDER,weights,rtp,tune};
if(require.main===module){
  const T=+process.env.TARGET||.895;
  for(const [g,style,opt] of [['dragon','bull',{walk:false,wheel:false}],['safari','bull',{walk:true,wheel:false}],['egypt','cat',{walk:true,wheel:false}],['forest','cat',{walk:false,wheel:false}],['buffalo','cat',{walk:false,wheel:false}]]){
    const r=tune(style,opt,T);console.log(g,style,'wild='+r.wild.toFixed(4),'rtp='+r.rtp.toFixed(4),'lines='+r.base.toFixed(4),'pFree='+r.pFree.toFixed(4),'W='+JSON.stringify(r.w.map(x=>Math.round(x*100)/100)));
  }
}
if(require.main===module&&process.argv.includes('--emit')){
  const T=+process.env.TARGET||.895,TB=+process.env.TARGET_BUF||.89;
  const cfg={dragon:['bull',{walk:false,wheel:false},T],safari:['bull',{walk:true,wheel:false},T],egypt:['cat',{walk:true,wheel:false},T],forest:['cat',{walk:false,wheel:false},T],buffalo:['cat',{walk:false,wheel:false},TB]};
  const out={};
  for(const g in cfg){const [st,opt,tg]=cfg[g];const r=tune(st,opt,tg);const w=r.w.map(x=>Math.round(x*100));w[0]+=6400-w.reduce((a,b)=>a+b,0);out[g]=w}
  out.tiger=out.dragon;
  console.log(JSON.stringify(out));
}
