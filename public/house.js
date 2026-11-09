'use strict';
/* House players: small round avatars beside every game that "play" while you play: they place chips, win and lose.
   They are purely visual (no server, no balance, no effect on any result or payout) and every avatar carries an "H" badge.
   The rules screen of every game says so, and tapping an avatar shows "House player". */
(()=>{
const NOTE='<p class="hs-note"><span class="hs-h">H</span> <b>House players.</b> The small round pictures at the sides of the game are house players. The game fills these seats to keep the tables lively. They are not real people, and they never change your results or payouts.</p>';
const _modal=window.modal;
if(typeof _modal==='function')window.modal=function(t,h){return _modal.call(this,t,(/Rules$/.test(String(t))&&h)?h+NOTE:h)};

const AVN=10,rnd=(a,b)=>a+Math.random()*(b-a),ri=n=>Math.floor(Math.random()*n),pick=a=>a[ri(a.length)];
const fmt=n=>Math.round(n).toLocaleString('en-US');
const short=v=>v>=1000?(v/1000)+'K':String(v);
const wpick=list=>{const t=list.reduce((a,x)=>a+x[1],0);let r=Math.random()*t;for(const x of list){if((r-=x[1])<=0)return x[0]}return list[0][0]};
const PROF={
  slot:{bets:[10,10,50,100,100,500,1000],win:.32,mult:[[1.5,34],[2,24],[4,16],[8,12],[15,8],[30,4],[60,2]]},
  arcade:{bets:[10,20,50,100,100,200,500,1000,2000],win:.45,mult:[[1.3,30],[1.9,26],[3,16],[6,12],[12,8],[25,4],[40,2]]},
  table:{bets:[10,50,100,100,500,1000,2000],win:.47,mult:[[1,40],[1.5,26],[2,18],[3,10],[6,4],[12,2]]}
};
const SLOTS=['dragon','safari','tiger','buffalo','forest','egypt','kemet','climber'];
const TABLEG=['blackjack','trio','baccarat','sicbo','poker','andar','patti','muflis','jokerpatti','redblack','war'];
const profOf=g=>SLOTS.includes(g)?PROF.slot:TABLEG.includes(g)?PROF.table:PROF.arcade;
const chipCol=v=>v>=5000?'#c9922a':v>=1000?'#7a3fd0':v>=500?'#c24b1b':v>=100?'#1b8f55':v>=50?'#2d7bd8':v>=20?'#c93a58':'#8c8cb8';


/* ---------------- chips on pick buttons in solo games ---------------- */
const CHIPD=[10000,5000,1000,500,100,50,20,10];
const decomp=(v,max)=>{const o=[];for(const d of CHIPD){while(v>=d&&o.length<max){o.push(d);v-=d}}return o};
const fmtc=n=>n>=1000?(n%1000?+(n/1000).toFixed(1):n/1000)+'K':String(n);
const ChipMess={
  set(el,total){
    if(!el)return;const m=el._cm||(el._cm=[]);let have=m.reduce((a,c)=>a+c.v,0);
    if(total<have||!total){m.forEach(c=>c.el.remove());m.length=0;have=0}
    if(total>have){
      if(getComputedStyle(el).position==='static')el.style.position='relative';
      decomp(total-have,Math.max(0,40-m.length)).forEach(v=>{
        const c=document.createElement('span');c.className='mch mine c'+v+' new';c.textContent=fmtc(v);
        c.style.left=(12+Math.random()*76).toFixed(1)+'%';c.style.top=(26+Math.random()*52).toFixed(1)+'%';c.style.setProperty('--r',ri(360)+'deg');
        el.appendChild(c);setTimeout(()=>c.classList.remove('new'),350);m.push({v,el:c});
      });
    }
  }
};
const PICKS={dice:'#dc-under,#dc-over',coin:'#cn-h,#cn-t',andar:'#ab-sa,#ab-sb',redblack:'.g4-zones button',jhandi:'.g4-sym',horse:'.hr2-cell',rally:'.g4-cp'};
function syncPicks(){
  if(!st||st.mode!=='solo')return;const sel=PICKS[st.game];if(!sel)return;
  const b=(typeof bet==='number')?bet:0;
  document.querySelectorAll(sel).forEach(el=>ChipMess.set(el,el.classList.contains('on')?b:0));
}
window.ChipMess=ChipMess;

let st=null;

function later(fn,ms){if(!st)return 0;const s=st,t=setTimeout(()=>{s.timers.delete(t);if(st===s&&!s.dead)fn()},ms);s.timers.add(t);return t}

function avatarsFor(n){const a=Array.from({length:AVN},(_,i)=>i+1);for(let i=a.length-1;i>0;i--){const j=ri(i+1);[a[i],a[j]]=[a[j],a[i]]}return a.slice(0,n)}
function makeSeat(av,side,size){
  const el=document.createElement('div');el.className='hs'+(size?' '+size:'');el.dataset.side=side;
  el.innerHTML='<img alt="" draggable="false" src="/art/av/'+av+'.jpg"><i>H</i>';
  const seat={el,av,side,bets:[],busy:false};
  el.addEventListener('click',e=>{e.stopPropagation();tip(seat)});
  return seat;
}
function makeAll(side,size){
  const el=document.createElement('div');el.className='hs all'+(size?' '+size:'');el.dataset.side=side;
  el.innerHTML='<b>ALL</b><u></u>';
  const seat={el,av:0,side,bets:[],busy:false,isAll:true};
  el.addEventListener('click',e=>{e.stopPropagation();panel(seat)});
  return seat;
}
function paintAll(){if(!st)return;st.seats.forEach(s=>{if(s.isAll){const u=s.el.querySelector('u');if(u)u.textContent='+'+st.total}})}
function panel(seat){
  const old=seat.el.querySelector('.hs-panel');if(old){old.remove();return}
  document.querySelectorAll('.hs-panel').forEach(p=>p.remove());
  const p=document.createElement('div');p.className='hs-panel';
  const n=Math.min(12,st.total),av=Array.from({length:n},(_,i)=>1+(i*7+ri(3))%AVN);
  p.innerHTML='<div class="hp-h"><span class="hs-h">H</span> HOUSE PLAYERS</div><div class="hp-n"><b>'+(st.total+st.seats.filter(x=>!x.isAll).length)+'</b> playing here</div><div class="hp-g">'+av.map(a=>'<span><img alt="" src="/art/av/'+a+'.jpg"></span>').join('')+'</div><div class="hp-s">Not real people. They never change your results.</div>';
  p.addEventListener('click',e=>{e.stopPropagation();p.remove()});
  seat.el.appendChild(p);setTimeout(()=>p.remove(),5200);
}
function tip(seat){
  const old=seat.el.querySelector('.hs-tip');if(old)old.remove();
  const t=document.createElement('span');t.className='hs-tip';t.textContent='HOUSE PLAYER';seat.el.appendChild(t);
  setTimeout(()=>t.remove(),1700);
}
function float(seat,text,cls){
  const f=document.createElement('span');f.className='hs-fl '+cls;f.textContent=text;seat.el.appendChild(f);
  setTimeout(()=>f.remove(),2100);
}
function ring(seat,cls,ms){seat.el.classList.remove('win','lose');void seat.el.offsetWidth;seat.el.classList.add(cls);setTimeout(()=>seat.el.classList.remove(cls),ms||1900)}
function betPulse(seat,amount){
  seat.el.classList.remove('bet');void seat.el.offsetWidth;seat.el.classList.add('bet');setTimeout(()=>seat.el.classList.remove('bet'),700);
  const c=document.createElement('span');c.className='hs-fl coin';c.textContent=short(amount);c.style.background=chipCol(amount);seat.el.appendChild(c);setTimeout(()=>c.remove(),1100);
}
function toast(seat,net,host){
  if(!st||Date.now()-st.lastToast<7000)return;st.lastToast=Date.now();
  const t=document.createElement('div');t.className='hs-toast';
  const im=seat.el.querySelector('img');t.innerHTML='<span class="hs-mini"><img alt="" src="'+(im?im.src:'/art/av/'+(1+ri(AVN))+'.jpg')+'"><i>H</i></span><span>won <b>+'+fmt(net)+'</b></span>';
  if(st.mode==='solo'){const sg=document.getElementById('game-stage');t.style.top=((sg?sg.offsetTop:46)+4)+'px'}
  (host||st.toastHost).appendChild(t);setTimeout(()=>t.classList.add('out'),2500);setTimeout(()=>t.remove(),3000);
}
function drift(){
  if(!st)return;later(()=>{st.total=Math.max(9,Math.min(88,st.total+(Math.random()<.5?-1:1)*(1+ri(3))));paintAll();drift()},rnd(4500,9000));
}
function churn(){
  if(!st)return;
  later(()=>{
    const free=st.seats.filter(s=>!s.busy&&!s.isAll&&s.el.querySelector('img'));
    if(free.length){
      const s=pick(free),used=new Set(st.seats.map(x=>x.av)),pool=Array.from({length:AVN},(_,i)=>i+1).filter(i=>!used.has(i));
      if(pool.length){s.el.classList.add('out');later(()=>{s.av=pick(pool);s.el.querySelector('img').src='/art/av/'+s.av+'.jpg';s.el.classList.remove('out');s.el.classList.add('in');later(()=>s.el.classList.remove('in'),500)},450)}
    }
    churn();
  },rnd(16000,38000));
}

/* ---------------- solo games (slots and every other game) ---------------- */
function layoutSolo(){
  if(!st||st.mode!=='solo')return;
  const stage=document.getElementById('game-stage');if(!stage)return;
  const top=stage.offsetTop+12,h=stage.offsetHeight;
  const n=h>=250?4:3;
  st.cols.forEach(c=>{
    c.style.top=top+'px';
    const left=c.dataset.side==='l'?stage.offsetLeft-42:stage.offsetLeft+stage.offsetWidth+8;
    c.style.left=left+'px';
    [...c.children].forEach((ch,i)=>ch.style.display=(i<n-1||ch.classList.contains('all'))?'':'none');
  });
}
function mountSolo(id){
  unmount();
  if(['patti','muflis','jokerpatti'].includes(id))return;   /* these tables have real seated players and labelled bots */
  if(!window.matchMedia('(orientation:landscape)').matches)return;
  const gs=document.getElementById('game-screen'),stage=document.getElementById('game-stage');if(!gs||!stage)return;
  st={mode:'solo',game:id,timers:new Set(),seats:[],cols:[],dead:false,lastToast:Date.now()-4000,toastHost:gs,total:18+ri(30)};
  document.body.classList.add('house-on');
  const av=avatarsFor(6);
  ['l','r'].forEach((side,k)=>{
    const col=document.createElement('div');col.className='hs-col solo';col.dataset.side=side;
    for(let i=0;i<3;i++){const seat=makeSeat(av[k*3+i],side);st.seats.push(seat);col.appendChild(seat.el)}
    const all=makeAll(side);st.seats.push(all);col.appendChild(all.el);
    gs.appendChild(col);st.cols.push(col);
  });
  paintAll();drift();layoutSolo();
  if(PICKS[id]){st.pickIv=setInterval(syncPicks,350);}
  st.ro=new ResizeObserver(layoutSolo);st.ro.observe(stage);st.ro.observe(gs);
  st.seats.forEach((s,i)=>later(()=>soloLoop(s),600+i*480+rnd(0,900)));
  churn();
}
function soloLoop(seat){
  if(!st)return;const prof=profOf(st.game);
  if(document.hidden){later(()=>soloLoop(seat),3000);return}
  seat.busy=true;const bet=pick(prof.bets);betPulse(seat,bet);
  later(()=>{
    const win=Math.random()<prof.win;
    if(win){const m=wpick(prof.mult),net=Math.min(60000,Math.max(bet,Math.round(bet*m/10)*10));float(seat,'+'+fmt(net),'win');ring(seat,'win');if(m>=8||net>=2000)toast(seat,net);}
    else{float(seat,'−'+fmt(bet),'lose');ring(seat,'lose')}
    seat.busy=false;later(()=>soloLoop(seat),rnd(2600,8200));
  },rnd(1300,2800));
}

/* ---------------- live tables ---------------- */
const REDS=new Set([1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36]);
function rlMult(spot,p){
  let m;
  if(m=/^s(00|\d+)-(00|\d+)$/.exec(spot))return (m[1]===p||m[2]===p)?18:0;
  if(m=/^t(\d+)$/.exec(spot)){const n=+m[1];return (+p>=n&&+p<=n+2&&p!=='00')?12:0}
  if(m=/^q(\d+)$/.exec(spot)){const n=+m[1];return [n,n+1,n+3,n+4].includes(+p)&&p!=='00'&&p!=='0'?9:0}
  if(m=/^l(\d+)$/.exec(spot)){const n=+m[1];return (+p>=n&&+p<=n+5&&p!=='00'&&p!=='0')?6:0}
  if(spot[0]==='n')return spot.slice(1)===p?36:0;
  if(p==='0'||p==='00')return 0;const n=+p;
  return ({red:REDS.has(n)?2:0,black:!REDS.has(n)?2:0,odd:n%2===1?2:0,even:n%2===0?2:0,low:n<=18?2:0,high:n>=19?2:0,
    d1:n<=12?3:0,d2:n>=13&&n<=24?3:0,d3:n>=25?3:0,c1:n%3===1?3:0,c2:n%3===2?3:0,c3:n%3===0?3:0})[spot]||0;
}
function payOpen(game,res,spot,amt){
  if(game==='roulette')return amt*rlMult(spot,String(res.pocket));
  if(game==='dragontiger'){if(spot==='tie')return res.winner==='tie'?amt*12:0;if(res.winner==='tie')return amt/2;return res.winner===spot?amt*2:0}
  if(game==='updown'){const t=res.total;if(spot==='seven')return t===7?amt*5:0;if(spot==='down')return t<7?amt*2:0;return t>7?amt*2:0}
  return 0;
}
function rlSpot(){
  const r=Math.random();
  if(r<.55)return pick(['red','black','odd','even','low','high','d1','d2','d3','c1','c2','c3']);
  if(r<.85)return Math.random()<.04?'n00':'n'+ri(37);
  const k=ri(3);
  if(k===0){const n=1+ri(33);return 's'+n+'-'+(n+3)}
  if(k===1){let n=1+ri(32);if(n%3===0)n--;return 'q'+n}
  return 't'+(1+3*ri(12));
}
function validSpot(sp){return !!(sp&&document.querySelector('[data-spot="'+sp+'"]'))}
function pickSpot(game){
  if(game==='dragontiger')return wpick([['dragon',45],['tiger',45],['tie',10]]);
  if(game==='updown')return wpick([['down',38],['up',38],['seven',24]]);
  for(let i=0;i<8;i++){const sp=rlSpot();if(validSpot(sp))return sp}
  return 'red';
}
function dropChips(delay){
  st.seats.forEach(s=>{s.bets.forEach(b=>{if(b.el){const el=b.el;setTimeout(()=>{el.classList.add('gone');setTimeout(()=>el.remove(),400)},delay||0)}});s.bets=[];s.busy=false});
}
const sceneScale=()=>{try{return (st.scene.getBoundingClientRect().width/880)||1}catch{return 1}};
function placeChip(seat,spot,amt){
  const host=document.querySelector('[data-spot="'+spot+'"]');if(!host||!st)return;
  const rl=st.game==='roulette',wide=host.offsetWidth>=60&&host.offsetHeight>=24;
  const ch=document.createElement('span');ch.className='hch'+(rl?' rl':'');
  ch.textContent=rl?'':short(amt);ch.style.background=chipCol(amt);
  let x,y;
  if(rl&&!wide){x=38+rnd(0,24);y=38+rnd(0,24)}else if(rl){x=8+rnd(0,84);y=26+rnd(0,48)}else{x=10+rnd(0,80);y=20+rnd(0,62)}
  ch.style.left=x.toFixed(1)+'%';ch.style.top=y.toFixed(1)+'%';ch.style.setProperty('--r',ri(360)+'deg');
  host.appendChild(ch);seat.bets.push({spot,amt,el:ch});
  try{const sr=seat.el.getBoundingClientRect(),cr=ch.getBoundingClientRect(),k=sceneScale();
    ch.style.setProperty('--fx',((sr.left+sr.width/2)-(cr.left+cr.width/2))/k+'px');ch.style.setProperty('--fy',((sr.top+sr.height/2)-(cr.top+cr.height/2))/k+'px')}catch{}
  betPulse(seat,amt);
}
function planRound(s){
  const prof=profOf(st.game),remain=Math.max(2500,(s.endsAt-(s.now||Date.now())));
  const rl=st.game==='roulette';
  /* every seat (and the ALL bubble) has one or two favourite spots, and keeps stacking chips on them */
  st.seats.forEach(seat=>{
    if(!seat.isAll&&Math.random()<.12)return;                       /* some seats sit this round out */
    const favs=[pickSpot(st.game),pickSpot(st.game)];
    const n=(seat.isAll?(rl?8:11):(rl?3:4))+ri(rl?5:6);
    seat.busy=true;
    for(let k=0;k<n;k++){
      const amt=pick(prof.bets.filter(v=>v<=1000)),spot=Math.random()<.78?favs[Math.random()<.7?0:1]:pickSpot(st.game);
      later(()=>placeChip(seat,spot,amt),rnd(350,Math.max(900,remain-1800)));
    }
  });
}
function resolveOpen(last){
  let bigDone=false;
  st.seats.forEach(seat=>{
    if(!seat.bets.length)return;
    let bet=0,pay=0;seat.bets.forEach(b=>{bet+=b.amt;pay+=payOpen(st.game,last.result,b.spot,b.amt)});
    const net=pay-bet;
    if(net>0){float(seat,'+'+fmt(net),'win');ring(seat,'win',2400);if(!bigDone&&(net>=1500||net>=bet*3)){bigDone=true;toast(seat,net)}}
    else if(net===0){float(seat,'PUSH','push')}
    else{float(seat,'−'+fmt(-net),'lose');ring(seat,'lose',2400)}
  });
  dropChips(1800);
}

/* ---------------- seat tables: house players sit on the empty seats of blackjack and trio ---------------- */
const SEATPOS=[[150,186],[330,216],[550,216],[730,186]];
const SUIT=['♠','♥','♦','♣'],RANK=n=>n===1?'A':n===11?'J':n===12?'Q':n===13?'K':String(n);
const rc=()=>({n:1+ri(13),s:ri(4)});
const bjv=c=>c.n>=10?10:c.n;
function bjt(cards){let t=0,a=0;cards.forEach(c=>{t+=bjv(c);if(c.n===1)a++});let soft=false;if(a>0&&t+10<=21){t+=10;soft=true}return {t,soft}}
function cardNode(c,down){
  const el=document.createElement('div');el.className='lc'+(down?' down':'')+(!down&&c&&(c.s===1||c.s===2)?' red':'');
  el.innerHTML=down?'<i class="f"></i><i class="bk"></i>':'<i class="f"><b>'+RANK(c.n)+'</b><u>'+SUIT[c.s]+'</u></i><i class="bk"></i>';
  return el;
}
function trioRank(cards){const nums=cards.map(c=>c.n===1?14:c.n).sort((a,b)=>b-a);const counts={};nums.forEach(n=>counts[n]=(counts[n]||0)+1);const flush=cards.every(c=>c.s===cards[0].s),straight=nums[0]-nums[2]===2&&new Set(nums).size===3||nums.join(',')==='14,3,2';const top=nums.join(',')==='14,3,2'?3:nums[0];if(Object.values(counts).includes(3))return [4,nums[0]];if(straight&&flush)return [5,top];if(straight)return [3,top];if(flush)return [2,...nums];if(Object.values(counts).includes(2)){const pair=+Object.keys(counts).find(n=>counts[n]===2);return [1,pair,...nums.filter(n=>n!==pair)]}return [0,...nums]}
function cmpRank(a,b){for(let i=0;i<Math.max(a.length,b.length);i++){if((a[i]||0)!==(b[i]||0))return Math.sign((a[i]||0)-(b[i]||0))}return 0}
const TRIO_NAMES=['High card','Pair','Flush','Straight','Three of a kind','Straight flush'];
function mountSeats(scene,game){
  st.hseats=SEATPOS.map(([x,y],i)=>{
    const el=document.createElement('div');el.className='seat hseat out';el.style.left=x+'px';el.style.top=y+'px';
    el.innerHTML='<div class="tag"></div><div class="cards"></div><div class="stot"></div><div class="res"></div><div class="bet"></div><div class="who"><span class="hv"><img alt="" draggable="false"><i>H</i></span><div><b>HOUSE</b><small>PLAYER</small></div></div>';
    el.querySelector('.who').addEventListener('click',e=>{
      e.stopPropagation();const real=document.querySelector('#seat'+i+' .sitbtn');
      if(real&&L_my()<0){real.click();return}
      tip({el:el.querySelector('.who')});
    });
    scene.appendChild(el);
    return {i,el,on:false,av:0,bet:0,parts:null,done:false,timers:[]};
  });
}
const L_my=()=>st&&st.lastS&&st.lastS.my?st.lastS.my.seat:-1;
const $h=(h,q)=>h.el.querySelector(q);
function hLater(h,fn,ms){if(!st)return;const t=later(()=>fn(),ms);h.timers.push(t)}
function hClear(h){h.timers.forEach(clearTimeout);h.timers=[]}
function realEl(i){return document.getElementById('seat'+i)}
function seatOn(h,real){
  if(h.on)return;h.on=true;const used=new Set(st.hseats.filter(x=>x.on&&x!==h).map(x=>x.av)),fr=Array.from({length:AVN},(_,i)=>i+1).filter(i=>!used.has(i));h.av=pick(fr);
  h.el.querySelector('img').src='/art/av/'+h.av+'.jpg';h.el.classList.remove('out');h.el.classList.add('in');setTimeout(()=>h.el.classList.remove('in'),600);
  const r=realEl(h.i);if(r)r.classList.add('hh');
}
function seatOff(h){
  if(!h.on)return;h.on=false;hClear(h);h.el.classList.add('out');
  const r=realEl(h.i);if(r)r.classList.remove('hh');
  setTimeout(()=>{if(!h.on)resetHand(h)},500);
}
function resetHand(h){
  h.bet=0;h.parts=null;h.done=false;h.fold=false;hClear(h);
  $h(h,'.cards').innerHTML='';$h(h,'.cards').classList.remove('multi');$h(h,'.stot').style.display='none';$h(h,'.res').className='res';$h(h,'.tag').style.display='none';$h(h,'.bet').style.display='none';
}
function setTag(h,t){const e=$h(h,'.tag');e.textContent=t||'';e.style.display=t?'block':'none'}
function setBet(h,v){h.bet=v;const b=$h(h,'.bet');if(!v){b.style.display='none';return}b.style.display='flex';b.innerHTML='<span class="coin" style="width:14px;height:14px;font-size:8px">V</span>'+fmt(v)}
/* --- blackjack hands --- */
function drawHand(h){
  const box=$h(h,'.cards'),parts=h.parts;
  if(parts.length>1){
    box.classList.add('multi');box.style.setProperty('--k',parts.length>3?.56:parts.length>2?.68:.84);
    if(box.children.length!==parts.length||!box.children[0].classList.contains('sh')){box.innerHTML='';parts.forEach(()=>{const d=document.createElement('div');d.className='sh';d.innerHTML='<div class="shc"></div><div class="sht"></div>';box.appendChild(d)})}
    parts.forEach((p,k)=>{const sh=box.children[k],c=sh.querySelector('.shc');while(c.children.length<p.cards.length)c.appendChild(cardNode(p.cards[c.children.length]));
      const t=bjt(p.cards).t;sh.classList.toggle('bust',t>21);sh.querySelector('.sht').textContent=t>21?'BUST '+t:t+(p.dbl?' ×2':'')});
    $h(h,'.stot').style.display='none';
  }else{
    box.classList.remove('multi');const p=parts[0];while(box.children.length<p.cards.length)box.appendChild(cardNode(p.cards[box.children.length]));
    const t=bjt(p.cards).t,e=$h(h,'.stot');e.style.display='block';e.textContent=(p.cards.length===2&&t===21)?'BLACKJACK':t>21?'BUST '+t:t;e.classList.toggle('bad',t>21);
  }
}
function bjAct(h,dUp){
  /* one decision for the first unfinished hand; returns true if something happened */
  for(const p of h.parts){
    if(p.done)continue;const b=bjt(p.cards),t=b.t;
    if(t>=21){p.done=true;continue}
    const up=dUp?bjv(dUp):7,fresh=p.cards.length===2&&h.parts.length===1;
    if(fresh&&p.cards[0].n===p.cards[1].n&&h.parts.length<2&&(p.cards[0].n===1||p.cards[0].n===8||(p.cards[0].n<=9&&p.cards[0].n>=2&&Math.random()<.18))&&Math.random()<.85){
      const c0=p.cards[0],c1=p.cards[1];h.parts=[{cards:[c0,rc()]},{cards:[c1,rc()]}];h.split=true;setTag(h,'SPLIT ×2');setBet(h,h.bet*2);return 'split'}
    if(fresh&&t>=9&&t<=11&&Math.random()<.55){p.cards.push(rc());p.dbl=true;p.done=true;setTag(h,'DOUBLED');setBet(h,h.bet*2);return 'double'}
    const hit=b.soft?t<18:(t<12||(t<17&&up>=7)||(t===12&&up>=7&&Math.random()<.5));
    if(hit){p.cards.push(rc());setTag(h,'HIT');return 'hit'}
    p.done=true;setTag(h,'STAND');return 'stand';
  }
  return null;
}
function bjDeal(s){
  const up=s.dealer&&s.dealer.cards&&s.dealer.cards[0];
  st.hseats.forEach((h,k)=>{
    if(!h.on||h.parts)return;if(!h.bet){hClear(h);return}
    h.parts=[{cards:[rc(),rc()]}];h.stake0=h.bet;
    const box=$h(h,'.cards');box.innerHTML='';
    hLater(h,()=>drawHand(h),250+k*320);
    const nat=bjt(h.parts[0].cards).t===21;
    if(nat){h.parts[0].done=true;return}
    const step=(n)=>{if(!h.on||h.done)return;const r=bjAct(h,up);drawHand(h);if(r&&n<9){if(r==='split'){setTimeout(()=>{},0)}hLater(h,()=>step(n+1),rnd(1100,1900))}else if(!r){h.done=true;setTimeout(()=>{if(h.on)setTag(h,'')},900)}};
    hLater(h,()=>step(0),1500+k*1100+rnd(0,900));
  });
}
function bjFinish(h,up){let g=0;while(h.parts&&bjAct(h,up)&&g++<20);if(h.parts)drawHand(h)}
function bjResolve(s){
  const d=s.dealer;if(!d||!d.cards||d.total==null)return;const dt=d.total,dn=!!d.natural,up=d.cards[0];
  st.hseats.forEach(h=>{
    if(!h.on||!h.parts)return;bjFinish(h,up);
    let net=0;const stake=h.stake0;
    h.parts.forEach(p=>{
      const t=bjt(p.cards).t,bet=stake*(p.dbl?2:1),nat=t===21&&p.cards.length===2&&h.parts.length===1;
      if(t>21)net-=bet;else if(nat)net+=dn?0:Math.round(bet*1.5);else if(dn)net-=bet;else if(dt>21||t>dt)net+=bet;else if(t===dt)net+=0;else net-=bet;
    });
    setTag(h,h.split?'SPLIT ×'+h.parts.length:'');
    const r=$h(h,'.res');
    if(net>0){r.className='res win';r.textContent='+'+fmt(net);ring2(h,'win');if(net>=1500&&st)toastSeat(h,net)}else if(net===0){r.className='res push';r.textContent='PUSH'}else{r.className='res lose';r.textContent='−'+fmt(-net)}
  });
}
function ring2(h,c){const w=$h(h,'.who');w.classList.add(c);setTimeout(()=>w.classList.remove(c),2400)}
function toastSeat(h,net){toast({el:{querySelector:q=>q==='img'?h.el.querySelector('img'):null}},net)}
/* --- trio hands --- */
function trioDeal(){
  st.hseats.forEach((h,k)=>{
    if(!h.on||h.parts)return;if(!h.bet){hClear(h);return}
    h.parts=[{cards:[rc(),rc(),rc()]}];h.ante=h.bet;h.raise=0;
    const box=$h(h,'.cards');box.innerHTML='';
    hLater(h,()=>{[0,1,2].forEach(j=>setTimeout(()=>{if(h.on)box.appendChild(cardNode(null,true))},j*140));setTag(h,'CARDS DOWN')},200+k*300);
    const r=Math.random();
    hLater(h,()=>{
      if(!h.on)return;
      if(r<.14){h.fold=true;setTag(h,'FOLDED');box.style.opacity='.45'}
      else if(r<.42){h.raise=h.ante*(1+ri(3));setTag(h,'BLIND ×'+(h.raise/h.ante));setBet(h,h.ante+h.raise)}
      else{setTag(h,'DECIDING…');hLater(h,()=>{if(!h.on)return;if(Math.random()<.6){h.raise=h.ante;setTag(h,'RAISED');setBet(h,h.ante*2)}else setTag(h,'SEEN')},rnd(1500,2600))}
    },1800+k*900+rnd(0,1800));
  });
}
function trioReveal(s){
  st.hseats.forEach((h,k)=>{
    if(!h.on||!h.parts||h.fold||h.shown)return;h.shown=true;
    const box=$h(h,'.cards');box.style.opacity='';box.innerHTML='';
    h.parts[0].cards.forEach((c,j)=>setTimeout(()=>{if(h.on){const n=cardNode(c);n.classList.add('flip');box.appendChild(n)}},j*260+k*150));
    const rk=trioRank(h.parts[0].cards);const e=$h(h,'.stot');setTimeout(()=>{if(h.on){e.style.display='block';e.textContent=TRIO_NAMES[rk[0]];e.classList.remove('bad')}},800+k*150);
  });
}
function trioResolve(s){
  const d=s.dealer;if(!d||!d.cards||!d.cards.every(Boolean))return;const dr=trioRank(d.cards),q=dr[0]>=1||dr[1]>=12;
  st.hseats.forEach(h=>{
    if(!h.on||!h.parts)return;const r=$h(h,'.res');let net;
    if(h.fold)net=-h.ante;else{
      const pr=trioRank(h.parts[0].cards),c=cmpRank(pr,dr);
      if(!q)net=h.ante;else if(c>0)net=h.ante+h.raise;else if(c===0)net=0;else net=-(h.ante+h.raise);
    }
    setTag(h,'');
    if(net>0){r.className='res win';r.textContent='+'+fmt(net);ring2(h,'win');if(net>=1500)toastSeat(h,net)}else if(net===0){r.className='res push';r.textContent='PUSH'}else{r.className='res lose';r.textContent=h.fold?'FOLDED':'−'+fmt(-net)}
  });
}
function seatRound(s,quiet){
  const bj=st.game==='blackjack',prof=PROF.table,remain=Math.max(2500,(s.endsAt-(s.now||Date.now())));
  /* who sits: keep 1 empty seat so you can always join, and never take a seat a real player has */
  const empties=st.hseats.filter(h=>!s.seats[h.i]);
  st.hseats.forEach(h=>{if(s.seats[h.i])seatOff(h)});
  const keepFree=(s.my&&s.my.seat>=0)?0:1;
  const cap=Math.max(0,Math.min(empties.length-keepFree,3));
  let want=cap===0?0:Math.min(cap,1+ri(cap+1));
  const on=empties.filter(h=>h.on);
  while(on.length>want){seatOff(on.splice(ri(on.length),1)[0])}
  const off=empties.filter(h=>!h.on);
  while(on.length<want&&off.length){const h=off.splice(ri(off.length),1)[0];seatOn(h);on.push(h)}
  if(on.length&&Math.random()<.2){const h=pick(on);seatOff(h);const o=empties.filter(x=>!x.on&&x!==h);if(o.length)setTimeout(()=>{if(st&&st.round===s.no)seatOn(pick(o))},700)}
  st.hseats.forEach(h=>{
    resetHand(h);h.shown=false;h.split=false;
    if(!h.on||quiet)return;
    if(Math.random()<.12)return;                                   /* sits this one out */
    const amt=pick(prof.bets);
    hLater(h,()=>setBet(h,amt),rnd(500,Math.max(900,remain-1800)));
  });
}
function seatsState(s){
  st.lastS=s;
  const bj=st.game==='blackjack';
  /* real players take a seat: the house player gets up */
  st.hseats.forEach(h=>{if(h.on&&s.seats[h.i])seatOff(h);const r=realEl(h.i);if(r)r.classList.toggle('hh',h.on&&!s.seats[h.i])});
  if(s.phase==='betting'&&s.no!==st.round){st.round=s.no;st.resolved=false;st.dealt=false;st.rev=false;seatRound(s);return}
  if(st.round===null){if(!st.init){st.init=true;seatRound(s,true)}return}
  if(bj&&!st.dealt&&['insure','playing','dealer'].includes(s.phase)&&s.no===st.round){st.dealt=true;bjDeal(s)}
  if(!bj&&!st.dealt&&['decide','reveal'].includes(s.phase)&&s.no===st.round){st.dealt=true;trioDeal()}
  if(!bj&&!st.rev&&s.phase==='reveal'&&s.no===st.round){st.rev=true;trioReveal(s)}
  if(s.phase==='idle'&&s.last&&s.last.no===st.round&&!st.resolved){st.resolved=true;bj?bjResolve(s):trioResolve(s)}
  if(s.phase==='idle'&&st.round!==null&&!st.resolved&&s.last&&s.last.no!==st.round){/* the round was skipped (nobody bet): clear the house bets */st.resolved=true;st.hseats.forEach(h=>{if(h.on&&!h.parts)setBet(h,0)})}
}
const LIVE_LAYOUT={
  updown:{kind:'cols',n:3,top:70},
  dragontiger:{kind:'cols',n:3,top:70},
  roulette:{kind:'row',n:5,left:586,top:298,size:'sm'},
  blackjack:{kind:'seats'},
  trio:{kind:'seats'}
};
function mountLive(game,stageEl){
  unmount();
  const scene=stageEl&&stageEl.querySelector('#scene');const cfg=LIVE_LAYOUT[game];if(!scene||!cfg)return;
  st={mode:'live',game,open:['roulette','dragontiger','updown'].includes(game),timers:new Set(),seats:[],cols:[],dead:false,lastToast:Date.now()-4000,toastHost:scene,scene,round:null,resolved:true,lastNo:undefined,total:22+ri(36)};
  if(cfg.kind==='seats'){mountSeats(scene,game);return}
  if(cfg.kind==='cols'){
    const av=avatarsFor(cfg.n*2);
    ['l','r'].forEach((side,k)=>{
      const col=document.createElement('div');col.className='hs-col live';col.dataset.side=side;col.style.top=cfg.top+'px';col.style[side==='l'?'left':'right']=(side==='l'?10:12)+'px';
      for(let i=0;i<cfg.n;i++){const seat=makeSeat(av[k*cfg.n+i],side);st.seats.push(seat);col.appendChild(seat.el)}
      const all=makeAll(side);st.seats.push(all);col.appendChild(all.el);
      scene.appendChild(col);st.cols.push(col);
    });
  }else{
    const av=avatarsFor(cfg.n),col=document.createElement('div');col.className='hs-col live row';col.dataset.side='b';col.style.top=cfg.top+'px';col.style.left=cfg.left+'px';
    av.forEach(a=>{const seat=makeSeat(a,'b',cfg.size);st.seats.push(seat);col.appendChild(seat.el)});
    const all=makeAll('b',cfg.size);st.seats.push(all);col.appendChild(all.el);
    scene.appendChild(col);st.cols.push(col);
  }
  paintAll();drift();churn();
}
function liveState(s){
  if(!st||st.mode!=='live'||!s)return;
  if(!st.open){seatsState(s);return}
  if(s.phase==='betting'&&s.no!==st.round){
    if(st.round!==null&&!st.resolved)dropChips(0);
    st.round=s.no;st.resolved=false;
    planRound(s);
  }
  if(s.phase!=='betting'&&!st.resolved&&s.last&&s.last.no===st.round){
    st.resolved=true;resolveOpen(s.last);
  }
}

function unmount(){
  if(!st)return;st.dead=true;st.timers.forEach(clearTimeout);st.timers.clear();
  try{st.ro&&st.ro.disconnect()}catch{}
  st.cols.forEach(c=>c.remove());(st.hseats||[]).forEach(h=>{h.el.remove();const r=realEl(h.i);if(r)r.classList.remove('hh')});document.querySelectorAll('.hch,.hs-toast,.hs-panel').forEach(e=>e.remove());
  document.body.classList.remove('house-on');st=null;
}
window.addEventListener('resize',()=>layoutSolo());
window.House={mountSolo,mountLive,liveState,unmount,note:()=>NOTE};
})();
