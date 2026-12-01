'use strict';
process.env.REQUIRE_BINDING=process.env.REQUIRE_BINDING||'1';
/* v47: owner deletes a Refer & Earn account, number can be used again. Run: node tests/v47.js */
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),{spawn,spawnSync}=require('child_process'),{randomUUID}=require('crypto'),Database=require('better-sqlite3');
const root=path.resolve(__dirname,'..'),file=path.join(root,'.cache','v47.sqlite');fs.mkdirSync(path.dirname(file),{recursive:true});for(const x of [file,file+'-wal',file+'-shm'])try{fs.unlinkSync(x)}catch{}
const PORT=3147,env={...process.env,PORT:String(PORT),TRUST_PROXY:'0',NODE_ENV:'test',ALLOW_BROWSER:'1',SIGNUP_BONUS:'200000',ALLOW_PHONE_SIGNUP:'1',REQUIRE_DEPOSIT:'0',DB_PATH:file,API_RATE_LIMIT:'100000',NO_BACKUP:'1'};
assert.equal(spawnSync(process.execPath,['manage.js','admin','+923000000001','TestAdminPassword_42!'],{cwd:root,env,encoding:'utf8'}).status,0);
const cookies={};let checks=0;const ok=(v,m)=>{assert(v,m);checks++};
async function api(p,body,who='a',key=randomUUID()){const r=await fetch('http://127.0.0.1:'+PORT+p,{method:body?'POST':'GET',headers:{...(cookies[who]?{Cookie:cookies[who]}:{}),...(body?{'Content-Type':'application/json','X-Velvet-Client':'pilot','X-Request-ID':key}:{})},body:body?JSON.stringify(body):undefined});const sc=r.headers.get('set-cookie');if(sc)cookies[who]=sc.split(';')[0];let j={};try{j=await r.json()}catch{}return {status:r.status,...j}}
let server,db;

(async()=>{
  server=spawn(process.execPath,['server.js'],{cwd:root,env,stdio:['ignore','pipe','pipe']});server.stderr.on('data',b=>process.stderr.write(b));
  await new Promise((res,rej)=>{server.stdout.on('data',b=>{if(b.toString().includes('listening'))res()});server.on('exit',c=>rej(Error('server exit '+c)))});
  db=new Database(file);
  try{
    const PW='PlayerPassword_42!',NUM='03001234567';
    let d=await api('/api/login',{phone:'+923000000001',password:'TestAdminPassword_42!'},'adm');ok(d.status===200&&d.user.role==='admin','owner login');
    for(const [k,w] of [['a','03001110001'],['b','03001110002'],['c','03001110003']]){d=await api('/api/register',{phone:w,password:PW,accepted:true},k);ok(d.status===201,'register '+k);}
    const A=(await api('/api/me',null,'a')).user,B=(await api('/api/me',null,'b')).user,C=(await api('/api/me',null,'c')).user;
    const verify=async(k,u,num)=>{let r=await api('/api/phone/send',{phone:num},k);if(r.status!==200||!r.sent)return r;const code=db.prepare('SELECT visible FROM sms_codes WHERE user_id=? ORDER BY created DESC LIMIT 1').get(u.id).visible;
      r=await api('/api/phone/confirm',{code},k);if(r.status!==200)return r;return api('/api/agent/join',{},k)};
    d=await verify('a',A,NUM);ok(d.status===200&&d.joined,'A creates a Refer & Earn account');
    d=await api('/api/agent',null,'a');ok(d.gate.joined&&d.gate.verified,'A account is active');
    d=await api('/api/phone/send',{phone:NUM},'b');ok(d.status===409,'B cannot use the same number while A has it');
    /* only the owner */
    d=await api('/api/admin/refer-account/'+A.uid,null,'b');ok(d.status===403,'player cannot read it');
    d=await api('/api/admin/refer-account/delete',{uid:A.uid,reason:'player asked for a new account'},'b');ok(d.status===403,'player cannot delete');
    db.prepare('UPDATE users SET referrer=?,dep_total=900 WHERE id=?').run(A.id,B.id);db.prepare('UPDATE users SET commission=500 WHERE id=?').run(A.id);
    d=await api('/api/admin/refer-account/'+A.uid,null,'adm');ok(d.status===200&&d.joined&&d.verified&&d.team===1&&d.commission===500,'owner sees the account details');
    d=await api('/api/admin/refer-account/delete',{uid:A.uid,reason:'no'},'adm');ok(d.status===400,'a reason is required');
    d=await api('/api/admin/refer-account/delete',{uid:A.uid,reason:'player asked for a new account'},'adm');ok(d.status===200&&d.team===1&&d.commissionLeft===500,'owner deletes A account');
    let r=db.prepare('SELECT ref_joined,mobile,mobile_verified,commission FROM users WHERE id=?').get(A.id);ok(r.ref_joined===0&&r.mobile===null&&r.mobile_verified===0&&r.commission===500,'A number freed, commission kept');
    ok(db.prepare('SELECT referrer FROM users WHERE id=?').get(B.id).referrer===A.id,'team kept by default');
    d=await api('/api/agent',null,'a');ok(!d.gate.joined&&!d.gate.verified,'A sees the create-account step again');
    d=await api('/api/admin/refer-account/delete',{uid:A.uid,reason:'again for nothing'},'adm');ok(d.status===409,'nothing left to delete');
    /* the same number can now be used for a new account */
    d=await verify('b',B,NUM);ok(d.status===200&&d.joined,'B creates a new account on the freed number');
    d=await api('/api/phone/send',{phone:NUM},'a');ok(d.status===409,'A cannot take it back while B has it');
    /* full reset: invited players detached and commission cleared */
    db.prepare('UPDATE users SET referrer=? WHERE id=?').run(B.id,C.id);db.prepare('UPDATE users SET commission=900 WHERE id=?').run(B.id);
    d=await api('/api/admin/refer-account/delete',{uid:B.uid,reason:'farming, start again',detachTeam:true,clearCommission:true},'adm');ok(d.status===200&&d.commissionLeft===0,'full reset');
    ok(db.prepare('SELECT referrer FROM users WHERE id=?').get(C.id).referrer===null&&db.prepare('SELECT commission FROM users WHERE id=?').get(B.id).commission===0,'team detached and commission cleared');
    ok(db.prepare("SELECT COUNT(*) n FROM audit WHERE action='refer_account_deleted'").get().n===2,'both deletions are logged');
    d=await verify('a',A,NUM);ok(d.status===200&&d.joined,'A can verify the number again after B was reset');
    console.log('v47 tests passed: '+checks+' checks');
  }catch(e){console.error('FAIL',e.message);process.exitCode=1}finally{server.kill();db&&db.close()}
})();
