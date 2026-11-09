/* Browser checks for v13: Andar Bahar, Baccarat, Sic Bo, Royal Poker, game info, trust pages, admin round lookup.
   Run: NODE_PATH=.../pwtest/node_modules BASE=http://localhost:3100 ADMIN=boss@example.com ADMIN_PW=... node tests/games3-ui.cjs */
const {chromium}=require('playwright');const assert=require('assert');const fs=require('fs');
const BASE=process.env.BASE||'http://localhost:3100',SHOTS=process.env.SHOTS||'/home/user/pwtest/shots13';fs.mkdirSync(SHOTS,{recursive:true});
let checks=0;const ok=(v,m)=>{assert(v,m);checks++};
(async()=>{
  const br=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required','--no-sandbox']});
  const ctx=await br.newContext({viewport:{width:412,height:860},isMobile:true,hasTouch:true});
  const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(String(e)));p.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource/.test(m.text()))errs.push(m.text())});
  await p.goto(BASE);await p.click('[data-auth=register]');
  const email='gamer'+Math.floor(1000000+Math.random()*8999999)+'@example.com';
  await p.fill('#email',email);await p.fill('#password','BrowserTest_1234!');await p.check('#accepted');await p.click('#auth-submit').catch(async()=>{await p.click('[type=submit]')});
  await p.waitForSelector('#app:not(.hidden)');await p.waitForTimeout(1200);
  ok((await p.$$('#game-grid .tile3')).length===32,'32 tiles');
  ok((await p.$$('#slides .slide')).length===32,'32 slides');
  ok((await p.textContent('#game-grid .tile3')).includes('Velvet Studios'),'tile shows the studio');
  const imgs=await p.evaluate(async()=>{const bad=[];document.querySelectorAll('#game-grid img').forEach(i=>{i.loading='eager'});await new Promise(r=>setTimeout(r,1500));for(const im of document.querySelectorAll('#game-grid img')){await im.decode().catch(()=>{});if(!im.naturalWidth)bad.push(im.src)}return bad});
  ok(imgs.length===0,'all art loads '+imgs.join(','));
  await p.screenshot({path:SHOTS+'/lobby.png'});
  const settled=()=>p.waitForFunction(()=>!document.body.classList.contains('busy'),null,{timeout:25000});
  const open=async id=>{await p.evaluate(id=>{document.querySelector('#game-grid [data-open="'+id+'"]').scrollIntoView()},id);await p.click(`#game-grid [data-open="${id}"]`);await p.waitForSelector('#game-stage .g2');await p.waitForTimeout(400)};
  const leave=async()=>{await settled();await p.click('#leave-game');await p.waitForSelector('#lobby:not(.hidden)');await p.waitForTimeout(250)};
  const shot=n=>p.screenshot({path:SHOTS+'/'+n+'.png'});
  const finished=async()=>{await p.waitForFunction(()=>/VC returned/.test(document.querySelector('#result').textContent),null,{timeout:25000})};
  const info=async()=>{await p.click('#game-rules');await p.waitForSelector('.gi-box');const t=await p.textContent('.gi-box');ok(/Velvet Studios/.test(t)&&/Return to player/.test(t),'info block');await shot('info-'+(await p.textContent('#game-name')).replace(/\W/g,''));await p.keyboard.press('Escape');await p.evaluate(()=>{document.querySelector('#modal')&&document.querySelector('#modal').classList.add('hidden')}).catch(()=>{})};

  await open('andar');ok(await p.evaluate(()=>document.body.classList.contains('chips-only')),'andar chips only');await shot('andar-0');
  await p.click('#ab-sb');await shot('andar-1');await p.click('#ab-go');await p.waitForTimeout(900);await shot('andar-2');await finished();await shot('andar-3');
  ok((await p.$$('#ab-ca .g3c')).length+(await p.$$('#ab-cb .g3c')).length>=1,'andar cards dealt');await info();await leave();

  await open('baccarat');await shot('bacc-0');await p.click('[data-z=banker]');await p.click('#bc-go');await p.waitForTimeout(900);await shot('bacc-1');await finished();await shot('bacc-2');
  ok((await p.$$('#bc-pc .g3c')).length>=2&&(await p.$$('#bc-bc .g3c')).length>=2,'baccarat cards');await info();await leave();

  await open('sicbo');await shot('sicbo-0');await p.click('[data-p=total][data-v="11"]');ok((await p.textContent('#sb-bet'))==='TOTAL 11','sic bo pick shown');await p.click('#sb-go');await p.waitForTimeout(500);await shot('sicbo-1');await finished();await shot('sicbo-2');
  ok(/^\d+/.test(await p.textContent('#sb-total')),'sic bo total');await info();await leave();

  await open('poker');await shot('poker-0');await p.click('#pk-go');await p.waitForFunction(()=>document.querySelectorAll('#pk-cards .g3c:not(.back)').length===5,null,{timeout:8000});await settled();await shot('poker-1');
  await p.click('.pk-slot[data-i="0"]');await p.click('.pk-slot[data-i="3"]');ok((await p.$$('.pk-slot.held')).length===2,'two cards held');ok((await p.textContent('#pk-go'))==='DRAW','draw button');await shot('poker-2');
  await p.click('#pk-go');await finished();await shot('poker-3');ok((await p.$$('#pk-cards .g3c:not(.back)')).length===5,'poker final hand');ok((await p.textContent('#pk-go'))==='DEAL AGAIN','deal again');await info();
  await p.click('#pk-go');await p.waitForFunction(()=>document.querySelectorAll('#pk-cards .g3c:not(.back)').length===5,null,{timeout:8000});await settled();
  /* reload with an open hand: it must come back */
  await p.reload();await p.waitForSelector('#game-stage .g2',{timeout:15000});await p.waitForFunction(()=>document.querySelectorAll('#pk-cards .g3c:not(.back)').length===5,null,{timeout:8000});ok((await p.textContent('#pk-go'))==='DRAW','open poker hand restored after reload');await shot('poker-4');
  await p.click('#pk-go');await finished();await leave();

  /* existing games still show an info block */
  await p.evaluate(()=>{document.querySelector('#game-grid [data-open="dragon"]').scrollIntoView()});await p.click('#game-grid [data-open="dragon"]');await p.waitForTimeout(1200);await info();await p.click('#leave-game');await p.waitForSelector('#lobby:not(.hidden)');

  /* trust pages */
  await p.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));await p.click('[data-trust=fair]');await p.waitForSelector('.tr-txt');ok(/third|outside testing|laboratory/.test(await p.textContent('.tr-txt')),'fair play text states the limits');await shot('trust-fair');
  await p.click('[data-trt=results]');await p.waitForSelector('#tr-game');await p.selectOption('#tr-game','poker');await p.waitForSelector('.rec-row code');ok((await p.textContent('.rec-list')).includes('***'),'results are masked');await shot('trust-results');
  await p.click('[data-trt=terms]');await p.waitForSelector('ol');await shot('trust-terms');await p.click('[data-trt=safe]');await p.click('[data-trt=contact]');await p.click('#tr-sup');await p.waitForTimeout(800);await shot('trust-support');
  ok(errs.length===0,'no console errors: '+errs.join(' | '));

  /* admin round lookup */
  if(process.env.ADMIN){const a=await(await br.newContext({viewport:{width:1100,height:900}})).newPage();await a.goto(BASE+'/admin');await a.fill('#a-phone',process.env.ADMIN);await a.fill('#a-pass',process.env.ADMIN_PW);await a.click('#login-form button[type=submit], #login-form button');await a.waitForSelector('#shell:not(.hidden)');await a.waitForTimeout(800);
    await a.click('[data-tab=safety]');await a.waitForSelector('#rl-q',{timeout:8000});
    const id=await p.evaluate(async()=>(await (await fetch('/api/records/bets')).json()).rows[0].id.slice(0,8));await a.fill('#rl-q',id);await a.click('#rl-go');await a.waitForFunction(()=>/ID [0-9a-f]{8}-/.test(document.querySelector('#rl-res').textContent),null,{timeout:8000});ok(true,'admin finds the round');
    await a.fill('#rl-q','zzzzzz');await a.click('#rl-go');await a.waitForTimeout(600);ok(/first 6|Enter at least/.test(await a.textContent('#rl-res')),'bad id explained');
    await a.screenshot({path:SHOTS+'/admin-lookup.png'})}
  console.log('PASS games3-ui ('+checks+' checks)');await br.close();
})().catch(e=>{console.error(e);process.exit(1)});
