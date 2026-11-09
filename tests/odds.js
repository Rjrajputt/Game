'use strict';
/* every fixed ratio shown on screen vs what the server returns for a 100 VC bet ("X to 1" = stake back + X times the bet) */
const assert=require('node:assert/strict');const T=require('../tables.js');const G3=require('../games3.js');const p=T.openPayout;
const ud=(t,spot)=>p('updown',{total:t},spot,100);
assert.equal(ud(7,'seven'),500,'seven 4 to 1: bet 100 returns 500');assert.equal(ud(6,'seven'),0);assert.equal(ud(8,'seven'),0);
assert.equal(ud(3,'down'),200);assert.equal(ud(7,'down'),0);assert.equal(ud(12,'up'),200);assert.equal(ud(7,'up'),0);
const dt=(w,spot)=>p('dragontiger',{winner:w,dragon:{n:5,s:0},tiger:{n:5,s:0}},spot,100);
assert.equal(dt('tie','tie'),1200,'dt tie 11 to 1: bet 100 returns 1,200');assert.equal(dt('dragon','tie'),0);
assert.equal(dt('dragon','dragon'),200);assert.equal(dt('tiger','dragon'),0);assert.equal(dt('tiger','tiger'),200);
assert.equal(dt('tie','dragon'),50,'on a tie dragon/tiger bets lose half');assert.equal(dt('tie','tiger'),50);
/* roulette */
const r=(spot,pocket)=>p('roulette',{pocket},spot,100);
assert.equal(r('n17','17'),3600);assert.equal(r('s1-2','1'),1800);assert.equal(r('t1','2'),1200);assert.equal(r('q1','5'),900);assert.equal(r('l1','6'),600);assert.equal(r('d1','7'),300);assert.equal(r('red','1'),200);
/* baccarat / sic bo */
const D=(o,pp,bp)=>({outcome:o,player:pp,banker:bp});const c=r=>({r,s:0});
assert.equal(G3.bacReturn('player',D('player',[c(4),c(9)],[c(2),c(3)]))*100,200);
assert.equal(G3.bacReturn('banker',D('banker',[c(4),c(9)],[c(2),c(3)]))*100,195);
assert.equal(G3.bacReturn('tie',D('tie',[c(4),c(9)],[c(2),c(3)]))*100,900);
assert.equal(G3.bacReturn('player',D('tie',[c(4),c(9)],[c(2),c(3)]))*100,100,'tie returns player/banker stake');
assert.equal(G3.bacReturn('ppair',D('banker',[c(4),c(4)],[c(2),c(3)]))*100,1200);assert.equal(G3.bacReturn('bpair',D('banker',[c(4),c(4)],[c(2),c(3)]))*100,0);
const sb=(t,v,d)=>G3.sicboReturn(t,v,d)*100;
assert.equal(sb('big',0,[6,5,3]),200);assert.equal(sb('triple',0,[2,2,2]),3100);assert.equal(sb('trip',2,[2,2,2]),18100);assert.equal(sb('double',2,[2,2,5]),1100);
assert.equal(sb('combo',25,[2,5,6]),600);assert.equal(sb('number',3,[3,3,1]),300);assert.equal(sb('total',9,[3,3,3]),700);
console.log('PASS odds: every labelled ratio pays what it says');
