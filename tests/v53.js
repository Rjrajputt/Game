'use strict';
process.env.REQUIRE_BINDING=process.env.REQUIRE_BINDING||'1';
/* v53: a friend who clicks an invite link and then installs/opens the app is added to the inviter's team; chips store layout; team count. Run: node tests/v53.js */
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),{spawn,spawnSync}=require('child_process'),{randomUUID}=require('crypto'),Database=require('better-sqlite3');
const root=path.resolve(__dirname,'..'),file=path.join(root,'.cache','v53.sqlite');fs.mkdirSync(path.dirname(file),{recursive:true});for(const x of [file,file+'-wal',file+'-shm'])try{fs.unlinkSync(x)}catch{}
const PORT=3153,env={...process.env,PORT:String(PORT),TRUST_PROXY:'0',NODE_ENV:'test',ALLOW_BROWSER:'1',ALLOW_PHONE_SIGNUP:'1',REQUIRE_DEPOSIT:'0',DB_PATH:file,API_RATE_LIMIT:'100000',NO_BACKUP:'1'};
assert.equal(spawnSync(process.execPath,['manage.js','admin','+923000000001','TestAdminPassword_42!'],{cwd:root,env,encoding:'utf8'}).status,0);
const cookies={};let checks=0;const ok=(v,m)=>{assert(v,m);checks++};
async function api(p,body,who='a',key=randomUUID()){const r=await fetch('http://127.0.0.1:'+PORT+p,{method:body?'POST':'GET',redirect:'manual',headers:{...(cookies[who]?{Cookie:cookies[who]}:{}),...(body?{'Content-Type':'application/json','X-Velvet-Client':'pilot','X-Request-ID':key}:{})},body:body?JSON.stringify(body):undefined});const sc=r.headers.get('set-cookie');if(sc)cookies[who]=sc.split(';')[0];let j={};try{j=await r.json()}catch{}return {status:r.status,...j}}
(async()=>{
  const server=spawn(process.execPath,['server.js'],{cwd:root,env,stdio:['ignore','pipe','pipe']});server.stderr.on('data',b=>process.stderr.write(b));
  await new Promise((res,rej)=>{server.stdout.on('data',b=>{if(b.toString().includes('listening'))res()});server.on('exit',c=>rej(Error('server exit '+c)))});
  const db=new Database(file);
  try{
    const PW='PlayerPassword_42!';
    let d=await api('/api/register',{phone:'03001110001',password:PW,accepted:true,device:'dev-inviter-0001'},'a');ok(d.status===201,'inviter registers');
    const A=d.user;
    /* a friend taps the invite link, downloads and opens the app, creates an account WITHOUT typing the code */
    let r=await fetch('http://127.0.0.1:'+PORT+'/r/'+A.uid,{redirect:'manual'});ok(r.status===302,'/r/ID redirects');
    r=await fetch('http://127.0.0.1:'+PORT+'/app.apk?ref='+A.uid);
    ok(db.prepare('SELECT COUNT(*) n FROM invite_clicks WHERE ref_uid=?').get(A.uid).n>=1,'invite click remembered');
    d=await api('/api/register',{phone:'03001110002',password:PW,accepted:true,device:'dev-friend-0002'},'b');ok(d.status===201,'friend registers');
    const B=d.user;
    ok(db.prepare('SELECT referrer FROM users WHERE uid=?').get(B.uid).referrer===db.prepare('SELECT id FROM users WHERE uid=?').get(A.uid).id,'friend is attached to the inviter without typing a code');
    /* the click is used up: the next stranger on the same network is NOT attached */
    d=await api('/api/register',{phone:'03001110003',password:PW,accepted:true,device:'dev-stranger-03'},'c');ok(d.status===201,'stranger registers');
    ok(db.prepare('SELECT referrer FROM users WHERE uid=?').get(d.user.uid).referrer===null,'one click attaches one player only');
    /* quick play (guest) path */
    await fetch('http://127.0.0.1:'+PORT+'/r/'+A.uid,{redirect:'manual'});
    d=await api('/api/guest',{accepted:true,device:'dev-guest-000004'},'g');ok(d.status===200||d.status===201,'guest account made ('+d.status+')');
    ok(db.prepare('SELECT referrer FROM users WHERE uid=?').get(d.user.uid).referrer===db.prepare('SELECT id FROM users WHERE uid=?').get(A.uid).id,'quick-play account is attached too');
    /* typed code still wins */
    const A2=(await api('/api/register',{phone:'03001110005',password:PW,accepted:true,device:'dev-inviter2-005'},'a2')).user;
    await fetch('http://127.0.0.1:'+PORT+'/r/'+A.uid,{redirect:'manual'});
    d=await api('/api/register',{phone:'03001110006',password:PW,accepted:true,ref:String(A2.uid),device:'dev-typed-000006'},'t');ok(d.status===201,'typed code register');
    ok(db.prepare('SELECT referrer FROM users WHERE uid=?').get(d.user.uid).referrer===db.prepare('SELECT id FROM users WHERE uid=?').get(A2.uid).id,'a typed code beats the remembered link');
    /* unknown / fake ID is not remembered */
    const n0=db.prepare('SELECT COUNT(*) n FROM invite_clicks').get().n;await fetch('http://127.0.0.1:'+PORT+'/r/999999',{redirect:'manual'});ok(db.prepare('SELECT COUNT(*) n FROM invite_clicks').get().n===n0,'unknown ID is ignored');
    /* the team count shown under the name */
    db.prepare("UPDATE users SET mobile='03001110001',mobile_verified=1 WHERE uid=?").run(A.uid);
    d=await api('/api/agent/join',{},'a');
    d=await api('/api/agent',null,'a');ok(d.status===200&&d.total===2,'team count is 2, got '+d.total);
    d=await api('/download?ref='+A.uid,null,'z');
    /* UI source checks */
    const ui=fs.readFileSync(path.join(root,'public','seller-ui.js'),'utf8'),pg=fs.readFileSync(path.join(root,'public','pages.js'),'utf8');
    ok(/My Chips/.test(ui)&&/id="cs-send"/.test(ui)&&/Records <i>/.test(ui)&&/Rules <i>/.test(ui)&&/cs-grid/.test(ui),'chips store has My Chips, Send, Records, Rules and pack cards');
    ok(/rfWho\(A\)/.test(pg)&&/\$\{A\.total\}/.test(pg),'team count under the name');
    console.log('v53 passed',checks);
  }finally{db.close();server.kill()}
})().catch(e=>{console.error(e);process.exit(1)});
