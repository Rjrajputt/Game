'use strict';
/* v60: daily numbers go to the Google Sheet script. A fake "Google script" receives them. Run: node tests/v60.js */
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),http=require('http'),{spawn,spawnSync}=require('child_process'),{randomUUID}=require('crypto'),Database=require('better-sqlite3');
const root=path.resolve(__dirname,'..'),file=path.join(root,'.cache','v60.sqlite');fs.mkdirSync(path.dirname(file),{recursive:true});for(const x of [file,file+'-wal',file+'-shm'])try{fs.unlinkSync(x)}catch{}
const got=[];const fake=http.createServer((q,r)=>{let b='';q.on('data',c=>b+=c);q.on('end',()=>{const j=JSON.parse(b);got.push(j);r.writeHead(j.token==='secret-token-123'?200:200,{'Content-Type':'application/json'});r.end(JSON.stringify(j.token==='secret-token-123'?{ok:true,written:j.rows.length,missing:[]}:{ok:false,error:'Wrong secret code.'}))})}).listen(8761);
const env={...process.env,PORT:'3160',TRUST_PROXY:'0',NODE_ENV:'test',ALLOW_BROWSER:'1',DB_PATH:file,API_RATE_LIMIT:'100000',NO_BACKUP:'1',NO_SHEETS:'1',SHEETS_TEST_ALLOW:'1',SHEETS_URL:'http://127.0.0.1:8761/exec',SHEETS_TOKEN:'secret-token-123'};
assert.equal(spawnSync(process.execPath,['manage.js','admin','+923000000001','TestAdminPassword_42!'],{cwd:root,env,encoding:'utf8'}).status,0);
const cookies={};let checks=0;const ok=(v,m)=>{assert(v,m);checks++};
async function api(p,body,who='a'){const r=await fetch('http://127.0.0.1:3160'+p,{method:body?'POST':'GET',headers:{...(cookies[who]?{Cookie:cookies[who]}:{}),...(body?{'Content-Type':'application/json','X-Velvet-Client':'pilot','X-Request-ID':randomUUID()}:{})},body:body?JSON.stringify(body):undefined});const sc=r.headers.get('set-cookie');if(sc)cookies[who]=sc.split(';')[0];let j={};try{j=await r.json()}catch{}return {status:r.status,...j}}
(async()=>{
  const server=spawn(process.execPath,['server.js'],{cwd:root,env,stdio:['ignore','pipe','pipe']});server.stderr.on('data',b=>process.stderr.write(b));
  await new Promise((res,rej)=>{server.stdout.on('data',b=>{if(b.toString().includes('listening'))res()});server.on('exit',c=>rej(Error('server exit '+c)))});
  const db=new Database(file);
  try{
    let d=await api('/api/sheet-status');ok(d.status===401||d.status===403||d.status===404,'status needs admin');
    await api('/api/login',{phone:'+923000000001',password:'TestAdminPassword_42!'},'admin');
    d=await api('/api/guest',{accepted:true,device:'dev-sheet-0000001'},'p');ok(d.status===200||d.status===201,'player');
    const pu=db.prepare("SELECT id FROM users WHERE role='player' LIMIT 1").get().id,now=Date.now();
    const ins=db.prepare("INSERT INTO payment_requests(user_id,kind,amount,details,status,created,resolved,source) VALUES(?,?,?,?,?,?,?,?)");
    ins.run(pu,'deposit',1000,'x','approved',now,now,null);ins.run(pu,'deposit',500,'x','approved',now,now,null);ins.run(pu,'deposit',9999,'x','pending',now,null,null);ins.run(pu,'deposit',7777,'x','rejected',now,now,null);
    ins.run(pu,'withdraw',300,'x','approved',now,now,null);ins.run(pu,'withdraw',2000,'x','approved',now,now,'commission');ins.run(pu,'withdraw',100,'x','pending',now,null,null);
    d=await api('/api/admin/sheet-status',null,'admin');ok(d.status===200&&d.configured===true&&!d.lastOk,'configured, nothing sent yet');
    d=await api('/api/admin/sheet-sync',{},'admin');ok(d.status===200&&d.ok===true,'manual send works '+JSON.stringify(d));
    ok(got.length===1&&got[0].token==='secret-token-123','script received the secret');
    const r=got[0].rows.at(-1);
    ok(r.deposits===1500,'only approved deposits counted: '+r.deposits);ok(r.withdrawals===300,'game withdrawals: '+r.withdrawals);ok(r.commission===2000,'commission withdrawals: '+r.commission);
    ok(r.newPlayers>=1,'new players counted');ok(typeof r.balances==='number','balances sent for today');ok(/^\d{4}-\d{2}-\d{2}$/.test(r.iso)&&/^[A-Z][a-z]{2} \d{1,2} [A-Z][a-z]{2} \d{4}$/.test(r.label),'date label '+r.label);
    ok(!JSON.stringify(got[0]).match(/phone|password|name/i),'no personal data in what is sent');
    d=await api('/api/admin/sheet-sync',{days:3},'admin');ok(d.status===200&&got[1].rows.length===4,'resend 3 earlier days + today');ok(got[1].rows[0].balances===null,'old days send no balance');
    d=await api('/api/admin/sheet-status',null,'admin');ok(d.lastOk>0&&!d.error,'status shows last success');
    server.kill();
  }finally{db.close();fake.close();server.kill()}
  // wrong token -> error shown
  const env2={...env,SHEETS_TOKEN:'another-token-999',PORT:'3160'};
  const s2=spawn(process.execPath,['server.js'],{cwd:root,env:env2,stdio:['ignore','pipe','pipe']});
  const fake2=http.createServer((q,r)=>{r.writeHead(200,{'Content-Type':'application/json'});r.end(JSON.stringify({ok:false,error:'Wrong secret code.'}))}).listen(8761);
  await new Promise(res=>{s2.stdout.on('data',b=>{if(b.toString().includes('listening'))res()})});
  await api('/api/login',{phone:'+923000000001',password:'TestAdminPassword_42!'},'admin');
  let d=await api('/api/admin/sheet-sync',{},'admin');ok(d.status===502&&/Wrong secret/.test(d.error),'wrong secret is reported: '+d.error);
  d=await api('/api/admin/sheet-status',null,'admin');ok(d.error&&/Wrong secret/.test(d.error),'status keeps the error');
  s2.kill();fake2.close();
  console.log('v60 passed',checks);process.exit(0);
})().catch(e=>{console.error(e);process.exit(1)});
