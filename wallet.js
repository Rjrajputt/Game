'use strict';
/* VC wallet: deposits, withdrawals to linked accounts (transaction password), wager rule, agent/referral commission,
   records (bets / profit & loss / transactions), big-win feed, APK download pages and wallet settings.
   There is NO payment processing here. A player files a request, the administrator checks it in the control room
   and approves or rejects it. Every change goes through the atomic ledger and the audit log. */
const fs = require('fs'), path = require('path'), crypto = require('crypto');

const DEFAULTS = {
  pay_info: 'Ask your administrator how to send your payment. After you pay, enter the transaction ID or sender number in the request.',
  wd_info: 'Pick an amount, choose your linked account and enter your transaction password.',
  dep_min: '100', dep_max: '100000', wd_options: '100,300,500,1000,2000,5000,10000,50000',
  wager_mult: '1', ref_percent: '10', ref_min_dep: '500', signup_bonus: '0', share_url: '',
  wd_daily: '3', cwd_min: '1000', cwd_max: '10000', cwd_daily: '5', ref_bet_bp: '100', ref_l1_bp: '18', ref_l2_bp: '6', promo_on: '1', promo_wager: '2'
};
const NUM = ['dep_min', 'dep_max', 'wager_mult', 'ref_percent', 'ref_min_dep', 'signup_bonus'];
const NUM2 = ['wd_daily', 'cwd_min', 'cwd_max', 'cwd_daily', 'ref_l1_bp', 'ref_l2_bp', 'promo_on', 'promo_wager'];
const TZ = 5 * 3600000; /* Pakistan time */
const dayKey = ms => Math.floor((ms + TZ) / 86400000), dayStart = k => k * 86400000 - TZ;
const GAME_NAMES = {
  dragon: 'Dragon’s Vault', safari: 'Savannah Gold', tiger: 'Tiger’s Fortune', buffalo: 'Thunder Buffalo', forest: 'Enchanted Forest', egypt: 'Pharaoh’s Treasure', kemet: 'Crowns of Kemet', climber: 'Rock Climber', crash: 'Skybound', chicken: 'Chicken Crossing', plinko: 'Prism Plinko',
  roulette: 'Royal Roulette', dragontiger: 'Dragon vs Tiger', updown: '7 Up Down', blackjack: 'Sitara Blackjack', trio: 'Trio Royale',
  mines: 'Gem Mines', tower: 'Sky Tower', hilo: 'Hi-Lo Cards', dice: 'Lucky Dice', limbo: 'Star Limbo', coin: 'Royal Coin', wheel: 'Fortune Wheel', keno: 'Lucky Keno', scratch: 'Golden Scratch', fruit: 'Fruit Frenzy',
  andar: 'Andar Bahar', baccarat: 'Baccarat', sicbo: 'Sic Bo', poker: 'Royal Poker',
  patti: 'Teen Patti Classic', muflis: 'Muflis Patti', jokerpatti: 'Joker Patti', redblack: 'Red vs Black', war: 'Card War', jhandi: 'Jhandi Munda', horse: 'Royal Derby', rally: 'Rally Wheel'
};
const METHODS = { easypaisa: 'Easypaisa', jazzcash: 'JazzCash', bank: 'Bank account' };

function readSet(db, k) {
  const r = db.prepare('SELECT value FROM settings WHERE key=?').get(k);
  if (r) return r.value;
  if (k === 'signup_bonus' && process.env.SIGNUP_BONUS) return String(Number(process.env.SIGNUP_BONUS) || 0);
  return DEFAULTS[k];
}
function readConfig(db) {
  const c = {};
  for (const k of Object.keys(DEFAULTS)) c[k] = NUM.includes(k) || NUM2.includes(k) ? Number(readSet(db, k)) : readSet(db, k);
  c.wd_options = String(readSet(db, 'wd_options')).split(',').map(Number).filter(n => Number.isInteger(n) && n > 0);
  if (!c.wd_options.length) c.wd_options = DEFAULTS.wd_options.split(',').map(Number);
  return c;
}
const wageredTotal = (db, id) => db.prepare('SELECT COALESCE(SUM(bet),0) n FROM rounds WHERE user_id=?').get(id).n;

module.exports = function mountWallet(app, { db, auth, admin, mutation, fail, user, ledger, authLimit, hashPassword, verifyPassword, asyncRoute }) {
  db.exec(`CREATE TABLE IF NOT EXISTS payment_requests(id INTEGER PRIMARY KEY AUTOINCREMENT,user_id INTEGER NOT NULL REFERENCES users(id),kind TEXT NOT NULL,amount INTEGER NOT NULL,details TEXT NOT NULL,status TEXT NOT NULL,note TEXT,created INTEGER NOT NULL,resolved INTEGER,actor INTEGER);
CREATE INDEX IF NOT EXISTS payreq_user ON payment_requests(user_id,id DESC);CREATE INDEX IF NOT EXISTS payreq_status ON payment_requests(status,id DESC);
CREATE TABLE IF NOT EXISTS payment_accounts(id INTEGER PRIMARY KEY AUTOINCREMENT,user_id INTEGER NOT NULL REFERENCES users(id),method TEXT NOT NULL,title TEXT NOT NULL,number TEXT NOT NULL,bank TEXT,created INTEGER NOT NULL,scope TEXT NOT NULL DEFAULT 'game',UNIQUE(user_id,scope,method,number));
CREATE TABLE IF NOT EXISTS commissions(id INTEGER PRIMARY KEY AUTOINCREMENT,user_id INTEGER NOT NULL REFERENCES users(id),from_user INTEGER NOT NULL REFERENCES users(id),amount INTEGER NOT NULL,deposit_amount INTEGER NOT NULL,request_id INTEGER,created INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS comm_up ON commissions(user_id,created DESC);
CREATE TABLE IF NOT EXISTS ref_hourly(user_id INTEGER NOT NULL,bucket INTEGER NOT NULL,bet_sum INTEGER NOT NULL DEFAULT 0,bettors INTEGER NOT NULL DEFAULT 0,commission INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(user_id,bucket));
CREATE TABLE IF NOT EXISTS ref_bettors(user_id INTEGER NOT NULL,bucket INTEGER NOT NULL,member INTEGER NOT NULL,PRIMARY KEY(user_id,bucket,member));`);
/* v51: the main-game payout accounts and the commission payout accounts are two separate lists (old rows stay in the game list) */
try {
  if (!db.prepare('PRAGMA table_info(payment_accounts)').all().some(c => c.name === 'scope')) {
    db.exec(`BEGIN; CREATE TABLE payment_accounts_n(id INTEGER PRIMARY KEY AUTOINCREMENT,user_id INTEGER NOT NULL REFERENCES users(id),method TEXT NOT NULL,title TEXT NOT NULL,number TEXT NOT NULL,bank TEXT,created INTEGER NOT NULL,scope TEXT NOT NULL DEFAULT 'game',UNIQUE(user_id,scope,method,number));
      INSERT INTO payment_accounts_n(id,user_id,method,title,number,bank,created,scope) SELECT id,user_id,method,title,number,bank,created,'game' FROM payment_accounts;
      DROP TABLE payment_accounts; ALTER TABLE payment_accounts_n RENAME TO payment_accounts; COMMIT;`);
  }
} catch (e) { try { db.exec('ROLLBACK'); } catch {} console.error('payment_accounts migration failed', e.message); }

  /* older databases allowed one commission per friend (UNIQUE); every deposit now earns commission */
  { const sql = (db.prepare("SELECT sql FROM sqlite_master WHERE name='commissions'").get() || {}).sql || '';
    if (/from_user INTEGER NOT NULL UNIQUE/.test(sql)) db.transaction(() => {
      db.exec('ALTER TABLE commissions RENAME TO commissions_old');
      db.exec('CREATE TABLE commissions(id INTEGER PRIMARY KEY AUTOINCREMENT,user_id INTEGER NOT NULL REFERENCES users(id),from_user INTEGER NOT NULL REFERENCES users(id),amount INTEGER NOT NULL,deposit_amount INTEGER NOT NULL,request_id INTEGER,created INTEGER NOT NULL)');
      db.exec('INSERT INTO commissions SELECT id,user_id,from_user,amount,deposit_amount,request_id,created FROM commissions_old');
      db.exec('DROP TABLE commissions_old'); db.exec('CREATE INDEX IF NOT EXISTS comm_up ON commissions(user_id,created DESC)');
    })(); }
  { const cols = db.prepare('PRAGMA table_info(payment_requests)').all().map(c => c.name);
    if (!cols.includes('account')) db.exec('ALTER TABLE payment_requests ADD COLUMN account TEXT');
    if (!cols.includes('free_used')) db.exec('ALTER TABLE payment_requests ADD COLUMN free_used INTEGER NOT NULL DEFAULT 0');
    if (!cols.includes('source')) db.exec('ALTER TABLE payment_requests ADD COLUMN source TEXT'); }

  const config = () => readConfig(db);
  /* v45: new default limits are applied once, afterwards the administrator can change them freely */
  if (!db.prepare("SELECT 1 FROM settings WHERE key='limits_v45'").get()) {
    const up0 = db.prepare('INSERT INTO settings VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value');
    for (const [k, v] of Object.entries({ wd_options: '100,300,500,1000,2000,5000,10000,50000', wd_daily: '3', cwd_min: '1000', cwd_max: '10000', cwd_daily: '5', limits_v45: '1' })) up0.run(k, v);
  }
  const audit = (actor, target, action, detail) => db.prepare('INSERT INTO audit(actor,target,action,detail,created) VALUES(?,?,?,?,?)').run(actor, target, action, detail, Date.now());
  const playerOnly = req => { if (req.user.role !== 'player') fail('Use a player account for the wallet.'); };
  const text = (v, min, max, label) => { const s = String(v ?? '').replace(/\s+/g, ' ').trim(); if (s.length < min || s.length > max) fail(label + ' must be ' + min + '–' + max + ' characters.'); return s; };
  const wagerInfo = u => { const w = wageredTotal(db, u.id); return { target: u.wager_target, wagered: w, left: Math.max(0, u.wager_target - w) }; };
  const pub = r => ({ held: !!r.held && r.status === 'pending', id: r.id, kind: r.kind, source: r.source || null, amount: r.amount, details: r.details, status: r.status, note: r.note || '', created: r.created, resolved: r.resolved });
  const mask = p => { p = String(p || ''); const i = p.indexOf('@'); return i > 0 ? p.slice(0, Math.min(2, i)) + '***' + p.slice(i) : p.replace(/^(.{4}).*(.{3})$/, '$1***$2'); };

  /* ---------- transaction password ---------- */
  async function checkTx(id, pw) {
    const row = db.prepare('SELECT tx_password,tx_fails,tx_lock FROM users WHERE id=?').get(id);
    if (!row.tx_password) fail('Set your transaction password first (Member → Security Center).');
    if (row.tx_lock > Date.now()) fail('Too many wrong transaction passwords. Try again in ' + Math.ceil((row.tx_lock - Date.now()) / 60000) + ' min.', 429);
    if (typeof pw !== 'string' || !pw || pw.length > 64 || !(await verifyPassword(pw, row.tx_password))) {
      const f = row.tx_fails + 1;
      db.prepare('UPDATE users SET tx_fails=?,tx_lock=? WHERE id=?').run(f >= 5 ? 0 : f, f >= 5 ? Date.now() + 15 * 60000 : 0, id);
      fail(f >= 5 ? 'Too many wrong transaction passwords. Locked for 15 minutes.' : 'Wrong transaction password. ' + (5 - f) + ' tries left.', f >= 5 ? 429 : 400);
    }
    if (row.tx_fails) db.prepare('UPDATE users SET tx_fails=0 WHERE id=?').run(id);
  }
  /* verified outside the idempotency transaction so wrong-attempt counters survive; the secret never reaches the request log */
  const txGate = asyncRoute(async (req, res, next) => { playerOnly(req); const pw = req.body && req.body.txpw; if (req.body) delete req.body.txpw; await checkTx(req.user.id, pw); next(); });
  const noTx = (req, res, next) => { playerOnly(req); if (req.body) delete req.body.txpw; next(); };
  /* the ID-card number is lifted out of the body before the idempotency log can store it */
  const cnicGate = (req, res, next) => { req._cnic = req.body && req.body.cnic; if (req.body) delete req.body.cnic; next(); };
  const safe = () => app.locals.safety;
  const needPhone = req => { if (!safe().phoneOk(req.user.id)) fail('Verify your email first (Menu → Verify email). This protects your money.', 403); };
  const pwOk = v => typeof v === 'string' && v.length >= 6 && v.length <= 32;

  app.post('/api/txpw/set', auth, authLimit, asyncRoute(async (req, res) => {
    playerOnly(req); const row = db.prepare('SELECT password,tx_password FROM users WHERE id=?').get(req.user.id);
    if (row.tx_password) fail('A transaction password is already set. Use “change” instead.', 409);
    if (!pwOk(req.body.password)) fail('The transaction password must be 6–32 characters.');
    if (typeof req.body.login !== 'string' || !(await verifyPassword(req.body.login, row.password))) fail('Your login password is not correct.');
    if (await verifyPassword(req.body.password, row.password)) fail('The transaction password must be different from your login password.');
    db.prepare('UPDATE users SET tx_password=?,tx_fails=0,tx_lock=0 WHERE id=?').run(await hashPassword(req.body.password), req.user.id);
    audit(req.user.id, req.user.id, 'txpw_set', '{}'); res.json({ ok: true });
  }));
  app.post('/api/txpw/change', auth, authLimit, asyncRoute(async (req, res) => {
    playerOnly(req); await checkTx(req.user.id, req.body.current);
    if (!pwOk(req.body.password)) fail('The new transaction password must be 6–32 characters.');
    const row = db.prepare('SELECT password FROM users WHERE id=?').get(req.user.id);
    if (await verifyPassword(req.body.password, row.password)) fail('The transaction password must be different from your login password.');
    db.prepare('UPDATE users SET tx_password=? WHERE id=?').run(await hashPassword(req.body.password), req.user.id);
    audit(req.user.id, req.user.id, 'txpw_change', '{}'); res.json({ ok: true });
  }));

  /* ---------- linked accounts ---------- */
  const accounts = (id, scope = 'game') => db.prepare('SELECT id,method,title,number,bank,created FROM payment_accounts WHERE user_id=? AND scope=? ORDER BY id').all(id, scope);
  const scopeOf = req => (req.body && req.body.scope === 'commission' ? 'commission' : 'game');
  app.post('/api/accounts/add', auth, noTx, cnicGate, mutation('acadd', req => {
    needPhone(req);
    const cnic = safe().normCnic(req._cnic); if (!cnic) fail('Enter your 13-digit ID card (CNIC) number, digits only.');
    const h = safe().cnicHash(cnic), mine = db.prepare('SELECT cnic_hash FROM users WHERE id=?').get(req.user.id);
    if (mine.cnic_hash && mine.cnic_hash !== h) fail('This ID card number is different from the one already linked to your game account. Use the same ID card or contact Support.', 409);
    if (!mine.cnic_hash && db.prepare('SELECT 1 FROM users WHERE cnic_hash=?').get(h)) fail('This ID card is already linked to another game account. One ID card can be used for one account only. Contact Support if this is a mistake.', 409);
    const scope = scopeOf(req), method = req.body.method; if (!METHODS[method]) fail('Choose Easypaisa, JazzCash or Bank account.');
    const title = text(req.body.title, 3, 40, 'The account holder name'); let number = String(req.body.number || '').replace(/[\s-]/g, ''), bank = null;
    if (method === 'bank') { bank = text(req.body.bank, 2, 40, 'The bank name'); number = number.toUpperCase(); if (!/^[A-Z0-9]{8,34}$/.test(number)) fail('Enter the bank account number or IBAN (8–34 letters/digits).'); }
    else { if (/^\+92\d{10}$/.test(number)) number = '0' + number.slice(3); else if (/^92\d{10}$/.test(number)) number = '0' + number.slice(2); if (!/^03\d{9}$/.test(number)) fail('Enter the ' + METHODS[method] + ' mobile number like 03001234567.'); }
    if (db.prepare('SELECT COUNT(*) n FROM payment_accounts WHERE user_id=? AND scope=?').get(req.user.id, scope).n >= 3) fail('You can link up to 3 accounts. Ask Support to remove one first.', 409);
    if (db.prepare('SELECT 1 FROM payment_accounts WHERE scope=? AND method=? AND number=? AND user_id!=?').get(scope, method, number, req.user.id)) fail('This account number is already linked to another game account.', 409);
    try {
      db.prepare('INSERT INTO payment_accounts(user_id,method,title,number,bank,created,scope) VALUES(?,?,?,?,?,?,?)').run(req.user.id, method, title, number, bank, Date.now(), scope);
      if (!mine.cnic_hash) db.prepare('UPDATE users SET cnic_hash=?,cnic_enc=? WHERE id=?').run(h, safe().encrypt(cnic), req.user.id);
    }
    catch (e) { if (String(e.code).startsWith('SQLITE_CONSTRAINT')) fail('This account or ID card is already linked.', 409); throw e; }
    return { ok: true, accounts: accounts(req.user.id, scope) };
  }));
  /* players cannot delete linked accounts themselves: removal is a support request (ID check) */
  app.post('/api/accounts/delete', auth, (req, res) => fail('To protect your money, a linked account can only be removed by Support. Open Support → Bank account removal.', 403));

  /* ---------- withdrawal limits (Pakistan-time days) ---------- */
  const usedToday = (uid, commission) => db.prepare(`SELECT COUNT(*) n FROM payment_requests WHERE user_id=? AND kind='withdraw' AND ${commission ? "source='commission'" : "(source IS NULL OR source!='commission')"} AND status IN ('pending','approved') AND created>=?`).get(uid, dayStart(dayKey(Date.now()))).n;
  const limitsOf = (uid, c = config()) => ({ wd: { daily: c.wd_daily, used: usedToday(uid, false) }, cwd: { min: c.cwd_min, max: c.cwd_max, daily: c.cwd_daily, used: usedToday(uid, true) } });
  /* shared checks for any payout: verified email, a linked account that is old enough */
  function payoutAccount(req, u, scope = 'game') {
    needPhone(req);
    const acc = db.prepare('SELECT * FROM payment_accounts WHERE id=? AND user_id=? AND scope=?').get(req.body.accountId, u.id, scope);
    if (!acc) fail(scope === 'commission' ? 'Link a commission payout account first (Withdraw Details → Withdraw Method), then select it.' : 'Link a payout account first (Wallet → Withdraw → Link account), then select it.');
    const hold = safe().holdHours() * 3600000, left = acc.created + hold - Date.now();
    if (hold && left > 0) fail('For your safety a newly linked account can be used for withdrawals after ' + safe().holdHours() + ' hours. Try again in about ' + (left > 3600000 ? Math.ceil(left / 3600000) + ' hours' : Math.ceil(left / 60000) + ' minutes') + '.', 409);
    return acc;
  }
  const snapOf = (acc, u) => ({ method: acc.method, methodName: METHODS[acc.method], title: acc.title, number: acc.number, bank: acc.bank, cnic: safe().mask(safe().cnicOf(u.id)) });
  const detailOf = acc => METHODS[acc.method] + ' · ' + acc.title + ' · ' + acc.number + (acc.bank ? ' · ' + acc.bank : '');

  /* ---------- wallet ---------- */
  app.get('/api/wallet', auth, (req, res) => {
    const c = config(), u = user(req.user.id), w = wagerInfo(u);
    res.json({
      balance: u.balance, hasTx: !!u.has_tx, commission: u.commission, limits: limitsOf(u.id, c), free: Math.min(u.free_vc, u.balance), wager: w,
      config: { pay_info: c.pay_info, wd_info: c.wd_info, dep_min: c.dep_min, dep_max: c.dep_max, wd_options: c.wd_options, wager_mult: c.wager_mult, ref_min_dep: c.ref_min_dep, ref_percent: c.ref_percent, hold_hours: safe().holdHours() },
      accounts: accounts(u.id), cAccounts: accounts(u.id, 'commission'),
      requests: db.prepare('SELECT * FROM payment_requests WHERE user_id=? ORDER BY id DESC LIMIT 100').all(u.id).map(pub)
    });
  });

  app.post('/api/wallet/deposit', auth, mutation('wdeposit', req => {
    playerOnly(req); const c = config(), amount = req.body.amount;
    if (!Number.isInteger(amount) || amount < c.dep_min || amount > c.dep_max) fail('Deposit between ' + c.dep_min.toLocaleString('en-US') + ' and ' + c.dep_max.toLocaleString('en-US') + ' VC (whole numbers).');
    const ref = text(req.body.reference, 4, 120, 'The payment reference');
    if (db.prepare("SELECT COUNT(*) n FROM payment_requests WHERE user_id=? AND kind='deposit' AND status='pending'").get(req.user.id).n >= 3) fail('You already have 3 deposit requests waiting. Wait for the administrator to check them.', 409);
    const id = db.prepare("INSERT INTO payment_requests(user_id,kind,amount,details,status,created) VALUES(?,?,?,?,'pending',?)").run(req.user.id, 'deposit', amount, ref, Date.now()).lastInsertRowid;
    return { ok: true, id };
  }));

  app.post('/api/wallet/withdraw', auth, txGate, mutation('wwithdraw', req => {
    needPhone(req); { const b = app.locals.wdBlock(req.user.id, false); if (b) fail(b, 403); }
    const c = config(), amount = req.body.amount, u = user(req.user.id);
    if (!Number.isInteger(amount) || !c.wd_options.includes(amount)) fail('Choose one of the withdrawal amounts: ' + c.wd_options.map(n => n.toLocaleString('en-US')).join(', ') + ' VC.');
    const acc = payoutAccount(req, u);
    if (usedToday(u.id, false) >= c.wd_daily) fail('You can make ' + c.wd_daily + ' withdrawals per day and have used them all today. Try again tomorrow (Pakistan time).', 409);
    if (amount > u.balance) fail('You only have ' + u.balance.toLocaleString('en-US') + ' VC.');
    const w = wagerInfo(u), free = Math.min(u.free_vc, u.balance);
    if (w.left > 0 && amount > free) fail('Wager ' + w.left.toLocaleString('en-US') + ' more VC to unlock withdrawals' + (free ? ' (you can withdraw up to ' + free.toLocaleString('en-US') + ' VC of commission and bonus now)' : '') + '.', 409);
    if (db.prepare("SELECT COUNT(*) n FROM payment_requests WHERE user_id=? AND kind='withdraw' AND status='pending' AND (source IS NULL OR source!='commission')").get(u.id).n >= 2) fail('You already have 2 withdrawal requests waiting.', 409);
    if (db.prepare("SELECT 1 FROM rounds WHERE user_id=? AND status='active'").get(u.id)) fail('Finish your current round before withdrawing.', 409);
    const freeUsed = Math.min(u.free_vc, amount);
    const id = db.prepare("INSERT INTO payment_requests(user_id,kind,amount,details,status,created,account,free_used) VALUES(?,?,?,?,'pending',?,?,?)").run(u.id, 'withdraw', amount, detailOf(acc), Date.now(), JSON.stringify(snapOf(acc, u)), freeUsed).lastInsertRowid;
    db.prepare('UPDATE users SET free_vc=free_vc-? WHERE id=?').run(freeUsed, u.id);
    /* the VC is held immediately so it cannot be spent twice; it returns if the request is rejected or cancelled */
    const balance = ledger(u.id, -amount, 'withdraw_hold', null, null, 'Withdrawal request #' + id);
    return { ok: true, id, balance, limits: limitsOf(u.id, c) };
  }));

  /* commission is withdrawn straight from the Refer & Earn balance: no wager, its own daily limit and amount range */
  /* v46: commission withdrawals no longer ask for the transaction password */
  app.post('/api/agent/withdraw', auth, noTx, mutation('cwithdraw', req => {
    { const b = app.locals.wdBlock(req.user.id, true); if (b) fail(b, 403); }
    const c = config(), amount = req.body.amount, u = user(req.user.id);
    if (!Number.isInteger(amount) || amount < c.cwd_min || amount > c.cwd_max) fail('A commission withdrawal must be between ' + c.cwd_min.toLocaleString('en-US') + ' and ' + c.cwd_max.toLocaleString('en-US') + ' VC.');
    const acc = payoutAccount(req, u, 'commission');
    if (usedToday(u.id, true) >= c.cwd_daily) fail('You can make ' + c.cwd_daily + ' commission withdrawals per day and have used them all today. Try again tomorrow (Pakistan time).', 409);
    if (amount > u.commission) fail('Your commission balance is ' + u.commission.toLocaleString('en-US') + ' VC.', 409);
    if (!db.prepare('UPDATE users SET commission=commission-? WHERE id=? AND commission>=?').run(amount, u.id, amount).changes) fail('Commission changed. Try again.', 409);
    const id = db.prepare("INSERT INTO payment_requests(user_id,kind,amount,details,status,created,account,free_used,source) VALUES(?,?,?,?,'pending',?,?,0,'commission')").run(u.id, 'withdraw', amount, detailOf(acc), Date.now(), JSON.stringify(snapOf(acc, u))).lastInsertRowid;
    audit(u.id, u.id, 'commission_withdraw_request', JSON.stringify({ id, amount }));
    return { ok: true, id, commission: user(u.id).commission, limits: limitsOf(u.id, c) };
  }));

  const refund = (r, actor, why) => {
    if (r.source === 'commission') { db.prepare('UPDATE users SET commission=commission+? WHERE id=?').run(r.amount, r.user_id); return user(r.user_id).balance; }
    db.prepare('UPDATE users SET free_vc=free_vc+? WHERE id=?').run(r.free_used || 0, r.user_id);
    return ledger(r.user_id, r.amount, 'withdraw_refund', null, actor, why);
  };
  app.post('/api/wallet/cancel', auth, mutation('wcancel', req => {
    playerOnly(req); const r = db.prepare('SELECT * FROM payment_requests WHERE id=? AND user_id=?').get(req.body.id, req.user.id);
    if (!r) fail('Request not found.', 404); if (r.status !== 'pending') fail('This request was already ' + r.status + '.', 409);
    if (r.held) fail('This request is under review and cannot be cancelled right now. Contact Customer Support.', 409);
    db.prepare("UPDATE payment_requests SET status='cancelled',resolved=? WHERE id=?").run(Date.now(), r.id);
    let balance = user(req.user.id).balance;
    if (r.kind === 'withdraw') balance = refund(r, null, 'Cancelled request #' + r.id);
    return { ok: true, balance, commission: user(req.user.id).commission };
  }));

  /* ---------- records ---------- */
  app.get('/api/records/bets', auth, (req, res) => {
    const before = Number(req.query.before) || 0;
    const rows = db.prepare('SELECT id,game,bet,payout,status,created FROM rounds WHERE user_id=? AND (?=0 OR created<?) ORDER BY created DESC LIMIT 30').all(req.user.id, before, before);
    res.json({ rows: rows.map(r => ({ ...r, name: GAME_NAMES[r.game] || r.game })), more: rows.length === 30 });
  });
  app.get('/api/records/ledger', auth, (req, res) => {
    const before = Number(req.query.before) || 0;
    const rows = db.prepare('SELECT id,delta,balance,kind,created,reason FROM ledger WHERE user_id=? AND (?=0 OR id<?) ORDER BY id DESC LIMIT 40').all(req.user.id, before, before);
    res.json({ rows, more: rows.length === 40 });
  });
  app.get('/api/records/pnl', auth, (req, res) => {
    const tz = Math.max(-840, Math.min(840, Number(req.query.tz) || 0)), since = Date.now() - 30 * 86400000;
    const days = db.prepare("SELECT strftime('%Y-%m-%d',created/1000+?*60,'unixepoch') day,COUNT(*) rounds,SUM(bet) wagered,SUM(payout) returned FROM rounds WHERE user_id=? AND status='done' AND created>? GROUP BY day ORDER BY day DESC LIMIT 30").all(tz, req.user.id, since);
    const games = db.prepare("SELECT game,COUNT(*) rounds,SUM(bet) wagered,SUM(payout) returned FROM rounds WHERE user_id=? AND status='done' AND created>? GROUP BY game ORDER BY wagered DESC").all(req.user.id, since);
    const tot = db.prepare("SELECT COUNT(*) rounds,COALESCE(SUM(bet),0) wagered,COALESCE(SUM(payout),0) returned FROM rounds WHERE user_id=? AND status='done'").get(req.user.id);
    res.json({ days: days.map(d => ({ ...d, net: d.returned - d.wagered })), games: games.map(g => ({ ...g, name: GAME_NAMES[g.game] || g.game, net: g.returned - g.wagered })), total: { ...tot, net: tot.returned - tot.wagered } });
  });

  /* ---------- bet commission: a small share of every stake a referred friend places (hourly buckets) ---------- */
  ledger.betHook = (memberId, amount) => {
    const m = db.prepare('SELECT referrer,dep_total FROM users WHERE id=?').get(memberId);
    if (!m || !m.referrer || !(m.dep_total >= Number(readSet(db, 'ref_min_dep')))) return;   /* only friends who have really deposited the minimum */
    const bucket = Math.floor(Date.now() / 3600000) * 3600000;
    const pay = (up, bp, lvl) => {
      if (!(bp > 0) || !up) return;
      db.prepare('UPDATE users SET commission_micro=commission_micro+? WHERE id=?').run(amount * bp, up);
      const whole = Math.floor(db.prepare('SELECT commission_micro n FROM users WHERE id=?').get(up).n / 10000);
      if (whole > 0) db.prepare('UPDATE users SET commission=commission+?,commission_micro=commission_micro-? WHERE id=?').run(whole, whole * 10000, up);
      db.prepare('INSERT INTO ref_hourly(user_id,bucket,bet_sum,bettors,commission,com2) VALUES(?,?,?,0,?,?) ON CONFLICT(user_id,bucket) DO UPDATE SET bet_sum=bet_sum+excluded.bet_sum,commission=commission+excluded.commission,com2=com2+excluded.com2').run(up, bucket, amount, whole, lvl === 2 ? whole : 0);
      if (db.prepare('INSERT OR IGNORE INTO ref_bettors(user_id,bucket,member) VALUES(?,?,?)').run(up, bucket, memberId).changes) db.prepare('UPDATE ref_hourly SET bettors=bettors+1 WHERE user_id=? AND bucket=?').run(up, bucket);
    };
    pay(m.referrer, Number(readSet(db, 'ref_l1_bp')), 1);
    const up2 = db.prepare('SELECT referrer FROM users WHERE id=?').get(m.referrer);
    if (up2 && up2.referrer && up2.referrer !== memberId) pay(up2.referrer, Number(readSet(db, 'ref_l2_bp')), 2);
  };
  const maskName = (name, uid) => (String(name || 'Player').replace(/[^\p{L}\p{N} ]/gu, '').trim().slice(0, 3) || 'Pla') + '***' + String(uid).slice(-2);

  /* ---------- agent / referral ---------- */
  app.get('/api/agent', auth, (req, res) => {
    playerOnly(req); const c = config(), u = user(req.user.id), now = Date.now(), t0 = dayStart(dayKey(now));
    const ex = db.prepare('SELECT mobile,mobile_verified,ref_joined FROM users WHERE id=?').get(u.id);
    if (process.env.REQUIRE_BINDING !== '1' && !(ex.ref_joined > 0)) { db.prepare('UPDATE users SET ref_joined=? WHERE id=?').run(now, u.id); ex.ref_joined = now; }   /* v54: Refer & Earn opens by itself */
    const members = db.prepare('SELECT m.id,m.uid,m.name,m.mobile,m.mobile_verified,m.created,m.dep_total,(SELECT MAX(created) FROM ledger WHERE user_id=m.id) last FROM users m WHERE m.referrer=? ORDER BY m.id DESC LIMIT 300').all(u.id);
    const agents = db.prepare(`SELECT m.uid,m.mobile,m.mobile_verified,
        (SELECT COUNT(*) FROM users x WHERE x.referrer=m.id) total,(SELECT COUNT(*) FROM users x WHERE x.referrer=m.id AND x.created>=?) today,
        (SELECT COALESCE(SUM(x.dep_total),0) FROM users x WHERE x.referrer=m.id) recharge,
        (SELECT COALESCE(SUM(l.delta),0) FROM ledger l JOIN users x ON x.id=l.user_id WHERE x.referrer=m.id AND l.kind IN ('deposit','seller_recv') AND l.created>=?) rechargeToday
      FROM users m WHERE m.referrer=? AND EXISTS(SELECT 1 FROM users x WHERE x.referrer=m.id) ORDER BY total DESC LIMIT 200`).all(t0, t0, u.id);
    const earnedBet = db.prepare('SELECT COALESCE(SUM(commission),0) n FROM ref_hourly WHERE user_id=?').get(u.id).n;
    const earnedLegacy = db.prepare('SELECT COALESCE(SUM(amount),0) n FROM commissions WHERE user_id=?').get(u.id).n;
    const todayRow = db.prepare('SELECT COALESCE(SUM(bet_sum),0) bet,COALESCE(SUM(commission),0) com FROM ref_hourly WHERE user_id=? AND bucket>=?').get(u.id, t0);
    const dayExpr = "strftime('%Y-%m-%d',(bucket+" + TZ + ")/1000,'unixepoch')";
    const days = db.prepare(`SELECT ${dayExpr} date,SUM(bet_sum) bet,SUM(commission) com,SUM(com2) com2 FROM ref_hourly WHERE user_id=? AND bucket>=? GROUP BY date ORDER BY date DESC`).all(u.id, now - 30 * 86400000);
    const rank = db.prepare('SELECT user_id,SUM(commission) tot FROM ref_hourly WHERE bucket>=? GROUP BY user_id HAVING tot>0 ORDER BY tot DESC LIMIT 10').all(t0)
      .map((r, i) => { const x = db.prepare('SELECT uid FROM users WHERE id=?').get(r.user_id); return { rank: i + 1, code: String(x.uid).slice(0, 2) + '**' + String(x.uid).slice(-2), amount: r.tot, invites: db.prepare('SELECT COUNT(*) n FROM users WHERE referrer=?').get(r.user_id).n, me: r.user_id === u.id }; });
    const mob = m => (m.mobile && m.mobile_verified > 0) ? m.mobile.slice(0, 4) + '•••••' + m.mobile.slice(-3) : '';
    res.json({
      code: u.uid, stored: u.commission, earned: earnedBet + earnedLegacy, shareUrl: c.share_url, minDeposit: c.ref_min_dep,
      rates: { l1: c.ref_l1_bp / 100, l2: c.ref_l2_bp / 100 },
      gate: { mobile: ex.mobile ? ex.mobile.slice(0, 4) + '•••••' + ex.mobile.slice(-3) : '', hasMobile: !!ex.mobile, verified: process.env.REQUIRE_BINDING !== '1' ? true : ex.mobile_verified > 0, joined: ex.ref_joined > 0 },
      today: { commission: todayRow.com, bet: todayRow.bet },
      members: members.map(m => ({ uid: m.uid, name: m.name, phone: mob(m), joined: m.created, valid: m.dep_total >= c.ref_min_dep, deposited: m.dep_total, active: !!(m.last && m.last >= now - 7 * 86400000), last: m.last || m.created })),
      agents: agents.map(a => ({ uid: a.uid, phone: mob(a), total: a.total, today: a.today, recharge: a.recharge, rechargeToday: a.rechargeToday })),
      total: db.prepare('SELECT COUNT(*) n FROM users WHERE referrer=?').get(u.id).n, valid: members.filter(m => m.dep_total >= c.ref_min_dep).length, activeNow: members.filter(m => m.last && m.last >= t0).length,
      hours: db.prepare('SELECT bucket,bet_sum bet,bettors,commission,com2 FROM ref_hourly WHERE user_id=? ORDER BY bucket DESC LIMIT 72').all(u.id),
      days, ranking: rank, myToday: todayRow.com,
      limits: limitsOf(u.id, c), accounts: accounts(u.id, 'commission'), hasTx: !!u.has_tx,
      block: app.locals.wdBlock ? app.locals.wdBlock(u.id, true) : '',
      seller: (() => { try { return !!db.prepare('SELECT 1 FROM sellers WHERE user_id=?').get(u.id); } catch { return false; } })(),
      requests: db.prepare("SELECT * FROM payment_requests WHERE user_id=? AND source='commission' ORDER BY id DESC LIMIT 40").all(u.id).map(pub)
    });
  });
  /* commission is no longer moved into the game wallet: it is withdrawn from Refer & Earn > Withdraw */
  app.post('/api/agent/transfer', auth, mutation('atransfer', () => fail('Commission is paid out from Refer & Earn → Withdraw. It cannot be moved into the game wallet.', 410)));

  require('./trust')(app, { db, auth, admin, fail, GAME_NAMES });

  /* ---------- big-win feed (real rounds only, names masked) ---------- */
  let feed = { at: 0, items: [] };
  app.get('/api/winners', auth, (req, res) => {
    if (Date.now() - feed.at > 10000) {
      const rows = db.prepare("SELECT r.game,r.bet,r.payout,r.created,u.name,u.uid FROM rounds r JOIN users u ON u.id=r.user_id WHERE u.role='player' AND r.status='done' AND r.payout-r.bet>=300 AND r.payout>=r.bet*2 AND r.created>? ORDER BY r.created DESC LIMIT 25").all(Date.now() - 3 * 86400000);
      feed = { at: Date.now(), items: rows.map(r => ({ who: (String(r.name || 'Player').replace(/[^\p{L}\p{N} ]/gu, '').trim().slice(0, 3) || 'Pla') + '***' + String(r.uid).slice(-2), game: GAME_NAMES[r.game] || 'the arcade', won: r.payout - r.bet, bet: r.bet, at: r.created })) };
    }
    res.json({ items: feed.items });
  });

  /* ---------- administrator ---------- */
  app.get('/api/admin/requests', auth, admin, (req, res) => {
    const st = req.query.status === 'all' ? null : 'pending';
    const rows = db.prepare(`SELECT p.*,u.uid,u.name,u.phone,u.balance,u.wager_target,u.wd_frozen,u.cwd_frozen,u.id uid_row FROM payment_requests p JOIN users u ON u.id=p.user_id ${st ? "WHERE p.status='pending'" : ''} ORDER BY p.id DESC LIMIT 150`).all();
    res.json({
      pending: db.prepare("SELECT COUNT(*) n FROM payment_requests WHERE status='pending'").get().n,
      requests: rows.map(r => { let acc = null; try { acc = r.account ? JSON.parse(r.account) : null; } catch { } return { ...pub(r), uid: r.uid, name: r.name, phone: r.phone, balance: r.balance, actor: r.actor, holdReason: r.hold_reason || '', heldAt: r.held_at || 0, frozen: !!(r.source === 'commission' ? r.cwd_frozen : r.wd_frozen), account: acc, wagerLeft: Math.max(0, r.wager_target - wageredTotal(db, r.uid_row)) }; })
    });
  });

  app.post('/api/admin/request/resolve', auth, admin, mutation('wresolve', req => {
    const r = db.prepare('SELECT * FROM payment_requests WHERE id=?').get(req.body.id);
    if (!r) fail('Request not found.', 404); if (r.status !== 'pending') fail('This request was already ' + r.status + '.', 409);
    const approve = req.body.decision === 'approve'; if (!approve && req.body.decision !== 'reject') fail('Choose approve or reject.');
    if (req.user.role === 'staff') app.locals.staff.checkResolve(req, r, approve);
    if (approve && r.held) fail('This request is on hold. Release the hold first, then approve it.', 409);
    const note = String(req.body.note || '').trim(); if (note.length > 200 || (!approve && note.length < 5)) fail('A rejection needs a reason of 5–200 characters.');
    db.prepare('UPDATE payment_requests SET status=?,note=?,resolved=?,actor=? WHERE id=?').run(approve ? 'approved' : 'rejected', note, Date.now(), req.user.id, r.id);
    let reward = 0;
    if (r.kind === 'deposit' && approve) {
      const c = config(); ledger(r.user_id, r.amount, 'deposit', null, req.user.id, 'Deposit #' + r.id + (note ? ' · ' + note : ''));
      module.exports.addWager(db, r.user_id, r.amount);
      db.prepare('UPDATE users SET dep_total=dep_total+?,can_play=1 WHERE id=?').run(r.amount, r.user_id);
      if (app.locals.awardScratch) app.locals.awardScratch(r.user_id, r.amount, 'd' + r.id);       /* v61: scratch cards for the recharge */
      /* v45: no commission on deposits any more; only bet commission is paid (see ledger.betHook) */
    }
    if (r.kind === 'withdraw' && !approve) refund(r, req.user.id, 'Rejected request #' + r.id);
    audit(req.user.id, r.user_id, (r.kind === 'deposit' ? 'deposit_' : 'withdraw_') + (approve ? 'approved' : 'rejected'), JSON.stringify({ id: r.id, amount: r.amount, note, reward }));
    return { ok: true, result: approve ? 'approved' : 'rejected', reward };
  }));

  app.get('/api/admin/wallet-settings', auth, admin, (req, res) => res.json({ settings: config() }));
  app.post('/api/admin/wallet-settings', auth, admin, mutation('wsettings', req => {
    const b = req.body || {}, out = {};
    for (const k of NUM) { const v = b[k]; if (!Number.isInteger(v) || v < 0 || v > 1e7) fail('Numbers must be whole values between 0 and 10,000,000.'); out[k] = String(v); }
    if (Number(out.dep_min) < 1 || Number(out.dep_min) > Number(out.dep_max)) fail('The minimum deposit must be at least 1 and not above the maximum.');
    if (Number(out.signup_bonus) > 100000) fail('The sign-up bonus cannot exceed 100,000 VC.');
    if (Number(out.ref_percent) > 50) fail('The agent commission cannot exceed 50%.');
    if (Number(out.wager_mult) > 50) fail('The wager multiplier cannot exceed 50.');
    const opts = Array.isArray(b.wd_options) ? b.wd_options : String(b.wd_options || '').split(',').map(s => Number(s.trim()));
    if (!opts.length || opts.length > 10 || !opts.every(n => Number.isInteger(n) && n >= 1 && n <= 1e6)) fail('Withdrawal options: 1–10 whole numbers, e.g. 500, 1000, 2000, 3000, 5000.');
    out.wd_options = [...new Set(opts)].sort((x, y) => x - y).join(',');
    out.pay_info = text(b.pay_info, 5, 600, 'Deposit instructions'); out.wd_info = text(b.wd_info, 5, 300, 'Withdrawal note');
    const share = String(b.share_url || '').trim().replace(/\/+$/, ''); if (share && !/^https?:\/\/[^\s]{3,120}$/.test(share)) fail('The public link must start with http:// or https://');
    out.share_url = share;
    const up = db.prepare('INSERT INTO settings VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value');
    for (const [k, v] of Object.entries(out)) up.run(k, v);
    audit(req.user.id, null, 'wallet_settings', JSON.stringify(out));
    return { settings: config() };
  }));

  app.get('/api/admin/referral-settings', auth, admin, (req, res) => {
    const c = config(), paid = db.prepare("SELECT COALESCE(SUM(amount),0) n FROM commissions").get().n + db.prepare('SELECT COALESCE(SUM(commission),0) n FROM ref_hourly').get().n;
    res.json({ settings: Object.fromEntries(NUM2.map(k => [k, c[k]])), ref_percent: c.ref_percent, ref_min_dep: c.ref_min_dep, commissionEarned: paid, commissionHeld: db.prepare('SELECT COALESCE(SUM(commission),0) n FROM users').get().n });
  });
  app.post('/api/admin/referral-settings', auth, admin, mutation('refsettings', req => {
    const b = req.body || {}, out = {};
    const lim = { wd_daily: [1, 50], cwd_min: [1, 1000000], cwd_max: [1, 1000000], cwd_daily: [1, 50], ref_l1_bp: [0, 500], ref_l2_bp: [0, 500], promo_on: [0, 1], promo_wager: [0, 50] };
    for (const k of NUM2) { const v = b[k]; if (!Number.isInteger(v) || v < lim[k][0] || v > lim[k][1]) fail(k + ' must be a whole number between ' + lim[k][0] + ' and ' + lim[k][1] + '.'); out[k] = String(v); }
    if (Number(out.cwd_min) > Number(out.cwd_max)) fail('The minimum commission withdrawal cannot be above the maximum.');
    const up = db.prepare('INSERT INTO settings VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value');
    for (const [k, v] of Object.entries(out)) up.run(k, v);
    audit(req.user.id, null, 'referral_settings', JSON.stringify(out));
    return { ok: true };
  }));

  app.get('/api/admin/agents', auth, admin, (req, res) => {
    const rows = db.prepare(`SELECT a.uid,a.name,a.phone,a.commission stored,COUNT(DISTINCT m.id) members,COUNT(DISTINCT CASE WHEN m.dep_total>=? THEN m.id END) valid,COALESCE(SUM(c.amount),0) earned,(SELECT COALESCE(SUM(commission),0) FROM ref_hourly WHERE user_id=a.id) betEarned
      FROM users a JOIN users m ON m.referrer=a.id LEFT JOIN commissions c ON c.from_user=m.id GROUP BY a.id ORDER BY members DESC LIMIT 200`).all(config().ref_min_dep);
    res.json({ agents: rows.map(r => ({ ...r, earned: r.earned + r.betEarned })) });
  });
  app.get('/api/admin/agent/:uid', auth, admin, (req, res) => {
    const a = db.prepare("SELECT id,uid,name FROM users WHERE uid=? AND role='player'").get(Number(req.params.uid));
    if (!a) return res.status(404).json({ error: 'Agent not found.' });
    res.json({ agent: a, members: db.prepare('SELECT m.uid,m.name,m.phone,m.created,m.dep_total,(SELECT COALESCE(SUM(amount),0) FROM commissions WHERE from_user=m.id) reward,(SELECT COALESCE(SUM(deposit_amount),0) FROM commissions WHERE from_user=m.id) deposit_amount FROM users m WHERE m.referrer=? ORDER BY m.id DESC LIMIT 300').all(a.id) });
  });
  app.post('/api/admin/txpw-reset', auth, admin, mutation('txreset', req => {
    const u = user(req.body.userId), reason = String(req.body.reason || '').trim();
    if (!u || u.role !== 'player') fail('Select a player.'); if (reason.length < 5 || reason.length > 200) fail('Enter a reason between 5 and 200 characters.');
    db.prepare('UPDATE users SET tx_password=NULL,tx_fails=0,tx_lock=0 WHERE id=?').run(u.id);
    audit(req.user.id, u.id, 'txpw_reset', JSON.stringify({ reason })); return { ok: true };
  }));

  /* ---------- download pages (web visitors can install the Android app) ---------- */
  const APK_NEW = path.join(__dirname, 'downloads', 'Sitara-Royale.apk'), APK_OLD = path.join(__dirname, 'downloads', 'Velvet-Royale.apk'); const APK_P = () => fs.existsSync(APK_NEW) ? APK_NEW : APK_OLD; let apkInfo = null;
  const apk = () => { try { const st = fs.statSync(APK_P()); if (!apkInfo || apkInfo.m !== st.mtimeMs) apkInfo = { m: st.mtimeMs, size: st.size, sha: crypto.createHash('sha256').update(fs.readFileSync(APK_P())).digest('hex') }; return apkInfo; } catch { return null; } };
  app.get('/app.apk', (req, res) => {
    noteInvite(req, req.query.ref);
    if (!apk()) return res.status(404).type('text').send('The Android app has not been uploaded to this server yet.');
    res.set({ 'Content-Type': 'application/vnd.android.package-archive', 'Content-Disposition': 'attachment; filename="Sitara-Royale.apk"', 'Cache-Control': 'no-cache' });
    res.sendFile(APK_P());
  });
  app.get('/download', (req, res) => {
    let html; try { html = fs.readFileSync(path.join(__dirname, 'public', 'download.html'), 'utf8'); } catch { return res.status(404).end(); }
    const i = apk(), ref = /^\d{4,9}$/.test(String(req.query.ref || '')) ? String(req.query.ref) : ''; noteInvite(req, ref);
    html = html.replace('{{APK}}', i ? '<a class="dl-btn" href="/app.apk' + (ref ? '?ref=' + ref : '') + '" download>⬇ DOWNLOAD ANDROID APP<small>' + (i.size / 1048576).toFixed(1) + ' MB · APK</small></a>' : '<p class="dl-note">The Android app is not uploaded yet. </p>')
      .replace('{{SHA}}', i ? 'SHA-256 ' + i.sha : '').replace('{{PLAY}}', '/' + (ref ? '?ref=' + ref : ''))
      .replace('{{REF}}', ref ? '<div class="dl-ref">🎁 Invited by player ID <b>' + ref + '</b>. You are added to this player\'s team automatically when you open the app after installing.</div>' : '');
    res.set({ 'Cache-Control': 'no-cache', 'Content-Type': 'text/html; charset=utf-8' }).send(html);
  });
  /* v53: remember who clicked an invite link (by network address) so the app, installed a minute later, can attach the new account to the inviter */
  db.exec('CREATE TABLE IF NOT EXISTS invite_clicks(id INTEGER PRIMARY KEY AUTOINCREMENT,ip TEXT NOT NULL,ref_uid INTEGER NOT NULL,created INTEGER NOT NULL,used INTEGER NOT NULL DEFAULT 0);CREATE INDEX IF NOT EXISTS invite_clicks_ip ON invite_clicks(ip,created)');
  const CLICK_DAYS = 7;
  const noteInvite = (req, uid) => { try { uid = String(uid || ''); if (!/^\d{4,9}$/.test(uid) || !req.ip) return; if (!db.prepare("SELECT 1 FROM users WHERE uid=? AND role='player'").get(Number(uid))) return;
    const last = db.prepare('SELECT id,ref_uid,created FROM invite_clicks WHERE ip=? AND used=0 ORDER BY id DESC LIMIT 1').get(req.ip);
    if (last && last.ref_uid === Number(uid) && Date.now() - last.created < 600000) return;
    db.prepare('INSERT INTO invite_clicks(ip,ref_uid,created) VALUES(?,?,?)').run(req.ip, Number(uid), Date.now());
    db.prepare('DELETE FROM invite_clicks WHERE created<?').run(Date.now() - 30 * 86400000); } catch {} };
  /* called when a new account is made without a typed invite code: returns the inviter's user id or null */
  app.locals.inviteClaim = (req) => { try { if (!req.ip) return null;
    const c = db.prepare('SELECT id,ref_uid FROM invite_clicks WHERE ip=? AND used=0 AND created>=? ORDER BY id DESC LIMIT 1').get(req.ip, Date.now() - CLICK_DAYS * 86400000);
    if (!c) return null; db.prepare('UPDATE invite_clicks SET used=1 WHERE id=?').run(c.id);
    const r = db.prepare("SELECT id FROM users WHERE uid=? AND role='player'").get(c.ref_uid); return r ? r.id : null; } catch { return null; } };
  app.get('/r/:uid', (req, res) => { noteInvite(req, req.params.uid); res.redirect(302, '/download' + (/^\d{4,9}$/.test(req.params.uid) ? '?ref=' + req.params.uid : '')); });

  return { config };
};

/* sign-up bonus configured in the control room (default 0) */
module.exports.signupBonus = db => { const v = Number(readSet(db, 'signup_bonus')); return Number.isFinite(v) && v > 0 ? Math.min(100000, Math.floor(v)) : 0; };
/* credited VC (deposit, sign-up bonus, admin grant) must be wagered before it can be withdrawn; commission is exempt */
module.exports.addWager = (db, userId, amount) => {
  const mult = Number(readSet(db, 'wager_mult')); if (!(mult > 0) || !(amount > 0)) return;
  const row = db.prepare('SELECT wager_target FROM users WHERE id=?').get(userId);
  db.prepare('UPDATE users SET wager_target=? WHERE id=?').run(Math.max(row.wager_target, wageredTotal(db, userId)) + amount * mult, userId);
};
