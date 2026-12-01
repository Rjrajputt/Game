process.env.REQUIRE_BINDING=process.env.REQUIRE_BINDING||'1';
// v52: the seller's WhatsApp button opens WhatsApp itself with a ready message (no share sheet)
const fs=require('fs'),assert=require('assert');let pass=0;const ok=(c,m)=>{assert(c,m);pass++;console.log('ok -',m)};
const ui=fs.readFileSync(__dirname+'/../public/seller-ui.js','utf8'),pg=fs.readFileSync(__dirname+'/../public/pages.js','utf8');
ok(/const waLink=\(s\)=>'https:\/\/wa\.me\/'\+s\.whatsapp\+'\?text='\+encodeURIComponent\(waText\(\)\)/.test(ui),'link goes to the seller number with the message text-encoded');
ok(/Hello, I would like to buy chips for Sitara Royale\.[\s\S]*Game ID: '\+X\.me\.uid/.test(ui),'ready-made message names the game and carries the player ID');
ok(/openExternal\(u,''\)/.test(ui),'seller button no longer falls back to the "Send this WhatsApp message to" share sheet');
ok(!/Send this WhatsApp message to/.test(ui),'old share-sheet text is gone');
ok(/VelvetNative\.openUrl\(url\);return true/.test(pg),'the page asks the app to open the address');
// simulate the page logic
const sent=[];global.VelvetNative={openUrl:u=>sent.push(u)};global.window={VelvetNative};
const src=pg.slice(pg.indexOf('window.openExternal='),pg.indexOf('const shareBar'));
const openExternal=new Function('native',src.replace('window.openExternal=','return '))(true);
const X={me:{name:'Player 1003',uid:1003}};
const waText=()=>'Hello, I would like to buy chips for Sitara Royale.\nName: '+X.me.name+'\nGame ID: '+X.me.uid+'\nPlease share your rate.';
ok(openExternal('https://wa.me/923219259050?text='+encodeURIComponent(waText()),'')===true&&sent.length===1,'openUrl is used when the app has it');
const u=new URL(sent[0]);ok(u.hostname==='wa.me'&&u.pathname==='/923219259050'&&u.searchParams.get('text')===waText(),'decoded message is exactly the ready-made text');
console.log('v52 passed',pass);
