'use strict';
/* Provably fair panel for the slots: shows the committed seed hash, lets the player set a client seed, rotate (reveal) the
   server seed and re-create any past spin in the browser with WebCrypto. Only slot spins use this seed stream. */
(()=>{
const enc=new TextEncoder(),hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
const WEIGHTS=[14,13,11,9,7,5,3,2],EXPAND=['safari','buffalo','egypt'];
const NAMES={dragon:['10','Q','Koi','Phoenix','Chest','Dragon','WILD','FREE'],safari:['J','K','Giraffe','Zebra','Elephant','Lion','WILD','FREE'],tiger:['J','Q','Peacock','Elephant','White tiger','Gold tiger','WILD','FREE'],buffalo:['K','A','Stag','Wolf','Eagle','Buffalo','WILD','FREE'],egypt:['10','A','Scarab','Eye','Sphinx','Queen','WILD','FREE'],forest:['10','J','Fox','Owl','Stag','Queen','WILD','FREE'],kemet:['10','J','Scarab','Necklace','Ankh','Eye of Horus','WILD','FREE'],climber:['Boots','Rope hook','Tent','Crystal','Old climber','Yeti','WILD','FREE']};
const GAMENAME={dragon:'Dragon’s Vault',safari:'Savannah Gold',tiger:'Tiger’s Fortune',buffalo:'Thunder Buffalo',egypt:'Pharaoh’s Treasure',forest:'Enchanted Forest',kemet:'Crowns of Kemet',climber:'Rock Climber'};
async function stream(seed,client,nonce,blocks=6){
  const key=await crypto.subtle.importKey('raw',enc.encode(seed),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  const out=[];for(let c=0;c<blocks;c++)out.push(new Uint8Array(await crypto.subtle.sign('HMAC',key,enc.encode(client+':'+nonce+':'+c))));
  let b=0,p=0;const u32=()=>{if(p+4>32){b++;p=0}if(b>=out.length)throw Error('stream too short');const v=new DataView(out[b].buffer).getUint32(p);p+=4;return v};
  return n=>{const lim=Math.floor(4294967296/n)*n;let v;do{v=u32()}while(v>=lim);return v%n};
}
async function sha(s){return hex(await crypto.subtle.digest('SHA-256',enc.encode(s)))}
async function verify({game,seed,client,nonce,step}){
  const rng=await stream(seed,client,nonce),grid=Array.from({length:5},()=>Array.from({length:3},()=>{let n=rng(64);for(let i=0;i<WEIGHTS.length;i++){n-=WEIGHTS[i];if(n<0)return i}return 0}));
  let expanded=-1;if(EXPAND.includes(game)&&step!==null&&step!==''&&!isNaN(step)){expanded=4-Number(step)%5;grid[expanded]=[6,6,6]}
  let sc=0,cur=0;for(let c=0;c<5;c++){if(grid[c].includes(7)){cur++;if(cur>sc)sc=cur}else cur=0}return {grid,expanded,scatters:sc,free:sc>=5?12:sc===4?8:sc===3?5:0};
}
async function mount(box){
  const $=s=>box.querySelector(s);
  if(!window.crypto||!crypto.subtle){box.innerHTML='<p class="muted small">Your browser blocks WebCrypto on this connection, so in-app verification is unavailable. The seed hash and revealed seeds below still let you check with any HMAC-SHA256 tool.</p>'}
  let d;try{d=await api('/api/pf')}catch(e){box.innerHTML=`<p>${esc(e.message)}</p>`;return}
  const last=window.lastPF;
  const old=d.old.length?d.old.map(o=>`<div class="pf-old"><small>Revealed ${new Date(o.revealed).toLocaleDateString()} · ${o.nonces} spins</small><code>${o.seed}</code><small>hash ${o.hash.slice(0,16)}… · client seed ${esc(o.client)}</small><button class="pf-use" data-seed="${o.seed}" data-client="${esc(o.client)}">USE FOR CHECK</button></div>`).join(''):'<p class="muted small">No seed revealed yet. Press “Rotate seed” to reveal the current one and start a new one.</p>';
  box.innerHTML=`<p class="small">Slot spins are drawn from a seed the server committed to <b>before</b> you play. You see its SHA-256 hash now; the seed itself is revealed when you rotate, so you can re-create every spin. Only <b>slot games</b> use this system.</p>
  <div class="pf-row"><label>Server seed hash (commitment)</label><code id="pf-hash">${d.hash}</code></div>
  <div class="pf-row"><label>Client seed</label><div class="pf-inl"><input id="pf-client" maxlength="32" value="${esc(d.client)}" spellcheck="false"><button class="btn-gold" id="pf-save">SAVE</button></div></div>
  <div class="pf-row"><label>Spins on this seed</label><b id="pf-nonce">${d.nonce}</b><button class="btn-ghost" id="pf-rot">ROTATE SEED &amp; REVEAL</button></div>
  <h4>Revealed seeds</h4>${old}
  <h4>Check a spin</h4>
  <div class="pf-form"><select id="v-game">${Object.keys(GAMENAME).map(g=>`<option value="${g}">${GAMENAME[g]}</option>`).join('')}</select>
  <input id="v-seed" placeholder="Revealed server seed" spellcheck="false"><input id="v-client" placeholder="Client seed" maxlength="32"><input id="v-nonce" type="number" min="0" placeholder="Spin number (nonce)"><input id="v-step" type="number" min="0" placeholder="Free-spin step (leave empty for paid spins)">
  <div class="pf-inl"><button class="btn-ghost" id="v-last">${last?'USE LAST SPIN':'PLAY A SPIN FIRST'}</button><button class="btn-gold" id="v-go">VERIFY</button></div></div><div id="v-out"></div>
  <p class="muted small">Grid check shows the reels this seed produces. Line wins follow the published pay table. Spin numbers start at 0 after each rotation. A free spin’s step is shown as “step” in the spin details below.</p>
  <div id="pf-last" class="muted small">${last?`Last spin: ${GAMENAME[last.game]||last.game} · nonce ${last.nonce} · client seed ${esc(last.client)}${last.step!=null?' · step '+last.step:''}`:''}</div>`;
  $('#pf-save').onclick=async e=>{e.currentTarget.disabled=true;try{await api('/api/pf/client',{seed:$('#pf-client').value.trim()},crypto.randomUUID());toast('Client seed saved')}catch(x){toast(x.message)}e.currentTarget.disabled=false};
  $('#pf-rot').onclick=async e=>{if(!confirm('Reveal the current server seed and start a new one?'))return;e.currentTarget.disabled=true;try{await api('/api/pf/rotate',{},crypto.randomUUID());toast('Seed revealed');mount(box)}catch(x){toast(x.message);e.currentTarget.disabled=false}};
  box.querySelectorAll('.pf-use').forEach(b=>b.onclick=()=>{$('#v-seed').value=b.dataset.seed;$('#v-client').value=b.dataset.client;$('#v-seed').scrollIntoView({block:'center'})});
  $('#v-last').onclick=()=>{if(!window.lastPF)return;const l=window.lastPF;$('#v-game').value=GAMENAME[l.game]?l.game:'dragon';$('#v-client').value=l.client;$('#v-nonce').value=l.nonce;$('#v-step').value=l.step==null?'':l.step};
  $('#v-go').onclick=async()=>{
    const out=$('#v-out'),g=$('#v-game').value,seed=$('#v-seed').value.trim(),client=$('#v-client').value.trim(),nonce=$('#v-nonce').value.trim();
    if(!/^[0-9a-f]{64}$/.test(seed)||!client||nonce===''){out.innerHTML='<p class="pf-bad">Enter the 64-character revealed seed, the client seed and the spin number.</p>';return}
    try{
      const h=await sha(seed),known=h===d.hash?'matches your CURRENT commitment (still secret: do not share it)':d.old.some(o=>o.hash===h)?'matches a seed you were shown a hash for ✓':'does not match any hash we showed you ✗';
      const r=await verify({game:g,seed,client,nonce:Number(nonce),step:$('#v-step').value});const n=NAMES[g];
      out.innerHTML=`<p class="${known.includes('✗')?'pf-bad':'pf-good'}">Seed hash ${h.slice(0,16)}… ${known}</p><div class="pf-grid">${r.grid.map((c,i)=>`<div class="${i===r.expanded?'ex':''}">${c.map(x=>`<i class="${x>5?'sp':''}">${n[x]}</i>`).join('')}</div>`).join('')}</div><p class="small">Scatters: ${r.scatters} · free spins awarded: ${r.free}${r.expanded>=0?' · reel '+(r.expanded+1)+' turned wild':''}</p>`;
    }catch(e){out.innerHTML=`<p class="pf-bad">${esc(e.message)}</p>`}
  };
}
window.PF={mount,verify,stream};
window.openFair=()=>{modal('Provably fair','<div id="pf-box" class="pf-box"><p class="muted">Loading…</p></div>');mount(document.querySelector('#pf-box'))};
})();
