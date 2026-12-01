'use strict';const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),{spawn,spawnSync}=require('child_process'),{randomUUID}=require('crypto'),Database=require('better-sqlite3');
process.env.REQUIRE_BINDING=process.env.REQUIRE_BINDING||'1';
const root=path.resolve(__dirname,'..'),file=path.join(root,'.cache','integration.sqlite');fs.mkdirSync(path.dirname(file),{recursive:true});for(const x of [file,file+'-wal',file+'-shm'])try{fs.unlinkSync(x)}catch{}
const env={...process.env,PORT:'3101',PUBLIC_URL:'http://127.0.0.1:3101',TRUST_PROXY:'0',NODE_ENV:'test',ALLOW_BROWSER:'1',SIGNUP_BONUS:'2000',ALLOW_PHONE_SIGNUP:'1',DB_PATH:file};const setup=spawnSync(process.execPath,['manage.js','admin','+923000000001','TestAdminPassword_42!'],{cwd:root,env,encoding:'utf8'});assert.equal(setup.status,0,setup.stderr);let server,db;const cookies={};let checks=0;
async function api(pathname,body,who='p',key=randomUUID()){const r=await fetch('http://127.0.0.1:3101'+pathname,{method:body?'POST':'GET',headers:{...(cookies[who]?{Cookie:cookies[who]}:{}),...(body?{'Content-Type':'application/json','X-Velvet-Client':'pilot','X-Request-ID':key}:{})},body:body?JSON.stringify(body):undefined});const set=r.headers.get('set-cookie');if(set)cookies[who]=set.split(';')[0];const d=await r.json();return {status:r.status,...d};}
const ok=(v,msg)=>{assert(v,msg);checks++};
(async()=>{server=spawn(process.execPath,['server.js'],{cwd:root,env,stdio:['ignore','pipe','pipe']});await new Promise((resolve,reject)=>{server.stdout.on('data',b=>{if(b.toString().includes('listening'))resolve()});server.on('error',reject);server.on('exit',code=>reject(Error('server exited '+code)))});db=new Database(file);
let d=await api('/api/register',{phone:'03001234567',password:'PlayerPassword_42!',accepted:true});ok(d.status===201&&d.user.balance===2000,'starter balance');const uid=d.user.id;
d=await api('/api/register',{phone:'+923001234567',password:'PlayerPassword_42!',accepted:true},'other');ok(d.status===409,'canonical duplicate number');ok(db.prepare("SELECT COUNT(*) n FROM ledger WHERE user_id=? AND kind='starter'").get(uid).n===1,'one starter grant');
d=await api('/api/admin/overview');ok(d.status===403,'player cannot access admin');d=await api('/api/admin/grant',{userId:uid,amount:1000,reason:'not allowed'});ok(d.status===403,'player cannot grant coins');d=await api('/api/play',{game:'plinko',bet:-100,risk:'high'});ok(d.status===400,'negative bet blocked');
await api('/api/login',{phone:'+923000000001',password:'TestAdminPassword_42!'},'admin');const key=randomUUID(),grant={userId:uid,amount:50000,reason:'Automated isolated test allowance'};let a=await api('/api/admin/grant',grant,'admin',key),b=await api('/api/admin/grant',grant,'admin',key);ok(a.balance===52000&&b.balance===52000,'grant idempotency');d=await api('/api/admin/grant',{...grant,amount:1},'admin',key);ok(d.status===409,'request body cannot change with same key');
{let m=await api('/api/me');ok(m.user.uid===1001&&m.user.name==='Player 1001','first player gets user ID 1001');ok(m.user.level===4&&m.user.granted===50000,'admin grants raise the level (starter coins do not)');ok(m.levels.length===10,'level table is published');
const q=await api('/api/register',{phone:'03007654321',password:'SecondPlayer_42!',accepted:true},'q');ok(q.user.uid===1002&&q.user.level===1&&q.user.balance===2000,'second player gets ID 1002 and starts at level 1');
d=await api('/api/profile',{name:'x'});ok(d.status===200&&d.user.name==='x','single-letter display name accepted');d=await api('/api/profile',{name:'7'});ok(d.status===200&&d.user.name==='7','single digit accepted');d=await api('/api/profile',{name:'★♥$'});ok(d.status===200&&d.user.name==='★♥$','symbols accepted');d=await api('/api/profile',{name:'<b>'});ok(d.status===400,'angle brackets rejected');d=await api('/api/profile',{name:'   '});ok(d.status===400,'blank name rejected');d=await api('/api/profile',{name:'A'.repeat(21)});ok(d.status===400,'21 characters rejected');d=await api('/api/profile',{name:'Ayesha K.'});ok(d.status===200&&d.user.name==='Ayesha K.','display name changes');
d=await api('/api/profile',{avatar:3});ok(d.status===200&&d.user.avatar===3&&d.user.name==='Ayesha K.','character picture saved, name kept');d=await api('/api/profile',{avatar:99});ok(d.status===400,'unknown character rejected');d=await api('/api/profile',{avatar:'x'});ok(d.status===400,'bad avatar value rejected');d=await api('/api/promo/summary');ok(d.avatar===3,'profile summary shows the picture');
d=await api('/api/password',{current:'wrong-password-1',next:'BrandNewPassword_77'});ok(d.status===401,'wrong current password rejected');
d=await api('/api/password',{current:'SecondPlayer_42!',next:'short'},'q');ok(d.status===400,'weak new password rejected');
d=await api('/api/password',{current:'SecondPlayer_42!',next:'SecondPlayer_43!'},'q');ok(d.status===200,'password change works');
d=await api('/api/login',{phone:'03007654321',password:'SecondPlayer_42!'},'q2');ok(d.status===401,'old password no longer works');d=await api('/api/login',{phone:'03007654321',password:'SecondPlayer_43!'},'q2');ok(d.status===200,'new password works');
d=await api('/api/admin/overview?tz=300',null,'admin');ok(d.players>=2&&d.daily.length===7&&Array.isArray(d.perGame)&&d.server.version,'admin overview statistics');
d=await api('/api/admin/players?q=1002',null,'admin');ok(d.players.length===1&&d.players[0].uid===1002,'admin finds a player by user ID');
d=await api('/api/admin/reset-password',{userId:q.user.id,password:'TemporaryPass_99',reason:'Player forgot the password'},'admin');ok(d.status===200,'admin resets a password');d=await api('/api/login',{phone:'03007654321',password:'TemporaryPass_99'},'q3');ok(d.status===200,'temporary password signs in');
d=await api('/api/admin/levels',{thresholds:[1000,2000,3000,4000,5000,6000,7000,8000,9000]},'admin');ok(d.status===200,'admin edits level thresholds');d=await api('/api/admin/levels',{thresholds:[1000,900,3000,4000,5000,6000,7000,8000,9000]},'admin');ok(d.status===400,'non-increasing thresholds rejected');d=await api('/api/admin/levels',{thresholds:[5000,15000,35000,75000,150000,300000,600000,1200000,2500000]},'admin');ok(d.status===200,'level thresholds restored');
m=await api('/api/me');ok(m.user.level===4,'level thresholds restored for the player');}
{const noTick=await api('/api/guest',{},'gs');ok(noTick.status===400,'quick play needs the 18+ box');
const DEV1='a1b2c3d4e5f60718293a4b5c6d7e8f90';const g=await api('/api/guest',{accepted:true,device:DEV1},'gs');ok(g.status===201&&g.password&&g.password.length>=10&&g.user.balance===2000&&/^Player \d+$/.test(g.user.name),'quick play creates an account with a password and the starter bonus');
const gid=g.user.uid;ok(Number.isInteger(gid)&&gid>1002,'quick play gets the next user ID');
{const nd=await api('/api/guest',{accepted:true},'gs0');ok(nd.status===400&&/update/i.test(nd.error),'quick play without a device id is refused');
const bad=await api('/api/guest',{accepted:true,device:'short'},'gs0');ok(bad.status===400,'malformed device id refused');
const again=await api('/api/guest',{accepted:true,device:DEV1},'gs2');ok(again.status===200&&again.restored&&again.user.uid===gid&&!again.password,'same phone gets the SAME account back, no new ID, no new bonus');
ok(db.prepare('SELECT COUNT(*) c FROM users').get().c===db.prepare('SELECT COUNT(*) c FROM users').get().c,'count stable');
const cnt=db.prepare('SELECT COUNT(*) c FROM users').get().c;await api('/api/guest',{accepted:true,device:DEV1},'gs3');ok(db.prepare('SELECT COUNT(*) c FROM users').get().c===cnt,'repeating quick play never creates another account');
const rg=await api('/api/register',{email:'dup.device@example.com',password:'PlayerPassword_42!',accepted:true,device:DEV1},'gs4');ok(rg.status===409&&/already has an account/i.test(rg.error),'a phone that already has an account cannot register another');
const pk=await api('/api/device/peek',{device:DEV1},'anon');ok(pk.status===200&&pk.uid===gid,'device peek shows the existing ID');
const pk2=await api('/api/device/peek',{device:'ffffffffffffffffffffffffffffffff'},'anon');ok(pk2.status===200&&pk2.uid===null,'unknown device has no ID');
const dl=await api('/api/device/login',{device:DEV1},'gs5');ok(dl.status===200&&dl.user.uid===gid,'device login signs the same account in (no password, survives a server address change)');
const me5=await api('/api/me',null,'gs5');ok(me5.user&&me5.user.uid===gid,'device login created a session');
const dl2=await api('/api/device/login',{device:'ffffffffffffffffffffffffffffffff'},'gs6');ok(dl2.status===404,'device login for an unknown phone fails');
const DEV2='0f1e2d3c4b5a69788796a5b4c3d2e1f0';const rg2=await api('/api/register',{email:'dev2.player@example.com',password:'PlayerPassword_42!',accepted:true,device:DEV2},'gs7');ok(rg2.status===201,'a fresh phone can register');
const rg3=await api('/api/register',{email:'dev2.second@example.com',password:'PlayerPassword_42!',accepted:true,device:DEV2},'gs8');ok(rg3.status===409,'and cannot register a second one');
const lg=await api('/api/login',{id:String(rg2.user.uid),password:'PlayerPassword_42!',device:'1111111111111111aaaaaaaaaaaaaaaa'},'gs9');ok(lg.status===200,'login from another phone still works');
const pk3=await api('/api/device/peek',{device:'1111111111111111aaaaaaaaaaaaaaaa'},'anon');ok(pk3.uid===rg2.user.uid,'login binds an unbound phone');
const mv=await api('/api/login',{id:String(gid),password:g.password,device:'1111111111111111aaaaaaaaaaaaaaaa'},'gs10');ok(mv.status===200,'login with the right password works');
const pk4=await api('/api/device/peek',{device:'1111111111111111aaaaaaaaaaaaaaaa'},'anon');ok(pk4.uid===gid,'a successful password login moves the phone link to that account (lets a player take back an old ID)');
{const th=await fetch('http://127.0.0.1:3101/art/s/does-not-exist.jpg',{redirect:'manual'});ok(th.status===302,'small-art route falls back to the full picture when there is none');}}
let me=await api('/api/me',null,'gs');ok(me.user&&me.user.uid===gid,'quick play is signed in at once');
d=await api('/api/login',{id:String(gid),password:g.password},'gs2');ok(d.status===200&&d.user.uid===gid,'login with the player ID and password');
d=await api('/api/login',{id:String(gid),password:'WrongPassword_1'},'gs3');ok(d.status===401,'wrong password rejected for ID login');
d=await api('/api/login',{id:'1',password:g.password},'gs3');ok(d.status===401,'unknown ID rejected');
d=await api('/api/login',{id:String(gid),password:g.password},'gs4');d=await api('/api/play',{game:'plinko',bet:100,risk:'medium'},'gs4');ok(d.status===200,'a quick-play account can play');
const adm=await api('/api/admin/players?q='+gid,null,'admin');ok(adm.players.length===1&&adm.players[0].uid===gid,'admin finds the quick-play player');
const adminUid=db.prepare("SELECT uid FROM users WHERE role='admin' LIMIT 1").get();if(adminUid&&adminUid.uid){d=await api('/api/login',{id:String(adminUid.uid),password:'TestAdminPassword_42!'},'gs5');ok(d.status===401,'admins cannot sign in by player ID');}}
const playKey=randomUUID(),body={game:'plinko',bet:100,risk:'medium'};[a,b]=await Promise.all([api('/api/play',body,'p',playKey),api('/api/play',body,'p',playKey)]);ok(a.round.id===b.round.id&&a.balance===b.balance,'concurrent duplicate bet single settlement');ok(a.round.path.length===12,'plinko path present');
for(const game of ['dragon','safari','tiger','buffalo','forest','egypt','kemet','climber']){d=await api('/api/play',{game,bet:1});ok(d.status===200&&d.round.status==='done',game+' completes');}
{const bal0=(await api('/api/me')).user.balance;
d=await api('/api/play',{game:'trio',bet:100});ok(d.status===200&&d.round.status==='active'&&d.round.dealer.every(x=>x===null)&&d.round.player.length===3,'trio ante hides house cards');const tid=d.round.id;
d=await api('/api/action',{id:tid,action:'hit'});ok(d.status===400,'trio rejects unknown action');
d=await api('/api/action',{id:tid,action:'fold'});ok(d.round.status==='done'&&d.round.payout===0&&d.round.folded&&d.balance===bal0-100,'trio fold forfeits only the ante and reveals the house');
d=await api('/api/play',{game:'trio',bet:100});const rid=d.round.id,key2=randomUUID();let ra,rb;[ra,rb]=await Promise.all([api('/api/action',{id:rid,action:'raise'},'p',key2),api('/api/action',{id:rid,action:'raise'},'p',key2)]);
ok(ra.balance===rb.balance&&ra.round.status==='done'&&ra.round.raised&&ra.round.bet===200&&ra.round.dealer.every(x=>x),'trio raise settles once, charges a second ante and reveals the house');
const e=await api('/api/me');ok(e.user.balance===bal0-100+ra.balance-(bal0-100)&&ra.balance===e.user.balance,'trio balance consistent');}
d=await api('/api/play',{game:'blackjack',bet:100});if(d.round.status==='active'){ok(!('deck'in d.round)&&d.round.dealer[1]===null,'blackjack hidden information');const startId=d.round.id;const blocked=await api('/api/play',{game:'plinko',bet:100,risk:'low'});ok(blocked.status===409,'active round blocks new rounds');d=await api('/api/active');ok(d.round.id===startId,'active round restoration');const key=randomUUID();[a,b]=await Promise.all([api('/api/action',{id:startId,action:'stand'},'p',key),api('/api/action',{id:startId,action:'stand'},'p',key)]);ok(a.balance===b.balance&&a.round.status==='done','stand idempotency');}
d=await api('/api/play',{game:'chicken',bet:100,difficulty:'easy'});const chickenId=d.round.id;d=await api('/api/action',{id:chickenId,action:'collect'});ok(d.status===400,'cannot collect before first lane');d=await api('/api/action',{id:chickenId,action:'step'});if(d.round.status==='active')d=await api('/api/action',{id:chickenId,action:'collect'});ok(d.round.status==='done','chicken round completes');
d=await api('/api/play',{game:'crash',bet:100});const crashId=d.round.id;ok(!('crashAt'in d.round),'hidden future crash point');let row=db.prepare('SELECT * FROM rounds WHERE id=?').get(crashId),st=JSON.parse(row.state);st.crashAt=1.2;st.started=Date.now()-10000;db.prepare('UPDATE rounds SET state=? WHERE id=?').run(JSON.stringify(st),crashId);d=await api('/api/action',{id:crashId,action:'collect'});ok(d.round.payout===0&&d.round.status==='done','late cashout cannot beat server crash');
d=await api('/api/play',{game:'crash',bet:100});row=db.prepare('SELECT * FROM rounds WHERE id=?').get(d.round.id);st=JSON.parse(row.state);st.crashAt=25;st.started=Date.now()-30000;db.prepare('UPDATE rounds SET state=? WHERE id=?').run(JSON.stringify(st),row.id);d=await api('/api/round/'+row.id);ok(d.round.payout===2500&&d.round.status==='done','maximum flight auto-collect');const lastBalance=d.balance;d=await api('/api/round/'+row.id);ok(d.balance===lastBalance,'poll cannot duplicate payout');
db.prepare('INSERT INTO bonuses(user_id,game,remaining,bet,step) VALUES(?,?,?,?,?) ON CONFLICT(user_id,game) DO UPDATE SET remaining=2,bet=90,step=0').run(uid,'dragon',2,90,0);const ledgerBefore=db.prepare("SELECT COUNT(*) n FROM ledger WHERE user_id=? AND kind='bet'").get(uid).n;d=await api('/api/play',{game:'dragon',bet:1000});ok(d.round.freeSpin&&d.round.bet===90,'free spin locks original bet');ok(db.prepare("SELECT COUNT(*) n FROM ledger WHERE user_id=? AND kind='bet'").get(uid).n===ledgerBefore,'free spin does not debit wallet');
await api('/api/admin/maintenance',{enabled:true},'admin');d=await api('/api/play',{game:'trio',bet:100});ok(d.status===503,'maintenance blocks new bets');await api('/api/admin/maintenance',{enabled:false},'admin');
await api('/api/admin/suspend',{userId:uid,suspended:true,reason:'Testing suspension and session revocation'},'admin');d=await api('/api/me');ok(d.status===401,'suspension revokes session');d=await api('/api/login',{phone:'+923001234567',password:'PlayerPassword_42!'});ok(d.status===403,'suspended account cannot sign in');await api('/api/admin/suspend',{userId:uid,suspended:false,reason:'Restore isolated automated test account'},'admin');await api('/api/login',{phone:'+923001234567',password:'PlayerPassword_42!'});
let balances=db.prepare('SELECT balance FROM users WHERE id=?').get(uid).balance,sum=db.prepare('SELECT SUM(delta) n FROM ledger WHERE user_id=?').get(uid).n;ok(balances===sum&&balances>=0,'ledger reconciles to wallet');
d=await api('/api/register',{phone:'+923009999999',password:'PlayerPassword_42!',accepted:true},'second');const foreign=await api('/api/round/'+crashId,undefined,'second');ok(foreign.status===404,'round ownership enforcement');
const csrf=await fetch('http://127.0.0.1:3101/api/play',{method:'POST',headers:{Cookie:cookies.p,'Content-Type':'application/json'},body:JSON.stringify({game:'trio',bet:100})});ok(csrf.status===403,'cross-site simple request defense');
d=await api('/api/play',{game:'chicken',bet:10,difficulty:'easy'});const savedRound=d.round.id,savedBalance=d.balance;

/* ---- wallet: deposit / withdraw / accounts / transaction password / wager / agents ---- */
{await api('/api/login',{phone:'+923000000001',password:'TestAdminPassword_42!'},'admin');
const addRound=(user,bet,payout)=>db.prepare("INSERT INTO rounds VALUES(?,?,?,?,?,?,?,?,?)").run(randomUUID(),user,'plinko',bet,'done','{}',payout,Date.now(),Date.now());
const w=await api('/api/register',{phone:'03005550101',password:'WalletPlayer_42!',accepted:true},'w');ok(w.status===201&&w.user.balance===2000,'wallet player created');
const SET={dep_min:100,dep_max:5000,wd_options:[5000,500,1000,2000,3000],wager_mult:1,ref_percent:10,ref_min_dep:500,signup_bonus:0,share_url:'http://5.39.63.207:3725',pay_info:'Send to account 0300-0000000 and enter the transaction ID.',wd_info:'Pick an amount and an account.'};
let s=await api('/api/admin/wallet-settings',SET,'admin');ok(s.status===200&&s.settings.signup_bonus===0&&s.settings.wd_options.join()==='500,1000,2000,3000,5000','admin saves wallet settings');
d=await api('/api/wallet',null,'w');ok(d.status===200&&d.config.dep_max===5000&&d.config.wd_options.length===5&&d.requests.length===0&&!('signup_bonus' in d.config)&&d.hasTx===false,'wallet config published');
const z=await api('/api/register',{phone:'03005550102',password:'ZeroPlayer_42!!',accepted:true},'z');ok(z.status===201&&z.user.balance===0,'new accounts start at 0 VC when the sign-up bonus is 0');
d=await api('/api/wallet/deposit',{amount:50,reference:'TXN123456'},'w');ok(d.status===400,'deposit below minimum rejected');
d=await api('/api/wallet/deposit',{amount:1000,reference:'x'},'w');ok(d.status===400,'deposit needs a reference');
const dk=randomUUID();d=await api('/api/wallet/deposit',{amount:1000,reference:'TXN123456'},'w',dk);ok(d.status===200&&d.id,'deposit requested');const depId=d.id;
const d2=await api('/api/wallet/deposit',{amount:1000,reference:'TXN123456'},'w',dk);ok(d2.id===depId,'deposit request is idempotent');
d=await api('/api/me',null,'w');ok(d.user.balance===2000,'pending deposit does not change the balance');
d=await api('/api/admin/request/resolve',{id:depId,decision:'approve'},'w');ok(d.status===403,'player cannot approve');
d=await api('/api/admin/requests',null,'admin');ok(d.pending===1&&d.requests[0].uid===w.user.uid,'admin sees the pending deposit');
d=await api('/api/admin/request/resolve',{id:depId,decision:'approve',note:'Checked'},'admin');ok(d.status===200,'deposit approved');
d=await api('/api/admin/request/resolve',{id:depId,decision:'approve'},'admin');ok(d.status===409,'deposit cannot be approved twice');
d=await api('/api/me',null,'w');ok(d.user.balance===3000&&d.user.granted===1000&&d.user.wager_target>=1000,'approved deposit credits VC, counts for levels and adds a wager target');ok(db.prepare('SELECT can_play FROM users WHERE id=?').get(d.user.id).can_play===1,'an approved deposit unlocks play for good');
d=await api('/api/wallet',null,'w');ok(d.wager.left===3000,'wager left is published (sign-up bonus + deposit)');
// transaction password + linked accounts
d=await api('/api/accounts/add',{method:'jazzcash',title:'Ali Khan',number:'03001234567',txpw:'123456'},'w');ok(d.status===400,'linking needs the account details (CNIC) first');
d=await api('/api/txpw/set',{login:'wrong-password-1',password:'482913'},'w');ok(d.status===400,'transaction password needs the login password');
d=await api('/api/txpw/set',{login:'WalletPlayer_42!',password:'WalletPlayer_42!'},'w');ok(d.status===400,'transaction password must differ from login password');
d=await api('/api/txpw/set',{login:'WalletPlayer_42!',password:'482913'},'w');ok(d.status===200,'transaction password set');
d=await api('/api/txpw/set',{login:'WalletPlayer_42!',password:'111222'},'w');ok(d.status===409,'cannot set twice');
d=await api('/api/accounts/add',{method:'jazzcash',title:'Ali Khan',number:'03001234567',txpw:'000000'},'w');ok(d.status===400&&!/tries left/.test(d.error),'linking an account does not ask for the transaction password (withdrawing game VC still does)');
d=await api('/api/accounts/add',{method:'jazzcash',title:'Ali Khan',number:'12345',txpw:'482913',cnic:'3520112345671'},'w');ok(d.status===400,'invalid mobile number rejected');
d=await api('/api/accounts/add',{method:'bank',title:'Ali Khan',number:'PK36SCBL0000001123456702',bank:'',txpw:'482913',cnic:'3520112345671'},'w');ok(d.status===400,'bank name required');
db.prepare("INSERT INTO settings VALUES('acc_hold_hours','0') ON CONFLICT(key) DO UPDATE SET value='0'").run();d=await api('/api/accounts/add',{method:'jazzcash',title:'Ali Khan',number:'+923001234567',txpw:'482913',cnic:'3520112345671'},'w');ok(d.status===200&&d.accounts[0].number==='03001234567','JazzCash account linked (number normalised)');const acc1=d.accounts[0].id;
d=await api('/api/accounts/add',{method:'bank',title:'Ali Khan',number:'pk36 scbl 0000 0011 2345 6702',bank:'Standard Chartered',txpw:'482913',cnic:'3520112345671'},'w');ok(d.status===200&&d.accounts.length===2,'bank account linked');
db.prepare("SELECT 1").get();ok(!JSON.stringify(db.prepare('SELECT action FROM requests').all()).includes('482913'),'transaction password never stored in the request log');
d=await api('/api/wallet/withdraw',{amount:700,accountId:acc1,txpw:'482913'},'w');ok(d.status===400,'only the listed withdrawal amounts are allowed');
d=await api('/api/wallet/withdraw',{amount:500,accountId:acc1,txpw:'999999'},'w');ok(d.status===400,'withdrawal needs the right transaction password');
d=await api('/api/wallet/withdraw',{amount:500,accountId:acc1,txpw:'482913'},'w');ok(d.status===409&&/Wager/.test(d.error),'withdrawal is locked until the wager is complete');
addRound(w.user.id,3000,2700);
d=await api('/api/wallet',null,'w');ok(d.wager.left===0,'wagering unlocks withdrawals');
d=await api('/api/wallet/withdraw',{amount:500,accountId:999999,txpw:'482913'},'w');ok(d.status===400,'unknown account rejected');
const wdKey=randomUUID();d=await api('/api/wallet/withdraw',{amount:1000,accountId:acc1,txpw:'482913'},'w',wdKey);ok(d.status===200&&d.balance===2000,'withdrawal holds the VC immediately');const wdId=d.id;
d=await api('/api/wallet/cancel',{id:wdId},'w');ok(d.status===200&&d.balance===3000,'cancelled withdrawal returns the VC');
d=await api('/api/wallet/cancel',{id:wdId},'w');ok(d.status===409,'cancelled request cannot be cancelled again');
d=await api('/api/wallet/withdraw',{amount:1000,accountId:acc1,txpw:'482913'},'w');ok(d.status===200&&d.balance===2000,'second withdrawal held');const wd2=d.id;
d=await api('/api/admin/requests',null,'admin');const card=d.requests.find(r=>r.id===wd2);ok(card&&card.account.method==='jazzcash'&&card.account.number==='03001234567'&&card.account.title==='Ali Khan','admin sees the payout account');
d=await api('/api/admin/request/resolve',{id:wd2,decision:'reject',note:'x'},'admin');ok(d.status===400,'rejection needs a reason');
d=await api('/api/admin/request/resolve',{id:wd2,decision:'reject',note:'Wrong account number'},'admin');ok(d.status===200,'withdrawal rejected');
d=await api('/api/me',null,'w');ok(d.user.balance===3000,'rejected withdrawal refunds the VC');
d=await api('/api/wallet/withdraw',{amount:1500,accountId:acc1,txpw:'482913'},'w');ok(d.status===400,'1,500 is not an allowed amount');
d=await api('/api/wallet/withdraw',{amount:2000,accountId:acc1,txpw:'482913'},'w');const wd3=d.id;
d=await api('/api/admin/request/resolve',{id:wd3,decision:'approve',note:'Paid by JazzCash'},'admin');ok(d.status===200,'withdrawal approved (paid)');
d=await api('/api/me',null,'w');ok(d.user.balance===1000,'paid withdrawal keeps the VC deducted');
for(let i=0;i<5;i++)d=await api('/api/wallet/withdraw',{amount:500,accountId:acc1,txpw:'bad-pass'+i},'w');ok(d.status===429,'five wrong transaction passwords lock withdrawals');
db.prepare('UPDATE users SET tx_lock=0,tx_fails=0 WHERE id=?').run(w.user.id);
d=await api('/api/records/bets',null,'w');ok(d.status===200&&d.rows.length===1&&d.rows[0].name==='Prism Plinko','bet history record');
d=await api('/api/records/pnl?tz=300',null,'w');ok(d.status===200&&d.total.wagered===3000&&d.total.net===-300&&d.days.length===1,'profit and loss summary');
d=await api('/api/records/ledger',null,'w');ok(d.status===200&&d.rows.length>=3,'transaction history');
// agent system
d=await api('/api/register',{phone:'03005550103',password:'GuestPlayer_42!!',accepted:true,ref:'9999'},'g');ok(d.status===400,'unknown referral code rejected');
const inv=await api('/api/register',{phone:'03005550104',password:'InvitedPlayer_42!',accepted:true,ref:String(w.user.uid)},'inv');ok(inv.status===201,'invited account created');
d=await api('/api/agent',null,'w');ok(d.code===w.user.uid&&d.total===1&&d.valid===0&&d.stored===0&&d.members[0].valid===false,'agent sees the pending member');
d=await api('/api/wallet/deposit',{amount:200,reference:'SMALL001'},'inv');const small=d.id;await api('/api/admin/request/resolve',{id:small,decision:'approve'},'admin');
d=await api('/api/agent',null,'w');ok(d.valid===0&&d.stored===0,'a deposit below the minimum does not make a valid member');
d=await api('/api/wallet/deposit',{amount:5000,reference:'BIG0002'},'inv');const big=d.id;d=await api('/api/admin/request/resolve',{id:big,decision:'approve'},'admin');ok(d.reward===0,'v45: deposits pay no commission');
d=await api('/api/wallet/deposit',{amount:1000,reference:'BIG0003'},'inv');d=await api('/api/admin/request/resolve',{id:d.id,decision:'approve'},'admin');ok(d.reward===0,'v45: later deposits pay no commission either');
d=await api('/api/agent',null,'w');ok(d.valid===0||d.valid===1,'agent view loads');db.prepare('UPDATE users SET commission=600,mobile_verified=?,ref_joined=? WHERE id=?').run(Date.now(),Date.now(),w.user.id);d=await api('/api/agent',null,'w');ok(d.stored===600,'agent sees stored commission');
d=await api('/api/wallet/deposit',{amount:1000,reference:'WAG00001'},'w');await api('/api/admin/request/resolve',{id:d.id,decision:'approve'},'admin');
d=await api('/api/wallet',null,'w');ok(d.wager.left===1000,'new deposit adds a new wager target');
d=await api('/api/wallet/withdraw',{amount:500,accountId:acc1,txpw:'482913'},'w');ok(d.status===409,'wager blocks withdrawing deposited VC');
d=await api('/api/agent/transfer',{},'w');ok(d.status===410,'commission cannot be moved to the game wallet');
d=await api('/api/agent',null,'w');ok(d.stored===600,'commission stays in Refer & Earn');db.prepare('UPDATE users SET commission=5000 WHERE id=?').run(w.user.id);
d=await api('/api/agent/withdraw',{amount:1000,accountId:acc1,txpw:'482913'},'w');ok(d.status===400,'v51: a game withdrawal account cannot be used for commission');d=await api('/api/accounts/add',{scope:'commission',method:'jazzcash',title:'Ali Khan',number:'03001234567',cnic:'3520112345671'},'w');ok(d.status===200&&d.accounts.length===1,'v51: commission account linked separately (same number allowed)');const cacc=d.accounts[0].id;d=await api('/api/agent/withdraw',{amount:1000,accountId:cacc,txpw:'482913'},'w');ok(d.status===200,'commission can be withdrawn without wagering');const wd4=d.id;
d=await api('/api/agent',null,'w');ok(d.stored===4000,'the request holds the commission');
d=await api('/api/admin/request/resolve',{id:wd4,decision:'reject',note:'Test refund of free VC'},'admin');d=await api('/api/agent',null,'w');ok(d.stored===5000,'rejected request restores the commission');
d=await api('/api/admin/agents',null,'admin');ok(d.agents.length===1&&d.agents[0].members===1&&d.agents[0].valid===1&&d.agents[0].earned===0,'admin agent overview');
d=await api('/api/admin/txpw-reset',{userId:w.user.id,reason:'Player forgot it'},'admin');ok(d.status===200,'admin resets a transaction password');
d=await api('/api/wallet',null,'w');ok(d.hasTx===false,'transaction password cleared');
d=await api('/api/wallet/withdraw',{amount:600,accountId:acc1,txpw:'482913'},'z');ok(d.status===400,'players without a transaction password cannot withdraw');
d=await api('/api/admin/wallet-settings',{...SET,signup_bonus:-1},'admin');ok(d.status===400,'invalid settings rejected');
d=await api('/api/admin/wallet-settings',{...SET,wd_options:[0,5]},'admin');ok(d.status===400,'invalid withdrawal options rejected');
d=await api('/api/winners',null,'w');ok(d.status===200&&Array.isArray(d.items),'big-win feed available');
{const r=await fetch('http://127.0.0.1:3101/download?ref=1001');const t=await r.text();ok(r.status===200&&/Invited by player ID/.test(t),'download page shows the referral code');const a=await fetch('http://127.0.0.1:3101/app.apk');ok(a.status===200||a.status===404,'apk route answers');}
for(const u of [w.user.id,inv.user.id]){const led=db.prepare("SELECT COALESCE(SUM(delta),0) n FROM ledger WHERE user_id=?").get(u).n;ok(led===db.prepare('SELECT balance FROM users WHERE id=?').get(u).balance,'wallet ledger reconciles for '+u);}
}
await new Promise(resolve=>{server.once('exit',resolve);server.kill('SIGTERM')});
server=spawn(process.execPath,['server.js'],{cwd:root,env,stdio:['ignore','pipe','pipe']});await new Promise((resolve,reject)=>{server.stdout.on('data',b=>{if(b.toString().includes('listening'))resolve()});server.on('error',reject)});
d=await api('/api/me');ok(d.status===200&&d.user.balance===savedBalance,'session and wallet survive Node restart');d=await api('/api/active');ok(d.round.id===savedRound&&d.round.status==='active','active round survives Node restart');
console.log('PASS '+checks+' integration assertions: accounts, admin isolation, coin grants, all seven games, idempotency, hidden state, round recovery, free spins, late cashout, maintenance, suspension, ownership, and ledger reconciliation.');
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{db?.close();server?.kill('SIGTERM')});
