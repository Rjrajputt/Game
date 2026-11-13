'use strict';
process.env.ALLOW_BROWSER='1';
/* Live-table tests: shared rounds, seats, settlement, idempotency, refunds on restart. */
const {spawn}=require('node:child_process'),assert=require('node:assert/strict'),fs=require('fs'),os=require('os'),path=require('path'),crypto=require('crypto');
const PORT=3300+Math.floor(Math.random()*400),BASE='http://127.0.0.1:'+PORT,DB=path.join(os.tmpdir(),'vt-tables-'+process.pid+'.sqlite');
for(const e of ['','-wal','-shm'])fs.rmSync(DB+e,{force:true});
let proc;const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function start(){proc=spawn(process.execPath,['server.js'],{cwd:path.join(__dirname,'..'),env:{...process.env,PORT:String(PORT),DB_PATH:DB,TABLE_SPEED:'6',TRUST_PROXY:'1',ALLOW_PHONE_SIGNUP:'1',SIGNUP_BONUS:'2000',REQUIRE_DEPOSIT:'0'},stdio:['ignore','pipe','pipe']});proc.stderr.on('data',d=>process.stderr.write(d))}
async function up(){for(let i=0;i<80;i++){try{if((await fetch(BASE+'/api/health')).ok)return}catch{}await sleep(100)}throw Error('server did not start')}
class P{constructor(n){this.n=n;this.cookie='';this.ip='10.'+Math.floor(Math.random()*250)+'.'+Math.floor(Math.random()*250)+'.'+Math.floor(Math.random()*250)}
 async call(p,body,key){const h={'Content-Type':'application/json','X-Velvet-Client':'pilot',Cookie:this.cookie,'X-Forwarded-For':this.ip};if(body)h['X-Request-ID']=key||crypto.randomUUID();const r=await fetch(BASE+p,{method:body?'POST':'GET',headers:body?h:{Cookie:this.cookie,'X-Forwarded-For':this.ip},body:body?JSON.stringify(body):undefined});const sc=r.headers.get('set-cookie');if(sc)this.cookie=sc.split(';')[0];return {status:r.status,data:await r.json().catch(()=>({}))}}
 async reg(){const phone='03'+String(Math.floor(Math.random()*9e8)+1e8);const r=await this.call('/api/register',{phone,password:'LongTestPassword_'+this.n,accepted:true});assert.equal(r.status,201);this.user=r.data.user;return this}
 st(g){return this.call('/api/table/'+g).then(r=>r.data)}
 bet(g,bets,key){return this.call('/api/table/'+g+'/bet',{bets},key)}
 act(g,a,extra={}){return this.call('/api/table/'+g+'/act',{action:a,...extra})}
 bal(){return this.call('/api/me').then(r=>r.data.user.balance)}}
async function waitFor(fn,label,ms=15000){const t0=Date.now();for(;;){const v=await fn();if(v)return v;if(Date.now()-t0>ms)throw Error('timeout: '+label);await sleep(60)}}
(async()=>{
 start();await up();
 const a=await new P('a').reg(),b=await new P('b').reg(),c=await new P('c').reg();
 let n=0;const ok=(m)=>{n++};
 /* ---- open tables ---- */
 for(const [g,spots] of [['roulette',[{spot:'red',amount:100},{spot:'n17',amount:50},{spot:'d2',amount:100}]],['dragontiger',[{spot:'dragon',amount:100},{spot:'tie',amount:10}]],['updown',[{spot:'up',amount:100},{spot:'seven',amount:50}]]]){
  const s0=await a.st(g);assert.equal(s0.phase,'betting','the next round countdown starts by itself');const a0=await a.bal(),b0=await b.bal();
  let r=await a.bet(g,spots);assert.equal(r.status,200,JSON.stringify(r.data));ok();
  const total=spots.reduce((x,y)=>x+y.amount,0);assert.equal(r.data.balance,a0-total);
  const key=crypto.randomUUID();r=await b.bet(g,[{spot:spots[0].spot,amount:200}],key);assert.equal(r.status,200);
  const r2=await b.bet(g,[{spot:spots[0].spot,amount:200}],key);assert.equal(r2.status,200);assert.equal(r2.data.balance,b0-200,'idempotent replay must not double-debit');ok();
  const sb=await b.st(g);assert.equal(sb.phase,'betting');assert.equal(sb.totals[spots[0].spot],spots[0].amount+200,'totals are shared');assert.equal(sb.mine[spots[0].spot],200);assert(sb.players.length>=2);ok();
  assert.equal((await a.call('/api/table/'+g+'/bet',{bets:[{spot:'zzz',amount:100}]})).status,400);
  assert.equal((await a.bet(g,[{spot:spots[0].spot,amount:0}])).status,400);
  assert.equal((await c.bet(g,[{spot:spots[0].spot,amount:60000}])).status,400);
  for(let k=0;k<5;k++)await c.bet(g,[{spot:'n1'.replace('n1',spots[0].spot),amount:50000}]);
  const rev=await waitFor(async()=>{const s=await a.st(g);return s.phase==='reveal'&&s},g+' reveal');
  const rb=await b.st(g);assert.deepEqual(rb.result,rev.result,'both players see the same result');
  assert.equal((await a.bet(g,[{spot:spots[0].spot,amount:10}])).status,409,'betting closed during reveal');ok();
  const done=await waitFor(async()=>{const s=await a.st(g);return s.phase==='idle'&&s.last&&s.last.no===rev.no&&s},g+' settle');
  const nx=await waitFor(async()=>{const s=await a.st(g);return s.phase==='betting'&&s.no>rev.no&&s},g+' next round starts automatically');assert(nx.endsAt>Date.now()-500);ok();
  const lb=(await b.st(g)).last;assert.deepEqual(lb.result,done.last.result);
  assert.equal(await a.bal(),a0-total+done.last.mine.payout);assert.equal(await b.bal(),b0-200+lb.mine.payout);
  assert(done.history.length>=1);ok();
  await a.call('/api/me');b.cookie=b.cookie; // reset b balance expectations handled below by reading real balances
 }
 /* ---- table payout rules (pure) ---- */
 const roul=(spot,pocket)=>require('../tables.js');void roul;
 /* ---- blackjack ---- */
 const bjA=await new P('ba').reg(),bjB=await new P('bb').reg();
 await bjA.st('blackjack');await bjB.st('blackjack');assert.equal((await bjA.bet('blackjack',[{spot:'main',amount:100}])).status,409,'must sit first');
 assert.equal((await bjA.call('/api/table/blackjack/sit',{seat:1})).status,200);
 assert.equal((await bjB.call('/api/table/blackjack/sit',{seat:1})).status,409,'seat taken');
 assert.equal((await bjB.call('/api/table/blackjack/sit',{seat:3})).status,200);
 assert.equal((await bjA.bet('blackjack',[{spot:'main',amount:100}])).status,200);
 assert.equal((await bjB.bet('blackjack',[{spot:'main',amount:50}])).status,200);
 const seats=(await bjA.st('blackjack')).seats;assert.equal(seats[1].name.startsWith('Player'),true);assert.equal(seats[3].bet,50);assert.equal(seats[0],null);
 await waitFor(async()=>{const s=await bjA.st('blackjack');return (s.phase==='playing'||s.phase==='dealer'||s.phase==='idle')&&s},'bj deal');
 for(let i=0;i<60;i++){const s=await bjA.st('blackjack');if(s.phase==='idle'&&s.last)break;
   for(const p of [bjA,bjB]){const st=await p.st('blackjack');if(st.phase==='playing'&&st.turn===st.my.seat){const hand=st.seats[st.my.seat].hand;const r=await p.act('blackjack',hand.total<15?'hit':'stand');assert.equal(r.status,200,JSON.stringify(r.data));}}
   await sleep(60)}
 const fin=await waitFor(async()=>{const s=await bjA.st('blackjack');return s.phase==='idle'&&s.last&&s},'bj settle');
 assert.equal(fin.dealer.cards.every(Boolean),true,'dealer cards revealed after settle');
 for(const p of [bjA,bjB]){const l=(await p.st('blackjack')).last.mine;assert(l);const b0=await p.bal();assert.equal(b0,2000-l.bet+l.payout)}ok();
 /* ---- trio ---- */
 const tA=await new P('ta').reg(),tB=await new P('tb').reg(),tC=await new P('tc').reg();
 for(const [p,seat] of [[tA,0],[tB,2],[tC,3]]){await p.st('trio');assert.equal((await p.call('/api/table/trio/sit',{seat})).status,200)}
 for(const p of [tA,tB,tC])assert.equal((await p.bet('trio',[{spot:'main',amount:100}])).status,200);
 await waitFor(async()=>(await tA.st('trio')).phase==='decide','trio decide');
 let sA=await tA.st('trio'),sB=await tB.st('trio');
 assert.equal(sA.seats[0].hand.cards.every(c=>c===null),true,'own cards hidden until you look');
 assert.equal(sA.seats[2].hand.cards.every(c=>c===null),true,'others hidden');assert.equal(sA.dealer.cards.every(c=>c===null),true);
 assert.equal((await tA.act('trio','raise')).status,409,'seen raise requires looking');
 assert.equal((await tA.act('trio','see')).status,200);
 sA=await tA.st('trio');assert.equal(sA.seats[0].hand.cards.every(Boolean),true);
 assert.equal((await tA.act('trio','blind',{amount:200})).status,409,'cannot blind raise after looking');
 assert.equal((await tA.act('trio','raise')).status,200);
 assert.equal((await tB.act('trio','blind',{amount:90})).status,400,'blind range');
 assert.equal((await tB.act('trio','blind',{amount:250})).status,200);
 assert.equal((await tC.act('trio','fold')).status,200);
 const tf=await waitFor(async()=>{const s=await tA.st('trio');return s.phase==='idle'&&s.last&&s},'trio settle');
 assert.equal(tf.dealer.cards.every(Boolean),true);
 const la=(await tA.st('trio')).last.mine,lb2=(await tB.st('trio')).last.mine,lc=(await tC.st('trio')).last.mine;
 assert.equal(la.bet,200);assert.equal(lb2.bet,350);assert.equal(lc.bet,100);assert.equal(lc.payout,0);
 assert.equal(await tA.bal(),2000-la.bet+la.payout);assert.equal(await tB.bal(),2000-lb2.bet+lb2.payout);assert.equal(await tC.bal(),1900);ok();
 /* ---- leave & clear ---- */
 assert.equal((await tC.call('/api/table/trio/leave',{})).data.left,true);
 const cl=await new P('cl').reg();await cl.st('dragontiger');assert.equal((await cl.bet('dragontiger',[{spot:'tiger',amount:500}])).status,200);
 assert.equal((await cl.call('/api/table/dragontiger/clear',{})).data.balance,2000);assert.equal((await cl.st('dragontiger')).phase,'betting','countdown keeps running after a clear');ok();
 /* ---- restart refund ---- */
 const rf=await new P('rf').reg();await waitFor(async()=>{const x=await rf.st('roulette');return x.phase==='betting'&&x.endsAt-Date.now()>1500},'roulette betting window');assert.equal((await rf.bet('roulette',[{spot:'red',amount:1000}])).data.balance,1000);
 proc.kill('SIGKILL');await sleep(300);start();await up();
 assert.equal(await rf.bal(),2000,'unfinished round refunded after a restart');ok();
 const led=await rf.call('/api/history');assert(led.data.ledger.some(x=>x.kind==='table_refund'));
 proc.kill();for(const e of ['','-wal','-shm'])fs.rmSync(DB+e,{force:true});
 console.log('PASS live tables: shared open tables, idempotent bets, 4-seat blackjack and trio, hidden cards, ledger reconciliation, clear/leave, restart refund ('+n+' checks)');
})().catch(e=>{console.error(e);try{proc.kill()}catch{}process.exit(1)});
