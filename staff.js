'use strict';
/* v46: staff accounts. The owner (role "admin") can create helpers (role "staff") with a short list of allowed jobs.
   A staff member can NEVER: grant or remove VC, change any setting / rate / address, create or edit admins and staff,
   reset passwords, wipe players, download backups, see passwords or ID-card numbers, appoint sellers.
   Every action is written to the audit log with the staff member's name. */
const PERMS = {
  view_requests: 'See deposit and withdrawal requests',
  approve_deposit: 'Approve / reject deposits',
  approve_withdraw: 'Mark withdrawals as paid / reject them',
  hold: 'Put a withdrawal on hold (only the owner can release it)',
  players: 'See the player list and records (read only)',
  support: 'Answer players in the Support inbox'
};
const DEFAULT_CAP = 5000, DEFAULT_DAILY = 50000;
/* the only admin routes a staff member may reach, and the permission each one needs */
const ROUTES = [
  ['GET', /^\/api\/admin\/requests$/, 'view_requests'],
  ['POST', /^\/api\/admin\/request\/resolve$/, 'view_requests'],
  ['POST', /^\/api\/admin\/request\/hold$/, 'hold'],
  ['GET', /^\/api\/admin\/players$/, 'players'],
  ['GET', /^\/api\/admin\/player\/\d+$/, 'players'],
  ['GET', /^\/api\/admin\/support(\/unread|\/thread\/\d+)?$/, 'support'],
  ['POST', /^\/api\/admin\/support\/(reply|status)$/, 'support'],
  ['GET', /^\/api\/admin\/staff-home$/, null]
];
function permsOf(db, id) {
  const r = db.prepare('SELECT staff_perms FROM users WHERE id=?').get(id);
  let p = {}; try { p = JSON.parse((r && r.staff_perms) || '{}'); } catch { }
  const out = {}; for (const k of Object.keys(PERMS)) out[k] = !!p[k];
  out.cap = Number.isInteger(p.cap) && p.cap >= 0 ? p.cap : DEFAULT_CAP;
  out.daily_cap = Number.isInteger(p.daily_cap) && p.daily_cap >= 0 ? p.daily_cap : DEFAULT_DAILY;
  return out;
}
function allow(req, db) {
  const p = permsOf(db, req.user.id);
  for (const [m, re, perm] of ROUTES) if (req.method === m && re.test(req.path)) return perm === null || p[perm];
  return false;
}
module.exports = function mountStaff(app, { db, auth, admin, mutation, fail, hashPassword, asyncRoute, authLimit }) {
  if (!db.prepare('PRAGMA table_info(users)').all().some(c => c.name === 'staff_perms')) db.exec('ALTER TABLE users ADD COLUMN staff_perms TEXT');
  const { emailAddress } = require('./store');
  const audit = (actor, target, action, detail) => db.prepare('INSERT INTO audit(actor,target,action,detail,created) VALUES(?,?,?,?,?)').run(actor, target, action, String(detail).slice(0, 500), Date.now());
  const dayStart = () => { const t = Date.now() + 5 * 3600000; return Math.floor(t / 86400000) * 86400000 - 5 * 3600000; };
  app.locals.staff = {
    perms: id => permsOf(db, id),
    /* called by wallet.js before a staff member approves / rejects a request */
    checkResolve(req, r, approve) {
      const p = permsOf(db, req.user.id);
      if (!p.view_requests) fail('Your staff role cannot handle requests.', 403);
      if (r.kind === 'deposit' && !p.approve_deposit) fail('You are not allowed to handle deposits. Ask the owner.', 403);
      if (r.kind === 'withdraw' && !p.approve_withdraw) fail('You are not allowed to handle withdrawals. Ask the owner.', 403);
      if (r.amount > p.cap) fail('This request is above your limit of ' + p.cap.toLocaleString('en-US') + ' VC. Ask the owner to handle it.', 403);
      if (approve) {
        const used = db.prepare("SELECT COALESCE(SUM(amount),0) n FROM payment_requests WHERE actor=? AND status='approved' AND resolved>=?").get(req.user.id, dayStart()).n;
        if (used + r.amount > p.daily_cap) fail('Your daily approval limit of ' + p.daily_cap.toLocaleString('en-US') + ' VC would be exceeded. Ask the owner.', 403);
      }
    }
  };
  const cleanPerms = b => { const o = {}; for (const k of Object.keys(PERMS)) o[k] = !!(b.perms && b.perms[k]); o.cap = Number(b.cap); o.daily_cap = Number(b.daily_cap); if (!Number.isInteger(o.cap) || o.cap < 0 || o.cap > 1e6) fail('The per-request limit must be 0–1,000,000 VC.'); if (!Number.isInteger(o.daily_cap) || o.daily_cap < 0 || o.daily_cap > 1e7) fail('The daily limit must be 0–10,000,000 VC.'); return o; };
  const row = u => ({ id: u.id, name: u.name, login: u.phone, suspended: !!u.suspended, created: u.created, perms: permsOf(db, u.id), lastActive: (db.prepare('SELECT MAX(created) t FROM audit WHERE actor=?').get(u.id) || {}).t || 0, actionsToday: db.prepare('SELECT COUNT(*) n FROM audit WHERE actor=? AND created>=?').get(u.id, dayStart()).n });

  app.get('/api/admin/staff', auth, admin, (req, res) => res.json({ perms: PERMS, staff: db.prepare("SELECT id,name,phone,suspended,created FROM users WHERE role='staff' ORDER BY id").all().map(row) }));
  app.post('/api/admin/staff', auth, admin, authLimit, asyncRoute(async (req, res) => {
    const name = String(req.body.name || '').replace(/\s+/g, ' ').trim(), login = emailAddress(req.body.login), pw = req.body.password;
    if (name.length < 2 || name.length > 40) fail('Enter the staff member\'s name (2–40 characters).');
    if (!login) fail('Enter a login email for the staff member, for example sara@yourteam.com (it only needs to look like an email).');
    if (typeof pw !== 'string' || pw.length < 10 || pw.length > 128) fail('The password must be 10–128 characters.');
    if (db.prepare('SELECT 1 FROM users WHERE phone=?').get(login)) fail('This login is already used.', 409);
    const p = cleanPerms(req.body), hash = await hashPassword(pw);
    const id = db.prepare("INSERT INTO users(phone,password,role,balance,created,name,staff_perms) VALUES(?,?,'staff',0,?,?,?)").run(login, hash, Date.now(), name, JSON.stringify(p)).lastInsertRowid;
    audit(req.user.id, id, 'staff_created', JSON.stringify({ name, login }));
    res.status(201).json({ ok: true, id });
  }));
  app.post('/api/admin/staff/update', auth, admin, authLimit, asyncRoute(async (req, res) => {
    const u = db.prepare("SELECT * FROM users WHERE id=? AND role='staff'").get(req.body.id); if (!u) fail('Staff member not found.', 404);
    if (typeof req.body.name === 'string') { const n = req.body.name.replace(/\s+/g, ' ').trim(); if (n.length < 2 || n.length > 40) fail('Enter a name (2–40 characters).'); db.prepare('UPDATE users SET name=? WHERE id=?').run(n, u.id); }
    if (req.body.perms) db.prepare('UPDATE users SET staff_perms=? WHERE id=?').run(JSON.stringify(cleanPerms(req.body)), u.id);
    if (typeof req.body.suspended === 'boolean') { db.prepare('UPDATE users SET suspended=? WHERE id=?').run(req.body.suspended ? 1 : 0, u.id); if (req.body.suspended) db.prepare('DELETE FROM sessions WHERE user_id=?').run(u.id); }
    if (req.body.password) { const pw = req.body.password; if (typeof pw !== 'string' || pw.length < 10 || pw.length > 128) fail('The password must be 10–128 characters.'); db.prepare('UPDATE users SET password=?,login_fails=0,login_lock=0 WHERE id=?').run(await hashPassword(pw), u.id); db.prepare('DELETE FROM sessions WHERE user_id=?').run(u.id); }
    audit(req.user.id, u.id, 'staff_updated', JSON.stringify({ suspended: req.body.suspended, perms: !!req.body.perms, password: !!req.body.password }));
    res.json({ ok: true });
  }));
  app.get('/api/admin/staff/:id/activity', auth, admin, (req, res) => {
    const u = db.prepare("SELECT id,name FROM users WHERE id=? AND role='staff'").get(Number(req.params.id)); if (!u) return res.status(404).json({ error: 'Staff member not found.' });
    res.json({ name: u.name, rows: db.prepare('SELECT a.action,a.detail,a.created,t.uid target FROM audit a LEFT JOIN users t ON t.id=a.target WHERE a.actor=? ORDER BY a.id DESC LIMIT 150').all(u.id) });
  });
  /* owner: "needs attention" counters for the dashboard */
  app.get('/api/admin/attention', auth, admin, (req, res) => {
    const n = sql => { try { return db.prepare(sql).get(Date.now()).n; } catch { return 0; } };
    res.json({
      deposits: n("SELECT COUNT(*) n FROM payment_requests WHERE status='pending' AND kind='deposit' AND ?>0"),
      withdrawals: n("SELECT COUNT(*) n FROM payment_requests WHERE status='pending' AND kind='withdraw' AND held=0 AND ?>0"),
      held: n("SELECT COUNT(*) n FROM payment_requests WHERE status='pending' AND held=1 AND ?>0"),
      support: n("SELECT COUNT(*) n FROM support_threads WHERE admin_unread>0 AND ?>0"),
      sellerOrders: n("SELECT COUNT(*) n FROM seller_orders WHERE status IN ('review','checking') AND ?>0"),
      phoneCodes: n("SELECT COUNT(*) n FROM sms_codes WHERE expires>?")
    });
  });
  /* what a staff member sees on their home screen */
  app.get('/api/admin/staff-home', auth, admin, (req, res) => {
    const p = req.user.role === 'staff' ? permsOf(db, req.user.id) : null;
    res.json({ role: req.user.role, name: req.user.name, perms: p, pending: db.prepare("SELECT COUNT(*) n FROM payment_requests WHERE status='pending'").get().n, held: db.prepare("SELECT COUNT(*) n FROM payment_requests WHERE status='pending' AND held=1").get().n, mine: db.prepare('SELECT COUNT(*) n FROM audit WHERE actor=? AND created>=?').get(req.user.id, dayStart()).n, approvedToday: db.prepare("SELECT COALESCE(SUM(amount),0) n FROM payment_requests WHERE actor=? AND status='approved' AND resolved>=?").get(req.user.id, dayStart()).n });
  });
};
module.exports.allow = allow; module.exports.PERMS = PERMS;
