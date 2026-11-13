'use strict';
process.env.ALLOW_BROWSER='1';
/* Andar Bahar, Baccarat, Sic Bo, Royal Poker: rules, exact/simulated return-to-player, server flow. */
const {spawn}=require('child_process'),fs=require('fs'),crypto=require('crypto'),path=require('path');
const G=require('../games3');
let n=0;const chk=(c,m)=>{if(!c){console.error('FAIL: '+m);process.exitCode=1;throw new Error(m)}};const ok=(c,m)=>{chk(c,m);n++};
const near=(a,b,t,m)=>ok(Math.abs(a-b)<=t,`${m}: ${a.toFixed(4)} vs ${b.toFixed(4)} (±${t})`);
/* ---------- poker evaluator: all 2,598,960 five-card hands ---------- */
{const counts={};const deck=[];for(let s=0;s<4;s++)for(let r=1;r<=13;r++)deck.push({r,s});
 for(let a=0;a<48;a++)for(let b=a+1;b<49;b++)for(let c=b+1;c<50;c++)for(let d=c+1;d<51;d++)for(let e=d+1;e<52;e++){const k=G.pokerRank([deck[a],deck[b],deck[c],deck[d],deck[e]]);counts[k]=(counts[k]||0)+1;}
 const want={0:4,1:36,2:624,3:3744,4:5108,5:10200,6:54912,7:123552,8:337920};
 for(const k in want)ok(counts[k]===want[k],`poker class ${k}: ${counts[k]} = ${want[k]}`);
 ok(counts[-1]===2598960-Object.values(want).reduce((a,b)=>a+b,0),'poker: all other hands pay nothing');}
/* ---------- Andar Bahar ---------- */
{ok(Math.abs(G.AB.andar+G.AB.bahar-1)<1e-12,'andar/bahar probabilities sum to 1');
 for(const side of ['andar','bahar']){let ret=0,wins=0;const N=1500000;
  for(let i=0;i<N;i++){const o=G.start('andar',100,{side});const s=o.state;
   chk(s.andar.length+s.bahar.length>0&&s.joker,'cards were dealt');
   if(s.winner===side)wins++;ret+=o.payout;}
  near(wins/N,side==='andar'?G.AB.andar:G.AB.bahar,.004,'andar '+side+' win rate');near(ret/(N*100),G.rtp().andar[side],.012,'andar '+side+' return');}
 const o=G.start('andar',10,{side:'andar'}).state;const last=(o.winner==='andar'?o.andar:o.bahar).slice(-1)[0];ok(last.r===o.joker.r,'the match card ends the deal');
 ok(o.andar.length===o.bahar.length||o.andar.length===o.bahar.length+1,'cards alternate, Andar first');
 let bad=false;try{G.start('andar',10,{side:'x'})}catch{bad=true}ok(bad,'bad side rejected');}
/* ---------- Baccarat ---------- */
{const N=3000000;const c={player:0,banker:0,tie:0};let thirds=0;
 for(let i=0;i<N;i++){const d=G.baccaratDeal();c[d.outcome]++;
  const v=h=>h.reduce((a,x)=>a+(x.r>=10?0:x.r),0)%10;if(d.pTotal!==v(d.player)||d.bTotal!==v(d.banker))chk(false,'totals');
  if(d.player.length+d.banker.length>4)thirds++;}
 near(c.player/N,.446247,.003,'baccarat player');near(c.banker/N,.458597,.003,'baccarat banker');near(c.tie/N,.095156,.002,'baccarat tie');
 /* rules spot-checks: naturals stop the hand */
 let nat=0;for(let i=0;i<20000;i++){const d=G.baccaratDeal();const f=h=>h.slice(0,2).reduce((a,x)=>a+(x.r>=10?0:x.r),0)%10;if(f(d.player)>=8||f(d.banker)>=8){nat++;chk(d.player.length===2&&d.banker.length===2,'natural: no third card');}}
 ok(nat>1000,'naturals occur');
 let ret={player:0,banker:0,tie:0};for(let i=0;i<400000;i++)for(const p in ret)ret[p]+=G.start('baccarat',100,{pick:p}).payout;
 near(ret.player/4e7,.9877,.02,'baccarat player return');near(ret.banker/4e7,.9894,.02,'baccarat banker return');near(ret.tie/4e7,.8564,.06,'baccarat tie return');}
/* ---------- Sic Bo (exact) ---------- */
{const r=G.rtp().sicbo;near(r.big,.972222,1e-5,'sic bo big');near(r.small,.972222,1e-5,'sic bo small');near(r.number,.921296,1e-5,'sic bo number');near(r.triple,.861111,1e-5,'sic bo any triple');
 near(r.total[4],3/216*61,1e-9,'sic bo total 4');near(r.total[10],27/216*7,1e-9,'sic bo total 10');
 ok(G.sicboReturn('big',0,[6,6,6])===0&&G.sicboReturn('small',0,[1,1,1])===0,'triples beat big/small');
 ok(G.sicboReturn('number',2,[2,2,5])===3&&G.sicboReturn('number',2,[2,2,2])===4&&G.sicboReturn('number',2,[1,3,5])===0,'number pays 1:1 / 2:1 / 3:1');
 let bad=0;for(const b of [{type:'total',value:3},{type:'number',value:7},{type:'x'}]){try{G.start('sicbo',10,b)}catch{bad++}}ok(bad===3,'bad sic bo bets rejected');
 let ret=0;const N=600000;for(let i=0;i<N;i++)ret+=G.start('sicbo',100,{type:'big'}).payout;near(ret/(N*100),.9722,.012,'sic bo simulated big return');}
/* ---------- poker flow ---------- */
{const o=G.start('poker',100,{});ok(o.status==='active'&&o.state.deck.length>=5&&o.state.hand.length===5,'poker deals 5 cards');
 const pub=G.pub('poker',o.state,'active');ok(!('deck' in pub)&&pub.hand.length===5,'poker hides the deck');
 let bad=0;for(const h of [[true],[1,1,1,1,1],'x',null]){try{G.action({game:'poker',bet:100},o.state,'draw',{hold:h})}catch{bad++}}ok(bad===4,'bad holds rejected');
 const r=G.action({game:'poker',bet:100},JSON.parse(JSON.stringify(o.state)),'draw',{hold:[true,true,true,true,true]});ok(r.done&&JSON.stringify(r.state.hand)===JSON.stringify(o.state.hand),'holding all keeps the hand');
 const dr=G.action({game:'poker',bet:100},JSON.parse(JSON.stringify(o.state)),'draw',{hold:[false,false,false,false,false]});ok(dr.state.hand.every((c,i)=>c.r===o.state.deck[i].r&&c.s===o.state.deck[i].s),'discarded cards are replaced from the top of the hidden deck');
 let twice=false;try{G.action({game:'poker',bet:100},dr.state,'draw',{hold:[true,true,true,true,true]})}catch{twice=true}ok(twice,'cannot draw twice');
 /* a paying hand pays the table */
 const royal=[{r:1,s:0},{r:13,s:0},{r:12,s:0},{r:11,s:0},{r:10,s:0}];const st={deck:[],hand:royal,held:[0,0,0,0,0],stage:'deal',rank:0};
 const rr=G.action({game:'poker',bet:100},st,'draw',{hold:[true,true,true,true,true]});ok(rr.payout===50000,'royal flush pays 500×');
 const pair=[{r:11,s:0},{r:11,s:1},{r:2,s:2},{r:5,s:3},{r:9,s:0}];const rp=G.action({game:'poker',bet:100},{deck:[],hand:pair,stage:'deal'},'draw',{hold:[true,true,true,true,true]});ok(rp.payout===100,'pair of jacks pays 1×');
 const low=[{r:10,s:0},{r:10,s:1},{r:2,s:2},{r:5,s:3},{r:9,s:0}];ok(G.action({game:'poker',bet:100},{deck:[],hand:low,stage:'deal'},'draw',{hold:[true,true,true,true,true]}).payout===0,'pair of tens pays nothing');
 /* simple strategy simulation: keep pairs/better, otherwise draw 5 - sanity only (not the optimal-strategy figure) */
 let ret=0;const N=300000;for(let i=0;i<N;i++){const s=G.start('poker',100,{});const hold=s.state.hand.map(()=>false);if(s.state.rank>=0)hold.fill(true);ret+=G.action({game:'poker',bet:100},s.state,'draw',{hold}).payout;}
 ok(ret/(N*100)<1&&ret/(N*100)>.2,'poker simple-strategy return is sane: '+(ret/(N*100)).toFixed(3));
 near(G.rtp().poker,.9540,.0005,'poker published 7/5 return adjusted for a 500× royal');}
/* ---------- through the real server ---------- */
(async()=>{
 const root=path.join(__dirname,'..'),DB='/tmp/g3-test.sqlite',PORT=3123,B='http://localhost:'+PORT;
 for(const s of ['','-wal','-shm'])try{fs.unlinkSync(DB+s)}catch{}
 const env={...process.env,DB_PATH:DB,PORT:String(PORT),TRUST_PROXY:'1',SIGNUP_BONUS:'100000',REQUIRE_DEPOSIT:'0'};
 const srv=spawn('node',['server.js'],{cwd:root,env,stdio:'ignore'});let cookie='';
 const api=async(p,body)=>{const r=await fetch(B+p,{method:body?'POST':'GET',headers:{'Content-Type':'application/json','X-Velvet-Client':'pilot',Origin:B,'X-Request-ID':crypto.randomUUID(),...(cookie?{Cookie:cookie}:{})},body:body?JSON.stringify(body):undefined});const sc=r.headers.get('set-cookie');if(sc)cookie=sc.split(';')[0];let d={};try{d=await r.json()}catch{}return {status:r.status,...d}};
 try{
  for(let i=0;i<50;i++){try{if((await fetch(B+'/api/health')).ok)break}catch{}await new Promise(r=>setTimeout(r,200))}
  let r=await api('/api/register',{email:'g3@example.com',password:'PlayerPass_123',accepted:true});ok(r.status===200||r.status===201,'register');
  r=await api('/api/play',{game:'andar',bet:50,side:'bahar'});ok(r.status===200&&r.round.status==='done'&&r.round.andar&&r.round.joker,'andar via server');
  r=await api('/api/play',{game:'baccarat',bet:50,pick:'banker'});ok(r.status===200&&r.round.player.length>=2,'baccarat via server');
  r=await api('/api/play',{game:'sicbo',bet:50,type:'total',value:10});ok(r.status===200&&r.round.dice.length===3,'sic bo via server');
  r=await api('/api/play',{game:'sicbo',bet:5,type:'big'});ok(r.status===400,'min bet 10 on the new games');
  r=await api('/api/play',{game:'poker',bet:100});ok(r.status===200&&r.round.status==='active'&&!r.round.deck&&r.round.hand.length===5,'poker deal via server, deck hidden');
  const id=r.round.id,hand=r.round.hand;
  let a=await api('/api/active');ok(a.round&&a.round.id===id&&a.round.hand.length===5&&!a.round.deck,'unfinished poker hand is restored after a reload');
  r=await api('/api/play',{game:'poker',bet:100});ok(r.status===409,'cannot start another round while a hand is open');
  r=await api('/api/action',{id,action:'draw',hold:[true,false,true,false,true]});ok(r.status===200&&r.round.status==='done'&&r.round.hand[0].r===hand[0].r&&r.round.hand[2].r===hand[2].r,'poker draw via server keeps held cards');
  r=await api('/api/results?game=andar');ok(r.status===200&&r.items.length>=1&&r.items[0].id.length===8&&/\*\*\*/.test(r.items[0].who)&&!JSON.stringify(r).includes('g3@'),'results feed: masked name, 8-character round id, no email');
  r=await api('/api/results?game=poker');ok(r.status===200&&r.items.length===1,'results feed lists only finished poker hands');
  r=await api('/api/results?game=nope');ok(r.status===400,'results: unknown game rejected');
  r=await api('/api/results?game=roulette');ok(r.status===200&&r.live===true&&Array.isArray(r.items),'results: live table feed');
  r=await api('/api/games3');ok(r.status===200&&r.andar.andar>1&&r.poker.length===9,'games3 constants endpoint');
  r=await api('/api/admin/round?q=abcdef');ok(r.status===401||r.status===403,'round lookup is admin only');
  const w=await api('/api/wallet');ok(w.status===200,'wallet still fine');
  console.log('PASS games3 ('+n+' checks)');
 }finally{srv.kill()}
})().catch(e=>{console.error(e.message);process.exit(1)});
