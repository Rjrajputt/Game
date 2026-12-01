'use strict';
/* v46: Chips Sellers. The owner appoints sellers. A seller buys VC stock from the owner with USDT (TRC20), gets a bonus,
   and sends VC to players by user ID. The owner checks each USDT payment in his own wallet and approves it by hand
   (no blockchain checking). 1 VC = Rs 1; the owner sets the Rs-per-USDT rate. */
const DEFAULT_WA = '923219259050';
const DEFAULT_ADDRESS = 'TUNgy4Z1qneRPneDa6ED2sgEor9unPjS1a';
const PACKS = [5000, 10000, 20000, 50000];
/* 03219259050 -> 923219259050 (Pakistan numbers may be typed the local way) */
const waNum = v => { let d = String(v || '').replace(/[^\d]/g, ''); if (/^0\d{10}$/.test(d)) d = '92' + d.slice(1); else if (/^3\d{9}$/.test(d)) d = '92' + d; return d; };

module.exports = function mountSellers(app, { db, auth, admin, mutation, fail, user, ledger, asyncRoute, authLimit }) {
  db.exec(`CREATE TABLE IF NOT EXISTS sellers(user_id INTEGER PRIMARY KEY,active INTEGER NOT NULL DEFAULT 1,stock INTEGER NOT NULL DEFAULT 0,whatsapp TEXT NOT NULL DEFAULT '',shop TEXT NOT NULL DEFAULT '',orders INTEGER NOT NULL DEFAULT 0,sold INTEGER NOT NULL DEFAULT 0,created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS seller_orders(id INTEGER PRIMARY KEY AUTOINCREMENT,user_id INTEGER NOT NULL,vc INTEGER NOT NULL,bonus INTEGER NOT NULL,usdt_units INTEGER NOT NULL,rate REAL NOT NULL,address TEXT NOT NULL,status TEXT NOT NULL,txid TEXT,note TEXT,created INTEGER NOT NULL,expires INTEGER NOT NULL,resolved INTEGER,checked INTEGER NOT NULL DEFAULT 0);
CREATE UNIQUE INDEX IF NOT EXISTS seller_orders_tx ON seller_orders(txid) WHERE txid IS NOT NULL;
CREATE INDEX IF NOT EXISTS seller_orders_u ON seller_orders(user_id,id DESC);
CREATE TABLE IF NOT EXISTS seller_sends(id INTEGER PRIMARY KEY AUTOINCREMENT,seller_id INTEGER NOT NULL,to_user INTEGER NOT NULL,amount INTEGER NOT NULL,created INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS seller_sends_s ON seller_sends(seller_id,id DESC);`);
  { const cols = db.prepare('PRAGMA table_info(seller_orders)').all().map(c => c.name);   /* v66: payment screenshot */
    if (!cols.includes('shot')) db.exec('ALTER TABLE seller_orders ADD COLUMN shot TEXT');
    if (!cols.includes('shot_hash')) db.exec('ALTER TABLE seller_orders ADD COLUMN shot_hash TEXT');
    db.exec('CREATE UNIQUE INDEX IF NOT EXISTS seller_orders_shot ON seller_orders(shot_hash) WHERE shot_hash IS NOT NULL'); }
  const getSet = (k, d = '') => { const r = db.prepare('SELECT value FROM settings WHERE key=?').get(k); return r ? r.value : d; };
  const putSet = (k, v) => db.prepare('INSERT INTO settings VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(k, String(v));
  const audit = (actor, target, action, detail) => db.prepare('INSERT INTO audit(actor,target,action,detail,created) VALUES(?,?,?,?,?)').run(actor, target, action, String(detail).slice(0, 500), Date.now());
  const cfg = () => ({ address: getSet('usdt_address', DEFAULT_ADDRESS), rate: Number(getSet('usdt_rate', '277.3')) || 277.3, bonus: Number(getSet('seller_bonus', '10')), minutes: Number(getSet('quote_minutes', '30')) || 30 });
  const wallet = () => require('./wallet');
  const sellerOf = id => db.prepare('SELECT s.*,u.uid,u.name FROM sellers s JOIN users u ON u.id=s.user_id WHERE s.user_id=?').get(id);
  const need = req => { if (req.user.role !== 'player') fail('Use a player account.'); const s = sellerOf(req.user.id); if (!s) fail('You are not an approved chips seller.', 403); return s; };
  const needActive = req => { const s = need(req); if (!s.active) fail('Your seller account is switched off. Contact the owner.', 403); return s; };
  const usdtText = units => (units / 1e6).toFixed(2);
  const pubOrder = o => ({ id: o.id, vc: o.vc, bonus: o.bonus, usdt: usdtText(o.usdt_units), rate: o.rate, status: o.status, txid: o.txid, shot: o.shot || null, note: o.note || '', created: o.created, expires: o.expires });

  /* ---------- payment check is MANUAL: the owner looks at the wallet and presses Approve ---------- */
  const credit = (o, actor, note) => db.transaction(() => {
    const cur = db.prepare('SELECT status FROM seller_orders WHERE id=?').get(o.id);
    if (cur.status === 'paid') return false;
    db.prepare("UPDATE seller_orders SET status='paid',resolved=?,note=? WHERE id=?").run(Date.now(), note || '', o.id);
    db.prepare('UPDATE sellers SET stock=stock+? WHERE user_id=?').run(o.vc + o.bonus, o.user_id);
    audit(actor || o.user_id, o.user_id, 'seller_order_paid', JSON.stringify({ id: o.id, vc: o.vc, bonus: o.bonus }));
    return true;
  })();

  /* ---------- seller ---------- */
  app.get('/api/seller', auth, (req, res) => {
    if (req.user.role !== 'player') return res.json({ seller: false });
    const s = sellerOf(req.user.id); if (!s) return res.json({ seller: false });
    const c = cfg();
    res.json({ seller: true, active: !!s.active, stock: s.stock, orders: s.orders, packs: PACKS, bonus: c.bonus, rate: c.rate, minutes: c.minutes, address: c.address, help: getSet('owner_whatsapp', DEFAULT_WA), min: 1000, max: 1000000,
      history: db.prepare('SELECT * FROM seller_orders WHERE user_id=? ORDER BY id DESC LIMIT 20').all(s.user_id).map(pubOrder),
      sends: db.prepare('SELECT d.id,d.amount,d.created,u.uid,u.name FROM seller_sends d JOIN users u ON u.id=d.to_user WHERE d.seller_id=? ORDER BY d.id DESC LIMIT 60').all(s.user_id) });
  });
  app.post('/api/seller/order', auth, mutation('sorder', req => {
    const s = needActive(req), c = cfg(), vc = req.body.vc;
    if (!Number.isInteger(vc) || vc < 1000 || vc > 1000000) fail('Choose an amount from 1,000 to 1,000,000 VC.');
    if (db.prepare("SELECT COUNT(*) n FROM seller_orders WHERE user_id=? AND status IN ('awaiting','review')").get(s.user_id).n >= 3) fail('You already have 3 open orders. Finish or wait for them first.', 409);
    const units = Math.ceil(vc / c.rate * 100) * 10000, bonus = Math.floor(vc * c.bonus / 100), now = Date.now();
    const id = db.prepare("INSERT INTO seller_orders(user_id,vc,bonus,usdt_units,rate,address,status,created,expires) VALUES(?,?,?,?,?,?,'awaiting',?,?)").run(s.user_id, vc, bonus, units, c.rate, c.address, now, now + c.minutes * 60000).lastInsertRowid;
    return { ok: true, order: pubOrder(db.prepare('SELECT * FROM seller_orders WHERE id=?').get(id)), address: c.address };
  }));
  app.post('/api/seller/order/txid', auth, authLimit, asyncRoute(async (req, res) => {
    const s = needActive(req), o = db.prepare('SELECT * FROM seller_orders WHERE id=? AND user_id=?').get(req.body.id, s.user_id);
    if (!o) fail('Order not found.', 404);
    if (o.status !== 'awaiting') fail('This order was already submitted (' + o.status + ').', 409);
    if (Date.now() > o.expires + 30 * 60000) { db.prepare("UPDATE seller_orders SET status='expired',resolved=? WHERE id=?").run(Date.now(), o.id); fail('This quote has expired. Create a new order.', 410); }
    let txid = String(req.body.txid || '').trim().toLowerCase().replace(/^.*\/transaction\//, '').replace(/[?#].*$/, '');   /* a pasted Tronscan link works too */
    const shotId = typeof req.body.shot === 'string' && req.body.shot ? req.body.shot : null;
    let shot = null, hash = null;
    if (shotId) {
      const f = app.locals.supportFile && app.locals.supportFile(shotId);
      if (!f || f.row.user_id !== s.user_id) fail('The screenshot was not found. Add it again.', 400);
      hash = require('crypto').createHash('sha256').update(await require('fs').promises.readFile(f.path)).digest('hex'); shot = shotId;
    }
    if (txid && !/^[0-9a-f]{64}$/.test(txid)) {
      if (shot) txid = '';   /* the screenshot is enough */
      else if (String(req.body.txid || '').trim() === o.address) fail('That is the wallet address, not the TXID. Add a screenshot of your payment instead. It is easier.');
      else fail('A TXID is 64 letters and numbers. Or just add a screenshot of your payment.');
    }
    if (!txid && !shot) fail('Add a screenshot of your payment, or paste the TXID.');
    try { db.prepare("UPDATE seller_orders SET txid=?,shot=?,shot_hash=?,status='review',note=? WHERE id=?").run(txid || null, shot, hash, shot ? 'Waiting for the owner to check the payment · screenshot attached' : 'Waiting for the owner to check the payment', o.id); }
    catch (e) { if (/UNIQUE/.test(String(e.message))) fail(/shot/.test(String(e.message)) ? 'This screenshot was already used for another order.' : 'This TXID was already used for an order.', 409); throw e; }
    audit(s.user_id, s.user_id, 'seller_txid', JSON.stringify({ id: o.id, shot: !!shot }));
    res.json({ ok: true, order: pubOrder(db.prepare('SELECT * FROM seller_orders WHERE id=?').get(o.id)) });
  }));
  app.get('/api/seller/lookup', auth, (req, res) => {
    needActive(req); const uid = Number(req.query.uid);
    const u = Number.isInteger(uid) ? db.prepare("SELECT id,uid,name FROM users WHERE uid=? AND role='player' AND suspended=0").get(uid) : null;
    if (!u) return res.status(404).json({ error: 'No player has this ID.' });
    res.json({ uid: u.uid, name: u.name, self: u.id === req.user.id });
  });
  app.post('/api/seller/send', auth, mutation('ssend', req => {
    const s = needActive(req), amount = req.body.amount, uid = req.body.uid;
    if (!Number.isInteger(amount) || amount < 100 || amount > 1000000) fail('Send between 100 and 1,000,000 VC.');
    const to = db.prepare("SELECT id,uid,name FROM users WHERE uid=? AND role='player' AND suspended=0").get(uid);
    if (!to) fail('No player has this ID.', 404);
    const r = db.prepare('UPDATE sellers SET stock=stock-?,orders=orders+1,sold=sold+? WHERE user_id=? AND active=1 AND stock>=?').run(amount, amount, s.user_id, amount);
    if (!r.changes) fail('Not enough chips in your stock.', 409);
    const balance = ledger(to.id, amount, 'seller_recv', null, s.user_id, 'Chips from seller ' + s.uid);
    wallet().addWager(db, to.id, amount);
    db.prepare('UPDATE users SET dep_total=dep_total+?,can_play=1 WHERE id=?').run(amount, to.id);
    const sendId = db.prepare('INSERT INTO seller_sends(seller_id,to_user,amount,created) VALUES(?,?,?,?)').run(s.user_id, to.id, amount, Date.now()).lastInsertRowid;
    if (app.locals.awardScratch) app.locals.awardScratch(to.id, amount, 's' + sendId);       /* scratch cards for every recharge, also when the seller sends to their own account */
    audit(s.user_id, to.id, 'seller_send', JSON.stringify({ amount }));
    return { ok: true, stock: sellerOf(s.user_id).stock, to: { uid: to.uid, name: to.name } };
  }));
  /* the list players see on the deposit page */
  app.get('/api/sellers', auth, (req, res) => {
    const wa = getSet('owner_whatsapp', DEFAULT_WA), list = [];
    if (wa) list.push({ name: 'Sitara Royale Official', official: true, orders: null, available: true, whatsapp: wa, uid: 0 });
    for (const s of db.prepare("SELECT s.shop,s.whatsapp,s.orders,s.stock,u.uid,u.name FROM sellers s JOIN users u ON u.id=s.user_id WHERE s.active=1 AND s.whatsapp!='' ORDER BY s.orders DESC,s.user_id LIMIT 100").all()) list.push({ name: s.shop || s.name, orders: s.orders, available: s.stock >= 100, whatsapp: s.whatsapp, uid: s.uid });
    res.json({ sellers: list, owner: wa });
  });

  /* ---------- records: deposits and withdrawals together ---------- */
  app.get('/api/records/cash', auth, (req, res) => {
    const before = Number(req.query.before) || 0, acc = u => { try { return u ? JSON.parse(u) : null; } catch { return null; } };
    const a = db.prepare("SELECT id,kind,source,amount,details,status,note,created,held,account FROM payment_requests WHERE user_id=? AND (?=0 OR created<?) ORDER BY created DESC LIMIT 40").all(req.user.id, before, before).map(r => {
      const ac = acc(r.account);
      return { key: 'p' + r.id, kind: r.kind, source: r.source || null, id: r.id, ref: String(r.id).padStart(8, '0'), amount: r.amount, status: r.status === 'pending' && r.held ? 'review' : r.status, created: r.created, method: ac ? ac.methodName : (r.kind === 'deposit' ? 'Manual deposit' : ''), name: ac ? ac.title : '', number: ac ? ac.number : '', note: r.held ? '' : (r.note || ''), cancel: r.status === 'pending' && !r.held };
    });
    const b = db.prepare("SELECT l.id,l.delta amount,l.created,u.uid FROM ledger l LEFT JOIN users u ON u.id=l.actor WHERE l.user_id=? AND l.kind='seller_recv' AND (?=0 OR l.created<?) ORDER BY l.created DESC LIMIT 40").all(req.user.id, before, before).map(r => ({ key: 'l' + r.id, kind: 'deposit', source: 'seller', id: r.id, ref: 'S' + String(r.id).padStart(7, '0'), amount: r.amount, status: 'approved', created: r.created, method: 'Official Chips Seller', name: r.uid ? 'Seller ' + r.uid : '', number: '', note: '', cancel: false }));
    const rows = [...a, ...b].sort((x, y) => y.created - x.created).slice(0, 40);
    res.json({ rows, more: a.length === 40 || b.length === 40 });
  });

  /* ---------- owner ---------- */
  app.get('/api/admin/sellers', auth, admin, (req, res) => {
    const c = cfg();
    res.json({ settings: { address: c.address, rate: c.rate, bonus: c.bonus, minutes: c.minutes, whatsapp: getSet('owner_whatsapp', DEFAULT_WA) }, packs: PACKS,
      sellers: db.prepare('SELECT s.*,u.uid,u.name FROM sellers s JOIN users u ON u.id=s.user_id ORDER BY s.created').all(),
      orders: db.prepare("SELECT o.*,u.uid,u.name FROM seller_orders o JOIN users u ON u.id=o.user_id ORDER BY (o.status IN ('review','checking','awaiting')) DESC,o.id DESC LIMIT 80").all().map(o => ({ ...pubOrder(o), uid: o.uid, name: o.name, address: o.address })) });
  });
  app.post('/api/admin/usdt-settings', auth, admin, mutation('usdtset', req => {
    const b = req.body || {};
    if (typeof b.address !== 'string' || !/^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(b.address.trim())) fail('A TRC20 address starts with T and has 34 characters.');
    const rate = Number(b.rate); if (!(rate >= 50 && rate <= 2000)) fail('The rate (Rs per 1 USDT) must be between 50 and 2000.');
    const bonus = Number(b.bonus); if (!Number.isFinite(bonus) || bonus < 0 || bonus > 50) fail('The seller bonus must be 0–50%.');
    const minutes = Number(b.minutes); if (!Number.isInteger(minutes) || minutes < 5 || minutes > 240) fail('The quote time must be 5–240 minutes.');
    putSet('usdt_address', b.address.trim()); putSet('usdt_rate', rate); putSet('seller_bonus', bonus); putSet('quote_minutes', minutes);
    if (b.whatsapp !== undefined) { const wa = waNum(b.whatsapp); if (wa && !/^\d{10,15}$/.test(wa)) fail('Enter the owner WhatsApp number with country code, for example 923219259050.'); putSet('owner_whatsapp', wa); }
    audit(req.user.id, null, 'usdt_settings', JSON.stringify({ address: b.address.trim(), rate, bonus, minutes }));
    return { ok: true };
  }));
  app.post('/api/admin/seller', auth, admin, mutation('sappoint', req => {
    const u = db.prepare("SELECT id,uid FROM users WHERE uid=? AND role='player'").get(Number(req.body.uid)); if (!u) fail('No player has this ID.', 404);
    const wa = waNum(req.body.whatsapp), shop = String(req.body.shop || '').replace(/\s+/g, ' ').trim().slice(0, 40);
    if (wa && !/^\d{10,15}$/.test(wa)) fail('Enter the WhatsApp number with country code, for example 923001234567.');
    if (sellerOf(u.id)) fail('This player is already a seller.', 409);
    db.prepare('INSERT INTO sellers(user_id,active,whatsapp,shop,created) VALUES(?,1,?,?,?)').run(u.id, wa, shop, Date.now());
    audit(req.user.id, u.id, 'seller_appointed', '{}'); return { ok: true };
  }));
  app.post('/api/admin/seller/update', auth, admin, mutation('supdate', req => {
    const u = db.prepare("SELECT id FROM users WHERE uid=? AND role='player'").get(Number(req.body.uid)); const s = u && sellerOf(u.id); if (!s) fail('Seller not found.', 404);
    if (typeof req.body.active === 'boolean') { db.prepare('UPDATE sellers SET active=? WHERE user_id=?').run(req.body.active ? 1 : 0, u.id); audit(req.user.id, u.id, req.body.active ? 'seller_on' : 'seller_off', '{}'); }
    if (typeof req.body.whatsapp === 'string') { const wa = waNum(req.body.whatsapp); if (wa && !/^\d{10,15}$/.test(wa)) fail('Enter the WhatsApp number with country code, for example 923001234567.'); db.prepare('UPDATE sellers SET whatsapp=? WHERE user_id=?').run(wa, u.id); }
    if (typeof req.body.shop === 'string') db.prepare('UPDATE sellers SET shop=? WHERE user_id=?').run(req.body.shop.replace(/\s+/g, ' ').trim().slice(0, 40), u.id);
    if (req.body.adjust !== undefined) {
      const n = req.body.adjust, why = String(req.body.reason || '').trim();
      if (!Number.isInteger(n) || n === 0 || Math.abs(n) > 10000000 || why.length < 5) fail('Enter a whole number and a reason (5+ characters).');
      if (!db.prepare('UPDATE sellers SET stock=stock+? WHERE user_id=? AND stock+?>=0').run(n, u.id, n).changes) fail('Stock cannot go below 0.');
      audit(req.user.id, u.id, 'seller_stock_adjust', JSON.stringify({ n, why }));
    }
    return { ok: true };
  }));
  app.post('/api/admin/seller/order', auth, admin, asyncRoute(async (req, res) => {
    const o = db.prepare('SELECT * FROM seller_orders WHERE id=?').get(req.body.id); if (!o) fail('Order not found.', 404);
    if (!['awaiting', 'checking', 'review'].includes(o.status)) fail('This order is already ' + o.status + '.', 409);
    if (req.body.decision === 'approve') { credit(o, req.user.id, String(req.body.note || 'Approved by the owner').slice(0, 200)); return res.json({ ok: true }); }
    if (req.body.decision === 'reject') { const note = String(req.body.note || '').trim(); if (note.length < 3) fail('Write a reason.'); db.prepare("UPDATE seller_orders SET status='rejected',note=?,resolved=? WHERE id=?").run(note.slice(0, 200), Date.now(), o.id); audit(req.user.id, o.user_id, 'seller_order_rejected', JSON.stringify({ id: o.id })); return res.json({ ok: true }); }
    fail('Choose approve or reject.');
  }));
};
