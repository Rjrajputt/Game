/* v15 fit test: every game, the lobby and the Refer & Earn / promo screens must fit small landscape phone viewports with no clipping.
   Run: NODE_PATH=.../node_modules BASE=http://localhost:3100 node tests/fit-ui.cjs  (fresh DB, SIGNUP_BONUS=100000, TRUST_PROXY=1) */
const {chromium}=require('playwright');const assert=require('assert');const fs=require('fs');
const BASE=process.env.BASE||'http://localhost:3100',SHOTS=process.env.SHOTS||'/home/user/pwtest/shotsfit';fs.mkdirSync(SHOTS,{recursive:true});
const VPS=process.env.VPS?JSON.parse(process.env.VPS):[[750,290],[800,360],[577,222],[640,270]];
const ONLY=process.env.ONLY?process.env.ONLY.split(','):null;
const bad=[];
/* returns problems for visible elements that stick out of the viewport */
const probe=(sel,skip)=>{const vw=innerWidth,vh=innerHeight,out=[];const root=document.querySelector(sel);if(!root)return ['missing '+sel];
  const r0=root.getBoundingClientRect();if(r0.width<vw-3||r0.height<vh-3)out.push('screen smaller than viewport '+Math.round(r0.width)+'x'+Math.round(r0.height));
  if(root.scrollHeight>root.clientHeight+3&&getComputedStyle(root).overflowY!=='hidden')out.push('inner scroll '+root.scrollHeight+'>'+root.clientHeight);
  for(const e of root.querySelectorAll('button,.g-head,.chip-row,.actions,.g-hud,input,#game-stage,[data-chip]')){const cs=getComputedStyle(e);if(cs.display==='none'||cs.visibility==='hidden'||e.closest('.hidden,[hidden]'))continue;const r=e.getBoundingClientRect();if(r.width<2||r.height<2)continue;
    if(e.closest('.ll-grid,.ll-gridwrap,.rf-tabs,.pm-cards,.hot-row,.slides,#ll-mq,.ac-scroll,.g-info-scroll'))continue;
    if(r.bottom>vh+2||r.right>vw+2||r.top<-2||r.left<-2)out.push((e.id||e.className||e.tagName).toString().slice(0,40)+' @'+Math.round(r.left)+','+Math.round(r.top)+','+Math.round(r.right)+','+Math.round(r.bottom))}
  return out.slice(0,6)};
(async()=>{
  const br=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required','--no-sandbox']});
  const errs=[];let checks=0;
  for(const [w,h] of VPS){
    const ctx=await br.newContext({viewport:{width:w,height:h},isMobile:true,hasTouch:true,deviceScaleFactor:2});const p=await ctx.newPage();
    p.on('pageerror',e=>errs.push(String(e)));
    await p.goto(BASE);await p.click('[data-auth=register]');await p.fill('#email','fit'+Math.floor(1e6+Math.random()*8999999)+'@example.com');await p.fill('#password','BrowserTest_1234!');await p.check('#accepted');await p.click('#auth-submit');await p.waitForSelector('#app:not(.hidden)');await p.waitForTimeout(1500);
    const note=(what,list)=>{checks++;if(list.length){bad.push(w+'x'+h+' '+what+': '+list.join(' | '))}};
    await p.waitForSelector('#lobby-l [data-play]',{state:'attached'});await p.waitForTimeout(500);
    note('lobby',await p.evaluate(probe,'#lobby-l'));await p.screenshot({path:`${SHOTS}/lobby-${w}.png`});
    const ids=await p.evaluate(()=>META.map(g=>g.id));
    for(const id of ids){if(ONLY&&!ONLY.includes(id))continue;
      await p.goto(BASE);await p.waitForSelector('#lobby-l [data-play="'+id+'"]',{state:'attached'});await p.waitForTimeout(250);
      await p.evaluate(i=>openGame(i),id);await p.waitForTimeout(900);
      const live=await p.evaluate(i=>!!(META.find(g=>g.id===i)||{}).live,id);
      const sel=await p.evaluate(()=>{const g=document.querySelector('#game-screen');return g&&getComputedStyle(g).display!=='none'&&!g.classList.contains('hidden')?'#game-screen':null});
      if(sel){note(id,await p.evaluate(probe,sel));if(['patti','slots','crash','rally'].includes(id)||id===ids[0])await p.screenshot({path:`${SHOTS}/${id}-${w}.png`})}
      else if(live){await p.screenshot({path:`${SHOTS}/live-${id}-${w}.png`})}
      else note(id,['game screen did not open']);
    }
    for(const [name,fn] of [['agent',()=>goPage('agent')],['wallet',()=>openWallet('withdraw')],['member',()=>goPage('member')]]){
      await p.goto(BASE);await p.waitForSelector('#lobby-l [data-play]',{state:'attached'});await p.evaluate(fn);await p.waitForTimeout(1200);
      note('page '+name,await p.evaluate(probe,'#page-screen'));await p.screenshot({path:`${SHOTS}/page-${name}-${w}.png`});
    }
    for(const k of ['vip','bonus','scratch','cards']){
      await p.goto(BASE);await p.waitForSelector('#lobby-l [data-play]',{state:'attached'});await p.evaluate(k=>openPromo(k),k);await p.waitForTimeout(900);
      const r=await p.evaluate(()=>{const b=document.querySelector('.pm-box');if(!b)return['no popup'];const r=b.getBoundingClientRect();return r.bottom>innerHeight+1||r.right>innerWidth+1||r.top<-1?['popup cut '+Math.round(r.top)+'..'+Math.round(r.bottom)]:[]});note('promo '+k,r);
      if(w===750)await p.screenshot({path:`${SHOTS}/promo-${k}-${w}.png`});
    }
    await ctx.close();
  }
  await br.close();
  console.log('checks',checks,'page errors',errs.length);errs.slice(0,5).forEach(e=>console.log(' ERR',e.slice(0,200)));
  bad.forEach(b=>console.log('BAD',b));
  if(bad.length||errs.length)process.exit(1);console.log('fit OK');
})().catch(e=>{console.error('FAIL',e);process.exit(1)});
