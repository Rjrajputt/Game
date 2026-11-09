'use strict';
/* Instant wallet: asks the server every couple of seconds (cheap) so an approved deposit, a level-up or any balance change
   appears at once with the coin shower — no waiting for the next game round or a restart. */
(()=>{
let base=null,inflight=false;
const playing=()=>{try{return busy||(round&&round.status==='active')||(typeof Live!=='undefined'&&Live.active&&Live.active())}catch{return false}};
async function tick(){
  if(inflight||document.hidden||typeof me==='undefined'||!me||me.role!=='player')return;
  inflight=true;
  try{
    const d=await api('/api/pulse');if(window.Piggy)Piggy.set(d.g||0,d.k||0);
    if(!base||base.u!==me.uid)base={u:me.uid,d:me.dep_total!=null?me.dep_total:d.d,l:me.level!=null?me.level:d.l};
    const dep=d.d-base.d,lvl=d.l!==base.l;base.d=d.d;base.l=d.l;
    if(dep>0){
      if(lvl){try{localStorage.setItem('velvet.lv.'+me.uid,String(d.l))}catch{}}
      await sync();
      if(!busy)showBal(me.balance,true);
      const up=lvl&&d.l>1?` · 🎉 LEVEL UP! Level ${me.level} · ${me.levelName}`:'';
      toast(`💰 Deposit received +${fmt(dep)} VC${up}`);
      try{sfx.win(3);sfx.coins(10);Fx.rain(70,1700);Fx.burst(innerWidth/2,innerHeight*.45,40,1.3)}catch{}
    }else if(lvl||(!playing()&&d.b!==me.balance)){await sync();if(!busy&&!playing())showBal(me.balance,true)}
  }catch{}finally{inflight=false}
}
setInterval(tick,2500);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)tick()});
addEventListener('focus',tick);addEventListener('online',tick);
window.__pulse=tick;
})();
