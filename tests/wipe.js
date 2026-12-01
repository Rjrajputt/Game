'use strict';
process.env.REQUIRE_BINDING=process.env.REQUIRE_BINDING||'1';
/* Fresh start: removes all players and their records, keeps admin + settings + games. */
const {spawn,execFileSync}=require('child_process'),path=require('path'),fs=require('fs'),crypto=require('crypto');
const root=path.join(__dirname,'..'),DB='/tmp/wipe-test.sqlite',PORT=3120,B='http://localhost:'+PORT;
for(const s of ['','-wal','-shm'])try{fs.unlinkSync(DB+s)}catch{}
const env={...process.env,DB_PATH:DB,PORT:String(PORT),TRUST_PROXY:'1',SIGNUP_BONUS:'2000',TABLE_SPEED:'4',REQUIRE_DEPOSIT:'0',ALLOW_BROWSER:'1'};
let n=0;const ok=(c,m)=>{if(!c){console.error('FAIL: '+m);process.exitCode=1;throw new Error(m)}n++};
const jar={};
async function api(p,body,who='x',method){const h={'Content-Type':'application/json','X-Velvet-Client':'pilot',Origin:B,'X-Request-ID':crypto.randomUUID(),'X-Forwarded-For':'10.9.'+(who.length%200)+'.'+(Math.abs([...who].reduce((a,c)=>a+c.charCodeAt(0),0))%250)};if(jar[who])h.Cookie=jar[who];
 const r=await fetch(B+p,{method:method||(body?'POST':'GET'),headers:h,body:body?JSON.stringify(body):undefined});const sc=r.headers.get('set-cookie');if(sc)jar[who]=sc.split(';')[0];let d={};try{d=await r.json()}catch{}return {status:r.status,...d}}
(async()=>{
 execFileSync('node',['manage.js','admin','boss@example.com','LongAdminPass_123'],{cwd:root,env});
 const srv=spawn('node',['server.js'],{cwd:root,env,stdio:'ignore'});
 try{
  for(let i=0;i<50;i++){try{if((await fetch(B+'/api/health')).ok)break}catch{}await new Promise(r=>setTimeout(r,200))}
  const Database=require('better-sqlite3');const db=new Database(DB);const cnt=t=>db.prepare('SELECT COUNT(*) n FROM '+t).get().n;
  for(const i of [1,2,3]){const r=await api('/api/register',{email:`p${i}@example.com`,password:'PlayerPass_123',accepted:true},'p'+i);ok(r.status===200||r.status===201,'register '+i+' '+JSON.stringify(r))}
  let r=await api('/api/play',{game:'plinko',bet:20,risk:'low'},'p1');ok(r.status===200,'play '+r.status);
  r=await api('/api/support/open',{category:'other',message:'hello'},'p1');
  db.prepare("INSERT INTO payment_requests(user_id,kind,amount,details,status,created) SELECT id,'deposit',500,'x','waiting',? FROM users WHERE role='player' LIMIT 1").run(Date.now());
  ok(cnt('users')===4&&cnt('rounds')>=1&&cnt('ledger')>=3,'data exists before wipe');
  db.prepare("INSERT INTO settings VALUES('acc_hold_hours','7') ON CONFLICT(key) DO UPDATE SET value='7'").run();
  /* wipe needs an admin, a password and the phrase */
  ok((await api('/api/admin/wipe-players',{password:'x',phrase:'DELETE ALL PLAYERS'},'p1')).status===403,'players cannot wipe');
  r=await api('/api/login',{email:'boss@example.com',password:'LongAdminPass_123'},'boss');ok(r.status===200,'admin login '+r.status);
  ok((await api('/api/admin/wipe-players',{password:'LongAdminPass_123',phrase:'delete'},'boss')).status===400,'phrase required');
  ok((await api('/api/admin/wipe-players',{password:'wrong-password!!',phrase:'DELETE ALL PLAYERS'},'boss')).status===403,'password required');
  ok(cnt('users')===4,'nothing deleted by failed attempts');
  r=await api('/api/admin/wipe-players',{password:'LongAdminPass_123',phrase:'DELETE ALL PLAYERS'},'boss');ok(r.status===200&&r.players===3,'wipe ok '+JSON.stringify(r));
  for(const t of ['rounds','ledger','bonuses','email_codes','support_threads','support_messages','payment_requests','payment_accounts','commissions','live_bets','live_rounds','requests'])ok(cnt(t)===0,t+' empty');
  ok(cnt('users')===1&&db.prepare("SELECT role FROM users").get().role==='admin','only the admin remains');
  ok(db.prepare("SELECT COUNT(*) n FROM audit").get().n===1,'audit holds only the fresh-start note');
  ok(db.prepare("SELECT value FROM settings WHERE key='acc_hold_hours'").get().value==='7','admin settings kept');
  ok((await api('/api/me',null,'boss')).status===200,'admin still signed in');
  ok((await api('/api/me',null,'p1')).status===401,'old player session is gone');
  r=await api('/api/login',{email:'p1@example.com',password:'PlayerPass_123'},'p1b');ok(r.status===400||r.status===401,'old email no longer exists');
  r=await api('/api/register',{email:'p1@example.com',password:'PlayerPass_123',accepted:true},'n1');ok(r.status===200||r.status===201,'same email can register again');
  const me=await api('/api/me',null,'n1');ok(me.user.uid===1001,'UID numbering starts again at 1001 (got '+me.user.uid+')');
  ok((await api('/api/games2',null,'n1')).status===200,'games still work');
  r=await api('/api/play',{game:'plinko',bet:20,risk:'low'},'n1');ok(r.status===200,'new player can play');
  const t=await api('/api/table/roulette',null,'n1');ok(t.status===200,'live tables still answer');
  await new Promise(r=>setTimeout(r,1500));ok((await fetch(B+'/api/health')).ok,'server still alive');
  console.log('PASS fresh start ('+n+' checks)');
 }finally{srv.kill()}
})().catch(e=>{console.error(e.message);process.exit(1)});
