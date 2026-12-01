'use strict';
/* Download-once system (Android app): each game's pictures are fetched the first time the game is opened, then kept on the phone.
   A small progress ring appears on that game's tile only. In a normal browser nothing changes (the browser's own cache is used). */
(()=>{
const NATIVE=()=>{const n=window.VelvetNative;return n&&n.missing&&n.download?n:null};
let vers=null,verP=null;
const loadVers=()=>verP||(verP=fetch('/api/assets',{cache:'no-store'}).then(r=>r.ok?r.json():Promise.reject()).then(d=>{vers=d.v||{};return vers}).catch(()=>{verP=null;return null}));
const srcKey=p=>{const m=/^\/art\/s\/([^?]+)/.exec(p);return m?'/art/'+m[1]:p.split('?')[0]};
const withVer=list=>list.map(p=>[p,String((vers&&vers[srcKey(p)])||'0')]);
const missing=list=>{try{return JSON.parse(NATIVE().missing(JSON.stringify(withVer(list))))}catch{return[]}};
/* v61: a small ledger on the phone remembers "this game's pictures are stored" (per picture version), so a game never asks again,
   even if the phone's own check is slow or a picture cannot be downloaded. A failed attempt is retried at most once a day. */
const LK='velvet-dl2';
const ledger=()=>{try{return JSON.parse(localStorage.getItem(LK)||'{}')||{}}catch{return{}}};
const hash=str=>{let h=5381;for(let i=0;i<str.length;i++)h=((h<<5)+h+str.charCodeAt(i))|0;return (h>>>0).toString(36)+str.length};
const sigOf=list=>hash(list.map(p=>p+'@'+String((vers&&vers[srcKey(p)])||'0')).sort().join('|'));
const isDone=(id,list)=>{const e=ledger()[id];return !!e&&e.s===sigOf(list)&&(e.ok||Date.now()-e.t<864e5)};
const markDone=(id,list,ok)=>{try{const l=ledger();l[id]={s:sigOf(list),ok:!!ok,t:Date.now()};localStorage.setItem(LK,JSON.stringify(l))}catch{}};
/* every picture a game needs on its first open */
const SLOT_IMG=id=>(window.slotArt?window.slotArt(id):[]);
const GAME_FILES={
  trio:['/art/dealer.jpg','/art/table-trio.jpg','/art/trio-bg.jpg'],
  blackjack:['/art/dealer.jpg','/art/table-blackjack.jpg','/art/bj-bg.jpg'],
  dragontiger:['/art/dt-bg.jpg','/art/dealer.jpg'],
  roulette:['/art/dealer.jpg'],updown:['/art/dealer.jpg']
};
/* EVERY game downloads once: slots = their reels/background art; table games = dealer + table; arcade games = their full-size cover + banner */
const ownArt=id=>{const m=(typeof meta==='function')?meta(id):null;return m?['/art/'+m.img+'.jpg','/art/banner-'+id+'.jpg']:[]};
const known=l=>vers?l.filter(p=>vers[srcKey(p)]):l;
const filesFor=id=>{const m=(typeof meta==='function')?meta(id):null;if(m&&m.cat==='slots')return SLOT_IMG(id);return [...new Set([...(GAME_FILES[id]||[]),...ownArt(id)])]};
window.gameFiles=filesFor;
/* job plumbing: native calls back into these */
const jobs=new Map();let seq=0;
window.__dlProgress=(j,d,t)=>{const o=jobs.get(j);if(o&&o.on)o.on(d,t)};
window.__dlDone=(j,ok)=>{const o=jobs.get(j);if(o){jobs.delete(j);o.res(ok)}};
const run=(list,on)=>new Promise(res=>{const j='j'+(++seq)+Date.now().toString(36);jobs.set(j,{on,res});try{NATIVE().download(j,JSON.stringify(list))}catch{jobs.delete(j);res(false)}});
/* the ring */
const RING_LEN=2*Math.PI*15;
const ringHTML='<svg viewBox="0 0 36 36" aria-hidden="true"><circle class="dl-bg" cx="18" cy="18" r="15"/><circle class="dl-fg" cx="18" cy="18" r="15" stroke-dasharray="'+RING_LEN.toFixed(1)+'" stroke-dashoffset="'+RING_LEN.toFixed(1)+'"/></svg><i class="dl-ic"><svg viewBox="0 0 16 16"><path d="M8 2v7.2M4.6 6.4 8 9.8l3.4-3.4M3 13h10" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></i>';
const tilesOf=id=>document.querySelectorAll('[data-open="'+id+'"],[data-play="'+id+'"]');
function showRing(id){
  const els=[];tilesOf(id).forEach(t=>{const r=document.createElement('span');r.className='dl-ring';r.innerHTML=ringHTML;t.classList.add('dl-on');t.appendChild(r);els.push([t,r])});
  return{set(p){const off=(RING_LEN*(1-Math.max(.04,Math.min(1,p)))).toFixed(1);els.forEach(([,r])=>{const c=r.querySelector('.dl-fg');if(c)c.style.strokeDashoffset=off})},
   end(){els.forEach(([t,r])=>{t.classList.remove('dl-on');r.remove()})}};
}
const busy=new Set();
const orig=window.openGame;
window.openGame=function(id,resume){
  const go=()=>orig(id,resume);
  if(resume||!NATIVE())return go();
  const files0=filesFor(id);if(!files0.length)return go();let files=files0;
  if(vers){files=known(files0);if(isDone(id,files))return go();const need=missing(files);if(!need.length){markDone(id,files,true);return go()}return fetchThenOpen(id,need,go,files)}
  if(busy.has(id))return;
  busy.add(id);
  loadVers().then(v=>{busy.delete(id);if(!v)return go();files=known(files0);if(isDone(id,files))return go();const need=missing(files);if(!need.length){markDone(id,files,true);return go()}fetchThenOpen(id,need,go,files)});
};
function fetchThenOpen(id,need,go,all){
  if(busy.has(id))return;busy.add(id);
  const ring=showRing(id);ring.set(0);
  run(need,(d,t)=>ring.set(d/t)).then(ok=>{
    markDone(id,all||need,ok);ring.set(1);setTimeout(()=>{ring.end();busy.delete(id);if(!ok&&window.toast)toast('Some pictures could not download — opening anyway.');go()},ok?160:0);
  });
}
/* first start: a short lobby pack (tiles + banners) so the lobby itself is instant afterwards */
function lobbyList(){
  const l=new Set();
  try{META.forEach(g=>l.add('/art/s/'+g.img+'.jpg?w=240'));
   ['trio','patti','redblack','dragon','crash','horse'].forEach(i=>{const g=META.find(x=>x.id===i);if(g)l.add('/art/s/'+g.img+'.jpg?w=320')});
   BANNERS.forEach((b,i)=>{l.add('/art/s/'+b.img+'.jpg?w='+(i<2?640:800))})}catch{}
  ['lobby-bg','refer-banner'].forEach(n=>l.add('/art/s/'+n+'.jpg?w=640'));
  return[...l];
}
function packBar(){
  const b=document.createElement('div');b.className='dl-pack';b.setAttribute('role','status');
  b.innerHTML='<span class="dl-pt">Preparing games… <b>0%</b></span><span class="dl-pb"><i></i></span>';document.body.appendChild(b);
  return{set(p){b.querySelector('b').textContent=Math.round(p*100)+'%';b.querySelector('i').style.width=Math.round(p*100)+'%'},end(){b.classList.add('out');setTimeout(()=>b.remove(),500)}};
}
async function lobbyPack(){
  if(!NATIVE())return;
  const v=await loadVers();if(!v)return;
  const all=known(lobbyList());if(isDone('_lobby',all))return;
  const need=missing(all);if(!need.length){markDone('_lobby',all,true);return}
  const bar=need.length>=6?packBar():null;
  const ok=await run(need,(d,t)=>bar&&bar.set(d/t));
  markDone('_lobby',all,ok);
  bar&&bar.end();
}
const start=()=>setTimeout(()=>{lobbyPack().catch(()=>{})},1200);
if(document.readyState==='complete')start();else addEventListener('load',start,{once:true});
window.__lobbyPack=lobbyPack;
})();
