'use strict';
/* v22 extras: provably fair seeds for slots, leaderboard, per-game switches/limits, promo codes, daily check-in
   support helpers, daily database backups, admin report and health check. Everything is decided on the server. */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const TZ = 5 * 3600000, DAY = 86400000;                       /* Pakistan time */
const dayKey = ms => Math.floor((ms + TZ) / DAY), dayStart = k => k * DAY - TZ;

module.exports = function mountExtras(app, { db, auth, admin, mutation, fail, user, ledger, DB_DIR }) {
  db.exec(`CREATE TABLE IF NOT EXISTS pf(user_id INTEGER PRIMARY KEY,server_seed TEXT NOT NULL,client_seed TEXT NOT NULL,nonce INTEGER NOT NULL DEFAULT 0,created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS pf_old(id INTEGER PRIMARY KEY AUTOINCREMENT,user_id INTEGER NOT NULL,hash TEXT NOT NULL,server_seed TEXT NOT NULL,client_seed TEXT NOT NULL,nonces INTEGER NOT NULL,revealed INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS pf_old_user ON pf_old(user_id,id DESC);
CREATE TABLE IF NOT EXISTS promo_codes(code TEXT PRIMARY KEY,amount INTEGER NOT NULL,max_uses INTEGER NOT NULL,used INTEGER NOT NULL DEFAULT 0,expires INTEGER,active INTEGER NOT NULL DEFAULT 1,created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS promo_redeem(user_id INTEGER NOT NULL,code TEXT NOT NULL,amount INTEGER NOT NULL,created INTEGER NOT NULL,PRIMARY KEY(user_id,code));
CREATE TABLE IF NOT EXISTS checkin(user_id INTEGER PRIMARY KEY,last_day INTEGER NOT NULL,streak INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS rounds_created ON rounds(created);`);
  const getSetting = (k, d = '') => { const r = db.prepare('SELECT value FROM settings WHERE key=?').get(k); return r ? r.value : d; };
  const putSetting = (k, v) => db.prepare('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(k, String(v));
  const sha = s => crypto.createHash('sha256').update(s).digest('hex');
  const audit = (actor, target, action, detail) => { try { db.prepare('INSERT INTO audit(actor,target,action,detail,created) VALUES(?,?,?,?,?)').run(actor, target, action, String(detail).slice(0, 500), Date.now()); } catch {} };

  /* ---------------- provably fair slots ----------------
     serverSeed is secret until you rotate. You see its SHA-256 hash first. Each spin uses HMAC-SHA256(serverSeed,
     clientSeed:nonce:block) as its random stream, so after you rotate the seed you can recompute every past spin. */
  function makeRng(serverSeed, clientSeed, nonce) {
    let counter = 0, buf = Buffer.alloc(0), pos = 0;
    const refill = () => { buf = crypto.createHmac('sha256', serverSeed).update(clientSeed + ':' + nonce + ':' + (counter++)).digest(); pos = 0; };
    const u32 = () => { if (pos + 4 > buf.length) refill(); const v = buf.readUInt32BE(pos); pos += 4; return v; };
    return n => { const lim = Math.floor(4294967296 / n) * n; let v; do { v = u32(); } while (v >= lim); return v % n; };
  }
  const pfRow = uid => {
    let r = db.prepare('SELECT * FROM pf WHERE user_id=?').get(uid);
    if (!r) {
      db.prepare('INSERT INTO pf(user_id,server_seed,client_seed,nonce,created) VALUES(?,?,?,?,?)').run(uid, crypto.randomBytes(32).toString('hex'), crypto.randomBytes(6).toString('hex'), 0, Date.now());
      r = db.prepare('SELECT * FROM pf WHERE user_id=?').get(uid);
    }
    return r;
  };
  /* used by /api/play inside its transaction: returns the rng for this spin and the public details */
  app.locals.pf = {
    next(uid) {
      const r = pfRow(uid), nonce = r.nonce;
      db.prepare('UPDATE pf SET nonce=nonce+1 WHERE user_id=?').run(uid);
      return { rng: makeRng(r.server_seed, r.client_seed, nonce), info: { hash: sha(r.server_seed), client: r.client_seed, nonce } };
    },
    makeRng
  };
  const player = (req, msg) => { if (req.user.role !== 'player') fail(msg || 'Use a player account.', 403); };
  app.get('/api/pf', auth, (req, res) => {
    player(req);
    const r = pfRow(req.user.id);
    res.json({ hash: sha(r.server_seed), client: r.client_seed, nonce: r.nonce, old: db.prepare('SELECT hash,server_seed seed,client_seed client,nonces,revealed FROM pf_old WHERE user_id=? ORDER BY id DESC LIMIT 8').all(req.user.id) });
  });
  app.post('/api/pf/client', auth, mutation('pfclient', req => {
    player(req);
    const s = String(req.body.seed || '').trim();
    if (!/^[A-Za-z0-9_-]{1,32}$/.test(s)) fail('Client seed: 1 to 32 letters, numbers, - or _.');
    pfRow(req.user.id);
    db.prepare('UPDATE pf SET client_seed=? WHERE user_id=?').run(s, req.user.id);
    return { ok: true, client: s };
  }));
  app.post('/api/pf/rotate', auth, mutation('pfrotate', req => {
    player(req);
    const r = pfRow(req.user.id);
    db.prepare('INSERT INTO pf_old(user_id,hash,server_seed,client_seed,nonces,revealed) VALUES(?,?,?,?,?,?)').run(req.user.id, sha(r.server_seed), r.server_seed, r.client_seed, r.nonce, Date.now());
    const fresh = crypto.randomBytes(32).toString('hex');
    db.prepare('UPDATE pf SET server_seed=?,nonce=0 WHERE user_id=?').run(fresh, req.user.id);
    db.prepare('DELETE FROM pf_old WHERE user_id=? AND id NOT IN (SELECT id FROM pf_old WHERE user_id=? ORDER BY id DESC LIMIT 20)').run(req.user.id, req.user.id);
    return { ok: true, revealed: { hash: sha(r.server_seed), seed: r.server_seed, client: r.client_seed, nonces: r.nonce }, hash: sha(fresh) };
  }));

  /* ---------------- per-game switches and limits ---------------- */
  const readOff = () => { try { return JSON.parse(getSetting('game_off', '[]')); } catch { return []; } };
  const readMax = () => { try { return JSON.parse(getSetting('game_max', '{}')); } catch { return {}; } };
  app.locals.limits = {
    check(game, bet) {
      if (readOff().includes(game)) fail('This game is switched off for a short while. Please try another game.', 403);
      const m = readMax()[game];
      if (m && bet > m) fail('The maximum bet in this game is ' + m + ' VC.', 400);
    },
    status: () => ({ off: readOff(), max: readMax() })
  };
  app.get('/api/games-status', auth, (req, res) => res.json(app.locals.limits.status()));
  app.get('/api/admin/game-limits', auth, admin, (req, res) => res.json(app.locals.limits.status()));
  app.post('/api/admin/game-limits', auth, admin, mutation('glimits', req => {
    const id = String(req.body.game || '');
    if (!/^[a-z0-9]{2,20}$/.test(id)) fail('Pick a game.');
    const off = new Set(readOff()), max = readMax();
    if (req.body.off !== undefined) { if (req.body.off) off.add(id); else off.delete(id); }
    if (req.body.max !== undefined) {
      const m = Number(req.body.max);
      if (!m) delete max[id]; else if (Number.isInteger(m) && m >= 1 && m <= 1000000) max[id] = m; else fail('Maximum bet must be a whole number from 1 to 1,000,000, or 0 for no limit.');
    }
    putSetting('game_off', JSON.stringify([...off])); putSetting('game_max', JSON.stringify(max));
    audit(req.user.id, null, 'game-limits', id + ' off=' + off.has(id) + ' max=' + (max[id] || 0));
    return { ok: true, ...app.locals.limits.status() };
  }));

  /* ---------------- leaderboard ---------------- */
  const SLOTS = ['dragon', 'safari', 'tiger', 'buffalo', 'forest', 'egypt', 'kemet', 'climber'];
  const maskName = (name, uid) => (String(name || 'Player').replace(/[^\p{L}\p{N} ]/gu, '').trim().slice(0, 3) || 'Pla') + '***' + String(uid).slice(-2);
  const cache = {};
  app.get('/api/leaderboard', auth, (req, res) => {
    const period = ['day', 'week', 'month'].includes(req.query.period) ? req.query.period : 'day';
    const game = String(req.query.game || 'all');
    const key = period + ':' + game;
    const now = Date.now();
    if (!cache[key] || now - cache[key].at > 15000) {
      const t = dayKey(now), since = period === 'day' ? dayStart(t) : period === 'week' ? dayStart(t - 6) : dayStart(t - 29);
      const where = ["u.role='player'", "r.status='done'", 'r.created>=?'], args = [since];
      if (game === 'slots') where.push(`r.game IN (${SLOTS.map(() => '?').join(',')})`), args.push(...SLOTS);
      else if (game !== 'all') { if (!/^[a-z0-9]{2,20}$/.test(game)) fail('Unknown game.'); where.push('r.game=?'); args.push(game); }
      const rows = db.prepare(`SELECT u.id,u.uid,u.name,SUM(r.payout-r.bet) net,SUM(r.bet) wagered,MAX(r.payout-r.bet) best,COUNT(*) n FROM rounds r JOIN users u ON u.id=r.user_id WHERE ${where.join(' AND ')} GROUP BY u.id HAVING net>0 ORDER BY net DESC LIMIT 25`).all(...args);
      cache[key] = { at: now, rows, since };
    }
    const c = cache[key];
    const mine = c.rows.findIndex(r => r.id === req.user.id);
    res.json({
      period, game, since: c.since, prizes: getSetting('board_prizes', ''),
      top: c.rows.slice(0, 10).map((r, i) => ({ rank: i + 1, who: maskName(r.name, r.uid), net: r.net, best: r.best, rounds: r.n, me: r.id === req.user.id })),
      me: mine >= 0 ? { rank: mine + 1, net: c.rows[mine].net } : null
    });
  });
  app.post('/api/admin/board-prizes', auth, admin, mutation('bprizes', req => {
    const t = String(req.body.text || '').trim().slice(0, 300);
    putSetting('board_prizes', t); audit(req.user.id, null, 'board-prizes', t);
    return { ok: true, text: t };
  }));

  /* ---------------- promo codes ---------------- */
  const codeOf = s => String(s || '').trim().toUpperCase();
  app.get('/api/admin/codes', auth, admin, (req, res) => {
    res.json({ items: db.prepare('SELECT code,amount,max_uses,used,expires,active,created FROM promo_codes ORDER BY created DESC LIMIT 100').all() });
  });
  app.post('/api/admin/codes', auth, admin, mutation('codecreate', req => {
    const code = codeOf(req.body.code), amount = Number(req.body.amount), max = Number(req.body.maxUses), days = Number(req.body.days || 0);
    if (!/^[A-Z0-9]{4,20}$/.test(code)) fail('Code: 4 to 20 letters or numbers.');
    if (!Number.isInteger(amount) || amount < 1 || amount > 100000) fail('Amount must be 1 to 100,000 VC.');
    if (!Number.isInteger(max) || max < 1 || max > 100000) fail('Uses must be 1 to 100,000.');
    if (db.prepare('SELECT 1 FROM promo_codes WHERE code=?').get(code)) fail('That code already exists.', 409);
    const expires = days > 0 ? Date.now() + Math.min(days, 365) * DAY : null;
    db.prepare('INSERT INTO promo_codes(code,amount,max_uses,expires,created) VALUES(?,?,?,?,?)').run(code, amount, max, expires, Date.now());
    audit(req.user.id, null, 'code-create', code + ' ' + amount + 'x' + max);
    return { ok: true };
  }));
  app.post('/api/admin/codes/toggle', auth, admin, mutation('codetoggle', req => {
    const code = codeOf(req.body.code);
    const r = db.prepare('UPDATE promo_codes SET active=? WHERE code=?').run(req.body.active ? 1 : 0, code);
    if (!r.changes) fail('Code not found.', 404);
    audit(req.user.id, null, 'code-toggle', code + ' ' + (req.body.active ? 'on' : 'off'));
    return { ok: true };
  }));
  app.locals.redeemCode = (uid, raw, pay) => {
    const code = codeOf(raw);
    if (!/^[A-Z0-9]{4,20}$/.test(code)) fail('Enter a valid code.');
    const c = db.prepare('SELECT * FROM promo_codes WHERE code=?').get(code);
    if (!c || !c.active) fail('This code is not valid.', 404);
    if (c.expires && c.expires < Date.now()) fail('This code has expired.', 410);
    if (c.used >= c.max_uses) fail('This code has been fully used.', 410);
    try { db.prepare('INSERT INTO promo_redeem(user_id,code,amount,created) VALUES(?,?,?,?)').run(uid, code, c.amount, Date.now()); }
    catch (e) { if (String(e.code).startsWith('SQLITE_CONSTRAINT')) fail('You already used this code.', 409); throw e; }
    db.prepare('UPDATE promo_codes SET used=used+1 WHERE code=?').run(code);
    return { amount: c.amount, balance: pay(uid, c.amount, 'Promo code ' + code) };
  };

  /* ---------------- daily database backups ---------------- */
  const BDIR = path.join(DB_DIR, 'backups');
  const listBackups = () => { try { return fs.readdirSync(BDIR).filter(f => /^velvet-\d{8}-\d{4}\.sqlite$/.test(f)).sort().reverse().map(f => { const s = fs.statSync(path.join(BDIR, f)); return { name: f, size: s.size, at: s.mtimeMs }; }); } catch { return []; } };
  function backupNow() {
    fs.mkdirSync(BDIR, { recursive: true, mode: 0o700 });
    const d = new Date(Date.now() + TZ), p = n => String(n).padStart(2, '0');
    const name = `velvet-${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}-${p(d.getUTCHours())}${p(d.getUTCMinutes())}.sqlite`;
    const file = path.join(BDIR, name);
    if (fs.existsSync(file)) fs.unlinkSync(file);
    db.exec(`VACUUM INTO '${file.replace(/'/g, "''")}'`);
    fs.chmodSync(file, 0o600);
    for (const old of listBackups().slice(7)) { try { fs.unlinkSync(path.join(BDIR, old.name)); } catch {} }
    return name;
  }
  app.locals.backupNow = backupNow;
  const tick = () => { try { const l = listBackups(); if (!l.length || Date.now() - l[0].at > DAY) backupNow(); } catch (e) { console.error('Backup failed:', e.message); } };
  if (!process.env.NO_BACKUP) { setTimeout(tick, 20000).unref?.(); setInterval(tick, 30 * 60000).unref?.(); }
  app.get('/api/admin/backups', auth, admin, (req, res) => res.json({ items: listBackups(), keep: 7 }));
  app.post('/api/admin/backup', auth, admin, (req, res) => { try { const name = backupNow(); audit(req.user.id, null, 'backup', name); res.json({ ok: true, name, items: listBackups() }); } catch (e) { res.status(500).json({ error: 'Backup failed: ' + e.message }); } });
  app.get('/api/admin/backup/download/:name', auth, admin, (req, res) => {
    const n = String(req.params.name);
    if (!/^velvet-\d{8}-\d{4}\.sqlite$/.test(n) || !fs.existsSync(path.join(BDIR, n))) return res.status(404).json({ error: 'Not found.' });
    audit(req.user.id, null, 'backup-download', n);
    res.download(path.join(BDIR, n));
  });

  /* ---------------- admin report and health ---------------- */
  app.get('/api/admin/report', auth, admin, (req, res) => {
    const days = Math.min(30, Math.max(1, parseInt(req.query.days, 10) || 7)), t = dayKey(Date.now()), since = dayStart(t - days + 1);
    const rows = db.prepare("SELECT r.game,r.created,r.bet,r.payout FROM rounds r JOIN users u ON u.id=r.user_id WHERE u.role='player' AND r.status='done' AND r.created>=?").all(since);
    const byDay = {}, byGame = {};
    for (const r of rows) {
      const k = dayKey(r.created), d = byDay[k] || (byDay[k] = { rounds: 0, wagered: 0, paid: 0 }), g = byGame[r.game] || (byGame[r.game] = { rounds: 0, wagered: 0, paid: 0 });
      d.rounds++; d.wagered += r.bet; d.paid += r.payout; g.rounds++; g.wagered += r.bet; g.paid += r.payout;
    }
    const money = db.prepare("SELECT kind,status,SUM(amount) n,COUNT(*) c FROM payment_requests WHERE created>=? GROUP BY kind,status").all(since);
    const dayRows = []; for (let i = days - 1; i >= 0; i--) { const k = t - i, d = byDay[k] || { rounds: 0, wagered: 0, paid: 0 }; dayRows.push({ day: new Date(dayStart(k) + TZ).toISOString().slice(0, 10), ...d, profit: d.wagered - d.paid }); }
    res.json({
      days: dayRows,
      games: Object.entries(byGame).map(([game, g]) => ({ game, ...g, profit: g.wagered - g.paid, rtp: g.wagered ? g.paid / g.wagered : 0 })).sort((a, b) => b.wagered - a.wagered),
      money,
      totals: dayRows.reduce((s, d) => ({ rounds: s.rounds + d.rounds, wagered: s.wagered + d.wagered, paid: s.paid + d.paid, profit: s.profit + d.profit }), { rounds: 0, wagered: 0, paid: 0, profit: 0 })
    });
  });
  const started = Date.now();
  app.get('/api/admin/health', auth, admin, (req, res) => {
    let dbSize = 0, walSize = 0; const dbFile = process.env.DB_PATH || path.join(DB_DIR, 'velvet.sqlite');
    try { dbSize = fs.statSync(dbFile).size; } catch {} try { walSize = fs.statSync(dbFile + '-wal').size; } catch {}
    const b = listBackups(), mem = process.memoryUsage();
    const probe = (() => { try { return db.prepare('SELECT COUNT(*) n FROM users').get().n >= 0; } catch { return false; } })();
    res.json({
      ok: probe, uptimeSec: Math.round((Date.now() - started) / 1000), node: process.version, rssMB: Math.round(mem.rss / 1048576), heapMB: Math.round(mem.heapUsed / 1048576),
      dbMB: +(dbSize / 1048576).toFixed(2), walMB: +(walSize / 1048576).toFixed(2),
      players: db.prepare("SELECT COUNT(*) n FROM users WHERE role='player'").get().n,
      activeRounds: db.prepare("SELECT COUNT(*) n FROM rounds WHERE status='active'").get().n,
      maintenance: getSetting('maintenance', '0') === '1',
      lastBackup: b[0] ? { name: b[0].name, at: b[0].at, size: b[0].size } : null, backups: b.length,
      servedVia: req.headers.host || ''
    });
  });
};
