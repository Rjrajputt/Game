'use strict';
/* Teen Patti table (Classic, Muflis, Joker): a real table with seats, a boot, blind / seen play, chaal, raise, pack, side show and show.
   The server runs the table and the house bots; this file only draws the state it receives. */
(function(){
const {cardHTML,backHTML}=window.G2H;
const MODE={patti:'CLASSIC · HIGHEST HAND WINS',muflis:'MUFLIS · LOWEST HAND WINS',jokerpatti:'JOKER · A K 4 7 ARE WILD'};
const BOOTS=[10,50,100,500];
const POS=[[50,82],[10,60],[24,23],[76,23],[90,60]];            /* slot 0 is always you, then clockwise */
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const WILD=new Set([1,13,4,7]);

function make(id){
  let room=null,st=null,tm=0,alive=false,off=0,lastNo=0,paid=0,leaveArm=0,sig={},inflight=false,rafBar=0;
  const $t=s=>document.querySelector('#tp '+s);

  function lobby(msg){
    cancel();room=null;st=null;
    $('#game-stage').innerHTML=`<div class="tp-lobby"><div class="tpl-top"><b>${esc(META.find(m=>m.id===id).name)}</b><span>${MODE[id]}</span></div><p>Pick a table. Every player puts in the <b>boot</b>, then play blind or seen — chaal, raise, side show, show or pack. Real players share the table; if fewer than 4 real players are seated, labelled house bots sit with you.</p><div class="tpl-boots">${BOOTS.map(b=>`<button class="tpl-boot" data-b="${b}"><small>BOOT</small><b>${b}</b><em>${b*2} to call seen</em></button>`).join('')}</div>${msg?`<div class="tpl-msg">${esc(msg)}</div>`:''}</div>`;
    $('#game-actions').innerHTML='';
    $$('.tpl-boot').forEach(btn=>{const b=+btn.dataset.b;btn.disabled=(me?.balance||0)<b;btn.onclick=()=>join(b)});
    message('Choose a boot to sit at a table.');
  }
  async function join(boot){
    try{sfx.click&&sfx.click();const r=await api('/api/tp/join',{game:id,boot},crypto.randomUUID());room=r.room;build();poll()}
    catch(e){toast(e.message);lobby(e.message)}
  }
  function build(){
    $('#game-stage').innerHTML=`<div class="tp" id="tp"><div class="tp-in"><div class="tp-felt"><div class="tp-ring"></div></div>
      <div class="tp-mid"><div class="tp-mode">${MODE[id]}</div><div class="tp-pot"><i class="tp-chips"></i><span><small>POT</small><b id="tp-pot">0</b></span></div><div class="tp-stake" id="tp-stake"></div><div class="tp-status" id="tp-status"></div></div>
      ${POS.map((p,k)=>`<div class="tps" data-k="${k}" style="left:${p[0]}%;top:${p[1]}%"></div>`).join('')}
      <div class="tp-log" id="tp-log"></div><div class="tp-ask hidden" id="tp-ask"></div><div class="tp-banner hidden" id="tp-banner"></div></div></div>`;
    $('#game-actions').innerHTML=`<div class="tp-acts"><button class="tp-b red" id="tp-pack">PACK</button><button class="tp-b blue" id="tp-see">SEE CARDS</button><button class="tp-b" id="tp-side">SIDE SHOW</button><button class="tp-b" id="tp-show">SHOW</button><button class="tp-b gold" id="tp-chaal">CHAAL</button><button class="tp-b green" id="tp-raise">RAISE</button></div>`;
    const send=a=>()=>act(a);
    $('#tp-pack').onclick=send('pack');$('#tp-see').onclick=send('see');$('#tp-side').onclick=send('side');$('#tp-show').onclick=send('show');$('#tp-chaal').onclick=send('chaal');$('#tp-raise').onclick=send('raise');
    sig={};
  }
  async function act(a){
    if(!room||inflight)return;inflight=true;
    try{
      sfx.click&&sfx.click();
      const r=await api('/api/tp/'+room+'/act',{action:a},crypto.randomUUID());
      if(r.balance!=null)setBalance(r.balance,false);
      if(a==='chaal'||a==='raise'||a==='show'||a==='side')sfx.chip&&sfx.chip();
    }catch(e){toast(e.message)}
    inflight=false;poll(true);
  }
  function cancel(){clearTimeout(tm);tm=0}
  async function poll(now){
    if(!alive||!room)return;cancel();
    try{st=await api('/api/tp/'+room);off=st.now-Date.now();draw()}
    catch(e){
      if(e.code==='closed'||e.status===404){lobby('That table closed. Pick a boot to sit again.');return}
      message(e.message,'lose')
    }
    if(alive&&room)tm=setTimeout(poll,st&&st.phase==='play'?700:900);
  }
  const nowS=()=>Date.now()+off;
  function cards(list,wide,hide){
    return `<div class="tps-cards ${wide?'wide':''}">${[0,1,2].map(i=>{const c=list&&list[i];return c?cardHTML(c,'deal'+(id==='jokerpatti'&&WILD.has(c.r)?' g4-wild':'')):backHTML('deal')}).join('')}</div>`;
  }
  function seatHTML(s,k){
    if(!s)return `<div class="tps-empty"><i></i><small>OPEN SEAT</small></div>`;
    const folded=s.folded,out=!s.inHand&&st.phase==='play',won=st.last&&st.last.winner===s.i&&st.phase==='result';
    let tag='';
    if(st.phase==='play'||st.phase==='result'){if(s.inHand){tag=folded?'PACKED':s.seen?'SEEN':'BLIND'}else tag=s.sitOut?'LOW VC':'WAITING'}
    else if(s.sitOut)tag='LOW VC';
    const cl=['tps-in',s.me?'me':'',s.bot?'bot':'',folded?'folded':'',won?'won':'',st.turn===s.i&&st.phase==='play'?'turn':'',out?'out':''].join(' ');
    const showCards=s.inHand&&!folded&&s.cards;
    return `<div class="${cl}">${showCards?cards(s.cards,s.me):''}<div class="tps-who"><span class="tps-av"><img src="/art/av/${s.av}.jpg" alt="">${st.dealer===s.i?'<i class="tps-d">D</i>':''}</span><span class="tps-nm"><b>${esc(s.me?'You':s.name)}</b>${s.bot?'<em>BOT</em>':''}</span></div>${tag?`<div class="tps-tag t-${tag.replace(' ','').toLowerCase()}">${tag}</div>`:''}${s.paid?`<div class="tps-paid"><i></i>${fmt(s.paid)}</div>`:''}${s.cat&&s.cards&&s.cards[0]&&!folded?`<div class="tps-cat">${esc(s.cat)}</div>`:''}<span class="tps-bar"></span>${won?'<div class="tps-crown">👑</div>':''}</div>`;
  }
  function draw(){
    if(!st||!alive||!$t('.tp-felt'))return;
    const mi=st.mySeat>=0?st.mySeat:0;
    for(let k=0;k<5;k++){
      const i=(mi+k)%5,s=st.seats[i],el=$t(`.tps[data-k="${k}"]`);if(!el)continue;
      const h=JSON.stringify(s?[s.name,s.av,s.folded,s.seen,s.paid,s.cards,s.cat,s.inHand,s.sitOut,st.turn===i&&st.phase==='play',st.dealer===i,st.phase,st.last&&st.last.winner]:0);
      if(sig[k]!==h){sig[k]=h;el.innerHTML=seatHTML(s,k)}
    }
    /* pot */
    const pot=$t('#tp-pot');if(pot){const to=st.pot||0,from=+pot.dataset.v||0;pot.dataset.v=to;if(to!==from){if(to>from)sfx.chip&&sfx.chip();pot.textContent=fmt(to);pot.parentElement.parentElement.classList.remove('bump');void pot.offsetWidth;pot.parentElement.parentElement.classList.add('bump')}}
    const play=st.phase==='play';
    $t('#tp-stake').innerHTML=play?`BLIND <b>${fmt(st.stake)}</b> · SEEN <b>${fmt(st.stake*2)}</b>`:`BOOT <b>${fmt(st.boot)}</b> · ${st.humans} real · ${st.bots} bot${st.bots===1?'':'s'}`;
    /* status line */
    let sx='';
    if(st.mySeat<0)sx=st.queued?'Waiting for a seat — you join next hand':'You are not seated';
    else if(st.sitOut)sx='Not enough VC for the boot — deposit to play the next hand';
    else if(st.phase==='wait')sx='Waiting for players…';
    else if(st.phase==='count')sx='Next hand in '+Math.max(0,Math.ceil((st.endsAt-nowS())/1000))+'s';
    else if(play){const t=st.seats[st.turn];sx=st.side?`${st.side.fromName} asked ${st.side.toName} for a side show`:st.my&&st.my.myTurn?'YOUR TURN':t?`${t.me?'You':t.name} to act`:''}
    else if(st.phase==='result'&&st.last)sx=(st.last.winner===st.mySeat?'You win':esc(st.last.winnerName)+' wins')+' '+fmt(st.last.prize);
    $t('#tp-status').textContent=sx;$t('#tp-status').classList.toggle('mine',!!(st.my&&st.my.myTurn));
    $t('#tp-log').innerHTML=st.log.slice(-3).map(x=>`<div>${esc(x)}</div>`).join('');
    /* actions */
    const m=st.my||{},on=!!m.inHand;
    const set=(sel,show,dis,txt)=>{const b=$(sel);if(!b)return;b.classList.toggle('hidden',!show);b.disabled=!!dis;if(txt!=null)b.innerHTML=txt};
    set('#tp-pack',play&&on,false);
    set('#tp-see',play&&on&&m.canSee,false);
    set('#tp-chaal',play&&on,!m.canChaal,m.seen?`CHAAL <small>${fmt(m.cost||0)}</small>`:`BLIND <small>${fmt(m.cost||0)}</small>`);
    set('#tp-raise',play&&on,!m.canRaise,`RAISE <small>${fmt(m.raiseCost||0)}</small>`);
    set('#tp-show',play&&on&&(m.canShow||false),!m.canShow,`SHOW <small>${fmt(m.cost||0)}</small>`);
    set('#tp-side',play&&on&&m.seen,!m.canSide,'SIDE SHOW');
    $('#tp-chaal')?.classList.toggle('myturn',!!m.myTurn);
    /* side show request for me */
    const ask=$t('#tp-ask');
    if(m.sideAsk){ask.classList.remove('hidden');ask.innerHTML=`<b>${esc(m.sideAsk.from)}</b> asks for a SIDE SHOW<small>The lower hand packs. Accept?</small><div><button class="tp-b green" data-a="accept">ACCEPT</button><button class="tp-b red" data-a="decline">DECLINE</button></div>`;ask.querySelectorAll('button').forEach(b=>b.onclick=()=>act(b.dataset.a))}else ask.classList.add('hidden');
    /* balance */
    setBalance(st.balance,false);
    /* result */
    const L=st.last;
    if(L&&L.no!==lastNo&&st.phase==='result'){
      lastNo=L.no;const mine=L.me;
      const bn=$t('#tp-banner');
      if(L.winner===st.mySeat&&mine){sfx.win&&sfx.win(2);sfx.coins&&sfx.coins(8);setWin(mine.payout,true);const r=$t('.tp-felt').getBoundingClientRect();try{Fx.burst(r.left+r.width/2,r.top+r.height*.5,38)}catch{}message(`You won ${fmt(mine.payout)} VC (${fmt(mine.payout-mine.bet)} profit)`,'win')}
      else if(mine){sfx.lose&&sfx.lose();setWin(0,false);message(`${L.winnerName} won the pot${L.show?' with a show':''}. You put in ${fmt(mine.bet)}.`,'lose')}
      else message(`${L.winnerName} won ${fmt(L.prize)}`);
      bn.className='tp-banner';bn.innerHTML=`<small>${L.winnerBot?'BOT':'PLAYER'} WINS</small><b>${esc(L.winnerName)}</b><span>+${fmt(L.prize)}</span>`;setTimeout(()=>bn.classList.add('hidden'),4200);
    }else if(st.phase==='play'){const b=$t('#tp-banner');if(b)b.classList.add('hidden');if(m.myTurn)message('Your turn — '+(m.seen?'chaal, raise, show or pack':'play blind, look at your cards, or pack'));else if(on)message(st.side?'Side show in progress…':'Waiting for the other players…');else if(m.packed)message('You packed. Watching the hand…');}
    else if(st.phase==='count'||st.phase==='wait'){setWin(0,false);}
    cancelAnimationFrame(rafBar);rafBar=requestAnimationFrame(bars);
  }
  function bars(){
    if(!alive||!st)return;
    document.querySelectorAll('#tp .tps-in.turn .tps-bar').forEach(b=>{const left=Math.max(0,(st.turnEnds-nowS())/20000);b.style.transform=`scaleX(${Math.min(1,left)})`});
    if(st.phase==='count'){const s=$t('#tp-status');if(s)s.textContent='Next hand in '+Math.max(0,Math.ceil((st.endsAt-nowS())/1000))+'s'}
    if(st.phase==='play')rafBar=requestAnimationFrame(bars);else if(st.phase==='count')setTimeout(()=>{rafBar=requestAnimationFrame(bars)},300);
  }
  return {
    open(){
      alive=true;lastNo=0;document.body.classList.add('tp-mode');
      $('#extra-controls').innerHTML='';
      lobby();
    },
    close(){
      alive=false;cancel();cancelAnimationFrame(rafBar);document.body.classList.remove('tp-mode');
      if(room){const r=room;room=null;api('/api/tp/'+r+'/leave',{},crypto.randomUUID()).catch(()=>{})}
    },
    canLeave(){
      if(st&&st.my&&st.my.inHand&&st.phase==='play'&&Date.now()>leaveArm){leaveArm=Date.now()+4000;toast('Leaving now packs your hand. Tap back again to leave.');return false}
      return true;
    },
    refresh(){}
  };
}
Games.patti=make('patti');Games.muflis=make('muflis');Games.jokerpatti=make('jokerpatti');
['patti','muflis','jokerpatti'].forEach(id=>{const m=META.find(x=>x.id===id);if(m)m.sub={patti:'Real table · Bots & players',muflis:'Lowest hand wins · Real table',jokerpatti:'A K 4 7 wild · Real table'}[id]});
})();
