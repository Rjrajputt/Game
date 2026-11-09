'use strict';
const assert=require('node:assert/strict');const T=require('../tables.js');const {rouletteMult:m,INSIDE}=T;
/* every pocket: each inside bet pays 36/size on its own numbers and nothing elsewhere */
const pockets=['0','00',...Array.from({length:36},(_,i)=>String(i+1))];
let n=0;
for(const [k,list] of Object.entries(INSIDE)){const mult=36/list.length;for(const p of pockets){assert.equal(m(k,p),list.includes(p)?mult:0,k+' '+p);n++}}
const cnt=x=>Object.keys(INSIDE).filter(k=>k[0]===x).length;
assert.equal(cnt('t'),12,'12 streets');assert.equal(cnt('l'),11,'11 six lines');assert.equal(cnt('q'),22,'22 corners');
assert.equal(Object.keys(INSIDE).filter(k=>k[0]==='s').length,24+33+4,'splits: 24 vertical-in-column, 33 across columns, 4 with zeros');
assert.equal(m('s1-2','1'),18);assert.equal(m('s1-4','4'),18);assert.equal(m('t1','3'),12);assert.equal(m('q1','5'),9);assert.equal(m('l1','6'),6);assert.equal(m('l1','7'),0);
assert.equal(m('s0-00','00'),18);assert.equal(m('n17','17'),36);assert.equal(m('red','1'),2);assert.equal(m('red','0'),0);
/* names that are not on the board are not accepted */
for(const bad of ['s3-4','s1-3','q3','q34','t2','l32','l2','s1-5','s34-37','x1'])assert.equal(INSIDE[bad],undefined,bad);
console.log('PASS roulette inside bets ('+n+' checks)');
