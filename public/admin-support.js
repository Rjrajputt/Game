'use strict';
/* Control Room: Support inbox (chat with players, photo checks, account removal) and Safety settings. */
const SUP={filter:'open',list:[],unread:0,last:-1,open:0,timer:0,pendingFile:null};
const QUICK=[
 ['Thanks — checking now','Thank you, we are checking this now and will reply here shortly.'],
 ['Need clearer photo','The photo is not clear enough. Please send it again in good light: the whole ID card must be visible and the text readable.'],
 ['Need selfie with card','Please also send a photo of yourself holding the same ID card next to your face. Your face and the card text must both be readable.'],
 ['Verified ✔','Your identity check is complete. ✔'],
 ['Do not share passwords','For your safety, never share your password or transaction password with anyone, including us.']
];
function beep(){try{const a=new (window.AudioContext||window.webkitAudioContext)(),o=a.createOscillator(),g=a.createGain();o.type='sine';o.frequency.value=880;g.gain.setValueAtTime(.0001,a.currentTime);g.gain.exponentialRampToValueAtTime(.18,a.currentTime+.02);g.gain.exponentialRampToValueAtTime(.0001,a.currentTime+.4);o.connect(g);g.connect(a.destination);o.start();o.stop(a.currentTime+.42);setTimeout(()=>a.close(),700)}catch{}}
function paintSupBadge(n){const b=$('#nav [data-tab=support]');if(!b)return;let i=b.querySelector('.badge');if(!n){i&&i.remove()}else{if(!i){i=document.createElement('em');i.className='badge';b.appendChild(i)}i.textContent=n}
  const base='Velvet Royale · Control Room';document.title=(n+(S.pending||0)>0?'('+(n+(S.pending||0))+') ':'')+base}
async function pollSupport(){
  if(!S.me||document.hidden&&false)return;
  try{const d=await api('/api/admin/support/unread');
    if(SUP.last>=0&&d.count>SUP.last){toast('💬 New support message',false);beep()}
    SUP.last=d.count;SUP.unread=d.count;paintSupBadge(d.count);
    if(S.tab==='support'&&!SUP.open)loadSupport()}catch{}
}
setInterval(()=>{if(S.me)pollSupport()},7000);

/* ---------- image helpers: shrink phone photos in the browser before upload ---------- */
function shrinkImage(file){return new Promise((res,rej)=>{
  if(!/^image\//.test(file.type))return rej(Error('Choose a photo (JPG or PNG).'));
  const fr=new FileReader();
  fr.onerror=()=>rej(Error('Could not read this photo.'));
  fr.onload=()=>{const img=new Image();
    img.onload=()=>{const k=Math.min(1,1600/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);c.getContext('2d').drawImage(img,0,0,c.width,c.height);c.toBlob(b=>b?res(b):rej(Error('Could not read this photo.')),'image/jpeg',.86)};
    img.onerror=()=>rej(Error('Could not read this photo.'));img.src=fr.result};
  fr.readAsDataURL(file)})}
async function uploadPhoto(file){const blob=await shrinkImage(file);
  const r=await fetch('/secure/upload',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'image/jpeg','X-Velvet-Client':'pilot'},body:blob});
  let d={};try{d=await r.json()}catch{}if(!r.ok)throw Error(d.error||'Upload failed');return d.id}
const photoHtml=id=>`<img class="sp-img" data-zoom="${esc(id)}" src="/secure/support/${esc(id)}" alt="Photo sent in chat" loading="lazy">`;
function zoom(id){dialog(`<img src="/secure/support/${esc(id)}" alt="Photo" style="width:100%;border-radius:12px;display:block"><div class="acts"><a class="btn ghost" href="/secure/support/${esc(id)}" target="_blank" rel="noopener">Open full size</a><button class="btn gold" data-no>Close</button></div>`)}

/* ---------- inbox ---------- */
async function loadSupport(){
  const el=$('#sup-list');if(!el)return;
  try{const d=await api('/api/admin/support?status='+SUP.filter);SUP.list=d.threads;SUP.unread=d.unread;paintSupBadge(d.unread);
    el.innerHTML=d.threads.map(t=>`<button class="sup-row ${t.unread?'unread':''}" data-id="${t.id}"><i>${t.icon}</i><span><b>${esc(t.label)}</b><small>${esc(t.name||'Player')} · ID ${t.uid} · ${esc(t.phone)}</small><em>${esc(t.last)}</em></span><span class="sup-meta"><small>${ago(t.updated)}</small>${t.unread?`<u class="badge">${t.unread}</u>`:''}${t.status==='resolved'?'<s class="tag">SOLVED</s>':''}</span></button>`).join('')||'<div class="empty">No conversations here yet.<br><small>When a player contacts support it appears here with a red badge, a sound and a message on screen.</small></div>';
    $$('#sup-list .sup-row').forEach(b=>b.onclick=()=>openThread(+b.dataset.id))}
  catch(x){el.innerHTML='<div class="empty">'+esc(x.message)+'</div>'}
}
function renderSupport(){
  const el=$('#tab-support');if(!el.dataset.built){el.dataset.built=1;
    el.innerHTML=`<div class="panel"><h3>SUPPORT INBOX</h3><div class="chips" id="sup-f" style="margin-bottom:10px"><button class="chip on" data-s="open">Open</button><button class="chip" data-s="resolved">Solved</button><button class="chip" data-s="all">All</button></div><div id="sup-list" class="sup-list"></div></div>`;
    $$('#sup-f .chip').forEach(b=>b.onclick=()=>{SUP.filter=b.dataset.s;$$('#sup-f .chip').forEach(x=>x.classList.toggle('on',x===b));loadSupport()})}
  loadSupport();
}
function msgHtml(m){const who=m.sender==='user'?'them':m.sender==='admin'?'me':'sys';return `<div class="sp-m ${who}" data-id="${m.id}">${m.body?`<p>${esc(m.body)}</p>`:''}${m.file?photoHtml(m.file):''}<small>${m.sender==='system'?'System':m.sender==='admin'?'You':'Player'} · ${when(m.created)}</small></div>`}
async function openThread(id){
  SUP.open=id;SUP.pendingFile=null;let d;
  try{d=await api('/api/admin/support/thread/'+id)}catch(e){toast(e.message,true);SUP.open=0;return}
  const u=d.user,t=d.thread;
  $('#sheet').innerHTML=`<div class="sheet-head"><div class="av">${esc(String((u.name||'P')[0]).toUpperCase())}</div><div><h3>${esc(t.label)}</h3><small class="muted">${esc(u.name)} · ID ${u.uid} · ${esc(u.phone)}</small></div><button class="x" id="sp-x" aria-label="Close">✕</button></div>
  <div class="sec sp-user"><div class="chips"><span class="tag ${u.verified?'':'bad'}">${u.verified?'EMAIL VERIFIED':'EMAIL NOT VERIFIED'}</span><span class="tag ${u.hasTx?'':'bad'}">${u.hasTx?'TX PASSWORD SET':'NO TX PASSWORD'}</span>${u.suspended?'<span class="tag bad">SUSPENDED</span>':''}<span class="lvl lv${Math.min(10,u.level)}">LV ${u.level}</span></div>
    <div class="sp-kv"><span>Balance</span><b>${fmt(u.balance)} VC</b><span>ID card (CNIC)</span><b>${u.cnic?esc(u.cnic):'— not linked —'}</b></div>
    ${u.accounts.length?u.accounts.map(a=>`<div class="sp-acc"><span><b>${esc(a.method)}${a.bank?' · '+esc(a.bank):''}</b><small>${esc(a.title)} · ${esc(a.number)} · linked ${ago(a.created)}</small></span><button class="btn ghost sm" data-rm="${a.id}">Remove…</button></div>`).join(''):'<small class="muted">No linked payout accounts.</small>'}
    <div class="sp-tools"><button class="btn ghost sm" id="sp-verify" ${u.verified?'disabled':''}>Verify email manually</button><button class="btn ghost sm" id="sp-unlock">Unlock login</button><button class="btn ghost sm" id="sp-cnic" ${u.cnic&&!u.accounts.length?'':'disabled'}>Release ID card</button></div></div>
  <div class="sp-chat" id="sp-chat">${d.messages.map(msgHtml).join('')}</div>
  <div class="sp-quick">${QUICK.map((q,i)=>`<button class="chip" data-q="${i}">${esc(q[0])}</button>`).join('')}</div>
  <div class="sp-compose"><div id="sp-att" class="sp-att hidden"></div><textarea id="sp-text" rows="2" maxlength="1500" placeholder="Write a reply…"></textarea><div class="sp-row"><label class="btn ghost sm sp-file">📷 Photo<input type="file" id="sp-file" accept="image/*" hidden></label><button class="btn ghost sm" id="sp-solve">${t.status==='open'?'✔ Mark solved':'Reopen'}</button><button class="btn gold" id="sp-send">Send</button></div></div>`;
  $('#drawer').classList.remove('hidden');const chat=$('#sp-chat');chat.scrollTop=chat.scrollHeight;
  let lastId=d.messages.length?d.messages[d.messages.length-1].id:0;
  const close=()=>{SUP.open=0;clearInterval(SUP.timer);closeDrawer();loadSupport();pollSupport()};
  $('#sp-x').onclick=close;$('#drawer').onclick=e=>{if(e.target===$('#drawer'))close()};
  chat.onclick=e=>{const z=e.target.closest('[data-zoom]');if(z)zoom(z.dataset.zoom)};
  clearInterval(SUP.timer);SUP.timer=setInterval(async()=>{
    if($('#drawer').classList.contains('hidden')||SUP.open!==id){clearInterval(SUP.timer);SUP.open=0;return}
    try{const n=await api('/api/admin/support/thread/'+id+'?after='+lastId);if(n.messages.length){const stick=chat.scrollHeight-chat.scrollTop-chat.clientHeight<80;chat.insertAdjacentHTML('beforeend',n.messages.map(msgHtml).join(''));lastId=n.messages[n.messages.length-1].id;if(stick)chat.scrollTop=chat.scrollHeight;if(n.messages.some(m=>m.sender==='user'))beep()}}catch{}},3500);
  $$('.sp-quick [data-q]').forEach(b=>b.onclick=()=>{const t=$('#sp-text');t.value=(t.value?t.value+'\n':'')+QUICK[+b.dataset.q][1];t.focus()});
  $('#sp-file').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;const att=$('#sp-att');att.classList.remove('hidden');att.textContent='Uploading…';try{SUP.pendingFile=await uploadPhoto(f);att.innerHTML=photoHtml(SUP.pendingFile)+'<button class="btn ghost sm" id="sp-noatt">Remove</button>';$('#sp-noatt').onclick=()=>{SUP.pendingFile=null;att.classList.add('hidden')}}catch(x){att.classList.add('hidden');toast(x.message,true)}};
  $('#sp-send').onclick=async()=>{const text=$('#sp-text').value.trim();if(!text&&!SUP.pendingFile){toast('Write a reply or add a photo',true);return}const b=$('#sp-send');b.disabled=true;
    try{await api('/api/admin/support/reply',{threadId:id,text,fileId:SUP.pendingFile||undefined});$('#sp-text').value='';SUP.pendingFile=null;$('#sp-att').classList.add('hidden');const n=await api('/api/admin/support/thread/'+id+'?after='+lastId);chat.insertAdjacentHTML('beforeend',n.messages.map(msgHtml).join(''));if(n.messages.length)lastId=n.messages[n.messages.length-1].id;chat.scrollTop=chat.scrollHeight}
    catch(x){toast(x.message,true)}finally{b.disabled=false}};
  $('#sp-solve').onclick=async()=>{try{await api('/api/admin/support/status',{threadId:id,status:t.status==='open'?'resolved':'open'});toast(t.status==='open'?'Marked solved':'Reopened');close()}catch(x){toast(x.message,true)}};
  $$('[data-rm]').forEach(b=>b.onclick=async()=>{const a=u.accounts.find(x=>x.id===+b.dataset.rm);
    const v=await dialog(`<h3>Remove linked account?</h3><div class="muted">Only after you checked the ID card photos and the selfie.<br><b>${esc(a.method)} · ${esc(a.number)}</b></div><form><label>REASON (REQUIRED)<input name="reason" maxlength="200" placeholder="e.g. ID verified by selfie check"></label><label class="sp-chk"><input type="checkbox" name="rel" value="1"> Also release the ID card (so a new account can be linked)</label></form><div class="acts"><button class="btn ghost" data-no>Cancel</button><button class="btn danger" data-yes>Remove</button></div>`);
    if(!v)return;try{const r=await api('/api/admin/account/remove',{accountId:a.id,reason:String(v.reason||'').trim(),releaseCnic:v.rel==='1',threadId:id});toast(r.released?'Account removed · ID card released':'Account removed');openThread(id)}catch(x){toast(x.message,true)}});
  $('#sp-verify').onclick=async()=>{const v=await dialog(`<h3>Mark email as verified?</h3><div class="muted">Use this only when the player cannot receive the email code and you confirmed their identity.</div><form><label>REASON<input name="reason" maxlength="200"></label></form><div class="acts"><button class="btn ghost" data-no>Cancel</button><button class="btn gold" data-yes>Verify</button></div>`);if(!v)return;try{await api('/api/admin/verify-manual',{userId:u.id,reason:String(v.reason||'').trim()});toast('Email marked verified');openThread(id)}catch(x){toast(x.message,true)}};
  $('#sp-unlock').onclick=async()=>{try{await api('/api/admin/unlock-login',{userId:u.id});toast('Login and transaction-password locks cleared')}catch(x){toast(x.message,true)}};
  $('#sp-cnic').onclick=async()=>{const v=await dialog(`<h3>Release ID card?</h3><div class="muted">Frees the card number so it can be linked to a new game account. No payout accounts are linked now.</div><form><label>REASON<input name="reason" maxlength="200"></label></form><div class="acts"><button class="btn ghost" data-no>Cancel</button><button class="btn gold" data-yes>Release</button></div>`);if(!v)return;try{await api('/api/admin/cnic-release',{userId:u.id,reason:String(v.reason||'').trim()});toast('ID card released');openThread(id)}catch(x){toast(x.message,true)}};
}

/* ---------- Safety tab ---------- */
async function renderSafety(){
  const el=$('#tab-safety');let s;try{s=await api('/api/admin/safety')}catch(x){el.innerHTML='<div class="empty">'+esc(x.message)+'</div>';return}
  if(el.dataset.built&&document.activeElement&&el.contains(document.activeElement))return;el.dataset.built=1;
  const prov=s.provider||'brevo';
  el.innerHTML=`<div class="panel"><h3>EMAIL VERIFICATION · FREE</h3>
  <p class="muted">Status: ${s.configured?`<span class="tag">ON</span> sending from <b>${esc(s.from)}</b> (${s.provider==='gmail'?'Gmail':'Brevo'}) · ${s.verified} of ${s.players} players verified`:'<span class="tag bad">OFF</span> no email sender connected — players are not asked to verify, and nobody can reset a password by email'}</p>
  <form id="sf-form" autocomplete="off">
  <label>FREE SENDER<select id="sf-prov"><option value="brevo" ${prov==='brevo'?'selected':''}>Brevo — 300 emails/day free (recommended first try)</option><option value="gmail" ${prov==='gmail'?'selected':''}>Gmail — your own Gmail address, about 500/day free</option></select></label>
  <div id="sf-help"></div>
  <label>SENDER EMAIL ADDRESS<input id="sf-from" type="email" autocomplete="off" placeholder="you@gmail.com" value="${esc(s.from||'')}"></label>
  <label>SENDER NAME (SHOWN TO PLAYERS)<input id="sf-name" maxlength="40" value="${esc(s.name||'Velvet Royale')}"></label>
  <label><span id="sf-keylabel">API KEY</span> ${s.hasKey?'(leave empty to keep the saved one)':''}<input id="sf-key" type="password" autocomplete="new-password" placeholder="${s.hasKey?'••••••••••  saved':''}"></label>
  <input id="sf-mode" type="hidden" value="strict"><p class="muted">Email is checked ONCE, when a player registers: a pop-up asks for the 6-digit code and the game stays closed until it is entered. Players who registered before this rule, and everyone after verifying, are never asked again (not for playing, linking an account or withdrawing).</p>
  <label>WAITING PERIOD FOR A NEWLY LINKED PAYOUT ACCOUNT (HOURS, 0 = OFF)<input id="sf-hold" type="number" min="0" max="720" value="${s.holdHours}"></label>
  <div class="err" id="sf-err"></div><div class="acts" style="justify-content:flex-start;gap:10px"><button class="btn gold" id="sf-save">Save</button>${s.configured?'<button type="button" class="btn danger" id="sf-clear">Switch email off</button>':''}</div></form>
  ${s.configured?`<div class="sec" style="margin-top:14px"><h4>SEND A TEST EMAIL (DO THIS FIRST)</h4><div class="row"><input id="sf-to" type="email" placeholder="your own email address" style="flex:1"><button class="btn gold" id="sf-test">Send test</button></div><div id="sf-res" class="muted small" style="margin-top:8px"></div></div>`:'<p class="muted small" style="margin-top:12px">After you save, a “Send test email” box appears. Always test before you switch players on.</p>'}
  <p class="muted small" style="margin-top:12px">Honest limits: this proves the player owns the email address, not the phone number (phone verification comes later). Throw-away inbox sites are blocked, and Gmail dots/“+tags” count as one address. Codes sometimes land in Spam. The host must allow outgoing connections (Brevo: HTTPS; Gmail: port 465).</p></div>
  <div class="panel" style="margin-top:14px"><h3>PLAYER TOOLS</h3><input id="pt-q" type="search" placeholder="Search email, name or ID…"><div id="pt-res" class="plist" style="margin-top:10px"></div></div>
  <div class="panel" style="margin-top:14px"><h3>ROUND LOOKUP</h3><p class="muted">A player quotes a round ID (shown in Bet History and the Results page). Paste the first 8 characters or the whole ID.</p><div style="display:flex;gap:8px"><input id="rl-q" placeholder="e.g. 3fa85f64" autocomplete="off"><button class="btn" id="rl-go" type="button">LOOK UP</button></div><div id="rl-res" style="margin-top:10px"></div></div>
  <div class="panel" style="margin-top:14px;border-color:#a33a4a"><h3>FRESH START · BEFORE GOING PUBLIC</h3><p class="muted">Removes <b>every player</b> and everything that belongs to them: accounts, emails, passwords, transaction passwords, linked payout accounts, ID-card numbers, balances, bet history, deposit/withdraw requests, referral commissions, support chats and photos, and the Winners list. <b>Kept:</b> all games, your admin account, and every admin setting (email sender, payment details, limits). This cannot be undone — stop here if you want a backup first (copy the <code>data</code> folder).</p><div class="acts" style="justify-content:flex-start"><button class="btn danger" id="fs-go">Delete all players…</button></div></div>`;
  const help=()=>{const p=$('#sf-prov').value;
    $('#sf-keylabel').textContent=p==='gmail'?'GMAIL APP PASSWORD (16 LETTERS)':'BREVO API KEY (STARTS WITH xkeysib-)';
    $('#sf-help').innerHTML=p==='gmail'
     ?`<ol class="steps"><li>Use a Gmail account only for the game (e.g. velvetroyale.support@gmail.com). Turn on <b>2-Step Verification</b> in Google → Security.</li><li>Open <b>myaccount.google.com/apppasswords</b>, create an app password named “Velvet”, copy the 16 letters.</li><li>Paste your Gmail address as sender and the 16 letters as the key below. Save, then send a test.</li></ol>`
     :`<ol class="steps"><li>Create a free account at <b>brevo.com</b> (no card). Confirm your email.</li><li>In Brevo open <b>Senders, Domains &amp; Dedicated IPs → Senders</b>, add your email as a sender and confirm the email Brevo sends you.</li><li>Open <b>SMTP &amp; API → API Keys → Generate a new API key</b> (not the SMTP key). Copy it.</li><li>Paste the sender email and the key below. Save, then send a test.</li></ol>`};
  $('#sf-prov').onchange=help;help();
  $('#sf-save').onclick=async e=>{e.preventDefault();const b=e.currentTarget;b.disabled=true;$('#sf-err').textContent='';try{const body={mode:$('#sf-mode').value,holdHours:Number($('#sf-hold').value),provider:$('#sf-prov').value,from:$('#sf-from').value.trim(),name:$('#sf-name').value.trim()};const k=$('#sf-key').value.trim();if(k)body.key=k;await api('/api/admin/safety',body);toast('Saved. Now send a test email.');el.dataset.built='';renderSafety()}catch(x){$('#sf-err').textContent=x.message}finally{b.disabled=false}};
  if($('#sf-clear'))$('#sf-clear').onclick=async()=>{const ok=await confirmDlg('Switch email off?','Players will no longer be asked to verify and password reset by email stops. Existing verified flags stay.','SWITCH OFF','danger');if(!ok)return;try{await api('/api/admin/safety',{clearMail:true});el.dataset.built='';renderSafety()}catch(x){toast(x.message,true)}};
  if($('#sf-test'))$('#sf-test').onclick=async e=>{const b=e.currentTarget,r=$('#sf-res');b.disabled=true;r.textContent='Sending…';try{const d=await api('/api/admin/safety/test',{to:$('#sf-to').value.trim()});r.innerHTML=d.ok?'✅ Sent. Open that inbox (and the Spam folder). If it arrived, email verification will work.':'❌ '+esc(d.error)}catch(x){r.textContent='❌ '+x.message}finally{b.disabled=false}};
  $('#rl-go').onclick=async()=>{const r=$('#rl-res');r.textContent='Searching…';try{const d=await api('/api/admin/round?q='+encodeURIComponent($('#rl-q').value.trim()));
    const L=d.rounds.map(x=>`<div class="plist-row" style="display:block;padding:8px 0;border-top:1px solid #35286b"><b>${esc(x.gameName)}</b> · ${esc(x.status)} · bet ${x.bet} → payout ${x.payout}<br><small class="muted">UID ${esc(x.uid)} · ${esc(x.name||'')} · ${esc(x.phone||'')} · ${new Date(x.created).toLocaleString()}<br>ID ${esc(x.id)}</small><pre style="white-space:pre-wrap;font-size:11px;margin:6px 0 0;color:#cdbfee">${esc(JSON.stringify(x.state,(k,v)=>k==='deck'?undefined:v))}</pre></div>`).join('')+d.live.map(x=>`<div style="padding:8px 0;border-top:1px solid #35286b"><b>${esc(x.game)}</b> table round #${x.no} · ${esc(x.status)}<br><small class="muted">ID ${esc(x.id)}</small><pre style="white-space:pre-wrap;font-size:11px;margin:6px 0 0;color:#cdbfee">${esc(x.result||'')}</pre></div>`).join('');
    r.innerHTML=L||'<p class="muted">No round found with that ID.</p>'}catch(e){r.textContent=e.message}};
  $('#fs-go').onclick=async()=>{const v=await dialog(`<h3>Delete ALL players?</h3><p class="muted">This permanently removes every player and all their records. Games and admin settings stay.</p><form autocomplete="off"><label>YOUR ADMIN PASSWORD<input name="password" type="password" autocomplete="current-password"></label><label>TYPE <b>DELETE ALL PLAYERS</b><input name="phrase" autocomplete="off"></label></form><div class="acts"><button class="btn ghost" data-no>Cancel</button><button class="btn danger" data-yes>Delete everything</button></div>`);if(!v)return;try{const d=await api('/api/admin/wipe-players',{password:v.password,phrase:v.phrase});toast('Fresh start done · '+d.players+' players removed');setTimeout(()=>location.reload(),900)}catch(x){toast(x.message,true)}};
  let t;$('#pt-q').oninput=e=>{clearTimeout(t);t=setTimeout(async()=>{const q=e.target.value.trim();if(!q){$('#pt-res').innerHTML='';return}try{const d=await api('/api/admin/players?q='+encodeURIComponent(q));
    $('#pt-res').innerHTML=d.players.slice(0,8).map(p=>`<div class="sp-acc"><span><b>${esc(p.name)}</b><small>ID ${p.uid} · ${esc(p.phone)}</small></span><span><button class="btn ghost sm" data-pv="${p.id}">Verify</button> <button class="btn ghost sm" data-pu="${p.id}">Unlock</button></span></div>`).join('')||'<div class="empty">No player found.</div>';
    $$('[data-pv]').forEach(b=>b.onclick=async()=>{const v=await dialog(`<h3>Mark email verified?</h3><form><label>REASON<input name="reason" maxlength="200"></label></form><div class="acts"><button class="btn ghost" data-no>Cancel</button><button class="btn gold" data-yes>Verify</button></div>`);if(!v)return;try{await api('/api/admin/verify-manual',{userId:+b.dataset.pv,reason:String(v.reason||'').trim()});toast('Verified')}catch(x){toast(x.message,true)}});
    $$('[data-pu]').forEach(b=>b.onclick=async()=>{try{await api('/api/admin/unlock-login',{userId:+b.dataset.pu});toast('Unlocked')}catch(x){toast(x.message,true)}})}catch(x){toast(x.message,true)}},250)};
}
