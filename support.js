'use strict';
/* In-app customer support: categories with instructions, saved chat threads, photo submissions (ID checks),
   admin inbox with unread counts, replies, account removal and ID-card release. */
const crypto = require('crypto'), fs = require('fs'), path = require('path'), express = require('express');
const { rateLimit } = require('express-rate-limit');

const WA = '0321 9259050';
const CATEGORIES = [
  { id: 'human', icon: '🙋', label: 'Talk to an agent', blurb: 'A real person replies in this chat',
    guide: 'Thank you for contacting Sitara Royale. 🙏\n\nAn agent will be here shortly. There is nothing to worry about: your money and your account are safe.\n\nWhile you wait, please write what happened in one message (amounts, dates, a photo with the 📷 button if it helps). We will answer right here in this chat.\n\nPlease never send your password or transaction password. Urgent? WhatsApp: ' + WA },
  { id: 'deposit', icon: '💳', label: 'Deposit problem', blurb: 'Money sent but VC not added',
    guide: 'Deposit problem\n\nPlease send us in this chat:\n1) The amount you sent\n2) How you paid (Easypaisa / JazzCash / bank)\n3) The transaction ID (TID) from the payment message\n4) A screenshot of the payment (use the 📷 button)\n5) The time you paid\n\nWe check every deposit by hand and reply here.' },
  { id: 'withdraw', icon: '🏦', label: 'Withdrawal problem', blurb: 'Request waiting or rejected',
    guide: 'Withdrawal problem\n\nPlease tell us:\n1) The withdrawal amount and the date you asked\n2) Which linked account it should go to\n3) What went wrong (still waiting, rejected, money not received)\n4) A screenshot if the money did not arrive\n\nReminder: withdrawals need a verified phone, a transaction password, completed wagering, and a linked account older than the waiting period.' },
  { id: 'remove_account', icon: '🗑️', label: 'Remove a linked bank / wallet account', blurb: 'ID check required', needsId: true,
    guide: 'Remove a linked account\n\nTo protect your money we must confirm it is really you. Please send in this chat:\n\n1) 📷 A clear photo of the FRONT of your ID card (CNIC)\n2) 📷 A clear photo of the BACK of your ID card\n3) 🤳 A selfie holding the same ID card next to your face — your face and the card text must both be readable\n4) Which account to remove (Easypaisa / JazzCash / bank and the number) and why\n\nRules: photos must be real, uncropped and not edited. Do not hide any part of the card. Do not share your passwords with anyone — we never ask for them. We reply in this chat, usually within 24 hours.' },
  { id: 'cnic', icon: '🪪', label: 'ID card already used / wrong ID card', blurb: 'ID number problems', needsId: true,
    guide: 'ID card problem\n\nIf the game says your ID card is already linked to another account, or you typed the wrong ID card, send:\n\n1) 📷 ID card FRONT photo\n2) 📷 ID card BACK photo\n3) 🤳 Selfie holding the card next to your face\n4) The email address of every game account you own\n\nWe will check and fix it.' },
  { id: 'txpw', icon: '🔑', label: 'Forgot transaction password', blurb: 'Reset withdrawal password', needsId: true,
    guide: 'Forgot transaction password\n\nSend in this chat:\n1) 📷 ID card FRONT photo\n2) 📷 ID card BACK photo\n3) 🤳 Selfie holding the card next to your face\n4) Your last deposit amount and approximate date\n\nAfter checking, we reset the transaction password and you choose a new one in Security Center.' },
  { id: 'login', icon: '📱', label: 'Login / email problem', blurb: 'Cannot sign in or email changed',
    guide: 'Login or email problem\n\nFirst try “Forgot password” on the sign-in screen (we email you a 6-digit code). Also check the Spam folder.\n\nIf that does not work, tell us:\n1) The email address you registered with\n2) What happens when you try to sign in, or the error you see\n3) If you lost access to that email, send ID card front and back plus a selfie holding the card.' },
  { id: 'agent', icon: '🤝', label: 'Agent / commission question', blurb: 'Invites and commission',
    guide: 'Agent / commission\n\nTell us the ID of the friend you invited, the date they registered, and the amount of their first deposit. Commission is paid on a first deposit of the minimum amount or more, once per invited player.' },
  { id: 'feedback', icon: '💡', label: 'Feedback & suggestions', blurb: 'Ideas, problems and things that look wrong',
    guide: 'Thank you for helping us make Sitara Royale better. Your message goes straight to the team and we read every one. If you want to add more, write it here.' },
  { id: 'other', icon: '💬', label: 'Something else', blurb: 'Any other question', guide: 'Tell us what you need help with and we will reply here.\n\nPlease never send your password or transaction password.' }
];
const CAT = Object.fromEntries(CATEGORIES.map(c => [c.id, c]));

module.exports = function mountSupport(app, { db, auth, admin, mutation, fail, user, asyncRoute, DB_DIR }) {
  db.exec(`CREATE TABLE IF NOT EXISTS support_threads(id INTEGER PRIMARY KEY AUTOINCREMENT,user_id INTEGER NOT NULL REFERENCES users(id),category TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'open',created INTEGER NOT NULL,updated INTEGER NOT NULL,user_unread INTEGER NOT NULL DEFAULT 0,admin_unread INTEGER NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS support_user ON support_threads(user_id,updated DESC);
CREATE TABLE IF NOT EXISTS support_messages(id INTEGER PRIMARY KEY AUTOINCREMENT,thread_id INTEGER NOT NULL REFERENCES support_threads(id),sender TEXT NOT NULL,actor INTEGER,body TEXT NOT NULL DEFAULT '',file_id TEXT,created INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS support_msg ON support_messages(thread_id,id);
CREATE TABLE IF NOT EXISTS support_files(id TEXT PRIMARY KEY,user_id INTEGER NOT NULL,mime TEXT NOT NULL,size INTEGER NOT NULL,created INTEGER NOT NULL,used INTEGER NOT NULL DEFAULT 0);`);
  const audit = (actor, target, action, detail) => db.prepare('INSERT INTO audit(actor,target,action,detail,created) VALUES(?,?,?,?,?)').run(actor, target, action, detail, Date.now());
  const FILES = path.join(DB_DIR, 'support'); fs.mkdirSync(FILES, { recursive: true });
  const playerOnly = req => { if (req.user.role !== 'player') fail('Use a player account for support.'); };
  const msgOut = m => ({ id: m.id, sender: m.sender, body: m.body, file: m.file_id || null, created: m.created });

  /* ---------- photos: raw upload outside /api (the /api guard accepts JSON only) ---------- */
  const MAGIC = b => b.length > 12 && ((b[0] === 0xFF && b[1] === 0xD8 && b[2] === 0xFF) ? 'image/jpeg' : (b[0] === 0x89 && b.toString('latin1', 1, 4) === 'PNG') ? 'image/png' : (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') ? 'image/webp' : null);
  const upLimit = rateLimit({ windowMs: 10 * 60000, limit: 25, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: 'Too many uploads. Wait a few minutes.' } });
  const sameOrigin = (req, res, next) => {
    if (req.get('X-Velvet-Client') !== 'pilot') return res.status(403).json({ error: 'Use the game interface to upload.' });
    const o = req.get('Origin'); if (o) { try { if (new URL(o).host !== req.get('host') && new URL(o).host !== (req.get('x-forwarded-host') || '')) return res.status(403).json({ error: 'Blocked request origin.' }); } catch { return res.status(403).json({ error: 'Blocked request origin.' }); } }
    next();
  };
  app.post('/secure/upload', upLimit, auth, sameOrigin, express.raw({ type: ['image/jpeg', 'image/png', 'image/webp'], limit: '3mb' }), asyncRoute(async (req, res) => {
    if (!Buffer.isBuffer(req.body) || !req.body.length) fail('Send a JPG, PNG or WebP photo up to 3 MB.', 415);
    const mime = MAGIC(req.body); if (!mime) fail('That file is not a valid photo (JPG, PNG or WebP).', 415);
    if (db.prepare('SELECT COUNT(*) n FROM support_files WHERE user_id=? AND created>?').get(req.user.id, Date.now() - 86400000).n >= 40) fail('Daily photo limit reached.', 429);
    const id = crypto.randomBytes(16).toString('hex');
    await fs.promises.writeFile(path.join(FILES, id), req.body, { mode: 0o600 });
    db.prepare('INSERT INTO support_files(id,user_id,mime,size,created) VALUES(?,?,?,?,?)').run(id, req.user.id, mime, req.body.length, Date.now());
    res.json({ id });
  }));
  app.locals.supportFile = id => { const f = /^[a-f0-9]{32}$/.test(String(id)) ? db.prepare('SELECT * FROM support_files WHERE id=?').get(id) : null; return f ? { row: f, path: path.join(FILES, f.id) } : null; };
  app.get('/secure/support/:id', auth, (req, res, next) => {
    const f = /^[a-f0-9]{32}$/.test(req.params.id) ? db.prepare('SELECT * FROM support_files WHERE id=?').get(req.params.id) : null;
    if (!f || (req.user.role !== 'admin' && f.user_id !== req.user.id)) return res.status(404).json({ error: 'Not found.' });
    res.set({ 'Content-Type': f.mime, 'Cache-Control': 'private, max-age=3600', 'Content-Disposition': 'inline', 'Cross-Origin-Resource-Policy': 'same-origin' });
    fs.createReadStream(path.join(FILES, f.id)).on('error', next).pipe(res);
  });

  const addMsg = (tid, sender, actor, body, fileId) => {
    const id = db.prepare('INSERT INTO support_messages(thread_id,sender,actor,body,file_id,created) VALUES(?,?,?,?,?,?)').run(tid, sender, actor, body, fileId || null, Date.now()).lastInsertRowid;
    if (fileId) db.prepare('UPDATE support_files SET used=1 WHERE id=?').run(fileId);
    return id;
  };
  const checkFile = (fileId, ownerId, adminSend) => {
    if (fileId === undefined || fileId === null || fileId === '') return null;
    const f = /^[a-f0-9]{32}$/.test(String(fileId)) ? db.prepare('SELECT * FROM support_files WHERE id=?').get(fileId) : null;
    if (!f || (!adminSend && f.user_id !== ownerId)) fail('Photo not found. Upload it again.');
    return f.id;
  };
  const body = v => { const s = String(v ?? '').replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim(); if (s.length > 1500) fail('Messages can be up to 1,500 characters.'); return s; };

  /* ---------- player ---------- */
  app.get('/api/support/categories', auth, (req, res) => res.json({ categories: CATEGORIES.map(({ id, icon, label, blurb, needsId }) => ({ id, icon, label, blurb, needsId: !!needsId })) }));
  app.get('/api/support/threads', auth, (req, res) => {
    playerOnly(req);
    const rows = db.prepare('SELECT * FROM support_threads WHERE user_id=? ORDER BY updated DESC LIMIT 50').all(req.user.id);
    res.json({ threads: rows.map(t => { const m = db.prepare('SELECT * FROM support_messages WHERE thread_id=? ORDER BY id DESC LIMIT 1').get(t.id); return { id: t.id, category: t.category, label: CAT[t.category]?.label || t.category, icon: CAT[t.category]?.icon || '💬', status: t.status, updated: t.updated, unread: t.user_unread, last: m ? (m.body ? m.body.slice(0, 70) : '📷 Photo') : '' }; }) });
  });
  app.post('/api/support/open', auth, mutation('sopen', req => {
    playerOnly(req); const c = CAT[req.body.category]; if (!c) fail('Choose a support topic.');
    let t = db.prepare("SELECT * FROM support_threads WHERE user_id=? AND category=? AND status='open'").get(req.user.id, c.id);
    if (!t) {
      if (db.prepare("SELECT COUNT(*) n FROM support_threads WHERE user_id=? AND status='open'").get(req.user.id).n >= 6) fail('You have many open conversations. Please wait for replies.', 409);
      const now = Date.now(), id = db.prepare('INSERT INTO support_threads(user_id,category,status,created,updated) VALUES(?,?,?,?,?)').run(req.user.id, c.id, 'open', now, now).lastInsertRowid;
      addMsg(id, 'system', null, c.guide); t = { id };
    }
    return { ok: true, id: t.id };
  }));
  app.get('/api/support/thread/:id', auth, (req, res) => {
    playerOnly(req);
    const t = db.prepare('SELECT * FROM support_threads WHERE id=? AND user_id=?').get(Number(req.params.id), req.user.id); if (!t) fail('Conversation not found.', 404);
    const after = Math.max(0, Number(req.query.after) || 0);
    const msgs = db.prepare('SELECT * FROM support_messages WHERE thread_id=? AND id>? ORDER BY id LIMIT 200').all(t.id, after);
    if (t.user_unread) db.prepare('UPDATE support_threads SET user_unread=0 WHERE id=?').run(t.id);
    res.json({ thread: { id: t.id, category: t.category, label: CAT[t.category]?.label, status: t.status, needsId: !!CAT[t.category]?.needsId }, messages: msgs.map(msgOut) });
  });
  const sendLimit = new Map();
  app.post('/api/support/send', auth, mutation('ssend', req => {
    playerOnly(req); const t = db.prepare('SELECT * FROM support_threads WHERE id=? AND user_id=?').get(req.body.threadId, req.user.id); if (!t) fail('Conversation not found.', 404);
    const text = body(req.body.text), fileId = checkFile(req.body.fileId, req.user.id, false);
    if (!text && !fileId) fail('Write a message or add a photo.');
    const hour = Date.now() - 3600000;
    if (db.prepare("SELECT COUNT(*) n FROM support_messages m JOIN support_threads t ON t.id=m.thread_id WHERE t.user_id=? AND m.sender='user' AND m.created>?").get(req.user.id, hour).n >= 60) fail('You are sending too fast. Wait a little.', 429);
    const id = addMsg(t.id, 'user', req.user.id, text, fileId);
    if (t.category === 'human' && !db.prepare("SELECT 1 FROM support_messages WHERE thread_id=? AND sender='system' AND body LIKE 'We got your message%'").get(t.id) && db.prepare("SELECT COUNT(*) n FROM support_messages WHERE thread_id=? AND sender='user'").get(t.id).n === 1)
      addMsg(t.id, 'system', null, 'We got your message. ✅ An agent will be with you shortly. Please stay in this chat; you will see the reply here and a red dot on the Menu.');
    db.prepare("UPDATE support_threads SET updated=?,admin_unread=admin_unread+1,status='open' WHERE id=?").run(Date.now(), t.id);
    return { ok: true, id };
  }));
  app.get('/api/support/unread', auth, (req, res) => {
    if (req.user.role !== 'player') return res.json({ count: 0 });
    const r = db.prepare('SELECT COALESCE(SUM(user_unread),0) n,MAX(CASE WHEN user_unread>0 THEN updated END) latest FROM support_threads WHERE user_id=?').get(req.user.id);
    res.json({ count: r.n, latest: r.latest || 0 });
  });

  /* ---------- admin ---------- */
  const userCard = id => {
    const u = user(id); if (!u) return null;
    const s = app.locals.safety;
    return { id: u.id, uid: u.uid, phone: u.phone, name: u.name || '', balance: u.balance, level: u.level, verified: !!u.verified, suspended: !!u.suspended, hasTx: !!u.has_tx, cnic: s.cnicOf(u.id), created: u.created,
      accounts: db.prepare('SELECT id,method,title,number,bank,created,scope FROM payment_accounts WHERE user_id=? ORDER BY scope,id').all(u.id) };
  };
  app.get('/api/admin/support', auth, admin, (req, res) => {
    const st = req.query.status === 'all' ? null : req.query.status === 'resolved' ? 'resolved' : 'open';
    const rows = db.prepare(`SELECT t.*,u.phone,u.uid,u.name nickname FROM support_threads t JOIN users u ON u.id=t.user_id ${st ? 'WHERE t.status=?' : ''} ORDER BY t.admin_unread>0 DESC,t.updated DESC LIMIT 200`).all(...(st ? [st] : []));
    res.json({ unread: db.prepare('SELECT COALESCE(SUM(admin_unread),0) n FROM support_threads').get().n, openCount: db.prepare("SELECT COUNT(*) n FROM support_threads WHERE status='open'").get().n,
      threads: rows.map(t => { const m = db.prepare('SELECT * FROM support_messages WHERE thread_id=? ORDER BY id DESC LIMIT 1').get(t.id); return { id: t.id, category: t.category, label: CAT[t.category]?.label || t.category, icon: CAT[t.category]?.icon || '💬', status: t.status, updated: t.updated, created: t.created, unread: t.admin_unread, phone: t.phone, uid: t.uid, name: t.nickname || '', last: m ? (m.body ? m.body.slice(0, 80) : '📷 Photo') : '', needsId: !!CAT[t.category]?.needsId }; }) });
  });
  app.get('/api/admin/support/unread', auth, admin, (req, res) => res.json({ count: db.prepare('SELECT COALESCE(SUM(admin_unread),0) n FROM support_threads').get().n, threads: db.prepare('SELECT COUNT(*) n FROM support_threads WHERE admin_unread>0').get().n }));
  app.get('/api/admin/support/thread/:id', auth, admin, (req, res) => {
    const t = db.prepare('SELECT * FROM support_threads WHERE id=?').get(Number(req.params.id)); if (!t) fail('Conversation not found.', 404);
    const after = Math.max(0, Number(req.query.after) || 0);
    const msgs = db.prepare('SELECT * FROM support_messages WHERE thread_id=? AND id>? ORDER BY id LIMIT 300').all(t.id, after);
    if (t.admin_unread) db.prepare('UPDATE support_threads SET admin_unread=0 WHERE id=?').run(t.id);
    res.json({ thread: { id: t.id, category: t.category, label: CAT[t.category]?.label, status: t.status, needsId: !!CAT[t.category]?.needsId }, messages: msgs.map(msgOut), user: (c => { if (c && req.user.role === 'staff' && c.cnic) c.cnic = String(c.cnic).replace(/\d(?=\d{4})/g, '•'); return c; })(userCard(t.user_id)) });
  });
  app.post('/api/admin/support/reply', auth, admin, mutation('sreply', req => {
    const t = db.prepare('SELECT * FROM support_threads WHERE id=?').get(req.body.threadId); if (!t) fail('Conversation not found.', 404);
    const text = body(req.body.text), fileId = checkFile(req.body.fileId, null, true);
    if (!text && !fileId) fail('Write a reply.');
    const id = addMsg(t.id, 'admin', req.user.id, text, fileId);
    db.prepare('UPDATE support_threads SET updated=?,user_unread=user_unread+1 WHERE id=?').run(Date.now(), t.id);
    return { ok: true, id };
  }));
  app.post('/api/admin/support/status', auth, admin, mutation('sstatus', req => {
    const t = db.prepare('SELECT * FROM support_threads WHERE id=?').get(req.body.threadId); if (!t) fail('Conversation not found.', 404);
    const st = req.body.status; if (!['open', 'resolved'].includes(st)) fail('Choose open or resolved.');
    db.prepare('UPDATE support_threads SET status=?,updated=? WHERE id=?').run(st, Date.now(), t.id);
    if (st === 'resolved') { addMsg(t.id, 'system', null, '✅ This conversation was marked solved. If you still need help, write a message here and it will reopen.'); db.prepare('UPDATE support_threads SET user_unread=user_unread+1 WHERE id=?').run(t.id); }
    audit(req.user.id, t.user_id, 'support_status', JSON.stringify({ thread: t.id, status: st })); return { ok: true };
  }));
  /* verified account removal: deletes the linked account, optionally frees the ID card so it can be linked again */
  app.post('/api/admin/account/remove', auth, admin, mutation('acremove', req => {
    const a = db.prepare('SELECT * FROM payment_accounts WHERE id=?').get(req.body.accountId); if (!a) fail('Account not found.', 404);
    const reason = String(req.body.reason || '').trim(); if (reason.length < 5 || reason.length > 200) fail('Enter a reason (5–200 characters).');
    db.prepare('DELETE FROM payment_accounts WHERE id=?').run(a.id);
    let released = false;
    if (req.body.releaseCnic === true) { db.prepare('UPDATE users SET cnic_hash=NULL,cnic_enc=NULL WHERE id=?').run(a.user_id); released = true; }
    audit(req.user.id, a.user_id, 'account_removed', JSON.stringify({ method: a.method, number: a.number, reason, released }));
    const tid = Number(req.body.threadId);
    if (tid) { const t = db.prepare('SELECT * FROM support_threads WHERE id=? AND user_id=?').get(tid, a.user_id); if (t) { addMsg(t.id, 'system', null, '✅ Support removed your linked account (' + a.method + ' ' + a.number + ').' + (released ? ' Your ID card was released so you can link a new account.' : '')); db.prepare('UPDATE support_threads SET user_unread=user_unread+1,updated=? WHERE id=?').run(Date.now(), t.id); } }
    return { ok: true, released };
  }));
  app.post('/api/admin/cnic-release', auth, admin, mutation('cnicrel', req => {
    const u = user(req.body.userId); if (!u || u.role !== 'player') fail('Select a player.');
    const reason = String(req.body.reason || '').trim(); if (reason.length < 5 || reason.length > 200) fail('Enter a reason (5–200 characters).');
    if (db.prepare('SELECT COUNT(*) n FROM payment_accounts WHERE user_id=?').get(u.id).n) fail('Remove the linked accounts first.', 409);
    db.prepare('UPDATE users SET cnic_hash=NULL,cnic_enc=NULL WHERE id=?').run(u.id); audit(req.user.id, u.id, 'cnic_released', JSON.stringify({ reason })); return { ok: true };
  }));
};
