'use strict';
/* One rule for the lobby badges, so they mean something:
   LIVE = a shared table that every player watches together; NEW = added in the latest releases; HOT = most played. Everything else has no badge. */
(()=>{
const LIVE=['roulette','dragontiger','updown'],NEW=['kemet','climber','egypt','forest','buffalo','tiger'],HOT=['dragon','safari','crash','plinko','mines','blackjack','patti','redblack'];
META.forEach(g=>{g.badge=LIVE.includes(g.id)?'LIVE':NEW.includes(g.id)?'NEW':HOT.includes(g.id)?'HOT':''});
const bj=META.find(g=>g.id==='blackjack');if(bj)bj.sub='4 seats · Dealer vs you';
const trio=META.find(g=>g.id==='trio');if(trio)trio.sub='4 seats · Blind raise slider';
})();
