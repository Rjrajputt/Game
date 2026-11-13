'use strict';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>Number(n||0).toLocaleString();
const GAMES={dragon:'Dragon’s Vault',safari:'Savannah Gold',tiger:'Tiger’s Fortune',buffalo:'Thunder Buffalo',forest:'Enchanted Forest',egypt:'Pharaoh’s Treasure',kemet:'Crowns of Kemet',climber:'Rock Climber',blackjack:'Velvet Blackjack',trio:'Trio Royale',chicken:'Chicken Crossing',plinko:'Prism Plinko',crash:'Skybound',mines:'Gem Mines', tower:'Sky Tower', hilo:'Hi-Lo Cards', dice:'Lucky Dice', limbo:'Star Limbo', coin:'Royal Coin', wheel:'Fortune Wheel', keno:'Lucky Keno', scratch:'Golden Scratch', fruit:'Fruit Frenzy',patti:'Teen Patti Classic',muflis:'Muflis Patti',jokerpatti:'Joker Patti',redblack:'Red vs Black',war:'Card War',jhandi:'Jhandi Munda',horse:'Royal Derby',rally:'Rally Wheel',andar:'Andar Bahar',baccarat:'Baccarat',sicbo:'Sic Bo',poker:'Royal Poker',roulette:'Royal Roulette',dragontiger:'Dragon vs Tiger',updown:'7 Up Down'};
const TITLES={staff:['TEAM','Staff accounts'],sellers:['CHIPS','Sellers & USDT'],mine:['MY ACCOUNT','Password & sign out'],dash:['OVERVIEW','Dashboard'],players:['ACCOUNTS','Players'],requests:['WALLET','Deposits & withdrawals'],agents:['REFERRALS','Refer & Earn commission'],grant:['VC','Grant VC'],levels:['PROGRESSION','Levels'],activity:['ACCOUNTABILITY','Activity'],settings:['SYSTEM','Settings'],tools:['OPERATIONS','Tools: health, backups, reports'],support:['HELP DESK','Support inbox'],safety:['PROTECTION','Safety & verification']};
const S={pending:0,tab:'dash',data:null,players:[],q:'',sort:'new',filter:'all',metric:'rounds',timer:0,audit:'all',lastOK:0};
const rid=()=>{const b=new Uint8Array(16);crypto.getRandomValues(b);return [...b].map(x=>x.toString(16).padStart(2,'0')).join('')};
async function api(path,body){
  const res=await fetch(path,{method:body?'POST':'GET',credentials:'same-origin',headers:body?{'Content-Type':'application/json','X-Velvet-Client':'pilot','X-Request-ID':rid()}:{},body:body?JSON.stringify(body):undefined});
  let data={};try{data=await res.json()}catch{}
  if(res.status===401&&S.me){location.reload()}
  if(!res.ok){const e=Error(data.error||'Request failed');e.status=res.status;throw e}return data;
}
function toast(text,bad){const t=$('#toast');t.textContent=text;t.className='on'+(bad?' bad':'');clearTimeout(toast.t);toast.t=setTimeout(()=>t.className='',3400)}
const ago=t=>{if(!t)return 'never';const s=Math.max(0,(Date.now()-t)/1000);if(s<60)return 'just now';if(s<3600)return Math.floor(s/60)+' min ago';if(s<86400)return Math.floor(s/3600)+' h ago';return Math.floor(s/86400)+' d ago'};
const when=t=>new Date(t).toLocaleString(undefined,{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
const copy=async(text,msg)=>{try{await navigator.clipboard.writeText(text);toast(msg||'Copied')}catch{toast(text)}};
const lvlChip=(l,name)=>`<span class="lvl lv${Math.min(10,l)}">LV ${l}${name?' · '+esc(name):''}</span>`;
const initial=p=>esc(String((p.name||'P').trim()[0]||'P').toUpperCase());
const grantedFor=(levels,g)=>{let l=1;for(const x of levels.slice(1)){if(g>=x.need)l=x.level;else break}return l};

/* ---------- dialog & drawer ---------- */
function dialog(html){return new Promise(res=>{$('#dlg').innerHTML=html;$('#dialog').classList.remove('hidden');const done=v=>{$('#dialog').classList.add('hidden');res(v)};
  $('#dlg').querySelector('[data-no]')?.addEventListener('click',()=>done(null));$('#dialog').onclick=e=>{if(e.target===$('#dialog'))done(null)};
  $('#dlg').querySelector('[data-yes]')?.addEventListener('click',()=>{const f=$('#dlg').querySelector('form');const vals={};if(f)new FormData(f).forEach((v,k)=>vals[k]=v);done(vals)});
  window.onDlg&&window.onDlg();$('#dlg').querySelector('input,textarea')?.focus()})}
const confirmDlg=(title,body,ok='CONFIRM',cls='gold')=>dialog(`<h3>${esc(title)}</h3><div class="muted">${body}</div><div class="acts"><button class="btn ghost" data-no>Cancel</button><button class="btn ${cls}" data-yes>${esc(ok)}</button></div>`);
const closeDrawer=()=>{$('#drawer').classList.add('hidden');$('#sheet').innerHTML=''};
$('#drawer').onclick=e=>{if(e.target===$('#drawer'))closeDrawer()};
document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeDrawer();$('#dialog').classList.add('hidden')}});

/* ---------- login ---------- */
async function enter(u){
  if(u.role!=='admin'&&u.role!=='staff')throw Error('This account is a player account. Sign in with the administrator or staff account.');
  S.me=u;S.staff=u.role==='staff';document.body.classList.toggle('is-staff',S.staff);
  if(S.staff){const h=await api('/api/admin/staff-home');S.perms=h.perms}
  buildNav();$('#login').classList.add('hidden');$('#shell').classList.remove('hidden');await refresh(true);go(location.hash.slice(1)||'dash');
  clearInterval(S.timer);S.timer=setInterval(()=>{if($('#auto').checked&&!document.hidden)refresh().catch(()=>{})},15000);
}
$('#login-form').onsubmit=async e=>{e.preventDefault();const b=$('#login-btn');b.disabled=true;$('#login-err').textContent='';
  try{const d=await api('/api/login',{phone:$('#a-phone').value,password:$('#a-pass').value});$('#a-pass').value='';await enter(d.user)}catch(x){$('#login-err').textContent=x.message;if(S.me)await api('/api/logout',{}).catch(()=>{})}finally{b.disabled=false}};
$('#logout').onclick=async()=>{try{await api('/api/logout',{})}catch{}location.reload()};

/* ---------- navigation ---------- */
function go(tab){if(!TITLES[tab]||!tabOK(tab))tab='dash';S.tab=tab;location.hash=tab;
  $$('#nav button').forEach(b=>b.classList.toggle('on',b.dataset.tab===tab));$$('.tab').forEach(t=>t.classList.toggle('hidden',t.id!=='tab-'+tab));
  $('#crumb').textContent=TITLES[tab][0];$('#title').textContent=TITLES[tab][1];showHelp(tab);renderTab();scrollTo({top:0})}
$('#nav').onclick=e=>{const b=e.target.closest('button');if(b)go(b.dataset.tab)};
$('#refresh').onclick=()=>refresh(true).then(()=>toast('Updated')).catch(e=>toast(e.message,true));
async function refresh(force){
  const tz=-new Date().getTimezoneOffset();
  if(S.staff){S.data=await api('/api/admin/staff-home');S.lastOK=Date.now();
    $('#live-text').textContent='Live · '+new Date().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit',second:'2-digit'});
    if(S.perms.view_requests){try{const q=await api('/api/admin/requests');S.pending=q.pending;S.rq=q.requests;paintBadge()}catch{}}
    if(S.perms.support)pollSupport();
    if(S.tab==='players'&&!force)await loadPlayers(true);
    renderTab(force);return}
  S.data=await api('/api/admin/overview?tz='+tz);S.lastOK=Date.now();
  $('#maint-banner').classList.toggle('hidden',!S.data.maintenance);
  $('#live-text').textContent='Live · '+new Date().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit',second:'2-digit'});
  try{const q=await api('/api/admin/requests');S.pending=q.pending;S.rq=q.requests;paintBadge()}catch{}pollSupport();
  if(S.tab==='players'&&!force)await loadPlayers(true);
  if(S.me&&$('#shell').classList.contains('hidden')===false)renderTab(force);
}
function renderTab(){({staff:renderStaff,sellers:renderSellers,mine:renderMine,dash:S.staff?renderHome:renderDashPlus,players:renderPlayers,requests:renderRequests,agents:renderAgents,grant:renderGrant,levels:renderLevels,activity:renderActivity,settings:renderSettings,tools:renderTools,support:renderSupport,safety:renderSafety}[S.tab])()}

/* ---------- dashboard ---------- */
function countUp(el,to){const from=Number(el.dataset.v||0);el.dataset.v=to;if(from===to){el.textContent=fmt(to);return}const t0=performance.now();const f=now=>{const k=Math.min(1,(now-t0)/700),e=1-Math.pow(1-k,3);el.textContent=fmt(Math.round(from+(to-from)*e));if(k<1)requestAnimationFrame(f)};requestAnimationFrame(f)}
function chartSVG(){
  const d=S.data.daily,m=S.metric;const W=600,H=190,pad=26,bw=m==='money'?18:34;
  const series=m==='money'?[['wagered','#9b7bff'],['paid','#ffc83c']]:[[m,m==='rounds'?'#7be3ff':m==='joined'?'#2fdc8a':'#ff8ad0']];
  const max=Math.max(3,...d.flatMap(x=>series.map(s=>x[s[0]])));const gap=(W-pad*2)/d.length;
  let g='';for(let i=0;i<=3;i++){const y=H-24-(H-50)*i/3;g+=`<line x1="${pad}" x2="${W-6}" y1="${y}" y2="${y}" stroke="#35275f" stroke-dasharray="3 5"/><text x="2" y="${y+3}">${fmt(Math.round(max*i/3))}</text>`}
  d.forEach((x,i)=>{const cx=pad+gap*i+gap/2;series.forEach((s,k)=>{const v=x[s[0]],h=Math.max(2,(H-50)*v/max),off=series.length>1?(k?3:-bw-3):-bw/2;
    g+=`<rect class="bar" x="${cx+off}" y="${H-24-h}" width="${bw}" height="${h}" rx="5" fill="${s[1]}"><title>${x.day} · ${s[0]}: ${fmt(v)}</title></rect>`});
    g+=`<text x="${cx}" y="${H-8}" text-anchor="middle">${x.day.slice(5)}</text>`});
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Last 7 days">${g}</svg>`;
}
function renderDash(){
  const d=S.data,el=$('#tab-dash');const rtp=d.wagered?d.paid/d.wagered*100:0;
  if(!el.dataset.built){el.dataset.built=1;el.innerHTML=`<div class="kpis" id="kpis"></div><div class="panel" style="margin-top:14px"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><div><b>Maintenance mode</b><div class="muted small">Pause new rounds; active rounds can still finish.</div></div><label class="switch"><input type="checkbox" id="maint-sw"><i></i><span id="maint-lbl"></span></label></div></div>
  <div class="grid2"><div class="panel"><h3>LAST 7 DAYS <span class="chips" id="metrics"></span></h3><div id="chart"></div><div class="legend" id="legend"></div></div><div class="panel"><h3>TOP BALANCES</h3><div class="feed" id="top"></div></div></div>
  <div class="grid2"><div class="panel"><h3>GAMES · PLAYER RETURN</h3><div class="rows" id="games"></div><p class="muted small" style="margin:10px 0 0">Return = paid ÷ wagered. Small samples swing wildly; judge after thousands of rounds.</p></div><div class="panel"><h3>PLAYERS BY LEVEL</h3><div class="rows" id="dist"></div></div></div>
  <div class="panel" style="margin-top:14px"><h3>LIVE ROUNDS <small class="muted">latest 15</small></h3><div class="feed" id="recent"></div></div>`;
  $('#maint-sw').onchange=async e=>{const want=e.target.checked;e.target.checked=!want;const ok=await confirmDlg(want?'Pause new rounds?':'Resume new rounds?',want?'New bets will be rejected until you resume. Existing rounds can still finish.':'Players can start new rounds again.',want?'PAUSE':'RESUME',want?'danger':'ok');if(!ok)return;
    try{await api('/api/admin/maintenance',{enabled:want});toast(want?'New rounds paused':'New rounds resumed');await refresh(true)}catch(x){toast(x.message,true)}}}
  const K=[['PLAYERS',d.players,'#9b7bff','Registered accounts'],['ACTIVE 24H',d.active24,'#2fdc8a','Played a round today'],['VC IN WALLETS',d.coins,'#ffc83c','Balances held by players'],['ROUNDS',d.rounds,'#7be3ff','All time'],['WAGERED',d.wagered,'#ff8ad0','VC staked'],['PAID OUT',d.paid,'#ff7b6b',rtp.toFixed(1)+'% returned'],['ADMIN GRANTS',d.grants,'#fff3a8',d.grantCount+' grants']];
  const kp=$('#kpis');if(kp.children.length!==K.length)kp.innerHTML=K.map((k,i)=>`<div class="kpi" style="--c:${k[2]}"><span>${k[0]}</span><strong data-i="${i}">0</strong><small></small></div>`).join('');
  K.forEach((k,i)=>{const c=kp.children[i];countUp(c.querySelector('strong'),k[1]);c.querySelector('small').textContent=k[3]});
  $('#maint-sw').checked=d.maintenance;$('#maint-lbl').textContent=d.maintenance?'PAUSED':'OPEN';
  $('#metrics').innerHTML=[['rounds','Rounds'],['money','Wagered / Paid'],['active','Active'],['joined','New players']].map(m=>`<button class="chip ${S.metric===m[0]?'on':''}" data-m="${m[0]}">${m[1]}</button>`).join('');
  $$('#metrics button').forEach(b=>b.onclick=()=>{S.metric=b.dataset.m;renderDash()});
  $('#chart').innerHTML=chartSVG();$('#legend').innerHTML=S.metric==='money'?'<span><i style="background:#9b7bff"></i>Wagered</span><span><i style="background:#ffc83c"></i>Paid</span>':'';
  $('#top').innerHTML=d.top.map(p=>`<div><span>${esc(p.name)} <small>ID ${p.uid}</small></span><b>${fmt(p.balance)}</b></div>`).join('')||'<div class="empty">No players yet.</div>';
  const mx=Math.max(1,...d.perGame.map(g=>g.rounds));
  $('#games').innerHTML=d.perGame.map(g=>`<div class="hrow"><span>${esc(GAMES[g.game]||g.game)}</span><div class="hbar" title="${fmt(g.rounds)} rounds"><i style="width:${g.rounds/mx*100}%"></i></div><b>${g.wagered?(g.paid/g.wagered*100).toFixed(0)+'%':'—'}</b></div>`).join('')||'<div class="empty">No rounds yet.</div>';
  const tot=Math.max(1,d.players);$('#dist').innerHTML=d.levels.map(l=>`<div class="hrow"><span>${lvlChip(l.level)}</span><div class="hbar"><i style="width:${(d.levelDist[l.level]||0)/tot*100}%"></i></div><b>${d.levelDist[l.level]||0}</b></div>`).join('');
  $('#recent').innerHTML=d.recent.map(r=>{const net=r.payout-r.bet;return `<div><span>${esc(r.name)} <small>ID ${r.uid} · ${esc(GAMES[r.game]||r.game)} · ${ago(r.created)}</small></span><b class="${r.status==='active'?'':net>0?'plus':net<0?'minus':''}">${r.status==='active'?'playing…':(net>0?'+':'')+fmt(net)}</b></div>`}).join('')||'<div class="empty">No rounds yet.</div>';
}

/* ---------- players ---------- */
async function loadPlayers(keep){const d=await api('/api/admin/players?q='+encodeURIComponent(S.q));S.players=d.players;if(S.tab==='players')drawPlayers()}
function renderPlayers(){
  const el=$('#tab-players');if(!el.dataset.built){el.dataset.built=1;el.innerHTML=`<div class="toolbar"><input id="pq" type="search" placeholder="Search name, email or user ID…" aria-label="Search players"><select id="psort"><option value="new">Newest</option><option value="bal">Highest balance</option><option value="lvl">Highest level</option><option value="seen">Recently played</option></select><select id="pfilter"><option value="all">All players</option><option value="active">Active accounts</option><option value="susp">Suspended</option><option value="zero">Zero balance</option></select></div><div class="plist" id="plist"></div><p class="muted small">Showing up to 500 accounts. Phone numbers are not verified in this pilot.</p>`;
    let t;$('#pq').oninput=e=>{clearTimeout(t);t=setTimeout(()=>{S.q=e.target.value.trim();loadPlayers().catch(x=>toast(x.message,true))},250)};
    $('#psort').onchange=e=>{S.sort=e.target.value;drawPlayers()};$('#pfilter').onchange=e=>{S.filter=e.target.value;drawPlayers()};}
  loadPlayers().catch(x=>toast(x.message,true));
}
function drawPlayers(){
  let L=[...S.players];if(S.filter==='active')L=L.filter(p=>!p.suspended);if(S.filter==='susp')L=L.filter(p=>p.suspended);if(S.filter==='zero')L=L.filter(p=>p.balance===0);
  const cmp={new:(a,b)=>b.created-a.created,bal:(a,b)=>b.balance-a.balance,lvl:(a,b)=>b.level-a.level||b.granted-a.granted,seen:(a,b)=>(b.lastPlayed||0)-(a.lastPlayed||0)}[S.sort];L.sort(cmp);
  $('#plist').innerHTML=L.map(p=>`<button class="prow" data-id="${p.id}"><span class="av lv${Math.min(10,p.level)}">${initial(p)}</span><span class="pn"><b>${esc(p.name)} ${p.suspended?'<span class="tag bad">SUSPENDED</span>':''}</b><small>ID ${p.uid} · ${esc(p.phone)} · played ${ago(p.lastPlayed)}</small></span><span class="pr"><b>${fmt(p.balance)}</b>${lvlChip(p.level)}</span></button>`).join('')||'<div class="empty">No players match.</div>';
  $$('#plist .prow').forEach(b=>b.onclick=()=>openPlayer(+b.dataset.id));
}

/* ---------- player drawer ---------- */
async function openPlayer(id,tab='rounds'){
  let d;try{d=await api('/api/admin/player/'+id)}catch(e){toast(e.message,true);return}
  const u=d.user,lv=S.data.levels;const net=d.stats.paid-d.stats.wagered;
  $('#drawer').classList.remove('hidden');
  $('#sheet').innerHTML=`<div class="sheet-head"><span class="av lv${Math.min(10,u.level)}">${initial(u)}</span><div><h3>${esc(u.name)}</h3><div class="muted small">USER ID <b style="color:var(--gold)">${u.uid}</b> · ${esc(u.phone)}</div><div style="margin-top:5px">${lvlChip(u.level,u.levelName)} ${u.suspended?'<span class="tag bad">SUSPENDED</span>':'<span class="tag">ACTIVE</span>'}</div></div><button class="x" id="dx" aria-label="Close">×</button></div>
  <div class="mini-kpis"><div><small>BALANCE</small><b style="color:var(--gold)">${fmt(u.balance)}</b></div><div><small>ROUNDS</small><b>${fmt(d.stats.rounds)}</b></div><div><small>PLAYER NET</small><b class="${net>=0?'plus':'minus'}">${net>0?'+':''}${fmt(net)}</b></div></div>
  <div class="sec"><h4>LEVEL PROGRESS</h4><div class="muted small">Admin-granted total: <b>${fmt(u.granted)}</b>${u.levelNext?` · next level at ${fmt(u.levelNext)}`:' · max level'}</div><div class="bar-lvl lv${Math.min(10,u.level)}"><i style="width:${Math.round(u.levelProgress*100)}%"></i></div></div>
  <div class="sec"><h4>GRANT VC</h4><div id="g-mount"></div></div>
  <div class="sec"><h4>ACCOUNT ACTIONS</h4><div class="row"><button class="btn ${u.suspended?'ok':'danger'}" id="d-susp">${u.suspended?'Restore account':'Suspend account'}</button><button class="btn ghost" id="d-pw">Reset password</button><button class="btn ghost" id="d-tx">Reset transaction password</button></div><div class="muted small" style="margin-top:8px">Stored commission: <b>${fmt(u.commission)}</b> VC · Bonus/commission VC: <b>${fmt(u.free_vc)}</b> · Wager target: <b>${fmt(u.wager_target)}</b>${u.referrer?' · invited by an agent':''}</div><div class="row" style="margin-top:8px"><button class="btn ghost sm" id="d-cuid">Copy user ID</button><button class="btn ghost sm" id="d-cph">Copy phone</button></div></div>
  <div class="sec" id="d-refsec"><h4>REFER &amp; EARN ACCOUNT</h4><div class="muted small" id="d-refinfo">Loading…</div><div class="row" style="margin-top:8px"><button class="btn danger" id="d-refdel" disabled>Delete Refer &amp; Earn account</button></div></div>
  <div class="sec"><div class="chips" style="margin-bottom:10px"><button class="chip ${tab==='rounds'?'on':''}" data-t="rounds">Rounds</button><button class="chip ${tab==='ledger'?'on':''}" data-t="ledger">VC ledger</button></div><div class="scroll">${tab==='rounds'
   ?`<table><tr><th>GAME</th><th>BET</th><th>RETURN</th><th>WHEN</th></tr>${d.rounds.map(r=>`<tr><td>${esc(GAMES[r.game]||r.game)}<br><small class="muted">${esc(r.status)}</small></td><td>${fmt(r.bet)}</td><td class="${r.payout>r.bet?'plus':''}">${fmt(r.payout)}</td><td>${when(r.created)}</td></tr>`).join('')||'<tr><td colspan="4" class="empty">No rounds.</td></tr>'}</table>`
   :`<table><tr><th>TYPE</th><th>CHANGE</th><th>BALANCE</th><th>WHEN</th></tr>${d.ledger.map(l=>`<tr><td>${esc(l.kind.replaceAll('_',' '))}${l.reason?`<br><small class="muted">${esc(l.reason)}</small>`:''}</td><td class="${l.delta>0?'plus':'minus'}">${l.delta>0?'+':''}${fmt(l.delta)}</td><td>${fmt(l.balance)}</td><td>${when(l.created)}</td></tr>`).join('')}</table>`}</div></div>`;
  $('#dx').onclick=closeDrawer;$$('#sheet [data-t]').forEach(b=>b.onclick=()=>openPlayer(id,b.dataset.t));
  $('#d-cuid').onclick=()=>copy(String(u.uid),'User ID copied');$('#d-cph').onclick=()=>copy(u.phone,'Copied');
  if(!S.staff)grantUI($('#g-mount'),u,()=>openPlayer(id,tab));
  $('#d-susp').onclick=async()=>{const v=await dialog(`<h3>${u.suspended?'Restore':'Suspend'} ${esc(u.name)}?</h3><p class="muted">${u.suspended?'The player can sign in again.':'Active sessions end immediately. Saved rounds remain in the database.'}</p><form><label>REASON<input name="reason" minlength="5" maxlength="200" required placeholder="e.g. Duplicate account"></label></form><div class="acts"><button class="btn ghost" data-no>Cancel</button><button class="btn ${u.suspended?'ok':'danger'}" data-yes>${u.suspended?'RESTORE':'SUSPEND'}</button></div>`);if(!v)return;
    try{await api('/api/admin/suspend',{userId:u.id,suspended:!u.suspended,reason:v.reason||''});toast(u.suspended?'Account restored':'Account suspended');await loadPlayers();openPlayer(id,tab)}catch(x){toast(x.message,true)}};
  $('#d-tx').onclick=async()=>{const v=await dialog(`<h3>Reset transaction password?</h3><p class="muted">The player will have to set a new transaction password before the next withdrawal. Only do this after you are sure the real owner asks for it.</p><form><label>REASON<input name="reason" minlength="5" maxlength="200" required value="Player forgot transaction password"></label></form><div class="acts"><button class="btn ghost" data-no>Cancel</button><button class="btn gold" data-yes>RESET</button></div>`);if(!v)return;
    try{await api('/api/admin/txpw-reset',{userId:u.id,reason:v.reason});toast('Transaction password cleared')}catch(x){toast(x.message,true)}};
  $('#d-pw').onclick=async()=>{const tmp=tempPassword();const v=await dialog(`<h3>Reset password</h3><p class="muted">Sets a temporary password and signs the player out everywhere. Send it to the player privately; they can change it in My Account.</p><form><label>TEMPORARY PASSWORD<input name="password" value="${tmp}" minlength="10" maxlength="128" required></label><label>REASON<input name="reason" minlength="5" maxlength="200" required value="Player forgot password"></label></form><div class="acts"><button class="btn ghost" data-no>Cancel</button><button class="btn gold" data-yes>RESET</button></div>`);if(!v)return;
    try{await api('/api/admin/reset-password',{userId:u.id,password:v.password,reason:v.reason});await dialog(`<h3>Password reset ✔</h3><p class="muted">Temporary password for <b>${esc(u.name)}</b> (ID ${u.uid}):</p><div class="addr"><span>${esc(v.password)}</span></div><div class="acts"><button class="btn ghost" data-no>Close</button><button class="btn gold" data-yes>COPY</button></div>`).then(r=>{if(r)copy(v.password,'Password copied')})}catch(x){toast(x.message,true)}};
  if(S.staff){const r=$('#d-refsec');if(r)r.remove()}else{
    api('/api/admin/refer-account/'+u.uid).then(f=>{const has=f.joined||f.mobile;
      $('#d-refinfo').innerHTML=has?`Account: <b>${f.joined?'created':'not created'}</b> · verified number: <b>${f.mobile?esc(f.mobile)+(f.verified?' ✓':' (not verified)'):'none'}</b><br>Invited players: <b>${fmt(f.team)}</b> · stored commission: <b>${fmt(f.commission)}</b> VC${f.pendingWithdrawals?` · <span style="color:#ff9d9d">${f.pendingWithdrawals} commission withdrawal(s) waiting</span>`:''}<br>Deleting frees the number so it can be verified again and a new Refer &amp; Earn account created.`:'This player has no Refer &amp; Earn account.';
      const bt=$('#d-refdel');bt.disabled=!has;
      bt.onclick=async()=>{const v=await dialog(`<h3>Delete Refer &amp; Earn account</h3><div class="muted">${esc(u.name)} (ID ${u.uid}). The verified number ${esc(f.mobile||'')} is released. The player can verify a number again and create a new account. Game balance and game history are not touched.</div><form><label class="ck"><input type="checkbox" name="detach"><span>Also remove the invited players from this account (${fmt(f.team)}). They stay as normal players.</span></label><label class="ck"><input type="checkbox" name="clear"><span>Also clear the stored commission (${fmt(f.commission)} VC)</span></label><label>REASON (RECORDED)<input name="reason" minlength="5" maxlength="200" required placeholder="e.g. Player asked for a new account"></label></form><div class="acts"><button class="btn ghost" data-no>Cancel</button><button class="btn danger" data-yes>DELETE</button></div>`);
        if(!v)return;try{const r=await api('/api/admin/refer-account/delete',{uid:u.uid,reason:String(v.reason||'').trim(),detachTeam:!!v.detach,clearCommission:!!v.clear});toast('Refer & Earn account deleted. The number is free.');openPlayer(id,tab)}catch(x){toast(x.message,true)}}
    }).catch(()=>{const i=$('#d-refinfo');if(i)i.textContent='Could not load.'})}
  if(S.staff){const g=$('#g-mount');if(g)g.closest('.sec').remove();['#d-susp','#d-pw','#d-tx'].forEach(x=>{const b=$(x);if(b)b.closest('.sec').querySelector('.row').remove()});$$('#sheet .sec h4').forEach(h=>{if(h.textContent==='ACCOUNT ACTIONS')h.textContent='ACCOUNT DETAILS'})}
}
function tempPassword(){const a='ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789',b=new Uint8Array(12);crypto.getRandomValues(b);return [...b].map(x=>a[x%a.length]).join('')+'7'}

/* grant widget (drawer + Grant tab) */
function grantUI(mount,player,done){
  const levels=S.data.levels,presets=[500,1000,5000,10000,25000],reasons=['Pilot reward','Tester bonus','Support adjustment','Event prize (virtual)'];
  mount.innerHTML=`<div class="presets">${presets.map(a=>`<button type="button" class="chip" data-a="${a}">+${fmt(a)}</button>`).join('')}</div><form id="gf"><label>VC TO ADD<input id="g-amt" type="number" min="1" max="1000000" step="1" value="1000" required></label><div class="presets" style="margin-top:-4px">${reasons.map(r=>`<button type="button" class="chip" data-r="${esc(r)}">${esc(r)}</button>`).join('')}</div><label>REASON (RECORDED)<input id="g-reason" minlength="5" maxlength="200" required placeholder="Why are you adding VC?"></label><div class="preview" id="g-prev"></div><button class="btn gold wide" id="g-go">GRANT VC</button></form><p class="muted small">Use this only for corrections and rewards. Real payments go through Deposit requests.</p>`;
  const prev=()=>{const a=Number($('#g-amt').value)||0,after=player.granted+a,nl=grantedFor(levels,after);
    $('#g-prev').innerHTML=`${esc(player.name)} (ID ${player.uid}) goes <b>${fmt(player.balance)} → ${fmt(player.balance+a)}</b> VC.<br>Level: ${lvlChip(player.level)} → ${lvlChip(nl)}${nl>player.level?' <b>⭐ level up!</b>':''}`};
  prev();$('#g-amt').oninput=prev;
  mount.querySelectorAll('[data-a]').forEach(b=>b.onclick=()=>{$('#g-amt').value=b.dataset.a;prev()});mount.querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>{$('#g-reason').value=b.dataset.r});
  $('#gf').onsubmit=async e=>{e.preventDefault();const a=Number($('#g-amt').value),reason=$('#g-reason').value.trim();
    if(!Number.isInteger(a)||a<1||a>1000000){toast('Enter 1 – 1,000,000 whole VC',true);return}if(reason.length<5){toast('Enter a reason (5+ characters)',true);return}
    const ok=await confirmDlg('Grant '+fmt(a)+' VC?',`To <b>${esc(player.name)}</b> (ID ${player.uid}).<br>Reason: ${esc(reason)}`,'GRANT');if(!ok)return;
    $('#g-go').disabled=true;try{const r=await api('/api/admin/grant',{userId:player.id,amount:a,reason});toast(`Granted ${fmt(a)} VC · now level ${r.level}`);await refresh(true);done&&done()}catch(x){toast(x.message,true);$('#g-go').disabled=false}};
}

/* ---------- grant tab ---------- */
function renderGrant(){
  const el=$('#tab-grant');if(el.dataset.built)return;el.dataset.built=1;
  el.innerHTML=`<div class="panel"><h3>FIND A PLAYER</h3><label>USER ID, NAME OR EMAIL<input id="gq" type="search" placeholder="Type a 4-digit user ID, e.g. 1001" inputmode="search"></label><div class="plist" id="gres"></div></div><div class="panel" style="margin-top:14px"><h3>GRANT</h3><div id="gmount"><div class="empty">Choose a player above.</div></div></div>`;
  let t;$('#gq').oninput=e=>{clearTimeout(t);const q=e.target.value.trim();t=setTimeout(async()=>{if(!q){$('#gres').innerHTML='';return}
    try{const d=await api('/api/admin/players?q='+encodeURIComponent(q));$('#gres').innerHTML=d.players.slice(0,6).map(p=>`<button class="prow" data-id="${p.id}"><span class="av lv${Math.min(10,p.level)}">${initial(p)}</span><span class="pn"><b>${esc(p.name)}</b><small>ID ${p.uid} · ${esc(p.phone)}</small></span><span class="pr"><b>${fmt(p.balance)}</b>${lvlChip(p.level)}</span></button>`).join('')||'<div class="empty">No match.</div>';
      $$('#gres .prow').forEach(b=>b.onclick=()=>{const p=d.players.find(x=>x.id===+b.dataset.id);$('#gres').innerHTML='';$('#gq').value=`${p.name} · ID ${p.uid}`;grantUI($('#gmount'),p,()=>{$('#gmount').innerHTML='<div class="empty">✔ Granted. Search another player.</div>';$('#gq').value=''})})}catch(x){toast(x.message,true)}},250)};
}

/* ---------- deposits & withdrawals ---------- */
function paintBadge(){if(S.prevPending!==undefined&&S.pending>S.prevPending){toast('💳 New wallet request waiting');try{beep()}catch{}}S.prevPending=S.pending;try{paintSupBadge(SUP.unread)}catch{}const b=$('#nav [data-tab=requests]');if(!b)return;let i=b.querySelector('.badge');if(!S.pending){i&&i.remove();return}if(!i){i=document.createElement('em');i.className='badge';b.appendChild(i)}i.textContent=S.pending}
const RST={pending:'WAITING',approved:'APPROVED',rejected:'REJECTED',cancelled:'CANCELLED'};
async function renderRequests(){
  const el=$('#tab-requests');
  if(!el.dataset.built){el.dataset.built=1;
    el.innerHTML=S.staff?`<div class="panel"><h3>REQUESTS</h3><div class="muted small" style="margin-bottom:10px">Approve a deposit only after you have seen the payment. Approve a withdrawal only after you have really sent the money. Large amounts need the owner.</div><div class="chips" id="rq-f" style="margin-bottom:10px"><button class="chip on" data-s="pending">Waiting</button><button class="chip" data-s="all">All recent</button></div><div id="rq-list"></div></div>`:`<details class="panel fold"><summary>WITHDRAWAL CONTROLS <small>pause all withdrawals in an emergency (tap to open)</small></summary><div id="wp-box" class="muted small" style="margin-top:10px">Loading…</div></details><div class="panel"><h3>REQUESTS</h3><div class="chips" id="rq-f" style="margin-bottom:10px"><button class="chip on" data-s="pending">Waiting</button><button class="chip" data-s="all">All recent</button></div><div id="rq-list"></div><p class="muted small" style="margin-top:10px">The app does not move real money. Deposit: check that you received the payment, then Approve to credit the VC. Withdrawal: send the payout yourself first, then Approve (the VC is already held). Reject returns the VC to the player.</p></div>
    <details class="panel fold" style="margin-top:14px"><summary>WALLET SETTINGS <small>payment instructions, deposit limits, withdrawal amounts (tap to open)</small></summary><form id="ws-form"><label>DEPOSIT INSTRUCTIONS (SHOWN TO PLAYERS)<textarea id="ws-pay" rows="4" maxlength="600"></textarea></label><label>WITHDRAWAL NOTE<textarea id="ws-wd" rows="2" maxlength="300"></textarea></label>
    <div class="wsgrid"><label>MIN DEPOSIT<input id="ws-dmin" inputmode="numeric"></label><label>MAX DEPOSIT<input id="ws-dmax" inputmode="numeric"></label></div>
    <label>WITHDRAWAL AMOUNTS (COMMA SEPARATED, PLAYERS PICK ONE)<input id="ws-wopt" placeholder="500, 1000, 2000, 3000, 5000"></label>
    <div class="wsgrid"><label>WAGER (× DEPOSIT)<input id="ws-wager" inputmode="numeric"></label><label>SIGN-UP BONUS (VC)<input id="ws-bonus" inputmode="numeric"></label><label>DEPOSIT COMMISSION (NOT PAID ANY MORE)<input id="ws-refp" inputmode="numeric"></label><label>MIN FIRST DEPOSIT TO PAY COMMISSION<input id="ws-refm" inputmode="numeric"></label></div>
    <label>PUBLIC LINK (YOUR HTTPS ADDRESS, USED IN INVITE LINKS)<input id="ws-share" placeholder="https://your-address.trycloudflare.com"></label>
    <p class="err" id="ws-err"></p><button class="btn gold">Save wallet settings</button></form></details>`;
    if(!S.staff)(async()=>{const box=$('#wp-box');try{const p=await api('/api/admin/withdraw-pause');
      box.innerHTML=`<label style="display:block"><input type="checkbox" id="wp-g" ${p.game?'checked':''}> Pause ALL game-wallet withdrawals</label><label style="display:block"><input type="checkbox" id="wp-c" ${p.commission?'checked':''}> Pause ALL commission withdrawals</label><label>MESSAGE PLAYERS SEE (OPTIONAL)<input id="wp-m" maxlength="200" value="${esc(p.message)}"></label><button class="btn" id="wp-s">Save</button> <span class="muted small">Tip: to stop one player, press “Freeze player” on one of their requests. To stop one request, press “Hold”.</span>`;
      $('#wp-s').onclick=async()=>{try{await api('/api/admin/withdraw-pause',{game:$('#wp-g').checked,commission:$('#wp-c').checked,message:$('#wp-m').value});toast('Saved')}catch(x){toast(x.message,true)}}}catch(x){box.textContent=x.message}})();
    $('#rq-f').onclick=e=>{const b=e.target.closest('[data-s]');if(!b)return;S.rqf=b.dataset.s;$$('#rq-f .chip').forEach(x=>x.classList.toggle('on',x===b));loadRequests()};
    if(!S.staff)try{const w=(await api('/api/admin/wallet-settings')).settings;$('#ws-pay').value=w.pay_info;$('#ws-wd').value=w.wd_info;$('#ws-dmin').value=w.dep_min;$('#ws-dmax').value=w.dep_max;$('#ws-wopt').value=w.wd_options.join(', ');$('#ws-wager').value=w.wager_mult;$('#ws-refp').value=w.ref_percent;$('#ws-refm').value=w.ref_min_dep;$('#ws-share').value=w.share_url||'';$('#ws-bonus').value=w.signup_bonus}catch(x){toast(x.message,true)}
    if(!S.staff)$('#ws-form').onsubmit=async e=>{e.preventDefault();const er=$('#ws-err');er.textContent='';const n=id=>Number(String($('#'+id).value).replace(/[,\s]/g,''));
      try{await api('/api/admin/wallet-settings',{pay_info:$('#ws-pay').value,wd_info:$('#ws-wd').value,dep_min:n('ws-dmin'),dep_max:n('ws-dmax'),wd_options:$('#ws-wopt').value,wager_mult:n('ws-wager'),ref_percent:n('ws-refp'),ref_min_dep:n('ws-refm'),share_url:$('#ws-share').value,signup_bonus:n('ws-bonus')});toast('Wallet settings saved')}catch(x){er.textContent=x.message}};
  }
  loadRequests();
}
async function loadRequests(){
  const el=$('#rq-list');if(!el)return;
  try{const d=await api('/api/admin/requests?status='+(S.rqf==='all'?'all':'pending'));S.pending=d.pending;paintBadge();
    el.innerHTML=d.requests.map(r=>{const wd=r.kind==='withdraw',a=r.account;
      const head=wd?`${esc(r.name)} <span class="muted">(ID ${r.uid} · ${esc(r.phone)})</span> requested <b>${fmt(r.amount)} VC</b>`:`${esc(r.name)} <span class="muted">(ID ${r.uid} · ${esc(r.phone)})</span> deposited <b>${fmt(r.amount)} VC</b>`;
      const dest=wd?(a?`<div class="rq-det rq-pay"><small>SEND MONEY TO · ${esc(a.methodName||a.method)}</small><div class="rq-acc"><b>${esc(a.title)}</b><span>${esc(a.number)}</span>${a.bank?`<em>${esc(a.bank)}</em>`:''}</div>${a.cnic?`<small>ID CARD ${esc(a.cnic)} (full number in the player's support card)</small>`:''}<button class="btn ghost sm" data-cp="${esc(a.number)}">Copy number</button></div>`:`<div class="rq-det"><small>PAY OUT TO</small> ${esc(r.details)}</div>`):`<div class="rq-det"><small>PAYMENT REFERENCE</small> ${esc(r.details)}</div>`;
      return `<div class="rq ${r.status}"><div class="rq-top"><b>${wd?(r.source==='commission'?'− COMMISSION WITHDRAWAL':'− WITHDRAWAL'):'＋ DEPOSIT'} · ${fmt(r.amount)} VC</b><span class="rq-st ${r.status}">${RST[r.status]||r.status}</span></div><div class="rq-who">${head}</div><div class="muted small">balance ${fmt(r.balance)} VC${wd&&r.source!=='commission'?` · wager left ${fmt(r.wagerLeft)}`:''} · ${when(r.created)}</div>${dest}${r.note?`<div class="muted small">Note: ${esc(r.note)}</div>`:''}${r.held?`<div class="rq-det" style="border-color:#e5304f"><small style="color:#ff8aa0">⛔ ON HOLD · PRIVATE (the player cannot see this)</small><div>${esc(r.holdReason)}</div></div>`:''}${r.frozen?`<div class="muted small" style="color:#ff8aa0">⛔ This player's ${r.source==='commission'?'commission':'game'} withdrawals are frozen.</div>`:''}${r.status==='pending'?`<div class="acts">${wd?`<button class="btn ghost sm" data-hd="${r.id}">${r.held?'Release hold':'⛔ Hold'}</button><button class="btn ghost sm" data-fz="${r.uid}">Freeze player</button>`:''}<button class="btn ghost" data-rj="${r.id}">Reject</button>${r.held?'':`<button class="btn gold" data-ap="${r.id}">${wd?'Mark as paid':'Approve'}</button>`}</div>`:''}</div>`}).join('')||'<div class="empty">No requests here.</div>';
    const find=id=>d.requests.find(x=>x.id===+id);
    if(S.staff){$$('#rq-list [data-fz]').forEach(b=>b.remove());$$('#rq-list [data-hd]').forEach(b=>{const r=find(b.dataset.hd);if(!S.perms.hold||r.held)b.remove()})}
    $$('#rq-list [data-cp]').forEach(b=>b.onclick=()=>copy(b.dataset.cp,'Number copied'));
    $$('#rq-list [data-hd]').forEach(b=>b.onclick=async()=>{const r=find(b.dataset.hd);
      if(r.held){try{await api('/api/admin/request/hold',{id:r.id,hold:false});toast('Hold released');await refresh(true)}catch(x){toast(x.message,true)}return}
      const v=await dialog(`<h3>Hold this withdrawal</h3><div class=\"muted\">${esc(r.name)} (ID ${r.uid}) · ${fmt(r.amount)} VC. It cannot be paid or approved while on hold. The player only sees “under review”. <b>Your reason below is private.</b></div><form><label>PRIVATE REASON (ONLY ADMINS SEE THIS)<textarea name=\"reason\" rows=\"3\" maxlength=\"500\" placeholder=\"e.g. suspicious: many accounts on one phone\" style=\"width:100%\"></textarea></label></form><div class=\"acts\"><button class=\"btn ghost\" data-no>Cancel</button><button class=\"btn danger\" data-yes>Hold</button></div>`);
      if(!v)return;try{await api('/api/admin/request/hold',{id:r.id,hold:true,reason:String(v.reason||'').trim()});toast('On hold');await refresh(true)}catch(x){toast(x.message,true)}});
    $$('#rq-list [data-fz]').forEach(b=>b.onclick=async()=>{try{const f=await api('/api/admin/user-freeze/'+b.dataset.fz);
      const v=await dialog(`<h3>Freeze withdrawals · ${esc(f.name)} (ID ${f.uid})</h3><div class=\"muted\">Frozen players cannot send new withdrawal requests. Their money stays safe. Reason is private.</div><form><label><input type=\"checkbox\" name=\"game\" ${f.game?'checked':''}> Freeze GAME wallet withdrawals</label><label><input type=\"checkbox\" name=\"commission\" ${f.commission?'checked':''}> Freeze COMMISSION withdrawals</label><label>PRIVATE REASON<textarea name=\"reason\" rows=\"3\" maxlength=\"500\" style=\"width:100%\">${esc(f.reason)}</textarea></label></form><div class=\"acts\"><button class=\"btn ghost\" data-no>Cancel</button><button class=\"btn danger\" data-yes>Save</button></div>`);
      if(!v)return;await api('/api/admin/user-freeze',{uid:f.uid,game:!!v.game,commission:!!v.commission,reason:String(v.reason||'').trim()});toast('Saved');await refresh(true)}catch(x){toast(x.message,true)}});
    $$('#rq-list [data-ap]').forEach(b=>b.onclick=async()=>{const r=find(b.dataset.ap);const dep=r.kind==='deposit';
      const v=await dialog(`<h3>${dep?'Approve deposit':'Approve withdrawal'}</h3><div class="muted">${dep?`Credit <b>${fmt(r.amount)} VC</b> to ${esc(r.name)} (ID ${r.uid}). Only do this after you have received the payment. Reference: <b>${esc(r.details)}</b>`:`Confirm you have <b>paid ${fmt(r.amount)} VC</b> out to: <b>${esc(r.details)}</b>. The VC is already held.`}</div><form><label>NOTE (OPTIONAL)<input name="note" maxlength="200"></label></form><div class="acts"><button class="btn ghost" data-no>Cancel</button><button class="btn gold" data-yes>${dep?'Credit VC':'Mark as paid'}</button></div>`);
      if(!v)return;try{await api('/api/admin/request/resolve',{id:r.id,decision:'approve',note:String(v.note||'').trim()});toast('Approved');await refresh(true)}catch(x){toast(x.message,true)}});
    $$('#rq-list [data-rj]').forEach(b=>b.onclick=async()=>{const r=find(b.dataset.rj);
      const v=await dialog(`<h3>Reject request</h3><div class="muted">${r.kind==='withdraw'?`The held ${fmt(r.amount)} VC returns to the player.`:'No VC is credited.'} The player sees your reason.</div><form><label>REASON (REQUIRED)<input name="note" maxlength="200" placeholder="e.g. payment not received"></label></form><div class="acts"><button class="btn ghost" data-no>Cancel</button><button class="btn danger" data-yes>Reject</button></div>`);
      if(!v)return;const note=String(v.note||'').trim();if(note.length<5){toast('Enter a reason (5+ characters).',true);return}
      try{await api('/api/admin/request/resolve',{id:r.id,decision:'reject',note});toast('Rejected');await refresh(true)}catch(x){toast(x.message,true)}});
  }catch(x){el.innerHTML='<div class="empty">'+esc(x.message)+'</div>'}
}

/* ---------- agents ---------- */
async function renderAgents(){
  const el=$('#tab-agents');
  try{const d=await api('/api/admin/agents');const rs=await api('/api/admin/referral-settings'),ps=await api('/api/admin/promo-stats'),R=rs.settings;
    const fld=(id,l,v,h)=>`<label>${l}<input id="${id}" type="number" step="1" value="${v}"></label>${h?`<small class="muted">${h}</small>`:''}`;
    const promoHtml=`<div class="panel"><h3>LIMITS, BET COMMISSION &amp; PROMOTIONS</h3><p class="muted small">Commission earned so far: <b>${fmt(rs.commissionEarned)} VC</b> · currently held by players: <b>${fmt(rs.commissionHeld)} VC</b> · promotions paid out: <b>${fmt(ps.total)} VC</b>. Deposit commission is switched OFF. Only bet commission is paid, on two levels: the player who invited the bettor (level 1) and the player who invited that player (level 2). Rates are in hundredths of a percent of every stake (18 = 0.18%).</p>
    <div class="row">${fld('rs-l1','LEVEL 1 BET COMMISSION (1 = 0.01%, 18 = 0.18%)',R.ref_l1_bp)}${fld('rs-l2','LEVEL 2 BET COMMISSION (1 = 0.01%, 6 = 0.06%)',R.ref_l2_bp)}${fld('rs-wd','GAME WITHDRAWALS PER DAY',R.wd_daily)}${fld('rs-cmin','COMMISSION WITHDRAW MIN (VC)',R.cwd_min)}${fld('rs-cmax','COMMISSION WITHDRAW MAX (VC)',R.cwd_max)}${fld('rs-cday','COMMISSION WITHDRAWALS PER DAY',R.cwd_daily)}${fld('rs-pon','PROMOTIONS ON (1) / OFF (0)',R.promo_on)}${fld('rs-pwag','PROMO WAGER (× the bonus)',R.promo_wager)}</div>
    <div class="form-error" id="rs-err" role="alert"></div><button class="btn" id="rs-save">Save</button>
    <p class="muted small">Promotions: ${ps.byKind.map(k=>esc(k.kind)+' '+fmt(k.n)+'× = '+fmt(k.vc)+' VC').join(' · ')||'none claimed yet'}. Cards sold: ${ps.cardsSold.map(c=>esc(c.plan)+' '+c.n).join(', ')||'none'}.</p></div>`;
    let smsHtml='';try{const m=await api('/api/admin/sms');smsHtml=`<div class="panel"><h3>PHONE CODES (SMS)</h3><p class="muted small">Players must verify a phone number before using Refer &amp; Earn. Verified: <b>${m.verified}</b> · Refer &amp; Earn accounts: <b>${m.joined}</b>. SMS service: <b>${esc(m.provider==='admin'?'not connected (you read the codes out)':m.provider)}</b>.</p>
      ${m.provider==='admin'?`<div class="scroll"><table><tr><th>PLAYER</th><th>NUMBER</th><th>CODE</th><th>SENT</th></tr>${m.pending.map(p=>`<tr><td>${esc(p.name)}<br><small class="muted">ID ${p.uid}</small></td><td>${esc(p.mobile)}</td><td><b style="font-size:18px;letter-spacing:.15em">${esc(p.visible)}</b></td><td>${when(p.created)}</td></tr>`).join('')||'<tr><td colspan="4" class="empty">No code waiting. When a player asks for a code it appears here for 10 minutes.</td></tr>'}</table></div><button class="btn ghost sm" id="sm-rf">Refresh codes</button>`:''}
      <details><summary class="muted small" style="cursor:pointer;margin-top:8px">Connect an SMS service</summary><form id="sm-f" novalidate><label>SERVICE<select id="sm-p"><option value="admin" ${m.provider==='admin'?'selected':''}>None (I read codes out myself)</option><option value="webhook" ${m.provider==='webhook'?'selected':''}>Any SMS gateway (URL)</option><option value="twilio" ${m.provider==='twilio'?'selected':''}>Twilio</option></select></label>
      <label>GATEWAY URL ${m.hasUrl?'(saved, leave empty to keep)':''}<input id="sm-u" placeholder="https://gateway.example/send?key=KEY&amp;to={to}&amp;text={text}"></label>
      <label>POST BODY (OPTIONAL; empty = send as GET)<input id="sm-b" value="${esc(m.body)}" placeholder='{"to":"{to}","message":"{text}"}'></label><label>BODY TYPE<input id="sm-c" value="${esc(m.ctype)}"></label>
      <label>TWILIO ACCOUNT SID<input id="sm-ts" value="${esc(m.twilioSid)}"></label><label>TWILIO AUTH TOKEN ${m.hasTwilioToken?'(saved)':''}<input id="sm-tt" type="password"></label><label>TWILIO FROM NUMBER<input id="sm-tf" value="${esc(m.twilioFrom)}"></label>
      <div class="form-error" id="sm-err"></div><button class="btn" type="submit">Save SMS service</button> <label style="display:inline-block;margin-left:8px">TEST NUMBER<input id="sm-t" placeholder="03001234567" style="width:160px"></label> <button class="btn ghost sm" type="button" id="sm-test">Send test</button></form></details></div>`}catch(x){smsHtml=''}
    el.innerHTML=smsHtml+promoHtml+`<div class="panel"><h3>AGENTS (PLAYERS WHO INVITED OTHERS)</h3><p class="muted small">A player becomes valid for the agent when the first approved deposit reaches the minimum set in Settings. Check for fake or duplicate accounts before paying out withdrawals made from commission.</p>
    <div class="scroll"><table><tr><th>AGENT</th><th>INVITED</th><th>VALID</th><th>EARNED</th><th>STORED</th></tr>${d.agents.map(a=>`<tr data-ag="${a.uid}" style="cursor:pointer"><td>${esc(a.name)}<br><small class="muted">ID ${a.uid} · ${esc(a.phone)}</small></td><td>${fmt(a.members)}</td><td>${fmt(a.valid)}</td><td>${fmt(a.earned)}</td><td>${fmt(a.stored)}</td></tr>`).join('')||'<tr><td colspan="5" class="empty">No invites yet.</td></tr>'}</table></div></div>`;
    $$('#tab-agents [data-ag]').forEach(r=>r.onclick=async()=>{try{const x=await api('/api/admin/agent/'+r.dataset.ag);
      await dialog(`<h3>${esc(x.agent.name)} · ID ${x.agent.uid}</h3><div class="scroll" style="max-height:50vh"><table><tr><th>MEMBER</th><th>JOINED</th><th>COMMISSION</th></tr>${x.members.map(m=>`<tr><td>${esc(m.name)}<br><small class="muted">ID ${m.uid} · ${esc(m.phone)}</small></td><td>${when(m.created)}</td><td>${m.reward?'<b class="plus">+'+fmt(m.reward)+'</b><br><small class="muted">deposit '+fmt(m.deposit_amount)+'</small>':'<span class="muted">not valid yet</span>'}</td></tr>`).join('')}</table></div><div class="acts"><button class="btn ghost" data-no>Close</button></div>`)}catch(e){toast(e.message,true)}});
    if($('#sm-rf'))$('#sm-rf').onclick=()=>renderAgents();
    if($('#sm-f')){$('#sm-f').onsubmit=async e=>{e.preventDefault();const er=$('#sm-err');er.textContent='';try{await api('/api/admin/sms',{provider:$('#sm-p').value,url:$('#sm-u').value,body:$('#sm-b').value,ctype:$('#sm-c').value,twilioSid:$('#sm-ts').value,twilioToken:$('#sm-tt').value,twilioFrom:$('#sm-tf').value});toast('SMS service saved');renderAgents()}catch(x){er.textContent=x.message}};
      $('#sm-test').onclick=async()=>{const er=$('#sm-err');er.textContent='';try{await api('/api/admin/sms/test',{to:$('#sm-t').value});toast('Test sent')}catch(x){er.textContent=x.message}}}
    $('#rs-save').onclick=async()=>{const n=i=>Number($('#'+i).value),er=$('#rs-err');er.textContent='';try{await api('/api/admin/referral-settings',{ref_l1_bp:n('rs-l1'),ref_l2_bp:n('rs-l2'),wd_daily:n('rs-wd'),cwd_min:n('rs-cmin'),cwd_max:n('rs-cmax'),cwd_daily:n('rs-cday'),promo_on:n('rs-pon'),promo_wager:n('rs-pwag')});toast('Saved')}catch(x){er.textContent=x.message}};
  }catch(x){el.innerHTML='<div class="empty">'+esc(x.message)+'</div>'}
}

/* ---------- levels ---------- */
function renderLevels(){
  const d=S.data,el=$('#tab-levels');const need=d.levels.slice(1).map(l=>l.need);
  if(!el.dataset.built||el.dataset.v!==need.join(',')){el.dataset.built=1;el.dataset.v=need.join(',');
    el.innerHTML=`<div class="panel"><h3>LEVEL THRESHOLDS</h3><p class="muted">Every new player starts at <b>Level 1</b>. A player moves up only when the <b>total VC credited to them (admin grants and approved deposits)</b> reaches a threshold. Winnings never count. Levels are cosmetic: they do not change odds or limits.</p>
    <div id="ledit">${d.levels.map(l=>`<div class="lvl-edit"><span>${lvlChip(l.level)}</span>${l.level===1?'<span class="muted">Starting level · 0 VC</span>':`<input type="number" min="1" step="1" data-l="${l.level}" value="${l.need}" aria-label="VC needed for level ${l.level}">`}<span class="muted small"><b>${d.levelDist[l.level]||0}</b> players · ${esc(l.name)}</span></div>`).join('')}</div>
    <div class="row" style="margin-top:14px"><button class="btn gold" id="lsave">Save thresholds</button><button class="btn ghost" id="lreset">Reset to defaults</button></div></div>`;
    $('#lsave').onclick=async()=>{const t=$$('#ledit input').map(i=>Number(i.value));if(t.some((n,i)=>!Number.isInteger(n)||n<1||(i&&n<=t[i-1]))){toast('Thresholds must be whole numbers in increasing order',true);return}
      const ok=await confirmDlg('Save new thresholds?','Players may move up or down a level immediately based on the VC already credited to them.','SAVE');if(!ok)return;
      try{await api('/api/admin/levels',{thresholds:t});toast('Thresholds saved');await refresh(true);el.dataset.built=''; renderLevels()}catch(x){toast(x.message,true)}};
    $('#lreset').onclick=()=>{[5000,15000,35000,75000,150000,300000,600000,1200000,2500000].forEach((n,i)=>{$$('#ledit input')[i].value=n});toast('Defaults loaded · press Save')};
  }
}

/* ---------- activity ---------- */
function auditText(a){let d={};try{d=JSON.parse(a.detail)}catch{}if(a.action==='grant')return `+${fmt(d.amount)} VC · ${esc(d.reason)}`;if(/^(deposit|withdraw)_/.test(a.action))return `${fmt(d.amount)} VC · request #${d.id}${d.note?' · '+esc(d.note):''}`;if(a.action==='wallet_settings')return 'Wallet settings updated';if(a.action==='suspend')return `${d.suspended?'Suspended':'Restored'} · ${esc(d.reason)}`;if(a.action==='reset_password')return esc(d.reason||'');if(a.action==='maintenance')return d.enabled?'Paused new rounds':'Resumed new rounds';if(a.action==='password_change')return 'Changed own password';if(a.action==='levels')return 'Thresholds: '+esc(Array.isArray(d)?d.map(fmt).join(' / '):'');return esc(a.detail)}
function renderActivity(){
  const el=$('#tab-activity'),acts=['all','staff_created','staff_updated','seller_order_paid','seller_appointed','usdt_settings','grant','deposit_approved','withdraw_approved','withdraw_rejected','deposit_rejected','wallet_settings','suspend','reset_password','password_change','levels','maintenance'];
  const list=S.data.audit.filter(a=>S.audit==='all'||a.action===S.audit);
  el.innerHTML=`<div class="panel"><h3>ADMIN AUDIT LOG</h3><div class="chips" style="margin-bottom:10px">${acts.map(a=>`<button class="chip ${S.audit===a?'on':''}" data-f="${a}">${a==='all'?'All':a.replaceAll('_',' ')}</button>`).join('')}</div><div class="scroll" style="max-height:none"><table><tr><th>WHEN</th><th>BY</th><th>ACTION</th><th>PLAYER</th><th>DETAIL</th></tr>${list.map(a=>`<tr><td>${when(a.created)}</td><td>${a.actor_role==='staff'?'<span class="tag" style="background:#3a2a6a;color:#d8c9ff">STAFF</span> '+esc(a.actor_name||''):esc(a.actor_name||'Owner')}</td><td>${esc(a.action.replaceAll('_',' '))}</td><td>${a.target_uid?'ID '+a.target_uid:'—'}</td><td>${auditText(a)}</td></tr>`).join('')||'<tr><td colspan="4" class="empty">Nothing yet.</td></tr>'}</table></div></div>
  <div class="panel" style="margin-top:14px"><h3>LATEST ROUNDS</h3><div class="feed">${S.data.recent.map(r=>`<div><span>${esc(r.name)} <small>ID ${r.uid} · ${esc(GAMES[r.game]||r.game)} · bet ${fmt(r.bet)} · ${ago(r.created)}</small></span><b>${r.status==='active'?'playing…':'returned '+fmt(r.payout)}</b></div>`).join('')||'<div class="empty">No rounds yet.</div>'}</div></div>`;
  $$('#tab-activity [data-f]').forEach(b=>b.onclick=()=>{S.audit=b.dataset.f;renderActivity()});
}

/* ---------- settings ---------- */
function dur(s){const d=Math.floor(s/86400),h=Math.floor(s%86400/3600),m=Math.floor(s%3600/60);return (d?d+'d ':'')+(h?h+'h ':'')+m+'m'}
function renderSettings(){
  const sv=S.data.server,origin=location.origin,el=$('#tab-settings');
  if(el.dataset.built){$('#up').textContent=dur(sv.uptime);return}el.dataset.built=1;
  el.innerHTML=`<div class="panel"><h3>OPEN THIS CONTROL ROOM ON YOUR PHONE</h3><ol class="steps"><li>Open <b>Chrome</b> (or any browser) on your phone. Do not use the game app for this.</li><li>Go to your game address and add <b>/admin</b> at the end:<div class="addr" style="margin-top:6px"><span id="admin-url">${esc(origin)}/admin</span><button class="btn ghost sm" id="c-admin">Copy</button></div></li><li>Sign in with your <b>administrator phone and password</b>. The game's player screen also has an “Administrator? Open the control room” link at the bottom.</li><li>Tip: in Chrome tap ⋮ → <b>Add to Home screen</b> to get a one-tap shortcut.</li></ol><p class="muted small">The address changes whenever the temporary tunnel restarts. The admin account cannot play games; use a separate player account to test.</p></div>
  <div class="panel" style="margin-top:14px"><h3>SERVER</h3><div class="rows"><div class="hrow" style="grid-template-columns:130px 1fr"><span class="muted">Address</span><b style="text-align:left;word-break:break-all">${esc(sv.publicUrl||origin)}</b></div><div class="hrow" style="grid-template-columns:130px 1fr"><span class="muted">Uptime</span><b style="text-align:left" id="up">${dur(sv.uptime)}</b></div><div class="hrow" style="grid-template-columns:130px 1fr"><span class="muted">Database size</span><b style="text-align:left">${(sv.dbBytes/1024).toFixed(0)} KB</b></div><div class="hrow" style="grid-template-columns:130px 1fr"><span class="muted">Runtime</span><b style="text-align:left">Node ${esc(sv.node)} · ${esc(sv.version)}</b></div></div><p class="muted small" style="margin-top:10px">Back up the <b>data</b> folder regularly (Files → download). Never share the database or this panel's address publicly.</p></div>
  <div class="panel" style="margin-top:14px"><h3>CHANGE YOUR ADMIN PASSWORD</h3><form id="apw"><label>CURRENT PASSWORD<input id="ap1" type="password" autocomplete="current-password"></label><label>NEW PASSWORD (10+ CHARACTERS)<input id="ap2" type="password" autocomplete="new-password"></label><label>REPEAT NEW PASSWORD<input id="ap3" type="password" autocomplete="new-password"></label><p class="err" id="ap-err"></p><button class="btn gold">Update password</button></form></div>
  <div class="panel" style="margin-top:14px"><h3>SESSION</h3><button class="btn danger" id="s-out">Sign out</button></div>`;
  $('#c-admin').onclick=()=>copy(origin+'/admin','Admin address copied');$('#s-out').onclick=()=>$('#logout').click();
  $('#apw').onsubmit=async e=>{e.preventDefault();const er=$('#ap-err');er.textContent='';const a=$('#ap1').value,b=$('#ap2').value;if(b.length<10){er.textContent='Use at least 10 characters.';return}if(b!==$('#ap3').value){er.textContent='The new passwords do not match.';return}
    try{await api('/api/password',{current:a,next:b});$('#ap1').value=$('#ap2').value=$('#ap3').value='';toast('Password updated')}catch(x){er.textContent=x.message}};
}

/* ---------- boot ---------- */
window.addEventListener('hashchange',()=>{if(S.me&&location.hash.slice(1)!==S.tab)go(location.hash.slice(1))});
(async()=>{try{const d=await api('/api/me');if(d.user.role==='admin'||d.user.role==='staff')await enter(d.user)}catch{}})();
