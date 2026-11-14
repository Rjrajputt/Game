'use strict';
/* v46 player side: Official Chips Seller list, seller console (buy chips with USDT, send chips by ID), cash records */
(()=>{
const X=window.pgx,{GFX,PAGES,api,frame,paint,go,render,when,short,esc,fmt,$,$$,copyText,STATUS,toast,loadMe}=X;const openExternal=(...a)=>window.openExternal(...a);
const usd=n=>(Math.ceil(n*100)/100).toFixed(2);
const OSTAT={awaiting:['SUBMIT TXID','pending'],checking:['CHECKING','pending'],review:['OWNER IS CHECKING','pending'],paid:['DONE','ok'],rejected:['REJECTED','bad'],expired:['EXPIRED','off']};
const waText=()=>'Hello, I would like to buy chips for Sitara Royale.\nName: '+X.me.name+'\nGame ID: '+X.me.uid+'\nPlease share your rate.';
const waLink=(s)=>'https://wa.me/'+s.whatsapp+'?text='+encodeURIComponent(waText());
/* the app opens WhatsApp straight at this seller with the message already typed; if the phone has no WhatsApp, the number is copied */
const openWA=s=>{const u=waLink(s);if(!openExternal(u,'')){copyText('+'+s.whatsapp,'Seller number copied. Open WhatsApp and message them.')}};

/* ---- Official Chips Seller list ---- */
PAGES.sellers=async sc=>{
  const d=await api('/api/sellers');await loadMe();
  paint(sc,frame('Official Chips Seller','Recharge with approved sellers',`<div class="sl-hero">${GFX.shop}<div><b>Recharge your chips</b><span>Pick a seller, message them on WhatsApp, pay, and the chips arrive in your game ID.</span></div></div><div class="sl-note">Message a seller on WhatsApp, agree the price, pay them, and they send the chips straight to your game ID <b>${X.me.uid}</b>. Only trust sellers listed here.</div>
  ${d.sellers.length?d.sellers.map((s,i)=>`<div class="sl-card ${s.official?'off':''}"><span class="sl-av">${s.official?'★':esc((s.name||'S')[0].toUpperCase())}</span><div class="sl-i"><b>${esc(s.name)}</b>${s.official?'<small class="sl-badge">OFFICIAL · TRUSTED</small>':`<small>Completed orders · ${fmt(s.orders)}</small>`}<small class="${s.available?'sl-on':'sl-low'}">${s.available?'● Available now':'● Low stock'}</small></div><button class="sl-wa" data-i="${i}">WhatsApp</button></div>`).join(''):'<div class="ac-card"><p class="muted">No official sellers are online yet. Please try again later or use Customer Support.</p></div>'}
  <p class="muted small" style="text-align:center;margin-top:10px">Recharges you receive from a seller show in Records → Cash.</p>`));
  $$('.sl-wa').forEach(b=>b.onclick=()=>openWA(d.sellers[+b.dataset.i]));
};

/* ---- Chips Store (v53): laid out like the reference screen. My Chips + Send + Records + Rules on top, four chip-pile packs below.
   Everything opens as a pop-up on the same screen. ---- */
const SV={d:null};
const chip=(c,x,y,r=15)=>`<g transform="translate(${x} ${y})"><ellipse cx="0" cy="${r*.34}" rx="${r}" ry="${r*.42}" fill="${c[1]}"/><ellipse cx="0" cy="0" rx="${r}" ry="${r*.42}" fill="${c[0]}"/><ellipse cx="0" cy="0" rx="${r*.72}" ry="${r*.28}" fill="none" stroke="#fff" stroke-width="1.6" stroke-dasharray="3.2 2.6" opacity=".9"/><ellipse cx="0" cy="0" rx="${r*.36}" ry="${r*.14}" fill="${c[1]}" opacity=".55"/></g>`;
const CRED=['#e5213f','#8f0e26'],CBLU=['#2f8fe6','#124a93'],CPUR=['#7a45d8','#3b1c88'],CGLD=['#ffc22e','#c27a08'];
const coin=(x,y,r=9)=>`<g transform="translate(${x} ${y})"><ellipse cx="0" cy="${r*.3}" rx="${r}" ry="${r*.46}" fill="#b86a06"/><ellipse cx="0" cy="0" rx="${r}" ry="${r*.46}" fill="#ffc933"/><ellipse cx="0" cy="0" rx="${r*.64}" ry="${r*.28}" fill="none" stroke="#e19410" stroke-width="1.5"/></g>`;
const pile=(k,n)=>{const rays=Array.from({length:12},(_,i)=>`<path d="M80 62 L${80+120*Math.cos((i*30-8)*Math.PI/180)} ${62+120*Math.sin((i*30-8)*Math.PI/180)} L${80+120*Math.cos((i*30+8)*Math.PI/180)} ${62+120*Math.sin((i*30+8)*Math.PI/180)}Z" fill="#fff" opacity=".10"/>`).join('');
  const stripes=Array.from({length:6},(_,i)=>`<path d="M${44+i*12.2} 62 v36 h6.4 v-36z" fill="${i%2?'#ff7a1a':'#2a1220'}" opacity="${i%2?.95:1}"/>`).join('');
  const extra=n>=1?chip(CRED,56,48,13)+chip(CGLD,100,47,12):'', extra2=n>=2?coin(40,104,8)+coin(122,104,8):'',extra3=n>=3?chip(CBLU,24,82,11)+chip(CPUR,136,84,11):'';
  return `<svg viewBox="6 22 148 100" class="cs-pile" role="img" aria-label="Chip pile ${k}" preserveAspectRatio="xMidYMid meet"><defs><radialGradient id="csg${n}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffd1ee" stop-opacity=".9"/><stop offset="1" stop-color="#ff4fb0" stop-opacity="0"/></radialGradient></defs>
  <circle cx="80" cy="62" r="64" fill="url(#csg${n})"/>${rays}
  <ellipse cx="80" cy="108" rx="52" ry="9" fill="#000" opacity=".28"/>
  <path d="M42 62 v36 a38 11 0 0 0 76 0 v-36z" fill="#1c0e1c"/>${stripes}<path d="M42 98 a38 11 0 0 0 76 0 v-6 a38 11 0 0 1 -76 0z" fill="#000" opacity=".25"/>
  <ellipse cx="80" cy="62" rx="38" ry="11" fill="#3b2540"/><ellipse cx="80" cy="62" rx="30" ry="8" fill="#241326"/>
  ${chip(CRED,70,52,22)}${chip(CGLD,96,48,15)}${chip(CRED,78,40,20)}${chip(CGLD,60,40,12)}${extra}
  ${chip(CRED,28,96,13)}${chip(CBLU,134,92,13)}${chip(CPUR,112,106,13)}${coin(60,108,9)}${coin(86,112,9)}${coin(28,108,8)}${extra2}${extra3}</svg>`};
const safe=`<svg viewBox="0 0 90 80" class="cs-safe" aria-hidden="true"><rect x="8" y="6" width="58" height="62" rx="8" fill="#9db0c8"/><rect x="13" y="11" width="48" height="52" rx="5" fill="#5a6b85"/><rect x="17" y="15" width="40" height="44" rx="4" fill="#2b2f45"/><circle cx="37" cy="37" r="12" fill="#b9c6da" stroke="#e8eef8" stroke-width="2"/><circle cx="37" cy="37" r="4" fill="#4a5870"/><path d="M37 25v6M37 43v6M25 37h6M43 37h6" stroke="#4a5870" stroke-width="2"/><ellipse cx="62" cy="64" rx="22" ry="8" fill="#ffc933"/><ellipse cx="54" cy="58" rx="12" ry="5" fill="#ffd95a"/><ellipse cx="70" cy="60" rx="10" ry="4" fill="#ffc933"/><path d="M52 44l8 -8 6 6-8 8z" fill="#2fcf63"/></svg>`;
const usd2=n=>(Math.ceil(n*100)/100).toFixed(2);
function csModal(html,cls=''){csClose();const m=document.createElement('div');m.className='cs-modal';m.id='cs-modal';m.innerHTML=`<div class="cs-box ${cls}" role="dialog" aria-modal="true"><button class="cs-x" aria-label="Close">✕</button>${html}</div>`;document.body.appendChild(m);
  m.addEventListener('click',e=>{if(e.target===m)csClose()});m.querySelector('.cs-x').onclick=csClose;return m}
function csClose(){const m=document.getElementById('cs-modal');if(m)m.remove()}
const csFresh=async(re)=>{try{SV.d=await api('/api/seller')}catch{}if(re)re()};

function csPay(o,d,re){
  const m=csModal(`<h3>Pay order #${o.id}</h3><p class="cs-p">Send exactly <b>${o.usdt} USDT</b> on the <b>TRC20 (TRON)</b> network to this address. Another network loses the money.</p>
   <div class="sl-addr"><span>${esc(d.address)}</span><button class="mini btn-outline" data-cp="${esc(d.address)}">COPY</button></div>
   <div class="sl-addr"><span>${o.usdt} USDT</span><button class="mini btn-outline" data-cp="${o.usdt}">COPY</button></div>
   <p class="cs-s">Quote valid until <b>${new Date(o.expires).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}</b>. After paying, paste the transaction ID (TXID). The owner checks it and adds ${fmt(o.vc+o.bonus)} VC to your chips, usually within a few minutes.</p>
   <input id="cs-tx" maxlength="64" autocomplete="off" placeholder="64-character transaction ID"><div class="form-error" id="cs-te" role="alert"></div><button class="btn-gold wide" id="cs-sub">I HAVE PAID · SUBMIT TXID</button>`);
  m.querySelectorAll('[data-cp]').forEach(b=>b.onclick=()=>copyText(b.dataset.cp,'Copied'));
  m.querySelector('#cs-sub').onclick=async e=>{const b=e.currentTarget,er=m.querySelector('#cs-te');er.textContent='';b.disabled=true;try{await api('/api/seller/order/txid',{id:o.id,txid:m.querySelector('#cs-tx').value.trim()},crypto.randomUUID());toast('TXID sent. The owner will check your payment and add your chips.');csClose();csFresh(re)}catch(x){er.textContent=x.message;b.disabled=false}};
}
function csBuy(qty,d,re){
  const units=Math.ceil(qty/d.rate*100)/100,bonus=Math.floor(qty*d.bonus/100);
  const m=csModal(`<h3>Buy ${fmt(qty)} chips</h3><div class="sl-quote"><div><small>YOU PAY</small><b>${usd2(units)} USDT</b></div><div><small>YOU GET</small><b>${fmt(qty+bonus)} VC</b><em>+${fmt(bonus)} bonus</em></div></div>
   <p class="cs-s">1 VC = Rs 1 · rate Rs ${d.rate} per USDT · USDT (TRC20). You get ${d.bonus}% extra chips on every purchase.</p><div class="form-error" id="cs-be" role="alert"></div><button class="btn-gold wide" id="cs-go">CREATE ORDER</button>`);
  m.querySelector('#cs-go').onclick=async e=>{const b=e.currentTarget,er=m.querySelector('#cs-be');er.textContent='';b.disabled=true;try{await api('/api/seller/order',{vc:qty},crypto.randomUUID());SV.d=await api('/api/seller');const o=SV.d.history.find(x=>x.status==='awaiting');re&&re();if(o)csPay(o,SV.d,re);else csClose()}catch(x){er.textContent=x.message;b.disabled=false}};
}
function csSend(d,re){
  const m=csModal(`<h3>Send chips to a player</h3><p class="cs-p">My chips: <b>${fmt(d.stock)} VC</b>. Send only after you have been paid. Sent chips cannot be taken back.</p>
   <input id="sn-id" inputmode="numeric" maxlength="9" placeholder="Player's game ID"><div id="sn-who" class="sl-who"></div>
   <input id="sn-amt" inputmode="numeric" maxlength="8" placeholder="Amount, e.g. 5000"><div class="wl-chips">${[1000,2000,5000,10000,20000].map(v=>`<button type="button" class="wl-chip" data-sa="${v}">${short(v)}</button>`).join('')}</div>
   <div class="form-error" id="sn-err" role="alert"></div><button class="btn-gold wide" id="sn-go" ${d.active?'':'disabled'}>${d.active?'SEND CHIPS':'SELLER ACCOUNT OFF'}</button>`);
  let who=null,t;const I=s=>m.querySelector(s);
  const look=async()=>{const v=I('#sn-id').value.replace(/\D/g,''),w=I('#sn-who');who=null;if(v.length<4){w.textContent='';return}try{const r=await api('/api/seller/lookup?uid='+v);who=r;w.innerHTML='Sending to <b>'+esc(r.name)+'</b> (ID '+r.uid+')';w.className='sl-who ok'}catch(x){w.textContent=x.message;w.className='sl-who bad'}};
  I('#sn-id').oninput=()=>{clearTimeout(t);t=setTimeout(look,350)};
  m.querySelectorAll('[data-sa]').forEach(b=>b.onclick=()=>{I('#sn-amt').value=b.dataset.sa});
  I('#sn-go').onclick=async e=>{const b=e.currentTarget,er=I('#sn-err');er.textContent='';const uid=Number(I('#sn-id').value.replace(/\D/g,'')),amount=Number(I('#sn-amt').value.replace(/\D/g,''));
    if(!who){er.textContent='Enter a valid player ID.';return}if(!(amount>=100)){er.textContent='Enter an amount (100 or more).';return}
    if(!confirm('Send '+fmt(amount)+' VC to '+who.name+' (ID '+who.uid+')? This cannot be undone.'))return;
    b.disabled=true;try{await api('/api/seller/send',{uid,amount},crypto.randomUUID());toast(fmt(amount)+' VC sent to '+who.name);csClose();csFresh(re)}catch(x){er.textContent=x.message;b.disabled=false}};
}
function csRecords(d,re){
  const orders=d.history.length?d.history.slice(0,15).map(o=>{const [t,c]=OSTAT[o.status]||[o.status,'off'];return `<div class="wl-req"><div><b>${fmt(o.vc)} VC · ${o.usdt} USDT</b><small>${when(o.created)}${o.note?' · '+esc(o.note):''}</small></div>${o.status==='awaiting'?`<button class="mini btn-gold" data-pay="${o.id}">PAY</button>`:`<span class="st ${c}">${t}</span>`}</div>`}).join(''):'<p class="muted">No purchases yet.</p>';
  const sends=d.sends.length?d.sends.slice(0,30).map(s=>`<div class="wl-req"><div><b>${fmt(s.amount)} VC → ${esc(s.name)}</b><small>ID ${s.uid} · ${when(s.created)}</small></div></div>`).join(''):'<p class="muted">Nothing sent yet.</p>';
  const m=csModal(`<h3>Records</h3><div class="rf2-mtabs"><button data-rt="o" class="on">Purchases</button><button data-rt="s">Sent</button></div><div class="cs-list" id="cs-rl">${orders}</div>`);
  const wire=()=>m.querySelectorAll('[data-pay]').forEach(b=>b.onclick=()=>{const o=d.history.find(x=>x.id===+b.dataset.pay);if(o)csPay(o,d,re)});wire();
  m.querySelectorAll('[data-rt]').forEach(b=>b.onclick=()=>{m.querySelectorAll('[data-rt]').forEach(x=>x.classList.toggle('on',x===b));m.querySelector('#cs-rl').innerHTML=b.dataset.rt==='o'?orders:sends;wire()});
}
function csRules(d){csModal(`<h3>Rules</h3><ol class="cs-rules"><li>1 VC = Rs 1. Pick a pack and pay in USDT on the TRC20 network.</li><li>You get <b>${d.bonus}% extra</b> chips on every purchase.</li><li>After paying, paste the TXID. The owner checks the payment and adds the chips to <b>My Chips</b>.</li><li>Use <b>Send</b> to give chips to a player by game ID. Send only after you have been paid; sent chips cannot be taken back.</li><li>Every purchase and every send is listed in <b>Records</b>.</li><li>Never share your password. The owner can switch a seller account off at any time.</li></ol>`)}

window.rfStoreBody=A=>`<div class="cs" id="sl-store"><p class="cs-load">Loading…</p></div>`;
window.rfStoreWire=async(A,re)=>{
  const box=document.getElementById('sl-store');if(!box)return;
  let d;try{d=await api('/api/seller')}catch(x){box.innerHTML='<p class="cs-load">'+esc(x.message)+'</p>';return}
  SV.d=d;if(!d.seller){box.innerHTML='<p class="cs-load">You are not an approved chips seller.</p>';return}
  const awaiting=d.history.filter(o=>o.status==='awaiting');
  const rerender=()=>PAGES.agent(document.getElementById('page-screen'));
  box.innerHTML=`<div class="cs-top"><div class="cs-bar">${safe}<span class="cs-l">My Chips</span><b>Rs ${fmt(d.stock)}</b></div><button class="cs-send" id="cs-send">Send</button><span class="cs-sp"></span><button class="cs-pill" id="cs-rec">Records <i>&gt;</i></button><button class="cs-pill" id="cs-rul">Rules <i>&gt;</i></button></div>
   <p class="cs-note"><span>* ${d.bonus}% extra chips</span> on every purchase${d.active?'':' · <b style="color:#ff9aae">your seller account is switched off</b>'}${awaiting.length?` · <a href="#" id="cs-open" class="cs-pay">Pay order #${awaiting[0].id}</a>`:''}</p>
   <div class="cs-grid">${d.packs.map((v,i)=>`<button class="cs-card" data-pk="${v}" ${d.active?'':'disabled'}>${pile(v,i)}<span class="cs-price">Rs${fmt(v)}</span></button>`).join('')}</div>`;
  document.getElementById('cs-send').onclick=()=>csSend(d,rerender);
  document.getElementById('cs-rec').onclick=()=>csRecords(d,rerender);
  document.getElementById('cs-rul').onclick=()=>csRules(d);
  const op=document.getElementById('cs-open');if(op)op.onclick=e=>{e.preventDefault();csPay(awaiting[0],d,rerender)};
  box.querySelectorAll('[data-pk]').forEach(b=>b.onclick=()=>{if(awaiting.length){csPay(awaiting[0],d,rerender);return}csBuy(+b.dataset.pk,d,rerender)});
};
/* the old console address now opens the Chips Store tab */
PAGES.seller=async sc=>{window.rfSetTab&&window.rfSetTab('store');await PAGES.agent(sc)};

/* ---- entry points ---- */
const baseWallet=PAGES.wallet;
PAGES.wallet=async sc=>{
  await baseWallet(sc);
  try{const slot=sc.querySelector('#sl-slot');if(!slot)return;
    const s=await api('/api/seller');if(!s.seller)return;
    slot.innerHTML='<button type="button" class="dp-console" id="sl-console">MY SELLER CONSOLE ›</button>';
    $('#sl-console').onclick=()=>{window.rfSetTab&&window.rfSetTab('store');go('agent')}}catch{}
};
/* ---- cash records: deposits and withdrawals together ---- */
const cashRows=rows=>rows.length?rows.map(r=>{const [t,c]=STATUS[r.status]||(r.status==='review'?['UNDER REVIEW','pending']:[r.status,'off']);const dep=r.kind==='deposit';
  return `<div class="cash-card"><div class="cash-top"><b class="${dep?'dp':'wd'}">${dep?(r.source==='seller'?'Recharge · Seller':'Recharge'):(r.source==='commission'?'Commission withdraw':'Withdraw')}</b><span class="st ${c}">${t}</span></div><div class="cash-amt">${dep?'+':'−'}${fmt(r.amount)} <small>VC</small></div><div class="cash-meta"><span>Order No. ${esc(r.ref)}</span><span>${when(r.created)}</span>${r.method?`<span>${esc(r.method)}</span>`:''}${r.name?`<span>${esc(r.name)}${r.number?' · '+esc(r.number):''}</span>`:''}${r.note?`<span class="cash-note">${esc(r.note)}</span>`:''}</div>${r.cancel?`<button class="btn-outline mini" data-cancel="${r.id}">CANCEL REQUEST</button>`:''}</div>`}).join(''):'<div class="ac-card"><p class="muted">Nothing here yet.</p></div>';
window.cashRows=cashRows;
})();
