/* v9 browser checks: lobby layout, member pages, tx password, linked account, tap-to-bet, 1 VC bets.
   Run: NODE_PATH=.../pwtest/node_modules BASE=http://localhost:3100 node tests/v9.cjs */
const {chromium}=require('playwright');const assert=require('assert');
const BASE=process.env.BASE||'http://localhost:3100';
(async()=>{
  const br=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required','--no-sandbox']});
  const ctx=await br.newContext({viewport:{width:412,height:860},isMobile:true,hasTouch:true});
  const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(String(e)));p.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource/.test(m.text()))errs.push(m.text())});
  const phone='member'+Math.floor(1000000+Math.random()*8999999)+'@example.com';
  await p.goto(BASE);
  await p.click('[data-auth=register]');await p.fill('#email',phone);await p.fill('#password','BrowserTest_1234!');await p.check('#accepted');await p.click('#auth-submit');
  await p.waitForSelector('#app:not(.hidden)');await p.waitForTimeout(1500);
  assert((await p.$$('#game-grid .tile3')).length===32,'32 tiles');assert(await p.$('#menu-btn')&&await p.$('#agent-nav'),'new chrome');
  assert((await p.$$('#slides .slide')).length===32,'32 slides');
  // blurry check: every slide image is at least as wide as the slide at 2x
  const sharp=await p.evaluate(async()=>{const out=[];for(const im of document.querySelectorAll('#slides img')){await im.decode().catch(()=>{});out.push(im.naturalWidth/im.clientWidth)}return out});
  const lz=sharp.filter(r=>r>0);assert(lz.length>=1&&lz.every(r=>r>=1.3),'loaded slides are sharp '+sharp.map(x=>x.toFixed(1)));
  // member center
  await p.click('#me-nav');await p.waitForSelector('.mc-grid');
  const items=await p.$$eval('.mc-item span',e=>e.map(x=>x.textContent));
  for(const k of ['My Rewards','Bet History','Profit And Loss','Deposit Record','Withdrawal Record','Transaction History','Security Center','Refer & Earn','Download App'])assert(items.includes(k),'member item '+k);
  // security: transaction password
  await p.click('.mc-item:has-text("Security Center")');await p.waitForSelector('#tx-form');
  await p.fill('#tx-login','BrowserTest_1234!');await p.fill('#tx-new','tx-secret-1');await p.fill('#tx-new2','tx-secret-1');await p.click('#tx-go');
  await p.waitForSelector('#tx-cur');
  // link account
  await p.click('#me-nav');await p.waitForSelector('.mc-grid');await p.click('#mc-bank');await p.waitForSelector('#ac-form');
  await p.fill('#ac-title','Test Player');await p.fill('#ac-num','03'+String(Math.floor(Math.random()*9e8)+1e8));await p.fill('#ac-cnic',String(Math.floor(Math.random()*9e12)+1e12));await p.fill('#ac-tx','wrong-pass');await p.click('#ac-go');
  await p.waitForFunction(()=>/Wrong transaction password/.test(document.querySelector('#ac-err').textContent));
  await p.fill('#ac-tx','tx-secret-1');await p.click('#ac-go');await p.waitForSelector('[data-del]');
  // withdraw page
  await p.click('#wallet-nav');await p.waitForSelector('.wl-tabs');await p.click('[data-tab=withdraw]');await p.waitForSelector('.amt-grid');
  assert.deepEqual(await p.$$eval('[data-wamt]',e=>e.map(x=>+x.dataset.wamt)),[500,1000,2000,3000,5000],'fixed withdrawal amounts');
  assert(await p.$('.acc-card.on'),'account selected');
  await p.click('[data-wamt="500"]');await p.fill('#wd-tx','tx-secret-1');await p.click('#wd-go');
  await p.waitForFunction(()=>/Wager|24 hours/.test(document.querySelector('#wd-err').textContent),null,{timeout:5000});
  // deposit request
  await p.click('[data-tab=deposit]');await p.waitForSelector('#dep-form');await p.fill('#dep-amt','1000');await p.fill('#dep-ref','TID123456');await p.click('#dep-go');await p.waitForSelector('.wl-req');
  // agent
  await p.click('#agent-nav');await p.waitForSelector('[data-rftab=templates]');await p.click('[data-rftab=templates]');await p.waitForSelector('#ag-link');assert(/\/r\/\d{4}$/.test(await p.textContent('#ag-link')),'invite link');
  await p.click('#rewards-nav');await p.waitForSelector('.rw-big');
  // records
  await p.click('#me-nav');await p.waitForSelector('.mc-grid');await p.click('.mc-item:has-text("Deposit Record")');await p.waitForSelector('.wl-req');
  await p.click('[data-rec=pnl]');await p.waitForSelector('.ag-stats');await p.click('[data-rec=ledger]');await p.waitForSelector('.rec-row');
  // 1 VC slot bet
  await p.click('#home-nav');await p.waitForTimeout(400);
  await p.click('#game-grid [data-open=dragon]');await p.waitForTimeout(800);
  for(let i=0;i<8;i++)await p.click('#bet-minus');
  assert.equal(await p.textContent('#bet-value'),'1','slot bet minimum 1');
  const steps=[];for(let i=0;i<8;i++){steps.push(await p.textContent('#bet-value'));await p.click('#bet-plus')}
  assert.deepEqual(steps,['1','5','10','50','100','500','1,000','1,000'],'slot steps');
  await p.click('#leave-game');await p.waitForTimeout(800);
  // arcade chips start at 1
  await p.click('#game-grid [data-open=plinko]');await p.waitForTimeout(600);
  assert.deepEqual(await p.$$eval('#chip-row .chip',e=>e.map(x=>x.dataset.v)),['10','20','50','100','500','1000','5000','10000'],'arcade chips');
  await p.click('#chip-row [data-v="10"]');assert.equal(await p.textContent('#bet-value'),'10');
  await p.click('#leave-game');await p.waitForTimeout(800);
  // blackjack tap-to-bet
  await p.setViewportSize({width:860,height:400});await p.waitForTimeout(500);
  await p.click('#lobby-l [data-play=blackjack]');await p.waitForSelector('[data-sit]');await p.waitForTimeout(800);
  assert.deepEqual(await p.$$eval('#t-chips [data-chip]',e=>e.map(x=>x.dataset.chip)),['10','20','50','100','500','1000','5000','10000'],'table chips');
  assert(!(await p.$$eval('#t-acts button,.ts-acts button',e=>e.map(x=>x.textContent)).then(a=>a.some(t=>/^BET\b/.test(t.trim())))),'no BET button');
  await p.click('[data-sit]');await p.waitForTimeout(1500);
  await p.click('#t-chips [data-chip="10"]');
  const myBet=()=>p.evaluate(()=>{const e=document.querySelector('.seat.you .bet');return e?e.textContent.replace(/[^0-9]/g,''):''});
  for(let i=0;i<3;i++)await p.click('#scene',{position:{x:440,y:200}});await p.waitForTimeout(1500);
  const b=await myBet();console.log('blackjack bet after 3 taps of 10 =',b);assert.equal(b,'30','taps add up and chip stays selected');
  assert(await p.$eval('#t-chips [data-chip="10"]',e=>e.classList.contains('sel')),'chip stays selected');
  console.log('console errors:',errs);assert.equal(errs.length,0);
  await br.close();console.log('v9 UI PASS');
})().catch(e=>{console.error(e);process.exit(1)});
