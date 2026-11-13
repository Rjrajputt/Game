'use strict';
/* v11 browser test: email sign-up, verify bar/page with e-mailed code (fake Brevo), forgot password by email, bank CNIC, support chat (player + admin), bet chips */
const {chromium}=require('playwright'),{spawn,spawnSync}=require('child_process'),path=require('path'),fs=require('fs'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),P=3103,BASE='http://127.0.0.1:'+P,SHOTS=process.env.SHOTS||'/home/user/pwtest/shots10';
fs.mkdirSync(SHOTS,{recursive:true});
const file=path.join(root,'.cache','ui10.sqlite');for(const x of [file,file+'-wal',file+'-shm'])try{fs.unlinkSync(x)}catch{}
fs.rmSync(path.join(root,'.cache','support'),{recursive:true,force:true});
const KEY='xkeysib-'+'a'.repeat(40),MC='http://127.0.0.1:4778';
const env={...process.env,PORT:String(P),PUBLIC_URL:BASE,TRUST_PROXY:'1',NODE_ENV:'test',ALLOW_BROWSER:'1',SIGNUP_BONUS:'2000',DB_PATH:file,MAIL_API:MC+'/v3/smtp/email',SMTP_HOST:'127.0.0.1',SMTP_PORT:'4779',SMTP_PLAIN:'1'};
spawnSync(process.execPath,['manage.js','admin','+923000000009','AdminTestPassword_1!'],{cwd:root,env});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));let checks=0;const ok=(v,m)=>{if(!v)throw new Error('FAIL: '+m);checks++;};
const codeFor=async(to,re)=>{for(let i=0;i<20;i++){const m=(await (await fetch(MC+'/ctl/mails')).json()).mails.filter(x=>x.to===to&&re.test(x.subject)).pop();if(m)return /\b(\d{6})\b/.exec(m.text)[1];await sleep(250)}throw new Error('no mail for '+to)};
let server,fake,browser;
(async()=>{
 fake=spawn(process.execPath,[path.join(__dirname,'fake-mail.js')],{stdio:'ignore'});await sleep(500);
 server=spawn(process.execPath,['server.js'],{cwd:root,env,stdio:['ignore','pipe','pipe']});server.stderr.on('data',b=>process.stderr.write(b));
 await new Promise((res,rej)=>{server.stdout.on('data',b=>{if(b.toString().includes('listening'))res()});server.on('exit',c=>rej(new Error('server exit '+c)))});
 browser=await chromium.launch();
 const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});const page=await ctx.newPage();global.__pages=[page];
 const errors=[];page.on('response',async r=>{if(r.url().includes('/secure/upload'))console.log('UPLOAD',r.status(),await r.text().catch(()=>''))});page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource/.test(m.text()))errors.push(m.text())});
 /* admin API client for setup */
 const hdr={'Content-Type':'application/json','X-Velvet-Client':'pilot',Origin:BASE};let adminCookie='';
 const aapi=async(p,b)=>{const r=await fetch(BASE+p,{method:b?'POST':'GET',headers:{...hdr,Cookie:adminCookie,'X-Request-ID':[...Array(20)].map(()=>Math.random().toString(36)[2]).join('')},body:b?JSON.stringify(b):undefined});const c=r.headers.getSetCookie?.().find(x=>x.startsWith('velvet_session='));if(c)adminCookie=c.split(';')[0];return {status:r.status,...(await r.json().catch(()=>({})))}};
 await aapi('/api/login',{phone:'+923000000009',password:'AdminTestPassword_1!'});

 /* ---- sign up (email sender off) ---- */
 await page.goto(BASE+'/');await page.waitForSelector('#auth');
 ok(await page.locator('#forgot-link').isVisible(),'forgot link visible');
 await page.screenshot({path:SHOTS+'/01-auth.png'});
 await page.click('[data-auth=register]');await page.fill('#email','ui.player@example.com');await page.fill('#password','PlayerPassword_42!');await page.check('#accepted');await page.click('#auth-submit');
 await page.waitForSelector('#game-grid .tile3',{timeout:15000});
 ok(await page.locator('#verify-bar').isHidden(),'no verify bar while email is off');
 /* ---- admin switches email verification on ---- */
 let r=await aapi('/api/admin/safety',{provider:'brevo',from:'noreply@example.com',key:KEY,holdHours:0});ok(r.status===200&&r.configured,'email sender configured');
 await page.reload();await page.waitForSelector('#vg-code',{timeout:12000});
 ok(await page.locator('#app').isHidden(),'the game is hidden behind the code screen');
 await page.waitForFunction(()=>/SEND A NEW CODE IN/.test(document.querySelector('#vg-send').textContent),null,{timeout:8000});ok(true,'code is mailed automatically and the resend button counts down');
 await page.screenshot({path:SHOTS+'/02-verify.png'});
 await page.fill('#vg-code','000000');await page.waitForFunction(()=>/not correct/.test(document.querySelector('#vg-err').textContent),null,{timeout:6000});ok(true,'wrong code explained');
 ok(await page.locator('#app').isHidden(),'still locked after a wrong code');
 const vcode=await codeFor('ui.player@example.com',/Velvet Royale code/);
 await page.fill('#vg-code',vcode);
 await page.waitForSelector('#game-grid .tile3',{timeout:12000});ok(await page.locator('#verify-gate.show').count()===0,'right code opens the game');
 ok(await page.locator('#verify-bar').isHidden(),'verify bar not shown once verified');
 await page.evaluate(()=>openVerify());await page.waitForFunction(()=>document.body.innerText.includes('EMAIL VERIFIED'),null,{timeout:8000});await page.screenshot({path:SHOTS+'/03-verified.png'});ok(true,'verify page shows verified');
 await page.evaluate(()=>closePage());await sleep(300);

 /* ---- brand-new sign-up: the code popup appears straight away ---- */
 const c3=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});const p3=await c3.newPage();global.__pages.push(p3);p3.on('pageerror',e=>errors.push('p3: '+e.message));
 await p3.goto(BASE+'/');await p3.waitForSelector('#auth');await p3.click('[data-auth=register]');await p3.fill('#email','second.player@example.com');await p3.fill('#password','PlayerPassword_42!');await p3.check('#accepted');await p3.click('#auth-submit');
 await p3.waitForSelector('#vg-code',{timeout:12000});ok(await p3.locator('#app').isHidden(),'sign-up shows the code popup before the game');
 await p3.screenshot({path:SHOTS+'/02c-signup-gate.png'});
 const c3code=await codeFor('second.player@example.com',/Velvet Royale code/);
 await p3.fill('#vg-code',c3code);await p3.waitForSelector('#game-grid .tile3',{timeout:12000});ok(true,'new player enters after the right code');
 await p3.reload();await p3.waitForSelector('#game-grid .tile3',{timeout:12000});ok(await p3.locator('#verify-gate.show').count()===0,'verified player is not asked again');

 /* ---- bet chips (non-slot vs slot) ---- */
 await page.evaluate(()=>openGame('plinko'));await page.waitForSelector('#chip-row [data-v]');
 let chips=await page.$$eval('#chip-row [data-v]',e=>e.map(x=>x.dataset.v));ok(chips.join()==='10,20,50,100,500,1000,5000,10000','plinko chips '+chips);
 await page.screenshot({path:SHOTS+'/04-plinko-chips.png'});
 await page.evaluate(()=>leaveGame());await sleep(300);
 await page.evaluate(()=>openGame('dragon'));await page.waitForSelector('#bet-minus');
 ok(await page.locator('#chip-row').isHidden(),'slots have no chip row');
 for(let i=0;i<12;i++)await page.click('#bet-minus');
 const seen=[];for(let i=0;i<9;i++){seen.push(await page.innerText('#bet-value'));await page.click('#bet-plus')}
 ok(seen.map(x=>x.replace(',','')).join()==='1,5,10,50,100,500,1000,1000,1000','slot steps '+seen);
 await page.screenshot({path:SHOTS+'/05-slot-chips.png'});
 await page.evaluate(()=>leaveGame());await sleep(300);

 /* ---- bank: CNIC + request removal ---- */
 await aapi('/api/admin/grant',{userId:1,amount:1000,reason:'ui test funds'});
 await page.evaluate(()=>openMember());await page.waitForSelector('.mc-grid');
 await page.screenshot({path:SHOTS+'/06-member.png'});
 await page.click('#mc-bank');await page.waitForSelector('#ac-form,#bk-settx',{timeout:8000});
 await page.screenshot({path:SHOTS+'/07-bank-need-tx.png'});
 await page.click('#bk-settx');await page.waitForSelector('#page-screen input');
 const inputs=await page.$$('#page-screen input[type=password]');ok(inputs.length>=2,'tx password form');
 await page.fill('#page-screen input[type=password] >> nth=0','PlayerPassword_42!');await page.fill('#page-screen input[type=password] >> nth=1','482913');
 if(inputs.length>=3)await page.fill('#page-screen input[type=password] >> nth=2','482913');
 await page.click('#page-screen form button[type=submit], #page-screen form .btn-gold');await sleep(900);
 await page.click('#me-nav');await page.waitForSelector('.mc-grid');await page.click('#mc-bank');await page.waitForSelector('#ac-form',{timeout:8000});
 await page.fill('#ac-title','Test Player');await page.fill('#ac-num','03211234567');await page.fill('#ac-cnic','35202-1234567-1');await page.fill('#ac-tx','482913');
 await page.screenshot({path:SHOTS+'/08-bank-form.png',fullPage:false});
 await page.click('#ac-go');await page.waitForSelector('[data-del]',{timeout:8000});ok(true,'account linked with CNIC');
 await page.screenshot({path:SHOTS+'/09-bank-linked.png'});
 await page.click('[data-del]');await page.waitForSelector('#sp-msgs',{timeout:8000});
 await page.waitForSelector('.sp-b.system');const guide=await page.innerText('.sp-b.system');ok(/FRONT/.test(guide)&&/selfie/i.test(guide),'removal instructions auto-posted');
 console.log('CAM',await page.evaluate(()=>{const l=document.querySelector('.sp-cam'),c=getComputedStyle(l),i=l.querySelector('input'),ci=getComputedStyle(i);return JSON.stringify([c.display,c.margin,c.width,c.fontSize,c.paddingTop,c.position,ci.display,ci.position,l.getBoundingClientRect().toJSON(),i.getBoundingClientRect().toJSON()])}));
 await page.screenshot({path:SHOTS+'/10-chat-guide.png'});
 /* photo (generated in the page so it is a real image) */
 const png=await page.evaluate(async()=>{const c=document.createElement('canvas');c.width=900;c.height=600;const x=c.getContext('2d');x.fillStyle='#2a6';x.fillRect(0,0,900,600);x.fillStyle='#fff';x.font='60px sans-serif';x.fillText('TEST ID FRONT',120,300);return c.toDataURL('image/png').split(',')[1]});
 await page.setInputFiles('#sp-file',{name:'id-front.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
 await sleep(2500);console.log('ATT',await page.evaluate(()=>document.querySelector('#sp-att').outerHTML+' | toast: '+document.querySelector('#toast').textContent));
 await page.waitForSelector('#sp-att img',{timeout:8000});
 await page.fill('#sp-text','Front of my ID card. I want to remove my JazzCash account.');await page.click('#sp-send');
 await page.waitForSelector('.sp-b.user img.sp-img',{timeout:8000});
 await page.waitForFunction(()=>{const i=document.querySelector('.sp-b.user img.sp-img');return i&&i.complete&&i.naturalWidth>0},null,{timeout:8000});ok(true,'photo message displays');
 ok((await page.innerText('#sp-prog')).includes('✓ ID front'),'progress tick for ID front');
 await page.screenshot({path:SHOTS+'/11-chat-sent.png'});

 /* ---- admin sees it ---- */
 const actx=await browser.newContext({viewport:{width:1100,height:800}});const ap=await actx.newPage();ap.on('pageerror',e=>errors.push('admin: '+e.message));
 await ap.goto(BASE+'/admin');await ap.fill('#a-phone','+923000000009');await ap.fill('#a-pass','AdminTestPassword_1!');await ap.click('#login-btn');
 await ap.waitForSelector('#shell:not(.hidden)',{timeout:10000});
 await ap.waitForSelector('#nav [data-tab=support] .badge',{timeout:12000});ok(true,'support badge in admin nav');
 await ap.click('#nav [data-tab=support]');await ap.waitForSelector('.sup-row.unread',{timeout:8000});
 await ap.screenshot({path:SHOTS+'/12-admin-inbox.png'});
 await ap.click('.sup-row');await ap.waitForSelector('#sp-chat img.sp-img',{timeout:8000});
 const card=await ap.innerText('.sp-user');ok(/3520212345671/.test(card)&&/easypaisa|jazzcash/i.test(card),'admin sees CNIC and linked account');
 await ap.waitForFunction(()=>document.querySelector('#sp-chat img.sp-img')?.naturalWidth>0);
 await ap.screenshot({path:SHOTS+'/13-admin-thread.png'});
 await ap.fill('#sp-text','Thank you. Please also send the back of the card and a selfie holding it.');await ap.click('#sp-send');
 await ap.waitForSelector('.sp-m.me',{timeout:6000});
 /* player receives it without refreshing */
 await page.waitForSelector('.sp-b.admin',{timeout:9000});ok(true,'admin reply appears in player chat');
 await page.screenshot({path:SHOTS+'/14-chat-reply.png'});
 /* admin removes the account */
 await ap.click('[data-rm]');await ap.waitForSelector('#dlg input[name=reason]');await ap.fill('#dlg input[name=reason]','ID verified by selfie check');await ap.check('#dlg input[name=rel]');await ap.click('#dlg [data-yes]');
 await ap.waitForFunction(()=>!document.querySelector('[data-rm]'),null,{timeout:8000});ok(true,'admin removed the account');
 await ap.screenshot({path:SHOTS+'/15-admin-removed.png'});
 await ap.click('#sp-x');
 /* safety tab */
 await ap.click('#nav [data-tab=safety]');await ap.waitForSelector('#sf-form');await ap.waitForSelector('#sf-test');await ap.fill('#sf-to','me@example.com');await ap.click('#sf-test');await ap.waitForFunction(()=>/Sent/.test(document.querySelector('#sf-res').textContent),null,{timeout:8000});ok(true,'admin test email works');await ap.screenshot({path:SHOTS+'/16-admin-safety.png',fullPage:true});
 /* player: back to support list, sees the solved/system message */
 await page.waitForSelector('.sp-b.system >> nth=1',{timeout:9000});ok(true,'player told that the account was removed');
 await page.click('#pg-back');await sleep(500);await page.evaluate(()=>openSupport());await page.waitForSelector('.sp-cats');await page.screenshot({path:SHOTS+'/17-support-home.png'});

 /* ---- forgot password UI in a fresh browser context ---- */
 const c2=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});const p2=await c2.newPage();
 await p2.goto(BASE+'/');await p2.waitForSelector('#forgot-link');await p2.fill('#email','ui.player@example.com');await p2.click('#forgot-link');await p2.waitForSelector('#fp-email');
 ok((await p2.inputValue('#fp-email'))==='ui.player@example.com','forgot form copies the typed email');
 await p2.click('#fp-go');await p2.waitForSelector('#fp-code',{timeout:8000});await p2.screenshot({path:SHOTS+'/18-forgot-wait.png'});
 const rcode=await codeFor('ui.player@example.com',/password reset/);await p2.fill('#fp-code',rcode);
 await p2.fill('#fp-pw','ResetPassword_2026');await p2.fill('#fp-pw2','ResetPassword_2026');await p2.screenshot({path:SHOTS+'/19-forgot-new.png'});await p2.click('#fp-save');
 await p2.waitForSelector('#modal.hidden',{state:'attached',timeout:8000});
 await p2.fill('#email','ui.player@example.com');await p2.fill('#password','ResetPassword_2026');await p2.click('#auth-submit');await p2.waitForSelector('#game-grid .tile3',{timeout:12000});ok(true,'signed in with the reset password');

 ok(errors.length===0,'no page errors: '+errors.join(' | '));
 console.log('PASS v11 browser ('+checks+' checks). Screenshots in '+SHOTS);
let pageRef;
})().catch(async e=>{console.error(e.message||e);try{for(const [i,pg] of (global.__pages||[]).entries())await pg.screenshot({path:SHOTS+'/fail-'+i+'.png'})}catch{}process.exitCode=1}).finally(async()=>{try{await browser.close()}catch{}try{server.kill()}catch{}try{fake.kill()}catch{}setTimeout(()=>process.exit(process.exitCode||0),300)});
