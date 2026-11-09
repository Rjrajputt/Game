'use strict';
/* Safety layer.
   - E-mail verification (free): a 6-digit code is e-mailed to the player (see mailer.js: Brevo free plan or Gmail app password).
     Used after sign-up, for "Forgot password", and before linking a payout account / withdrawing.
   - ID-card (CNIC) helpers: stored encrypted, one card per game account (hash index).
   - Settings: e-mail sender (secret key stored encrypted), verification mode, waiting period for newly linked payout accounts.
   - Phone-number verification is NOT done yet (planned for later, once a free method is chosen). */
const crypto = require('crypto'), fs = require('fs'), path = require('path');
const createMailer = require('./mailer');
const { emailAddress, phoneNumber, disposableEmail } = require('./store');

const CODE_LIFE = 15 * 60000, COOLDOWN = 60000, HOURLY = 5, MAX_TRIES = 5;

module.exports = function mountSafety(app, { db, auth, admin, mutation, fail, user, asyncRoute, authLimit, hashPassword, DB_DIR }) {
  db.exec(`CREATE TABLE IF NOT EXISTS email_codes(id INTEGER PRIMARY KEY,user_id INTEGER NOT NULL,kind TEXT NOT NULL,code_hash TEXT NOT NULL,expires INTEGER NOT NULL,tries INTEGER NOT NULL DEFAULT 0,created INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS email_codes_u ON email_codes(user_id,kind,created DESC);`);
  if (!db.prepare('PRAGMA table_info(email_codes)').all().some(c => c.name === 'target')) db.exec('ALTER TABLE email_codes ADD COLUMN target TEXT');
  const audit = (actor, target, action, detail) => db.prepare('INSERT INTO audit(actor,target,action,detail,created) VALUES(?,?,?,?,?)').run(actor, target, action, detail, Date.now());
  const getSet = (k, d = '') => { const r = db.prepare('SELECT value FROM settings WHERE key=?').get(k); return r ? r.value : d; };
  const putSet = (k, v) => db.prepare('INSERT INTO settings VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(k, String(v));

  /* ---------- secret key (encrypts ID-card numbers, signs hashes) ---------- */
  const keyFile = path.join(DB_DIR, 'secret.key');
  let KEY;
  if (process.env.VELVET_SECRET && process.env.VELVET_SECRET.length >= 16) KEY = crypto.createHash('sha256').update(process.env.VELVET_SECRET).digest();
  else {
    try { KEY = Buffer.from(fs.readFileSync(keyFile, 'utf8').trim(), 'hex'); } catch { }
    if (!KEY || KEY.length !== 32) { KEY = crypto.randomBytes(32); fs.mkdirSync(DB_DIR, { recursive: true }); fs.writeFileSync(keyFile, KEY.toString('hex'), { mode: 0o600 }); }
  }
  const cnicHash = c => crypto.createHmac('sha256', KEY).update('cnic:' + c).digest('hex');
  const encrypt = t => { const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', KEY, iv), e = Buffer.concat([c.update(t, 'utf8'), c.final()]); return iv.toString('hex') + ':' + c.getAuthTag().toString('hex') + ':' + e.toString('hex'); };
  const decrypt = s => { try { const [iv, tag, e] = String(s).split(':'); const d = crypto.createDecipheriv('aes-256-gcm', KEY, Buffer.from(iv, 'hex')); d.setAuthTag(Buffer.from(tag, 'hex')); return Buffer.concat([d.update(Buffer.from(e, 'hex')), d.final()]).toString('utf8'); } catch { return null; } };
  const cnicOf = id => { const r = db.prepare('SELECT cnic_enc FROM users WHERE id=?').get(id); return r && r.cnic_enc ? decrypt(r.cnic_enc) : null; };
  const normCnic = v => { const s = String(v ?? '').replace(/[\s-]/g, ''); return /^\d{13}$/.test(s) ? s : null; };

  /* ---------- settings ---------- */
  const mailer = createMailer({ getSet, decrypt });
  const configured = () => mailer.configured();
  /* Email verification is always required once a sender is connected: players must enter the code before they can play. */
  const mode = () => 'strict';
  const holdHours = () => { const n = Number(getSet('acc_hold_hours', '24')); return Number.isFinite(n) && n >= 0 && n <= 720 ? n : 24; };
  const isEmail = id => typeof id === 'string' && id.includes('@');
  const maskEmail = e => { const [l, d] = String(e).split('@'); return l.slice(0, Math.min(2, l.length)) + '•••@' + (d || ''); };

  /* ---------- e-mail codes ---------- */
  const codeHash = (uid, kind, code) => crypto.createHmac('sha256', KEY).update('otp:' + uid + ':' + kind + ':' + code).digest('hex');
  const resendIn = (uid, kind) => { const r = db.prepare('SELECT created FROM email_codes WHERE user_id=? AND kind=? ORDER BY created DESC LIMIT 1').get(uid, kind); return r ? Math.max(0, Math.ceil((r.created + COOLDOWN - Date.now()) / 1000)) : 0; };
  const TEXT = {
    verify: c => ['Your Velvet Royale code: ' + c, 'Your Velvet Royale verification code is:\n\n    ' + c + '\n\nIt works for 15 minutes. Type it in the game to verify your email.\nIf you did not create an account, ignore this message.\n\nآپ کا ویلویٹ رائل کوڈ: ' + c],
    bind: c => ['Your Velvet Royale code: ' + c, 'Your code to link this email to your Velvet Royale account is:\n\n    ' + c + '\n\nIt works for 15 minutes. If you did not ask for this, ignore this message.\n\nآپ کا ویلویٹ رائل کوڈ: ' + c],
    reset: c => ['Velvet Royale password reset code: ' + c, 'Your code to choose a new Velvet Royale password is:\n\n    ' + c + '\n\nIt works for 15 minutes. If you did not ask for this, ignore this message — your password has not changed.\n\nپاس ورڈ بدلنے کا کوڈ: ' + c]
  };
  /* returns {sent:true} | throws a friendly error. quiet=true: never reveal anything (used for forgot-password) */
  async function sendCode(u, kind, quiet, to) {
    const last = resendIn(u.id, kind);
    if (last > 0) { if (quiet) return { sent: false }; fail('Please wait ' + last + ' seconds before asking for another code.', 429); }
    const n = db.prepare('SELECT COUNT(*) n FROM email_codes WHERE user_id=? AND kind=? AND created>?').get(u.id, kind, Date.now() - 3600000).n;
    if (n >= HOURLY) { if (quiet) return { sent: false }; fail('Too many codes were requested. Try again in about an hour.', 429); }
    const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
    const row = db.prepare('INSERT INTO email_codes(user_id,kind,code_hash,expires,created,target) VALUES(?,?,?,?,?,?)').run(u.id, kind, codeHash(u.id, kind, code), Date.now() + CODE_LIFE, Date.now(), to || null);
    try { const [sub, body] = TEXT[kind](code); await mailer.send(to || u.phone, sub, body); }
    catch (e) {
      db.prepare('DELETE FROM email_codes WHERE id=?').run(row.lastInsertRowid);
      console.error('E-mail sending failed:', e.message);
      if (quiet) return { sent: false };
      fail('We could not send the email right now. Check the address and try again in a minute. If it keeps failing, use Customer Support.', 502);
    }
    return { sent: true };
  }
  function checkCode(uid, kind, code, target) {
    const c = String(code || '').replace(/\s+/g, '');
    if (!/^\d{6}$/.test(c)) fail('Type the 6-digit code from the email.');
    const r = db.prepare('SELECT * FROM email_codes WHERE user_id=? AND kind=? ORDER BY created DESC LIMIT 1').get(uid, kind);
    if (!r || r.expires < Date.now()) fail('This code has expired. Ask for a new one.', 410);
    if (r.tries >= MAX_TRIES) fail('Too many wrong codes. Ask for a new one.', 429);
    if (target !== undefined && r.target !== target) fail('This code was sent to a different email. Ask for a new code.', 400);
    const a = Buffer.from(codeHash(uid, kind, c), 'hex'), b = Buffer.from(r.code_hash, 'hex');
    if (!crypto.timingSafeEqual(a, b)) { db.prepare('UPDATE email_codes SET tries=tries+1 WHERE id=?').run(r.id); fail('That code is not correct.', 400); }
    db.prepare('DELETE FROM email_codes WHERE user_id=? AND kind=?').run(uid, kind);
  }

  /* ---------- helpers exposed to other modules ---------- */
  /* Email verification happens ONCE, at registration. Accounts that existed before this rule was introduced (created before
     'verify_from') are never asked, and nothing else (linking an account, withdrawing, playing later) asks again. */
  if (!getSet('verify_from', '')) putSet('verify_from', Date.now());
  const since = () => Number(getSet('verify_from', '0')) || 0;
  const needs = u => configured() && u.role === 'player' && isEmail(u.phone) && !u.verified && Number(u.created) >= since();
  app.locals.safety = {
    configured, mode, holdHours, cnicHash, encrypt, decrypt, cnicOf, normCnic, maskEmail,
    /* may this player link a payout account / withdraw? (old phone-number accounts are not asked, they have no email) */
    phoneOk: () => true,
    info: u => ({ configured: configured(), mode: mode(), needVerify: needs(u) && mode() === 'strict', verified: !!u.verified || !isEmail(u.phone) || !needs(u), email: isEmail(u.phone) ? maskEmail(u.phone) : null }),
    afterRegister: id => { const u = db.prepare('SELECT id,phone FROM users WHERE id=?').get(id); if (u && isEmail(u.phone) && configured()) sendCode(u, 'verify', true).catch(() => { }); }
  };
  const mask = c => c ? '•••••••••' + c.slice(-4) : null;
  app.locals.safety.mask = mask;

  /* strict mode: unverified players may look around but cannot place bets or open rounds */
  const gate = (req, res, next) => {
    if (req.method === 'GET' || req.method === 'HEAD' || !configured() || mode() !== 'strict') return next();
    const t = req.cookies && req.cookies.velvet_session; if (!t) return next();
    const r = db.prepare('SELECT u.role,u.phone,u.verified,u.suspended,u.created FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token=? AND s.expires>?').get(crypto.createHash('sha256').update(t).digest('hex'), Date.now());
    if (r && r.role === 'player' && !r.verified && isEmail(r.phone) && Number(r.created) >= since() && !/\/(leave|clear)$/.test(req.path)) return res.status(403).json({ error: 'Verify your email to play. Open Menu → Verify email.', code: 'verify' });
    next();
  };
  app.use(['/api/play', '/api/action', '/api/table'], gate);

  /* ---------- player: verify e-mail ---------- */
  app.post('/api/verify/send', auth, authLimit, asyncRoute(async (req, res) => {
    if (req.user.role !== 'player') fail('Use a player account.');
    if (!isEmail(req.user.phone) || req.user.verified) return res.json({ verified: true });
    if (!configured()) fail('Email verification is not switched on yet. Please try again later or contact support.', 503);
    await sendCode({ id: req.user.id, phone: req.user.phone }, 'verify', false);
    res.json({ verified: false, sent: true, email: maskEmail(req.user.phone), resendIn: Math.ceil(COOLDOWN / 1000) });
  }));
  app.post('/api/verify/confirm', auth, authLimit, asyncRoute(async (req, res) => {
    if (req.user.role !== 'player') fail('Use a player account.');
    if (req.user.verified || !isEmail(req.user.phone)) return res.json({ verified: true, ...app.locals.safety.info(req.user) });
    checkCode(req.user.id, 'verify', req.body.code);
    db.prepare('UPDATE users SET verified=? WHERE id=?').run(Date.now(), req.user.id);
    audit(req.user.id, req.user.id, 'email_verified', '{}');
    res.json({ verified: true, ...app.locals.safety.info({ ...req.user, verified: 1 }) });
  }));
  app.get('/api/verify/status', auth, (req, res) => res.json({ ...app.locals.safety.info(req.user), resendIn: resendIn(req.user.id, 'verify') }));


  /* ---------- player: link (bind) an email and a mobile number to the account ----------
     Email: a 6-digit code is e-mailed to the new address; typing it proves the address is yours. Quick-play accounts become normal
     email accounts (the same password now also works with that email, and "Forgot password" works).
     Mobile number: saved as "not verified" - the SMS code step will be added later. */
  const maskMobile = p => String(p).slice(0, 4) + '•••••' + String(p).slice(-3);
  const dupEmail = (e, id) => db.prepare('SELECT 1 FROM users WHERE phone=? AND id!=?').get(e, id);
  app.post('/api/bind/email/send', auth, authLimit, asyncRoute(async (req, res) => {
    const u = db.prepare('SELECT id,phone,verified,role FROM users WHERE id=?').get(req.user.id);
    if (!u || u.role !== 'player') fail('Use a player account.');
    if (isEmail(u.phone)) fail(u.verified ? 'An email is already linked to this account.' : 'Your email is not verified yet. Use "Verify" instead.');
    if (!configured()) fail('Email codes are not switched on yet. Please try again later or contact support.', 503);
    const e = emailAddress(req.body.email); if (!e) fail('Enter a valid email address, such as name@gmail.com.');
    if (disposableEmail(e)) fail('Please use a normal email address (temporary inboxes are not accepted).');
    if (dupEmail(e, u.id)) fail('This email is already used by another account.', 409);
    await sendCode({ id: u.id, phone: u.phone }, 'bind', false, e);
    res.json({ sent: true, email: maskEmail(e), resendIn: Math.ceil(COOLDOWN / 1000) });
  }));
  app.post('/api/bind/email/confirm', auth, authLimit, asyncRoute(async (req, res) => {
    const u = db.prepare('SELECT id,phone,verified,role,mobile FROM users WHERE id=?').get(req.user.id);
    if (!u || u.role !== 'player') fail('Use a player account.');
    if (isEmail(u.phone)) fail('An email is already linked to this account.');
    const e = emailAddress(req.body.email); if (!e) fail('Enter a valid email address.');
    checkCode(u.id, 'bind', req.body.code, e);
    try {
      db.transaction(() => {
        if (dupEmail(e, u.id)) fail('This email is already used by another account.', 409);
        const keep = !u.mobile && !String(u.phone).startsWith('guest:') && phoneNumber(u.phone) ? u.phone : null; /* an old phone-number login becomes the bound mobile */
        db.prepare('UPDATE users SET phone=?,verified=?,mobile=COALESCE(mobile,?) WHERE id=?').run(e, Date.now(), keep, u.id);
      })();
    } catch (err) { if (/UNIQUE/i.test(String(err.message))) fail('This email is already used by another account.', 409); throw err; }
    audit(req.user.id, req.user.id, 'email_bound', '{}');
    res.json({ ok: true, email: maskEmail(e) });
  }));
  app.post('/api/bind/phone', auth, authLimit, asyncRoute(async (req, res) => {
    const u = db.prepare('SELECT id,phone,role FROM users WHERE id=?').get(req.user.id);
    if (!u || u.role !== 'player') fail('Use a player account.');
    const p = phoneNumber(typeof req.body.phone === 'string' ? req.body.phone : '');
    if (!p) fail('Enter a valid mobile number, for example 03001234567 or +923001234567.');
    if (db.prepare('SELECT 1 FROM users WHERE id!=? AND (mobile=? OR phone=?)').get(u.id, p, p)) fail('This number is already linked to another account.', 409);
    db.prepare('UPDATE users SET mobile=?,mobile_verified=0 WHERE id=?').run(p, u.id);
    audit(req.user.id, req.user.id, 'mobile_bound', '{}');
    res.json({ ok: true, mobile: maskMobile(p), verified: false });
  }));

  /* ---------- public: forgot password (by e-mail code) ---------- */
  app.post('/api/reset/start', authLimit, asyncRoute(async (req, res) => {
    if (!configured()) fail('Password reset by email is not switched on yet. Please open Customer Support from a friend’s phone or contact the administrator.', 503);
    const e = emailAddress(req.body.email); if (!e) fail('Enter the email address of your account.');
    const u = db.prepare("SELECT id,phone FROM users WHERE phone=? AND role='player'").get(e);
    if (u) await sendCode(u, 'reset', true);
    res.json({ ok: true, resendIn: Math.ceil(COOLDOWN / 1000) }); /* same answer whether or not the account exists */
  }));
  app.post('/api/reset/complete', authLimit, asyncRoute(async (req, res) => {
    const pw = req.body.password, e = emailAddress(req.body.email);
    if (typeof pw !== 'string' || pw.length < 10 || pw.length > 128) fail('Choose a password between 10 and 128 characters.');
    const u = e ? db.prepare("SELECT id FROM users WHERE phone=? AND role='player'").get(e) : null;
    if (!u) fail('That code is not correct.', 400);
    checkCode(u.id, 'reset', req.body.code);
    const hash = await hashPassword(pw);
    try { db.prepare('UPDATE users SET pw_enc=? WHERE id=?').run(encrypt(pw), u.id); } catch {}
    db.transaction(() => { db.prepare('UPDATE users SET password=?,login_fails=0,login_lock=0,verified=CASE WHEN verified>0 THEN verified ELSE ? END WHERE id=?').run(hash, Date.now(), u.id); db.prepare('DELETE FROM sessions WHERE user_id=?').run(u.id); })();
    audit(u.id, u.id, 'password_reset_email', '{}');
    res.json({ ok: true });
  }));

  /* ---------- admin ---------- */
  const state = () => { const c = mailer.cfg(); return { configured: configured(), provider: c.provider || '', from: c.from, name: c.name, hasKey: !!c.key, mode: mode(), holdHours: holdHours(), verified: db.prepare("SELECT COUNT(*) n FROM users WHERE role='player' AND verified>0").get().n, players: db.prepare("SELECT COUNT(*) n FROM users WHERE role='player'").get().n, sentToday: db.prepare('SELECT COUNT(*) n FROM email_codes WHERE created>?').get(Date.now() - 86400000).n }; };
  app.get('/api/admin/safety', auth, admin, (req, res) => res.json(state()));
  /* Fresh start: removes all players and all their records (admin password + typed phrase required). */
  app.post('/api/admin/wipe-players', auth, admin, authLimit, asyncRoute(async (req, res) => {
    const { verifyPassword } = require('./store');
    const pw = req.body.password, phrase = req.body.phrase;
    if (typeof pw !== 'string' || pw.length > 128) fail('Enter your admin password.');
    if (phrase !== 'DELETE ALL PLAYERS') fail('Type DELETE ALL PLAYERS exactly to confirm.');
    const row = db.prepare('SELECT password FROM users WHERE id=?').get(req.user.id);
    if (!row || !(await verifyPassword(pw, row.password))) { const e = new Error('Wrong admin password.'); e.status = 403; throw e; }
    const out = require('./wipe').wipePlayers(db, DB_DIR, req.user.id);
    if (app.locals.resetTables) app.locals.resetTables();
    res.json({ ok: true, ...out });
  }));
  app.post('/api/admin/safety', auth, admin, asyncRoute(async (req, res) => {
    const b = req.body || {};
    if (b.provider !== undefined) {
      if (!['brevo', 'gmail'].includes(b.provider)) fail('Choose Brevo or Gmail.');
      const from = emailAddress(String(b.from || '').trim()) ? String(b.from).trim().toLowerCase() : '';
      if (!from) fail('Enter the sender email address.');
      if (b.provider === 'gmail' && !/@(gmail|googlemail)\.com$/.test(from)) fail('For Gmail the sender must be your @gmail.com address.');
      const key = typeof b.key === 'string' ? b.key.trim() : '';
      if (!key && !mailer.cfg().key) fail('Paste the ' + (b.provider === 'brevo' ? 'Brevo API key' : 'Gmail app password') + '.');
      if (key) {
        if (b.provider === 'gmail' && !/^[a-z]{16}$/i.test(key.replace(/\s+/g, ''))) fail('A Google app password is 16 letters (shown as 4 groups of 4). Create it at myaccount.google.com → Security → App passwords.');
        if (b.provider === 'brevo' && key.length < 20) fail('That does not look like a Brevo API key (it starts with xkeysib-).');
        putSet('mail_key', encrypt(key));
      }
      putSet('mail_provider', b.provider); putSet('mail_from', from); putSet('mail_name', String(b.name || 'Velvet Royale').trim().slice(0, 40) || 'Velvet Royale');
      audit(req.user.id, null, 'safety_mail_set', JSON.stringify({ provider: b.provider, from }));
    }
    if (b.clearMail === true) { putSet('mail_provider', ''); putSet('mail_key', ''); audit(req.user.id, null, 'safety_mail_clear', '{}'); }
    if (b.mode !== undefined) { if (!['strict', 'withdraw'].includes(b.mode)) fail('Choose a verification mode.'); putSet('verify_mode', b.mode); }
    if (b.holdHours !== undefined) { if (!Number.isInteger(b.holdHours) || b.holdHours < 0 || b.holdHours > 720) fail('Waiting period must be 0–720 hours.'); putSet('acc_hold_hours', b.holdHours); }
    audit(req.user.id, null, 'safety_settings', JSON.stringify({ mode: b.mode, holdHours: b.holdHours }));
    res.json(state());
  }));
  app.post('/api/admin/safety/test', auth, admin, asyncRoute(async (req, res) => {
    if (!configured()) fail('Save the email settings first.');
    const to = emailAddress(req.body.to); if (!to) fail('Enter an email address to send the test to.');
    try { await mailer.send(to, 'Velvet Royale test email', 'This is a test email from your Velvet Royale server. If you can read it, email verification will work.\n\nCheck whether it arrived in the inbox or in Spam.'); }
    catch (e) { return res.json({ ok: false, error: e.message }); }
    res.json({ ok: true });
  }));
  app.post('/api/admin/verify-manual', auth, admin, mutation('vmanual', req => {
    const u = user(req.body.userId), reason = String(req.body.reason || '').trim();
    if (!u || u.role !== 'player') fail('Select a player.'); if (reason.length < 5 || reason.length > 200) fail('Enter a reason between 5 and 200 characters.');
    db.prepare('UPDATE users SET verified=? WHERE id=?').run(Date.now(), u.id);
    audit(req.user.id, u.id, 'email_verified_manual', JSON.stringify({ reason })); return { ok: true };
  }));
  app.post('/api/admin/unlock-login', auth, admin, mutation('unlock', req => {
    const u = user(req.body.userId); if (!u || u.role !== 'player') fail('Select a player.');
    db.prepare('UPDATE users SET login_fails=0,login_lock=0,tx_fails=0,tx_lock=0 WHERE id=?').run(u.id); audit(req.user.id, u.id, 'unlock', '{}'); return { ok: true };
  }));
  return app.locals.safety;
};
