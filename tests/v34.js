'use strict';const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),{spawn,spawnSync}=require('child_process'),{randomUUID}=require('crypto'),Database=require('better-sqlite3');
const root=path.resolve(__dirname,'..'),file=path.join(root,'.cache','v34.sqlite');fs.mkdirSync(path.dirname(file),{recursive:true});for(const x of [file,file+'-wal',file+'-shm'])try{fs.unlinkSync(x)}catch{}
const env={...process.env,API_RATE_LIMIT:'1000000',PORT:'3105',PUBLIC_URL:'http://127.0.0.1:3105',TRUST_PROXY:'0',NODE_ENV:'test',ALLOW_BROWSER:'1',REQUIRE_DEPOSIT:'0',SIGNUP_BONUS:'2000',ALLOW_PHONE_SIGNUP:'1',DB_PATH:file};const setup=spawnSync(process.execPath,['manage.js','admin','+923000000001','TestAdminPassword_42!'],{cwd:root,env,encoding:'utf8'});assert.equal(setup.status,0,setup.stderr);let server,db;const cookies={};let checks=0;
async function api(pathname,body,who='p',key=randomUUID()){const r=await fetch('http://127.0.0.1:3105'+pathname,{method:body?'POST':'GET',headers:{...(cookies[who]?{Cookie:cookies[who]}:{}),...(body?{'Content-Type':'application/json','X-Velvet-Client':'pilot','X-Request-ID':key}:{})},body:body?JSON.stringify(body):undefined});const set=r.headers.get('set-cookie');if(set)cookies[who]=set.split(';')[0];const d=await r.json();return {status:r.status,...d};}
const ok=(v,msg)=>{assert(v,msg);checks++};const SCR_MAX=require('../promo').SCRATCH_MAX;
(async()=>{server=spawn(process.execPath,['server.js'],{cwd:root,env,stdio:['ignore','pipe','pipe']});await new Promise((resolve,reject)=>{server.stdout.on('data',b=>{if(b.toString().includes('listening'))resolve()});server.on('error',reject);server.on('exit',code=>reject(Error('server exited '+code)))});db=new Database(file);
await api('/api/login',{phone:'+923000000001',password:'TestAdminPassword_42!'},'admin');
const D1='c0ffee00c0ffee00c0ffee00c0ffee11';
const g=await api('/api/guest',{accepted:true,device:D1},'a');ok(g.status===201,'quick play account');const uid=g.user.uid,row=db.prepare('SELECT id FROM users WHERE uid=?').get(uid);
let d=await api('/api/admin/grant',{userId:row.id,amount:20000,reason:'Automated isolated test allowance'},'admin');ok(d.status===200,'admin grant');
/* ---- v34: jackpot rule, paytables, free spins, golden buffalo wheel, paid wild rounds ---- */
const E=require('../engine'),J0=require('../jackpot');
d=await api('/api/jackpots',null,'a');ok(d.status===200&&d.minBet===50&&d.mult.minor===50&&d.mult.major===100&&d.mult.grand===200&&d.mult.mini===undefined,'jackpot table: MINOR 50x / MAJOR 100x / GRAND 200x (no MINI), unlocked at bet 50');
{const D=new Database(':memory:');D.exec("CREATE TABLE settings(key TEXT PRIMARY KEY,value TEXT)");D.prepare("INSERT INTO settings VALUES('jp_boost','10')").run();const J=J0({get(){}},{db:D,auth:()=>{}});
 for(let i=0;i<20000;i++)ok(J.roll(49)===null&&J.spin(1,49,'T')===null,'bets below 50 can never win a jackpot');
 let hits=0;const seen={};for(let i=0;i<400000;i++){const r=J.spin(1,50,'T');if(r){hits++;seen[r.tier]=1;ok(r.amount===50*r.mult&&r.mult===({minor:50,major:100,grand:200})[r.tier],'a hit pays bet x multiplier');}}
 ok(hits>20&&seen.minor,'boosted jackpots hit ('+hits+')');ok(J.TIERS.map(t=>t.id+t.tiles).join()==='minor3,major4,grand5','3 tiles = MINOR, 4 = MAJOR, 5 = GRAND');
 const D2=new Database(':memory:');D2.exec("CREATE TABLE settings(key TEXT PRIMARY KEY,value TEXT)");const J2=J0({get(){}},{db:D2,auth:()=>{}});let paid=0,n=2000000;for(let i=0;i<n;i++){const t=J2.roll(100);if(t)paid+=100*t.mult}
 const rtp=paid/(n*100);ok(rtp>.006&&rtp<.02,'jackpots return about 1.2% ('+(rtp*100).toFixed(2)+'%)');D.close();D2.close();}
for(let i=0;i<40;i++){const r=await api('/api/play',{game:'dragon',bet:i<20?10:100},'a');ok(r.status===200||r.status===201,'slot spin');if(i<20)ok(!r.round.jackpot,'no jackpot at bet 10');}
/* paytables: three games in the bull style, three in the cat style */
{ok(JSON.stringify(E.STYLE)===JSON.stringify({dragon:'bull',safari:'bull',tiger:'bull',buffalo:'cat',egypt:'cat',forest:'cat',kemet:'cat',climber:'bull'}),'four bull-style and four cat-style games');
 for(const g of Object.keys(E.STYLE)){const P=E.PAYS[g];ok(E.ORDER.length===8&&E.ORDER.every(s=>P[s]&&P[s].length===3),g+': eight paying symbols with a 3/4/5 prize');
  ok(JSON.stringify(P[3])===(E.STYLE[g]==='bull'?'[35,80,300]':'[35,80,650]'),g+': the 35 / 80 symbol pays 300 (bull) or 650 (cat) for five');
  ok(E.ORDER.every((s,i)=>i===0||P[s][2]>=P[E.ORDER[i-1]][2]&&P[s][0]>=P[E.ORDER[i-1]][0]),g+': prizes rise with the symbol');
  ok(E.WGT[g].length===11&&E.WGT[g].reduce((a,b)=>a+b,0)===6400&&E.WGT[g][10]===0,g+': reel weights sum to 6400, the jackpot tile is never random');}
 ok(JSON.stringify(E.TABLES.bull[5])==='[70,170,400]'&&JSON.stringify(E.TABLES.cat[5])==='[75,175,1250]','top symbols: 70/170/400 and 75/175/1250');}
/* FREE symbols: 3 / 4 / 5 = 5 / 10 / 15 free spins in every game, and they never open the buffalo wheel */
{for(const g of Object.keys(E.STYLE)){const W=E.WGT[g],tot=W.reduce((a,b)=>a+b,0),sc=W.slice(0,7).reduce((a,b)=>a+b,0)+1;
  for(const [k,fs] of [[3,5],[4,10],[5,15]])for(const st of [0,1,2].filter(s=>s+k<=5)){let c=0;const rng=n=>{if(n!==tot)return n-1;const q=c++;return (q%3===0&&Math.floor(q/3)>=st&&Math.floor(q/3)<st+k)?sc:0};const r=E.slots(g,100,null,rng);ok(r.scatters===k&&r.free===fs,g+': '+k+' FREE reels in a row from reel '+(st+1)+' = '+fs+' free spins');ok(!r.lucky&&(g!=='buffalo'||(r.wheel===0&&r.mode==='plain')),g+': FREE symbols never open the Lucky Spin');}}}
/* the JACKPOT tile */
{for(const g of Object.keys(E.STYLE))for(const [tier,n] of [['minor',3],['major',4],['grand',5]]){const r=E.slots(g,100,null,undefined,{jp:tier});const j=r.jackpot;ok(j&&j.tier===tier&&j.count===n&&j.amount===100*E.JACKPOT_X[tier],g+' '+tier+': '+n+' tiles');
   let tiles=0;for(let c=0;c<5;c++)for(let q=0;q<3;q++)if(r.grid[c][q]===10)tiles++;ok(tiles===n&&Array.from({length:n},(_,c)=>r.grid[c][E.LINES[j.line][c]]).every(x=>x===10),g+': tiles sit on one payline from reel 1');ok(r.payout>=j.amount,'the prize is in the payout');}
 let tease=0;for(let i=0;i<60000;i++){const r=E.slots('dragon',10);ok(!r.grid.flat().includes(10)&&!r.jackpot,'no jackpot tile at bet 10');}
 for(let i=0;i<60000;i++){const r=E.slots(['dragon','safari','tiger','buffalo','forest','egypt','kemet','climber'][i%8],100);const n=r.grid.flat().filter(x=>x===10).length;if(n)tease++;ok(n<=2&&!r.jackpot,'teaser tiles are one or two, never three');}
 ok(tease>1500&&tease<6000,'one or two tiles tease now and then ('+tease+')');
 for(let i=0;i<2000;i++){const r=E.slots('safari',100,i%5,undefined,{jp:'grand'});ok(!r.jackpot&&!r.grid.flat().includes(10),'free spins never carry the jackpot tile');}
 const ev=E.slots('dragon',100,null,undefined,{jp:'grand'}).grid;ok(E.evaluateSlots(ev,100).payout>=0,'tiles break lines but never crash the evaluator');}
/* Thunder Buffalo: golden buffalo and the wheel */
{let n=300000,lucky=0;const types={};
 for(let i=0;i<n;i++){const r=E.slots('buffalo',100);if(!Array.isArray(r.bulls))throw Error('buffalo has bulls array');ok(r.wheel===0,'no scatter wheel in Thunder Buffalo');if(r.bulls.length>=3){ok(!!r.lucky,'3 golden buffalo always open the Lucky Spin');}else ok(!r.lucky,'fewer than 3 never do');if(r.lucky){lucky++;types[r.lucky.type]=1;ok(E.LUCKY[r.lucky.seg][0]===r.lucky.type,'wheel result matches the segment');}}
 ok(lucky/n>0.0002&&lucky/n<0.0007,'Lucky Spin rate is rare but real ('+(lucky/n*100).toFixed(3)+'%)');
 const T={};for(let i=0;i<30000;i++){const r=E.slots('buffalo',100,null,undefined,{force:true});T[r.lucky.type+r.lucky.value]=(T[r.lucky.type+r.lucky.value]||0)+1;
  if(r.lucky.type==='jp'){ok(r.lucky.jackpot.amount===100*E.JACKPOT_X[['minor','major','grand'][r.lucky.value-1]]&&r.payout>=r.lucky.jackpot.amount,'wheel jackpot pays bet x multiplier');}
  if(r.lucky.type==='wild1')ok(r.mode==='w1'&&r.free===5&&r.lucky.paid,'expanding wild: 5 paid rounds');if(r.lucky.type==='wild2')ok(r.mode==='w2'&&r.free===5&&r.lucky.paid,'double wild: 5 paid rounds');if(r.lucky.type==='free')ok(r.mode==='plain'&&r.free>=5,'free spins are plain');}
 ok(['free15','free10','free5','jp1','jp2','jp3','wild15','wild25'].every(k=>T[k]>0),'all eight wheel segments can land');
 for(let i=0;i<20000;i++){const r=E.slots('buffalo',10,null,undefined,{force:true});ok(r.lucky.type!=='jp','jackpot segments are locked below bet 50');}
 const steps=[0,1,2,3,4].map(s=>E.wildCols('w1',s,E.ri).join());ok(steps.join('|')==='4|3|2|1|0','expanding wild: 5 rounds, one reel forward each round');
 const two=[0,1,2,3].map(s=>E.wildCols('w2',s,E.ri).join());ok(two.join('|')==='3,4|2,3|1,2|0,1','double wild starts on reels 4 and 5 and moves forward');for(let i=0;i<200;i++){const c=E.wildCols('w2',4,E.ri);ok(c[0]===0&&c[1]>=1&&c[1]<=4,'on the last round one column is kept on reel 1, the other lands on any reel');}
 for(let s=0;s<5;s++){const a=E.slots('buffalo',100,s,undefined,{mode:'w1'}),b=E.slots('buffalo',100,s,undefined,{mode:'w2'});ok(a.paid&&a.free===0&&a.expandedCols.length===1&&a.grid[a.expandedCols[0]].every(x=>x===6),'wild round shows one full reel and no retrigger');ok(b.paid&&b.free===0&&b.expandedCols.length===2&&b.expandedCols.every(c=>b.grid[c].every(x=>x===6)),'double wild round shows two full reels');}
 const pl=E.slots('buffalo',100,0,undefined,{mode:'plain'});ok(pl.expandedCols.length===0&&!pl.paid,'plain free spins have no wild reel and are free');
 for(let i=0;i<2000;i++){const r=E.slots('dragon',9);ok(!r.bulls&&!r.lucky,'other slots have no buffalo bonus')}}
/* wild rounds through the server: played with VC, saved when the balance runs out */
{const bal=()=>db.prepare('SELECT balance FROM users WHERE id=?').get(row.id).balance;
 db.prepare("INSERT INTO bonuses(user_id,game,remaining,bet,step,mode) VALUES(?,?,?,?,?,?) ON CONFLICT(user_id,game) DO UPDATE SET remaining=excluded.remaining,bet=excluded.bet,step=excluded.step,mode=excluded.mode").run(row.id,'buffalo',3,100,0,'w2');
 const me0=await api('/api/me',null,'a');ok(me0.bonuses.some(b=>b.game==='buffalo'&&b.mode==='w2'&&b.remaining===3),'the saved bonus tells the app it is a wild round');
 db.prepare('UPDATE users SET balance=50 WHERE id=?').run(row.id);
 d=await api('/api/play',{game:'buffalo',bet:100},'a');ok(d.status===400,'a wild round needs the VC: not enough balance is refused');
 {const b=db.prepare("SELECT remaining,step,mode FROM bonuses WHERE user_id=? AND game='buffalo'").get(row.id);ok(b.remaining===3&&b.step===0&&b.mode==='w2'&&bal()===50,'the wild bonus waits exactly where it stopped');}
 db.prepare('UPDATE users SET balance=5000 WHERE id=?').run(row.id);let step=0;
 for(let i=0;i<3;i++){const b0=bal();const r=await api('/api/play',{game:'buffalo',bet:100},'a');ok(r.status===200||r.status===201,'wild round '+(i+1));ok(r.round.paid===true&&r.round.freeSpin===true,'flagged as a paid wild round');ok(bal()===b0-100+r.round.payout,'the bet is taken, the win is paid');ok(r.round.expandedCols.length===2,'two wild reels in a double wild round');ok(r.round.free===0&&r.round.awarded===0,'no retrigger in wild rounds');}
 {const b=db.prepare("SELECT remaining FROM bonuses WHERE user_id=? AND game='buffalo'").get(row.id);ok(b.remaining===0,'three rounds played, the queue is empty');}
 db.prepare("INSERT INTO bonuses(user_id,game,remaining,bet,step,mode) VALUES(?,?,?,?,?,?) ON CONFLICT(user_id,game) DO UPDATE SET remaining=excluded.remaining,bet=excluded.bet,step=excluded.step,mode=excluded.mode").run(row.id,'buffalo',2,100,0,'plain');
 for(let i=0;i<2;i++){const b0=bal();const r=await api('/api/play',{game:'buffalo',bet:100},'a');ok(r.status===200&&r.round.freeSpin===true&&!r.round.paid&&bal()===b0+r.round.payout,'plain free spins cost nothing');}
 for(let i=0;i<5;i++){const r=await api('/api/play',{game:'buffalo',bet:100},'a');ok(r.status===200||r.status===201,'buffalo spin');}
 /* the jackpot tile through the server (chances boosted tenfold for the test) */
 db.prepare("INSERT OR REPLACE INTO settings(key,value) VALUES('jp_boost','10')").run();db.prepare('UPDATE users SET balance=500000 WHERE id=?').run(row.id);
 let jr=null,tries=0;while(!jr&&tries<5000){tries++;const r=await api('/api/play',{game:['dragon','tiger','safari','forest','egypt'][tries%5],bet:50},'a');ok(r.status===200||r.status===201,'jackpot hunt spin '+tries+' '+r.status+' '+(r.error||''));if(r.round.jackpot)jr=r.round;}
 ok(!!jr&&jr.jackpot.amount===50*jr.jackpot.mult&&jr.payout>=jr.jackpot.amount&&jr.grid[0][E.LINES[jr.jackpot.line][0]]===10,'the server paid a jackpot tile win ('+tries+' spins)');
 const last=await api('/api/jackpots',null,'a');ok(last.last.some(x=>x.tier===jr.jackpot.tier),'the win was recorded');
 db.prepare("DELETE FROM settings WHERE key='jp_boost'").run();db.prepare("DELETE FROM bonuses WHERE user_id=?").run(row.id);}

/* ---- scratch cards: given by recharges, one card a day ---- */
d=await api('/api/promo',null,'a');ok(d.status===200&&d.scratch.unscratched>=30*d.scratch.level&&d.scratch.levelCards===30,'every VIP level reached gives 30 cards (level '+d.scratch.level+': '+d.scratch.unscratched+')');
d=await api('/api/promo',null,'a');{const n=d.scratch.unscratched;d=await api('/api/promo',null,'a');ok(d.scratch.unscratched===n,'level cards are paid only once');}
db.prepare('DELETE FROM scratch_cards WHERE user_id=?').run(row.id);d=await api('/api/promo',null,'a');ok(d.scratch.unscratched===0,'(level packs already paid are not paid again)');
const L0=d.scratch.level,M0=SCR_MAX[L0-1];ok(d.scratch.max===M0&&d.scratch.tiers.length===7&&d.scratch.tiers[0][0]===0.1&&d.scratch.tiers[6][1]===M0&&d.scratch.tiers.map(t=>t[2]).join()==='cash,bonus,cash,bonus,cash,bonus,cash','prize steps CASH/BONUS alternate, 0.1 to '+M0);
{const P=require('../promo');ok(P.packFor(99)===0&&P.packFor(100)===2&&P.packFor(499)===4&&P.packFor(500)===6&&P.packFor(1000)===10&&P.packFor(10000)===50&&P.packFor(99999)===50,'scratch cards by recharge: under 100 none, 100 = 2, 500 = 6, 10000 = 50');
 for(const L of [1,2,3]){let both=0;for(let i=0;i<4000;i++){const c=P.drawCard(L);if(c.cash&&c.bonus)both++;ok(c.cash+c.bonus>0,'every card has a prize');}ok(both===0,'low levels show a single prize per card (level '+L+')');}
 for(const L of [5,10]){let both=0,N=6000;for(let i=0;i<N;i++){const c=P.drawCard(L);if(c.cash&&c.bonus)both++;const m=SCR_MAX[L-1]*10;ok(c.cash<=m&&c.bonus<=m&&c.cash+c.bonus>=1,'prizes stay within the level maximum');}ok(Math.abs(both/N-P.BOTH_P[L-1])<.04,'high levels show both prizes on some cards (level '+L+': '+(both/N*100).toFixed(0)+'%)');}}
{const g2=await api('/api/guest',{accepted:true,device:'c0ffee00c0ffee00c0ffee00c0ffee22'},'b');ok(g2.status===201,'second account');const r2=db.prepare('SELECT id FROM users WHERE uid=?').get(g2.user.uid).id;
 d=await api('/api/promo',null,'b');ok(d.scratch.unscratched===30*d.scratch.level&&Array.isArray(d.scratch.ladder)&&d.scratch.ladder[0][0]===100,'a new account gets the 30 cards of its level; the recharge ladder starts at 100');
 db.prepare('DELETE FROM scratch_cards WHERE user_id=?').run(r2);d=await api('/api/promo/scratch',{},'b');ok(d.status===409,'cannot scratch without cards');
 {const L=(await api('/api/me',null,'b')).levels;d=await api('/api/admin/grant',{userId:r2,amount:L[2].need,reason:'Automated isolated test allowance'},'admin');ok(d.status===200,'admin grant');}
 d=await api('/api/promo',null,'b');ok(d.scratch.level>=3&&d.scratch.unscratched===require('../promo').packFor(((await api('/api/me',null,'b')).levels[2].need))+30*(d.scratch.level-1),'an admin grant gives recharge cards, and each new VIP level gives 30 ('+d.scratch.unscratched+')');db.prepare('DELETE FROM scratch_cards WHERE user_id=?').run(r2);
 /* an approved deposit of 500 gives 6 cards; 99 gives none */
 for(const [amt,cards] of [[99,0],[500,6]]){db.prepare("INSERT INTO payment_requests(user_id,kind,amount,details,status,created) VALUES(?, 'deposit',?,'ref','pending',?)").run(r2,amt,Date.now());
  const rid=db.prepare("SELECT id FROM payment_requests WHERE kind='deposit' AND user_id=? ORDER BY id DESC").get(r2).id;
  d=await api('/api/admin/request/resolve',{id:rid,decision:'approve',note:''},'admin');ok(d.status===200,'deposit '+amt+' approved');
  d=await api('/api/promo',null,'b');ok(d.scratch.unscratched===(amt===99?0:cards),'deposit of '+amt+' gives '+cards+' cards ('+d.scratch.unscratched+')');}
 d=await api('/api/promo',null,'b');ok(d.scratch.unscratched===6&&d.scratch.total===6&&d.scratch.canScratch&&!d.scratch.dailyDone,'a card can be scratched today');
 const bal0=(await api('/api/me',null,'b')).user.balance;const LV3=d.scratch.level;
 d=await api('/api/promo/scratch',{},'b');ok(d.status===200&&((d.cash>=.1)!==(d.bonus>=.1)||LV3>=4)&&d.cash<=SCR_MAX[LV3-1]&&d.bonus<=SCR_MAX[LV3-1],'a card shows prizes within the level maximum');ok(d.left===5,'5 cards left');
 const b1=(await api('/api/me',null,'b')).user.balance;ok(b1===bal0+Math.floor(d.cash+1e-9),'only whole VC of a cash prize is paid at once');
 d=await api('/api/promo/scratch',{},'b');ok(d.status===409,'only one card per day');
 d=await api('/api/promo',null,'b');ok(d.scratch.dailyDone&&!d.scratch.canScratch&&d.scratch.unscratched===5,'the window shows the daily limit');
 db.prepare('UPDATE scratch_cards SET created=created-86400000*40 WHERE user_id=?').run(r2);db.prepare('UPDATE scratch_cards SET scratched=scratched-86400000 WHERE user_id=? AND scratched IS NOT NULL').run(r2);
 d=await api('/api/promo',null,'b');ok(d.scratch.unscratched===5&&d.scratch.canScratch,'next day: cards never expire, one more can be scratched');
 d=await api('/api/promo/scratch',{},'b');ok(d.status===200&&d.left===4,'the next day card works');
 /* VIP gifts: fixed amount by level; VIP 1 = 5 / 10 / 15, then it grows */
 {const v=(await api('/api/promo',null,'b')).vip;ok(v.gifts.length===3&&v.gifts.every(x=>['wait','ready'].includes(x.state)),'each VIP gift has exactly one state, never locked');
  ok(v.level>1||(v.gifts[0].amount===5&&v.gifts[1].amount===10&&v.gifts[2].amount===15),'VIP 1 gifts are 5 / 10 / 15 ('+v.gifts.map(x=>x.amount)+')');
  const G=require('../promo').GIFTS;for(const k of ['daily','weekly','monthly'])ok(G[k].every((x,i)=>i===0||x>G[k][i-1]),k+' gifts rise with every VIP level');
  const dg=v.gifts[0];ok(dg.state==='ready'&&dg.when==='Every day','the daily gift is open today');
  {const d0=Math.floor((Date.now()+5*3600000)/86400000),dow=(d0+4)%7,md=new Date(Date.now()+5*3600000).getUTCDate();
   ok(v.gifts[1].state===(dow===5?'ready':'wait')&&v.gifts[1].when==='Every Friday','the weekly gift only opens on Friday (today dow '+dow+')');
   ok(v.gifts[2].state===(md===1?'ready':'wait')&&v.gifts[2].when==='On the 1st of every month','the monthly gift only opens on the 1st (today '+md+')');
   if(v.gifts[1].state==='wait'){d=await api('/api/promo/vip',{kind:'weekly'},'b');ok(d.status===409,'weekly cannot be collected on other days');ok(v.gifts[1].waitMs>0&&v.gifts[1].waitMs<=7*86400000,'weekly counts down to Friday');}
   if(v.gifts[2].state==='wait'){d=await api('/api/promo/vip',{kind:'monthly'},'b');ok(d.status===409,'monthly cannot be collected on other days');ok(v.gifts[2].waitMs>0&&v.gifts[2].waitMs<=31*86400000,'monthly counts down to the 1st');}
   for(const k of ['weekly','monthly']){const g=v.gifts[k==='weekly'?1:2];if(g.state==='ready'){d=await api('/api/promo/vip',{kind:k},'b');ok(d.status===200&&d.amount===g.amount,k+' collected on its day');d=await api('/api/promo/vip',{kind:k},'b');ok(d.status===409,k+' only once on its day');}}
   /* the Friday / 1st rules for any date */
   for(const [wd,md2] of [[5,1],[0,15]]){db.prepare("INSERT OR REPLACE INTO settings(key,value) VALUES('vip_week_day',?)").run(String(wd));db.prepare("INSERT OR REPLACE INTO settings(key,value) VALUES('vip_month_day',?)").run(String(md2));
     const vv=(await api('/api/promo',null,'b')).vip;ok(vv.gifts[1].when==='Every '+['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][wd],'weekly day setting '+wd);}
   db.prepare("DELETE FROM settings WHERE key IN ('vip_week_day','vip_month_day')").run();}
  d=await api('/api/promo/vip',{kind:'daily'},'b');ok(d.status===200&&d.amount===dg.amount,'daily gift collected ('+dg.amount+')');
  const v2=(await api('/api/promo',null,'b')).vip;ok(v2.gifts[0].state==='wait'&&v2.gifts[0].collectedToday&&v2.gifts[0].waitMs>0&&v2.gifts[0].waitMs<=86400000,'then it waits for the next day');
  d=await api('/api/promo/vip',{kind:'daily'},'b');ok(d.status===409,'cannot collect twice');
  db.prepare("UPDATE vip_state SET last=last-86400000-1000 WHERE user_id=?").run(r2);
  const v3=(await api('/api/promo',null,'b')).vip;ok(v3.gifts[0].state==='ready','the next day it is ready again ('+v3.gifts[0].state+')');}
 /* weekly / monthly cards: real money only */
 d=await api('/api/promo/card/buy',{plan:'weekly'},'b');ok(d.status===409&&/payment method/i.test(JSON.stringify(d)),'buying a card with VC is closed (no payment method yet)');}
/* tenth-VC piggy: release 25% of the wager */
{const g0=await api('/api/piggy',null,'b');ok(g0.locked+g0.ready>=0,'piggy readable');}
d=await api('/api/promo/checkin',{},'a');ok(d.status===200&&d.amount>0,'check-in goes to the piggy bank');const ci=d.amount;
{let wag=0;while(wag<ci/.25+200){const r=await api('/api/play',{game:'dragon',bet:100},'a');ok(r.status===200||r.status===201,'wager spin');wag+=100;}
 d=await api('/api/piggy',null,'a');ok(d.ready>=ci-1e-9&&d.collectable>=1,'playing released the bonus ('+d.ready+')');const c=await api('/api/piggy/collect',{},'a');ok(c.status===200&&c.amount===Math.floor(d.ready+1e-9),'collect pays whole VC only');}
d=await api('/api/pulse',null,'a');ok(typeof d.g==='number'&&typeof d.k==='number','pulse carries the piggy numbers');
d=await api('/api/play',{game:'horse',bet:100,horse:2},'a');ok(d.status===200||d.status===201,'horse round');
console.log('PASS '+checks+' v34 checks: jackpot tile, paytables, free spins, golden buffalo wheel, paid wild rounds, level scratch packs, piggy bank.');
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{db?.close();server?.kill('SIGTERM')});
