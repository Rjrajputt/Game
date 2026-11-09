'use strict';
/* Blackjack rules on the live table: split, double after split, split aces, insurance, surrender (fixed decks). */
const {spawn}=require('node:child_process'),assert=require('node:assert/strict'),fs=require('fs'),os=require('os'),path=require('path'),crypto=require('crypto');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function scenario(name,deck,play,expectNet,check){
  const PORT=3700+Math.floor(Math.random()*250),BASE='http://127.0.0.1:'+PORT,DB=path.join(os.tmpdir(),'bj-'+process.pid+'-'+PORT+'.sqlite');
  for(const e of ['','-wal','-shm'])fs.rmSync(DB+e,{force:true});
  const proc=spawn(process.execPath,['server.js'],{cwd:path.join(__dirname,'..'),env:{...process.env,PORT:String(PORT),DB_PATH:DB,TABLE_SPEED:'6',TRUST_PROXY:'1',ALLOW_PHONE_SIGNUP:'1',SIGNUP_BONUS:'2000',REQUIRE_DEPOSIT:'0',VELVET_TEST_DECK:JSON.stringify(deck),NO_BACKUP:'1',API_RATE_LIMIT:'100000'},stdio:'ignore'});
  try{
    for(let i=0;i<80;i++){try{if((await fetch(BASE+'/api/health')).ok)break}catch{}await sleep(100)}
    let cookie='';const ip='10.1.2.'+Math.floor(Math.random()*250);
    const call=async(p,body)=>{const h={'Content-Type':'application/json','X-Velvet-Client':'pilot',Cookie:cookie,'X-Forwarded-For':ip};if(body)h['X-Request-ID']=crypto.randomUUID();const r=await fetch(BASE+p,{method:body?'POST':'GET',headers:h,body:body?JSON.stringify(body):undefined});const sc=r.headers.get('set-cookie');if(sc)cookie=sc.split(',').map(x=>x.split(';')[0]).join('; ');let d={};try{d=await r.json()}catch{}return {status:r.status,data:d}};
    const phone='03'+String(Math.floor(Math.random()*9e8)+1e8);
    let r=await call('/api/register',{phone,password:'LongTestPassword_x1',accepted:true});assert.equal(r.status,201,JSON.stringify(r.data));
    const bal=async()=>(await call('/api/me')).data.user.balance;const b0=await bal();
    const st=()=>call('/api/table/blackjack').then(x=>x.data);
    const wait=async(fn,l,ms=20000)=>{const t0=Date.now();for(;;){const v=await fn();if(v)return v;if(Date.now()-t0>ms)throw Error('timeout '+name+': '+l);await sleep(50)}};
    await st();assert.equal((await call('/api/table/blackjack/sit',{seat:1})).status,200);
    await wait(async()=>{const s=await st();return s.phase==='betting'&&s},'betting');
    assert.equal((await call('/api/table/blackjack/bet',{bets:[{spot:'main',amount:100}]})).status,200);await call('/api/table/blackjack/ready',{});
    const act=async(a)=>{const x=await call('/api/table/blackjack/act',{action:a});assert.equal(x.status,200,name+' '+a+' '+JSON.stringify(x.data));return x};
    await play({call,st,wait,act});
    const done=await wait(async()=>{const s=await st();return s.phase==='idle'&&s.last&&s.last.mine&&s},'settle');
    const b1=await bal();assert.equal(b1-b0,expectNet,name+': net '+(b1-b0)+' expected '+expectNet+' '+JSON.stringify(done.last.mine));
    if(check)check(done);
    console.log('ok -',name,'net',b1-b0,'|',done.last.mine.label);
  }finally{proc.kill()}
}
(async()=>{
 /* split 8,8 vs 6: hand 1 gets 3 -> double (10) = 21; hand 2 gets 10 = 18; dealer 6+10 then draws 10 -> bust */
 await scenario('split + double after split',[8,6,8,10,3,10,10,10],async({st,wait,act})=>{
   const s=await wait(async()=>{const s=await st();return s.phase==='playing'&&s.turn===1&&s},'my turn');
   const h=s.seats[1].hand;assert.equal(h.can.split,true);assert.equal(h.can.surrender,true);
   await act('split');
   const s2=await st();const h2=s2.seats[1].hand;assert.equal(h2.parts.length,2);assert.equal(h2.parts[0].total,11);assert.equal(h2.parts[1].total,18);assert.equal(h2.can.surrender,false,'no surrender after split');
   await act('double');await act('stand');
 },300);
 /* insurance wins when the dealer has blackjack: lose 100, insurance 50 pays 150 -> net 0 */
 await scenario('insurance vs dealer blackjack',[10,1,9,13],async({st,wait,act})=>{
   const s=await wait(async()=>{const s=await st();return s.phase==='insure'&&s},'insure phase');
   assert.equal(s.seats[1].hand.insure.cost,50);await act('insure');
 },0,d=>assert.match(d.last.mine.label,/Insurance pays/));
 /* no dealer blackjack: decline insurance, then surrender 16 -> lose half */
 await scenario('no insurance + surrender',[10,1,6,5],async({st,wait,act})=>{
   await wait(async()=>{const s=await st();return s.phase==='insure'&&s},'insure phase');await act('noinsure');
   await wait(async()=>{const s=await st();return s.phase==='playing'&&s.turn===1&&s},'my turn');await act('surrender');
 },-50);
 /* insurance lost when dealer has no blackjack: lose 50 insurance, then stand on 20 vs dealer 17 (win 100) */
 await scenario('insurance lost, hand wins',[10,1,10,6,10],async({st,wait,act})=>{
   await wait(async()=>{const s=await st();return s.phase==='insure'&&s},'insure phase');await act('insure');
   await wait(async()=>{const s=await st();return s.phase==='playing'&&s.turn===1&&s},'my turn');await act('stand');
 },50,d=>assert.match(d.last.mine.label,/Insurance lost/));
 /* split aces: one card each, no hit allowed; A+K = 21 pays 1:1, A+5 loses to 17 */
 await scenario('split aces',[1,9,1,8,13,5],async({st,wait,act,call})=>{
   await wait(async()=>{const s=await st();return s.phase==='playing'&&s.turn===1&&s},'my turn');await act('split');
   const s=await st();assert.equal(s.seats[1].hand.parts[0].total,21);assert.equal(s.seats[1].hand.parts[0].natural,false,'21 after a split is not blackjack');
 },0);
 console.log('blackjack rules: all scenarios passed');
})().catch(e=>{console.error('FAIL',e.message);process.exit(1)});
