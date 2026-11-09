/* v15 UI: Refer & Earn tabs with real data, commission withdrawal through the UI, promo pop-ups. Needs admin +923009998877 / AdminTestPassword_1! and SIGNUP_BONUS=2000 */
const {chromium}=require('playwright');const assert=require('assert');const crypto=require('crypto');const Database=require('better-sqlite3');
const BASE=process.env.BASE||'http://localhost:3100',DB=process.env.DB_PATH||'/tmp/vt15.sqlite';const H={'Content-Type':'application/json','X-Velvet-Client':'pilot',Origin:BASE};
async function client(){let cookie='';return async(path,body,key)=>{const r=await fetch(BASE+path,{method:body===undefined?'GET':'POST',headers:{...H,...(cookie?{Cookie:cookie}:{}),...(key?{'X-Request-ID':crypto.randomUUID()}:{})},body:body===undefined?undefined:JSON.stringify(body)});const sc=r.headers.getSetCookie?.()||[];if(sc.length)cookie=sc.map(c=>c.split(';')[0]).join('; ');const j=await r.json().catch(()=>({}));if(!r.ok)throw Object.assign(new Error(j.error||r.status),{status:r.status});return j}}
let checks=0;const ok=(v,m)=>{assert(v,m);checks++};
(async()=>{
  const db=new Database(DB);const ph=()=>'u15'+Math.floor(1000000+Math.random()*8999999)+'@example.com';
  const AD=await client();await AD('/api/login',{phone:'+923009998877',email:'+923009998877',password:'AdminTestPassword_1!'});
  const A=await client(),B=await client(),C=await client();const pwA='AgentPass_123456';const emailA=ph();
  const a=(await A('/api/register',{email:emailA,password:pwA,accepted:true})).user;
  const b=(await B('/api/register',{email:ph(),password:'MemberPass_123456',accepted:true,ref:String(a.uid)})).user;
  const c=(await C('/api/register',{email:ph(),password:'ThirdPass_123456',accepted:true})).user;
  const emailC=db.prepare('SELECT phone FROM users WHERE id=?').get(c.id).phone;
  for(const [X,pw,n] of [[A,pwA,'03111234561'],[B,'MemberPass_123456','03111234562'],[C,'ThirdPass_123456','03111234563']]){await X('/api/txpw/set',{login:pw,password:'tx-pass-77'});await X('/api/accounts/add',{method:'jazzcash',title:'Test User',number:n,cnic:String(Math.floor(Math.random()*9e12)+1e12),txpw:'tx-pass-77'},1)}
  db.prepare("INSERT OR REPLACE INTO settings VALUES('acc_hold_hours','0')").run();db.prepare('UPDATE payment_accounts SET created=1').run();
  await B('/api/wallet/deposit',{amount:2000,reference:'TID-77'},1);await AD('/api/admin/request/resolve',{id:db.prepare('SELECT MAX(id) n FROM payment_requests').get().n,decision:'approve'},1);
  db.prepare('UPDATE users SET wager_target=0 WHERE id=?').run(b.id);for(let i=0;i<4;i++)await B('/api/play',{game:'patti',bet:500},1).catch(()=>{});
  db.prepare('UPDATE users SET commission=20000 WHERE id=?').run(a.id);db.prepare('UPDATE users SET dep_total=4500 WHERE id=?').run(c.id);
  const br=await chromium.launch({args:['--no-sandbox']});const errs=[];
  const open=async(email,pw,vp)=>{const ctx=await br.newContext({viewport:vp,isMobile:true,hasTouch:true});const p=await ctx.newPage();p.on('pageerror',e=>errs.push(String(e)));
    await p.goto(BASE);const r=await p.request.post(BASE+'/api/login',{headers:H,data:{email,phone:email,password:pw}});assert(r.ok(),'login');await p.goto(BASE);await p.waitForSelector('#lobby-l [data-play]',{state:'attached'});await p.waitForTimeout(600);return p};
  let p=await open(emailA,pwA,{width:750,height:290});
  await p.evaluate(()=>goPage('agent'));await p.waitForSelector('.rf-tabs');
  ok((await p.$$('.rf-tabs button')).length===6,'six side tabs');
  ok(/Bet Commission/.test(await p.innerText('.rf-subs')),'bet commission sub tab');
  ok(await p.locator('.rf-tr:not(.rf-th)').count()>=1,'hourly bet commission row');
  await p.click('[data-rfsub=dep]');await p.waitForFunction(()=>document.querySelector('.rf-subs .on')?.textContent==='Deposit Commission');ok(/200/.test(await p.innerText('.rf-body')),'deposit commission 10% of 2000 shown');
  await p.click('[data-rftab=members]');await p.waitForSelector('.rf-chips');ok(await p.locator('.rf-tr:not(.rf-th)').count()===1,'one member row');ok(/2,000/.test(await p.innerText('.rf-body')),'member deposits shown');
  await p.click('[data-rftab=how]');ok(/every/.test(await p.innerText('.rf-body')),'how to earn');
  await p.click('[data-rftab=ranking]');ok(/\(you\)/.test(await p.innerText('.rf-body')),'ranking shows me');
  await p.click('[data-rftab=templates]');ok(/\/r\//.test(await p.innerText('.rf-body')),'template shows link');
  await p.click('[data-rftab=withdraw]');await p.waitForSelector('#rf-go');ok(await p.isDisabled('#rf-go')===false,'withdraw enabled');
  await p.click('[data-rfamt="2000"]');await p.fill('#rf-tx','wrong-pass');await p.click('#rf-go');await p.waitForFunction(()=>document.querySelector('#rf-err').textContent.length>0);ok(true,'wrong tx password rejected');
  await p.fill('#rf-tx','tx-pass-77');await p.click('#rf-go');await p.waitForFunction(()=>/sent/.test(document.querySelector('#toast')?.textContent||''));
  ok(db.prepare("SELECT COUNT(*) n FROM payment_requests WHERE user_id=? AND source='commission'").get(a.id).n===1,'commission request stored');
  await p.waitForSelector('.rf-body .wl-req');ok(/Commission withdrawal/.test(await p.innerText('.rf-body')),'request listed');
  await p.context().close();
  // portrait smoke
  p=await open(emailA,pwA,{width:412,height:860});await p.evaluate(()=>goPage('agent'));await p.waitForSelector('.rf-tabs');ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'portrait no sideways scroll');await p.context().close();
  // promo
  p=await open(emailC,'ThirdPass_123456',{width:750,height:290});
  await p.evaluate(()=>openPromo('scratch'));await p.waitForSelector('.pm-sk[data-c]');ok(await p.locator('.pm-sk[data-c]').count()===2,'two scratch cards (4500/2000)');
  await p.click('.pm-sk[data-c]');await p.waitForFunction(()=>document.querySelector('.pm-sk.open'));ok(true,'scratched');
  await p.waitForTimeout(1500);await p.evaluate(()=>openPromo('cards'));await p.waitForSelector('[data-buy=weekly]');await p.click('[data-buy=weekly]');await p.waitForSelector('[data-cl]');ok(/STARTS TOMORROW/.test(await p.innerText('.pm-plan.weekly')),'weekly card bought');
  await p.evaluate(()=>openPromo('bonus'));await p.waitForSelector('.pm-task');ok(await p.locator('.pm-task').count()===4,'four tasks');
  await p.evaluate(()=>openProfilePopup());await p.waitForSelector('.pm-prof');ok(/4,500/.test(await p.innerText('.pm-prof')),'profile shows deposited');
  await br.close();console.log('checks',checks,'errors',errs.length);errs.forEach(e=>console.log(' ERR',e.slice(0,200)));if(errs.length)process.exit(1);console.log('v15 UI OK');
})().catch(e=>{console.error('FAIL',e);process.exit(1)});
