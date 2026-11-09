const test=require('node:test'),assert=require('node:assert/strict');const E=require('../engine');
test('nine fixed slot lines and all-guardian payout',()=>{assert.equal(E.LINES.length,9);const r=E.evaluateSlots(Array.from({length:5},()=>[5,5,5]),90);assert.equal(r.payout,36000);assert.equal(r.wins.length,9)});
test('wilds substitute optimally, FREE symbols do not',()=>{assert.equal(E.evaluateSlots(Array.from({length:5},()=>[6,6,6]),90).payout,36000);assert.equal(E.evaluateSlots(Array.from({length:5},()=>[7,7,7]),90).payout,0);assert.equal(E.evaluateSlots(Array.from({length:5},()=>[10,10,10]),90).payout,0);const grid=[[0,0,0],[0,0,0],[7,7,7],[0,0,0],[0,0,0]];assert.equal(E.evaluateSlots(grid,90).payout,0)});
test('safari free spins expand one reel, moving right to left',()=>{for(let i=0;i<7;i++){const r=E.slots('safari',90,i,()=>0);assert.equal(r.expanded,4-i%5);assert.deepEqual(r.grid[r.expanded],[6,6,6])}});
test('scatter awards and safari wheel are calculated on server',()=>{const W=E.WGT.safari,tot=W.reduce((x,y)=>x+y,0),sc=W.slice(0,7).reduce((x,y)=>x+y,0)+1;const r=E.slots('safari',90,null,n=>n===tot?sc:n-1);assert.equal(r.scatters,5);assert.equal(r.free,12);assert.equal(r.wheel,10);assert.equal(r.payout,900)});
test('deck contains 52 unique cards, blackjack ace adjustments',()=>{const d=E.deck();assert.equal(d.length,52);assert.equal(new Set(d.map(c=>c.n+':'+c.s)).size,52);assert.equal(E.total([{n:1},{n:1},{n:9}]),21);assert.equal(E.total([{n:1},{n:13},{n:5}]),16)});
test('blackjack natural, ordinary twenty-one, ties and bust',()=>{assert.deepEqual(E.blackjackFinish({player:[{n:1},{n:13}],dealer:[{n:7},{n:7},{n:7}],stake:100}).payout,250);assert.equal(E.blackjackFinish({player:[{n:13},{n:12},{n:3}],dealer:[{n:10},{n:7}],stake:100}).payout,0);assert.equal(E.blackjackFinish({player:[{n:10},{n:8}],dealer:[{n:13},{n:8}],stake:100}).payout,100)});
test('trio rank ordering and low ace straight',()=>{const c=(a,s=0)=>a.map(n=>({n,s}));assert.equal(E.trioRank(c([4,4,4]))[0],4);assert.equal(E.trioRank(c([4,5,6]))[0],5);assert.equal(E.compare(E.trioRank(c([4,5,6])),E.trioRank(c([9,9,9]))),1);assert.equal(E.trioRank(c([1,2,3]))[1],3);assert.equal(E.compare(E.trioRank(c([1,13,12])),E.trioRank(c([1,2,3]))),1);assert.equal(E.compare(E.trioRank([{n:3,s:0},{n:3,s:1},{n:5,s:1}]),E.trioRank([{n:2,s:0},{n:2,s:1},{n:1,s:1}])),1)});
test('Plinko follows the server path and published table',()=>{const r=E.plinko(100,'high',()=>1);assert.equal(r.bin,12);assert.equal(r.payout,10000);let i=0;const center=E.plinko(100,'high',()=>i++%2);assert.equal(center.bin,6);assert.equal(center.payout,10)});
test('crash distribution boundaries are finite and capped',()=>{assert.equal(E.crashPoint(()=>0),25);assert.equal(E.crashPoint(()=>999999),1);for(let i=0;i<10000;i++){const m=E.crashPoint();assert(m>=1&&m<=25&&Number.isFinite(m))}});

test('trio resolution: qualifier, bonus, tie and house win',()=>{const c=(a,s=0)=>a.map((n,i)=>({n,s:Array.isArray(s)?s[i]:s}));
const lose=E.trioResolve(c([9,8,2],[0,1,2]),c([14,13,5],[0,1,2]),100);assert.equal(lose.result,'lose');assert.equal(lose.payout,0);
const nq=E.trioResolve(c([9,8,2],[0,1,2]),c([11,8,5],[0,1,2]),100);assert.equal(nq.result,'nq');assert.equal(nq.payout,300);
const win=E.trioResolve(c([9,9,2],[0,1,2]),c([14,13,5],[0,1,2]),100);assert.equal(win.result,'win');assert.equal(win.payout,400);
const tie=E.trioResolve(c([14,13,5],[0,1,2]),c([14,13,5],[1,2,3]),100);assert.equal(tie.result,'tie');assert.equal(tie.payout,200);
const strt=E.trioResolve(c([5,6,7],[0,1,2]),c([14,13,5],[0,1,2]),100);assert.equal(strt.payout,500);
const trips=E.trioResolve(c([5,5,5],[0,1,2]),c([14,13,5],[0,1,2]),100);assert.equal(trips.payout,400+400);
const sf=E.trioResolve(c([5,6,7],0),c([14,13,5],[0,1,2]),100);assert.equal(sf.payout,400+500);
});

test('FREE pays only on neighbouring reels (1-2-3, 2-3-4, 3-4-5), never on scattered reels',()=>{
  const W=E.WGT.dragon,tot=W.reduce((x,y)=>x+y,0),sc=W.slice(0,7).reduce((x,y)=>x+y,0)+1;
  const run=reels=>{let i=0;const rng=n=>{if(n!==tot)return n-1;const k=i++;return (k%3===0&&reels.includes(Math.floor(k/3)))?sc:0};return E.slots('dragon',100,null,rng)};
  for(const [reels,fs] of [[[0,1,2],5],[[1,2,3],5],[[2,3,4],5],[[0,1,2,3],8],[[1,2,3,4],8],[[0,1,2,3,4],12],[[0,1,3],0],[[0,2,4],0],[[0,1,3,4],0],[[0,2,3],0],[[0,1,2,4],5],[[0,1,3,4],0]]){
    const r=run(reels);assert.equal(r.free,fs,'reels '+reels+' -> '+fs+' got '+r.free);
  }
});
