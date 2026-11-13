'use strict';
process.env.ALLOW_BROWSER='1';
/* Teen Patti family, Red vs Black, Card War, Jhandi Munda, Royal Derby, Rally Wheel: rules, exact return, server flow. */
const {spawn}=require('child_process'),fs=require('fs'),crypto=require('crypto'),path=require('path');
const G=require('../games4');
let n=0;const chk=(c,m)=>{if(!c){console.error('FAIL: '+m);process.exitCode=1;throw new Error(m)}};const ok=(c,m)=>{chk(c,m);n++};
const near=(a,b,t,m)=>ok(Math.abs(a-b)<=t,`${m}: ${a.toFixed(4)} vs ${b.toFixed(4)} (±${t})`);
const c=(r,s)=>({r,s});
/* ---------- hand ranking ---------- */
{const R=(a,b,d,low)=>G.rank3([a,b,d],low);
 const trail=R(c(5,0),c(5,1),c(5,2)),pure=R(c(12,0),c(13,0),c(1,0)),seq=R(c(12,0),c(13,1),c(1,2)),color=R(c(2,0),c(9,0),c(13,0)),pair=R(c(9,0),c(9,1),c(2,2)),high=R(c(1,0),c(13,1),c(11,2));
 ok(trail>pure&&pure>seq&&seq>color&&color>pair&&pair>high,'category order: trail > pure sequence > sequence > color > pair > high card');
 ok(R(c(1,0),c(13,1),c(12,2))>R(c(13,0),c(12,1),c(11,2)),'A-K-Q is the highest sequence');
 ok(R(c(1,0),c(2,1),c(3,2))<R(c(2,0),c(3,1),c(4,2))&&R(c(1,0),c(2,1),c(3,2))>R(c(1,0),c(13,1),c(12,2))===false,'A-2-3 is the lowest sequence');
 ok(Math.floor(R(c(1,0),c(2,1),c(3,2))/1e6)===4,'A-2-3 counts as a sequence');
 ok(R(c(9,0),c(9,1),c(3,2))>R(c(9,0),c(9,1),c(2,2))&&R(c(10,0),c(10,1),c(2,2))>R(c(9,0),c(9,1),c(13,2)),'pair tie-breaks: pair rank first, then kicker');
 ok(R(c(1,0),c(2,1),c(4,2),true)<R(c(1,0),c(2,1),c(5,2),true)&&R(c(1,0),c(2,1),c(4,2),true)<R(c(2,0),c(3,1),c(5,2),true),'Muflis: aces are low, A-2-4 is the lowest hand');
 ok(Math.floor(R(c(13,0),c(12,1),c(1,2),true)/1e6)===1,'Muflis: Q-K-A is not a sequence');}
/* ---------- joker patti against brute force ---------- */
{const W=new Set([1,13,4,7]);const all=[];for(let s=0;s<4;s++)for(let r=1;r<=13;r++)all.push(c(r,s));
 const brute=h=>{const fixed=h.filter(x=>!W.has(x.r)),k=3-fixed.length;if(k===3)return 6e6+14;let best=0;
  const rec=(i,cur)=>{if(i===k){const x=G.rank3(fixed.concat(cur),false);if(x>best)best=x;return}for(const a of all)rec(i+1,cur.concat([a]))};
  if(k===0)return G.rank3(h,false);rec(0,[]);return best};
 for(let t=0;t<2500;t++){const d=all.slice();for(let i=d.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[d[i],d[j]]=[d[j],d[i]]}
  const h=d.slice(0,3);ok(G.rankJoker(h)===brute(h),'joker rank equals brute force for '+JSON.stringify(h));}
 ok(G.rankJoker([c(1,0),c(13,1),c(4,2)])===6e6+14,'three jokers make a trail of aces');
 ok(G.rankJoker([c(1,0),c(13,1),c(5,2)])===6e6+5,'two jokers and a 5 make a trail of fives');}
/* ---------- exact odds ---------- */
const RT=G.rtp();
for(const m of ['patti','muflis','jokerpatti']){near(RT[m].win+RT[m].tie+(1-RT[m].win-RT[m].tie),1,1e-12,m+' probabilities');near(RT[m].rtp,.96,.006,m+' return is about 96%');ok(RT[m].rtp<.965,m+' stays below 96.5%')}
ok(Math.abs(RT.patti.win-RT.muflis.win)<1e-9,'Muflis mirrors Classic');ok(RT.jokerpatti.tie>RT.patti.tie,'joker hands tie more often');
near(RT.redblack.side,.96,.006,'Red/Black return');near(RT.redblack.pair,.96,.006,'Pair Plus return');
near(RT.war,.97059,1e-4,'card war exact return');near(RT.jhandi,.95122,1e-4,'jhandi munda exact return');
ok(RT.horse.every(x=>x<=.9601&&x>.95),'every horse returns about 96%');ok(RT.rally.every(x=>x<=.9601&&x>.95),'every vehicle returns about 96%');
ok(G.WHEEL.length===24&&G.CAR_SLOTS.every((s,i)=>G.WHEEL.filter(x=>x===i).length===s),'wheel layout matches the vehicle slots');
ok(Math.abs(G.HORSES.reduce((a,h)=>a+h.p,0)-1)<1e-12,'horse strengths sum to 1');
/* ---------- simulated vs exact ---------- */
{const N=400000;let ret=0,tie=0;for(let i=0;i<N;i++){const o=G.start('war',100,{});ret+=o.payout;if(o.state.multiplier===.5)tie++}near(ret/(N*100),.9706,.012,'war simulated return');near(tie/N,3/51,.004,'war tie rate');
 let jr=0;const M=400000;for(let i=0;i<M;i++){const o=G.start('jhandi',100,{symbol:i%6});jr+=o.payout;chk(o.state.dice.length===6&&o.state.matches===o.state.dice.filter(x=>x===o.state.symbol).length,'jhandi matches')}near(jr/(M*100),.9512,.012,'jhandi simulated return');
 let hr=0;const wins=[0,0,0,0,0,0];const H=300000;for(let i=0;i<H;i++){const o=G.start('horse',100,{horse:0});hr+=o.payout;wins[o.state.winner]++;chk(new Set(o.state.order).size===6,'order is a permutation')}near(hr/(H*100),.96,.02,'horse favourite return');near(wins[0]/H,.30,.006,'favourite wins 30%');near(wins[5]/H,.08,.004,'outsider wins 8%');
 let rr=0;const K=300000;for(let i=0;i<K;i++){const o=G.start('rally',100,{car:6});rr+=o.payout;chk(G.WHEEL[o.state.segment]===o.state.winner,'segment belongs to the winner')}near(rr/(K*100),.96,.02,'rally return');
 for(const g of ['patti','muflis','jokerpatti']){let t=0;const P=200000;for(let i=0;i<P;i++)t+=G.start(g,100,{}).payout;near(t/(P*100),RT[g].rtp,.012,g+' simulated return')}
 let rb=0;const B=200000;for(let i=0;i<B;i++)rb+=G.start('redblack',100,{pick:i%3===0?'red':i%3===1?'black':'pair'}).payout;near(rb/(B*100),.96,.015,'red vs black simulated return');
 let bad=0;for(const [g,b] of [['redblack',{pick:'x'}],['jhandi',{symbol:7}],['jhandi',{}],['horse',{horse:-1}],['rally',{car:10}]]){try{G.start(g,10,b)}catch{bad++}}ok(bad===5,'bad picks rejected');}
/* ---------- through the real server ---------- */
(async()=>{
 const root=path.join(__dirname,'..'),DB='/tmp/g4-test.sqlite',PORT=3124,B='http://localhost:'+PORT;
 for(const s of ['','-wal','-shm'])try{fs.unlinkSync(DB+s)}catch{}
 const env={...process.env,DB_PATH:DB,PORT:String(PORT),TRUST_PROXY:'1',SIGNUP_BONUS:'100000',REQUIRE_DEPOSIT:'0'};
 const srv=spawn('node',['server.js'],{cwd:root,env,stdio:'ignore'});let cookie='';
 const api=async(p,body)=>{const r=await fetch(B+p,{method:body?'POST':'GET',headers:{'Content-Type':'application/json','X-Velvet-Client':'pilot',Origin:B,'X-Request-ID':crypto.randomUUID(),...(cookie?{Cookie:cookie}:{})},body:body?JSON.stringify(body):undefined});const sc=r.headers.get('set-cookie');if(sc)cookie=sc.split(';')[0];let d={};try{d=await r.json()}catch{}return {status:r.status,...d}};
 try{
  for(let i=0;i<50;i++){try{if((await fetch(B+'/api/health')).ok)break}catch{}await new Promise(r=>setTimeout(r,200))}
  let r=await api('/api/register',{email:'g4@example.com',password:'PlayerPass_123',accepted:true});ok(r.status===200||r.status===201,'register');
  for(const [g,b,key] of [['patti',{},'player'],['muflis',{},'player'],['jokerpatti',{},'player'],['redblack',{pick:'pair'},'red'],['war',{},'player'],['jhandi',{symbol:2},'dice'],['horse',{horse:3},'order'],['rally',{car:5},'segment']]){
   r=await api('/api/play',{game:g,bet:20,...b});ok(r.status===200&&r.round.status==='done'&&r.round[key]!==undefined,g+' via server');}
  r=await api('/api/play',{game:'war',bet:5});ok(r.status===400,'min bet 10 on the new games');
  r=await api('/api/play',{game:'horse',bet:10,horse:9});ok(r.status===400,'bad horse rejected by the server');
  r=await api('/api/results?game=horse');ok(r.status===200&&r.items.length===1,'results feed lists the horse race');
  r=await api('/api/games4');ok(r.status===200&&r.horse.odds.length===6&&r.rally.wheel.length===24,'games4 constants endpoint');
  const w=await api('/api/wallet');ok(w.status===200,'wallet still fine');
  console.log('PASS games4 ('+n+' checks)');
 }finally{srv.kill()}
})().catch(e=>{console.error(e.message);process.exit(1)});
