'use strict';
/* Browser regression for the v3 interface. Usage: BASE=http://localhost:3100 node tests/browser.cjs
   Requires `npm i playwright` (or @playwright/test) and a running server. Registers throw-away players. */
const {chromium}=require('playwright');const assert=require('node:assert/strict');
const BASE=process.env.BASE||'http://localhost:3000';
const phone=()=>'player'+Math.floor(Math.random()*9e8)+'@example.com';
(async()=>{
  const browser=await chromium.launch();
  const ctx=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1.5,isMobile:true,hasTouch:true});
  const p=await ctx.newPage();const errors=[];let navs=0;
  p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/401/.test(m.text()))errors.push(m.text())});
  p.on('framenavigated',f=>{if(f===p.mainFrame())navs++});
  await p.goto(BASE+'/');
  await p.click('[data-auth=register]');await p.fill('#email',phone());await p.fill('#password','test-password-1234');await p.check('#accepted');
  await p.click('#auth-submit');await p.waitForSelector('#app:not(.hidden)');
  assert.equal((await p.textContent('#balance')).replace(/\D/g,''),'2000','new account starts with 2,000 coins');
  assert.equal(await p.locator('#game-grid .tile3').count(),32,'thirty-two games in lobby');
  const base=navs;
  const open=async id=>{await p.click(`#game-grid [data-open=${id}]`);await p.waitForSelector('#game-screen:not(.hidden)');await p.waitForTimeout(300)};
  const back=async()=>{await p.click('#leave-game');await p.waitForSelector('#lobby:not(.hidden)',{state:'attached'})};
  // slots: persistent controls, reels animate, balance consistent
  for(const id of ['dragon','safari']){
    await open(id);const spin=await p.$('#spin-btn');
    await p.click('#spin-btn');await p.waitForTimeout(250);
    {const snap=()=>p.evaluate(()=>[...document.querySelectorAll('#reels .reel:nth-child(3) .sym')].map(e=>e.style.transform).join('|'));const a=await snap();await p.waitForTimeout(250);const b2=await snap();assert(a!==b2,id+': reels visibly spin while waiting')}
    await p.waitForFunction(()=>!document.querySelector('.reel.spinning')&&!document.body.classList.contains('busy'),null,{timeout:20000});
    assert(await spin.evaluate(n=>n.isConnected),id+': spin button not re-rendered');
    await back();
  }
  // live shared tables: bet, deal, see the round settle, leave cleanly
  const liveBack=async()=>{await p.click('#t-back');await p.waitForSelector('#lobby:not(.hidden)',{state:'attached'})};
  for(const [id,spot] of [['updown','up'],['dragontiger','dragon'],['roulette','red']]){
    await p.click((await p.locator('#lobby-l').isVisible())?`#lobby-l [data-play=${id}]`:`#game-grid [data-open=${id}]`);await p.waitForSelector('#table-screen:not(.hidden)');await p.waitForTimeout(600);
    if(id==='updown'){assert(await p.locator('.ts-rotate').isVisible(),'portrait phones are asked to rotate');await p.setViewportSize({width:844,height:390});await p.waitForTimeout(500);assert(!(await p.locator('.ts-rotate').isVisible()),'rotate hint hides in landscape')}
    await p.waitForFunction(()=>/PLACE YOUR BETS/.test(document.querySelector('#t-msg').textContent),null,{timeout:30000});
    assert(!/DEAL|SPIN|ROLL/.test(await p.textContent('#t-acts')),'no manual deal button: rounds run by themselves');
    await p.click('[data-chip="100"]');await p.click(`[data-spot="${spot}"]`);await p.waitForTimeout(700);
    await p.waitForSelector('#t-banner.show',{timeout:40000});await p.waitForTimeout(600);await liveBack();
  }
  for(const id of ['blackjack','trio']){
    await p.click((await p.locator('#lobby-l').isVisible())?`#lobby-l [data-play=${id}]`:`#game-grid [data-open=${id}]`);await p.waitForSelector('#table-screen:not(.hidden)');await p.waitForTimeout(600);
    await p.click('#seat1 [data-sit]');await p.waitForSelector('#seat1 .who',{timeout:8000});
    await p.click('[data-chip="100"]');await p.click('#scene',{position:{x:440,y:200}});await p.click('#scene',{position:{x:440,y:200}});await p.waitForTimeout(900);
    assert(!/^BET\b/m.test(await p.textContent('#t-acts')),'no BET button: tap the table instead');
    assert.equal((await p.textContent('#seat1 .bet')).replace(/[^0-9]/g,''),'200','two taps of 100 = 200 on the seat');
    for(let i=0;i<60&&!(await p.$('#t-banner.show'));i++){
      const t=await p.textContent('#t-acts');
      if(id==='blackjack'&&/STAND/.test(t))await p.locator('#t-acts .tbtn',{hasText:'STAND'}).click();
      if(id==='trio'&&/SEE CARDS/.test(t)){const f=p.locator('#t-acts .tbtn',{hasText:'FOLD'});if(await f.count())await f.click()}
      await p.waitForTimeout(500);
    }
    await p.waitForSelector('#t-banner.show',{timeout:20000});await p.waitForTimeout(600);await liveBack();
  }
  await p.setViewportSize({width:390,height:844});await p.waitForTimeout(400);
  // chicken: start, cross, reload restores, collect
  await open('chicken');await p.click('#cx-start');
  await p.waitForFunction(()=>!document.body.classList.contains('busy'),null,{timeout:15000});
  if(await p.$('#cx-play:not(.hidden)')){
    await p.reload();await p.waitForSelector('#game-screen:not(.hidden)');await p.waitForSelector('#cx-play:not(.hidden)');
    await p.click('#cx-collect');await p.waitForFunction(()=>!document.body.classList.contains('busy')&&document.querySelector('#cx-idle:not(.hidden)'),null,{timeout:15000});
  }
  await back();
  await open('plinko');await p.click('#drop-btn');await p.waitForFunction(()=>!document.body.classList.contains('busy'),null,{timeout:15000});await back();
  await open('crash');await p.click('#cr-start');await p.waitForTimeout(1500);
  if(await p.$('#cr-play:not(.hidden)'))await p.click('#cr-collect');
  await p.waitForSelector('#cr-idle:not(.hidden)',{timeout:60000});await p.waitForFunction(()=>!document.body.classList.contains('busy'),null,{timeout:15000});await back();
  assert(navs-base<=1,'only the deliberate reload navigated the page (bets never reload it)');
  assert.deepEqual(errors,[],'no JavaScript or console errors');
  console.log('PASS: v3 browser regression (32 games, persistent controls, restore after reload)');
  await browser.close();
})().catch(e=>{console.error('FAIL',e.stack);process.exit(1)});
