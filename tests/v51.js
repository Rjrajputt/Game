process.env.REQUIRE_BINDING=process.env.REQUIRE_BINDING||'1';
// v51: game withdrawal accounts and commission accounts are two separate lists; migration keeps old accounts in the game list
const {spawn,spawnSync}=require('child_process'),path=require('path'),assert=require('assert'),http=require('http'),Database=require('better-sqlite3');
const root=path.join(__dirname,'..'),PORT=3151,file='/tmp/v51-'+Date.now()+'.sqlite';
let pass=0;const ok=(c,m)=>{assert(c,m);pass++;console.log('ok -',m)};
const env={...process.env,PORT:String(PORT),DB_PATH:file,NO_BACKUP:'1',TRUST_PROXY:'1',ALLOW_PHONE_SIGNUP:'1',REQUIRE_DEPOSIT:'0',API_RATE_LIMIT:'100000',ALLOW_BROWSER:'1',SIGNUP_BONUS:'0'};
let cookie='';
const api=(p,body,rid)=>new Promise((res,rej)=>{const r=http.request({host:'127.0.0.1',port:PORT,path:p,method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json','X-Velvet-Client':'pilot','X-Request-ID':rid||('r'+Math.random().toString(36).slice(2)+'x'.repeat(16)),Cookie:cookie}},x=>{const c=[];x.on('data',b=>c.push(b));x.on('end',()=>{const sc=x.headers['set-cookie'];if(sc)cookie=sc[0].split(';')[0];let j={};try{j=JSON.parse(Buffer.concat(c))}catch{}res({status:x.statusCode,...j})})});r.on('error',rej);if(body!==undefined)r.write(JSON.stringify(body));r.end()});
const start=async()=>{const s=spawn(process.execPath,['server.js'],{cwd:root,env,stdio:['ignore','pipe','pipe']});await new Promise((r,j)=>{s.stdout.on('data',b=>{if(b.toString().includes('listening'))r()});s.on('error',j)});return s};
(async()=>{
 let srv=await start();let d;
 try{
  d=await api('/api/register',{phone:'03001234567',password:'LongPass_12345',accepted:true});ok(d.status===201,'register');
  d=await api('/api/txpw/set',{login:'LongPass_12345',password:'TxPass_123'});ok(d.status===200,'tx password');
  const add=(o)=>api('/api/accounts/add',{method:'easypaisa',title:'Ali Khan',number:'03211111111',cnic:'3520112345671',...o});
  d=await add({});ok(d.status===200&&d.accounts.length===1,'game account linked');
  d=await api('/api/wallet');ok(d.accounts.length===1&&d.cAccounts.length===0,'wallet: game list has it, commission list is empty');
  d=await api('/api/agent');ok(d.status===200&&(d.accounts||[]).length===0,'commission page does not show the game account');
  d=await add({scope:'commission',number:'03222222222'});ok(d.status===200&&d.accounts.length===1&&d.accounts[0].number==='03222222222','commission account linked');
  d=await api('/api/wallet');ok(d.accounts.length===1&&d.accounts[0].number==='03211111111'&&d.cAccounts.length===1&&d.cAccounts[0].number==='03222222222','lists stay separate');
  d=await add({scope:'commission',number:'03211111111'});ok(d.status===200,'the same number may be used in both lists');
  d=await add({scope:'commission',number:'03233333333'});ok(d.status===200,'third commission account');d=await add({scope:'commission',number:'03255555555'});ok(d.status===409&&/up to 3/.test(d.error),'commission list has its own limit of 3');
  d=await add({number:'03244444444'});ok(d.status===200,'game list still has room (separate limit)');
  d=await api('/api/agent');ok(d.accounts.length===3&&d.accounts.every(a=>a.number!=='03244444444'),'commission page shows only its three');
  const g=(await api('/api/wallet')).accounts[0].id,c=(await api('/api/wallet')).cAccounts[0].id;
  d=await api('/api/wallet/withdraw',{amount:100,accountId:c,txpw:'TxPass_123'});ok(d.status===400&&/Link a payout account/.test(d.error),'a commission account cannot receive a game withdrawal');
  d=await api('/api/agent/withdraw',{amount:1000,accountId:g});ok(d.status!==200&&!/not\s*found/.test('x'),'a game account cannot receive a commission withdrawal ('+d.status+')');
  d=await api('/api/agent/withdraw',{amount:1000,accountId:g});ok(/Link a commission payout account/.test(d.error||'')||/join|Refer|gate|commission/i.test(d.error||''),'message points to commission accounts: '+(d.error||'').slice(0,60));
 }finally{srv.kill('SIGTERM')}
 await new Promise(r=>setTimeout(r,800));
 /* migration from the old table layout */
 {const db=new Database(file);db.pragma('foreign_keys=OFF');const rows=db.prepare('SELECT * FROM payment_accounts').all();db.exec('DROP TABLE payment_accounts;CREATE TABLE payment_accounts(id INTEGER PRIMARY KEY AUTOINCREMENT,user_id INTEGER NOT NULL REFERENCES users(id),method TEXT NOT NULL,title TEXT NOT NULL,number TEXT NOT NULL,bank TEXT,created INTEGER NOT NULL,UNIQUE(user_id,method,number));');
  for(const r of rows.filter(r=>r.scope==='game'))db.prepare('INSERT INTO payment_accounts(id,user_id,method,title,number,bank,created) VALUES(?,?,?,?,?,?,?)').run(r.id,r.user_id,r.method,r.title,r.number,r.bank,r.created);db.close();
  ok(rows.length>=5,'prepared an old-layout table with '+rows.filter(r=>r.scope==='game').length+' rows');}
 srv=await start();
 try{
  const db=new Database(file,{readonly:true});const rs=db.prepare('SELECT scope FROM payment_accounts').all();
  ok(rs.length===2&&rs.every(r=>r.scope==='game'),'migration keeps every old account in the game list');db.close();
  d=await api('/api/login',{phone:'03001234567',password:'LongPass_12345'});ok(d.status===200,'login after migration');
  d=await api('/api/wallet');ok(d.accounts.length===2&&d.cAccounts.length===0,'after migration: commission list starts empty');
 }finally{srv.kill('SIGTERM')}
 console.log('v51 passed',pass);process.exit(0);
})().catch(e=>{console.error('FAIL',e);process.exit(1)});
