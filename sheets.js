'use strict';
/* v60: automatic daily record to the owner's Google Sheet.
   Every night at 00:10 (Pakistan time) the server sends yesterday's money totals to a small Google Apps Script that the owner
   pasted into the Sheet. Nothing is sent except these numbers (no player names, phones or passwords).
   Setup file: sheets.json next to server.js  ->  {"url":"https://script.google.com/macros/s/.../exec","token":"secret"}   (or env SHEETS_URL / SHEETS_TOKEN) */
const fs = require('fs'), path = require('path');
const TZ = 5 * 3600000, DAY = 86400000;
const dayKey = ms => Math.floor((ms + TZ) / DAY), dayStart = k => k * DAY - TZ;
const DN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
module.exports = function mountSheets(app, { db, auth, admin }) {
  const cfg = () => {
    let c = {}; try { c = JSON.parse(fs.readFileSync(path.join(__dirname, 'sheets.json'), 'utf8')); } catch {}
    const url = String(process.env.SHEETS_URL || c.url || '').trim(), token = String(process.env.SHEETS_TOKEN || c.token || '').trim();
    return (process.env.SHEETS_TEST_ALLOW === '1' || /^https:\/\/script\.google(usercontent)?\.com\//.test(url)) && token.length >= 8 ? { url, token } : null;
  };
  const getS = (k, d = '') => { const r = db.prepare('SELECT value FROM settings WHERE key=?').get(k); return r ? r.value : d; };
  const putS = (k, v) => db.prepare('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(k, String(v));
  const sum = (sql, ...a) => db.prepare(sql).get(...a).n || 0;
  function figures(k, withBalance) {
    const s = dayStart(k), e = s + DAY, d = new Date(s + TZ);
    const pr = (kind, srcSql) => sum("SELECT COALESCE(SUM(amount),0) n FROM payment_requests WHERE kind=? AND status='approved' AND resolved>=? AND resolved<?" + srcSql, kind, s, e);
    return {
      iso: d.toISOString().slice(0, 10),
      label: DN[d.getUTCDay()] + ' ' + d.getUTCDate() + ' ' + MN[d.getUTCMonth()] + ' ' + d.getUTCFullYear(),
      deposits: pr('deposit', ''),
      withdrawals: pr('withdraw', " AND (source IS NULL OR source!='commission')"),
      commission: pr('withdraw', " AND source='commission'"),
      sellerBonus: sum("SELECT COALESCE(SUM(bonus),0) n FROM seller_orders WHERE status='paid' AND resolved>=? AND resolved<?", s, e),
      newPlayers: sum("SELECT COUNT(*) n FROM users WHERE role='player' AND created>=? AND created<?", s, e),
      balances: withBalance ? sum("SELECT COALESCE(SUM(balance),0) n FROM users WHERE role='player'") : null
    };
  }
  async function push(days) {
    const c = cfg(); if (!c) throw new Error('Not set up yet. The Sheet link has not been added to the server.');
    const t = dayKey(Date.now()), rows = days.map(k => figures(k, k >= t - 1));
    const res = await fetch(c.url, { method: 'POST', redirect: 'follow', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ token: c.token, rows }), signal: AbortSignal.timeout(25000) });
    const txt = await res.text(); let j = null; try { j = JSON.parse(txt); } catch {}
    if (!j) throw new Error('The Sheet script did not answer correctly (check that it is deployed for "Anyone").');
    if (!j.ok) throw new Error(String(j.error || 'The Sheet refused the data.').slice(0, 160));
    return { rows, written: j.written || 0, missing: j.missing || [] };
  }
  async function run(days, why) {
    try { const r = await push(days); putS('sheet_last_ok', Date.now()); putS('sheet_last_err', ''); putS('sheet_last_info', r.rows.map(x => x.iso).join(', ') + (r.missing.length ? ' (not found in Sheet: ' + r.missing.join(', ') + ')' : '')); return { ok: true, ...r }; }
    catch (e) { putS('sheet_last_err', Date.now() + '|' + e.message); console.error('[sheet]', why, e.message); return { ok: false, error: e.message }; }
  }
  /* every 10 minutes: after 00:10 Pakistan time, send every finished day we have not sent yet (catches up after downtime, max 14 days) */
  let busy = false;
  const tick = async () => {
    if (busy || !cfg()) return; busy = true;
    try {
      const now = Date.now(), t = dayKey(now), mins = Math.floor(((now + TZ) % DAY) / 60000);
      if (mins < 10) return;
      let last = parseInt(getS('sheet_last_day', ''), 10); if (!(last >= 0)) last = t - 2;
      if (last >= t - 1) return;
      const from = Math.max(last + 1, t - 14), days = []; for (let k = from; k <= t - 1; k++) days.push(k);
      const r = await run(days, 'daily'); if (r.ok) putS('sheet_last_day', t - 1);
    } finally { busy = false; }
  };
  if (!process.env.NO_SHEETS) { setTimeout(tick, 60000).unref?.(); setInterval(tick, 10 * 60000).unref?.(); }
  app.get('/api/admin/sheet-status', auth, admin, (req, res) => {
    const e = getS('sheet_last_err', '').split('|');
    res.json({ configured: !!cfg(), lastOk: +getS('sheet_last_ok', '0') || null, lastDay: getS('sheet_last_day', ''), info: getS('sheet_last_info', ''), error: e[1] || '', errorAt: +e[0] || null });
  });
  app.post('/api/admin/sheet-sync', auth, admin, async (req, res) => {
    const t = dayKey(Date.now()), n = Math.min(14, Math.max(0, parseInt(req.body && req.body.days, 10) || 0)), days = [];
    for (let k = t - n; k <= t; k++) days.push(k);               /* today so far (+ earlier days if asked) */
    const r = await run(days, 'manual');
    if (!r.ok) return res.status(502).json({ error: r.error });
    res.json({ ok: true, days: r.rows.map(x => x.iso), missing: r.missing });
  });
};
