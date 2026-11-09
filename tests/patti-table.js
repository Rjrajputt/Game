'use strict';
/* Live-table tests: shared rounds, seats, settlement, idempotency, refunds on restart. */
const {spawn}=require('node:child_process'),assert=require('node:assert/strict'),fs=require('fs'),os=require('os'),path=require('path'),crypto=require('crypto');
const PORT=3300+Math.floor(Math.random()*400),BASE='http://127.0.0.1:'+PORT,DB=path.join(os.tmpdir(),'vt-tables-'+process.pid+'.sqlite');
for(const e of ['','-wal','-shm'])fs.rmSync(DB+e,{force:true});
let proc;const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function start(){proc=spawn(process.execPath,['server.js'],{cwd:path.join(__dirname,'..'),env:{...process.env,PORT:String(PORT),DB_PATH:DB,TABLE_SPEED:'6',API_RATE_LIMIT:'1000000',TRUST_PROXY:'1',ALLOW_PHONE_SIGNUP:'1',SIGNUP_BONUS:'2000',REQUIRE_DEPOSIT:'0'},stdio:['ignore','pipe','pipe']});proc.stderr.on('data',d=>process.stderr.write(d))}
async function up(){for(let i=0;i<80;i++){try{if((await fetch(BASE+'/api/health')).ok)return}catch{}await sleep(100)}throw Error('server did not start')}
class P{constructor(n){this.n=n;this.cookie='';this.ip='10.'+Math.floor(Math.random()*250)+'.'+Math.floor(Math.random()*250)+'.'+Math.floor(Math.random()*250)}
 async call(p,body,key){const h={'Content-Type':'application/json','X-Velvet-Client':'pilot',Cookie:this.cookie,'X-Forwarded-For':this.ip};if(body)h['X-Request-ID']=key||crypto.randomUUID();const r=await fetch(BASE+p,{method:body?'POST':'GET',headers:body?h:{Cookie:this.cookie,'X-Forwarded-For':this.ip},body:body?JSON.stringify(body):undefined});const sc=r.headers.get('set-cookie');if(sc)this.cookie=sc.split(';')[0];return {status:r.status,data:await r.json().catch(()=>({}))}}
 async reg(){const phone='03'+String(Math.floor(Math.random()*9e8)+1e8);const r=await this.call('/api/register',{phone,password:'LongTestPassword_'+this.n,accepted:true});assert.equal(r.status,201);this.user=r.data.user;return this}
 st(g){return this.call('/api/table/'+g).then(r=>r.data)}
 bet(g,bets,key){return this.call('/api/table/'+g+'/bet',{bets},key)}
 act(g,a,extra={}){return this.call('/api/table/'+g+'/act',{action:a,...extra})}
 bal(){return this.call('/api/me').then(r=>r.data.user.balance)}}
async function waitFor(fn,label,ms=15000){const t0=Date.now();for(;;){const v=await fn();if(v)return v;if(Date.now()-t0>ms)throw Error('timeout: '+label);await sleep(60)}}
(async()=>{
  start();await up();
  const mk=async n=>new P(n).reg();
  const a=await mk('a');
  let n=0;const ok=()=>{n++};
  /* ---- one real player: the table is filled with named bots, and hands are really played ---- */
  let r=await a.call('/api/tp/join',{game:'patti',boot:10});assert.equal(r.status,200,JSON.stringify(r.data));const room=r.data.room;
  const S=()=>a.call('/api/tp/'+room).then(x=>x.data);
  let s=await waitFor(async()=>{const x=await S();return x.bots===3&&x&&x},'3 bots');
  assert.equal(s.seats.filter(Boolean).length,4);assert(s.seats.filter(x=>x&&x.bot).every(x=>x.name&&x.av>=1),'bots have names');ok();
  assert.equal((await a.call('/api/tp/join',{game:'patti',boot:7})).status,400);ok();
  const start0=await a.bal();let hands=0,wins=0,leaks=0,sawSide=0,sawShow=0;
  for(let g=0;g<14;g++){
    let st=await waitFor(async()=>{const x=await S();return x.phase==='play'&&x},'hand '+g,30000);
    const no=st.no;
    while(true){
      st=await S();if(st.no!==no||st.phase!=='play')break;
      /* nothing about other players' cards may leak during the hand */
      for(const q of st.seats)if(q&&!q.me&&q.cards&&q.cards.some(c=>c))leaks++;
      if(st.my&&st.my.canSee&&Math.random()<.5){await a.call('/api/tp/'+room+'/act',{action:'see'})}
      if(st.my&&st.my.sideAsk){await a.call('/api/tp/'+room+'/act',{action:Math.random()<.5?'accept':'decline'});sawSide++;continue}
      if(st.my&&st.my.myTurn){
        const pr=Math.random();let act='chaal';
        if(st.my.canShow&&pr<.5){act='show';sawShow++}else if(st.my.canSide&&pr<.2){act='side'}else if(st.my.canRaise&&pr<.25)act='raise';else if(pr>.85||!st.my.canChaal)act='pack';
        const x=await a.call('/api/tp/'+room+'/act',{action:act});assert([200,409].includes(x.status),JSON.stringify(x.data));
        if(act==='side')sawSide++;
      }else if(st.my&&st.my.inHand===false&&st.my.packed){/* wait */}
      await sleep(40);
    }
    const done=await waitFor(async()=>{const x=await S();return x.phase!=='play'&&x.last&&x.last.no===no&&x},'result '+g,12000).catch(async e=>{console.log('STATE',JSON.stringify(await S()).slice(0,1500),'no',no);throw e});
    hands++;if(done.last.me&&done.last.me.payout>0)wins++;
    assert(done.last.prize<=done.last.pot&&done.last.rake===Math.floor(done.last.pot*.04),'rake is 4%');
  }
  assert.equal(leaks,0,'no card leaks');ok();
  const end0=await a.bal();
  const rows=await a.call('/api/history');const rs=rows.data.rounds.filter(x=>x.game==='patti');
  const sum=rs.reduce((t,x)=>t+x.payout-x.bet,0);
  assert.equal(end0-start0+0,sum,'balance moves exactly by (payout - bet) of the hands: '+(end0-start0)+' vs '+sum);ok();
  assert(rs.length>=hands-2);
  /* ---- not your turn / invalid ---- */
  let bad=await a.call('/api/tp/'+room+'/act',{action:'zzz'});assert([400,409].includes(bad.status));ok();
  /* ---- second real player: one bot leaves; four real players: no bots ---- */
  const b=await mk('b'),c=await mk('c'),d=await mk('d');
  for(const p of [b,c,d]){const j=await p.call('/api/tp/join',{game:'patti',boot:10});assert.equal(j.status,200);assert.equal(j.data.room,room)}
  s=await waitFor(async()=>{const x=await S();return x.humans===4&&x.bots===0&&x},'no bots with 4 humans',40000);
  assert.equal(s.seats.filter(q=>q&&q.bot).length,0);ok();
  /* a hand with four real players where everyone but one packs */
  let st=await waitFor(async()=>{const x=await S();return x.phase==='play'&&x},'4 human hand',30000);
  const no=st.no;const ps=[a,b,c,d];
  for(let k=0;k<30;k++){
    const cur=await S();if(cur.phase!=='play'||cur.no!==no)break;
    for(const p of ps){const x=(await p.call('/api/tp/'+room)).data;if(x.my&&x.my.myTurn){const up=x.my.canChaal&&Math.random()<.4?'chaal':'pack';await p.call('/api/tp/'+room+'/act',{action:up})}}
    await sleep(40);
  }
  const fin=await waitFor(async()=>{const x=await S();return x.phase!=='play'&&x.last&&x.last.no===no&&x},'4 human result',40000);
  assert(fin.last.winnerName&&!fin.last.winnerBot);ok();
  /* a player who stands up: bots come back */
  await b.call('/api/tp/'+room+'/leave',{});await c.call('/api/tp/'+room+'/leave',{});await d.call('/api/tp/'+room+'/leave',{});
  s=await waitFor(async()=>{const x=await S();return x.humans===1&&x.bots===3&&x},'bots return',40000);ok();
  console.log('PASS teen patti table ('+hands+' hands, '+wins+' won, side/show '+sawSide+'/'+sawShow+', checks '+n+')');
  proc.kill();process.exit(0);
})().catch(e=>{console.error(e);try{proc.kill()}catch{}process.exit(1)});
