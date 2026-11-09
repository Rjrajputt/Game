/* Browser checks for v14: landscape lobby, 8 new games, Refer & Earn page, portrait fallback.
   Run: NODE_PATH=.../pwtest/node_modules BASE=http://localhost:3100 node tests/games4-ui.cjs  (server needs SIGNUP_BONUS=100000) */
const {chromium}=require('playwright');const assert=require('assert');const fs=require('fs');
const BASE=process.env.BASE||'http://localhost:3100',SHOTS=process.env.SHOTS||'/home/user/pwtest/shots14';fs.mkdirSync(SHOTS,{recursive:true});
let checks=0;const ok=(v,m)=>{assert(v,m);checks++;if(process.env.V)console.log("ok",m)};
const NEW=['patti','muflis','jokerpatti','redblack','war','jhandi','horse','rally'];
const PICK={redblack:'.g4-zones button:nth-child(3)',jhandi:'.g4-sym:nth-child(3)',horse:'.g4-hp:nth-child(2)',rally:'.g4-cp:nth-child(3)'};
(async()=>{
  const br=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required','--no-sandbox']});
  const errs=[];
  const mk=async(vp)=>{const ctx=await br.newContext({viewport:vp,isMobile:true,hasTouch:true});const p=await ctx.newPage();p.on('pageerror',e=>errs.push(String(e)));p.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource/.test(m.text()))errs.push(m.text())});return p};
  const reg=async p=>{await p.goto(BASE);await p.click('[data-auth=register]');await p.fill('#email','gamer'+Math.floor(1e6+Math.random()*8999999)+'@example.com');await p.fill('#password','BrowserTest_1234!');await p.check('#accepted');await p.click('#auth-submit');await p.waitForSelector('#app:not(.hidden)');await p.waitForTimeout(1300)};
  /* ---- portrait fallback ---- */
  let p=await mk({width:412,height:860});await reg(p);
  ok((await p.$$('#game-grid .tile3')).length===32,'32 tiles in the portrait lobby');
  ok(await p.isHidden('#lobby-l'),'landscape lobby is hidden in portrait');
  ok(await p.isVisible('#lobby'),'portrait lobby visible');
  const bad=await p.evaluate(async ids=>{document.querySelectorAll('#game-grid img,#slides img').forEach(i=>{i.loading='eager'});await new Promise(r=>setTimeout(r,1800));return ids.filter(id=>{const i=document.querySelector(`#game-grid [data-open="${id}"] img`);return !i||!i.naturalWidth})},NEW);
  ok(bad.length===0,'tile art loads for '+NEW.join()+' missing '+bad);
  await p.screenshot({path:SHOTS+'/portrait.png'});
  await p.context().close();
  /* ---- landscape ---- */
  p=await mk({width:800,height:360});await reg(p);
  ok(await p.isVisible('#lobby-l'),'landscape lobby visible');ok(await p.isHidden('#lobby'),'portrait lobby hidden in landscape');ok(await p.isHidden('.bottomnav'),'bottom nav hidden');
  ok((await p.$$('#ll-grid .ll-tile')).length===32,'32 landscape tiles');
  ok(/100,000/.test(await p.textContent('#ll-bal')),'balance shown '+await p.textContent('#ll-bal'));
  ok(/ID: 100\d/.test(await p.textContent('#ll-id')),'player id shown');
  await p.click('#ll-pills [data-f=cards]');ok((await p.$$('#ll-grid .ll-tile')).length>=8,'cards filter lists the card games');
  await p.click('#ll-pills [data-f=all]');
  const box=await p.evaluate(()=>{const r=document.getElementById('lobby-l').getBoundingClientRect();return [r.width,r.height,document.documentElement.scrollHeight]});
  ok(box[2]<=360+1,'lobby fits the screen height');
  await p.screenshot({path:SHOTS+'/landscape-lobby.png'});
  const settled=()=>p.waitForFunction(()=>!document.body.classList.contains('busy'),null,{timeout:25000});
  for(const id of NEW){
    await p.click(`#ll-grid [data-play="${id}"]`);await p.waitForSelector('#game-screen:not(.hidden)');await p.waitForTimeout(500);
    const before=await p.textContent('#balance');
    if(PICK[id])await p.click(PICK[id]);
    await p.click('#game-actions .btn-gold');
    await p.waitForFunction(()=>/VC returned|No win|wins|loses|beats|Pair|Trail|Push|Tie|tie/i.test(document.querySelector('#result').textContent),null,{timeout:25000});
    await settled();
    ok(true,id+' round finished');
    await p.screenshot({path:SHOTS+'/'+id+'.png'});
    await p.click('#game-rules');await p.waitForSelector('.gi-box');const t=await p.textContent('.gi-box');ok(/Velvet Studios/.test(t)&&/Return to player/.test(t)&&/9\d(\.\d+)?%/.test(t),id+' info shows RTP');await p.keyboard.press('Escape');await p.evaluate(()=>{document.querySelector('#modal')&&document.querySelector('#modal').classList.add('hidden')});
    await p.click('#leave-game');await p.waitForSelector('#lobby-l',{state:'visible'});
  }
  await p.click('#ll-refer');await p.waitForSelector('.rf-tabs');
  ok(/Refer & Earn/i.test(await p.textContent('.pg-head')),'Refer & Earn page');
  await p.screenshot({path:SHOTS+'/refer.png'});
  ok(errs.length===0,'no page errors: '+errs.join(' | '));
  console.log('PASS games4-ui ('+checks+' checks)');await br.close();
})().catch(e=>{console.error('FAIL',e.message);process.exit(1)});
