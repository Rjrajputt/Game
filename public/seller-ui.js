'use strict';
/* v46 player side: Official Chips Seller list, seller console (buy chips with USDT, send chips by ID), cash records */
(()=>{
const X=window.pgx,{GFX,PAGES,api,frame,paint,go,render,when,short,esc,fmt,$,$$,copyText,STATUS,toast,loadMe}=X;const openExternal=(...a)=>window.openExternal(...a);
const usd=n=>(Math.ceil(n*100)/100).toFixed(2);
const OSTAT={awaiting:['SUBMIT TXID','pending'],checking:['CHECKING','pending'],review:['OWNER IS CHECKING','pending'],paid:['DONE','ok'],rejected:['REJECTED','bad'],expired:['EXPIRED','off']};
const waText=()=>'Hello, I would like to buy chips.\nName: '+X.me.name+'\nGame ID: '+X.me.uid+'\nPlease share your rate.';
const waLink=(s)=>'https://wa.me/'+s.whatsapp+'?text='+encodeURIComponent(waText());
const openWA=s=>{const u=waLink(s);if(!openExternal(u,'Send this WhatsApp message to +'+s.whatsapp+':\n'+waText())){copyText('+'+s.whatsapp,'Seller number copied. Open WhatsApp and message them.')}};

/* ---- Official Chips Seller list ---- */
PAGES.sellers=async sc=>{
  const d=await api('/api/sellers');await loadMe();
  paint(sc,frame('Official Chips Seller','Recharge with approved sellers',`<div class="sl-hero">${GFX.shop}<div><b>Recharge your chips</b><span>Pick a seller, message them on WhatsApp, pay, and the chips arrive in your game ID.</span></div></div><div class="sl-note">Message a seller on WhatsApp, agree the price, pay them, and they send the chips straight to your game ID <b>${X.me.uid}</b>. Only trust sellers listed here.</div>
  ${d.sellers.length?d.sellers.map((s,i)=>`<div class="sl-card ${s.official?'off':''}"><span class="sl-av">${s.official?'★':esc((s.name||'S')[0].toUpperCase())}</span><div class="sl-i"><b>${esc(s.name)}</b>${s.official?'<small class="sl-badge">OFFICIAL · TRUSTED</small>':`<small>Completed orders · ${fmt(s.orders)}</small>`}<small class="${s.available?'sl-on':'sl-low'}">${s.available?'● Available now':'● Low stock'}</small></div><button class="sl-wa" data-i="${i}">WhatsApp</button></div>`).join(''):'<div class="ac-card"><p class="muted">No official sellers are online yet. Please try again later or use Customer Support.</p></div>'}
  <p class="muted small" style="text-align:center;margin-top:10px">Recharges you receive from a seller show in Records → Cash.</p>`));
  $$('.sl-wa').forEach(b=>b.onclick=()=>openWA(d.sellers[+b.dataset.i]));
};

/* ---- seller console ---- */
let sv={pack:10000,order:null,uid:'',amt:0,who:null};
PAGES.seller=async sc=>{
  const d=await api('/api/seller');if(!d.seller){paint(sc,frame('Seller','',`<div class="ac-card"><p>You are not an approved chips seller.</p></div>`));return}
  const qty=sv.pack,units=Math.ceil(qty/d.rate*100)/100,bonus=Math.floor(qty*d.bonus/100);
  const open=d.history.filter(o=>o.status==='awaiting');
  const buy=`<section class="ac-card"><h3>BUY CHIPS WITH USDT (TRC20)</h3><div class="sl-g">${GFX.coins}</div><p class="wl-info">1 VC = Rs 1. Today's rate: <b>Rs ${d.rate} per 1 USDT</b>. You get a <b>${d.bonus}% bonus</b> on every purchase.</p>
  <div class="amt-grid">${d.packs.map(v=>`<button class="amt ${v===qty?'on':''}" data-pk="${v}">${fmt(v)}</button>`).join('')}</div>
  <label>OR TYPE AN AMOUNT (VC)<input id="sl-q" inputmode="numeric" maxlength="8" placeholder="${fmt(d.min)} – ${fmt(d.max)}" value="${d.packs.includes(qty)?'':qty}"></label>
  <div class="sl-quote"><div><small>YOU PAY</small><b>${usd(units)} USDT</b></div><div><small>YOU GET</small><b>${fmt(qty+bonus)} VC</b><em>+${fmt(bonus)} bonus</em></div></div>
  <div class="form-error" id="sl-err" role="alert"></div><button class="btn-gold wide" id="sl-go" ${d.active?'':'disabled'}>${d.active?'CREATE ORDER':'SELLER ACCOUNT OFF'}</button></section>`;
  const openCards=open.map(o=>`<section class="ac-card sl-open"><h3>PAY THIS ORDER · #${o.id}</h3>
   <p class="wl-info">Send exactly <b>${o.usdt} USDT</b> on the <b>TRC20 (TRON)</b> network to this address. Sending on another network loses the money.</p>
   <div class="sl-addr"><span>${esc(d.address)}</span><button class="mini btn-outline" data-cp="${esc(d.address)}">COPY</button></div>
   <div class="sl-addr"><span>${o.usdt} USDT</span><button class="mini btn-outline" data-cp="${o.usdt}">COPY</button></div>
   <p class="muted small">Quote valid until <b>${new Date(o.expires).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}</b>. After paying, paste the transaction ID (TXID) here. The owner checks your payment and adds the chips to your stock, usually within a few minutes.</p>
   <label>TXID<input class="sl-tx" data-oid="${o.id}" maxlength="64" autocomplete="off" placeholder="64-character transaction ID"></label><div class="form-error sl-te" data-eid="${o.id}"></div><button class="btn-gold wide sl-sub" data-oid="${o.id}">I HAVE PAID · SUBMIT TXID</button></section>`).join('');
  const send=`<section class="ac-card"><h3>SEND CHIPS TO A PLAYER</h3><p class="wl-info">Stock: <b>${fmt(d.stock)} VC</b>. Send only after you have been paid. Sent chips cannot be taken back.</p>
  <label>PLAYER ID<input id="sn-id" inputmode="numeric" maxlength="9" placeholder="Player's game ID" value="${esc(sv.uid)}"></label><div id="sn-who" class="sl-who"></div>
  <label>AMOUNT (VC)<input id="sn-amt" inputmode="numeric" maxlength="8" placeholder="e.g. 5000" value="${sv.amt||''}"></label><div class="wl-chips">${[1000,2000,5000,10000,20000].map(v=>`<button type="button" class="wl-chip" data-sa="${v}">${short(v)}</button>`).join('')}</div>
  <div class="form-error" id="sn-err" role="alert"></div><button class="btn-gold wide" id="sn-go" ${d.active?'':'disabled'}>SEND CHIPS</button></section>`;
  const hist=`<section class="ac-card"><h3>RECENT ORDERS</h3>${d.history.length?d.history.slice(0,8).map(o=>{const [t,c]=OSTAT[o.status]||[o.status,'off'];return `<div class="wl-req"><div><b>${fmt(o.vc)} VC · ${o.usdt} USDT</b><small>${when(o.created)}${o.note?' · '+esc(o.note):''}</small></div><span class="st ${c}">${t}</span></div>`}).join(''):'<p class="muted">No purchases yet.</p>'}</section>
  <section class="ac-card"><h3>CHIPS YOU SENT</h3>${d.sends.length?d.sends.slice(0,20).map(s=>`<div class="wl-req"><div><b>${fmt(s.amount)} VC → ${esc(s.name)}</b><small>ID ${s.uid} · ${when(s.created)}</small></div></div>`).join(''):'<p class="muted">Nothing sent yet.</p>'}</section>`;
  paint(sc,frame('Chips Seller',`STOCK ${fmt(d.stock)} VC`,`${d.active?'':'<div class="wl-info" style="border-color:#ff5d7a">Your seller account is switched off by the owner.</div>'}<div class="sl-stock"><div class="sl-g">${GFX.shop}</div><small>YOUR CHIPS STOCK</small><b>${fmt(d.stock)}</b><span>VC ready to send</span></div>${openCards}${send}${buy}${hist}`));
  $$('[data-pk]').forEach(b=>b.onclick=()=>{sv.pack=+b.dataset.pk;render()});
  $('#sl-q').oninput=e=>{const v=Number(e.target.value.replace(/\D/g,''));if(v){sv.pack=v;const u=Math.ceil(v/d.rate*100)/100,bo=Math.floor(v*d.bonus/100);$('.sl-quote').innerHTML=`<div><small>YOU PAY</small><b>${usd(u)} USDT</b></div><div><small>YOU GET</small><b>${fmt(v+bo)} VC</b><em>+${fmt(bo)} bonus</em></div>`;$$('[data-pk]').forEach(x=>x.classList.remove('on'))}};
  $('#sl-go').onclick=async e=>{const b=e.currentTarget,er=$('#sl-err');er.textContent='';b.disabled=true;try{await api('/api/seller/order',{vc:sv.pack},crypto.randomUUID());toast('Order created. Pay it below.');render()}catch(x){er.textContent=x.message;b.disabled=false}};
  $$('[data-cp]').forEach(b=>b.onclick=()=>copyText(b.dataset.cp,'Copied'));
  $$('.sl-sub').forEach(b=>b.onclick=async()=>{const id=+b.dataset.oid,tx=$('.sl-tx[data-oid="'+id+'"]').value.trim(),er=$('.sl-te[data-eid="'+id+'"]');er.textContent='';b.disabled=true;
    try{const r=await api('/api/seller/order/txid',{id,txid:tx},crypto.randomUUID());toast('TXID sent. The owner will check your payment and add your chips.');render()}catch(x){er.textContent=x.message;b.disabled=false}});
  const look=async()=>{const v=$('#sn-id').value.replace(/\D/g,'');sv.uid=v;const w=$('#sn-who');sv.who=null;if(v.length<4){w.textContent='';return}try{const r=await api('/api/seller/lookup?uid='+v);sv.who=r;w.innerHTML='Sending to <b>'+esc(r.name)+'</b> (ID '+r.uid+')';w.className='sl-who ok'}catch(x){w.textContent=x.message;w.className='sl-who bad'}};
  let t;$('#sn-id').oninput=()=>{clearTimeout(t);t=setTimeout(look,350)};if(sv.uid)look();
  $('#sn-amt').oninput=e=>{sv.amt=Number(e.target.value.replace(/\D/g,''))||0};
  $$('[data-sa]').forEach(b=>b.onclick=()=>{sv.amt=+b.dataset.sa;$('#sn-amt').value=sv.amt});
  $('#sn-go').onclick=async e=>{const b=e.currentTarget,er=$('#sn-err');er.textContent='';const uid=Number(sv.uid),amount=Number(String($('#sn-amt').value).replace(/\D/g,''));
    if(!sv.who){er.textContent='Enter a valid player ID.';return}if(!(amount>=100)){er.textContent='Enter an amount (100 or more).';return}
    if(!confirm('Send '+fmt(amount)+' VC to '+sv.who.name+' (ID '+sv.who.uid+')? This cannot be undone.'))return;
    b.disabled=true;try{await api('/api/seller/send',{uid,amount},crypto.randomUUID());toast(fmt(amount)+' VC sent to '+sv.who.name);sv.amt=0;sv.uid='';sv.who=null;render()}catch(x){er.textContent=x.message;b.disabled=false}};
};

/* ---- entry points ---- */
const entry=(d,s)=>`<section class="cwd-card sl-entry"><div class="cwd-g">${GFX.shop}</div><small>Official Chips Seller</small><p>Buy chips with a bonus from approved sellers. They send them straight to your game ID.</p><button class="cwd-go gold" id="sl-open">CHOOSE A SELLER</button>${s?'<button class="cwd-go ghostgo" id="sl-console">MY SELLER CONSOLE</button>':''}</section>`;
const baseWallet=PAGES.wallet;
PAGES.wallet=async sc=>{
  await baseWallet(sc);
  try{const sel=sc.querySelector('.wl-tabs');if(!sel||sc.querySelector('.sl-entry'))return;const on=sc.querySelector('.wl-tabs .on');if(!on||on.dataset.tab!=='deposit')return;
    const s=await api('/api/seller');const h=document.createElement('div');h.innerHTML=`<div class="cwd cwd-top">${entry(null,s.seller)}</div>`;sel.after(h.firstElementChild);
    $('#sl-open').onclick=()=>go('sellers');const c=$('#sl-console');if(c)c.onclick=()=>go('seller')}catch{}
};
window.rfStoreBody=A=>`<div class="rf2-panel rf2-soft rf2-store" id="sl-store"><div class="sl-g">${GFX.shop}</div><h4>Chips Store</h4><p>Loading…</p></div>`;
window.rfStoreWire=async(A,re)=>{
  const box=document.getElementById('sl-store');if(!box)return;
  try{const d=await api('/api/seller');
    box.innerHTML=`<div class="sl-g">${GFX.shop}</div><h4>Chips Store</h4><div class="rf2-stock"><small>YOUR STOCK</small><b>${fmt(d.stock)} VC</b></div><p>Buy chips with USDT and send them to players by ID. You get <b>${d.bonus}% extra</b> on every purchase.${d.active?'':'<br><b style="color:#ff9aae">Your seller account is switched off by the owner.</b>'}</p><button class="rf2-big" id="sl-c2">OPEN MY SELLER CONSOLE</button>`;
    const a=document.getElementById('sl-c2');if(a)a.onclick=()=>go('seller')}catch{}
};

/* ---- cash records: deposits and withdrawals together ---- */
const cashRows=rows=>rows.length?rows.map(r=>{const [t,c]=STATUS[r.status]||(r.status==='review'?['UNDER REVIEW','pending']:[r.status,'off']);const dep=r.kind==='deposit';
  return `<div class="cash-card"><div class="cash-top"><b class="${dep?'dp':'wd'}">${dep?(r.source==='seller'?'Recharge · Seller':'Recharge'):(r.source==='commission'?'Commission withdraw':'Withdraw')}</b><span class="st ${c}">${t}</span></div><div class="cash-amt">${dep?'+':'−'}${fmt(r.amount)} <small>VC</small></div><div class="cash-meta"><span>Order No. ${esc(r.ref)}</span><span>${when(r.created)}</span>${r.method?`<span>${esc(r.method)}</span>`:''}${r.name?`<span>${esc(r.name)}${r.number?' · '+esc(r.number):''}</span>`:''}${r.note?`<span class="cash-note">${esc(r.note)}</span>`:''}</div>${r.cancel?`<button class="btn-outline mini" data-cancel="${r.id}">CANCEL REQUEST</button>`:''}</div>`}).join(''):'<div class="ac-card"><p class="muted">Nothing here yet.</p></div>';
window.cashRows=cashRows;
})();
