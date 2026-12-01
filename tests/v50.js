process.env.REQUIRE_BINDING=process.env.REQUIRE_BINDING||'1';
// v50: no 24 h wait; the game is closed to every browser (app only); minified assets are served safely
const {spawn,spawnSync}=require('child_process'),path=require('path'),fs=require('fs'),assert=require('assert'),zlib=require('zlib'),http=require('http');
const root=path.join(__dirname,'..'),PORT=3150,KEY='testappkey-0123456789abcdef',file='/tmp/v50-'+Date.now()+'.sqlite';
let pass=0;const ok=(c,m)=>{assert(c,m);pass++;console.log('ok -',m)};
const env={...process.env,PORT:String(PORT),DB_PATH:file,NO_BACKUP:'1',TRUST_PROXY:'1',ALLOW_PHONE_SIGNUP:'1',REQUIRE_DEPOSIT:'0',API_RATE_LIMIT:'100000',APP_KEY:KEY,SIGNUP_BONUS:'0'};delete env.ALLOW_BROWSER;
const UA='Mozilla/5.0 (Linux; Android 13) Chrome/120 Mobile VelvetRoyaleApp/'+KEY;
const req=(p,{method='GET',headers={},body}={})=>new Promise((res,rej)=>{const r=http.request({host:'127.0.0.1',port:PORT,path:p,method,headers:{...headers,...(body?{'Content-Type':'application/json','X-Velvet-Client':'pilot'}:{})}},x=>{const c=[];x.on('data',b=>c.push(b));x.on('end',()=>res({status:x.statusCode,headers:x.headers,buf:Buffer.concat(c)}))});r.on('error',rej);if(body)r.write(JSON.stringify(body));r.end()});
(async()=>{
 assert.equal(spawnSync(process.execPath,['manage.js','admin','+923000000001','TestAdminPassword_42!'],{cwd:root,env,encoding:'utf8'}).status,0);
 const srv=spawn(process.execPath,['server.js'],{cwd:root,env,stdio:['ignore','pipe','pipe']});
 await new Promise((r,j)=>{srv.stdout.on('data',b=>{if(b.toString().includes('listening'))r()});srv.on('error',j)});
 try{
  const B={'User-Agent':'Mozilla/5.0 (Windows NT 10.0) Chrome/120'};
  for(const p of ['/','/index.html','/bundle.js','/style.css','/live.css','/client.js','/pages.js','/art/s/x.jpg','/art/dragon.jpg','/api/assets','/api/config','/api/wallet','/guard.js','/i18n-ur.js','/min/manifest.json','/game','/.env']){const r=await req(p,{headers:B});ok(r.status!==200,'browser cannot open '+p+' ('+r.status+')')}
  let r=await req('/',{headers:B});ok(r.status===302&&r.headers.location==='/download','browser at / is sent to the download page');
  r=await req('/download',{headers:B});ok(r.status===200&&/Android app/.test(r.buf.toString())&&!/PLAY IN YOUR BROWSER/i.test(r.buf.toString()),'download page is open and has no "play in browser" button');
  r=await req('/api/health',{headers:B});ok(r.status===200,'health stays open');
  r=await req('/admin',{headers:B});ok(r.status===200&&/admin/i.test(r.buf.toString()),'owner admin panel page stays reachable');
  /* app */
  r=await req('/',{headers:{...B,'User-Agent':UA,'Accept-Encoding':'br'}});ok(r.status===200,'app (marked user agent) opens the game');
  r=await req('/',{headers:{...B,'User-Agent':UA.replace(KEY,'wrongkey')}});ok(r.status!==200,'a wrong app key is refused');
  r=await req('/',{headers:{...B,'User-Agent':UA+'x','Accept-Encoding':'gzip'}});ok(r.status!==200,'a different key (suffix) is refused');
  r=await req('/',{headers:{'User-Agent':UA,'Accept-Encoding':'gzip'}});const html=zlib.gunzipSync(r.buf).toString();const m=html.match(/bundle\.js\?v=([0-9a-f]+)/);ok(m,'index references the bundle');
  r=await req('/bundle.js?v='+m[1],{headers:{'User-Agent':UA,'Accept-Encoding':'br'}});ok(r.status===200&&r.headers['content-encoding']==='br','bundle served with brotli to the app');
  const js=zlib.brotliDecompressSync(r.buf).toString();ok(js.length>400000,'bundle length '+js.length);
  r=await req('/style.css?v=1',{headers:{'User-Agent':UA,'Accept-Encoding':'br'}});ok(r.status===200&&r.headers['content-encoding']==='br'&&zlib.brotliDecompressSync(r.buf).length<fs.statSync(root+'/public/style.css').size,'style.css is minified + brotli for the app');
  /* register player: browser cannot sign in as a player, app can */
  const reg=await req('/api/register',{method:'POST',headers:{'User-Agent':UA,'X-Request-ID':'r'.repeat(20)},body:{phone:'03001234567',password:'LongPass_12345',name:'Tester',confirm:'LongPass_12345',accepted:true}});
  ok(reg.status===200||reg.status===201,'app can register a player ('+reg.status+' '+reg.buf.toString().slice(0,80)+')');
  r=await req('/api/login',{method:'POST',headers:B,body:{phone:'03001234567',password:'LongPass_12345'}});ok(r.status===403&&!/set-cookie/i.test(JSON.stringify(r.headers)),'player login from a browser is refused and sets no session');
  r=await req('/api/login',{method:'POST',headers:{'User-Agent':UA},body:{phone:'03001234567',password:'LongPass_12345'}});ok(r.status===200&&r.headers['set-cookie'],'player login from the app works');
  const ck=r.headers['set-cookie'][0].split(';')[0];
  r=await req('/api/me',{headers:{...B,Cookie:ck}});ok(r.status===403,'a player cookie copied into a browser is refused');
  r=await req('/api/me',{headers:{'User-Agent':UA,Cookie:ck}});ok(r.status===200,'same cookie works inside the app');
  r=await req('/api/login',{method:'POST',headers:B,body:{phone:'+923000000001',password:'TestAdminPassword_42!'}});ok(r.status===200,'admin can still sign in on the web panel');
  const ack=r.headers['set-cookie'][0].split(';')[0];
  r=await req('/api/admin/requests?status=pending',{headers:{...B,Cookie:ack}});ok(r.status===200,'admin API reachable from a browser ('+r.status+')');
  r=await req('/api/wallet/deposit',{method:'POST',headers:{...B,Cookie:ack},body:{amount:100}});ok(r.status===403,'wallet API is closed to browsers even for admin');
 }finally{srv.kill('SIGTERM')}
 console.log('v50 passed',pass);process.exit(0);
})().catch(e=>{console.error('FAIL',e);process.exit(1)});
