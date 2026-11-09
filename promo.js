'use strict';
/* Promotions: VIP gifts (daily / weekly / monthly), free-bonus tasks, scratch cards earned by deposits, weekly and
   monthly cards. Everything is decided on the server, paid through the ledger, and the VC it creates must be wagered
   (promo_wager x) before it can be withdrawn. An administrator can switch all promotions off (settings: promo_on). */
const crypto = require('crypto');
const TZ = 5 * 3600000, DAY = 86400000;                       /* Pakistan time */
const dayKey = ms => Math.floor((ms + TZ) / DAY), dayStart = k => k * DAY - TZ;
const weekKey = d => Math.floor((d + 3) / 7);                 /* weeks start on Monday */
const monthKey = ms => { const d = new Date(ms + TZ); return d.getUTCFullYear() * 12 + d.getUTCMonth(); };
const monthStart = k => Date.UTC(Math.floor(k / 12), k % 12, 1) - TZ;

const GIFTS = {                                               /* index = VIP level - 1 */
  daily:   [0, 5, 10, 15, 25, 40, 60, 90, 130, 200],
  weekly:  [0, 20, 40, 60, 100, 160, 250, 400, 650, 1000],
  monthly: [0, 50, 100, 200, 300, 500, 800, 1300, 2200, 3500]
};
const TASK_REWARD = 100;
const PIGGY_RATE = 0.25;                                   /* 25% of every VC wagered is released from the piggy bank */
const CHECKIN = [5, 8, 12, 18, 25, 40, 80];                /* 7-day streak, then it starts again */
const TASKS = [
  { id: 'email', title: 'Verify your email address', kind: 'flag' },
  { id: 'bank', title: 'Link a payout account', kind: 'flag' },
  { id: 'patti', title: 'Win 500 VC in total in Teen Patti Classic', kind: 'win', game: 'patti', target: 500 },
  { id: 'crash', title: 'Win 1,000 VC in total in Skybound', kind: 'win', game: 'crash', target: 1000 }
];
/* Scratch cards: ONE kind. Every time a player reaches a new VIP level they receive a pack of 30 cards. One card can be scratched per day
   (Pakistan time), so a pack lasts 30 days. Cards never expire and packs stack. Prizes are small and grow with the level: from 0.1 up to
   SCRATCH_MAX[level-1]. Seven prize steps like the pedestals in the window: CASH, BONUS, CASH, BONUS, CASH, BONUS, CASH. CASH is paid to the wallet,
   BONUS goes to the piggy bank. Low levels show ONE prize on a card, higher levels show BOTH a CASH and a BONUS prize on some cards (BOTH_P).
   Amounts are kept in tenths of a VC ("t10"); the wallet is credited in whole VC and the remainder is carried until it adds up to 1 VC. */
const SCRATCH_MAX = [5, 6, 8, 10, 14, 20, 30, 45, 70, 100];
const BOTH_P = [0, 0, 0, .10, .20, .30, .40, .50, .60, .70];     /* chance that a card shows both prizes, by level */
const PACK = 30;                                                 /* cards per level-up */
const TIER_W = [500, 250, 120, 70, 40, 18, 2];                  /* out of 1000 */
const TIER_KIND = ['cash', 'bonus', 'cash', 'bonus', 'cash', 'bonus', 'cash'];
const TIER_F = [[0, .08], [.08, .16], [.16, .3], [.3, .5], [.5, .75], [.75, .95]];
const maxFor = lv => SCRATCH_MAX[Math.max(0, Math.min(SCRATCH_MAX.length, lv || 1) - 1)];
const bothFor = lv => BOTH_P[Math.max(0, Math.min(BOTH_P.length, lv || 1) - 1)];
const r1 = x => Math.round(x * 10) / 10;
function scratchTiers(lv) {
  const M = maxFor(lv), t = TIER_F.map(([a, b], i) => ({ lo: Math.max(.1, r1(a * M)), hi: Math.max(.1, r1(b * M)), w: TIER_W[i], kind: TIER_KIND[i] }));
  t.push({ lo: M, hi: M, w: TIER_W[6], kind: 'cash' }); return t;
}
function pickIn(t, idx, ws) {                     /* weighted tier choice among the tier numbers in idx */
  const tot = ws.reduce((a, b) => a + b, 0); let r = crypto.randomInt(0, tot), k = 0;
  for (; k < idx.length - 1; k++) { if (r < ws[k]) break; r -= ws[k]; }
  const x = t[idx[k]], lo = Math.round(x.lo * 10), hi = Math.round(x.hi * 10);
  return { tier: idx[k], t10: lo >= hi ? lo : crypto.randomInt(lo, hi + 1) };
}
function drawCard(lv) {                           /* -> { cash, bonus } in tenths (0 = not on this card) */
  const t = scratchTiers(lv);
  if (crypto.randomInt(0, 1000) < Math.round(bothFor(lv) * 1000)) {
    const c = pickIn(t, [0, 2, 4, 6], [500, 120, 40, 2]), b = pickIn(t, [1, 3, 5], [250, 70, 18]);
    return { cash: c.t10, bonus: b.t10 };
  }
  const p = pickIn(t, [0, 1, 2, 3, 4, 5, 6], TIER_W);
  return t[p.tier].kind === 'cash' ? { cash: p.t10, bonus: 0 } : { cash: 0, bonus: p.t10 };
}
const PIGGY_FRAC = 10;
const PLANS = {
  weekly:  { id: 'weekly', name: 'Weekly Card', price: 500, now: 50, daily: 70, days: 7 },
  monthly: { id: 'monthly', name: 'Monthly Card', price: 3000, now: 300, daily: 100, days: 30 }
};
for (const p of Object.values(PLANS)) p.total = p.now + p.daily * p.days;

module.exports = function mountPromo(app, { db, auth, admin, mutation, fail, user, ledger }) {
  db.exec(`CREATE TABLE IF NOT EXISTS promo_claims(id INTEGER PRIMARY KEY AUTOINCREMENT,user_id INTEGER NOT NULL,kind TEXT NOT NULL,ref TEXT NOT NULL,amount INTEGER NOT NULL,created INTEGER NOT NULL,UNIQUE(user_id,kind,ref));
CREATE TABLE IF NOT EXISTS scratch_cards(id INTEGER PRIMARY KEY AUTOINCREMENT,user_id INTEGER NOT NULL,idx INTEGER NOT NULL,prize INTEGER,scratched INTEGER,created INTEGER NOT NULL,UNIQUE(user_id,idx));
CREATE TABLE IF NOT EXISTS piggy(user_id INTEGER PRIMARY KEY,locked INTEGER NOT NULL DEFAULT 0,ready INTEGER NOT NULL DEFAULT 0,w INTEGER NOT NULL DEFAULT 0,total_in INTEGER NOT NULL DEFAULT 0,total_out INTEGER NOT NULL DEFAULT 0,dust INTEGER NOT NULL DEFAULT 0,lvl_seen INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS user_cards(id INTEGER PRIMARY KEY AUTOINCREMENT,user_id INTEGER NOT NULL,plan TEXT NOT NULL,created INTEGER NOT NULL,start_day INTEGER NOT NULL,claimed INTEGER NOT NULL DEFAULT 0,last_day INTEGER);
CREATE INDEX IF NOT EXISTS ucards_user ON user_cards(user_id,id DESC);`);
  { /* upgrades from v31: new columns, and the piggy bank now counts tenths of a VC */
    const cols = t => db.prepare('PRAGMA table_info(' + t + ')').all().map(c => c.name);
    for (const [t, c, d] of [['piggy', 'dust', 'INTEGER NOT NULL DEFAULT 0'], ['piggy', 'lvl_seen', 'INTEGER NOT NULL DEFAULT 0'], ['scratch_cards', 'kind', 'TEXT'], ['scratch_cards', 'cash', 'INTEGER'], ['scratch_cards', 'bonus', 'INTEGER']])
      if (!cols(t).includes(c)) db.exec('ALTER TABLE ' + t + ' ADD COLUMN ' + c + ' ' + d);
    const f = db.prepare("SELECT value FROM settings WHERE key='piggy_tenths'").get();
    if (!f) { db.exec('UPDATE piggy SET locked=locked*10,ready=ready*10,total_in=total_in*10,total_out=total_out*10'); db.prepare("INSERT INTO settings(key,value) VALUES('piggy_tenths','1')").run(); }
  }
  const setting = (k, d) => { const r = db.prepare('SELECT value FROM settings WHERE key=?').get(k); return r ? Number(r.value) : d; };
  const on = () => setting('promo_on', 1) === 1;
  const safe = () => app.locals.safety;
  const gate = req => {
    if (req.user.role !== 'player') fail('Use a player account for promotions.');
    if (!on()) fail('Promotions are switched off right now.', 403);
    if (!safe().phoneOk(req.user.id)) fail('Verify your email first (Menu → Verify email) to collect promotions.', 403);
  };
  const wageredTotal = id => db.prepare('SELECT COALESCE(SUM(bet),0) n FROM rounds WHERE user_id=?').get(id).n;
  /* Piggy bank. Every promotional VC (gifts, check-in, tasks, scratch cards, codes, cards) is stored in the piggy bank.
     It is released little by little as the player plays (PIGGY_RATE of every VC wagered); the released part can be
     collected into the balance, and then the usual wager requirement (promo_wager x) applies. */
  const ensure = uid => { db.prepare('INSERT OR IGNORE INTO piggy(user_id,w) VALUES(?,?)').run(uid, wageredTotal(uid)); return db.prepare('SELECT * FROM piggy WHERE user_id=?').get(uid); };
  const settle = uid => {                         /* amounts in the piggy bank are tenths of a VC */
    const g = ensure(uid), wn = wageredTotal(uid);
    if (g.locked <= 0) { if (g.w !== wn) db.prepare('UPDATE piggy SET w=? WHERE user_id=?').run(wn, uid); return { ...g, w: wn }; }
    const per = PIGGY_RATE * PIGGY_FRAC, delta = Math.max(0, wn - g.w), rel = Math.min(g.locked, Math.floor(delta * per + 1e-9));
    if (rel <= 0) return g;
    const nw = rel >= g.locked ? wn : g.w + Math.ceil(rel / per - 1e-9);
    db.prepare('UPDATE piggy SET locked=locked-?,ready=ready+?,w=? WHERE user_id=?').run(rel, rel, Math.min(nw, wn), uid);
    return db.prepare('SELECT * FROM piggy WHERE user_id=?').get(uid);
  };
  const vc = t => Math.round(t) / PIGGY_FRAC;
  const piggyInfo = uid => { const g = settle(uid); return { locked: vc(g.locked), ready: vc(g.ready), collectable: Math.floor(g.ready / PIGGY_FRAC), rate: PIGGY_RATE, wagerX: setting('promo_wager', 2), totalIn: vc(g.total_in), totalOut: vc(g.total_out), need: g.locked > 0 ? Math.ceil(g.locked / PIGGY_FRAC / PIGGY_RATE) : 0 }; };
  app.locals.piggyInfo = piggyInfo;
  const addWager = (uid, whole) => { const mult = setting('promo_wager', 2); if (mult > 0 && whole > 0) { const row = db.prepare('SELECT wager_target FROM users WHERE id=?').get(uid); db.prepare('UPDATE users SET wager_target=? WHERE id=?').run(Math.max(row.wager_target, wageredTotal(uid)) + whole * mult, uid); } };
  /* bonus into the piggy bank (tenths) */
  function payBonusT10(uid, t10) { settle(uid); db.prepare('UPDATE piggy SET locked=locked+?,total_in=total_in+? WHERE user_id=?').run(t10, t10, uid); return user(uid).balance; }
  const pay = (uid, amount) => payBonusT10(uid, Math.round(amount * PIGGY_FRAC));
  /* VC straight to the wallet: whole coins are paid, the fraction is carried (dust) until it adds up to 1 VC */
  function payCashT10(uid, t10, reason) {
    ensure(uid); const g = db.prepare('SELECT dust FROM piggy WHERE user_id=?').get(uid), tot = g.dust + t10, whole = Math.floor(tot / PIGGY_FRAC);
    db.prepare('UPDATE piggy SET dust=? WHERE user_id=?').run(tot - whole * PIGGY_FRAC, uid);
    if (whole > 0) { ledger(uid, whole, 'promo', null, null, reason); addWager(uid, whole); }
    return user(uid).balance;
  }
  function collect(uid) {
    const g = settle(uid), whole = Math.floor(g.ready / PIGGY_FRAC);
    if (whole <= 0) fail(g.ready > 0 ? 'Collect once at least 1 VC is ready. Keep playing.' : 'Nothing to collect yet. Play games to release your bonus.', 409);
    db.prepare('UPDATE piggy SET ready=ready-?,total_out=total_out+? WHERE user_id=?').run(whole * PIGGY_FRAC, whole * PIGGY_FRAC, uid);
    const balance = ledger(uid, whole, 'promo', null, null, 'Piggy bank bonus'); addWager(uid, whole);
    return { amount: whole, balance };
  }
  const claim = (uid, kind, ref, amount) => {
    try { db.prepare('INSERT INTO promo_claims(user_id,kind,ref,amount,created) VALUES(?,?,?,?,?)').run(uid, kind, String(ref), amount, Date.now()); }
    catch (e) { if (String(e.code).startsWith('SQLITE_CONSTRAINT')) fail('You already collected this.', 409); throw e; }
  };
  const claimed = (uid, kind, ref) => !!db.prepare('SELECT 1 FROM promo_claims WHERE user_id=? AND kind=? AND ref=?').get(uid, kind, String(ref));
  const winOf = (uid, game) => db.prepare('SELECT COALESCE(SUM(CASE WHEN payout>bet THEN payout-bet ELSE 0 END),0) n FROM rounds WHERE user_id=? AND game=? AND status=\'done\'').get(uid, game).n;
  const winAll = uid => db.prepare('SELECT COALESCE(SUM(CASE WHEN payout>bet THEN payout-bet ELSE 0 END),0) n FROM rounds WHERE user_id=? AND status=\'done\'').get(uid).n;

  function vip(u, now) {
    const d = dayKey(now), w = weekKey(d), m = monthKey(now), lv = u.level;
    const mk = (kind, ref, reset) => ({ kind, amount: GIFTS[kind][lv - 1] || 0, claimed: claimed(u.id, 'vip_' + kind, ref), resetAt: reset });
    return { level: lv, name: u.levelName, gifts: [mk('daily', d, dayStart(d + 1)), mk('weekly', w, dayStart(w * 7 - 3 + 7)), mk('monthly', m, monthStart(m + 1))] };
  }
  function tasks(u) {
    const items = TASKS.map(t => {
      if (t.kind === 'flag') { const done = t.id === 'email' ? !!u.verified : db.prepare('SELECT COUNT(*) n FROM payment_accounts WHERE user_id=?').get(u.id).n > 0; return { id: t.id, title: t.title, done, progress: done ? 1 : 0, target: 1 }; }
      const p = Math.min(t.target, Math.floor(winOf(u.id, t.game))); return { id: t.id, title: t.title, done: p >= t.target, progress: p, target: t.target, game: t.game };
    });
    return { reward: TASK_REWARD, claimed: claimed(u.id, 'tasks', '1'), items, allDone: items.every(i => i.done) };
  }
  function scratch(u) {
    const now = Date.now(), today = dayKey(now), g = ensure(u.id);
    if (u.role === 'player') {
      /* a pack of 30 cards for every level reached after the first visit (no back-pay for levels that were already reached) */
      if (!g.lvl_seen) db.prepare('UPDATE piggy SET lvl_seen=? WHERE user_id=?').run(u.level, u.id);
      else if (u.level > g.lvl_seen) {
        const ins = db.prepare('INSERT OR IGNORE INTO scratch_cards(user_id,idx,kind,created) VALUES(?,?,?,?)');
        for (let L = g.lvl_seen + 1; L <= u.level; L++) for (let i = 0; i < PACK; i++) ins.run(u.id, 100000 + L * 100 + i, 'level', now);
        db.prepare('UPDATE piggy SET lvl_seen=? WHERE user_id=?').run(u.level, u.id);
      }
    }
    const left = db.prepare("SELECT COUNT(*) n FROM scratch_cards WHERE user_id=? AND kind='level' AND scratched IS NULL").get(u.id).n;
    const usedToday = db.prepare("SELECT COUNT(*) n FROM scratch_cards WHERE user_id=? AND kind='level' AND scratched>=?").get(u.id, dayStart(today)).n > 0;
    const total = db.prepare("SELECT COUNT(*) n FROM scratch_cards WHERE user_id=? AND kind='level'").get(u.id).n;
    return { level: u.level, max: maxFor(u.level), both: bothFor(u.level), tiers: scratchTiers(u.level).map(t => [t.lo, t.hi, t.kind]), levels: SCRATCH_MAX.map((m, i) => ({ level: i + 1, max: m, both: BOTH_P[i] })),
      pack: PACK, unscratched: left, total, dailyDone: usedToday, canScratch: left > 0 && !usedToday, resetAt: dayStart(today + 1), nextLevel: u.level < SCRATCH_MAX.length ? u.level + 1 : null };
  }
  function cards(u, now) {
    const t = dayKey(now), mine = db.prepare('SELECT * FROM user_cards WHERE user_id=? ORDER BY id DESC LIMIT 20').all(u.id).map(c => {
      const p = PLANS[c.plan], d = t - c.start_day, running = c.claimed < p.days && d <= p.days;
      return { id: c.id, plan: c.plan, name: p.name, daily: p.daily, days: p.days, claimed: c.claimed, running, canClaim: running && d >= 1 && c.last_day !== t, today: c.last_day === t, daysLeft: running ? Math.max(0, p.days - d + 1) : 0 };
    });
    return { plans: Object.values(PLANS), mine, running: Object.fromEntries(Object.keys(PLANS).map(k => [k, mine.some(c => c.plan === k && c.running)])) };
  }
  function checkin(u, now) {
    const t = dayKey(now), row = db.prepare('SELECT * FROM checkin WHERE user_id=?').get(u.id);
    const today = !!row && row.last_day === t, alive = !!row && (row.last_day === t || row.last_day === t - 1);
    const streak = alive ? row.streak : 0;
    const done = today ? ((streak - 1) % 7) + 1 : streak % 7;
    return { rewards: CHECKIN, streak, done, today, next: today ? null : CHECKIN[streak % 7], resetAt: dayStart(t + 1) };
  }
  const state = u => {
    const now = Date.now(), fresh = user(u.id);
    return { on: on(), wagerX: setting('promo_wager', 2), vip: vip(fresh, now), tasks: tasks(fresh), scratch: scratch(fresh), cards: cards(fresh, now), checkin: checkin(fresh, now), balance: fresh.balance, piggy: piggyInfo(u.id) };
  };
  app.get('/api/promo', auth, (req, res) => { if (req.user.role !== 'player') return res.json({ on: false }); res.json(state(req.user)); });
  app.get('/api/promo/summary', auth, (req, res) => {
    const u = user(req.user.id), bonus = db.prepare("SELECT COALESCE(SUM(amount),0) n FROM promo_claims WHERE user_id=? AND kind!='card_buy'").get(u.id).n;
    const m = String(u.phone || ''), i = m.indexOf('@');
    const bx = db.prepare('SELECT mobile,mobile_verified,verified FROM users WHERE id=?').get(u.id), isE = i > 0;
    res.json({ emailState: isE ? (bx.verified ? 'verified' : 'unverified') : 'none', mobile: bx.mobile ? bx.mobile.slice(0, 4) + '•••••' + bx.mobile.slice(-3) : '', mobileVerified: !!bx.mobile_verified, level: u.level, levelName: u.levelName, uid: u.uid, name: u.name, avatar: u.avatar || 0, deposited: u.dep_total, winnings: winAll(u.id), cash: u.balance, bonus, email: m.startsWith('guest:') ? 'Quick-play account' : i > 0 ? m.slice(0, Math.min(2, i)) + '***' + m.slice(i) : m.replace(/^(.{4}).*(.{3})$/, '$1***$2'), wager: Math.max(0, u.wager_target - wageredTotal(u.id)) });
  });

  app.post('/api/promo/vip', auth, mutation('pvip', req => {
    gate(req); const kind = req.body.kind; if (!GIFTS[kind]) fail('Unknown gift.');
    const u = user(req.user.id), now = Date.now(), amount = GIFTS[kind][u.level - 1] || 0;
    if (!amount) fail('Reach VIP 2 to unlock gifts. Levels rise as you deposit.', 403);
    const d = dayKey(now), ref = kind === 'daily' ? d : kind === 'weekly' ? weekKey(d) : monthKey(now);
    claim(u.id, 'vip_' + kind, ref, amount);
    return { ok: true, amount, balance: pay(u.id, amount, 'VIP ' + kind + ' gift') };
  }));
  app.post('/api/promo/checkin', auth, mutation('pcheckin', req => {
    gate(req); const u = user(req.user.id), now = Date.now(), t = dayKey(now), c = checkin(u, now);
    if (c.today) fail('You already checked in today. Come back tomorrow.', 409);
    const amount = CHECKIN[c.streak % 7];
    claim(u.id, 'checkin', t, amount);
    db.prepare('INSERT INTO checkin(user_id,last_day,streak) VALUES(?,?,?) ON CONFLICT(user_id) DO UPDATE SET last_day=excluded.last_day,streak=excluded.streak').run(u.id, t, c.streak + 1);
    return { ok: true, amount, streak: c.streak + 1, balance: pay(u.id, amount, 'Daily check-in day ' + (c.streak % 7 + 1)) };
  }));
  app.post('/api/promo/code', auth, mutation('pcode', req => {
    gate(req);
    const r = app.locals.redeemCode(req.user.id, req.body.code, pay);
    return { ok: true, amount: r.amount, balance: r.balance };
  }));
  app.post('/api/promo/tasks', auth, mutation('ptasks', req => {
    gate(req); const u = user(req.user.id), t = tasks(u);
    if (!t.allDone) fail('Finish every task first.', 409);
    claim(u.id, 'tasks', '1', TASK_REWARD);
    return { ok: true, amount: TASK_REWARD, balance: pay(u.id, TASK_REWARD, 'Free bonus tasks') };
  }));
  app.post('/api/promo/scratch', auth, mutation('pscratch', req => {
    gate(req); const u = user(req.user.id), st = scratch(u);
    if (st.unscratched <= 0) fail('You have no scratch cards. You get a pack of 30 every time your level goes up.', 409);
    if (st.dailyDone) fail('One card per day. Come back tomorrow for the next card.', 409);
    const card = db.prepare("SELECT * FROM scratch_cards WHERE user_id=? AND kind='level' AND scratched IS NULL ORDER BY id LIMIT 1").get(u.id);
    const pr = drawCard(u.level), cash = pr.cash, bonus = pr.bonus;
    db.prepare('UPDATE scratch_cards SET prize=?,cash=?,bonus=?,scratched=? WHERE id=?').run(cash + bonus, cash, bonus, Date.now(), card.id);
    claim(u.id, 'scratch', card.id, Math.round((cash + bonus) / PIGGY_FRAC));
    let balance = user(u.id).balance;
    if (cash > 0) balance = payCashT10(u.id, cash, 'Scratch card VC');
    if (bonus > 0) payBonusT10(u.id, bonus);
    return { ok: true, cash: cash / PIGGY_FRAC, bonus: bonus / PIGGY_FRAC, balance, piggy: piggyInfo(u.id), left: st.unscratched - 1, resetAt: st.resetAt };
  }));
  app.get('/api/piggy', auth, (req, res) => { if (req.user.role !== 'player') return res.json({ on: false }); res.set('Cache-Control', 'no-store').json({ on: on(), ...piggyInfo(req.user.id) }); });
  app.post('/api/piggy/collect', auth, mutation('pgcollect', req => { gate(req); const r = collect(req.user.id); return { ok: true, amount: r.amount, balance: r.balance, piggy: piggyInfo(req.user.id) }; }));
  app.post('/api/promo/card/buy', auth, mutation('pcbuy', req => {
    gate(req); const p = PLANS[req.body.plan]; if (!p) fail('Unknown card.');
    const u = user(req.user.id), now = Date.now();
    if (cards(u, now).running[p.id]) fail('You already have a ' + p.name + ' running.', 409);
    ledger(u.id, -p.price, 'card_buy', null, null, p.name + ' purchase');
    db.prepare('INSERT INTO user_cards(user_id,plan,created,start_day) VALUES(?,?,?,?)').run(u.id, p.id, now, dayKey(now));
    claim(u.id, 'card_buy', 'b' + now + p.id, 0);
    return { ok: true, now: p.now, balance: pay(u.id, p.now, p.name + ': instant bonus') };
  }));
  app.post('/api/promo/card/claim', auth, mutation('pcclaim', req => {
    gate(req); const u = user(req.user.id), now = Date.now(), t = dayKey(now);
    const c = db.prepare('SELECT * FROM user_cards WHERE id=? AND user_id=?').get(req.body.id, u.id); if (!c) fail('Card not found.', 404);
    const p = PLANS[c.plan], d = t - c.start_day;
    if (c.claimed >= p.days || d > p.days) fail('This card has ended.', 409);
    if (d < 1) fail('Daily bonus starts tomorrow.', 409);
    if (c.last_day === t) fail('Already collected today. Come back tomorrow.', 409);
    db.prepare('UPDATE user_cards SET claimed=claimed+1,last_day=? WHERE id=?').run(t, c.id);
    claim(u.id, 'card_day', c.id + ':' + t, p.daily);
    return { ok: true, amount: p.daily, balance: pay(u.id, p.daily, p.name + ': daily bonus') };
  }));

  /* ---------- administrator overview of what promotions cost ---------- */
  app.get('/api/admin/promo-stats', auth, admin, (req, res) => {
    const by = db.prepare("SELECT kind,COUNT(*) n,COALESCE(SUM(amount),0) vc FROM promo_claims WHERE kind!='card_buy' GROUP BY kind").all();
    res.json({ on: on(), byKind: by, total: by.reduce((a, r) => a + r.vc, 0), cardsSold: db.prepare('SELECT plan,COUNT(*) n FROM user_cards GROUP BY plan').all(), plans: Object.values(PLANS), wagerX: setting('promo_wager', 2) });
  });
};
module.exports.PLANS = PLANS; module.exports.GIFTS = GIFTS; module.exports.SCRATCH_MAX = SCRATCH_MAX; module.exports.scratchTiers = scratchTiers; module.exports.drawCard = drawCard; module.exports.BOTH_P = BOTH_P; module.exports.PACK = PACK; module.exports.TASKS = TASKS;
