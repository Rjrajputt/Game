/* Admin panel "Fresh start" button. Run with a fresh server + admin boss@example.com / LongAdminPass_123 (see tests/wipe.js). */
const {chromium}=require('playwright');const assert=require('assert');
const BASE=process.env.BASE||'http://localhost:3121';
(async()=>{
 const H={'Content-Type':'application/json','X-Velvet-Client':'pilot',Origin:BASE};
 for(let i=0;i<3;i++)await fetch(BASE+'/api/register',{method:'POST',headers:{...H,'X-Forwarded-For':'10.1.1.'+i},body:JSON.stringify({email:`ui${i}@example.com`,password:'PlayerPass_123',accepted:true})});
 const br=await chromium.launch({args:['--no-sandbox']});const p=await(await br.newContext({viewport:{width:1100,height:900}})).newPage();const errs=[];p.on('pageerror',e=>errs.push(String(e)));
 await p.goto(BASE+'/admin');await p.fill('#a-phone','boss@example.com');await p.fill('#a-pass','LongAdminPass_123');await p.click('#login-form button');
 await p.waitForSelector('#shell:not(.hidden)');await p.waitForTimeout(600);
 await p.click('#nav [data-tab=safety]');await p.waitForSelector('#fs-go');
 await p.click('#fs-go');await p.waitForSelector('#dlg input[name=phrase]');
 await p.fill('#dlg input[name=password]','LongAdminPass_123');await p.fill('#dlg input[name=phrase]','nope');await p.click('#dlg [data-yes]');await p.waitForTimeout(500);
 assert(/DELETE ALL PLAYERS/.test(await p.textContent('body')),'wrong phrase is refused with a message');
 await p.click('#fs-go');await p.waitForSelector('#dlg input[name=phrase]');
 await p.fill('#dlg input[name=password]','LongAdminPass_123');await p.fill('#dlg input[name=phrase]','DELETE ALL PLAYERS');await p.click('#dlg [data-yes]');await p.waitForFunction(()=>/3 players removed/.test(document.body.textContent),null,{timeout:5000,polling:50});
 assert(true,'confirmation toast');
 const d=await (await fetch(BASE+'/api/health')).json();assert(d.ok);
 await p.screenshot({path:'/home/user/pwtest/wipe-ui.png'});
 assert.deepEqual(errs,[]);console.log('PASS wipe UI');await br.close();
})().catch(e=>{console.error(e.message);process.exit(1)});
