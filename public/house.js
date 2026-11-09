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
const SLOTS=['dragon','safari','tiger','buffalo','forest','egypt'];
const TABLEG=['blackjack','trio','baccarat','sicbo','poker','andar','patti','muflis','jokerpatti','redblack','war'];
const profOf=g=>SLOTS.includes(g)?PROF.slot:TABLEG.includes(g)?PROF.table:PROF.arcade;
const chipCol=v=>v>=5000?'#c9922a':v>=1000?'#7a3fd0':v>=500?'#c24b1b':v>=100?'#1b8f55':v>=50?'#2d7bd8':v>=20?'#c93a58':'#8c8cb8';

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
  t.innerHTML='<span class="hs-mini"><img alt="" src="'+seat.el.querySelector('img').src+'"><i>H</i></span><span>won <b>+'+fmt(net)+'</b></span>';
  if(st.mode==='solo'){const sg=document.getElementById('game-stage');t.style.top=((sg?sg.offsetTop:46)+4)+'px'}
  (host||st.toastHost).appendChild(t);setTimeout(()=>t.classList.add('out'),2500);setTimeout(()=>t.remove(),3000);
}
function churn(){
  if(!st)return;
  later(()=>{
    const free=st.seats.filter(s=>!s.busy);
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
    [...c.children].forEach((ch,i)=>ch.style.display=i<n?'':'none');
  });
}
function mountSolo(id){
  unmount();
  if(!window.matchMedia('(orientation:landscape)').matches)return;
  const gs=document.getElementById('game-screen'),stage=document.getElementById('game-stage');if(!gs||!stage)return;
  st={mode:'solo',game:id,timers:new Set(),seats:[],cols:[],dead:false,lastToast:Date.now()-4000,toastHost:gs};
  document.body.classList.add('house-on');
  const av=avatarsFor(8);
  ['l','r'].forEach((side,k)=>{
    const col=document.createElement('div');col.className='hs-col solo';col.dataset.side=side;
    for(let i=0;i<4;i++){const seat=makeSeat(av[k*4+i],side);st.seats.push(seat);col.appendChild(seat.el)}
    gs.appendChild(col);st.cols.push(col);
  });
  layoutSolo();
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
function placeChip(seat,spot,amt){
  const host=document.querySelector('[data-spot="'+spot+'"]');if(!host)return;
  const ch=document.createElement('span');ch.className='hch'+(st.game==='roulette'?' rl':'');
  ch.textContent=st.game==='roulette'?'':short(amt);ch.style.background=chipCol(amt);
  if(st.game==='roulette'){ch.style.left=(60+rnd(0,18))+'%';ch.style.top=(58+rnd(0,16))+'%'}
  else{ch.style.left=(8+rnd(0,70))+'%';ch.style.bottom='7px'}
  host.appendChild(ch);seat.bets.push({spot,amt,el:ch});
  betPulse(seat,amt);
}
function planRound(s){
  const prof=profOf(st.game),remain=Math.max(1500,(s.endsAt-(s.now||Date.now())));
  st.seats.forEach((seat,i)=>{
    if(Math.random()<.2)return;                       /* some seats sit this round out */
    const n=st.game==='roulette'?1+ri(3):1+ri(2);
    for(let k=0;k<n;k++){
      const amt=pick(prof.bets.filter(v=>v<=1000)),spot=pickSpot(st.game);
      seat.busy=true;
      later(()=>placeChip(seat,spot,amt),rnd(400,Math.max(700,remain-2200)));
    }
  });
}
function planSeat(s){
  const prof=profOf(st.game),remain=Math.max(1500,(s.endsAt-(s.now||Date.now())));
  st.seats.forEach(seat=>{
    if(Math.random()<.25)return;seat.busy=true;
    const amt=pick(prof.bets);seat.stake=amt;
    later(()=>betPulse(seat,amt),rnd(500,Math.max(800,remain-2000)));
  });
}
function resolveOpen(last){
  let bigDone=false;
  st.seats.forEach(seat=>{
    if(!seat.bets.length)return;
    let bet=0,pay=0;seat.bets.forEach(b=>{bet+=b.amt;pay+=payOpen(st.game,last.result,b.spot,b.amt)});
    const net=pay-bet;
    if(net>0){float(seat,'+'+fmt(net),'win');ring(seat,'win',2400);if(!bigDone&&(net>=1500||net>=bet*8)){bigDone=true;toast(seat,net)}}
    else if(net===0){float(seat,'PUSH','push')}
    else{float(seat,'−'+fmt(-net),'lose');ring(seat,'lose',2400)}
  });
  dropChips(1800);
}
function resolveSeat(){
  const prof=profOf(st.game);let bigDone=false;
  st.seats.forEach(seat=>{
    if(!seat.stake)return;const bet=seat.stake;seat.stake=0;seat.busy=false;
    if(Math.random()<prof.win){const m=wpick(prof.mult),net=Math.min(60000,Math.max(bet,Math.round(bet*m/10)*10));float(seat,'+'+fmt(net),'win');ring(seat,'win',2400);if(!bigDone&&(net>=1500||net>=bet*5)){bigDone=true;toast(seat,net)}}
    else{float(seat,'−'+fmt(bet),'lose');ring(seat,'lose',2400)}
  });
}
const LIVE_LAYOUT={
  updown:{kind:'cols',n:4,top:70},
  dragontiger:{kind:'cols',n:4,top:70},
  roulette:{kind:'row',n:8,left:586,top:298,size:'sm'},
  blackjack:{kind:'cols',n:3,top:58},
  trio:{kind:'cols',n:3,top:58}
};
function mountLive(game,stageEl){
  unmount();
  const scene=stageEl&&stageEl.querySelector('#scene');const cfg=LIVE_LAYOUT[game];if(!scene||!cfg)return;
  st={mode:'live',game,open:['roulette','dragontiger','updown'].includes(game),timers:new Set(),seats:[],cols:[],dead:false,lastToast:Date.now()-4000,toastHost:scene,round:null,resolved:true,lastNo:undefined};
  if(cfg.kind==='cols'){
    const av=avatarsFor(cfg.n*2);
    ['l','r'].forEach((side,k)=>{
      const col=document.createElement('div');col.className='hs-col live';col.dataset.side=side;col.style.top=cfg.top+'px';col.style[side==='l'?'left':'right']=(side==='l'?10:12)+'px';
      for(let i=0;i<cfg.n;i++){const seat=makeSeat(av[k*cfg.n+i],side);st.seats.push(seat);col.appendChild(seat.el)}
      scene.appendChild(col);st.cols.push(col);
    });
  }else{
    const av=avatarsFor(cfg.n),col=document.createElement('div');col.className='hs-col live row';col.dataset.side='b';col.style.top=cfg.top+'px';col.style.left=cfg.left+'px';
    av.forEach(a=>{const seat=makeSeat(a,'b',cfg.size);st.seats.push(seat);col.appendChild(seat.el)});
    scene.appendChild(col);st.cols.push(col);
  }
  churn();
}
function liveState(s){
  if(!st||st.mode!=='live'||!s)return;
  if(s.phase==='betting'&&s.no!==st.round){
    if(st.round!==null&&!st.resolved)dropChips(0);
    st.round=s.no;st.resolved=false;
    if(st.open)planRound(s);else planSeat(s);
  }
  if(s.phase!=='betting'&&!st.resolved&&s.last&&s.last.no===st.round){
    st.resolved=true;
    if(st.open)resolveOpen(s.last);else resolveSeat();
  }
}

function unmount(){
  if(!st)return;st.dead=true;st.timers.forEach(clearTimeout);st.timers.clear();
  try{st.ro&&st.ro.disconnect()}catch{}
  st.cols.forEach(c=>c.remove());document.querySelectorAll('.hch,.hs-toast').forEach(e=>e.remove());
  document.body.classList.remove('house-on');st=null;
}
window.addEventListener('resize',()=>layoutSolo());
window.House={mountSolo,mountLive,liveState,unmount,note:()=>NOTE};
})();
