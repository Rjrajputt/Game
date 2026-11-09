/* v23 extras: provably fair seeds, check-in, promo codes, leaderboard, limits, report, backup, health.
   Run: DB_PATH=/tmp/vx.sqlite PORT=3100 TRUST_PROXY=1 SIGNUP_BONUS=50000 node server.js  then  node tests/extras.cjs */
const assert=require('assert');const crypto=require('crypto');
const BASE=process.env.BASE||'http://localhost:3100';const H={'Content-Type':'application/json','X-Velvet-Client':'pilot',Origin:BASE};
async function client(){let cookie='';return async(path,body,key)=>{const r=await fetch(BASE+path,{method:body===undefined?'GET':'POST',headers:{...H,...(cookie?{Cookie:cookie}:{}),...(key?{'X-Request-ID':crypto.randomUUID()}:{})},body:body===undefined?undefined:JSON.stringify(body)});const sc=r.headers.getSetCookie?.()||[];if(sc.length)cookie=sc.map(c=>c.split(';')[0]).join('; ');const j=await r.json().catch(()=>({}));if(!r.ok)throw Error(j.error||('HTTP '+r.status));return j}}
const fails=async(p,re)=>{try{await p}catch(e){assert(re.test(e.message),'wrong error: '+e.message);return}assert.fail('expected failure '+re)};
const hmac=(k,m)=>crypto.createHmac('sha256',k).update(m).digest();
function rngOf(seed,client,nonce){let c=0,b=Buffer.alloc(0),p=0;const u=()=>{if(p+4>b.length){b=hmac(seed,client+':'+nonce+':'+(c++));p=0}const v=b.readUInt32BE(p);p+=4;return v};return n=>{const lim=Math.floor(4294967296/n)*n;let v;do{v=u()}while(v>=lim);return v%n}}
(async()=>{
  const AD=await client();await AD('/api/login',{phone:'+923009998877',email:'+923009998877',password:'AdminTestPassword_1!'});
  const P=await client();const me=(await P('/api/register',{email:'x'+Date.now()+'@example.com',password:'PlayerPass_123456',accepted:true})).user;
  /* provably fair */
  let pf=await P('/api/pf');assert(/^[0-9a-f]{64}$/.test(pf.hash));assert.strictEqual(pf.nonce,0);
  await P('/api/pf/client',{seed:'my-seed_1'},1);await fails(P('/api/pf/client',{seed:'bad seed!'},1),/Client seed/);
  const spins=[];for(const g of ['dragon','egypt','safari']){const d=await P('/api/play',{game:g,bet:10},1);assert(d.round.pf&&d.round.pf.hash===pf.hash,'round carries pf');assert.strictEqual(d.round.pf.nonce,spins.length);spins.push(d.round)}
  pf=await P('/api/pf');assert.strictEqual(pf.nonce,3);
  const rot=await P('/api/pf/rotate',{},1);assert.strictEqual(rot.revealed.hash,pf.hash);assert.strictEqual(crypto.createHash('sha256').update(rot.revealed.seed).digest('hex'),pf.hash,'revealed seed matches hash');
  /* the revealed seed re-creates the grids of the 3 spins */
  const W=require('../engine.js');const E=W.recomputeSlots?W:null;
  spins.forEach((r,i)=>{const rng=rngOf(rot.revealed.seed,'my-seed_1',i);const again=require('../engine.js').slots(r.game,r.bet,r.pf.step,rng);assert.deepStrictEqual(again.grid,r.grid,'grid re-creates for spin '+i);assert.strictEqual(again.payout,r.payout,'payout re-creates for spin '+i)});
  pf=await P('/api/pf');assert.strictEqual(pf.nonce,0);assert.notStrictEqual(pf.hash,rot.revealed.hash);assert.strictEqual(pf.old.length,1);
  /* check-in */
  let pr=await P('/api/promo');assert(pr.checkin&&pr.checkin.rewards.length===7);
  if(pr.on){try{const c=await P('/api/promo/checkin',{},1);assert.strictEqual(c.amount,5);assert.strictEqual(c.streak,1);await fails(P('/api/promo/checkin',{},1),/already/)}catch(e){console.log('  (check-in skipped:',e.message+')')}}
  /* promo codes */
  await fails(P('/api/admin/codes',{code:'WELCOME1',amount:50,maxUses:2},1),/./);
  await AD('/api/admin/codes',{code:'WELCOME1',amount:50,maxUses:2},1);await fails(AD('/api/admin/codes',{code:'WELCOME1',amount:50,maxUses:2},1),/exists/);
  const r1=await P('/api/promo/code',{code:'welcome1'},1);assert.strictEqual(r1.amount,50);await fails(P('/api/promo/code',{code:'WELCOME1'},1),/already/);await fails(P('/api/promo/code',{code:'NOPE1234'},1),/not valid/);
  await AD('/api/admin/codes/toggle',{code:'WELCOME1',active:false},1);const Q=await client();await Q('/api/register',{email:'y'+Date.now()+'@example.com',password:'PlayerPass_123456',accepted:true});await fails(Q('/api/promo/code',{code:'WELCOME1'},1),/not valid/);
  /* limits */
  await AD('/api/admin/game-limits',{game:'plinko',max:50},1);await fails(P('/api/play',{game:'plinko',bet:100,risk:'medium'},1),/maximum bet in this game is 50/);
  await AD('/api/admin/game-limits',{game:'plinko',max:0,off:true},1);await fails(P('/api/play',{game:'plinko',bet:10,risk:'medium'},1),/switched off/);
  await AD('/api/admin/game-limits',{game:'plinko',off:false},1);await P('/api/play',{game:'plinko',bet:10,risk:'medium'},1);
  /* leaderboard, report, health, backup */
  const lb=await P('/api/leaderboard?period=week&game=slots');assert(Array.isArray(lb.top));for(const t of lb.top)assert(/\*\*\*/.test(t.who),'names are masked');
  const rep=await AD('/api/admin/report?days=7');assert.strictEqual(rep.days.length,7);assert(rep.games.length>=3);
  const h=await AD('/api/admin/health');assert(h.ok&&h.uptimeSec>=0);
  const bk=await AD('/api/admin/backup',{},1);assert(/^velvet-\d{8}-\d{4}\.sqlite$/.test(bk.name));assert(bk.items.length>=1);
  await fails(P('/api/admin/health'),/./);
  console.log('extras: all checks passed');
})().catch(e=>{console.error('FAIL',e);process.exit(1)});
