'use strict';
/* App-only access. The Android app adds a secret token to its browser identity (User-Agent). Every other visitor
   (Chrome, Safari, curl...) can only see the download page and the owner's admin panel; the game itself, its pictures
   and its game/wallet API are refused. Token: env APP_KEY or the file app-key.txt next to this file.
   Set ALLOW_BROWSER=1 only for automated tests / local development. */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
function loadKey() {
  if (process.env.APP_KEY) return process.env.APP_KEY.trim();
  try { const k = fs.readFileSync(path.join(__dirname, 'app-key.txt'), 'utf8').trim(); if (k.length >= 16) return k; } catch {}
  console.warn('[appgate] app-key.txt is missing: nobody can open the game until it is installed.');
  return crypto.randomBytes(24).toString('hex');
}
const KEY = loadKey(), MARK = ' VelvetRoyaleApp/' + KEY;
const isMarked = ua => { ua = String(ua || ''); const i = ua.indexOf(MARK); return i >= 0 && (i + MARK.length === ua.length || /\s/.test(ua[i + MARK.length])); };
const OPEN = process.env.ALLOW_BROWSER === '1';
const PAGES = /^\/(download|app\.apk|download\.css|art\/dl-page\.jpg|mark\.svg|favicon\.ico|robots\.txt|server\.json|admin|admin\.html|admin[a-z-]*\.(js|css)|r\/\d{4,9})$/;
const API_OPEN = /^\/api\/(health|login|logout|me|password)$|^\/api\/admin(\/|$)/;
module.exports = function appGate(app) {
  app.use((req, res, next) => {
    const isApp = OPEN || isMarked(req.get('user-agent'));
    req.isApp = isApp;
    if (isApp) return next();
    res.set('X-Robots-Tag', 'noindex');
    const p = req.path;
    if (p.startsWith('/api/')) {
      if (!API_OPEN.test(p)) return res.status(403).json({ error: 'The game is only available in the Sitara Royale Android app.' });
      return next();
    }
    if (PAGES.test(p)) return next();
    if (p === '/' || p === '/index.html') return res.redirect(302, '/download');
    res.status(404).type('text').send('Not found. Sitara Royale is available only in the Android app.');
  });
  return { isApp: req => !!req.isApp, key: KEY, mark: MARK };
};
module.exports.KEY = KEY;
