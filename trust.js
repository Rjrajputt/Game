'use strict';
/* Fair-play pages: public results feed (names masked), game constants for the newest games, admin round lookup. */
const G3=require('./games3');
const G4=require('./games4');
const LIVE_OPEN=['roulette','dragontiger','updown'];
const SOLO=['dragon','safari','tiger','buffalo','forest','egypt','kemet','climber','crash','chicken','plinko','blackjack','trio','mines','tower','hilo','dice','limbo','coin','wheel','keno','scratch','fruit','andar','baccarat','sicbo','poker','patti','muflis','jokerpatti','redblack','war','jhandi','horse','rally'];
const mask=(name,uid)=>(String(name||'Player').replace(/[^\p{L}\p{N} ]/gu,'').trim().slice(0,3)||'Pla')+'***'+String(uid).slice(-2);
const short=id=>String(id).slice(0,8);
module.exports=function mountTrust(app,{db,auth,admin,fail,GAME_NAMES}){
  const cache=new Map();
  app.get('/api/results',auth,(req,res)=>{
    const game=String(req.query.game||'');
    if(!LIVE_OPEN.includes(game)&&!SOLO.includes(game))fail('Unknown game.');
    const hit=cache.get(game);if(hit&&Date.now()-hit.at<4000)return res.json(hit.body);
    let items;
    if(LIVE_OPEN.includes(game)){
      items=db.prepare("SELECT id,no,result,settled FROM live_rounds WHERE game=? AND status='done' ORDER BY no DESC LIMIT 50").all(game).map(r=>{let x={};try{x=JSON.parse(r.result||'{}')}catch{}
        return {id:short(r.id),at:r.settled,no:r.no,summary:game==='roulette'?'Number '+x.pocket:game==='dragontiger'?({dragon:'Dragon wins',tiger:'Tiger wins',tie:'Tie'})[x.winner]||'':'Total '+x.total};});
    }else{
      items=db.prepare("SELECT r.id,r.bet,r.payout,r.created,r.updated,u.name,u.uid FROM rounds r JOIN users u ON u.id=r.user_id WHERE r.game=? AND r.status='done' AND u.role='player' ORDER BY r.updated DESC LIMIT 50").all(game)
        .map(r=>({id:short(r.id),at:r.updated,who:mask(r.name,r.uid),bet:r.bet,payout:r.payout}));
    }
    const body={game,live:LIVE_OPEN.includes(game),items,note:'Only finished rounds are listed. Player names are masked.'};
    cache.set(game,{at:Date.now(),body});res.json(body);
  });
  app.get('/api/games3',auth,(req,res)=>res.json({andar:G3.ANDAR_MULT,baccarat:G3.BAC_PAY,sicbo:{total:G3.TOTAL_PAY,triple:G3.TRIPLE_PAY},poker:G3.POKER_PAY}));
  app.get('/api/games4',auth,(req,res)=>res.json({patti:G4.PATTI_PAY,redblack:G4.RB_PAY,war:G4.WAR,jhandi:{pay:G4.JM_PAY,symbols:G4.SYMBOLS},horse:{horses:G4.HORSES,odds:G4.HORSE_ODDS},rally:{cars:G4.CARS,slots:G4.CAR_SLOTS,pay:G4.CAR_PAY,wheel:G4.WHEEL}}));
  /* administrator: look up any round by the ID a player quotes (full ID or the first 8 characters, as shown in Bet History) */
  app.get('/api/admin/round',auth,admin,(req,res)=>{
    const q=String(req.query.q||'').trim().toLowerCase();
    if(q.length<6||!/^[0-9a-f-]+$/.test(q))fail('Enter at least the first 6 characters of the round ID.');
    const rows=db.prepare("SELECT r.id,r.game,r.bet,r.payout,r.status,r.state,r.created,r.updated,u.uid,u.name,u.phone FROM rounds r JOIN users u ON u.id=r.user_id WHERE r.id LIKE ? ORDER BY r.created DESC LIMIT 5").all(q+'%');
    const live=db.prepare("SELECT id,game,no,status,result,created,settled FROM live_rounds WHERE id LIKE ? ORDER BY created DESC LIMIT 3").all(q+'%');
    res.json({rounds:rows.map(r=>{let st={};try{st=JSON.parse(r.state)}catch{}return {...r,gameName:GAME_NAMES[r.game]||r.game,state:st};}),live});
  });
};
