'use strict';
/* v54: phone / e-mail binding is switched OFF by default (nothing to verify, Refer & Earn opens by itself). Set REQUIRE_BINDING=1 to bring the old checks back. */
const BIND_REQUIRED = process.env.REQUIRE_BINDING === '1';
/* v45: phone-number OTP (SMS), Refer & Earn account, admin holds / freezes / pause for withdrawals.
   SMS sending: until an SMS service is connected (Admin → Phone codes) the 6-digit codes are shown to the administrator,
   who can read them out to a player through Support. Providers: "admin" (default), "webhook" (any HTTP SMS gateway) and "twilio". */
const crypto = require('crypto');
const { phoneNumber } = require('./store');

const DELAYS = [60, 120, 300, 600, 1800, 3600];       /* seconds to wait after the 1st, 2nd, 3rd ... send; 1 hour is the cap */
const RESET_AFTER = 24 * 3600000;                      /* the counter starts again after 24 h without a request */
const CODE_LIFE = 10 * 60000, MAX_TRIES = 5;

module.exports = function mountReferral(app, { db, auth, admin, mutation, fail, user, asyncRoute, authLimit }) {
  db.exec(`CREATE TABLE IF NOT EXISTS sms_codes(id INTEGER PRIMARY KEY AUTOINCREMENT,user_id INTEGER NOT NULL,mobile TEXT NOT NULL,salt TEXT NOT NULL,code_hash TEXT NOT NULL,visible TEXT,expires INTEGER NOT NULL,tries INTEGER NOT NULL DEFAULT 0,created INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS sms_codes_u ON sms_codes(user_id,created DESC);
CREATE TABLE IF NOT EXISTS sms_throttle(k TEXT PRIMARY KEY,sends INTEGER NOT NULL,last INTEGER NOT NULL);`);
  const addCol = (t, c, d) => { if (!db.prepare('PRAGMA table_info(' + t + ')').all().some(x => x.name === c)) db.exec('ALTER TABLE ' + t + ' ADD COLUMN ' + c + ' ' + d); };
  addCol('users', 'ref_joined', 'INTEGER NOT NULL DEFAULT 0');
  addCol('users', 'wd_frozen', 'INTEGER NOT NULL DEFAULT 0');
  addCol('users', 'cwd_frozen', 'INTEGER NOT NULL DEFAULT 0');
  addCol('users', 'freeze_reason', 'TEXT');
  addCol('payment_requests', 'held', 'INTEGER NOT NULL DEFAULT 0');
  addCol('payment_requests', 'hold_reason', 'TEXT');
  addCol('payment_requests', 'held_at', 'INTEGER');
  addCol('ref_hourly', 'com2', 'INTEGER NOT NULL DEFAULT 0');

  const getSet = (k, d = '') => { const r = db.prepare('SELECT value FROM settings WHERE key=?').get(k); return r ? r.value : d; };
  const putSet = (k, v) => db.prepare('INSERT INTO settings VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(k, String(v));
  const audit = (actor, target, action, detail) => db.prepare('INSERT INTO audit(actor,target,action,detail,created) VALUES(?,?,?,?,?)').run(actor, target, action, detail, Date.now());
  const safe = () => app.locals.safety;
  const maskMobile = p => String(p || '').length > 7 ? String(p).slice(0, 4) + '•••••' + String(p).slice(-3) : '';
  const playerOnly = req => { if (req.user.role !== 'player') fail('Use a player account.'); };

  /* ---------- growing resend delay ---------- */
  const waitOf = key => {
    const r = db.prepare('SELECT sends,last FROM sms_throttle WHERE k=?').get(key);
    if (!r || Date.now() - r.last > RESET_AFTER) return 0;
    const d = DELAYS[Math.min(r.sends, DELAYS.length) - 1] * 1000;
    return Math.max(0, Math.ceil((r.last + d - Date.now()) / 1000));
  };
  const bump = key => {
    const r = db.prepare('SELECT sends,last FROM sms_throttle WHERE k=?').get(key), fresh = !r || Date.now() - r.last > RESET_AFTER;
    db.prepare('INSERT INTO sms_throttle(k,sends,last) VALUES(?,?,?) ON CONFLICT(k) DO UPDATE SET sends=excluded.sends,last=excluded.last').run(key, fresh ? 1 : r.sends + 1, Date.now());
  };
  const unbump = key => { const r = db.prepare('SELECT sends FROM sms_throttle WHERE k=?').get(key); if (r) db.prepare('UPDATE sms_throttle SET sends=MAX(0,sends-1) WHERE k=?').run(key); };
  const keysOf = (uid, mobile) => ['u:' + uid, 'm:' + mobile];
  const resendIn = (uid, mobile) => Math.max(...keysOf(uid, mobile || '-').map(waitOf));

  /* ---------- sending ---------- */
  const provider = () => getSet('sms_provider', 'admin');
  const dec = v => { try { return v ? safe().decrypt(v) : ''; } catch { return ''; } };
  const smsText = c => 'Sitara Royale code: ' + c + '. Valid for 10 minutes. Do not share it with anyone.';
  const fill = (t, to, text, enc = x => x) => String(t).replace(/\{to\}/g, enc(to)).replace(/\{plain_to\}/g, enc(String(to).replace(/^\+/, ''))).replace(/\{text\}/g, enc(text));
  async function sendSms(to, text) {
    const p = provider();
    if (p === 'admin') return { admin: true };
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), 15000);
    try {
      if (p === 'webhook') {
        const url = dec(getSet('sms_url')), body = getSet('sms_body', '');
        if (!url) throw new Error('SMS URL is not set');
        const r = body
          ? await fetch(fill(url, to, text, encodeURIComponent), { method: 'POST', headers: { 'Content-Type': getSet('sms_ctype', 'application/json') }, body: fill(body, to, text, v => /json/i.test(getSet('sms_ctype', 'application/json')) ? JSON.stringify(v).slice(1, -1) : encodeURIComponent(v)), signal: ac.signal })
          : await fetch(fill(url, to, text, encodeURIComponent), { signal: ac.signal });
        if (!r.ok) throw new Error('SMS gateway answered ' + r.status);
      } else if (p === 'twilio') {
        const sid = getSet('sms_twilio_sid'), tok = dec(getSet('sms_twilio_token')), from = getSet('sms_twilio_from');
        if (!sid || !tok || !from) throw new Error('Twilio is not fully set');
        const r = await fetch('https://api.twilio.com/2010-04-01/Accounts/' + encodeURIComponent(sid) + '/Messages.json', { method: 'POST', headers: { Authorization: 'Basic ' + Buffer.from(sid + ':' + tok).toString('base64'), 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ To: to, From: from, Body: text }).toString(), signal: ac.signal });
        if (!r.ok) throw new Error('Twilio answered ' + r.status);
      } else throw new Error('Unknown SMS provider');
    } finally { clearTimeout(t); }
    return { admin: false };
  }

  const hashCode = (salt, code) => crypto.createHash('sha256').update(salt + ':' + code).digest('hex');
  const dupOf = (p, id) => db.prepare('SELECT 1 FROM users WHERE id!=? AND ((mobile=? AND mobile_verified>0) OR phone=?)').get(id, p, p);

  app.get('/api/phone/status', auth, (req, res) => {
    playerOnly(req); const u = db.prepare('SELECT mobile,mobile_verified,ref_joined FROM users WHERE id=?').get(req.user.id);
    res.json({ mobile: maskMobile(u.mobile), hasMobile: !!u.mobile, verified: u.mobile_verified > 0, joined: u.ref_joined > 0, resendIn: u.mobile ? resendIn(req.user.id, u.mobile) : 0, byAdmin: provider() === 'admin' });
  });
  app.post('/api/phone/send', auth, authLimit, asyncRoute(async (req, res) => {
    playerOnly(req);
    const u = db.prepare('SELECT id,mobile,mobile_verified FROM users WHERE id=?').get(req.user.id);
    let p = u.mobile;
    if (typeof req.body.phone === 'string' && req.body.phone.trim()) {
      p = phoneNumber(req.body.phone);
      if (!p) fail('Enter a valid mobile number, for example 03001234567 or +923001234567.');
      if (dupOf(p, u.id)) fail('This number is already used by another account.', 409);
    }
    if (!p) fail('Enter your mobile number first.');
    if (u.mobile_verified > 0 && u.mobile === p) return res.json({ verified: true, mobile: maskMobile(p) });
    const w = resendIn(u.id, p);
    if (w > 0) return res.json({ sent: false, resendIn: w, mobile: maskMobile(p), error: 'Please wait ' + (w >= 120 ? Math.ceil(w / 60) + ' minutes' : w + ' seconds') + ' before asking for another code.' });
    const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0'), salt = crypto.randomBytes(8).toString('hex');
    db.prepare('UPDATE users SET mobile=?,mobile_verified=0 WHERE id=?').run(p, u.id);
    db.prepare('DELETE FROM sms_codes WHERE user_id=?').run(u.id);
    const row = db.prepare('INSERT INTO sms_codes(user_id,mobile,salt,code_hash,visible,expires,created) VALUES(?,?,?,?,?,?,?)').run(u.id, p, salt, hashCode(salt, code), provider() === 'admin' ? code : null, Date.now() + CODE_LIFE, Date.now());
    try { await sendSms(p, smsText(code)); }
    catch (e) { db.prepare('DELETE FROM sms_codes WHERE id=?').run(row.lastInsertRowid); console.error('SMS failed:', e.message); fail('We could not send the SMS right now. Try again in a few minutes or contact Support.', 502); }
    keysOf(u.id, p).forEach(bump);
    audit(u.id, u.id, 'phone_code_sent', '{}');
    res.json({ sent: true, resendIn: resendIn(u.id, p), mobile: maskMobile(p), byAdmin: provider() === 'admin' });
  }));
  app.post('/api/phone/confirm', auth, authLimit, asyncRoute(async (req, res) => {
    playerOnly(req); const u = db.prepare('SELECT id,mobile,mobile_verified FROM users WHERE id=?').get(req.user.id);
    if (u.mobile_verified > 0) return res.json({ verified: true });
    const c = String(req.body.code || '').replace(/\s+/g, '');
    if (!/^\d{6}$/.test(c)) fail('Type the 6-digit code from the SMS.');
    const r = db.prepare('SELECT * FROM sms_codes WHERE user_id=? ORDER BY created DESC LIMIT 1').get(u.id);
    if (!r || r.mobile !== u.mobile || r.expires < Date.now()) fail('This code has expired. Ask for a new one.', 410);
    if (r.tries >= MAX_TRIES) fail('Too many wrong codes. Ask for a new one.', 429);
    if (hashCode(r.salt, c) !== r.code_hash) { db.prepare('UPDATE sms_codes SET tries=tries+1 WHERE id=?').run(r.id); fail('That code is not correct. ' + Math.max(0, MAX_TRIES - r.tries - 1) + ' tries left for this code.', 400); }
    db.transaction(() => {
      if (dupOf(u.mobile, u.id)) fail('This number is already used by another account.', 409);
      db.prepare("UPDATE users SET mobile=NULL,mobile_verified=0 WHERE mobile=? AND id!=? AND mobile_verified=0").run(u.mobile, u.id);
      db.prepare('UPDATE users SET mobile_verified=? WHERE id=?').run(Date.now(), u.id);
      db.prepare('DELETE FROM sms_codes WHERE user_id=?').run(u.id);
    })();
    audit(u.id, u.id, 'phone_verified', '{}');
    res.json({ verified: true, mobile: maskMobile(u.mobile) });
  }));

  /* old "bind phone" route now also asks for the SMS code */
  app.post('/api/bind/phone', auth, authLimit, asyncRoute(async (req, res) => fail('Use the SMS code step: the number is saved after you type the code.', 410)));

  /* ---------- Refer & Earn account ---------- */
  app.post('/api/agent/join', auth, authLimit, mutation('refjoin', req => {
    playerOnly(req); const u = db.prepare('SELECT id,mobile_verified,ref_joined FROM users WHERE id=?').get(req.user.id);
    if (u.ref_joined > 0) return { ok: true, joined: true };
    if (BIND_REQUIRED && !(u.mobile_verified > 0)) fail('Verify your phone number with the SMS code first.', 403);
    db.prepare('UPDATE users SET ref_joined=? WHERE id=?').run(Date.now(), u.id);
    audit(u.id, u.id, 'ref_joined', '{}');
    return { ok: true, joined: true };
  }));

  /* ---------- admin: SMS settings and the codes waiting to be read out ---------- */
  app.get('/api/admin/sms', auth, admin, (req, res) => {
    const pending = db.prepare("SELECT c.id,c.mobile,c.visible,c.created,c.expires,u.uid,u.name FROM sms_codes c JOIN users u ON u.id=c.user_id WHERE c.visible IS NOT NULL AND c.expires>? ORDER BY c.created DESC LIMIT 40").all(Date.now());
    res.json({ provider: provider(), hasUrl: !!getSet('sms_url'), body: getSet('sms_body', ''), ctype: getSet('sms_ctype', 'application/json'), twilioSid: getSet('sms_twilio_sid'), twilioFrom: getSet('sms_twilio_from'), hasTwilioToken: !!getSet('sms_twilio_token'), pending, verified: db.prepare('SELECT COUNT(*) n FROM users WHERE mobile_verified>0').get().n, joined: db.prepare('SELECT COUNT(*) n FROM users WHERE ref_joined>0').get().n });
  });
  app.post('/api/admin/sms', auth, admin, mutation('smsset', req => {
    const b = req.body || {}, p = b.provider;
    if (!['admin', 'webhook', 'twilio'].includes(p)) fail('Choose admin, webhook or twilio.');
    if (typeof b.url === 'string' && b.url.trim()) { if (!/^https?:\/\/[^\s]{6,600}$/.test(b.url.trim())) fail('The gateway URL must start with http:// or https://'); putSet('sms_url', safe().encrypt(b.url.trim())); }
    if (typeof b.body === 'string') putSet('sms_body', b.body.slice(0, 1000));
    if (typeof b.ctype === 'string' && b.ctype.trim()) putSet('sms_ctype', b.ctype.trim().slice(0, 80));
    if (typeof b.twilioSid === 'string') putSet('sms_twilio_sid', b.twilioSid.trim().slice(0, 80));
    if (typeof b.twilioFrom === 'string') putSet('sms_twilio_from', b.twilioFrom.trim().slice(0, 30));
    if (typeof b.twilioToken === 'string' && b.twilioToken.trim()) putSet('sms_twilio_token', safe().encrypt(b.twilioToken.trim()));
    if (p === 'webhook' && !getSet('sms_url')) fail('Enter the gateway URL first.');
    if (p === 'twilio' && !(getSet('sms_twilio_sid') && getSet('sms_twilio_token') && getSet('sms_twilio_from'))) fail('Twilio needs the Account SID, Auth token and From number.');
    putSet('sms_provider', p); audit(req.user.id, null, 'sms_settings', JSON.stringify({ provider: p }));
    return { ok: true };
  }));
  app.post('/api/admin/sms/test', auth, admin, authLimit, asyncRoute(async (req, res) => {
    const to = phoneNumber(String(req.body.to || '')); if (!to) fail('Enter a valid number.');
    if (provider() === 'admin') fail('Pick and save a real SMS service first.');
    try { await sendSms(to, 'Sitara Royale test message.'); } catch (e) { fail('Sending failed: ' + e.message, 502); }
    res.json({ ok: true });
  }));

  /* ---------- admin (owner only): delete a player's Refer & Earn account ---------- */
  const ownerOnly = req => { if (req.user.role !== 'admin') fail('Only the owner can do this.', 403); };
  const referInfo = u => ({
    uid: u.uid, name: u.name, joined: u.ref_joined > 0, mobile: u.mobile || '', verified: u.mobile_verified > 0,
    team: db.prepare('SELECT COUNT(*) n FROM users WHERE referrer=?').get(u.id).n,
    commission: u.commission, pendingWithdrawals: db.prepare("SELECT COUNT(*) n FROM payment_requests WHERE user_id=? AND source='commission' AND status='pending'").get(u.id).n
  });
  app.get('/api/admin/refer-account/:uid', auth, admin, (req, res) => {
    ownerOnly(req);
    const u = db.prepare("SELECT id,uid,name,mobile,mobile_verified,ref_joined,commission FROM users WHERE uid=? AND role='player'").get(Number(req.params.uid));
    if (!u) return res.status(404).json({ error: 'Player not found.' });
    res.json(referInfo(u));
  });
  app.post('/api/admin/refer-account/delete', auth, admin, mutation('refdel', req => {
    ownerOnly(req);
    const b = req.body || {}, reason = String(b.reason || '').trim();
    const u = db.prepare("SELECT id,uid,name,mobile,mobile_verified,ref_joined,commission FROM users WHERE uid=? AND role='player'").get(Number(b.uid));
    if (!u) fail('Player not found.', 404);
    if (!(u.ref_joined > 0) && !u.mobile) fail('This player has no Refer & Earn account to delete.', 409);
    if (reason.length < 5 || reason.length > 200) fail('Write a reason of 5–200 characters.');
    const clear = !!b.clearCommission, detach = !!b.detachTeam, info = referInfo(u);
    db.transaction(() => {
      db.prepare('UPDATE users SET ref_joined=0,mobile=NULL,mobile_verified=0 WHERE id=?').run(u.id);
      db.prepare('DELETE FROM sms_codes WHERE user_id=?').run(u.id);
      db.prepare('DELETE FROM sms_throttle WHERE k=? OR k=?').run('u:' + u.id, 'm:' + (u.mobile || '-'));
      if (clear) db.prepare('UPDATE users SET commission=0,commission_micro=0 WHERE id=?').run(u.id);
      if (detach) db.prepare('UPDATE users SET referrer=NULL WHERE referrer=?').run(u.id);
      audit(req.user.id, u.id, 'refer_account_deleted', JSON.stringify({ reason, mobile: maskMobile(u.mobile), team: info.team, commission: info.commission, clearedCommission: clear, detachedTeam: detach }));
    })();
    return { ok: true, freedNumber: maskMobile(u.mobile), team: info.team, commissionLeft: clear ? 0 : info.commission };
  }));

  /* ---------- admin: hold a withdrawal, freeze a player, pause all withdrawals ---------- */
  app.post('/api/admin/request/hold', auth, admin, mutation('whold', req => {
    const r = db.prepare('SELECT * FROM payment_requests WHERE id=?').get(req.body.id);
    if (!r || r.kind !== 'withdraw') fail('Withdrawal request not found.', 404);
    if (r.status !== 'pending') fail('This request was already ' + r.status + '.', 409);
    const hold = req.body.hold !== false, reason = String(req.body.reason || '').trim();
    if (!hold && req.user.role !== 'admin') fail('Only the owner can release a hold.', 403);
    if (hold && (reason.length < 3 || reason.length > 500)) fail('Write a private reason for the hold (3–500 characters).');
    db.prepare('UPDATE payment_requests SET held=?,hold_reason=?,held_at=? WHERE id=?').run(hold ? 1 : 0, hold ? reason : r.hold_reason, hold ? Date.now() : null, r.id);
    audit(req.user.id, r.user_id, hold ? 'withdraw_hold' : 'withdraw_release', JSON.stringify({ id: r.id, reason: hold ? reason : '' }));
    return { ok: true, held: hold };
  }));
  app.post('/api/admin/user-freeze', auth, admin, mutation('ufreeze', req => {
    const u = db.prepare("SELECT id FROM users WHERE uid=? AND role='player'").get(Number(req.body.uid)); if (!u) fail('Select a player.');
    const game = !!req.body.game, comm = !!req.body.commission, reason = String(req.body.reason || '').trim();
    if ((game || comm) && (reason.length < 3 || reason.length > 500)) fail('Write a private reason (3–500 characters).');
    db.prepare('UPDATE users SET wd_frozen=?,cwd_frozen=?,freeze_reason=? WHERE id=?').run(game ? 1 : 0, comm ? 1 : 0, game || comm ? reason : null, u.id);
    audit(req.user.id, u.id, 'user_freeze', JSON.stringify({ game, commission: comm, reason }));
    return { ok: true };
  }));
  app.get('/api/admin/user-freeze/:uid', auth, admin, (req, res) => {
    const u = db.prepare("SELECT id,uid,name,wd_frozen,cwd_frozen,freeze_reason,mobile,mobile_verified,ref_joined FROM users WHERE uid=? AND role='player'").get(Number(req.params.uid));
    if (!u) return res.status(404).json({ error: 'Player not found.' });
    res.json({ uid: u.uid, name: u.name, game: !!u.wd_frozen, commission: !!u.cwd_frozen, reason: u.freeze_reason || '', mobile: u.mobile || '', mobileVerified: u.mobile_verified > 0, joined: u.ref_joined > 0 });
  });
  app.get('/api/admin/withdraw-pause', auth, admin, (req, res) => res.json({ game: getSet('pause_game', '0') === '1', commission: getSet('pause_comm', '0') === '1', message: getSet('pause_msg', '') }));
  app.post('/api/admin/withdraw-pause', auth, admin, mutation('wpause', req => {
    putSet('pause_game', req.body.game ? '1' : '0'); putSet('pause_comm', req.body.commission ? '1' : '0'); putSet('pause_msg', String(req.body.message || '').trim().slice(0, 200));
    audit(req.user.id, null, 'withdraw_pause', JSON.stringify({ game: !!req.body.game, commission: !!req.body.commission }));
    return { ok: true };
  }));
  /* used by wallet.js before any withdrawal */
  app.locals.wdBlock = (uid, commission) => {
    if (getSet(commission ? 'pause_comm' : 'pause_game', '0') === '1') return getSet('pause_msg', '') || 'Withdrawals are paused for a short time. Please try again later.';
    const u = db.prepare('SELECT wd_frozen,cwd_frozen,mobile_verified,ref_joined FROM users WHERE id=?').get(uid);
    if (BIND_REQUIRED && commission && !(u.mobile_verified > 0 && u.ref_joined > 0)) return 'Verify your phone number and create your Refer & Earn account first.';
    if ((commission ? u.cwd_frozen : u.wd_frozen)) return 'Withdrawals are not available for this account right now. Please contact Customer Support.';
    return '';
  };
};
