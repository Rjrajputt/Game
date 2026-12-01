process.env.REQUIRE_BINDING=process.env.REQUIRE_BINDING||'1';
// v49: commission withdraw has no transaction password; Urdu dictionary is consistent
const fs=require('fs'),assert=require('assert');let pass=0;const ok=(c,m)=>{assert(c,m);pass++;console.log('ok -',m)};
const src=fs.readFileSync(__dirname+'/../public/i18n-ur.js','utf8');
const U=JSON.parse(src.slice('window.__UR='.length,-1));
ok(Object.keys(U.m).length>1500,'Urdu dictionary has '+Object.keys(U.m).length+' entries');
let bad=[];for(const [k,v] of Object.entries(U.m)){const a=(k.match(/\{#\}/g)||[]).length,b=(v.match(/\{#\}/g)||[]).length;if(b>a)bad.push(k)}
ok(!bad.length,'no Urdu entry uses more numbers than its English key '+bad.slice(0,3));
ok(!Object.values(U.m).some(v=>!v.trim()),'no empty translations');
ok(Object.values(U.m).filter(v=>/[\u0600-\u06ff]/.test(v)).length>1500,'translations are in Urdu script');
const w=fs.readFileSync(__dirname+'/../wallet.js','utf8');
ok(/\/api\/accounts\/add', auth, noTx/.test(w),'linking an account needs no transaction password');
ok(/\/api\/agent\/withdraw', auth, noTx/.test(w),'commission withdrawal needs no transaction password');
const pg=fs.readFileSync(__dirname+'/../public/pages.js','utf8');
const cwd=pg.slice(pg.indexOf('PAGES.cwd='),pg.indexOf('/* ---------- Rewards'));
ok(!/wl-chips|txpw|ac-tx/.test(cwd),'commission page has no preset chips and no password field');
ok(!/id="ac-tx"/.test(pg),'link-account form has no password field');
console.log('v49:',pass,'passed');
