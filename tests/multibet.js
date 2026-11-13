'use strict';
process.env.ALLOW_BROWSER='1';
/* Live-table tests: shared rounds, seats, settlement, idempotency, refunds on restart. */
const {spawn}=require('node:child_process'),assert=require('node:assert/strict'),fs=require('fs'),os=require('os'),path=require('path'),crypto=require('crypto');
const PORT=3300+Math.floor(Math.random()*400),BASE='http://127.0.0.1:'+PORT,DB=path.join(os.tmpdir(),'vt-mb-'+process.pid+'.sqlite');
for(const e of ['','-wal','-shm'])fs.rmSync(DB+e,{force:true});
let proc;const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function start(){proc=spawn(process.execPath,['server.js'],{cwd:path.join(__dirname,'..'),env:{...process.env,PORT:String(PORT),DB_PATH:DB,TABLE_SPEED:'6',TRUST_PROXY:'1',ALLOW_PHONE_SIGNUP:'1',SIGNUP_BONUS:'9000000',API_RATE_LIMIT:'100000',NO_BACKUP:'1',REQUIRE_DEPOSIT:'0'},stdio:['ignore','pipe','pipe']});proc.stderr.on('data',d=>process.stderr.write(d))}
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
 const a=await new P('a').reg();
 const play=(game,body)=>a.call('/api/play',{game,...body},crypto.randomUUID());
 const bacM={player:2,banker:1.95,tie:9,ppair:12,bpair:12};
 const pair=h=>h[0].r===h[1].r;
 let checks=0,sawPair=false,sawTie=false;
 for(let i=0;i<150;i++){
  const bets=[{pick:'player',amount:50},{pick:'banker',amount:100},{pick:'tie',amount:10},{pick:'ppair',amount:10},{pick:'bpair',amount:20}];
  const total=190,b0=await a.bal();
  const r=await play('baccarat',{bet:total,bets});assert.equal(r.status,200,JSON.stringify(r.data));
  const s=r.data.round,pay=r.data.round.payout;
  let exp=0;for(const x of bets){let m=0;if(x.pick==='ppair')m=pair(s.player.slice(0,2))?12:0;else if(x.pick==='bpair')m=pair(s.banker.slice(0,2))?12:0;else if(s.outcome===x.pick)m=bacM[x.pick];else if(s.outcome==='tie'&&(x.pick==='player'||x.pick==='banker'))m=1;exp+=Math.round(x.amount*m*100)/100}
  assert.ok(Math.abs(pay-exp)<=bets.length,'baccarat payout '+pay+' vs '+exp);
  assert.equal(await a.bal(),b0-total+pay);checks++;if(pair(s.player.slice(0,2)))sawPair=true;if(s.outcome==='tie')sawTie=true;
 }
 console.log('baccarat multi-bet ok',checks,{sawPair,sawTie});
 /* rejects */
 {const b0=await a.bal();const r=await play('baccarat',{bet:100,bets:[{pick:'player',amount:50}]});assert.equal(r.status,200);assert.equal(r.data.round.bet,50,'server charges the sum of the stakes, not the client bet');assert.equal(await a.bal(),b0-50+r.data.round.payout)}
 assert.equal((await play('baccarat',{bet:100,bets:[{pick:'player',amount:50},{pick:'player',amount:50}]})).status,400,'duplicate zone');
 assert.equal((await play('baccarat',{bet:100,bets:[{pick:'zzz',amount:100}]})).status,400);
 assert.equal((await play('baccarat',{bet:50,bets:[{pick:'player',amount:-50},{pick:'banker',amount:100}]})).status,400);
 /* legacy single bet shape still works */
 let L=await play('baccarat',{bet:100,pick:'banker'});assert.equal(L.status,200,JSON.stringify(L.data));
 L=await play('sicbo',{bet:100,type:'big'});assert.equal(L.status,200,JSON.stringify(L.data));
 /* sic bo */
 const pay=(type,v,d)=>{const s=d[0]+d[1]+d[2],t=d[0]===d[1]&&d[1]===d[2];const T={4:61,5:31,6:18,7:13,8:9,9:7,10:7,11:7,12:7,13:9,14:13,15:18,16:31,17:61};
  if(type==='big')return !t&&s>=11?2:0;if(type==='small')return !t&&s<=10?2:0;if(type==='odd')return !t&&s%2?2:0;if(type==='even')return !t&&s%2===0?2:0;
  if(type==='number'){const c=d.filter(x=>x===v).length;return c?1+c:0}if(type==='total')return s===v?T[v]:0;if(type==='triple')return t?31:0;
  if(type==='trip')return t&&d[0]===v?181:0;if(type==='double')return d.filter(x=>x===v).length>=2?11:0;if(type==='combo')return d.includes(Math.floor(v/10))&&d.includes(v%10)?6:0;return 0};
 let tr=0,dbl=0;
 for(let i=0;i<300;i++){
  const bets=[{type:'big',amount:100},{type:'odd',amount:50},{type:'triple',amount:10},{type:'trip',value:3,amount:10},{type:'double',value:4,amount:20},{type:'combo',value:25,amount:30},{type:'number',value:6,amount:10},{type:'total',value:9,amount:10}];
  const total=bets.reduce((x,y)=>x+y.amount,0),b0=await a.bal();
  const r=await play('sicbo',{bet:total,bets});assert.equal(r.status,200,JSON.stringify(r.data));
  const s=r.data.round;let exp=0;for(const x of bets)exp+=Math.round(x.amount*pay(x.type,x.value,s.dice)*100)/100;
  assert.ok(Math.abs(r.data.round.payout-exp)<=bets.length,'sicbo payout '+r.data.round.payout+' vs '+exp+' '+s.dice);
  assert.equal(await a.bal(),b0-total+r.data.round.payout);if(s.triple)tr++;if(pay('double',4,s.dice))dbl++;
 }
 console.log('sicbo multi-bet ok 300',{triples:tr,doubles4:dbl});
 assert.equal((await play('sicbo',{bet:100,bets:[{type:'combo',value:33,amount:100}]})).status,400,'combo needs two different dice');
 assert.equal((await play('sicbo',{bet:100,bets:[{type:'combo',value:21,amount:100}]})).status,400,'combo low<high');
 assert.equal((await play('sicbo',{bet:100,bets:[{type:'trip',value:7,amount:100}]})).status,400);
 assert.equal((await play('sicbo',{bet:100,bets:[{type:'big',amount:5}]})).status,400,'stake below 10');
 assert.equal((await play('sicbo',{bet:100,bets:[{type:'big',amount:10000},{type:'small',amount:10000},{type:'odd',amount:10000},{type:'even',amount:10000},{type:'triple',amount:10000},{type:'trip',value:1,amount:10000}]})).status,400,'table limit 50,000');

 /* crash auto cash-out */
 assert.equal((await play('crash',{bet:100,auto:0.5})).status,400);assert.equal((await play('crash',{bet:100,auto:30})).status,400);assert.equal((await play('crash',{bet:100,auto:'x'})).status,400);
 let cw=0,cl=0;
 for(let i=0;i<8;i++){const r=await play('crash',{bet:100,auto:1.5});assert.equal(r.status,200,JSON.stringify(r.data));const id=r.data.round.id;await sleep(2400);const g=await a.call('/api/round/'+id);assert.equal(g.data.round.status,'done');const p=g.data.round.payout;assert.ok(p===0||p===150,'auto payout '+p);if(p)cw++;else cl++}
 console.log('crash auto cash-out ok',{cw,cl});assert.ok(cw>0);
 console.log('PASS');proc.kill();process.exit(0);
})().catch(e=>{console.error(e);proc&&proc.kill();process.exit(1)});
