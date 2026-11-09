'use strict';
/* Game information block (studio, return to player, bet range, volatility). Figures come from rtp-data.js,
   which tools/gen-rtp.js generates from the real game rules (slots: millions of simulated spins). */
(function(){
const P=n=>(n*100).toFixed(2).replace(/\.?0+$/,'')+'%';
const R=window.RTP||{};
const SLOT_BETS='1 – 1,000 VC',BETS='10 – 10,000 VC';
const kn=R.keno?Object.values(R.keno):[];
const INFO={
 dragon:{rtp:R.dragon&&'about '+P(R.dragon)+' (measured over millions of simulated spins)',bets:SLOT_BETS,vol:'High · big wins are rare'},
 egypt:{rtp:R.egypt&&'about '+P(R.egypt)+' (measured over millions of simulated spins)',bets:SLOT_BETS,vol:'High · walking wilds and bonus wheel'},
 tiger:{rtp:R.tiger&&'about '+P(R.tiger)+' (measured over millions of simulated spins)',bets:SLOT_BETS,vol:'High · free spins with big cats'},
 buffalo:{rtp:R.buffalo&&'about '+P(R.buffalo)+' (measured over millions of simulated spins)',bets:SLOT_BETS,vol:'High · wheel bonus and walking wilds'},
 kemet:{rtp:R.kemet&&'about '+P(R.kemet)+' (measured over millions of simulated spins)',bets:SLOT_BETS,vol:'High · Anubis guards and free spins'},
 climber:{rtp:R.climber&&'about '+P(R.climber)+' (measured over millions of simulated spins)',bets:SLOT_BETS,vol:'High · summit free spins'},
 forest:{rtp:R.forest&&'about '+P(R.forest)+' (measured over millions of simulated spins)',bets:SLOT_BETS,vol:'High · free spins in the enchanted wood'},
 safari:{rtp:R.safari&&'about '+P(R.safari)+' (measured over millions of simulated spins)',bets:SLOT_BETS,vol:'High · wheel bonus and walking wilds'},
 crash:{rtp:'up to '+P(R.crash||.96),bets:BETS,vol:'You choose when to cash out'},
 chicken:{rtp:'up to '+P(R.chicken||.96),bets:BETS,vol:'Chosen by difficulty'},
 plinko:{rtp:R.plinko&&'Low '+P(R.plinko.low)+' · Medium '+P(R.plinko.medium)+' · High '+P(R.plinko.high),bets:BETS,vol:'Low, medium or high — your choice'},
 roulette:{rtp:R.roulette&&P(R.roulette)+' (American wheel, 0 and 00)',bets:'10 – 50,000 per spot',vol:'Depends on the bets you place'},
 dragontiger:{rtp:R.dragontiger&&'Dragon / Tiger '+P(R.dragontiger.side)+' · Tie '+P(R.dragontiger.tie),bets:'10 – 50,000 per spot',vol:'Low on Dragon / Tiger · high on Tie'},
 updown:{rtp:R.updown&&P(R.updown.side)+' on every bet',bets:'10 – 50,000 per spot',vol:'Low'},
 blackjack:{rtp:null,bets:BETS,vol:'Depends on your decisions'},
 trio:{rtp:null,bets:BETS,vol:'Depends on your decisions'},
 mines:{rtp:'up to '+P(R.mines||.96),bets:BETS,vol:'Chosen by the number of mines'},
 tower:{rtp:'up to '+P(R.tower||.96),bets:BETS,vol:'Chosen by difficulty'},
 hilo:{rtp:'up to '+P(R.hilo||.96),bets:BETS,vol:'Medium'},
 dice:{rtp:'up to '+P(R.dice||.96),bets:BETS,vol:'You choose the odds'},
 limbo:{rtp:'up to '+P(R.limbo||.96),bets:BETS,vol:'You choose the target'},
 coin:{rtp:'up to '+P(R.coin||.96),bets:BETS,vol:'Medium'},
 wheel:{rtp:R.wheel&&P(R.wheel.high)+' (Low risk '+P(R.wheel.low)+')',bets:BETS,vol:'Low, medium or high — your choice'},
 keno:{rtp:kn.length&&P(Math.min(...kn))+' – '+P(Math.max(...kn))+' depending on how many numbers you pick',bets:BETS,vol:'Medium to high'},
 scratch:{rtp:R.scratch&&P(R.scratch),bets:BETS,vol:'Medium'},
 fruit:{rtp:R.fruit&&P(R.fruit),bets:BETS,vol:'Medium'},
 andar:{rtp:R.andar&&'Andar '+P(R.andar.andar)+' · Bahar '+P(R.andar.bahar),bets:BETS,vol:'Low'},
 baccarat:{rtp:R.baccarat&&'Player '+P(R.baccarat.player)+' · Banker '+P(R.baccarat.banker)+' · Tie '+P(R.baccarat.tie)+' · Pair '+P(R.baccarat.pair||0),bets:BETS,vol:'Low on Player / Banker · high on Tie'},
 sicbo:{rtp:R.sicbo&&'Big / Small '+P(R.sicbo.big)+' · Number '+P(R.sicbo.number)+' · Any triple '+P(R.sicbo.triple)+' · Double '+P(R.sicbo.double||0)+' · Triple '+P(R.sicbo.trip||0)+' · Two dice '+P(R.sicbo.combo||0),bets:BETS,vol:'Low on Big / Small · high on totals and triples'},
 patti:{rtp:'Real table, not a house-edge game: the house keeps 4% of each pot. Bots play with their own cards only.',bets:'Boot 10 / 50 / 100 / 500, then chaal or raise',vol:'Depends on how you play'},
 muflis:{rtp:'Real table, not a house-edge game: the house keeps 4% of each pot. Bots play with their own cards only.',bets:'Boot 10 / 50 / 100 / 500, then chaal or raise',vol:'Depends on how you play'},
 jokerpatti:{rtp:'Real table, not a house-edge game: the house keeps 4% of each pot. Bots play with their own cards only.',bets:'Boot 10 / 50 / 100 / 500, then chaal or raise',vol:'Depends on how you play'},
 redblack:{rtp:R.redblack&&'Red / Black '+P(R.redblack.side)+' · Pair Plus '+P(R.redblack.pair),bets:BETS,vol:'Low on Red / Black · medium on Pair Plus'},
 war:{rtp:R.war&&P(R.war),bets:BETS,vol:'Low'},
 jhandi:{rtp:R.jhandi&&P(R.jhandi),bets:BETS,vol:'Medium · up to 15× when all six dice match'},
 horse:{rtp:R.horse&&'about '+P(R.horse.reduce((a,b)=>a+b,0)/R.horse.length)+' on every horse (odds differ)',bets:BETS,vol:'Low on the favourite · high on outsiders'},
 rally:{rtp:R.rally&&'about '+P(R.rally.reduce((a,b)=>a+b,0)/R.rally.length)+' on every vehicle (odds differ)',bets:BETS,vol:'Low on common vehicles · high on rare ones'},
 poker:{rtp:R.poker&&'about '+P(R.poker)+' with the best strategy',bets:BETS,vol:'Medium · depends on which cards you hold'}
};
window.gameInfoAdd=()=>{};/* v30: the studio / return-to-player box was removed from every rules window */
})();
