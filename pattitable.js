'use strict';
/* Velvet Royale — Teen Patti table (Teen Patti Classic, Muflis Patti, Joker Patti).
   A real table game: up to 5 seats, a boot (ante) from every player, blind / seen play, chaal (call), raise, pack (fold),
   side show and show. Real players sit together; house bots (clearly labelled BOT, with names) fill the empty seats only while
   there are fewer than 4 real players. Bots only know their own cards. Everything is server-authoritative:
   chips leave the wallet when they are put in the pot, the winner is paid by the server when the hand ends, and a server restart
   refunds any unfinished hand (live_rounds / live_bets, recovered by tables.js). 4% of the pot is kept by the house. */
const crypto = require('node:crypto');
const G4 = require('./games4');
const SPEED = Math.max(1, Number(process.env.TABLE_SPEED) || 1);
const ms = n => Math.max(30, Math.round(n / SPEED));
const ri = n => crypto.randomInt(n);
const rnd = () => ri(1e6) / 1e6;

const MODES = ['patti', 'muflis', 'jokerpatti'];
const TITLE = { patti: 'Teen Patti Classic', muflis: 'Muflis Patti', jokerpatti: 'Joker Patti' };
const BOOTS = [10, 50, 100, 500];
const SEATS = 5, TARGET = 4, RAKE = 0.04, MAXMULT = 64;
const TURN = 20000, SIDE_WAIT = 9000;
const NAMES = ['Rohan', 'Zara', 'Imran', 'Maya', 'Danish', 'Sana', 'Kabir', 'Aisha', 'Vikram', 'Hira', 'Arjun', 'Noor', 'Faisal', 'Meera', 'Tariq', 'Layla', 'Bilal', 'Anaya', 'Salman', 'Reem'];
const CATSCORE = [0, 0.18, 0.52, 0.7, 0.82, 0.94, 0.99];

const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = ri(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const fresh = () => { const d = []; for (let s = 0; s < 4; s++) for (let r = 1; r <= 13; r++) d.push({ r, s }); return shuffle(d); };
const catName = rk => G4.CAT[Math.floor(rk / 1e6)];
/* 1 if rank a beats rank b in this mode, -1 if b beats a, 0 equal */
const cmp = (mode, a, b) => a === b ? 0 : (mode === 'muflis' ? a < b : a > b) ? 1 : -1;
function strength(mode, cards) {
  const rk = G4.rankOf(mode, cards), cat = Math.floor(rk / 1e6), tb = rk % 1e6;
  let s = CATSCORE[cat];
  if (cat === 1) s += (Math.floor(tb / 1e4) / 14) * 0.2;
  else if (cat === 2) s += (Math.floor(tb / 100) / 14) * 0.15;
  else if (cat === 3) s += (Math.floor(tb / 1e4) / 14) * 0.1;
  s = Math.min(.995, s);
  return mode === 'muflis' ? 1 - s : s;
}

module.exports = function mountPatti(app, { db, auth, mutation, fail, user, ledger }) {
  db.exec(`CREATE TABLE IF NOT EXISTS live_rounds(id TEXT PRIMARY KEY,game TEXT NOT NULL,no INTEGER NOT NULL,status TEXT NOT NULL,result TEXT,created INTEGER NOT NULL,settled INTEGER);
CREATE TABLE IF NOT EXISTS live_bets(round_id TEXT NOT NULL,user_id INTEGER NOT NULL,spot TEXT NOT NULL,amount INTEGER NOT NULL,payout INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(round_id,user_id,spot));`);
  const maintenanceOn = () => { try { return db.prepare("SELECT value FROM settings WHERE key='maintenance'").get().value === '1'; } catch { return false; } };
  const rooms = new Map(), where = new Map();      // where: userId -> room
  let seq = 0;

  const info = u => ({ uid: u.uid, name: u.name || 'Player ' + u.uid, level: u.level || 1, av: Number(u.avatar) > 0 ? Number(u.avatar) : 1 + (Number(u.id) % 10) });
  function newRoom(game, boot) {
    const r = { id: 'tp' + (++seq) + '-' + crypto.randomBytes(3).toString('hex'), game, boot, seats: Array(SEATS).fill(null), queue: [], phase: 'wait', endsAt: 0, no: 0, hand: null, dealer: -1, log: [], last: null, history: [], created: Date.now(), usedNames: new Set() };
    rooms.set(r.id, r); return r;
  }
  const humansIn = r => r.seats.filter(s => s && s.kind === 'human');
  const botsIn = r => r.seats.filter(s => s && s.kind === 'bot');
  const say = (r, msg) => { r.log.push({ t: Date.now(), msg }); if (r.log.length > 40) r.log.shift(); };
  const seatIdx = (r, uid) => r.seats.findIndex(s => s && s.kind === 'human' && s.userId === uid);

  function addBot(r) {
    const i = r.seats.findIndex(s => !s); if (i < 0) return false;
    const pool = NAMES.filter(n => !r.usedNames.has(n)); const name = (pool.length ? pool : NAMES)[ri((pool.length ? pool : NAMES).length)];
    r.usedNames.add(name);
    const avs = new Set(r.seats.filter(Boolean).map(s => s.av)); let av = 1 + ri(10), k = 0; while (avs.has(av) && k++ < 12) av = 1 + ri(10);
    r.seats[i] = { kind: 'bot', name, av, level: 1 + ri(12), persona: { agg: 0.25 + rnd() * 0.55, tight: 0.2 + rnd() * 0.6 } };
    return true;
  }
  function dropBot(r, preferIdle) {
    const h = r.hand;
    const list = r.seats.map((s, i) => ({ s, i })).filter(x => x.s && x.s.kind === 'bot' && !(h && h.players.has(x.i)));
    if (!list.length) return false; const x = list[ri(list.length)]; r.usedNames.delete(x.s.name); r.seats[x.i] = null; return true;
  }
  /* between hands: stand up leavers, seat queued players, and keep the number of bots right (4 players in total, fewer when more real players are present) */
  function reseat(r) {
    const now = Date.now();
    r.seats.forEach((s, i) => { if (s && s.kind === 'human' && (s.leaving || now - s.ts > 30000)) { where.delete(s.userId); r.seats[i] = null; } });
    r.queue = r.queue.filter(q => now - q.ts < 30000);
    while (r.queue.length) {
      if (r.seats.every(Boolean)) { if (!dropBot(r)) break; }
      const q = r.queue.shift(), i = r.seats.findIndex(s => !s); if (i < 0) break;
      r.seats[i] = { kind: 'human', userId: q.userId, ...q.info, ts: now, afk: 0 };
    }
    const hum = humansIn(r).length;
    if (!hum) { for (let i = 0; i < SEATS; i++) if (r.seats[i] && r.seats[i].kind === 'bot') r.seats[i] = null; r.usedNames.clear(); return; }
    let want = Math.max(0, TARGET - hum), have = botsIn(r).length;
    while (have > want && dropBot(r)) have--;
    while (have < want && addBot(r)) have++;
  }

  /* ---------- hand ---------- */
  const activeIdx = h => [...h.players.entries()].filter(([, p]) => !p.folded).map(([i]) => i);
  function nextActive(h, from) { for (let k = 1; k <= SEATS; k++) { const i = (from + k) % SEATS; const p = h.players.get(i); if (p && !p.folded) return i; } return -1; }
  function prevActive(h, from) { for (let k = 1; k <= SEATS; k++) { const i = (from - k + SEATS * 4) % SEATS; const p = h.players.get(i); if (p && !p.folded) return i; } return -1; }
  const maxStake = r => r.boot * MAXMULT;
  const chaalCost = (r, h, p) => (p.seen ? 2 : 1) * h.stake;
  const raiseStake = (r, h) => Math.min(h.stake * 2, maxStake(r));
  const canRaise = (r, h) => h.stake * 2 <= maxStake(r);
  const raiseCost = (r, h, p) => (p.seen ? 2 : 1) * raiseStake(r, h);
  const seatOfPlayer = (r, i) => r.seats[i];

  function contribute(r, h, i, p, amt, why) {
    if (p.human) {
      ledger(p.userId, -amt, why, h.round);
      db.prepare("INSERT INTO live_bets(round_id,user_id,spot,amount) VALUES(?,?,'main',?) ON CONFLICT(round_id,user_id,spot) DO UPDATE SET amount=amount+excluded.amount").run(h.round, p.userId, amt);
    }
    p.paid += amt; h.pot += amt;
  }
  const nm = (r, i) => (r.hand && r.hand.players.get(i)?.name) || r.seats[i]?.name || 'Player';

  function startHand(r) {
    const now = Date.now();
    const elig = [];
    r.seats.forEach((s, i) => {
      if (!s) return;
      if (s.kind === 'human') { if (s.leaving) return; const u = user(s.userId); if (!u || u.balance < r.boot || u.suspended) { s.sitOut = true; return; } s.sitOut = false; }
      elig.push(i);
    });
    if (elig.length < 2 || !elig.some(i => r.seats[i].kind === 'human')) { r.phase = 'wait'; return; }
    r.no += 1;
    const rid = crypto.randomUUID();
    const dealer = (() => { for (let k = 1; k <= SEATS; k++) { const i = (r.dealer + k) % SEATS; if (elig.includes(i)) return i; } return elig[0]; })();
    r.dealer = dealer;
    const deck = fresh();
    const h = { round: rid, players: new Map(), pot: 0, stake: r.boot, turn: -1, turnEnds: 0, botAt: 0, side: null, over: false, started: now, turns: 0 };
    try {
      db.transaction(() => {
        db.prepare("INSERT INTO live_rounds(id,game,no,status,result,created,settled) VALUES(?,?,?,?,?,?,NULL)").run(rid, 'tp_' + r.game, r.no, 'active', null, now);
        for (const i of elig) {
          const s = r.seats[i], p = { i, human: s.kind === 'human', userId: s.userId, name: s.name, av: s.av, cards: [], seen: false, folded: false, paid: 0, acts: 0, persona: s.persona, left: false };
          h.players.set(i, p);
          contribute(r, h, i, p, r.boot, 'table_bet');
        }
      })();
    } catch (e) {
      /* a player could not pay the boot: refund and try again without them */
      try { db.transaction(() => { for (const row of db.prepare('SELECT user_id,SUM(amount) a FROM live_bets WHERE round_id=? GROUP BY user_id').all(rid)) if (row.a > 0) ledger(row.user_id, row.a, 'table_refund', rid); db.prepare("UPDATE live_rounds SET status='void',settled=? WHERE id=?").run(Date.now(), rid); db.prepare('DELETE FROM live_bets WHERE round_id=?').run(rid); })(); } catch {}
      for (const s of r.seats) if (s && s.kind === 'human') { try { const u = user(s.userId); if (!u || u.balance < r.boot) s.sitOut = true; } catch {} }
      r.phase = 'wait'; r.endsAt = Date.now() + ms(1500); return;
    }
    for (let k = 0; k < 3; k++) for (const [, p] of h.players) p.cards.push(deck.pop());
    h.deck = deck;
    r.hand = h; r.phase = 'play'; r.last = null;
    h.turn = nextActive(h, dealer); h.turnEnds = now + ms(TURN); h.botAt = now + ms(1300 + ri(900));
    say(r, 'New hand · boot ' + r.boot + ' each · pot ' + h.pot);
  }

  function endHand(r, winner, show) {
    const h = r.hand; if (!h || h.over) return; h.over = true;
    const now = Date.now();
    const rake = Math.floor(h.pot * RAKE), prize = h.pot - rake;
    const win = h.players.get(winner);
    const hands = {};
    if (show) for (const [i, p] of h.players) if (!p.folded) hands[i] = { cards: p.cards, cat: catName(G4.rankOf(r.game, p.cards)) };
    else { /* won without a show: the cards stay hidden */ }
    if (!show && win) hands[winner] = null;
    const per = {};
    try {
      db.transaction(() => {
        if (win && win.human && prize > 0) ledger(win.userId, prize, 'table_win', h.round);
        for (const [i, p] of h.players) {
          if (!p.human) continue;
          const pay = (i === winner) ? prize : 0;
          db.prepare("UPDATE live_bets SET payout=? WHERE round_id=? AND user_id=? AND spot='main'").run(pay, h.round, p.userId);
          db.prepare('INSERT INTO rounds VALUES(?,?,?,?,?,?,?,?,?)').run(crypto.randomUUID(), p.userId, r.game, p.paid, 'done', JSON.stringify({ live: true, table: true, no: r.no, pot: h.pot, rake, cards: p.cards, label: pay > 0 ? 'Won the pot' : p.folded ? 'Packed' : 'Lost the show' }), pay, now, now);
          per[i] = { bet: p.paid, payout: pay };
        }
        db.prepare("UPDATE live_rounds SET status='done',settled=?,result=? WHERE id=?").run(now, JSON.stringify({ winner: win && win.name, pot: h.pot }), h.round);
      })();
    } catch (e) { console.error('teen patti settle failed', e); }
    r.last = { no: r.no, winner, winnerName: win ? win.name : '', winnerBot: win ? !win.human : false, pot: h.pot, rake, prize, show: !!show, hands, per };
    say(r, (win ? win.name : 'Nobody') + ' wins ' + prize + (show ? ' with ' + catName(G4.rankOf(r.game, win.cards)) : ' — everyone else packed'));
    r.history.unshift({ no: r.no, name: win ? win.name : '', bot: win ? !win.human : false, pot: h.pot }); if (r.history.length > 12) r.history.pop();
    r.phase = 'result'; r.endsAt = now + ms(show ? 7000 : 5000);
  }

  function pack(r, i, why) {
    const h = r.hand, p = h.players.get(i); if (!p || p.folded) return;
    p.folded = true; say(r, p.name + ' packed' + (why ? ' (' + why + ')' : ''));
    const act = activeIdx(h);
    if (act.length === 1) return endHand(r, act[0], false);
    if (h.side && (h.side.from === i || h.side.to === i)) { h.side = null; }
    if (h.turn === i) advance(r, i);
  }
  function advance(r, from) {
    const h = r.hand; h.turn = nextActive(h, from); h.turnEnds = Date.now() + ms(TURN); h.botAt = Date.now() + ms(1200 + ri(1600)); h.turns++;
  }
  function doShow(r, i) {
    const h = r.hand, p = h.players.get(i), act = activeIdx(h); if (act.length !== 2) return false;
    const cost = chaalCost(r, h, p); contribute(r, h, i, p, cost, 'table_raise');
    const o = h.players.get(act.find(x => x !== i));
    const c = cmp(r.game, G4.rankOf(r.game, p.cards), G4.rankOf(r.game, o.cards));
    say(r, p.name + ' asked for a SHOW (' + cost + ')');
    endHand(r, c > 0 ? i : o.i, true); return true;
  }
  function doSide(r, i) {
    const h = r.hand, p = h.players.get(i), act = activeIdx(h); if (act.length < 3 || !p.seen) return false;
    const to = prevActive(h, i), q = h.players.get(to); if (!q || !q.seen) return false;
    const cost = chaalCost(r, h, p); contribute(r, h, i, p, cost, 'table_raise'); p.acts++;
    h.side = { from: i, to, endsAt: Date.now() + ms(q.human ? SIDE_WAIT : 1500 + ri(1200)) };
    say(r, p.name + ' asked ' + q.name + ' for a side show (' + cost + ')');
    return true;
  }
  function resolveSide(r, accept) {
    const h = r.hand, s = h.side; if (!s) return; h.side = null;
    const a = h.players.get(s.from), b = h.players.get(s.to);
    if (!a || !b || a.folded || b.folded) return;
    if (!accept) { say(r, b.name + ' declined the side show'); advance(r, s.from); return; }
    const c = cmp(r.game, G4.rankOf(r.game, a.cards), G4.rankOf(r.game, b.cards));
    say(r, b.name + ' accepted · ' + (c > 0 ? b.name : a.name) + ' has the lower hand');
    const loser = c > 0 ? b.i : a.i;
    const ptr = h.turn; h.turn = s.from;
    pack(r, loser, 'side show');
    if (!h.over) { if (h.players.get(s.from) && !h.players.get(s.from).folded) advance(r, s.from); else { h.turn = nextActive(h, s.from); h.turnEnds = Date.now() + ms(TURN); h.botAt = Date.now() + ms(1200 + ri(1000)); } }
  }
  function doChaal(r, i, raise) {
    const h = r.hand, p = h.players.get(i);
    if (raise) { if (!canRaise(r, h)) return false; h.stake = raiseStake(r, h); }
    const cost = (p.seen ? 2 : 1) * h.stake; contribute(r, h, i, p, cost, 'table_raise'); p.acts++;
    say(r, p.name + (raise ? ' RAISED to ' + h.stake : (p.seen ? ' CHAAL ' : ' BLIND ') + cost) + (raise ? ' (' + cost + ')' : ''));
    advance(r, i); return true;
  }

  /* ---------- bot brain: only its own cards and what everyone can see ---------- */
  function botMove(r) {
    const h = r.hand, i = h.turn, p = h.players.get(i), act = activeIdx(h).length, per = p.persona;
    const s = strength(r.game, p.cards), lvl = Math.log2(h.stake / r.boot);   // 0 at the boot
    if (!p.seen) {
      const wantsLook = p.acts >= 1 && rnd() < 0.35 + per.tight * 0.4 || lvl >= 2 || p.acts >= 3;
      if (wantsLook) { p.seen = true; h.botAt = Date.now() + ms(700 + ri(700)); say(r, p.name + ' looked at the cards'); return; }
      if (act === 2 && rnd() < 0.12 + 0.05 * Math.floor(h.turns / 2)) return doShow(r, i);
      if (canRaise(r, h) && rnd() < 0.16 * per.agg) return doChaal(r, i, true);
      return doChaal(r, i, false);
    }
    const rounds = Math.floor(h.turns / Math.max(2, act));            // how long the hand has been going
    const cautious = (lvl >= 4 ? 0.62 : lvl >= 3 ? 0.5 : lvl >= 2 ? 0.38 : 0.28) + Math.min(0.4, rounds * 0.07);
    if (s < cautious) { if (rnd() < 0.12 * per.agg && lvl < 2) return doChaal(r, i, false); return pack(r, i); }
    if (act === 2) { if (s > 0.45 && rnd() < 0.25 + rounds * 0.12) return doShow(r, i); if (s < 0.4 && lvl >= 2) return pack(r, i); }
    if (act >= 3 && s > 0.5 && s < 0.85 && rnd() < 0.1 + rounds * 0.04 && h.players.get(prevActive(h, i))?.seen) { if (doSide(r, i)) return; }
    if (s > 0.8 && canRaise(r, h) && rnd() < 0.5 * per.agg + 0.1) return doChaal(r, i, true);
    if (s > 0.6 && canRaise(r, h) && rnd() < 0.2 * per.agg + rounds * 0.06) return doChaal(r, i, true);
    return doChaal(r, i, false);
  }
  function botAcceptSide(r) {
    const h = r.hand, s = h.side, b = h.players.get(s.to), st = strength(r.game, b.cards);
    return st > 0.45 ? rnd() < 0.8 : rnd() < 0.25;
  }

  /* ---------- scheduler ---------- */
  function tickRoom(r, now) {
    const h = r.hand;
    /* presence: a player who stops polling is packed and stands up */
    for (const s of r.seats) if (s && s.kind === 'human' && now - s.ts > 25000) s.leaving = true;
    if (r.phase === 'play' && h && !h.over) {
      for (const [i, p] of h.players) if (p.human && !p.folded) { const s = r.seats[i]; if (s && s.kind === 'human' && s.leaving) pack(r, i, 'left'); }
      if (h.over) return;
      if (h.side) {
        if (now >= h.side.endsAt) { const to = h.players.get(h.side.to); resolveSide(r, to.human ? false : botAcceptSide(r)); }
        return;
      }
      if (h.pot >= r.boot * 120 || h.turns >= 48) {                     // pot limit: the hand goes to a show between everyone left
        let best = -1, bi = -1; for (const i of activeIdx(h)) { const rk = G4.rankOf(r.game, h.players.get(i).cards); if (bi < 0 || cmp(r.game, rk, best) > 0) { best = rk; bi = i; } }
        say(r, 'Pot limit reached — show!'); return endHand(r, bi, true);
      }
      const t = h.players.get(h.turn);
      if (!t || t.folded) { h.turn = nextActive(h, h.turn < 0 ? 0 : h.turn); h.turnEnds = now + ms(TURN); return; }
      if (!t.human) { if (now >= h.botAt) botMove(r); return; }
      if (now >= h.turnEnds) { const s = r.seats[h.turn]; if (s && s.kind === 'human') { s.afk = (s.afk || 0) + 1; if (s.afk >= 2) s.leaving = true; } pack(r, h.turn, 'timed out'); }
      return;
    }
    if (r.phase === 'result') { if (now >= r.endsAt) { r.hand = null; r.phase = 'wait'; r.endsAt = now + ms(1200); reseat(r); } return; }
    if (r.phase === 'wait' || r.phase === 'count') {
      reseat(r);
      const hum = humansIn(r).filter(s => !s.leaving).length;
      if (!hum) { if (now - r.created > 60000 && r.queue.length === 0) rooms.delete(r.id); return; }
      if (r.phase === 'wait') { if (now >= r.endsAt && r.seats.filter(Boolean).length >= 2) { r.phase = 'count'; r.endsAt = now + ms(4200); } return; }
      if (now >= r.endsAt) { if (maintenanceOn()) { r.phase = 'wait'; r.endsAt = now + 2000; return; } startHand(r); }
    }
  }
  setInterval(() => { const now = Date.now(); for (const r of [...rooms.values()]) { try { tickRoom(r, now); } catch (e) { console.error('patti tick', e); } } }, 250).unref();

  /* ---------- views ---------- */
  function stateFor(r, u) {
    const now = Date.now(), mi = seatIdx(r, u.id), h = r.hand, queued = r.queue.some(q => q.userId === u.id);
    if (mi >= 0) { r.seats[mi].ts = now; }
    else { const q = r.queue.find(q => q.userId === u.id); if (q) q.ts = now; }
    const over = r.phase === 'result';
    const seats = r.seats.map((s, i) => {
      if (!s) return null;
      const p = h && h.players.get(i);
      const o = { i, bot: s.kind === 'bot', name: s.name, av: s.av, level: s.level, me: i === mi, inHand: !!p && !h.over || (!!p && over), sitOut: !!s.sitOut, leaving: !!s.leaving };
      if (p) {
        o.folded = p.folded; o.seen = p.seen; o.paid = p.paid;
        if (!p.folded) o.cards = (i === mi && (p.seen || over)) ? p.cards : (over && r.last && r.last.hands && r.last.hands[i]) ? r.last.hands[i].cards : [null, null, null];
        if (o.cards && o.cards[0] && over) o.cat = (r.last.hands[i] && r.last.hands[i].cat) || (i === mi ? catName(G4.rankOf(r.game, p.cards)) : undefined);
        else if (i === mi && p.seen && !p.folded) o.cat = catName(G4.rankOf(r.game, p.cards));
      }
      return o;
    });
    const out = { room: r.id, game: r.game, title: TITLE[r.game], boot: r.boot, phase: r.phase, endsAt: r.endsAt, now, mySeat: mi, queued, balance: user(u.id).balance,
      seats, dealer: r.dealer, pot: h ? h.pot : 0, stake: h ? h.stake : r.boot, maxStake: maxStake(r), log: r.log.slice(-7).map(x => x.msg), history: r.history.slice(0, 8),
      humans: humansIn(r).length, bots: botsIn(r).length, no: r.no, rake: RAKE };
    if (h && !h.over) { out.turn = h.turn; out.turnEnds = h.turnEnds; if (h.side) out.side = { from: h.side.from, to: h.side.to, endsAt: h.side.endsAt, fromName: h.players.get(h.side.from)?.name, toName: h.players.get(h.side.to)?.name }; }
    if (r.last && (over || r.phase === 'wait' || r.phase === 'count')) out.last = { no: r.last.no, winner: r.last.winner, winnerName: r.last.winnerName, winnerBot: r.last.winnerBot, pot: r.last.pot, prize: r.last.prize, rake: r.last.rake, show: r.last.show, me: mi >= 0 && r.last.per[mi] ? r.last.per[mi] : null };
    if (h && !h.over && mi >= 0) {
      const p = h.players.get(mi);
      if (p && !p.folded) {
        const myTurn = h.turn === mi && !h.side, act = activeIdx(h).length;
        const bal = out.balance, cc = chaalCost(r, h, p), rc = raiseCost(r, h, p);
        const prev = prevActive(h, mi), pp = h.players.get(prev);
        out.my = { inHand: true, seen: p.seen, myTurn, cost: cc, raiseCost: rc, raiseTo: raiseStake(r, h), canSee: !p.seen,
          canChaal: myTurn && bal >= cc, canRaise: myTurn && canRaise(r, h) && bal >= rc, canShow: myTurn && act === 2 && bal >= cc,
          canSide: myTurn && act >= 3 && p.seen && !!pp && pp.seen && bal >= cc, sideTo: pp ? pp.name : '', canPack: true };
        if (h.side && h.side.to === mi) out.my.sideAsk = { from: h.players.get(h.side.from).name, endsAt: h.side.endsAt };
      } else if (p) out.my = { inHand: false, packed: true };
    }
    if (mi >= 0 && r.seats[mi].sitOut) out.sitOut = true;
    return out;
  }

  /* ---------- routes ---------- */
  const playerOnly = req => { if (req.user.role !== 'player') fail('Use a separate player account to play.'); };
  const pick = (req, res, next) => { const r = rooms.get(req.params.room); if (!r) return res.status(404).json({ error: 'This table has closed. Join again.', code: 'closed' }); req.room = r; next(); };

  app.post('/api/tp/join', auth, mutation('tpjoin', req => {
    playerOnly(req); const u = req.user, game = req.body.game, boot = req.body.boot;
    if (!MODES.includes(game)) fail('Unknown table game.');
    if (!BOOTS.includes(boot)) fail('Choose a boot of ' + BOOTS.join(', ') + ' VC.');
    if (app.locals.mustDeposit && app.locals.mustDeposit(u.id)) throw app.locals.depositError();
    if (maintenanceOn()) fail('New rounds are paused for maintenance.', 503);
    const cur = where.get(u.id);
    if (cur && rooms.get(cur.id)) { const r = cur; if (r.game === game && r.boot === boot) return { room: r.id }; if (seatIdx(r, u.id) >= 0 && r.hand && r.hand.players.get(seatIdx(r, u.id)) && !r.hand.players.get(seatIdx(r, u.id)).folded && !r.hand.over) fail('Finish or pack your hand at the other table first.', 409); leave(r, u.id); }
    if (user(u.id).balance < boot) fail('You need at least ' + boot + ' VC for this boot.');
    let r = [...rooms.values()].find(x => x.game === game && x.boot === boot && humansIn(x).length + x.queue.length < SEATS);
    if (!r) r = newRoom(game, boot);
    const now = Date.now();
    if (r.seats.some(s => !s)) { const i = r.seats.findIndex(s => !s); r.seats[i] = { kind: 'human', userId: u.id, ...info(u), ts: now, afk: 0 }; if (r.phase !== 'play') reseat(r); }
    else r.queue.push({ userId: u.id, info: info(u), ts: now });
    where.set(u.id, r);
    return { room: r.id };
  }));
  function leave(r, uid) {
    const i = seatIdx(r, uid); where.delete(uid);
    r.queue = r.queue.filter(q => q.userId !== uid);
    if (i < 0) return { left: true };
    const h = r.hand;
    if (h && !h.over && h.players.has(i)) { const p = h.players.get(i); if (!p.folded) pack(r, i, 'left'); r.seats[i].leaving = true; return { left: true }; }
    r.seats[i] = null; if (r.phase !== 'play') reseat(r); return { left: true };
  }
  app.get('/api/tp/:room', auth, pick, (req, res) => { res.json(stateFor(req.room, req.user)); });
  app.post('/api/tp/:room/leave', auth, pick, mutation('tpleave', req => { playerOnly(req); leave(req.room, req.user.id); return { ok: true, balance: user(req.user.id).balance }; }));
  app.post('/api/tp/:room/act', auth, pick, mutation('tpact', req => {
    playerOnly(req); const r = req.room, u = req.user, a = req.body.action, h = r.hand, mi = seatIdx(r, u.id);
    if (mi < 0) fail('You are not seated at this table.', 409);
    if (!h || h.over || r.phase !== 'play') fail('No hand is being played right now.', 409);
    const p = h.players.get(mi); if (!p || p.folded) fail('You are not in this hand.', 409);
    const seat = r.seats[mi]; seat.afk = 0;
    if (a === 'see') { if (!p.seen) { p.seen = true; say(r, p.name + ' looked at the cards'); } return { ok: true, balance: user(u.id).balance }; }
    if (a === 'pack') { if (h.side && h.side.to === mi) { resolveSide(r, false); } pack(r, mi); return { ok: true, balance: user(u.id).balance }; }
    if (a === 'accept' || a === 'decline') {
      if (!h.side || h.side.to !== mi) fail('Nobody asked you for a side show.', 409);
      resolveSide(r, a === 'accept'); return { ok: true, balance: user(u.id).balance };
    }
    if (h.side) fail('A side show is being decided.', 409);
    if (h.turn !== mi) fail('It is not your turn.', 409);
    if (a === 'chaal') doChaal(r, mi, false);
    else if (a === 'raise') { if (!canRaise(r, h)) fail('The stake is already at the table limit.', 409); doChaal(r, mi, true); }
    else if (a === 'show') { if (activeIdx(h).length !== 2) fail('Show is only allowed when two players are left.', 409); doShow(r, mi); }
    else if (a === 'side') { if (!doSide(r, mi)) fail('Side show needs 3+ players, and you and the player before you must have seen your cards.', 409); }
    else fail('Invalid action.');
    return { ok: true, balance: user(u.id).balance };
  }));
  app.locals.tp = { rooms, tickRoom, where, BOOTS, MODES };
};
module.exports.BOOTS = BOOTS;
