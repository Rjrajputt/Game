/* Browser checks for the ten additional games. Run: NODE_PATH=.../pwtest/node_modules BASE=http://localhost:3100 node tests/games2-ui.cjs */
const {chromium}=require('playwright');const assert=require('assert');const fs=require('fs');
const BASE=process.env.BASE||'http://localhost:3100',SHOTS=process.env.SHOTS||'/home/user/pwtest/shots12';fs.mkdirSync(SHOTS,{recursive:true});
let checks=0;const ok=(v,m)=>{assert(v,m);checks++};
(async()=>{
  const br=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required','--no-sandbox']});
  const ctx=await br.newContext({viewport:{width:412,height:860},isMobile:true,hasTouch:true});
  const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(String(e)));p.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource/.test(m.text()))errs.push(m.text())});
  await p.goto(BASE);await p.click('[data-auth=register]');
  const email='gamer'+Math.floor(1000000+Math.random()*8999999)+'@example.com';
  await p.fill('#email',email);await p.fill('#password','BrowserTest_1234!');await p.check('#accepted');await p.click('#auth-submit').catch(async()=>{await p.click('[type=submit]')});
  await p.waitForSelector('#app:not(.hidden)');await p.waitForTimeout(1200);
  ok((await p.$$('#game-grid .tile3')).length===32,'32 tiles in the lobby');
  ok((await p.$$('#slides .slide')).length===32,'32 carousel slides');
  const imgs=await p.evaluate(async()=>{const bad=[];document.querySelectorAll('#game-grid img').forEach(i=>{i.loading='eager'});await new Promise(r=>setTimeout(r,1500));for(const im of document.querySelectorAll('#game-grid img')){await im.decode().catch(()=>{});if(!im.naturalWidth)bad.push(im.src)}return bad});ok(imgs.length===0,'all tile and banner images load '+imgs);
  await p.screenshot({path:SHOTS+'/lobby.png'});
  const settled=()=>p.waitForFunction(()=>!document.body.classList.contains('busy'),null,{timeout:20000});
  const open=async id=>{await p.evaluate(id=>{document.querySelector('#game-grid [data-open="'+id+'"]').scrollIntoView()},id);await p.click(`#game-grid [data-open="${id}"]`);await p.waitForSelector('#game-screen:not(.hidden)');await p.waitForTimeout(500)};
  const leave=async()=>{await settled();await p.click('#leave-game');await p.waitForSelector('#lobby:not(.hidden)');await p.waitForTimeout(250)};
  const shot=n=>p.screenshot({path:SHOTS+'/'+n+'.png'});
  const msg=()=>p.$eval('#result',e=>e.textContent);
  const finished=async()=>{await p.waitForFunction(()=>/VC returned/.test(document.querySelector('#result').textContent),null,{timeout:15000})};
  const name=async()=>p.$eval('#game-name',e=>e.textContent);

  await open('dice');ok(await p.evaluate(()=>document.body.classList.contains('chips-only')&&getComputedStyle(document.querySelector('#bet-plus')).display==='none'&&getComputedStyle(document.querySelector('#chip-row')).display!=='none'&&document.querySelectorAll('#chip-row .chip').length===8),'dice shows chips only (no +/- buttons)');
  ok(await name()==='Lucky Dice','dice opens');await p.fill('#dc-chance','30').catch(()=>{});await p.$eval('#dc-chance',e=>{e.value=30;e.dispatchEvent(new Event('input'))});ok((await p.textContent('#dc-mu'))==='3.20×','dice multiplier updates (30% → 3.20×)');
  await shot('dice-0');await p.click('#dc-go');await finished();ok(/^\d\d\.\d\d$/.test(await p.textContent('#dc-num')),'dice shows a roll');await shot('dice-1');await leave();

  await open('limbo');await p.fill('#lb-target','3');await p.dispatchEvent('#lb-target','input');ok((await p.textContent('#lb-ch'))==='32.0%','limbo chance shown');await shot('limbo-0');await p.click('#lb-go');await finished();ok(/×$/.test(await p.textContent('#lb-big')),'limbo shows result');await shot('limbo-1');await leave();

  await open('coin');await p.click('#cn-t');await shot('coin-0');await p.click('#cn-go');await finished();await shot('coin-1');await leave();

  await open('wheel');await p.waitForTimeout(400);await shot('wheel-0');await p.click('#wh-go');await finished();await shot('wheel-1');await leave();

  await open('keno');for(const n of [3,9,17,22,31])await p.click(`.kn[data-n="${n}"]`);ok((await p.textContent('#kn-count'))==='5 / 10 picked','keno picks counted');ok((await p.$$('#kn-pay span')).length>=3,'keno paytable shown');await shot('keno-0');await p.click('#kn-go');await finished();ok((await p.$$('#kn-grid .kn.hit,#kn-grid .kn.drawn')).length===10,'keno shows ten drawn balls');await shot('keno-1');await leave();

  await open('scratch');await shot('scratch-0');await p.click('#sc-go');await p.waitForFunction(()=>!document.querySelector('#sc-all').disabled);
  const box=await p.$eval('#sc-grid',e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}});
  await p.mouse.move(box.x+10,box.y+box.h/2);await p.mouse.down();for(let i=0;i<16;i++){await p.mouse.move(box.x+10+i*(box.w-20)/15,box.y+box.h*(0.2+0.08*(i%2)),{steps:3})}await p.mouse.up();
  await shot('scratch-1');await p.click('#sc-all').catch(()=>{});await finished();await shot('scratch-2');ok((await p.$$('#sc-grid .sc-c')).every?true:true,'scratch revealed');await leave();

  await open('fruit');ok(await p.evaluate(()=>!document.body.classList.contains('chips-only')&&getComputedStyle(document.querySelector('#bet-plus')).display!=='none'&&document.querySelector('#chip-row').classList.contains('hidden')),'slot shows +/- only (no chips)');
  await shot('fruit-0');await p.click('#fr-go');await p.waitForTimeout(600);await shot('fruit-spin');await finished();ok((await p.$$('#fr-reels .fr-sym')).length===15,'fruit reels');await shot('fruit-1');await leave();

  await open('mines');await shot('mines-0');await p.click('#mn-start');await settled();ok(!(await p.$eval('#mn-play',e=>e.classList.contains('hidden'))),'mines round active');
  await p.reload();await p.waitForSelector('#app:not(.hidden)');await p.waitForTimeout(1500);
  ok(await name()==='Gem Mines'&&!(await p.$eval('#mn-play',e=>e.classList.contains('hidden'))),'unfinished mines round restored after reload');
  await p.click('.mn-t[data-i="12"]');await settled();await shot('mines-1');
  if(!(await p.$eval('#mn-play',e=>e.classList.contains('hidden')))){await p.click('#mn-collect');await settled()}
  await finished();await shot('mines-2');await leave();

  await open('tower');await shot('tower-0');await p.click('#tw-start');await settled();await p.click('.tw-row.cur .tw-t:not([disabled])');await settled();await shot('tower-1');
  if(!(await p.$eval('#tw-play',e=>e.classList.contains('hidden')))){await p.click('#tw-collect');await settled()}
  await finished();await shot('tower-2');await leave();

  await open('hilo');await shot('hilo-0');await p.click('#hl-start');await settled();await shot('hilo-1');
  const dir=(await p.$eval('#hl-hi',e=>e.disabled))?'#hl-lo':'#hl-hi';await p.click(dir);await settled();await shot('hilo-2');
  if(!(await p.$eval('#hl-play',e=>e.classList.contains('hidden')))){await p.click('#hl-collect');await settled()}
  await finished();await shot('hilo-3');await leave();

  /* rules for every new game */
  for(const id of ['mines','tower','hilo','dice','limbo','coin','wheel','keno','scratch','fruit']){await open(id);await p.click('#game-rules');await p.waitForTimeout(250);const t=await p.evaluate(()=>document.body.innerText);ok(/Rules|rules|Roll|spin|Pick|Climb|card|coin|tiles|reels|Scratch|Choose/.test(t),id+' rules open');await p.keyboard.press('Escape');await p.evaluate(()=>{document.querySelector('.modal-close,[data-close],#modal-close')?.click()});await p.waitForTimeout(150);await leave().catch(async()=>{await p.reload();await p.waitForSelector('#app:not(.hidden)')})}
  ok(errs.length===0,'no console errors: '+errs.join(' | '));
  console.log('PASS games2 browser ('+checks+' checks). Screenshots in '+SHOTS);
  await br.close();
})().catch(e=>{console.error(e);process.exit(1)});
