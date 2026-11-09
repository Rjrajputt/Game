'use strict';
/* Fresh start: removes every PLAYER and everything attached to players. Keeps the games, the administrator accounts and the
   admin settings (email sender, payment details, levels, limits, ...). Used by Admin > Safety > "Fresh start" and by
   `node manage.js wipe-players`. */
const fs = require('fs'), path = require('path');
const TABLES = ['sessions', 'rounds', 'ledger', 'requests', 'bonuses', 'email_codes', 'support_messages', 'support_threads',
  'support_files', 'live_bets', 'live_rounds', 'commissions', 'payment_accounts', 'payment_requests', 'audit',
  'devices', 'ref_hourly', 'ref_bettors', 'promo_claims', 'scratch_cards', 'user_cards'];
function wipePlayers(db, DB_DIR, actorId) {
  const exists = n => !!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(n);
  const before = { players: db.prepare("SELECT COUNT(*) n FROM users WHERE role<>'admin'").get().n };
  db.transaction(() => {
    const admins = db.prepare("SELECT id FROM users WHERE role='admin'").all().map(r => r.id);
    for (const t of TABLES) if (exists(t)) {
      if (t === 'sessions') db.prepare("DELETE FROM sessions WHERE user_id NOT IN (SELECT id FROM users WHERE role='admin')").run();
      else db.prepare('DELETE FROM ' + t).run();
    }
    db.prepare("DELETE FROM users WHERE role<>'admin'").run();
    /* admins: clean any trace of play/lock state */
    if (admins.length) db.prepare("UPDATE users SET suspended=0 WHERE role='admin'").run();
    if (exists('sqlite_sequence')) db.prepare("DELETE FROM sqlite_sequence WHERE name IN ('support_threads','support_messages','payment_requests','payment_accounts','commissions','promo_claims','scratch_cards','user_cards')").run();
    /* only people who register from now on are asked for the e-mail code once */
    db.prepare("INSERT INTO settings VALUES('verify_from',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").run(String(Date.now()));
    db.prepare('INSERT INTO audit(actor,target,action,detail,created) VALUES(?,?,?,?,?)').run(actorId || 0, null, 'fresh_start', 'All players and their records were removed (' + before.players + ' players)', Date.now());
  })();
  /* uploaded support photos */
  let files = 0;
  try { const dir = path.join(DB_DIR, 'support'); for (const f of fs.readdirSync(dir)) { try { fs.unlinkSync(path.join(dir, f)); files++; } catch {} } } catch {}
  /* physically purge deleted rows from the database file */
  try { db.pragma('wal_checkpoint(TRUNCATE)'); db.exec('VACUUM'); } catch {}
  return { players: before.players, photos: files };
}
module.exports = { wipePlayers };
