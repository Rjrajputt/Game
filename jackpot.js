'use strict';
/* Bet-based jackpots shared by every slot and Royal Derby: MINOR, MAJOR and GRAND.
   The prize is a fixed multiple of the bet: MINOR 50x, MAJOR 100x, GRAND 200x (bet 50 => 2,500 / 5,000 / 10,000, bet 100 => 5,000 / 10,000 / 20,000).
   Jackpots can be won only with a bet of 50 or more; below 50 they are locked. In the slots the JACKPOT tile pays them: three tiles in a row from the
   left on a payline = MINOR, four = MAJOR, five = GRAND. The server decides here (roll) whether a paid spin wins one and the engine lays the tiles
   on the reels. Royal Derby uses spin(): a random hit. The chances are set so that jackpots return 1.2% of the bet in the long run:
   MINOR 0.5% (1 in 10,000), MAJOR 0.4% (1 in 25,000), GRAND 0.3% (1 in 66,667). Operator tuning: setting jp_boost (1 = exact, default). */
const crypto = require('crypto');
const MIN_BET = 50;
const TIERS = [
  { id: 'minor', name: 'MINOR', mult: 50, share: 0.005, tiles: 3 },
  { id: 'major', name: 'MAJOR', mult: 100, share: 0.004, tiles: 4 },
  { id: 'grand', name: 'GRAND', mult: 200, share: 0.003, tiles: 5 }
];
module.exports = function mountJackpot(app, { db, auth }) {
  db.exec('CREATE TABLE IF NOT EXISTS jackpots(tier TEXT PRIMARY KEY,pool REAL NOT NULL DEFAULT 0,hits INTEGER NOT NULL DEFAULT 0,last_win INTEGER NOT NULL DEFAULT 0,last_user TEXT,last_when INTEGER)');
  for (const t of TIERS) db.prepare('INSERT OR IGNORE INTO jackpots(tier,pool) VALUES(?,0)').run(t.id);
  const boost = () => { const r = db.prepare("SELECT value FROM settings WHERE key='jp_boost'").get(); const n = r ? Number(r.value) : 1; return Number.isFinite(n) ? Math.max(0, Math.min(10, n)) : 1; };
  const rnd = () => crypto.randomInt(0, 1e9) / 1e9;
  const record = (t, amount, who) => db.prepare('UPDATE jackpots SET hits=hits+1,last_win=?,last_user=?,last_when=? WHERE tier=?').run(amount, who || 'Player', Date.now(), t.id);
  /* rolls the chance of a jackpot for one paid spin (nothing is recorded yet). Returns the tier or null. */
  function roll(bet) {
    if (!(bet >= MIN_BET)) return null;
    const k = boost();
    for (const t of [...TIERS].reverse()) if (rnd() < k * t.share / t.mult) return t;   /* rarest first so only one jackpot can hit on a spin */
    return null;
  }
  /* random hit (Royal Derby): rolls and records. Returns { tier, name, amount, mult } or null. */
  function spin(uid, bet, who) {
    const t = roll(bet);
    if (!t) return null;
    const amount = bet * t.mult; record(t, amount, who);
    return { tier: t.id, name: t.name, amount, mult: t.mult };
  }
  function recordTier(id, amount, who) { const t = TIERS.find(x => x.id === id); if (t) record(t, amount, who); }
  app.get('/api/jackpots', auth, (req, res) => {
    const last = db.prepare('SELECT tier,last_win,last_user,last_when FROM jackpots WHERE last_win>0 ORDER BY last_when DESC LIMIT 4').all();
    res.set('Cache-Control', 'no-store').json({ minBet: MIN_BET, mult: Object.fromEntries(TIERS.map(t => [t.id, t.mult])), last });
  });
  return { spin, roll, TIERS, record, recordTier };
};
module.exports.TIERS = TIERS;
module.exports.MIN_BET = MIN_BET;
