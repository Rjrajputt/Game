'use strict';
/* Tests for the ten additional games: exact return-to-player, Monte-Carlo checks, hidden information, validation,
   restore of unfinished rounds, idempotency and ledger reconciliation. Run: node tests/games2.js */
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),{spawn,spawnSync}=require('child_process'),{randomUUID}=require('crypto'),Database=require('better-sqlite3');
const G=require('../games2'),E=require('../engine');
let checks=0;const ok=(v,m)=>{assert(v,m);checks++};

/* ---------- 1. exact RTP ---------- */
const R=G.rtp();
ok(Math.abs(R.coin-.96)<1e-9,'coin RTP 96%');
for(const [p,v] of Object.entries(R.keno))ok(v>.82&&v<.9601,'keno '+p+' picks RTP '+v.toFixed(4));
ok(R.scratch>.95&&R.scratch<.96,'scratch RTP '+R.scratch);
ok(R.fruit>.95&&R.fruit<.96,'fruit RTP '+R.fruit);
for(const [m,t] of Object.entries(G.KENO))for(const v of Object.values(t))ok(v<=500,'keno cap');
for(const k of [1,3,5,10,15,20,24])ok(G.minesMult(k,25-k)<=500&&G.minesMult(k,1)>=1,'mines multipliers bounded');
/* every mines/tower/hilo multiplier chain is 0.96 × (1/probability) within rounding */
for(const k of G.MINE_OPTIONS){let p=1;for(let s=1;s<=Math.min(8,25-k);s++){p*=(25-k-s+1)/(25-s+1);const m=G.minesMult(k,s);if(m<500)ok(m*p<=.9601&&m*p>=.94,`mines k=${k} s=${s} RTP ${(m*p).toFixed(4)}`)}}
for(const d of Object.keys(G.TOWER)){const pr=G.towerProb(d);for(let n=1;n<=G.FLOORS;n++){const m=G.towerMult(d,n);if(m<500)ok(m*Math.pow(pr,n)<=.9601&&m*Math.pow(pr,n)>.94,`tower ${d} floor ${n}`)}}

/* ---------- 2. Monte-Carlo of the real code paths ---------- */
function mc(label,fn,n,lo,hi){let bet=0,pay=0;for(let i=0;i<n;i++){const [b,p]=fn();bet+=b;pay+=p}const r=pay/bet;ok(r>=lo&&r<=hi,`${label}: simulated return ${(r*100).toFixed(2)}% (${lo}–${hi})`);return r}
const B=1000;
mc('coin',()=>[B,G.start('coin',B,{pick:'heads'}).payout],200000,.94,.98);
for(const t of [1.5,2,10])mc('limbo '+t,()=>[B,G.start('limbo',B,{target:t}).payout],300000,t>=10?.88:.93,t>=10?1.04:.99);
for(const n of [1,3,5,8,10])mc('keno '+n,()=>[B,G.start('keno',B,{picks:Array.from({length:n},(_,i)=>i*3+1)}).payout],200000,n>=8?.6:.8,n===1?.99:.98);
mc('scratch',()=>[B,G.start('scratch',B,{}).payout],300000,.85,1.06);
mc('fruit',()=>[100,G.start('fruit',100,{}).payout],300000,.9,1.0);
/* step games through the real action code */
function playMines(k,picks){const o=G.start('mines',B,{mines:k}),r={bet:B,game:'mines'};let s=o.state;for(let i=0;i<picks;i++){const idx=[...Array(25).keys()].filter(x=>!s.picked.includes(x))[0];const a=G.action(r,s,'pick',{index:idx});s=a.state;if(a.done)return [B,a.payout]}const a=G.action(r,s,'collect',{});return [B,a.payout]}
mc('mines 3 mines / 3 picks',()=>playMines(3,3),150000,.94,.98);
mc('mines 10 mines / 2 picks',()=>playMines(10,2),150000,.94,.98);
function playTower(d,floors){const o=G.start('tower',B,{difficulty:d}),r={bet:B,game:'tower'};let s=o.state;for(let i=0;i<floors;i++){const a=G.action(r,s,'pick',{index:0});s=a.state;if(a.done)return [B,a.payout]}return [B,G.action(r,s,'collect',{}).payout]}
mc('tower easy 3 floors',()=>playTower('easy',3),150000,.94,.98);mc('tower hard 2 floors',()=>playTower('hard',2),150000,.94,.98);mc('tower expert 2 floors',()=>playTower('expert',2),150000,.93,.99);

/* ---------- 3. validation ---------- */
const bad=(g,b,body)=>{let t=false;try{G.start(g,b,body)}catch(e){t=e.status===400}return t};
ok(bad('mines',B,{mines:25})&&bad('mines',B,{mines:0})&&bad('mines',B,{})&&bad('tower',B,{difficulty:'x'}),'bad mines/tower setup rejected');
ok(bad('limbo',B,{target:1})&&bad('limbo',B,{target:501})&&bad('limbo',B,{target:'2'})&&bad('limbo',B,{target:2.005}),'bad limbo targets rejected');
ok(bad('coin',B,{pick:'edge'}),'bad coin rejected');
ok(bad('keno',B,{picks:[]})&&bad('keno',B,{picks:[1,1]})&&bad('keno',B,{picks:[0]})&&bad('keno',B,{picks:[41]})&&bad('keno',B,{picks:Array.from({length:11},(_,i)=>i+1)})&&bad('keno',B,{picks:'1'}),'bad keno picks rejected');
{const o=G.start('mines',B,{mines:3}),r={bet:B};let t=0;for(const bd of [{index:-1},{index:25},{index:1.5},{}])try{G.action(r,o.state,'pick',bd)}catch(e){if(e.status===400)t++}ok(t===4,'bad mines tile rejected');
 try{G.action(r,o.state,'collect',{});ok(false,'collect with no gems')}catch(e){ok(e.status===400,'cannot collect before the first gem')}}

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
    const cfg=await api('/api/games2');ok(cfg.status===200&&cfg.keno['10']&&cfg.max===500,'config route');
    /* instant games */
    const plays=[['limbo',{target:2}],['coin',{pick:'tails'}],['keno',{picks:[1,2,3,4,5]}],['scratch',{}]];
    for(const [game,extra] of plays){const bal0=(await api('/api/me')).user.balance;d=await api('/api/play',{game,bet:100,...extra});ok(d.status===200&&d.round.status==='done'&&d.round.game===game,game+' plays and settles');ok(d.balance===bal0-100+d.round.payout,game+' balance = before − bet + payout');ok(d.round.label&&!('bombs'in d.round),game+' has a label')}
    d=await api('/api/play',{game:'fruit',bet:5});ok(d.status===200&&d.round.reels.length===3&&d.round.status==='done','fruit slot plays with a slot bet');
    d=await api('/api/play',{game:'fruit',bet:20000});ok(d.status===400,'fruit rejects a non-slot bet');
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
    const db=new Database(file,{readonly:true});const bal=db.prepare('SELECT balance FROM users WHERE id=?').get(uid).balance,sum=db.prepare('SELECT SUM(delta) n FROM ledger WHERE user_id=?').get(uid).n;ok(bal===sum&&bal>=0,'ledger reconciles after all new games');
    const games=db.prepare('SELECT DISTINCT game FROM rounds').all().map(r=>r.game);for(const g of ['mines','tower','limbo','coin','keno','scratch','fruit'])ok(games.includes(g),g+' recorded in rounds');
    ok(db.prepare("SELECT COUNT(*) n FROM rounds WHERE status='active'").get().n===0,'no round left active');
    d=await api('/api/play',{game:'nonsense',bet:100});ok(d.status===400,'unknown game rejected');
    console.log(`PASS games2 (${checks} checks)`);
  }catch(e){console.error(e);process.exitCode=1}finally{server.kill()}
})();
