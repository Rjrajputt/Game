'use strict';
/* v54: phone / e-mail binding is off by default: Refer & Earn opens by itself, commission withdrawal needs no phone, profile has no bind rows, e-mail sign-up is hidden. Run: node tests/v54.js */
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),{spawn,spawnSync}=require('child_process'),{randomUUID}=require('crypto'),Database=require('better-sqlite3');
const root=path.resolve(__dirname,'..'),file=path.join(root,'.cache','v54.sqlite');fs.mkdirSync(path.dirname(file),{recursive:true});for(const x of [file,file+'-wal',file+'-shm'])try{fs.unlinkSync(x)}catch{}
const env={...process.env,PORT:'3154',TRUST_PROXY:'0',NODE_ENV:'test',ALLOW_BROWSER:'1',ALLOW_PHONE_SIGNUP:'1',REQUIRE_DEPOSIT:'0',DB_PATH:file,API_RATE_LIMIT:'100000',NO_BACKUP:'1'};delete env.REQUIRE_BINDING;
assert.equal(spawnSync(process.execPath,['manage.js','admin','+923000000001','TestAdminPassword_42!'],{cwd:root,env,encoding:'utf8'}).status,0);
const cookies={};let checks=0;const ok=(v,m)=>{assert(v,m);checks++};
async function api(p,body,who='a',key=randomUUID()){const r=await fetch('http://127.0.0.1:3154'+p,{method:body?'POST':'GET',headers:{...(cookies[who]?{Cookie:cookies[who]}:{}),...(body?{'Content-Type':'application/json','X-Velvet-Client':'pilot','X-Request-ID':key}:{})},body:body?JSON.stringify(body):undefined});const sc=r.headers.get('set-cookie');if(sc)cookies[who]=sc.split(';')[0];let j={};try{j=await r.json()}catch{}return {status:r.status,...j}}
(async()=>{
  const server=spawn(process.execPath,['server.js'],{cwd:root,env,stdio:['ignore','pipe','pipe']});server.stderr.on('data',b=>process.stderr.write(b));
  await new Promise((res,rej)=>{server.stdout.on('data',b=>{if(b.toString().includes('listening'))res()});server.on('exit',c=>rej(Error('server exit '+c)))});
  const db=new Database(file);
  try{
    let d=await api('/api/guest',{accepted:true,device:'dev-quick-0000001'},'a');ok(d.status===200||d.status===201,'quick play account');
    const me=d.user;
    d=await api('/api/agent',null,'a');ok(d.status===200,'Refer & Earn opens without any phone check');const blk=d.block;
    ok(d.gate.joined===true&&d.gate.verified===true,'account is created by itself');
    d=await api('/api/agent/join',{},'a');ok(d.status===200&&d.joined===true,'join works with no verification');
    ok(db.prepare('SELECT ref_joined FROM users WHERE uid=?').get(me.uid).ref_joined>0,'saved as joined');
    ok(db.prepare("SELECT mobile_verified FROM users WHERE uid=?").get(me.uid).mobile_verified===0,'phone was never verified');
    ok(!blk,'commission withdrawal is not blocked for a missing phone ('+blk+')');
    const ui=fs.readFileSync(path.join(root,'public','promo-ui.js'),'utf8'),css=fs.readFileSync(path.join(root,'public','style.css'),'utf8');
    ok(!/\$\{contact\('Phone'/.test(ui)&&!/\$\{contact\('Email'/.test(ui),'profile has no Phone / Email BIND rows');
    ok(/data-auth="register"\],#forgot-link\{display:none/.test(css),'e-mail sign-up and e-mail password reset are hidden');
    const sl=fs.readFileSync(path.join(root,'public','slots.js'),'utf8');ok(/id:'climber'/.test(sl.split('\n').filter(l=>l.startsWith('META.splice')).join('')),'Rock Climber is back in the lobby');for(const f of ['tile-climber','banner-climber','climber','sym-climber-low0','sym-climber-low9','sym-climber-2','sym-climber-7'])ok(fs.existsSync(path.join(root,'public','art',f+'.jpg')),'art exists: '+f);const pg=fs.readFileSync(path.join(root,'public','pages.js'),'utf8');ok(/rf3-box/.test(pg)&&/rf3-scroll/.test(pg),'Refer & Earn uses the new scrolling record boxes');ok(!/Search by ID or phone/.test(pg),'no phone search in My Team');
    for(const f of ['tile-kemet','banner-kemet','kemet','sym-kemet-2','sym-kemet-3','sym-kemet-4','sym-kemet-5','sym-kemet-6','sym-kemet-7'])ok(fs.existsSync(path.join(root,'public','art',f+'.jpg')),'art exists: '+f);
    console.log('v54 passed',checks);
  }finally{db.close();server.kill()}
})().catch(e=>{console.error(e);process.exit(1)});
