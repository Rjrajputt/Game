'use strict';
/* Tests for the ten additional games: exact return-to-player, Monte-Carlo checks, hidden information, validation,
   restore of unfinished rounds, idempotency and ledger reconciliation. Run: node tests/games2.js */
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),{spawn,spawnSync}=require('child_process'),{randomUUID}=require('crypto'),Database=require('better-sqlite3');
const G=require('../games2'),E=require('../engine');
let checks=0;const ok=(v,m)=>{assert(v,m);checks++};

/* ---------- 1. exact RTP ---------- */
const R=G.rtp();
ok(Math.abs(R.coin-.96)<1e-9,'coin RTP 96%');
ok(Math.abs(R.dice50-.96)<1e-9,'dice 50% RTP 96%');
for(const k of ['low','medium','high'])ok(R.wheel[k]>.95&&R.wheel[k]<=.9667,'wheel '+k+' RTP '+R.wheel[k]);
for(const [p,v] of Object.entries(R.keno))ok(v>.82&&v<.9601,'keno '+p+' picks RTP '+v.toFixed(4));
ok(R.scratch>.95&&R.scratch<.96,'scratch RTP '+R.scratch);
ok(R.fruit>.95&&R.fruit<.96,'fruit RTP '+R.fruit);
for(const [m,t] of Object.entries(G.KENO))for(const v of Object.values(t))ok(v<=500,'keno cap');
for(const k of [1,3,5,10,15,20,24])ok(G.minesMult(k,25-k)<=500&&G.minesMult(k,1)>=1,'mines multipliers bounded');
/* every mines/tower/hilo multiplier chain is 0.96 × (1/probability) within rounding */
for(const k of G.MINE_OPTIONS){let p=1;for(let s=1;s<=Math.min(8,25-k);s++){p*=(25-k-s+1)/(25-s+1);const m=G.minesMult(k,s);if(m<500)ok(m*p<=.9601&&m*p>=.94,`mines k=${k} s=${s} RTP ${(m*p).toFixed(4)}`)}}
for(const d of Object.keys(G.TOWER)){const pr=G.towerProb(d);for(let n=1;n<=G.FLOORS;n++){const m=G.towerMult(d,n);if(m<500)ok(m*Math.pow(pr,n)<=.9601&&m*Math.pow(pr,n)>.94,`tower ${d} floor ${n}`)}}
ok(G.diceMult(2)===48&&G.diceMult(95)===1.01&&G.diceMult(50)===1.92,'dice multipliers');
ok(G.WHEEL_SEG.low.length===30&&G.WHEEL_SEG.medium.length===30&&G.WHEEL_SEG.high.length===30,'wheel layouts have 30 segments');
for(const k of ['low','medium','high']){const cnt={};G.WHEEL_SEG[k].forEach(m=>cnt[m]=(cnt[m]||0)+1);for(const [m,c] of G.WHEEL[k])ok(cnt[m]===c,'wheel layout keeps counts '+k+' '+m)}

/* ---------- 2. Monte-Carlo of the real code paths ---------- */
function mc(label,fn,n,lo,hi){let bet=0,pay=0;for(let i=0;i<n;i++){const [b,p]=fn();bet+=b;pay+=p}const r=pay/bet;ok(r>=lo&&r<=hi,`${label}: simulated return ${(r*100).toFixed(2)}% (${lo}–${hi})`);return r}
const B=1000;
mc('coin',()=>[B,G.start('coin',B,{pick:'heads'}).payout],200000,.94,.98);
for(const [d,c] of [['under',10],['over',10],['under',50],['over',80],['under',95],['under',2]])mc(`dice ${d} ${c}%`,()=>[B,G.start('dice',B,{dir:d,chance:c}).payout],d==='under'&&c===2?600000:200000,c===2?.85:.93,c===2?1.1:.99);
for(const t of [1.5,2,10])mc('limbo '+t,()=>[B,G.start('limbo',B,{target:t}).payout],300000,t>=10?.88:.93,t>=10?1.04:.99);
for(const k of ['low','medium','high'])mc('wheel '+k,()=>[B,G.start('wheel',B,{risk:k}).payout],200000,k==='high'?.9:.93,k==='high'?1.03:.995);
for(const n of [1,3,5,8,10])mc('keno '+n,()=>[B,G.start('keno',B,{picks:Array.from({length:n},(_,i)=>i*3+1)}).payout],200000,n>=8?.6:.8,n===1?.99:.98);
mc('scratch',()=>[B,G.start('scratch',B,{}).payout],300000,.85,1.06);
mc('fruit',()=>[100,G.start('fruit',100,{}).payout],300000,.9,1.0);
/* step games through the real action code */
function playMines(k,picks){const o=G.start('mines',B,{mines:k}),r={bet:B,game:'mines'};let s=o.state;for(let i=0;i<picks;i++){const idx=[...Array(25).keys()].filter(x=>!s.picked.includes(x))[0];const a=G.action(r,s,'pick',{index:idx});s=a.state;if(a.done)return [B,a.payout]}const a=G.action(r,s,'collect',{});return [B,a.payout]}
mc('mines 3 mines / 3 picks',()=>playMines(3,3),150000,.94,.98);
mc('mines 10 mines / 2 picks',()=>playMines(10,2),150000,.94,.98);
function playTower(d,floors){const o=G.start('tower',B,{difficulty:d}),r={bet:B,game:'tower'};let s=o.state;for(let i=0;i<floors;i++){const a=G.action(r,s,'pick',{index:0});s=a.state;if(a.done)return [B,a.payout]}return [B,G.action(r,s,'collect',{}).payout]}
mc('tower easy 3 floors',()=>playTower('easy',3),150000,.94,.98);mc('tower hard 2 floors',()=>playTower('hard',2),150000,.94,.98);mc('tower expert 2 floors',()=>playTower('expert',2),150000,.93,.99);
function playHilo(steps){const o=G.start('hilo',B,{}),r={bet:B,game:'hilo'};let s=o.state;for(let i=0;i<steps;i++){const dir=G.hiloProb(s.card,'hi')>=G.hiloProb(s.card,'lo')?'hi':'lo';if(G.hiloProb(s.card,dir)>=1){s.card=s.card===1?2:12}const a=G.action(r,s,s.card===1?'hi':s.card===13?'lo':dir,{});if(!a)throw Error('no result');s=a.state;if(a.done)return [B,a.payout]}return [B,G.action(r,s,'collect',{}).payout]}
mc('hilo best guess x2',()=>playHilo(2),200000,.93,.99);

/* ---------- 3. validation ---------- */
const bad=(g,b,body)=>{let t=false;try{G.start(g,b,body)}catch(e){t=e.status===400}return t};
ok(bad('mines',B,{mines:25})&&bad('mines',B,{mines:0})&&bad('mines',B,{})&&bad('tower',B,{difficulty:'x'}),'bad mines/tower setup rejected');
ok(bad('dice',B,{dir:'up',chance:50})&&bad('dice',B,{dir:'under',chance:1})&&bad('dice',B,{dir:'under',chance:96})&&bad('dice',B,{dir:'under',chance:50.5}),'bad dice rejected');
ok(bad('limbo',B,{target:1})&&bad('limbo',B,{target:501})&&bad('limbo',B,{target:'2'})&&bad('limbo',B,{target:2.005}),'bad limbo targets rejected');
ok(bad('coin',B,{pick:'edge'})&&bad('wheel',B,{risk:'x'}),'bad coin/wheel rejected');
ok(bad('keno',B,{picks:[]})&&bad('keno',B,{picks:[1,1]})&&bad('keno',B,{picks:[0]})&&bad('keno',B,{picks:[41]})&&bad('keno',B,{picks:Array.from({length:11},(_,i)=>i+1)})&&bad('keno',B,{picks:'1'}),'bad keno picks rejected');
{const o=G.start('mines',B,{mines:3}),r={bet:B};let t=0;for(const bd of [{index:-1},{index:25},{index:1.5},{}])try{G.action(r,o.state,'pick',bd)}catch(e){if(e.status===400)t++}ok(t===4,'bad mines tile rejected');
 try{G.action(r,o.state,'collect',{});ok(false,'collect with no gems')}catch(e){ok(e.status===400,'cannot collect before the first gem')}}
{const o=G.start('hilo',B,{});o.state.card=1;let t=false;try{G.action({bet:B},o.state,'hi',{})}catch(e){t=e.status===400}ok(t,'certain-win guess disabled');o.state.card=13;t=false;try{G.action({bet:B},o.state,'lo',{})}catch(e){t=e.status===400}ok(t,'certain-win guess disabled (king)')}

/* ---------- 4. HTTP: real server ---------- */
const root=path.resolve(__dirname,'..'),file=path.join(root,'.cache','games2.sqlite');fs.mkdirSync(path.dirname(file),{recursive:true});for(const x of [file,file+'-wal',file+'-shm'])try{fs.unlinkSync(x)}catch{}
const env={...process.env,PORT:'3102',TRUST_PROXY:'0',NODE_ENV:'test',ALLOW_BROWSER:'1',SIGNUP_BONUS:'200000',ALLOW_PHONE_SIGNUP:'1',DB_PATH:file};
let cookie='',server;
async function api(p,body,key=randomUUID()){const r=await fetch('http://127.0.0.1:3102'+p,{method:body?'POST':'GET',headers:{...(cookie?{Cookie:cookie}:{}),...(body?{'Content-Type':'application/json','X-Velvet-Client':'pilot','X-Request-ID':key}:{}),Origin:'http://127.0.0.1:3102'},body:body?JSON.stringify(body):undefined});const sc=r.headers.get('set-cookie');if(sc)cookie=sc.split(';')[0];let j={};try{j=await r.json()}catch{}j.status=r.status;return j}
(async()=>{
  server=spawn(process.execPath,['server.js'],{cwd:root,env,stdio:['ignore','pipe','pipe']});
  await new Promise((res,rej)=>{server.stdout.on('data',b=>{if(b.toString().includes('listening'))res()});server.stderr.on('data',b=>process.stderr.write(b));setTimeout(()=>rej(Error('server start timeout')),15000)});
  try{
    let d=await api('/api/register',{phone:'03005550101',password:'PlayerPassword_42!',accepted:true});ok(d.status===201,'register');const uid=d.user.id;
    const cfg=await api('/api/games2');ok(cfg.status===200&&cfg.wheel.low.length===30&&cfg.keno['10']&&cfg.max===500,'config route');
    /* instant games */
    const plays=[['dice',{dir:'under',chance:50}],['limbo',{target:2}],['coin',{pick:'tails'}],['wheel',{risk:'high'}],['keno',{picks:[1,2,3,4,5]}],['scratch',{}]];
    for(const [game,extra] of plays){const bal0=(await api('/api/me')).user.balance;d=await api('/api/play',{game,bet:100,...extra});ok(d.status===200&&d.round.status==='done'&&d.round.game===game,game+' plays and settles');ok(d.balance===bal0-100+d.round.payout,game+' balance = before − bet + payout');ok(d.round.label&&!('bombs'in d.round),game+' has a label')}
    d=await api('/api/play',{game:'fruit',bet:5});ok(d.status===200&&d.round.reels.length===3&&d.round.status==='done','fruit slot plays with a slot bet');
    d=await api('/api/play',{game:'fruit',bet:20000});ok(d.status===400,'fruit rejects a non-slot bet');
    d=await api('/api/play',{game:'dice',bet:5,dir:'under',chance:50});ok(d.status===400,'dice rejects bets below 10');
    d=await api('/api/play',{game:'dice',bet:100,dir:'under',chance:50});const dr=d.round;
    /* scratch result */
    d=await api('/api/play',{game:'scratch',bet:100});ok(d.round.cells.length===9&&d.round.cells.every(c=>c>=0&&c<7),'scratch card has nine cells');
    {const c=d.round.cells,cnt={};c.forEach(x=>cnt[x]=(cnt[x]||0)+1);const trip=Object.keys(cnt).filter(k=>cnt[k]>=3);ok((d.round.winSymbol>=0)===(trip.length===1)&&(trip.length<=1),'scratch: exactly one triple only on a win');ok(d.round.winSymbol<0||cnt[d.round.winSymbol]===3,'scratch winning symbol appears exactly three times')}
    /* mines */
    d=await api('/api/play',{game:'mines',bet:100,mines:5});ok(d.status===200&&d.round.status==='active'&&!('bombs'in d.round)&&d.round.picked.length===0,'mines starts without revealing bombs');const mid=d.round.id;
    const row=new Database(file,{readonly:true}).prepare('SELECT state FROM rounds WHERE id=?').get(mid);const secret=JSON.parse(row.state);ok(secret.bombs.length===5,'server stored five bombs');
    d=await api('/api/play',{game:'mines',bet:100,mines:5});ok(d.status===409,'cannot start a second round while one is active');
    d=await api('/api/active');ok(d.round&&d.round.id===mid&&d.round.status==='active','unfinished mines round is restored');
    const safe=[...Array(25).keys()].filter(i=>!secret.bombs.includes(i));
    d=await api('/api/action',{id:mid,action:'collect'});ok(d.status===400,'collect before first gem rejected');
    d=await api('/api/action',{id:mid,action:'pick',index:safe[0]});ok(d.round.picked.length===1&&d.round.multiplier>1,'safe pick raises multiplier');
    d=await api('/api/action',{id:mid,action:'pick',index:safe[0]});ok(d.status===400,'same tile twice rejected');
    d=await api('/api/action',{id:mid,action:'pick',index:safe[1]});const before=d.balance;
    const ck=randomUUID();let c1,c2;[c1,c2]=await Promise.all([api('/api/action',{id:mid,action:'collect'},ck),api('/api/action',{id:mid,action:'collect'},ck)]);
    ok(c1.round.status==='done'&&c1.round.payout>100&&c1.balance===before+c1.round.payout&&c2.balance===c1.balance,'collect settles once (idempotent)');ok(Array.isArray(c1.round.bombs)&&c1.round.bombs.length===5,'bombs revealed after the round');
    d=await api('/api/action',{id:mid,action:'collect'});ok(d.round.status==='done'&&d.balance===c1.balance,'finished round cannot pay twice');
    d=await api('/api/play',{game:'mines',bet:100,mines:3});const m2=d.round.id,s2=JSON.parse(new Database(file,{readonly:true}).prepare('SELECT state FROM rounds WHERE id=?').get(m2).state);
    d=await api('/api/action',{id:m2,action:'pick',index:s2.bombs[0]});ok(d.round.status==='done'&&d.round.payout===0&&d.round.hit===s2.bombs[0],'hitting a mine loses the stake');
    /* tower */
    d=await api('/api/play',{game:'tower',bet:100,difficulty:'easy'});const tid=d.round.id;ok(d.round.picks.length===0&&d.round.width===4&&!('floors'in d.round&&d.round.floors.length),'tower starts');
    let alive=true,steps=0;while(alive&&steps<8){d=await api('/api/action',{id:tid,action:'pick',index:0});steps++;alive=d.round.status==='active';if(alive)ok(d.round.picks.length===steps&&d.round.history.length===steps,'tower floor '+steps)}
    ok(d.round.status==='done','tower round ended');
    d=await api('/api/play',{game:'tower',bet:100,difficulty:'hard'});const t2=d.round.id;d=await api('/api/action',{id:t2,action:'pick',index:9});ok(d.status===400,'tower tile out of range rejected');d=await api('/api/action',{id:t2,action:'pick',index:0});if(d.round.status==='active'){d=await api('/api/action',{id:t2,action:'collect'});ok(d.round.status==='done'&&d.round.payout>=100,'tower collect pays')}else ok(d.round.payout===0,'tower fall pays nothing');
    /* hilo */
    d=await api('/api/play',{game:'hilo',bet:100});const hid=d.round.id;ok(d.round.card>=1&&d.round.card<=13&&d.round.steps===0,'hilo starts');
    d=await api('/api/action',{id:hid,action:'collect'});ok(d.status===400,'hilo collect before a guess rejected');
    d=await api('/api/action',{id:hid,action:'skip'});ok(d.round.skips===1,'hilo skip counts');
    for(let i=0;i<30&&d.round.status==='active';i++){const r=d.round,dir=r.hiChance>=r.loChance?'hi':'lo',use=(dir==='hi'&&r.hiNext==null)?'lo':(dir==='lo'&&r.loNext==null)?'hi':dir;d=await api('/api/action',{id:hid,action:use});if(d.round.status==='active'&&d.round.steps>=2){d=await api('/api/action',{id:hid,action:'collect'})}}
    ok(d.round.status==='done','hilo round ended');
    d=await api('/api/action',{id:hid,action:'hi'});ok(d.round.status==='done','finished hilo round ignores new actions');
    d=await api('/api/play',{game:'hilo',bet:100});d=await api('/api/action',{id:d.round.id,action:'bogus'});ok(d.status===400,'hilo rejects unknown action');
    /* leave that hilo round finished: collect needs a guess, so just skip until safe to guess then lose */
    d=await api('/api/active');if(d.round){for(let i=0;i<40&&d.round&&d.round.status==='active';i++){const r=d.round;const use=r.hiNext!=null?'hi':'lo';d=await api('/api/action',{id:r.id,action:use});if(d.round.status==='active')d=await api('/api/action',{id:d.round.id,action:'collect'})}}
    /* reconcile */
    const db=new Database(file,{readonly:true});const bal=db.prepare('SELECT balance FROM users WHERE id=?').get(uid).balance,sum=db.prepare('SELECT SUM(delta) n FROM ledger WHERE user_id=?').get(uid).n;ok(bal===sum&&bal>=0,'ledger reconciles after all new games');
    const games=db.prepare('SELECT DISTINCT game FROM rounds').all().map(r=>r.game);for(const g of ['mines','tower','hilo','dice','limbo','coin','wheel','keno','scratch','fruit'])ok(games.includes(g),g+' recorded in rounds');
    ok(db.prepare("SELECT COUNT(*) n FROM rounds WHERE status='active'").get().n===0,'no round left active');
    d=await api('/api/play',{game:'nonsense',bet:100});ok(d.status===400,'unknown game rejected');
    console.log(`PASS games2 (${checks} checks)`);
  }catch(e){console.error(e);process.exitCode=1}finally{server.kill()}
})();
