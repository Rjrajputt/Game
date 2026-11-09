'use strict';
/* Home pop-ups: shown when the player logs in and every time the player comes back to the home screen.
   Each one has a red round close button with a black X. It closes only this showing; it appears again next time. */
(()=>{
let wasHome=false,el=null,queue=[],timer=0,token=0;
const fm=n=>fmt(n),fd=n=>Number(n||0).toLocaleString('en-US',{maximumFractionDigits:1});
const home=()=>{const a=document.getElementById('app'),l=document.getElementById('lobby');return !!(a&&l&&!a.classList.contains('hidden')&&!l.classList.contains('hidden')&&typeof me!=='undefined'&&me&&me.role==='player')};
const busyUI=()=>document.querySelector('.pm-ov,.sc-ov,.pg-ov,.dg-ov,#overlay:not(.hidden),#bigwin:not(.hidden),#modal:not(.hidden)');
function shut(){if(el){el.remove();el=null}}
function next(){shut();const q=queue.shift();if(!q)return;if(!home())return;
  el=document.createElement('div');el.className='hp-ov';el.setAttribute('role','dialog');
  el.innerHTML=`<div class="hp-card ${q.cls}"><button class="x-red hp-x" aria-label="Close">\u2715</button><div class="hp-ico">${VArt.ico(q.icon)}</div><div class="hp-body"><small>${q.kicker}</small><h3>${q.title}</h3><p>${q.text}</p><button class="hp-go">${q.cta}</button></div></div>`;
  document.body.appendChild(el);
  el.querySelector('.hp-x').onclick=()=>{try{sfx.click()}catch{}setTimeout(next,160)};
  el.querySelector('.hp-go').onclick=()=>{queue=[];shut();try{sfx.click()}catch{}q.go()};
}
async function show(){
  const my=++token;let P=null;
  try{P=await api('/api/promo')}catch{}
  if(my!==token||!home())return;
  if(busyUI()){timer=setTimeout(show,1500);return}
  const L=[];
  if((me.dep_total||0)<=0)L.push({cls:'hp-dep',icon:'wallet',kicker:'WELCOME',title:'Start with your first deposit',text:'Add cash and your VC arrives instantly. Every game opens up and your winnings can be withdrawn.',cta:'DEPOSIT NOW',go:()=>openWallet('deposit')});
  if(P&&P.on&&P.scratch&&P.scratch.canScratch)L.push({cls:'hp-scr',icon:'gift',kicker:'SCRATCH CARD',title:'Your scratch card is ready',text:`You have <b>${P.scratch.unscratched}</b> card${P.scratch.unscratched>1?'s':''} waiting. Scratch today\u2019s card: prizes up to ${fd(P.scratch.max)} at your level.`,cta:'SCRATCH NOW',go:()=>openPromo('scratch')});
  if(P&&P.on&&P.piggy&&(P.piggy.ready>0||P.piggy.locked>0))L.push({cls:'hp-pig',icon:'pot',kicker:'PIGGY BANK',title:P.piggy.collectable>0?`${fm(P.piggy.collectable)} VC ready to collect`:`${fd(P.piggy.ready+P.piggy.locked)} VC saved for you`,text:P.piggy.collectable>0?'Your bonus has been released by your play. Collect it now!':'Keep playing and your bonus unlocks little by little.',cta:P.piggy.collectable>0?'COLLECT':'OPEN PIGGY BANK',go:()=>window.Piggy&&Piggy.open()});
  if(P&&P.on&&P.checkin&&!P.checkin.today)L.push({cls:'hp-ck',icon:'calendar',kicker:'DAILY CHECK-IN',title:`Claim your day ${Math.min(7,P.checkin.done+1)} reward`,text:`Check in every day for a bigger reward. Today: <b>${fm(P.checkin.next)} VC</b>.`,cta:'CHECK IN',go:()=>openPromo('checkin')});
  L.push({cls:'hp-rf',icon:'people',kicker:'REFER & EARN',title:'Invite friends, earn commission',text:'Share your invite link. You earn a commission on the VC your friends play.',cta:'INVITE NOW',go:()=>goPage('agent')});
  queue=L.slice(0,3);next();
}
function check(){
  const h=home();
  if(h&&!wasHome){clearTimeout(timer);timer=setTimeout(show,600)}
  if(!h){token++;clearTimeout(timer);queue=[];shut()}
  wasHome=h;
}
for(const id of ['app','lobby']){const n=document.getElementById(id);if(n)new MutationObserver(check).observe(n,{attributes:true,attributeFilter:['class']})}
setInterval(check,700);
window.HomePop={show};
})();
