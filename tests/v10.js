'use strict';
process.env.REQUIRE_BINDING=process.env.REQUIRE_BINDING||'1';
/* v11: bet lists, email verification (fake Brevo + fake Gmail SMTP), forgot password by email code, lockout, CNIC rules, support chat */
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),{spawn,spawnSync}=require('child_process'),{randomUUID}=require('crypto'),Database=require('better-sqlite3');
const root=path.resolve(__dirname,'..'),file=path.join(root,'.cache','v10.sqlite');fs.mkdirSync(path.dirname(file),{recursive:true});
for(const x of [file,file+'-wal',file+'-shm',path.join(root,'.cache','secret.key')])try{fs.unlinkSync(x)}catch{}
fs.rmSync(path.join(root,'.cache','support'),{recursive:true,force:true});
const P=3102,MAILCTL='http://127.0.0.1:4778',KEY='xkeysib-'+'a'.repeat(40);
const env={...process.env,PORT:String(P),PUBLIC_URL:'http://127.0.0.1:'+P,TRUST_PROXY:'1',NODE_ENV:'test',ALLOW_BROWSER:'1',SIGNUP_BONUS:'0',DB_PATH:file,MAIL_API:'http://127.0.0.1:4778/v3/smtp/email',SMTP_HOST:'127.0.0.1',SMTP_PORT:'4779',SMTP_PLAIN:'1'};
spawnSync(process.execPath,['manage.js','admin','+923000000001','TestAdminPassword_42!'],{cwd:root,env});
const cookies={};let checks=0;const ok=(v,m)=>{assert(v,m);checks++};
async function api(p,body,who='p',key=randomUUID(),extra={}){const r=await fetch('http://127.0.0.1:'+P+p,{method:body?'POST':'GET',headers:{...(cookies[who]?{Cookie:cookies[who]}:{}),...(body?{'Content-Type':'application/json','X-Velvet-Client':'pilot','Origin':'http://127.0.0.1:'+P,'X-Request-ID':key,'X-Forwarded-For':'10.0.'+(who.charCodeAt(0)%250)+'.1'}:{}),...extra},body:body?JSON.stringify(body):undefined});
 const sc=r.headers.getSetCookie?.()||[];for(const c of sc)if(c.startsWith('velvet_session='))cookies[who]=c.split(';')[0];
 let j={};try{j=await r.json()}catch{}return {status:r.status,...j}}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,ms=8000){const t=Date.now();while(Date.now()-t<ms){if(await fn())return true;await sleep(250)}return false}
async function upload(who,buf,type='image/png',client=true){const r=await fetch('http://127.0.0.1:'+P+'/secure/upload',{method:'POST',headers:{Cookie:cookies[who],'Content-Type':type,...(client?{'X-Velvet-Client':'pilot'}:{}),Origin:'http://127.0.0.1:'+P,'X-Forwarded-For':'10.9.9.9'},body:buf});let j={};try{j=await r.json()}catch{}return {status:r.status,...j}}
let server,fake;
(async()=>{
 fake=spawn(process.execPath,[path.join(__dirname,'fake-mail.js')],{stdio:'ignore'});await sleep(500);
 server=spawn(process.execPath,['server.js'],{cwd:root,env,stdio:['ignore','pipe','pipe']});server.stderr.on('data',b=>process.stderr.write(b));
 await new Promise((res,rej)=>{server.stdout.on('data',b=>{if(b.toString().includes('listening'))res()});server.on('exit',c=>rej(new Error('server exit '+c)))});
 const db=new Database(file);
 let d;
 await api('/api/login',{phone:'+923000000001',password:'TestAdminPassword_42!'},'admin');
 const reg=async(who,email)=>{const r=await api('/api/register',{email,password:'PlayerPassword_42!',accepted:true},who);assert.equal(r.status,201,'register '+email);return r.user};
 const mails=async()=>(await (await fetch(MAILCTL+'/ctl/mails')).json());
 const lastCode=async(to)=>{const m=(await mails()).mails.filter(x=>x.to===to).pop();const c=m&&/\b(\d{6})\b/.exec(m.text);return c?c[1]:null};
 const A=await reg('a','ali.one@example.com'),B=await reg('b','sara.two@example.com'),C=await reg('c','omar.three@example.com');
 const EA='ali.one@example.com',EB='sara.two@example.com';
 for(const u of [A,B,C])db.prepare('INSERT INTO ledger(user_id,delta,balance,kind,actor,reason,created) VALUES(?,?,?,?,?,?,?)').run(u.id,0,0,'noop',null,'t',Date.now());
 for(const u of [A,B,C])await api('/api/admin/grant',{userId:u.id,amount:20000,reason:'test funds for v10'},'admin');

 /* ---- bet lists ---- */
 d=await api('/api/play',{game:'dragon',bet:1},'a');ok(d.status===200,'slots accept 1');
 d=await api('/api/play',{game:'dragon',bet:20},'a');ok(d.status===400,'slots reject 20 (not in the slot list)');
 d=await api('/api/play',{game:'plinko',bet:5,risk:'low'},'a');ok(d.status===400,'plinko rejects 5');
 d=await api('/api/play',{game:'plinko',bet:20,risk:'low'},'a');ok(d.status===200,'plinko accepts 20');
 d=await api('/api/play',{game:'crash',bet:10000},'a');ok(d.status===200,'crash accepts 10000');
 await api('/api/action',{id:d.round?.id,action:'collect'},'a');
 d=await api('/api/play',{game:'crash',bet:2000},'a');ok(d.status===400,'crash rejects 2000');

 /* ---- registration rules ---- */
 d=await api('/api/register',{phone:'03001119999',password:'PlayerPassword_42!',accepted:true},'x');ok(d.status===400&&/email/i.test(d.error),'phone-number sign-up is closed (email only)');
 d=await api('/api/register',{email:'not-an-email',password:'PlayerPassword_42!',accepted:true},'x');ok(d.status===400&&/valid email/.test(d.error),'bad email refused');
 d=await api('/api/register',{email:'x@mailinator.com',password:'PlayerPassword_42!',accepted:true},'x');ok(d.status===400&&/temporary/.test(d.error),'throw-away inbox refused');
 d=await api('/api/register',{email:'ALI.ONE@Example.com',password:'PlayerPassword_42!',accepted:true},'x');ok(d.status===409,'email is case-insensitive unique');
 const G=await reg('g','John.Doe+one@Gmail.com');ok(G.phone==='johndoe@gmail.com','Gmail dots and +tags are normalised');
 d=await api('/api/register',{email:'j.o.h.n.d.o.e+two@googlemail.com',password:'PlayerPassword_42!',accepted:true},'x');ok(d.status===409,'Gmail aliases cannot make a second account');
 d=await api('/api/login',{email:'JOHNDOE+zzz@gmail.com',password:'PlayerPassword_42!'},'g2');ok(d.status===200,'sign in with any spelling of the Gmail address');
 d=await api('/api/login',{email:'ali.one@example.com',password:'nope-nope-nope'},'x');ok(d.status===401&&/email or password/i.test(d.error),'wrong password message');

 /* ---- mail not configured: nothing blocks, verification says so ---- */
 d=await api('/api/verify/send',{},'a');ok(d.status===503,'verify explains email is not set up');
 let me=await api('/api/me',null,'a');ok(me.safety&&me.safety.configured===false&&me.safety.needVerify===false,'me.safety unconfigured');
 d=await api('/api/reset/start',{email:EA});ok(d.status===503,'reset says it is not switched on');
 d=await api('/api/admin/safety',{provider:'sms',from:'a@example.com',key:KEY},'admin');ok(d.status===400,'unknown provider refused');
 d=await api('/api/admin/safety',{provider:'brevo',from:'nope',key:KEY},'admin');ok(d.status===400,'sender must be an email');
 d=await api('/api/admin/safety',{provider:'brevo',from:'noreply@example.com',key:'short'},'admin');ok(d.status===400,'obviously wrong Brevo key refused');
 d=await api('/api/admin/safety',{provider:'gmail',from:'noreply@example.com',key:'abcdabcdabcdabcd'},'admin');ok(d.status===400&&/gmail/i.test(d.error),'Gmail provider needs a gmail address');
 d=await api('/api/admin/safety',{provider:'gmail',from:'velvet@gmail.com',key:'tooshort'},'admin');ok(d.status===400,'Gmail app password must be 16 letters');
 d=await api('/api/admin/safety/test',{to:'me@example.com'},'admin');ok(d.status===400,'test needs saved settings');
 d=await api('/api/admin/safety',{provider:'brevo',from:'noreply@example.com',name:'Sitara Royale',key:'xkeysib-'+'b'.repeat(40),holdHours:24},'admin');ok(d.status===200&&d.configured&&d.hasKey&&!JSON.stringify(d).includes('bbbbbbbb'),'settings saved; key never returned');
 d=await api('/api/admin/safety/test',{to:'me@example.com'},'admin');ok(d.status===200&&d.ok===false&&/rejected the API key/.test(d.error),'wrong Brevo key is reported in plain words');
 d=await api('/api/admin/safety',{provider:'brevo',from:'noreply@example.com',key:KEY},'admin');ok(d.status===200,'correct key saved');
 ok(!JSON.stringify(db.prepare("SELECT * FROM settings WHERE key LIKE 'mail_%'").all()).includes(KEY),'key is stored encrypted');
 d=await api('/api/admin/safety',null,'admin');ok(d.hasKey&&!JSON.stringify(d).includes('aaaaaaaa'),'GET safety hides the key');
 d=await api('/api/admin/safety/test',{to:'me@example.com'},'admin');ok(d.ok===true,'test email sent');
 let M=(await mails()).mails;ok(M.length===1&&M[0].to==='me@example.com'&&M[0].from==='noreply@example.com','fake Brevo received the test mail');
 await fetch(MAILCTL+'/ctl/fail');d=await api('/api/admin/safety/test',{to:'me@example.com'},'admin');ok(d.ok===false&&/Brevo error 503/.test(d.error),'provider outage is reported');

 /* ---- strict mode ---- */
 me=await api('/api/me',null,'a');ok(me.safety.needVerify===true&&me.safety.email==='al•••@example.com','strict mode flags unverified players (masked email shown)');
 d=await api('/api/play',{game:'plinko',bet:20,risk:'low'},'a');ok(d.status===403&&d.code==='verify','strict mode blocks unverified play');
 d=await api('/api/table/roulette/bet',{spot:'red',amount:10},'a');ok(d.status===403&&d.code==='verify','strict mode blocks table bets');
 d=await api('/api/table/roulette',null,'a');ok(d.status===200,'unverified players can still watch a table');

 /* ---- verify email ---- */
 d=await api('/api/verify/send',{},'a');ok(d.status===200&&d.sent&&d.email==='al•••@example.com','code sent');
 let code=await lastCode(EA);ok(/^\d{6}$/.test(code),'a 6-digit code arrived');
 M=(await mails()).mails.filter(x=>x.to===EA);ok(M.length===1&&/Sitara Royale code/.test(M[0].subject),'mail has a clear subject');
 d=await api('/api/verify/send',{},'a');ok(d.status===429&&/wait/.test(d.error),'resend has a cooldown');
 d=await api('/api/verify/status',null,'a');ok(d.resendIn>0&&d.verified===false,'status reports the cooldown');
 d=await api('/api/verify/confirm',{code:'12'},'a');ok(d.status===400,'malformed code refused');
 d=await api('/api/verify/confirm',{code:code==='000000'?'111111':'000000'},'a');ok(d.status===400&&/not correct/.test(d.error),'wrong code refused');
 d=await api('/api/verify/confirm',{code},'a');ok(d.status===200&&d.verified===true,'right code verifies');
 d=await api('/api/play',{game:'plinko',bet:20,risk:'low'},'a');ok(d.status===200,'verified player can play');
 await api('/api/verify/confirm',{code},'a');
 /* B: five wrong guesses burn the code */
 await api('/api/verify/send',{},'b');let cb=await lastCode(EB);const bad=cb==='000000'?'111111':'000000';
 for(let i=0;i<5;i++)await api('/api/verify/confirm',{code:bad},'b');
 d=await api('/api/verify/confirm',{code:cb},'b');ok(d.status===429,'five wrong guesses lock that code');
 db.prepare("UPDATE email_codes SET created=created-120000 WHERE user_id=?").run(B.id);
 d=await api('/api/verify/send',{},'b');ok(d.status===200,'new code after the cooldown');cb=await lastCode(EB);
 db.prepare("UPDATE email_codes SET expires=?").run(Date.now()-1000);
 d=await api('/api/verify/confirm',{code:cb},'b');ok(d.status===410,'expired code refused');
 db.prepare("UPDATE email_codes SET created=created-120000 WHERE user_id=?").run(B.id);
 d=await api('/api/verify/send',{},'b');cb=await lastCode(EB);d=await api('/api/verify/confirm',{code:cb},'b');ok(d.status===200&&d.verified,'B verifies');
 /* hourly cap */
 db.prepare("DELETE FROM email_codes").run();for(let i=0;i<5;i++)db.prepare("INSERT INTO email_codes(user_id,kind,code_hash,expires,created) VALUES(?,?,?,?,?)").run(C.id,'verify','00',Date.now()+1e6,Date.now()-61000-i*1000);
 d=await api('/api/verify/send',{},'c');ok(d.status===429&&/hour/.test(d.error),'at most 5 codes per hour');
 db.prepare("DELETE FROM email_codes").run();
 /* sign-up mails a code by itself once email is set up */
 const D=await reg('d','new.player@example.com');ok(await until(async()=>!!(await lastCode('new.player@example.com'))),'registering sends the first code automatically');
 /* provider outage when sending a code */
 await fetch(MAILCTL+'/ctl/fail');d=await api('/api/verify/send',{},'c');ok(d.status===502&&/could not send/i.test(d.error),'send failure is explained');
 ok(db.prepare("SELECT COUNT(*) n FROM email_codes WHERE user_id=?").get(C.id).n===0,'failed send leaves no code behind');

 /* ---- forgot password by email ---- */
 d=await api('/api/reset/start',{email:'not-an-email'});ok(d.status===400,'reset needs an email');
 d=await api('/api/reset/start',{email:'nobody@example.com'});ok(d.status===200&&d.ok,'unknown email gets the same answer (no account enumeration)');
 ok((await mails()).mails.every(x=>x.to!=='nobody@example.com'),'no mail goes to unknown addresses');
 d=await api('/api/reset/start',{email:EA});ok(d.status===200,'reset start');const rc=await lastCode(EA);ok(/^\d{6}$/.test(rc),'reset code mailed');
 d=await api('/api/reset/complete',{email:EA,code:'000000'===rc?'111111':'000000',password:'BrandNewPass_9999'});ok(d.status===400,'wrong reset code refused');
 d=await api('/api/reset/complete',{email:EA,code:rc,password:'short'});ok(d.status===400,'weak new password refused');
 d=await api('/api/reset/complete',{email:EA,code:rc,password:'BrandNewPass_9999'});ok(d.status===200,'password reset');
 d=await api('/api/reset/complete',{email:EA,code:rc,password:'AnotherPass_88888'});ok(d.status===410,'a reset code works once');
 d=await api('/api/me',null,'a');ok(d.status===401,'old sessions are signed out');
 d=await api('/api/login',{email:EA,password:'PlayerPassword_42!'},'a2');ok(d.status===401,'old password dead');
 d=await api('/api/login',{email:EA,password:'BrandNewPass_9999'},'a');ok(d.status===200,'new password works');
 d=await api('/api/reset/start',{email:'new.player@example.com'});const rd=await lastCode('new.player@example.com');
 db.prepare("UPDATE email_codes SET created=created-120000").run();
 d=await api('/api/reset/start',{email:'new.player@example.com'});ok(d.status===200,'second reset request');
 const rd2=await lastCode('new.player@example.com');d=await api('/api/reset/complete',{email:'new.player@example.com',code:rd2,password:'BrandNewPass_7777'});ok(d.status===200,'reset by an unverified player works');
 ok(db.prepare('SELECT verified FROM users WHERE id=?').get(D.id).verified>0,'a successful reset also proves the email');

 /* ---- Gmail provider (own SMTP client) ---- */
 d=await api('/api/admin/safety',{provider:'gmail',from:'velvet@gmail.com',name:'Sitara Royale',key:'abcd abcd abcd abcd'},'admin');ok(d.status===200&&d.provider==='gmail','Gmail provider saved');
 d=await api('/api/admin/safety/test',{to:'zed@example.com'},'admin');ok(d.ok===true,'SMTP test mail sent');
 let sm=(await mails()).smtp;ok(sm.length===1&&sm[0].to==='zed@example.com'&&sm[0].from==='velvet@gmail.com'&&/test email/.test(sm[0].text),'fake SMTP received a well-formed message');
 d=await api('/api/admin/safety',{provider:'gmail',from:'velvet@gmail.com',key:'wxyzwxyzwxyzwxyz'},'admin');d=await api('/api/admin/safety/test',{to:'zed@example.com'},'admin');ok(d.ok===false&&/App password/i.test(d.error),'wrong Gmail app password is explained');
 d=await api('/api/admin/safety',{provider:'gmail',from:'velvet@gmail.com',key:'abcdabcdabcdabcd'},'admin');
 await api('/api/verify/send',{},'g');sm=(await mails()).smtp;ok(sm.length===2&&/Sitara Royale/.test(sm[1].hdr)&&/\b\d{6}\b/.test(sm[1].text)&&sm[1].to==='johndoe@gmail.com','verification code also goes out through SMTP');
 d=await api('/api/admin/safety',{provider:'brevo',from:'noreply@example.com',key:KEY,mode:'strict'},'admin');ok(d.status===200&&d.provider==='brevo','back to Brevo');
 d=await api('/api/admin/safety',{clearMail:true},'admin');ok(d.configured===false,'admin can switch email off');
 d=await api('/api/play',{game:'plinko',bet:20,risk:'low'},'c');ok(d.status===200,'with email off nobody is blocked');
 d=await api('/api/admin/safety',{provider:'brevo',from:'noreply@example.com',key:KEY},'admin');ok(d.configured,'switched back on');
 await api('/api/admin/safety',{mode:'withdraw'},'admin');d=await api('/api/play',{game:'plinko',bet:20,risk:'low'},'c');ok(d.status===403&&d.code==='verify','old "withdraw only" setting is ignored: unverified players still cannot play');
 /* ---- once only: accounts that existed before the rule are never asked ---- */
 {const old=db.prepare("SELECT value FROM settings WHERE key='verify_from'").get().value;db.prepare("UPDATE settings SET value=? WHERE key='verify_from'").run(String(Date.now()+1e9));
  me=await api('/api/me',null,'c');ok(me.safety.needVerify===false&&me.safety.verified===true,'accounts created before the one-time rule are not asked to verify');
  d=await api('/api/play',{game:'plinko',bet:20,risk:'low'},'c');ok(d.status===200,'and they can play without a code');
  db.prepare("UPDATE settings SET value=? WHERE key='verify_from'").run(old);me=await api('/api/me',null,'c');ok(me.safety.needVerify===true,'new accounts (after the cutoff) are still asked once');}
 await api('/api/admin/safety',{mode:'strict'},'admin');

 /* ---- login lockout ---- */
 for(let i=0;i<8;i++)d=await api('/api/login',{email:'omar.three@example.com',password:'wrong-password-'+i},'c9');
 d=await api('/api/login',{email:'omar.three@example.com',password:'PlayerPassword_42!'},'c9');ok(d.status===429&&/Too many/.test(d.error),'8 wrong passwords lock the account for a while');
 d=await api('/api/admin/unlock-login',{userId:C.id},'admin');ok(d.status===200,'admin can unlock');
 d=await api('/api/login',{email:'omar.three@example.com',password:'PlayerPassword_42!'},'c');ok(d.status===200,'login works after unlock');

 /* ---- CNIC + payout accounts ---- */
 d=await api('/api/txpw/set',{password:'482913',login:'BrandNewPass_9999'},'a');ok(d.status===200,'A sets tx password');
 d=await api('/api/txpw/set',{password:'482913',login:'PlayerPassword_42!'},'b');ok(d.status===200,'B sets tx password');
 const add=(who,o)=>api('/api/accounts/add',{method:'jazzcash',title:'Ali Khan',number:'03001234567',txpw:'482913',...o},who);
 d=await add('a',{});ok(d.status===400&&/ID card/.test(d.error),'CNIC is mandatory');
 d=await add('a',{cnic:'12345'});ok(d.status===400,'CNIC must be 13 digits');
 d=await add('a',{cnic:'35201-1234567-1'});ok(d.status===200&&d.accounts.length===1,'CNIC with dashes accepted and normalised');const accA=d.accounts[0].id;
 const row=db.prepare('SELECT cnic_enc,cnic_hash FROM users WHERE id=?').get(A.id);ok(row.cnic_enc&&!row.cnic_enc.includes('3520112345671')&&row.cnic_hash.length===64,'CNIC stored encrypted + hashed');
 ok(!JSON.stringify(db.prepare('SELECT * FROM requests').all()).includes('3520112345671'),'CNIC never lands in the idempotency log');
 d=await add('a',{cnic:'3520199999999',number:'03007654321'});ok(d.status===409&&/different/.test(d.error),'an account cannot switch to another ID card');
 d=await add('b',{cnic:'3520112345671',number:'03111111111'});ok(d.status===409&&/already linked to another game account/.test(d.error),'one ID card = one game account');
 d=await add('b',{cnic:'3520155555555'});ok(d.status===409&&/account number is already linked/.test(d.error),'one payout number = one game account');
 d=await api('/api/accounts/delete',{id:accA,txpw:'482913'},'a');ok(d.status===403&&/Support/.test(d.error),'players cannot delete linked accounts');
 /* verified requirement for linking + first withdrawal */
 d=await add('c',{cnic:'3520100000001',number:'03222222222'});ok(d.status===200,'v49: linking needs no transaction password');
 /* hold period */
 db.prepare('UPDATE users SET balance=balance+5000 WHERE id=?').run(A.id);db.prepare('UPDATE users SET wager_target=0 WHERE id=?').run(A.id);
 d=await api('/api/wallet/withdraw',{amount:500,accountId:accA,txpw:'482913'},'a');ok(d.status===200,'v50: a newly linked account can withdraw straight away (no 24 h wait)');
 d=await api('/api/wallet/withdraw',{amount:500,accountId:accA,txpw:'482913'},'a');ok(d.status===200,'second withdrawal works');
 d=await api('/api/admin/requests?status=pending',null,'admin');const wr=(d.requests||[]).find(r=>r.kind==='withdraw');ok(wr&&wr.account&&/•{9}5671/.test(JSON.stringify(wr.account)),'admin sees masked CNIC in withdrawal');
 ok(!JSON.stringify(wr).includes('3520112345671'),'admin list never shows the full CNIC');
 /* withdrawal needs verified phone */
 db.prepare('UPDATE users SET verified=0 WHERE id=?').run(B.id);
 d=await api('/api/wallet/withdraw',{amount:500,accountId:1,txpw:'482913'},'b');ok(!(d.status===403&&/Verify your email/.test(d.error||'')),'email verification is not asked again at withdrawal (it happens once, at registration)');

 /* ---- support chat ---- */
 d=await api('/api/support/categories',null,'a');ok(d.categories.length>=6&&d.categories.some(c=>c.id==='remove_account'),'categories listed');
 d=await api('/api/support/open',{category:'nope'},'a');ok(d.status===400,'unknown category rejected');
 d=await api('/api/support/open',{category:'remove_account'},'a');ok(d.status===200&&d.id,'open thread');const tid=d.id;
 d=await api('/api/support/open',{category:'remove_account'},'a');ok(d.id===tid,'one open thread per topic');
 d=await api('/api/support/thread/'+tid,null,'a');ok(d.messages.length===1&&d.messages[0].sender==='system'&&/FRONT/.test(d.messages[0].body)&&/BACK/.test(d.messages[0].body)&&/selfie/i.test(d.messages[0].body),'instructions are auto-posted with ID-card steps');
 d=await api('/api/support/thread/'+tid,null,'b');ok(d.status===404,'other players cannot read a thread');
 d=await api('/api/support/send',{threadId:tid,text:''},'a');ok(d.status===400,'empty message refused');
 const png=Buffer.concat([Buffer.from([0x89,0x50,0x4E,0x47,0x0D,0x0A,0x1A,0x0A]),Buffer.alloc(200,7)]);
 d=await upload('a',Buffer.from('<html>not an image</html>'),'image/png');ok(d.status===415,'fake image refused (magic bytes)');
 d=await upload('a',png,'image/png',false);ok(d.status===403,'upload needs the game client header');
 d=await upload('a',Buffer.alloc(3.2*1024*1024,1),'image/png');ok(d.status===413||d.status===415,'oversized photo refused');
 d=await upload('a',png);ok(d.status===200&&/^[a-f0-9]{32}$/.test(d.id),'photo uploaded');const f1=d.id;
 d=await api('/api/support/send',{threadId:tid,text:'ID front',fileId:f1},'a');ok(d.status===200,'message with photo sent');
 d=await api('/api/support/send',{threadId:tid,text:'x',fileId:'0'.repeat(32)},'a');ok(d.status===400,'unknown photo id refused');
 let r=await fetch('http://127.0.0.1:'+P+'/secure/support/'+f1,{headers:{Cookie:cookies.a}});ok(r.status===200&&r.headers.get('content-type')==='image/png','owner can view the photo');
 r=await fetch('http://127.0.0.1:'+P+'/secure/support/'+f1,{headers:{Cookie:cookies.b}});ok(r.status===404,'other player cannot view the photo');
 r=await fetch('http://127.0.0.1:'+P+'/secure/support/'+f1);ok(r.status===401,'anonymous cannot view the photo');
 r=await fetch('http://127.0.0.1:'+P+'/secure/support/'+f1,{headers:{Cookie:cookies.admin}});ok(r.status===200,'admin can view the photo');
 d=await api('/api/admin/support',null,'a');ok(d.status===403,'players cannot open the admin inbox');
 d=await api('/api/admin/support',null,'admin');ok(d.unread===1&&d.threads[0].id===tid&&d.threads[0].unread===1&&d.threads[0].phone===EA,'admin sees the unread messages with the player');
 d=await api('/api/admin/support/unread',null,'admin');ok(d.count===1,'admin unread count for the badge');
 d=await api('/api/admin/support/thread/'+tid,null,'admin');ok(d.messages.length===2&&d.user.cnic==='3520112345671'&&d.user.accounts.length===1&&d.user.phone===EA,'admin sees the full thread, CNIC and linked accounts');
 d=await api('/api/admin/support/unread',null,'admin');ok(d.count===0,'reading clears the admin badge');
 d=await api('/api/support/unread',null,'a');ok(d.count===0,'no player unread yet');
 d=await api('/api/admin/support/reply',{threadId:tid,text:'Thanks, checking your photos.'},'admin');ok(d.status===200,'admin replies');
 d=await api('/api/support/unread',null,'a');ok(d.count===1,'player is notified of the reply');
 d=await api('/api/support/threads',null,'a');ok(d.threads[0].unread===1&&/checking/.test(d.threads[0].last),'thread list shows unread');
 d=await api('/api/support/thread/'+tid+'?after=2',null,'a');ok(d.messages.length===1&&d.messages[0].sender==='admin','incremental fetch + marks read');
 d=await api('/api/support/unread',null,'a');ok(d.count===0,'unread cleared after reading');
 d=await api('/api/admin/account/remove',{accountId:accA,reason:'ok',releaseCnic:true,threadId:tid},'admin');ok(d.status===400,'removal needs a real reason');
 d=await api('/api/admin/account/remove',{accountId:accA,reason:'ID verified by support',releaseCnic:true,threadId:tid},'admin');ok(d.status===200&&d.released,'admin removes the account and releases the ID card');
 d=await api('/api/wallet',null,'a');ok(d.accounts.length===0,'account gone');
 d=await api('/api/support/unread',null,'a');ok(d.count===1,'player is told');
 d=await api('/api/admin/support/status',{threadId:tid,status:'resolved'},'admin');ok(d.status===200,'admin marks solved');
 d=await api('/api/admin/support?status=open',null,'admin');ok(!d.threads.some(t=>t.id===tid),'solved thread leaves the open list');
 d=await api('/api/support/send',{threadId:tid,text:'one more question'},'a');ok(d.status===200,'player can reopen by writing');
 d=await api('/api/admin/support?status=open',null,'admin');ok(d.threads.some(t=>t.id===tid&&t.unread===1),'thread reopened with unread');
 /* the released ID card can now go to another account */
 db.prepare('UPDATE users SET verified=? WHERE id=?').run(Date.now(),B.id);
 d=await add('b',{cnic:'3520112345671',number:'03111111111'});ok(d.status===200,'released ID card can be linked by its rightful account');
 {const g=await api('/api/guest',{accepted:true,device:'beadfeedbeadfeedbeadfeedbeadfeed'},'gq');ok(g.status===201,'quick-play account for binding');
  d=await api('/api/bind/email/send',{email:'x'},'gq');ok(d.status===400,'bind: invalid email rejected');
  d=await api('/api/bind/email/send',{email:EA},'gq');ok(d.status===409,'bind: email used by another account rejected');
  const NE='guest.bind@example.com';const before=(await mails()).mails.length;
  d=await api('/api/bind/email/send',{email:NE},'gq');ok(d.status===200&&d.sent,'bind: code is sent');
  const code=await lastCode(NE);ok(/^\d{6}$/.test(code||''),'bind: code arrives by email');
  d=await api('/api/bind/email/confirm',{email:NE,code:code==='000000'?'111111':'000000'},'gq');ok(d.status===400,'bind: wrong code rejected');
  d=await api('/api/bind/email/confirm',{email:'other.addr@example.com',code},'gq');ok(d.status===400,'bind: code does not work for a different email');
  d=await api('/api/bind/email/confirm',{email:NE,code},'gq');ok(d.status===200&&d.ok,'bind: correct code binds the email');
  d=await api('/api/login',{email:NE,password:g.password},'gq2');ok(d.status===200&&d.user.uid===g.user.uid,'bind: the same password now works with the email');
  d=await api('/api/promo/summary',null,'gq');ok(d.emailState==='verified','bind: summary shows the email as verified');
  d=await api('/api/bind/email/send',{email:'again@example.com'},'gq');ok(d.status===400,'bind: cannot bind a second email');
  d=await api('/api/bind/phone',{phone:'12'},'gq');ok(d.status===400,'bind: bad phone rejected');
  d=await api('/api/bind/phone',{phone:'03211234567'},'gq');ok(d.status===200&&d.verified===false,'bind: phone saved as not verified');
  d=await api('/api/bind/phone',{phone:'+923211234567'},'a');ok(d.status===409,'bind: same phone cannot be linked to two accounts');
  d=await api('/api/promo/summary',null,'gq');ok(d.mobile&&d.mobileVerified===false,'bind: summary shows the phone');}
 console.log('PASS v11 backend ('+checks+' checks): bet lists, email sign-up/verification (Brevo + Gmail SMTP), reset by email, lockout, CNIC rules, support chat');
 process.exitCode=0;
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{try{server.kill()}catch{}try{fake.kill()}catch{}setTimeout(()=>process.exit(process.exitCode),200)});
