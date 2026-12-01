'use strict';
process.env.REQUIRE_BINDING=process.env.REQUIRE_BINDING||'1';
/* v46: staff accounts and permissions, chips sellers, USDT TRC20 auto-check (mock chain), send by ID, cash records. Run: node tests/v46.js */
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),{spawn,spawnSync}=require('child_process'),{randomUUID}=require('crypto'),Database=require('better-sqlite3');
const root=path.resolve(__dirname,'..'),file=path.join(root,'.cache','v46.sqlite');fs.mkdirSync(path.dirname(file),{recursive:true});for(const x of [file,file+'-wal',file+'-shm'])try{fs.unlinkSync(x)}catch{}
const PORT=3146,env={...process.env,PORT:String(PORT),TRUST_PROXY:'0',NODE_ENV:'test',ALLOW_BROWSER:'1',SIGNUP_BONUS:'200000',ALLOW_PHONE_SIGNUP:'1',REQUIRE_DEPOSIT:'0',DB_PATH:file,API_RATE_LIMIT:'100000',NO_BACKUP:'1'};
assert.equal(spawnSync(process.execPath,['manage.js','admin','+923000000001','TestAdminPassword_42!'],{cwd:root,env,encoding:'utf8'}).status,0);
const cookies={};let checks=0;const ok=(v,m)=>{assert(v,m);checks++};
async function api(p,body,who='a',key=randomUUID()){const r=await fetch('http://127.0.0.1:'+PORT+p,{method:body?'POST':'GET',headers:{...(cookies[who]?{Cookie:cookies[who]}:{}),...(body?{'Content-Type':'application/json','X-Velvet-Client':'pilot','X-Request-ID':key}:{})},body:body?JSON.stringify(body):undefined});const sc=r.headers.get('set-cookie');if(sc)cookies[who]=sc.split(';')[0];let j={};try{j=await r.json()}catch{}return {status:r.status,...j}}
let server,db;
const ADDR='TUNgy4Z1qneRPneDa6ED2sgEor9unPjS1a',USDT='TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t';
(async()=>{
  server=spawn(process.execPath,['server.js'],{cwd:root,env,stdio:['ignore','pipe','pipe']});server.stderr.on('data',b=>process.stderr.write(b));
  await new Promise((res,rej)=>{server.stdout.on('data',b=>{if(b.toString().includes('listening'))res()});server.on('exit',c=>rej(Error('server exit '+c)))});
  db=new Database(file);
  try{
    const PW='PlayerPassword_42!',tx=(n)=>String(n).padStart(64,'a');
    let d=await api('/api/login',{phone:'+923000000001',password:'TestAdminPassword_42!'},'adm');ok(d.status===200&&d.user.role==='admin','owner login');
    for(const [k,w] of [['a','03001110001'],['b','03001110002'],['c','03001110003']]){d=await api('/api/register',{phone:w,password:PW,accepted:true},k);ok(d.status===201,'register '+k);}
    const A=(await api('/api/me',null,'a')).user,B=(await api('/api/me',null,'b')).user,C=(await api('/api/me',null,'c')).user;
    /* ---- staff ---- */
    d=await api('/api/admin/staff',{name:'Sara',login:'sara.staff@gmail.com',password:'StaffPassword_42!',perms:{view_requests:true,approve_deposit:true,approve_withdraw:false,hold:true,players:true,support:true},cap:5000,daily_cap:6000},'a');ok(d.status===403,'player cannot create staff');
    d=await api('/api/admin/staff',{name:'Sara',login:'sara.staff@gmail.com',password:'short',perms:{},cap:1,daily_cap:1},'adm');ok(d.status===400,'weak staff password refused');
    d=await api('/api/admin/staff',{name:'Sara',login:'sara.staff@gmail.com',password:'StaffPassword_42!',perms:{view_requests:true,approve_deposit:true,approve_withdraw:false,hold:true,players:true,support:true},cap:5000,daily_cap:6000},'adm');ok(d.status===201,'owner creates staff');const SID=d.id;
    d=await api('/api/login',{phone:'sara.staff@gmail.com',password:'StaffPassword_42!'},'s');ok(d.status===200&&d.user.role==='staff','staff signs in');
    d=await api('/api/admin/staff-home',null,'s');ok(d.role==='staff'&&d.perms.approve_deposit===true&&d.perms.approve_withdraw===false&&d.perms.cap===5000,'staff home shows perms');
    for(const [m,p,b] of [['G','/api/admin/overview'],['G','/api/admin/staff'],['P','/api/admin/staff',{name:'X'}],['P','/api/admin/grant',{userId:A.id,amount:1000,reason:'test grant'}],['G','/api/admin/wallet-settings'],['P','/api/admin/wallet-settings',{dep_min:1}],['G','/api/admin/safety'],['G','/api/admin/backups'],['P','/api/admin/reset-password',{userId:A.id,password:'NewPassword_12345',reason:'x'}],['P','/api/admin/suspend',{userId:A.id,suspended:true}],['P','/api/admin/wipe-players',{}],['G','/api/admin/sms'],['G','/api/admin/sellers'],['P','/api/admin/usdt-settings',{address:ADDR,rate:280,bonus:10,minutes:30}],['P','/api/admin/seller',{uid:A.uid}],['P','/api/admin/user-freeze',{uid:A.uid,game:true,commission:true,reason:'x'}],['P','/api/admin/withdraw-pause',{game:true}],['P','/api/admin/txpw-reset',{userId:A.id,reason:'x'}],['G','/api/admin/agents'],['P','/api/admin/levels',{}],['P','/api/admin/maintenance',{on:true}]]){
      d=await api(p,m==='P'?b:null,'s');ok(d.status===403,'staff denied '+p+' ('+d.status+')');}
    d=await api('/api/admin/players',null,'s');ok(d.status===200&&d.players.length>=3,'staff may list players');
    d=await api('/api/admin/player/'+A.id,null,'s');ok(d.status===200,'staff may view a player');
    d=await api('/api/admin/support',null,'s');ok(d.status===200,'staff may open support');
    d=await api('/api/admin/requests',null,'s');ok(d.status===200,'staff sees requests');
    /* deposits */
    const dep=async(k,amt)=>{const r=await api('/api/wallet/deposit',{amount:amt,reference:'TXN'+amt+Math.random().toString(36).slice(2,6)},k);ok(r.status===200,'deposit '+amt);return r.id};
    let id1=await dep('a',3000),id2=await dep('a',9000),id3=await dep('b',3000),id4=await dep('b',4000);
    d=await api('/api/admin/request/resolve',{id:id1,decision:'approve',note:''},'s');ok(d.status===200,'staff approves 3000');
    d=await api('/api/admin/request/resolve',{id:id2,decision:'approve',note:''},'s');ok(d.status===403&&/limit/i.test(d.error),'above the per-request cap');
    d=await api('/api/admin/request/resolve',{id:id3,decision:'approve',note:''},'s');ok(d.status===200,'staff approves another 3000 (6000 today)');
    d=await api('/api/admin/request/resolve',{id:id4,decision:'approve',note:''},'s');ok(d.status===403&&/daily/i.test(d.error),'daily limit reached');
    d=await api('/api/admin/request/resolve',{id:id4,decision:'reject',note:'payment not received'},'s');ok(d.status===200,'staff may still reject');
    d=await api('/api/admin/request/resolve',{id:id2,decision:'approve',note:''},'adm');ok(d.status===200,'owner approves the big one');
    ok((await api('/api/me',null,'a')).user.balance>=12000,'balance credited');
    /* withdrawals: staff has no approve_withdraw */
    db.prepare('UPDATE users SET tx_password=?,wager_target=0 WHERE id=?').run('x',A.id);
    db.prepare("INSERT INTO payment_requests(user_id,kind,amount,details,status,created) VALUES(?,?,?,?,?,?)").run(A.id,'withdraw',500,'acc','pending',Date.now());
    const wid=db.prepare("SELECT id FROM payment_requests WHERE kind='withdraw'").get().id;
    d=await api('/api/admin/request/resolve',{id:wid,decision:'approve',note:''},'s');ok(d.status===403,'staff without withdraw right is blocked');
    d=await api('/api/admin/request/hold',{id:wid,hold:true,reason:'looks fake'},'s');ok(d.status===200,'staff can hold');
    d=await api('/api/admin/request/hold',{id:wid,hold:false},'s');ok(d.status===403,'staff cannot release a hold');
    d=await api('/api/admin/request/hold',{id:wid,hold:false},'adm');ok(d.status===200,'owner releases it');
    /* edit staff */
    d=await api('/api/admin/staff/update',{id:SID,perms:{view_requests:true,approve_withdraw:true},cap:1000,daily_cap:20000},'adm');ok(d.status===200,'owner edits access');
    d=await api('/api/admin/request/resolve',{id:wid,decision:'approve',note:''},'s');ok(d.status===200,'with the right and 500<=cap, staff pays a withdrawal');

    /* ---- sellers ---- */
    d=await api('/api/seller',null,'c');ok(d.seller===false,'ordinary player is not a seller');
    d=await api('/api/seller/order',{vc:10000},'c');ok(d.status===403,'non-seller cannot order');
    d=await api('/api/admin/seller',{uid:C.uid,whatsapp:'92300123',shop:'Ali Chips'},'adm');ok(d.status===400,'WhatsApp needs a full number');
    d=await api('/api/admin/seller',{uid:C.uid,whatsapp:'923001234567',shop:'Ali Chips'},'adm');ok(d.status===200,'owner appoints a seller');
    d=await api('/api/admin/usdt-settings',{address:'bad',rate:280,bonus:10,minutes:30},'adm');ok(d.status===400,'bad address refused');
    d=await api('/api/admin/usdt-settings',{address:ADDR,rate:277.3,bonus:10,minutes:30,whatsapp:'12345'},'adm');ok(d.status===400,'bad WhatsApp number refused');
    d=await api('/api/admin/usdt-settings',{address:ADDR,rate:277.3,bonus:10,minutes:30,whatsapp:'03219259050'},'adm');ok(d.status===200,'USDT settings saved (local number is converted)');
    d=await api('/api/admin/sellers',null,'adm');ok(d.settings.address===ADDR&&d.sellers.length===1,'settings and seller listed');
    d=await api('/api/seller/order',{vc:500},'c');ok(d.status===400,'minimum purchase 1000');
    d=await api('/api/seller/order',{vc:10000},'c');ok(d.status===200&&d.order.usdt==='36.07'&&d.order.bonus===1000&&d.address===ADDR,'quote: 10000 VC = 36.07 USDT, bonus 1000');const o1=d.order.id;
    d=await api('/api/seller/order/txid',{id:o1,txid:'nothex'},'c');ok(d.status===400,'bad TXID refused');
    d=await api('/api/seller/order/txid',{id:o1,txid:tx(1)},'c');ok(d.status===200&&d.order.status==='review','TXID goes to the owner for a manual check');
    d=await api('/api/seller',null,'c');ok(d.stock===0,'stock stays 0 until the owner approves');
    d=await api('/api/admin/seller/order',{id:o1,decision:'approve',note:'seen in wallet'},'adm');ok(d.status===200,'owner approves');
    d=await api('/api/seller',null,'c');ok(d.stock===11000&&d.history[0].status==='paid','approved: stock = 10000 + 10% bonus');
    d=await api('/api/seller/order',{vc:5000},'c');const o2=d.order.id;
    d=await api('/api/seller/order/txid',{id:o2,txid:tx(1)},'c');ok(d.status===409,'same TXID cannot be reused');
    d=await api('/api/seller/order/txid',{id:o2,txid:tx(2)},'c');ok(d.status===200&&d.order.status==='review','second order submitted');
    /* ---- v66: payment screenshot ---- */
    {const png=Buffer.concat([Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]),require('crypto').randomBytes(64)]);
     const up=async(who,buf)=>{const r=await fetch('http://127.0.0.1:'+PORT+'/secure/upload',{method:'POST',headers:{Cookie:cookies[who],'Content-Type':'image/png','X-Velvet-Client':'pilot'},body:buf});return {status:r.status,...(await r.json().catch(()=>({})))}};
     d=await api('/api/seller/order',{vc:1000},'c');ok(d.status===200||d.status===201,'order for the screenshot test');const o3=d.order.id;
     d=await api('/api/seller/order/txid',{id:o3},'c');ok(d.status===400,'neither TXID nor screenshot is refused');
     d=await api('/api/seller/order/txid',{id:o3,txid:ADDR},'c');ok(d.status===400&&/address/.test(d.error),'pasting the wallet address gets a clear message');
     const u1=await up('c',png);ok(u1.status===200&&/^[a-f0-9]{32}$/.test(u1.id),'screenshot uploaded');
     d=await api('/api/seller/order/txid',{id:o3,shot:'0'.repeat(32)},'c');ok(d.status===400,'unknown screenshot id refused');
     d=await api('/api/seller/order/txid',{id:o3,shot:u1.id},'b');ok(d.status>=400,'another player cannot use it');
     d=await api('/api/seller/order/txid',{id:o3,shot:u1.id},'c');ok(d.status===200&&d.order.status==='review'&&d.order.shot===u1.id&&!d.order.txid,'a screenshot alone sends the order to the owner');
     d=await api('/api/seller/order',{vc:1000},'c');const o4=d.order.id;
     d=await api('/api/seller/order/txid',{id:o4,shot:u1.id},'c');ok(d.status===409,'the same screenshot cannot be used twice');
     const u2=await up('c',Buffer.concat([png,Buffer.from('x')]));d=await api('/api/seller/order/txid',{id:o4,txid:'https://tronscan.org/#/transaction/'+tx(7),shot:u2.id},'c');ok(d.status===200&&d.order.txid===tx(7)&&d.order.shot===u2.id,'a pasted Tronscan link plus a screenshot is accepted');
     const img=await fetch('http://127.0.0.1:'+PORT+'/secure/support/'+u1.id,{headers:{Cookie:cookies.adm}});ok(img.status===200&&/image\/png/.test(img.headers.get('content-type')),'the owner can open the screenshot');
     const imgB=await fetch('http://127.0.0.1:'+PORT+'/secure/support/'+u1.id,{headers:{Cookie:cookies.b}});ok(imgB.status===404,'other players cannot open it');
     d=await api('/api/admin/sellers',null,'adm');ok(d.orders.find(x=>x.id===o3).shot===u1.id,'the owner list carries the screenshot');
     d=await api('/api/admin/seller/order',{id:o3,decision:'reject',note:'screenshot test'},'adm');ok(d.status===200,'test orders closed');d=await api('/api/admin/seller/order',{id:o4,decision:'reject',note:'screenshot test'},'adm');ok(d.status===200,'test orders closed');}
    d=await api('/api/admin/seller/order',{id:o2,decision:'reject',note:'underpaid'},'adm');ok(d.status===200,'owner rejects');
    d=await api('/api/seller',null,'c');ok(d.stock===11000,'stock unchanged by rejected order');
    d=await api('/api/admin/attention',null,'adm');ok(d.status===200&&typeof d.deposits==='number','attention counters');
    d=await api('/api/admin/attention',null,'s');ok(d.status===403,'staff cannot see owner counters');
    d=await api('/api/agent',null,'c');ok(d.seller===true,'agent page knows the player is a seller');
    d=await api('/api/agent',null,'a');ok(d.seller===false,'ordinary player is not a seller');
    /* sending */
    d=await api('/api/seller/lookup?uid='+A.uid,null,'c');ok(d.status===200&&d.name===A.name,'lookup by ID');
    d=await api('/api/seller/lookup?uid=999999',null,'c');ok(d.status===404,'unknown ID');
    d=await api('/api/seller/lookup?uid='+C.uid,null,'c');ok(d.status===200&&d.self===true,'lookup tells the seller it is their own account');
    d=await api('/api/seller/send',{uid:B.uid,amount:50},'c');ok(d.status===400,'minimum send 100');
    const before=(await api('/api/me',null,'b')).user.balance;const cardsB0=(await api('/api/promo',null,'b')).scratch.unscratched,cardsC0=(await api('/api/promo',null,'c')).scratch.unscratched;
    d=await api('/api/seller/send',{uid:B.uid,amount:2500},'c');ok(d.status===200&&d.stock===8500,'send 2500, stock 8500');
    ok((await api('/api/me',null,'b')).user.balance===before+2500,'receiver credited');
    d=await api('/api/seller/send',{uid:B.uid,amount:9000},'c');ok(d.status===409,'cannot send more than stock');
    { const bal0=(await api('/api/me',null,'c')).user.balance; d=await api('/api/seller/send',{uid:C.uid,amount:500},'c');ok(d.status===200&&d.stock===8000,'v61: a seller can send chips to their own account (stock 8500 -> 8000)'); ok((await api('/api/me',null,'c')).user.balance===bal0+500,'own balance credited'); }
    d=await api('/api/promo',null,'b');ok(d.scratch.unscratched-cardsB0===16,'chips from a seller give scratch cards: 2500 = 16 ('+(d.scratch.unscratched-cardsB0)+')');
    d=await api('/api/promo',null,'c');ok(d.scratch.unscratched-cardsC0===6,'a seller who sends chips to their own account also gets cards: 500 = 6 ('+(d.scratch.unscratched-cardsC0)+')');
    d=await api('/api/records/cash',null,'b');ok(d.rows.some(r=>r.source==='seller'&&r.amount===2500&&r.status==='approved'),'receiver sees it in cash records');
    d=await api('/api/sellers',null,'a');ok(d.sellers.length===2&&d.sellers[0].official&&d.sellers[0].whatsapp==='923219259050'&&d.sellers[1].whatsapp==='923001234567'&&d.sellers[1].name==='Ali Chips','players see the owner first, then the seller');
    d=await api('/api/admin/seller/update',{uid:C.uid,active:false},'adm');ok(d.status===200,'owner switches the seller off');
    d=await api('/api/seller/send',{uid:B.uid,amount:100},'c');ok(d.status===403,'switched-off seller cannot send');
    d=await api('/api/sellers',null,'a');ok(d.sellers.length===1&&d.sellers[0].official,'switched-off seller hidden from players');
    d=await api('/api/admin/seller/update',{uid:C.uid,active:true,adjust:-8000,reason:'cash out stock'},'adm');ok(d.status===200,'stock adjust');
    d=await api('/api/admin/staff/'+SID+'/activity',null,'adm');ok(d.rows.length>=5,'staff activity log has entries');
    console.log('v46 tests passed: '+checks+' checks');
  }catch(e){console.error('FAIL',e.message);process.exitCode=1}finally{server.kill();db&&db.close()}
})();
