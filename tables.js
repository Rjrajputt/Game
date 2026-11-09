'use strict';
/* Velvet Royale — shared live tables.
   Open tables (any number of players, one shared result): roulette, dragontiger, updown.
   Seat tables (4 seats + dealer, shared round): blackjack, trio.
   Everything is server-authoritative: bets are debited when placed, results are drawn with crypto randomness,
   winnings are credited by the server when the round settles. A server restart refunds any unfinished round. */
const crypto = require('node:crypto');
const E = require('./engine');
const SPEED = Math.max(1, Number(process.env.TABLE_SPEED) || 1);
const ms = n => Math.max(60, Math.round(n / SPEED));
const ri = n => crypto.randomInt(n);

const MIN_BET = 10, MAX_SPOT = 50000, MAX_ROUND = 200000;
const WHEEL = ['0','28','9','26','30','11','7','20','32','17','5','22','34','15','3','24','36','13','1','00','27','10','25','29','12','8','19','31','18','6','21','33','16','4','23','35','14','2'];
const RED = new Set([1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36]);
const OUTSIDE = ['red','black','odd','even','low','high','d1','d2','d3','c1','c2','c3'];
/* inside bets, as on a real table: split (2 numbers, 17:1), street (3, 11:1), corner (4, 8:1), six line (6, 5:1).
   The board has columns of three (1-2-3 ... 34-35-36); 0 sits above 00, and 0 touches 3 while 00 touches 1 and 2. */
const INSIDE = {};
for (let n = 1; n <= 36; n++) {
  if (n % 3 !== 0) INSIDE['s' + n + '-' + (n + 1)] = [n, n + 1];       // same column
  if (n <= 33) INSIDE['s' + n + '-' + (n + 3)] = [n, n + 3];           // neighbouring columns
  if (n % 3 === 1) INSIDE['t' + n] = [n, n + 1, n + 2];                 // street
  if (n % 3 === 1 && n <= 31) INSIDE['l' + n] = [n, n + 1, n + 2, n + 3, n + 4, n + 5]; // six line
  if (n % 3 !== 0 && n <= 32) INSIDE['q' + n] = [n, n + 1, n + 3, n + 4]; // corner
}
INSIDE['s0-00'] = ['0', '00']; INSIDE['s0-3'] = ['0', 3]; INSIDE['s00-1'] = ['00', 1]; INSIDE['s00-2'] = ['00', 2];
for (const k in INSIDE) INSIDE[k] = INSIDE[k].map(String);
const ROULETTE_SPOTS = new Set([...Array.from({length:37}, (_, i) => 'n' + i), 'n00', ...OUTSIDE, ...Object.keys(INSIDE)]);

const CFG = {
  roulette:    { type: 'open', bet: 24000, reveal: 6750, hold: 4500, spots: ROULETTE_SPOTS, title: 'Royal Roulette' },
  dragontiger: { type: 'open', bet: 18000, reveal: 3650, hold: 3500, spots: new Set(['dragon', 'tiger', 'tie']), title: 'Dragon vs Tiger' },
  updown:      { type: 'open', bet: 18000, reveal: 3150, hold: 3500, spots: new Set(['down', 'seven', 'up']), title: '7 Up Down' },
  blackjack:   { type: 'seat', bet: 18000, hold: 4500, turn: 14000, spots: new Set(['main']), title: 'Velvet Blackjack' },
  trio:        { type: 'seat', bet: 18000, hold: 4500, decide: 16000, reveal: 3000, spots: new Set(['main']), title: 'Trio Royale' }
};

function rouletteMult(spot, pocket) {
  if (INSIDE[spot]) return INSIDE[spot].includes(pocket) ? 36 / INSIDE[spot].length : 0;
  if (spot[0] === 'n') return pocket === spot.slice(1) ? 36 : 0;
  if (pocket === '0' || pocket === '00') return 0;
  const n = Number(pocket);
  switch (spot) {
    case 'red': return RED.has(n) ? 2 : 0;
    case 'black': return RED.has(n) ? 0 : 2;
    case 'odd': return n % 2 === 1 ? 2 : 0;
    case 'even': return n % 2 === 0 ? 2 : 0;
    case 'low': return n <= 18 ? 2 : 0;
    case 'high': return n >= 19 ? 2 : 0;
    case 'd1': return n <= 12 ? 3 : 0;
    case 'd2': return n >= 13 && n <= 24 ? 3 : 0;
    case 'd3': return n >= 25 ? 3 : 0;
    case 'c1': return n % 3 === 1 ? 3 : 0;
    case 'c2': return n % 3 === 2 ? 3 : 0;
    case 'c3': return n % 3 === 0 ? 3 : 0;
  }
  return 0;
}
function openPayout(game, result, spot, amount) {
  if (game === 'roulette') return amount * rouletteMult(spot, result.pocket);
  if (game === 'dragontiger') {
    if (spot === 'tie') return result.winner === 'tie' ? amount * 12 : 0;
    if (result.winner === 'tie') return E.payRound(amount / 2);
    return result.winner === spot ? amount * 2 : 0;
  }
  if (game === 'updown') {
    const t = result.total;
    if (spot === 'seven') return t === 7 ? amount * 5 : 0;
    if (spot === 'down') return t < 7 ? amount * 2 : 0;
    return t > 7 ? amount * 2 : 0;
  }
  return 0;
}
function drawOpen(game) {
  if (game === 'roulette') { const idx = ri(38); return { pocket: WHEEL[idx], idx }; }
  if (game === 'dragontiger') {
    const a = ri(416); let b = ri(415); if (b >= a) b++;
    const card = i => ({ n: (i % 13) + 1, s: Math.floor(i / 13) % 4 });
    const dragon = card(a), tiger = card(b);
    return { dragon, tiger, winner: dragon.n === tiger.n ? 'tie' : dragon.n > tiger.n ? 'dragon' : 'tiger' };
  }
  const d1 = ri(6) + 1, d2 = ri(6) + 1;
  return { dice: [d1, d2], total: d1 + d2 };
}
function historyEntry(game, no, result) {
  if (game === 'roulette') return { no, pocket: result.pocket };
  if (game === 'dragontiger') return { no, winner: result.winner };
  return { no, total: result.total };
}
const shoe = () => { const d = []; for (let k = 0; k < 6; k++) d.push(...E.deck()); for (let i = d.length - 1; i > 0; i--) { const j = ri(i + 1); [d[i], d[j]] = [d[j], d[i]]; } return d; };
const bjTotal = E.total;
const isNatural = cards => cards.length === 2 && bjTotal(cards) === 21;

const bjV = c => c.n === 1 ? 11 : Math.min(10, c.n);
const mkPart = (cards, bet) => ({ cards, bet, doubled: false, state: 'playing', natural: false, split: false, aces: false });
const partStake = p => p.bet + (p.doubled ? p.bet : 0);
const handStake = h => h.parts.reduce((a, p) => a + partStake(p), 0) + (h.insurance || 0);
/* a seat can hold up to 4 hands after splitting; h.state is 'playing' while any of them still needs a decision */
function syncHand(h) {
  h.cur = h.parts.findIndex(p => p.state === 'playing');
  h.state = h.cur >= 0 ? 'playing' : (h.parts.every(p => p.state === 'bust') ? 'bust' : 'stand');
  return h.cur;
}
function bjPayout(part, dealer) {
  const stake = partStake(part);
  const pt = bjTotal(part.cards), dt = bjTotal(dealer), pn = part.natural, dn = isNatural(dealer);
  if (part.state === 'surrender') return { payout: Math.floor(part.bet / 2), label: 'Surrendered (½ back)' };
  if (part.state === 'bust' || pt > 21) return { payout: 0, label: 'Bust' };
  if (pn && dn) return { payout: stake, label: 'Push' };
  if (pn) return { payout: E.payRound(stake * 2.5), label: 'Blackjack 3:2' };
  if (dn) return { payout: 0, label: 'Dealer blackjack' };
  if (dt > 21) return { payout: stake * 2, label: 'Dealer busts' };
  if (pt > dt) return { payout: stake * 2, label: 'Win' };
  if (pt === dt) return { payout: stake, label: 'Push' };
  return { payout: 0, label: 'Dealer wins' };
}
function trioPayout(hand, dealer) {
  if (hand.action === 'fold' || !hand.action) return { payout: 0, label: 'Folded', result: 'fold', playerRank: E.TRIO_NAMES[E.trioRank(hand.cards)[0]] };
  const pr = E.trioRank(hand.cards), dr = E.trioRank(dealer), q = E.trioQualifies(dr), c = E.compare(pr, dr);
  const bonusX = E.TRIO_BONUS[pr[0]] || 0, bonus = bonusX * hand.ante, r = hand.raise;
  let payout, result, label;
  if (!q) { payout = 2 * hand.ante + r + bonus; result = 'nq'; label = 'Dealer does not qualify'; }
  else if (c > 0) { payout = 2 * hand.ante + 2 * r + bonus; result = 'win'; label = 'You win'; }
  else if (c === 0) { payout = hand.ante + r + bonus; result = 'tie'; label = 'Tie'; }
  else { payout = bonus; result = 'lose'; label = 'Dealer wins'; }
  if (bonusX) label += ' · bonus ' + bonusX + '×';
  return { payout, label, result, bonusX, playerRank: E.TRIO_NAMES[pr[0]], dealerRank: E.TRIO_NAMES[dr[0]] };
}

module.exports = function mountTables(app, { db, auth, mutation, fail, user, ledger }) {
  db.exec(`CREATE TABLE IF NOT EXISTS live_rounds(id TEXT PRIMARY KEY,game TEXT NOT NULL,no INTEGER NOT NULL,status TEXT NOT NULL,result TEXT,created INTEGER NOT NULL,settled INTEGER);
CREATE TABLE IF NOT EXISTS live_bets(round_id TEXT NOT NULL,user_id INTEGER NOT NULL,spot TEXT NOT NULL,amount INTEGER NOT NULL,payout INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(round_id,user_id,spot));
CREATE INDEX IF NOT EXISTS live_rounds_game ON live_rounds(game,no DESC);`);

  const maintenanceOn = () => db.prepare("SELECT value FROM settings WHERE key='maintenance'").get().value === '1';
  const T = {};
  for (const game of Object.keys(CFG)) {
    const last = db.prepare('SELECT MAX(no) n FROM live_rounds WHERE game=?').get(game).n || 0;
    T[game] = { game, cfg: CFG[game], phase: 'idle', round: null, no: last, endsAt: 0, bets: new Map(), ready: new Set(), presence: new Map(),
      history: [], last: null, result: null, seats: [null, null, null, null], hands: new Map(), dealer: [], deck: [], turn: -1, turnEnds: 0 };
    for (const row of db.prepare("SELECT no,result FROM live_rounds WHERE game=? AND status='done' ORDER BY no DESC LIMIT 30").all(game).reverse()) {
      try { if (CFG[game].type === 'open') T[game].history.push(historyEntry(game, row.no, JSON.parse(row.result))); } catch {}
    }
  }

  /* ----- recovery: refund any round that was in flight when the server stopped ----- */
  function voidRoundDb(rid) {
    for (const row of db.prepare('SELECT user_id,SUM(amount) a FROM live_bets WHERE round_id=? GROUP BY user_id').all(rid)) if (row.a > 0) ledger(row.user_id, row.a, 'table_refund', rid);
    db.prepare("UPDATE live_rounds SET status='void',settled=? WHERE id=?").run(Date.now(), rid);
  }
  db.transaction(() => { for (const r of db.prepare("SELECT id FROM live_rounds WHERE status NOT IN ('done','void')").all()) voidRoundDb(r.id); })();

  const seatOf = (t, id) => t.seats.findIndex(s => s && s.userId === id);
  const sumMap = m => { let n = 0; if (m) for (const v of m.values()) n += v; return n; };
  const info = u => ({ uid: u.uid, name: u.name || 'Player', level: u.level || 1 });
  function resetTableRound(t) {
    t.round = null; t.bets = new Map(); t.ready = new Set(); t.result = null; t.hands = new Map(); t.dealer = []; t.deck = []; t.turn = -1; t.turnEnds = 0;
  }
  function voidRound(t) {
    try { db.transaction(() => { if (t.round) voidRoundDb(t.round); })(); } catch (e) { console.error('void failed', e); }
    resetTableRound(t); t.phase = 'idle'; t.endsAt = Date.now() + ms(1500); t.last = null;
  }
  const present = t => { const now = Date.now(); for (const p of t.presence.values()) if (now - p.ts < 30000) return true; return false; };
  /* every table runs on its own: when a round ends there is a short result pause, then the next betting countdown starts */
  function startWindow(t) {
    resetTableRound(t); t.no += 1; t.phase = 'betting'; t.endsAt = Date.now() + ms(t.cfg.bet);
  }
  function maybeStart(t) { if (t.phase === 'idle' && Date.now() >= t.endsAt && present(t) && !maintenanceOn()) startWindow(t); }

  /* ----- placing bets ----- */
  function place(t, u, list) {
    if (u.role !== 'player') fail('Use a separate player account to play.');
    if (app.locals.mustDeposit && app.locals.mustDeposit(u.id)) throw app.locals.depositError();
    if (maintenanceOn()) fail('New rounds are paused for maintenance.', 503);
    const now = Date.now();
    if (!(t.phase === 'betting' && now < t.endsAt)) fail('Betting is closed — the next round starts in a moment.', 409);
    if (t.cfg.type === 'seat' && seatOf(t, u.id) < 0) fail('Take a seat first.', 409);
    if (!Array.isArray(list) || !list.length || list.length > 60) fail('Place at least one chip.');
    const merged = new Map();
    for (const b of list) {
      if (!b || typeof b.spot !== 'string' || !t.cfg.spots.has(b.spot)) fail('Unknown betting spot.');
      if (!Number.isInteger(b.amount) || b.amount < MIN_BET || b.amount > MAX_SPOT) fail('Bets must be whole VC (max ' + MAX_SPOT.toLocaleString('en-US') + ' per spot).');
      merged.set(b.spot, (merged.get(b.spot) || 0) + b.amount);
    }
    const mine = t.bets.get(u.id) || new Map();
    let total = 0;
    for (const [spot, amt] of merged) { if ((mine.get(spot) || 0) + amt > MAX_SPOT) fail('That spot is at the table limit of ' + MAX_SPOT.toLocaleString('en-US') + '.'); total += amt; }
    if (sumMap(mine) + total > MAX_ROUND) fail('Round limit reached (' + MAX_ROUND.toLocaleString('en-US') + ' coins).');
    let rid = t.round, fresh = false, no = t.no;
    if (!rid) { rid = crypto.randomUUID(); fresh = true; db.prepare("INSERT INTO live_rounds(id,game,no,status,created) VALUES(?,?,?,'betting',?)").run(rid, t.game, no, now); }
    ledger(u.id, -total, 'table_bet', rid);
    const up = db.prepare('INSERT INTO live_bets(round_id,user_id,spot,amount) VALUES(?,?,?,?) ON CONFLICT(round_id,user_id,spot) DO UPDATE SET amount=amount+excluded.amount');
    for (const [spot, amt] of merged) up.run(rid, u.id, spot, amt);
    /* memory last, after every database write succeeded */
    if (fresh) t.round = rid;
    for (const [spot, amt] of merged) mine.set(spot, (mine.get(spot) || 0) + amt);
    t.bets.set(u.id, mine); t.ready.delete(u.id);
    if (t.cfg.type === 'seat') {
      const s = t.seats[seatOf(t, u.id)]; if (s) { s.idle = 0; s.name = u.name || s.name; }
      if (t.seats.every(x => !x || sumMap(t.bets.get(x.userId)) > 0)) t.endsAt = Math.min(t.endsAt, Date.now() + ms(2500));
    }
    return { ok: true, balance: user(u.id).balance, no: t.no };
  }
  function clearBets(t, u) {
    if (t.phase !== 'betting' || Date.now() >= t.endsAt) fail('Bets can only be cleared while betting is open.', 409);
    const mine = t.bets.get(u.id);
    if (!mine || !sumMap(mine)) return { ok: true, balance: user(u.id).balance };
    const total = sumMap(mine);
    ledger(u.id, total, 'table_refund', t.round);
    db.prepare('DELETE FROM live_bets WHERE round_id=? AND user_id=?').run(t.round, u.id);
    t.bets.delete(u.id); t.ready.delete(u.id);
    if (![...t.bets.values()].some(m => sumMap(m) > 0)) { db.prepare("UPDATE live_rounds SET status='void',settled=? WHERE id=?").run(Date.now(), t.round); t.round = null; t.bets = new Map(); t.ready = new Set(); }
    return { ok: true, balance: user(u.id).balance };
  }
  function markReady(t, u) {
    if (t.phase !== 'betting' || !t.bets.has(u.id)) return { ok: true };
    t.ready.add(u.id);
    const bettors = [...t.bets.keys()];
    if (bettors.every(id => t.ready.has(id))) t.endsAt = Math.min(t.endsAt, Date.now() + ms(450));
    return { ok: true };
  }

  /* ----- phase engine ----- */
  function closeBetting(t) {
    const now = Date.now();
    if (t.cfg.type === 'open') {
      const result = drawOpen(t.game);
      if (t.round) db.prepare("UPDATE live_rounds SET status='reveal',result=? WHERE id=?").run(JSON.stringify(result), t.round);
      t.result = result; t.phase = 'reveal'; t.endsAt = now + ms(t.cfg.reveal); return;
    }
    if (!t.round) { startWindow(t); return; }
    if (t.game === 'blackjack') return dealBlackjack(t);
    return dealTrio(t);
  }
  function settleOpen(t) {
    const now = Date.now(), per = {};
    db.transaction(() => {
      for (const [uid, spots] of t.bets) {
        let bet = 0, win = 0;
        for (const [spot, amt] of spots) {
          const pay = openPayout(t.game, t.result, spot, amt);
          bet += amt; win += pay;
          db.prepare('UPDATE live_bets SET payout=? WHERE round_id=? AND user_id=? AND spot=?').run(pay, t.round, uid, spot);
        }
        if (win > 0) ledger(uid, win, 'table_win', t.round);
        db.prepare('INSERT INTO rounds VALUES(?,?,?,?,?,?,?,?,?)').run(crypto.randomUUID(), uid, t.game, bet, 'done', JSON.stringify({ live: true, no: t.no, result: t.result, label: win > bet ? 'Table win' : win === bet ? 'Even' : 'Table loss' }), win, now, now);
        per[uid] = { bet, payout: win };
      }
      if (t.round) db.prepare("UPDATE live_rounds SET status='done',settled=? WHERE id=?").run(now, t.round);
    })();
    t.history.push(historyEntry(t.game, t.no, t.result)); if (t.history.length > 30) t.history.shift();
    t.last = { no: t.no, result: t.result, per };
    resetTableRound(t); t.phase = 'idle'; t.endsAt = now + ms(t.cfg.hold);
  }

  /* blackjack */
  function dealBlackjack(t) {
    let deck = shoe(); const hands = new Map();
    /* automated tests only: a fixed list of ranks to deal (drawn in order) */
    if (process.env.VELVET_TEST_DECK) deck = JSON.parse(process.env.VELVET_TEST_DECK).map(n => ({ n, s: 0 })).reverse();
    for (let i = 0; i < 4; i++) { const s = t.seats[i]; const b = s && t.bets.get(s.userId); if (b && sumMap(b)) { const bet = sumMap(b); hands.set(i, { seat: i, userId: s.userId, bet, parts: [mkPart([], bet)], cur: 0, state: 'playing', insurance: 0, insChoice: false }); } }
    if (!hands.size) { voidRound(t); return; }
    for (let r = 0; r < 2; r++) { for (const h of hands.values()) h.parts[0].cards.push(deck.pop()); t.dealer.push(deck.pop()); }
    t.deck = deck; t.hands = hands;
    const dealerNatural = isNatural(t.dealer);
    for (const h of hands.values()) { const p = h.parts[0]; if (isNatural(p.cards)) { p.natural = true; p.state = 'stand'; } else if (dealerNatural) p.state = 'stand'; syncHand(h); }
    db.prepare("UPDATE live_rounds SET status='playing' WHERE id=?").run(t.round);
    t.phase = 'playing'; t.turn = -1; t.turnEnds = Date.now() + ms(1700);
    /* dealer shows an Ace: offer insurance (costs half the bet, pays 2 to 1 if the dealer has blackjack) */
    if (t.dealer[0].n === 1 && [...hands.values()].some(h => Math.floor(h.bet / 2) >= 1)) { t.phase = 'insure'; t.endsAt = Date.now() + ms(1700 + 7000); return; }
    if (dealerNatural) { toDealer(t); return; }
    advanceBlackjack(t, true);
  }
  function resolveInsurance(t) {
    if (isNatural(t.dealer)) { toDealer(t); return; }
    t.phase = 'playing'; t.turn = -1; advanceBlackjack(t, true);
  }
  function advanceBlackjack(t, first = false) {
    let next = -1;
    for (let i = 0; i < 4; i++) { const h = t.hands.get(i); if (h && h.state === 'playing') { next = i; break; } }
    if (next < 0) { toDealer(t); return; }
    const s = t.seats[next], quick = s && s.afk >= 2;
    t.turn = next; t.turnEnds = Date.now() + (quick ? ms(1500) : ms(t.cfg.turn)) + (first ? ms(1700) : 0);
  }
  function toDealer(t) {
    const now = Date.now();
    const need = [...t.hands.values()].some(h => h.parts.some(p => p.state === 'stand' && !p.natural && bjTotal(p.cards) <= 21)) && !isNatural(t.dealer);
    let drawn = 0;
    if (need) while (bjTotal(t.dealer) < 17) { t.dealer.push(t.deck.pop()); drawn++; }
    t.phase = 'dealer'; t.turn = -1; t.endsAt = now + ms(1000 + drawn * 500 + 600);
  }
  function settleBlackjack(t) {
    const now = Date.now(), per = {}, dn = isNatural(t.dealer);
    db.transaction(() => {
      for (const h of t.hands.values()) {
        let payout = 0, stake = 0; const labels = [];
        for (const p of h.parts) { const r = bjPayout(p, t.dealer); p.payout = r.payout; p.label = r.label; payout += r.payout; stake += partStake(p); labels.push(r.label); }
        let label = h.parts.length > 1 ? h.parts.map((p, i) => 'Hand ' + (i + 1) + ': ' + p.label).join(' · ') : labels[0];
        if (h.insurance) { stake += h.insurance; if (dn) { payout += h.insurance * 3; label += ' · Insurance pays 2:1'; } else label += ' · Insurance lost'; }
        h.payout = payout; h.label = label;
        if (payout > 0) ledger(h.userId, payout, 'table_win', t.round);
        db.prepare("UPDATE live_bets SET payout=? WHERE round_id=? AND user_id=? AND spot='main'").run(payout, t.round, h.userId);
        db.prepare('INSERT INTO rounds VALUES(?,?,?,?,?,?,?,?,?)').run(crypto.randomUUID(), h.userId, 'blackjack', stake, 'done', JSON.stringify({ live: true, no: t.no, player: h.parts.map(p => p.cards), dealer: t.dealer, label }), payout, now, now);
        per[h.userId] = { bet: stake, payout, label };
      }
      db.prepare("UPDATE live_rounds SET status='done',settled=?,result=? WHERE id=?").run(now, JSON.stringify({ dealer: t.dealer }), t.round);
    })();
    finishSeatRound(t, per);
  }
  function finishSeatRound(t, per) {
    t.last = { no: t.no, per };
    const hands = t.hands, dealer = t.dealer;
    for (let i = 0; i < 4; i++) {
      const s = t.seats[i]; if (!s) continue;
      const played = [...hands.values()].some(h => h.userId === s.userId);
      s.idle = played ? 0 : (s.idle || 0) + 1;
      if (s.leaving || s.idle >= 4 || (s.afk || 0) >= 3) t.seats[i] = null;
    }
    const keep = { hands, dealer };
    t.round = null; t.bets = new Map(); t.ready = new Set(); t.result = null; t.deck = []; t.turn = -1; t.turnEnds = 0;
    t.hands = keep.hands; t.dealer = keep.dealer;
    t.phase = 'idle'; t.endsAt = Date.now() + ms(t.cfg.hold);
  }

  /* trio */
  function dealTrio(t) {
    const d = E.deck(), hands = new Map();
    for (let i = 0; i < 4; i++) { const s = t.seats[i]; const b = s && t.bets.get(s.userId); if (b && sumMap(b)) hands.set(i, { seat: i, userId: s.userId, ante: sumMap(b), cards: d.splice(0, 3), seen: false, action: null, raise: 0 }); }
    if (!hands.size) { voidRound(t); return; }
    t.dealer = d.splice(0, 3); t.hands = hands;
    db.prepare("UPDATE live_rounds SET status='playing' WHERE id=?").run(t.round);
    t.phase = 'decide'; t.endsAt = Date.now() + ms(1600) + ms(t.cfg.decide);
  }
  function trioReveal(t) {
    for (const h of t.hands.values()) if (!h.action) { h.action = 'fold'; const s = t.seats[h.seat]; if (s) s.afk = (s.afk || 0) + 1; }
    t.phase = 'reveal'; t.endsAt = Date.now() + ms(t.cfg.reveal);
    for (const h of t.hands.values()) Object.assign(h, trioPayoutPreview(h, t.dealer));
  }
  const trioPayoutPreview = (h, dealer) => { const r = trioPayout(h, dealer); return { pay: r.payout, label: r.label, result: r.result, playerRank: r.playerRank, dealerRank: r.dealerRank, bonusX: r.bonusX || 0 }; };
  function settleTrio(t) {
    const now = Date.now(), per = {};
    db.transaction(() => {
      for (const h of t.hands.values()) {
        const r = trioPayout(h, t.dealer), stake = h.ante + h.raise;
        h.payout = r.payout; h.label = r.label;
        if (r.payout > 0) ledger(h.userId, r.payout, 'table_win', t.round);
        db.prepare("UPDATE live_bets SET payout=? WHERE round_id=? AND user_id=? AND spot='main'").run(r.payout, t.round, h.userId);
        db.prepare('INSERT INTO rounds VALUES(?,?,?,?,?,?,?,?,?)').run(crypto.randomUUID(), h.userId, 'trio', stake, 'done', JSON.stringify({ live: true, no: t.no, player: h.cards, dealer: t.dealer, raise: h.raise, label: r.label }), r.payout, now, now);
        per[h.userId] = { bet: stake, payout: r.payout, label: r.label };
      }
      db.prepare("UPDATE live_rounds SET status='done',settled=?,result=? WHERE id=?").run(now, JSON.stringify({ dealer: t.dealer }), t.round);
    })();
    finishSeatRound(t, per);
  }

  function tick() {
    const now = Date.now();
    for (const t of Object.values(T)) {
      try {
        for (const [id, p] of t.presence) if (now - p.ts > 45000) t.presence.delete(id);
        if (t.cfg.type === 'seat') for (let i = 0; i < 4; i++) {
          const s = t.seats[i]; if (!s) continue;
          const inHand = t.hands.has(i) && t.round, p = t.presence.get(s.userId);
          if (!inHand && !t.bets.has(s.userId) && (!p || now - p.ts > 40000)) t.seats[i] = null;
        }
        maybeStart(t);
        if (t.phase === 'betting' && now >= t.endsAt) { closeBetting(t); continue; }
        if (t.phase === 'reveal' && now >= t.endsAt) { t.cfg.type === 'open' ? settleOpen(t) : settleTrio(t); continue; }
        if (t.phase === 'insure' && now >= t.endsAt) { resolveInsurance(t); continue; }
        if (t.phase === 'dealer' && now >= t.endsAt) { settleBlackjack(t); continue; }
        if (t.phase === 'playing' && now >= t.turnEnds) {
          const h = t.hands.get(t.turn);
          if (h && h.state === 'playing') { for (const p of h.parts) if (p.state === 'playing') p.state = 'stand'; syncHand(h); const s = t.seats[h.seat]; if (s) s.afk = (s.afk || 0) + 1; }
          advanceBlackjack(t); continue;
        }
        if (t.phase === 'decide' && now >= t.endsAt) trioReveal(t);
      } catch (e) {
        console.error('Table error on ' + t.game + ' — refunding the round:', e);
        voidRound(t);
      }
    }
  }
  /* used by the admin "Fresh start": forget every seat, bet and round that is held in memory */
  app.locals.resetTables = () => { for (const t of Object.values(T)) { resetTableRound(t); t.phase = 'idle'; t.endsAt = 0; t.seats = [null, null, null, null]; t.presence = new Map(); t.history = []; t.last = null; t.no = 0; } };
  setInterval(tick, 100).unref();

  /* ----- state for one player ----- */
  const cardView = (c, show) => show ? c : null;
  function stateFor(t, u) {
    const now = Date.now();
    t.presence.set(u.id, { ts: now, ...info(u) });
    maybeStart(t);
    const out = { game: t.game, type: t.cfg.type, title: t.cfg.title, phase: t.phase, now, endsAt: t.endsAt, no: t.no, active: !!t.round,
      balance: user(u.id).balance, history: t.history.slice(-24), online: [...t.presence.values()].filter(p => now - p.ts < 20000).length,
      maintenance: maintenanceOn(), chips: [10, 20, 50, 100, 500, 1000, 5000, 10000], limits: { spot: MAX_SPOT, round: MAX_ROUND, min: MIN_BET } };
    const mine = t.bets.get(u.id), myTotal = sumMap(mine);
    out.mine = mine ? Object.fromEntries(mine) : {}; out.myTotal = myTotal; out.ready = t.ready.has(u.id);
    const lastFor = t.last ? { no: t.last.no, result: t.last.result, mine: t.last.per[u.id] || null } : null;
    out.last = lastFor;
    if (t.cfg.type === 'open') {
      const totals = {}, board = [];
      for (const [id, spots] of t.bets) { let tot = 0; for (const [s, a] of spots) { totals[s] = (totals[s] || 0) + a; tot += a; } const p = t.presence.get(id); board.push({ id, name: p?.name || 'Player', uid: p?.uid, level: p?.level || 1, total: tot, me: id === u.id }); }
      out.totals = totals; out.result = (t.phase === 'reveal') ? t.result : null;
      out.players = board.sort((a, b) => b.total - a.total).slice(0, 7);
      return out;
    }
    /* seat tables */
    const show = t.phase;
    out.seats = t.seats.map((s, i) => {
      if (!s) return null;
      const h = t.hands.get(i), b = t.bets.get(s.userId), v = { seat: i, uid: s.uid, name: s.name, level: s.level, you: s.userId === u.id, bet: sumMap(b), leaving: !!s.leaving, afk: (s.afk || 0) >= 2 };
      if (h) {
        if (t.game === 'blackjack') {
          const mineTurn = t.phase === 'playing' && t.turn === i && h.cur >= 0, cp = mineTurn ? h.parts[h.cur] : null, bal = s.userId === u.id ? user(u.id).balance : 0;
          v.hand = { parts: h.parts.map((p, k) => ({ cards: p.cards, total: bjTotal(p.cards), state: p.state, doubled: p.doubled, natural: p.natural, split: p.split, bet: partStake(p), active: mineTurn && k === h.cur, payout: t.phase === 'idle' ? p.payout : undefined, label: t.phase === 'idle' ? p.label : undefined })),
            cur: h.cur, cards: h.parts[0].cards, total: bjTotal(h.parts[0].cards), state: h.state, doubled: h.parts.some(p => p.doubled), natural: h.parts[0].natural, bet: handStake(h), insurance: h.insurance || 0 };
          if (s.userId === u.id && cp) v.hand.can = { double: cp.cards.length === 2 && !cp.doubled && !cp.aces && bal >= cp.bet, hit: !cp.aces,
            split: cp.cards.length === 2 && bjV(cp.cards[0]) === bjV(cp.cards[1]) && h.parts.length < 4 && !(cp.aces && cp.cards[0].n === 1) && bal >= cp.bet,
            surrender: h.parts.length === 1 && cp.cards.length === 2 && !cp.doubled && !cp.split, cost: cp.bet };
          if (s.userId === u.id && t.phase === 'insure') v.hand.insure = { cost: Math.floor(h.bet / 2), choice: h.insChoice, canBuy: Math.floor(h.bet / 2) >= 1 && bal >= Math.floor(h.bet / 2) };
          if (t.phase === 'idle' && t.last?.per[s.userId]) { v.hand.payout = t.last.per[s.userId].payout; v.hand.label = t.last.per[s.userId].label; }
        } else {
          const reveal = t.phase === 'reveal' || t.phase === 'idle', own = s.userId === u.id;
          const visible = reveal || (own && h.seen);
          v.hand = { cards: h.cards.map(c => cardView(c, visible)), seen: h.seen, action: h.action, ante: h.ante, raise: h.raise, bet: h.ante + h.raise };
          if (reveal) { v.hand.rank = h.playerRank || E.TRIO_NAMES[E.trioRank(h.cards)[0]]; v.hand.label = h.label; v.hand.result = h.result; v.hand.payout = t.phase === 'idle' ? (t.last?.per[s.userId]?.payout ?? h.payout) : undefined; }
        }
      }
      return v;
    });
    const seatNo = seatOf(t, u.id);
    out.my = { seat: seatNo, canSit: seatNo < 0, leaving: seatNo >= 0 && !!t.seats[seatNo].leaving };
    const dealerShow = t.game === 'blackjack' ? (t.phase === 'dealer' || t.phase === 'idle') : (t.phase === 'reveal' || t.phase === 'idle');
    if (t.game === 'blackjack') out.dealer = { cards: t.dealer.map((c, i) => (i === 1 && !dealerShow) ? null : c), total: dealerShow ? bjTotal(t.dealer) : null, natural: dealerShow && isNatural(t.dealer) };
    else out.dealer = { cards: t.dealer.map(c => dealerShow ? c : null), rank: dealerShow && t.dealer.length ? E.TRIO_NAMES[E.trioRank(t.dealer)[0]] : null, qualifies: dealerShow && t.dealer.length ? E.trioQualifies(E.trioRank(t.dealer)) : null };
    out.turn = t.phase === 'playing' ? t.turn : -1; out.turnEnds = t.turnEnds;
    return out;
  }

  /* ----- routes ----- */
  const pick = (req, res, next) => { const t = T[req.params.game]; if (!t) return res.status(404).json({ error: 'Unknown table.' }); req.table = t; next(); };
  const playerOnly = req => { if (req.user.role !== 'player') fail('Use a separate player account to play.'); };
  app.get('/api/table/:game', auth, pick, (req, res) => { res.json(stateFor(req.table, req.user)); });
  app.post('/api/table/:game/bet', auth, pick, mutation('tbet', req => { playerOnly(req); return place(req.table, req.user, req.body.bets); }));
  app.post('/api/table/:game/clear', auth, pick, mutation('tclear', req => { playerOnly(req); return clearBets(req.table, req.user); }));
  app.post('/api/table/:game/ready', auth, pick, mutation('tready', req => { playerOnly(req); return markReady(req.table, req.user); }));
  app.post('/api/table/:game/sit', auth, pick, mutation('tsit', req => {
    playerOnly(req); const t = req.table; if (t.cfg.type !== 'seat') fail('This table has no seats.');
    const seat = req.body.seat; if (!Number.isInteger(seat) || seat < 0 || seat > 3) fail('Choose a seat.');
    if (seatOf(t, req.user.id) >= 0) fail('You already have a seat.', 409);
    if (t.seats[seat]) fail('That seat is taken.', 409);
    t.seats[seat] = { userId: req.user.id, ...info(req.user), idle: 0, afk: 0 };
    t.presence.set(req.user.id, { ts: Date.now(), ...info(req.user) });
    return { ok: true, seat };
  }));
  app.post('/api/table/:game/leave', auth, pick, mutation('tleave', req => {
    playerOnly(req); const t = req.table, i = seatOf(t, req.user.id); if (i < 0) return { ok: true, left: true };
    const committed = t.round && (t.bets.has(req.user.id) || t.hands.has(i));
    if (committed) { t.seats[i].leaving = true; return { ok: true, left: false, message: 'You will stand up when this round ends.' }; }
    t.seats[i] = null; return { ok: true, left: true };
  }));
  app.post('/api/table/:game/act', auth, pick, mutation('tact', req => {
    playerOnly(req); const t = req.table, u = req.user, action = req.body.action;
    if (t.cfg.type !== 'seat') fail('This table has no actions.');
    const seat = seatOf(t, u.id), h = seat >= 0 ? t.hands.get(seat) : null;
    if (!h || !t.round) fail('You are not in this round.', 409);
    const s = t.seats[seat];
    if (t.game === 'blackjack') {
      if (t.phase === 'insure') {
        if (!['insure', 'noinsure'].includes(action)) fail('The dealer shows an Ace — choose Insurance or No thanks.', 409);
        if (h.insChoice) fail('You already decided.', 409);
        if (action === 'insure') {
          const cost = Math.floor(h.bet / 2); if (cost < 1) fail('Bet too small for insurance.', 409);
          ledger(u.id, -cost, 'table_insurance', t.round);
          db.prepare("INSERT INTO live_bets(round_id,user_id,spot,amount) VALUES(?,?,'insurance',?) ON CONFLICT(round_id,user_id,spot) DO UPDATE SET amount=amount+excluded.amount").run(t.round, u.id, cost);
          h.insurance = cost;
        }
        h.insChoice = true; s.afk = 0;
        if ([...t.hands.values()].every(x => x.insChoice || Math.floor(x.bet / 2) < 1)) t.endsAt = Math.min(t.endsAt, Date.now() + ms(500));
        return { ok: true, balance: user(u.id).balance };
      }
      if (t.phase !== 'playing' || t.turn !== seat || h.state !== 'playing') fail('It is not your turn.', 409);
      if (!['hit', 'stand', 'double', 'split', 'surrender'].includes(action)) fail('Invalid action.');
      const p = h.parts[h.cur], addBet = (spot, amt, why) => { ledger(u.id, -amt, why, t.round); db.prepare("INSERT INTO live_bets(round_id,user_id,spot,amount) VALUES(?,?,?,?) ON CONFLICT(round_id,user_id,spot) DO UPDATE SET amount=amount+excluded.amount").run(t.round, u.id, spot, amt); };
      if (action === 'stand') p.state = 'stand';
      if (action === 'hit') {
        if (p.aces) fail('Split aces receive one card only.', 409);
        p.cards.push(t.deck.pop()); const tot = bjTotal(p.cards); if (tot > 21) p.state = 'bust'; else if (tot === 21) p.state = 'stand';
      }
      if (action === 'double') {
        if (p.cards.length !== 2 || p.doubled || p.aces) fail('Double is only available on your first decision.', 409);
        addBet('double', p.bet, 'table_double');
        p.doubled = true; p.cards.push(t.deck.pop()); p.state = bjTotal(p.cards) > 21 ? 'bust' : 'stand';
      }
      if (action === 'split') {
        if (p.cards.length !== 2 || bjV(p.cards[0]) !== bjV(p.cards[1])) fail('You can only split two cards of the same value.', 409);
        if (h.parts.length >= 4) fail('You can split up to 4 hands.', 409);
        if (p.aces && p.cards[0].n === 1) fail('Split aces cannot be split again.', 409);
        addBet('split', p.bet, 'table_split');
        const second = mkPart([p.cards.pop()], p.bet); second.split = true; p.split = true;
        const aces = p.cards[0].n === 1;
        p.cards.push(t.deck.pop()); second.cards.push(t.deck.pop());
        if (aces) { p.aces = second.aces = true; p.state = second.state = 'stand'; }
        else { if (bjTotal(p.cards) === 21) p.state = 'stand'; if (bjTotal(second.cards) === 21) second.state = 'stand'; }
        h.parts.splice(h.cur + 1, 0, second);
      }
      if (action === 'surrender') {
        if (h.parts.length !== 1 || p.cards.length !== 2 || p.doubled || p.split) fail('Surrender is only available on your first two cards.', 409);
        p.state = 'surrender';
      }
      s.afk = 0; syncHand(h);
      if (h.state !== 'playing') advanceBlackjack(t); else t.turnEnds = Date.now() + ms(t.cfg.turn);
      return { ok: true, balance: user(u.id).balance };
    }
    /* trio */
    if (t.phase !== 'decide') fail('The decision window is closed.', 409);
    if (h.action) fail('You already decided.', 409);
    if (action === 'see') { h.seen = true; s.afk = 0; return { ok: true, balance: user(u.id).balance }; }
    if (action === 'fold') { h.action = 'fold'; s.afk = 0; }
    else if (action === 'raise' || action === 'blind') {
      let amount;
      if (action === 'raise') { if (!h.seen) fail('Look at your cards first, or use a blind raise.', 409); amount = h.ante; }
      else {
        if (h.seen) fail('A blind raise must be chosen before you look at your cards.', 409);
        amount = req.body.amount;
        if (!Number.isInteger(amount) || amount < h.ante || amount > h.ante * 3) fail('Raise between 1× and 3× your ante.');
      }
      ledger(u.id, -amount, 'table_raise', t.round);
      db.prepare("INSERT INTO live_bets(round_id,user_id,spot,amount) VALUES(?,?,'raise',?) ON CONFLICT(round_id,user_id,spot) DO UPDATE SET amount=amount+excluded.amount").run(t.round, u.id, amount);
      h.action = action; h.raise = amount; h.blind = action === 'blind'; s.afk = 0;
    } else fail('Invalid action.');
    if ([...t.hands.values()].every(x => x.action)) t.endsAt = Math.min(t.endsAt, Date.now() + ms(500));
    return { ok: true, balance: user(u.id).balance };
  }));
  return { T, tick };
};

module.exports.rouletteMult = rouletteMult; module.exports.INSIDE = INSIDE;
module.exports.openPayout = openPayout;
