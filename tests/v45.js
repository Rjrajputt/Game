'use strict';
process.env.REQUIRE_BINDING=process.env.REQUIRE_BINDING||'1';
/* v45: phone OTP with growing delay, Refer & Earn account, two-level bet commission, no deposit commission,
   withdrawal holds / freezes / pause, new default limits. Run: node tests/v45.js */
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),{spawn,spawnSync}=require('child_process'),{randomUUID}=require('crypto'),Database=require('better-sqlite3');
const root=path.resolve(__dirname,'..'),file=path.join(root,'.cache','v45.sqlite');fs.mkdirSync(path.dirname(file),{recursive:true});for(const x of [file,file+'-wal',file+'-shm'])try{fs.unlinkSync(x)}catch{}
const PORT=3145,env={...process.env,PORT:String(PORT),TRUST_PROXY:'0',NODE_ENV:'test',ALLOW_BROWSER:'1',SIGNUP_BONUS:'200000',ALLOW_PHONE_SIGNUP:'1',REQUIRE_DEPOSIT:'0',DB_PATH:file,API_RATE_LIMIT:'100000',NO_BACKUP:'1'};
assert.equal(spawnSync(process.execPath,['manage.js','admin','+923000000001','TestAdminPassword_42!'],{cwd:root,env,encoding:'utf8'}).status,0);
const cookies={};let checks=0;const ok=(v,m)=>{assert(v,m);checks++};
async function api(p,body,who='a',key=randomUUID()){const r=await fetch('http://127.0.0.1:'+PORT+p,{method:body?'POST':'GET',headers:{...(cookies[who]?{Cookie:cookies[who]}:{}),...(body?{'Content-Type':'application/json','X-Velvet-Client':'pilot','X-Request-ID':key}:{})},body:body?JSON.stringify(body):undefined});const sc=r.headers.get('set-cookie');if(sc)cookies[who]=sc.split(';')[0];let j={};try{j=await r.json()}catch{}return {status:r.status,...j}}
let server,db;
(async()=>{
  server=spawn(process.execPath,['server.js'],{cwd:root,env,stdio:['ignore','pipe','pipe']});server.stderr.on('data',b=>process.stderr.write(b));
  await new Promise((res,rej)=>{server.stdout.on('data',b=>{if(b.toString().includes('listening'))res()});server.on('exit',c=>rej(Error('server exit '+c)))});
  db=new Database(file);
  try{
    const PW='PlayerPassword_42!';
    let d=await api('/api/register',{phone:'03001110001',password:PW,accepted:true},'a');ok(d.status===201,'register A');const A=d.user;
    d=await api('/api/register',{phone:'03001110002',password:PW,accepted:true,ref:String(A.uid)},'b');ok(d.status===201,'register B');const B=d.user;
    d=await api('/api/register',{phone:'03001110003',password:PW,accepted:true,ref:String(B.uid)},'c');ok(d.status===201,'register C');const C=d.user;
    db.prepare('UPDATE users SET dep_total=1000 WHERE id IN (?,?)').run(B.id,C.id);
    db.prepare("INSERT INTO settings VALUES('acc_hold_hours','0') ON CONFLICT(key) DO UPDATE SET value='0'").run();
    /* defaults */
    d=await api('/api/wallet',null,'a');ok(d.config.wd_options.join()==='100,300,500,1000,2000,5000,10000,50000','new game withdrawal amounts');
    ok(d.limits.wd.daily===3&&d.limits.cwd.min===1000&&d.limits.cwd.max===10000&&d.limits.cwd.daily===5,'new daily limits');
    /* gate */
    d=await api('/api/agent',null,'a');ok(d.gate.joined===false&&d.gate.verified===false&&d.rates.l1===0.18&&d.rates.l2===0.06,'agent starts un-joined, rates 0.18/0.06');
    d=await api('/api/agent/join',{},'a');ok(d.status===403,'cannot join without a verified phone');
    d=await api('/api/agent/withdraw',{amount:1000,accountId:1,txpw:'x'},'a');ok(d.status!==200,'cannot withdraw commission before joining');
    /* OTP */
    d=await api('/api/phone/send',{phone:'12345'},'a');ok(d.status===400,'bad number rejected');
    d=await api('/api/phone/send',{phone:'03009998881'},'a');ok(d.status===200&&d.sent===true&&d.resendIn>=55&&d.resendIn<=60&&d.byAdmin===true,'first code, 1 minute wait');
    let row=db.prepare('SELECT * FROM sms_codes WHERE user_id=?').get(A.id);ok(/^\d{6}$/.test(row.visible),'admin can see the code');const code=row.visible;
    d=await api('/api/phone/send',{},'a');ok(d.status===200&&d.sent===false&&d.resendIn>0,'resend blocked during the wait');
    const wrong=code==='000000'?'111111':'000000';
    for(let i=0;i<5;i++){d=await api('/api/phone/confirm',{code:wrong},'a');ok(d.status===400,'wrong code '+i)}
    d=await api('/api/phone/confirm',{code},'a');ok(d.status===429,'5 wrong guesses lock the code, even the right one');
    /* growing delay: 2nd send waits 2 min, then 5, 10, 30, 60, 60 */
    const seq=[];for(const n of [1,2,3,4,5,6,7,9]){db.prepare("INSERT INTO sms_throttle(k,sends,last) VALUES('u:'||?,?,?) ON CONFLICT(k) DO UPDATE SET sends=excluded.sends,last=excluded.last").run(String(A.id),n,Date.now());db.prepare("DELETE FROM sms_throttle WHERE k LIKE 'm:%'").run();d=await api('/api/phone/send',{},'a');seq.push(d.resendIn)}
    ok(seq.every((x,i)=>Math.abs(x-[60,120,300,600,1800,3600,3600,3600][i])<=2),'delay schedule 1,2,5,10,30,60,60 min: '+seq.join());
    db.prepare("UPDATE sms_throttle SET last=? WHERE k LIKE 'u:%'").run(Date.now()-25*3600000);db.prepare("DELETE FROM sms_throttle WHERE k LIKE 'm:%'").run();
    d=await api('/api/phone/send',{},'a');ok(d.sent===true&&d.resendIn<=60,'counter resets after 24 hours');
    const c2=db.prepare('SELECT visible FROM sms_codes WHERE user_id=?').get(A.id).visible;
    d=await api('/api/phone/confirm',{code:c2},'a');ok(d.status===200&&d.verified===true,'right code verifies');
    d=await api('/api/phone/send',{phone:'03009998881'},'b');ok(d.status===409,'a verified number cannot be used twice');
    d=await api('/api/agent/join',{},'a');ok(d.status===200&&d.joined===true,'join Refer & Earn');
    d=await api('/api/agent',null,'a');ok(d.gate.joined&&d.gate.verified,'gate open');
    /* two-level bet commission */
    const bet=async who=>{for(let i=0;i<50;i++){const r=await api('/api/play',{game:'coin',bet:500,pick:'tails'},who);ok(r.status===200,'bet ok '+who+' '+JSON.stringify(r).slice(0,100))}};
    await bet('b');
    let a=db.prepare('SELECT commission,commission_micro FROM users WHERE id=?').get(A.id);ok(a.commission*10000+a.commission_micro===25000*18,'A earns L1 0.18% of B bets: '+a.commission+'.'+a.commission_micro);
    await bet('c');
    a=db.prepare('SELECT commission,commission_micro FROM users WHERE id=?').get(A.id);ok(a.commission*10000+a.commission_micro===25000*18+25000*6,'A earns L2 0.06% of C bets');
    const b=db.prepare('SELECT commission,commission_micro FROM users WHERE id=?').get(B.id);ok(b.commission*10000+b.commission_micro===25000*18,'B earns L1 on C');
    d=await api('/api/agent',null,'a');ok(d.members.length===1&&d.agents.length===1&&d.agents[0].total===1&&d.today.bet===50000&&d.hours[0].com2>=14,'members, agents and hourly L2 split');
    ok(d.ranking[0].me===true&&/\*\*/.test(d.ranking[0].code),'ranking masks codes');
    /* no deposit commission */
    db.prepare("INSERT INTO payment_requests(user_id,kind,amount,details,status,created) VALUES(?, 'deposit',5000,'ref','pending',?)").run(B.id,Date.now());
    const before=db.prepare('SELECT commission FROM users WHERE id=?').get(A.id).commission;
    const rid=db.prepare("SELECT id FROM payment_requests WHERE kind='deposit' ORDER BY id DESC").get().id;
    d=await api('/api/login',{phone:'+923000000001',password:'TestAdminPassword_42!'},'adm');ok(d.status===200,'admin login');
    d=await api('/api/admin/request/resolve',{id:rid,decision:'approve',note:''},'adm');ok(d.status===200&&d.reward===0,'deposit approved without commission');
    ok(db.prepare('SELECT commission FROM users WHERE id=?').get(A.id).commission===before,'deposit commission is off');
    /* withdraw with hold */
    db.prepare('UPDATE users SET commission=5000 WHERE id=?').run(A.id);
    d=await api('/api/txpw/set',{login:PW,password:'TxPass_123'},'a');ok(d.status===200,'tx password');
    d=await api('/api/accounts/add',{scope:'commission',method:'easypaisa',title:'Player A',number:'03001234567',cnic:'3520112345671',txpw:'TxPass_123'},'a');ok(d.status===200,'link account '+JSON.stringify(d).slice(0,120));
    const accId=d.accounts[0].id;
    d=await api('/api/agent/withdraw',{amount:500,accountId:accId,txpw:'TxPass_123'},'a');ok(d.status===400,'commission minimum is 1000');
    d=await api('/api/agent/withdraw',{amount:20000,accountId:accId,txpw:'TxPass_123'},'a');ok(d.status===400,'commission max 10000 per request');
    d=await api('/api/agent/withdraw',{amount:1000,accountId:accId,txpw:'TxPass_123'},'a');ok(d.status===200,'commission withdrawal sent');
    const wid=d.id;
    d=await api('/api/admin/requests',null,'adm');const rq=d.requests.find(x=>x.id===wid);ok(rq&&rq.held===false,'admin sees it');
    d=await api('/api/admin/request/hold',{id:wid,hold:true,reason:''},'adm');ok(d.status===400,'hold needs a reason');
    d=await api('/api/admin/request/hold',{id:wid,hold:true,reason:'duplicate accounts on one phone'},'adm');ok(d.status===200,'hold with private reason');
    d=await api('/api/agent',null,'a');ok(JSON.stringify(d).indexOf('duplicate accounts')<0,'player never sees the private reason');
    ok(d.requests[0].held===true,'player sees it is under review');
    d=await api('/api/wallet',null,'a');ok(JSON.stringify(d).indexOf('duplicate accounts')<0,'wallet response hides the reason');
    d=await api('/api/admin/request/resolve',{id:wid,decision:'approve',note:'paid'},'adm');ok(d.status===409,'a held request cannot be approved');
    d=await api('/api/wallet/cancel',{id:wid},'a');ok(d.status===409,'player cannot cancel a held request');
    d=await api('/api/admin/request/hold',{id:wid,hold:false},'adm');ok(d.status===200,'release');
    d=await api('/api/admin/request/resolve',{id:wid,decision:'approve',note:'paid'},'adm');ok(d.status===200,'approve after release');
    /* freeze + pause */
    d=await api('/api/admin/user-freeze',{uid:A.uid,game:false,commission:true,reason:'review'},'adm');ok(d.status===200,'freeze commission');
    d=await api('/api/agent/withdraw',{amount:1000,accountId:accId,txpw:'TxPass_123'},'a');ok(d.status===403,'frozen player blocked');
    d=await api('/api/admin/user-freeze',{uid:A.uid,game:false,commission:false,reason:''},'adm');ok(d.status===200,'unfreeze');
    d=await api('/api/admin/withdraw-pause',{game:true,commission:true,message:'Back soon'},'adm');ok(d.status===200,'global pause');
    d=await api('/api/agent/withdraw',{amount:1000,accountId:accId,txpw:'TxPass_123'},'a');ok(d.status===403&&/Back soon/.test(d.error),'pause blocks commission withdrawals');
    d=await api('/api/wallet/withdraw',{amount:100,accountId:accId,txpw:'TxPass_123'},'a');ok(d.status===403,'pause blocks game withdrawals');
    d=await api('/api/admin/withdraw-pause',{game:false,commission:false,message:''},'adm');ok(d.status===200,'unpause');
    d=await api('/api/admin/sms',null,'adm');ok(d.provider==='admin'&&d.verified===1,'admin SMS panel data');
    d=await api('/api/admin/sms',{provider:'webhook'},'adm');ok(d.status===400,'webhook needs a URL');
    console.log('v45 tests passed: '+checks+' checks');
  }catch(e){console.error('FAIL',e.message);process.exitCode=1}finally{server.kill();db&&db.close()}
})();
