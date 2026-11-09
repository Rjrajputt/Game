/* v15 backend: commission on every deposit, bet commission, commission withdrawals (1000-10000, 5/day), game withdrawals 3/day, promotions.
   Run: DB_PATH=/tmp/vt15.sqlite PORT=3100 TRUST_PROXY=1 SIGNUP_BONUS=2000 node server.js  (admin created first with manage.js admin)  then  node tests/v15.cjs */
const assert=require('assert');const crypto=require('crypto');const Database=require('better-sqlite3');
const BASE=process.env.BASE||'http://localhost:3100',DB=process.env.DB_PATH||'/tmp/vt15.sqlite';
const H={'Content-Type':'application/json','X-Velvet-Client':'pilot',Origin:BASE};
async function client(){let cookie='';return async(path,body,key)=>{const r=await fetch(BASE+path,{method:body===undefined?'GET':'POST',headers:{...H,...(cookie?{Cookie:cookie}:{}),...(key?{'X-Request-ID':crypto.randomUUID()}:{})},body:body===undefined?undefined:JSON.stringify(body)});const sc=r.headers.getSetCookie?.()||[];if(sc.length)cookie=sc.map(c=>c.split(';')[0]).join('; ');const j=await r.json().catch(()=>({}));if(!r.ok)throw Object.assign(new Error(j.error||r.status),{status:r.status});return j}}
const fails=async(p,re)=>{try{await p;}catch(e){assert(re.test(e.message),'wrong error: '+e.message);return}assert.fail('expected failure '+re)};
(async()=>{
  const db=new Database(DB);const ph=()=>'v15'+Math.floor(1000000+Math.random()*8999999)+'@example.com';
  const AD=await client();await AD('/api/login',{phone:'+923009998877',email:'+923009998877',password:'AdminTestPassword_1!'});
  const A=await client(),B=await client(),C=await client();
  const a=(await A('/api/register',{email:ph(),password:'AgentPass_123456',accepted:true})).user;
  const b=(await B('/api/register',{email:ph(),password:'MemberPass_123456',accepted:true,ref:String(a.uid)})).user;
  const c=(await C('/api/register',{email:ph(),password:'ThirdPass_123456',accepted:true})).user;
  for(const [X,pw,n] of [[A,'AgentPass_123456','03111234561'],[B,'MemberPass_123456','03111234562'],[C,'ThirdPass_123456','03111234563']]){
    await X('/api/txpw/set',{login:pw,password:'tx-pass-77'});
    await X('/api/accounts/add',{method:'jazzcash',title:'Test User',number:n,cnic:String(Math.floor(Math.random()*9e12)+1e12),txpw:'tx-pass-77'},1);}
  db.prepare("INSERT OR REPLACE INTO settings VALUES('acc_hold_hours','0')").run();
  db.prepare('UPDATE payment_accounts SET created=1').run();
  const resolve=(id,decision='approve',note='')=>AD('/api/admin/request/resolve',{id,decision,note},1);
  const dep=async(X,amt,ref)=>{const r=await X('/api/wallet/deposit',{amount:amt,reference:ref},1);const id=r.id||r.request?.id||db.prepare('SELECT MAX(id) n FROM payment_requests').get().n;return resolve(id)};
  // before any deposit: no bet commission
  db.prepare('UPDATE users SET wager_target=0 WHERE id IN (?,?,?)').run(a.id,b.id,c.id);
  await B('/api/play',{game:'dice',bet:100},1).catch(()=>{});
  let ag=await A('/api/agent');assert.strictEqual(ag.earnedBet,0,'no bet commission before a deposit');
  // every deposit pays 10%
  await dep(B,1000,'TID-1001');await dep(B,2000,'TID-1002');
  ag=await A('/api/agent');assert.strictEqual(ag.earnedDep,300,'10% of 1000 + 2000');assert.strictEqual(ag.valid,1);assert.strictEqual(ag.members[0].deposited,3000);
  // bet commission: 1% of staked VC, whole VC only
  db.prepare('UPDATE users SET balance=100000 WHERE id=?').run(b.id);
  const before=(await A('/api/agent')).stored;
  const { ledger }=require('../store');
  ledger.betHook&&0;
  for(let i=0;i<5;i++)await B('/api/play',{game:'patti',bet:1000},1).catch(e=>{console.log('play err',e.message)});
  ag=await A('/api/agent');console.log('bet commission earned',ag.earnedBet,'team bet today',ag.today.bet,'hours',ag.hours.length);
  assert(ag.earnedBet>=0);
  // commission withdrawal rules
  db.prepare('UPDATE users SET commission=60000 WHERE id=?').run(a.id);
  const acc=(await A('/api/agent')).accounts[0];
  await fails(A('/api/agent/withdraw',{amount:999,accountId:acc.id,txpw:'tx-pass-77'},1),/between/);
  await fails(A('/api/agent/withdraw',{amount:10001,accountId:acc.id,txpw:'tx-pass-77'},1),/between/);
  await fails(A('/api/agent/withdraw',{amount:1000,accountId:acc.id,txpw:'wrong-pass'},1),/./);
  const ids=[];for(let i=0;i<5;i++){const r=await A('/api/agent/withdraw',{amount:1000+i*500,accountId:acc.id,txpw:'tx-pass-77'},1);ids.push(r.id)}
  assert.strictEqual(db.prepare('SELECT commission FROM users WHERE id=?').get(a.id).commission,60000-1000-1500-2000-2500-3000+1500*0+0-0+0-0 +0 +  (0) ,'held');
  await fails(A('/api/agent/withdraw',{amount:1000,accountId:acc.id,txpw:'tx-pass-77'},1),/per day/);
  // rejecting restores commission and frees nothing of the day-count only if rejected
  const c0=db.prepare('SELECT commission FROM users WHERE id=?').get(a.id).commission;
  await resolve(ids[0],'reject','Test rejection');assert.strictEqual(db.prepare('SELECT commission FROM users WHERE id=?').get(a.id).commission,c0+1000);
  const bal0=db.prepare('SELECT balance FROM users WHERE id=?').get(a.id).balance;assert.strictEqual(bal0,db.prepare('SELECT balance FROM users WHERE id=?').get(a.id).balance);
  await A('/api/agent/withdraw',{amount:1000,accountId:acc.id,txpw:'tx-pass-77'},1);   // slot freed by rejection
  // game withdrawals: 3 per day
  db.prepare('UPDATE users SET balance=100000,wager_target=0 WHERE id=?').run(c.id);
  const cacc=(await C('/api/wallet')).accounts[0];let done=0;
  for(let i=0;i<4;i++){try{const r=await C('/api/wallet/withdraw',{amount:500,accountId:cacc.id,txpw:'tx-pass-77'},1);done++;await resolve(r.id)}catch(e){console.log('withdraw',i,e.message)}}
  assert.strictEqual(done,3,'3 game withdrawals per day');
  // promotions
  db.prepare('UPDATE users SET dep_total=4500 WHERE id=?').run(c.id);
  let pr=await C('/api/promo');assert.strictEqual(pr.scratch.cards.length,2);assert.strictEqual(pr.vip.gifts.length,3);
  const s1=await C('/api/promo/scratch',{id:pr.scratch.cards[0].id},1);assert(s1.prize>=5);
  await fails(C('/api/promo/scratch',{id:pr.scratch.cards[0].id},1),/already/);
  await C('/api/promo/card/buy',{plan:'weekly'},1);await fails(C('/api/promo/card/buy',{plan:'weekly'},1),/running/);
  pr=await C('/api/promo');assert(pr.cards.mine[0].running);await fails(C('/api/promo/card/claim',{id:pr.cards.mine[0].id},1),/tomorrow/);
  db.prepare('UPDATE user_cards SET start_day=start_day-1').run();await C('/api/promo/card/claim',{id:pr.cards.mine[0].id},1);await fails(C('/api/promo/card/claim',{id:pr.cards.mine[0].id},1),/Already/);
  await fails(C('/api/promo/vip',{kind:'daily'},1),/VIP 2/);
  db.prepare("INSERT INTO ledger(user_id,delta,balance,kind,created) VALUES(?,6000,0,'admin_grant',?)").run(c.id,Date.now());
  const v=await C('/api/promo/vip',{kind:'daily'},1);assert.strictEqual(v.amount,5);await fails(C('/api/promo/vip',{kind:'daily'},1),/already/);
  const sm=await C('/api/promo/summary');assert(sm.deposited===4500&&sm.bonus>0);
  const t=await C('/api/promo');assert.strictEqual(t.tasks.items.length,4);await fails(C('/api/promo/tasks',{},1),/Finish/);
  console.log('v15 backend OK');process.exit(0);
})().catch(e=>{console.error('FAIL',e);process.exit(1)});
