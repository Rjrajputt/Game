/* v9 admin check: withdrawal card shows player + amount + account, settings, agents tab, tx-password reset.
   Run: DB_PATH=/tmp/vt11.sqlite NODE_PATH=.../pwtest/node_modules BASE=http://localhost:3100 node tests/v9-admin.cjs
   (create the admin first: DB_PATH=... node manage.js admin +923009998877 AdminTestPassword_1!) */
const {chromium}=require('playwright');const assert=require('assert');const crypto=require('crypto');
const Database=require('better-sqlite3');
const BASE=process.env.BASE||'http://localhost:3100',DB=process.env.DB_PATH||'/tmp/vt11.sqlite';
const H={'Content-Type':'application/json','X-Velvet-Client':'pilot',Origin:BASE};
async function client(){let cookie='';return async(path,body,key)=>{const r=await fetch(BASE+path,{method:body===undefined?'GET':'POST',headers:{...H,...(cookie?{Cookie:cookie}:{}),...(key?{'X-Request-ID':crypto.randomUUID()}:{})},body:body===undefined?undefined:JSON.stringify(body)});const sc=r.headers.getSetCookie?.()||[];if(sc.length)cookie=sc.map(c=>c.split(';')[0]).join('; ');const j=await r.json().catch(()=>({}));if(!r.ok)throw Object.assign(new Error(j.error||r.status),{status:r.status});return j}}
(async()=>{
  const ph=()=>'agent'+Math.floor(1000000+Math.random()*8999999)+'@example.com';
  const A=await client(),B=await client();
  const a=(await A('/api/register',{email:ph(),password:'AgentPass_123456',accepted:true})).user;
  const b=(await B('/api/register',{email:ph(),password:'MemberPass_123456',accepted:true,ref:String(a.uid)})).user;
  await B('/api/txpw/set',{login:'MemberPass_123456',password:'tx-pass-77'});
  await B('/api/accounts/add',{method:'jazzcash',title:'Member Test',number:'03111234567',cnic:String(Math.floor(Math.random()*9e12)+1e12),txpw:'tx-pass-77'},1);
  const db=new Database(DB);db.prepare('UPDATE users SET wager_target=0 WHERE id=?').run(b.id);db.prepare("INSERT OR REPLACE INTO settings VALUES('acc_hold_hours','0')").run();
  await B('/api/wallet/deposit',{amount:1000,reference:'TID-9988'},1);
  db.prepare("UPDATE users SET balance=5000 WHERE id=?").run(b.id);
  const acc=(await B('/api/wallet')).accounts[0];
  try{await B("/api/wallet/withdraw",{amount:3000,accountId:acc.id,txpw:"tx-pass-77"},1)}catch(e){console.log("WD ERR",e.message);throw e}
  const br=await chromium.launch({args:['--no-sandbox']});const p=await(await br.newContext({viewport:{width:1100,height:900}})).newPage();const errs=[];p.on('pageerror',e=>errs.push(String(e)));
  await p.goto(BASE+'/admin');await p.fill('#a-phone','+923009998877');await p.fill('#a-pass','AdminTestPassword_1!');await p.click('#login-form button[type=submit], #login-form button');
  await p.waitForSelector('#shell:not(.hidden)');await p.waitForTimeout(800);
  await p.click('[data-tab=requests]');await p.waitForSelector('#rq-list .rq-pay');
  const card=await p.textContent('#rq-list');
  assert(/requested\s*3,000 VC/.test(card),'card says requested 3,000');assert(/JazzCash/.test(card)&&/Member Test/.test(card)&&/03111234567/.test(card),'card shows account');
  await p.screenshot({path:'/home/user/pwtest/shots/v9-admin-req.png'});
  // settings
  assert.equal(await p.inputValue('#ws-wopt'),'500, 1000, 2000, 3000, 5000');
  await p.fill('#ws-refp','12');await p.fill('#ws-share','https://example.trycloudflare.com');await p.click('#ws-form button');await p.waitForTimeout(700);
  assert.equal((await (await fetch(BASE+'/r/'+a.uid,{redirect:'manual'})).status),302);
  // approve deposit => commission
  const dep=p.locator('#rq-list .rq',{hasText:'DEPOSIT'}).first();await dep.locator('[data-ap]').click();await p.waitForSelector('#dlg [data-yes]');await p.click('#dlg [data-yes]');await p.waitForTimeout(900);
  const ag=await A('/api/agent');assert.equal(ag.stored,120,'12% of 1000 stored as commission');assert.equal(ag.valid,1);
  assert.match(ag.shareUrl,/example/);
  // agents tab
  await p.click('[data-tab=agents]');await p.waitForSelector('#tab-agents [data-ag]');await p.click(`#tab-agents [data-ag="${a.uid}"]`);await p.waitForSelector('#dlg .plus');await p.click('#dlg [data-no]');
  // tx reset
  await p.click('[data-tab=players]');await p.waitForTimeout(600);await p.fill('#pq',String(b.uid));await p.waitForTimeout(600);await p.click('#tab-players tbody tr, #tab-players .prow, #tab-players [data-id]');
  await p.waitForSelector('#d-tx');await p.click('#d-tx');await p.waitForSelector('#dlg [data-yes]');await p.click('#dlg [data-yes]');await p.waitForTimeout(800);
  assert.equal((await B('/api/wallet')).hasTx,false,'transaction password cleared');
  // restore settings
  console.log('errors',errs);assert.equal(errs.length,0);await br.close();console.log('v9 admin PASS');
})().catch(e=>{console.error(e);process.exit(1)});
