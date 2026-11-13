# Sitara Royale v23 — what changed

## Loading screen (Android app v12)
- Shows the WHOLE door and dragon (fitted to any screen), never cropped.
- Blocks every touch while it is showing, so nothing behind it can be used.
- Install `Velvet-Royale-v12.apk` over your current app (same signature, nothing is lost).

## The 16 items
1. LIVE / NEW / HOT badges now follow one rule (`badges.js`). LIVE only for shared tables.
2. Slot pay table: top symbols first, zebra rows, example using your bet.
3. Faster: gzip for the client files, art cached for 3 days, art lazy-loaded.
4. Last-spins pills on every slot.
5. Separate sound-effects and music volume sliders (Settings).
6. Each slot's hero character pops up and cheers on a win.
7. Coin shower on every win (bigger for bigger wins).
8. Reel anticipation glow, sound and screen shake when 2 FREE symbols are showing.
9. Free spins banner per theme with a running win counter.
10. Provably fair slots (Rules > Fair, and Member > Provably Fair). Slots only, honestly.
11. Daily check-in streak (Free Bonus): 5, 8, 12, 18, 25, 40, 80 VC. Promo wagering rule applies.
12. Leaderboard (Member > Leaderboard): today, 7 days, 30 days; all games or slots. No automatic prize.
13. Admin > Tools: promo codes, profit and loss by day and game, per-game off switch and max bet.
14. New slot: Pharaoh's Treasure (Egypt). Pirate, Ocean and Candy are next (images are generated each turn).
15. Automatic daily database backup, last 7 kept, download from Admin > Tools.
16. Admin health card: uptime, database size, memory, last backup, maintenance.

## How to install
Stop the server, upload the contents of this zip over your server folder (keep your `data` folder), start again.

## v24 — full screen, faster start, new login window
- **Full screen (APK v13):** system bars hidden everywhere (swipe from the edge to peek), camera cut-out used, no padding around the game, splash fills the screen on wide phones.
- **Faster start:** the 17 scripts are sent as one Brotli-compressed bundle (about 98 KB instead of 17 requests / 343 KB); the bundle is cached by phones for a year (URL carries a hash); the app switches to a new server address without waiting for a health check.
- **New login window:** QUICK PLAY (server creates an ID and password; the phone keeps them and signs in as the same ID every launch), CONTINUE as that ID, and LOGIN with ID or email + password. Email sign-up is still available. Players can see their ID and password in Member → My Login ID.
- New endpoint `POST /api/guest`; `POST /api/login` accepts `id`. Admins cannot sign in by player ID.

## v25 — centered login, profile panel, characters, cleanup
- Login window centered on every screen shape.
- New profile panel (tap your picture/ID in the lobby, or Member → Profile): name with ✎ edit, character picture with Edit, VIP level, ID, password (👁 show / ⧉ copy; shown when this phone knows it), balances, email, LOG OUT.
- 10 character pictures (`public/art/av/1..10.jpg`); `POST /api/profile {avatar:0..10}`; `users.avatar` column added automatically.
- The yellow "My Account" page and the old profile page were removed. Member Center now opens straight to the grid (Profile, Deposit, Withdrawal, records, security, support, settings …).
- The result-history strips (slots, plinko, crash, wheel, roulette, dragon tiger / 7 up-down) are removed.

## v26 — bind phone and email
- Profile card has Phone and Email rows, each with a BIND button (CHANGE for phone, VERIFY for an unverified email account).
- Email: a 6-digit code is e-mailed (same sender and rules as sign-up verification); the correct code links the email. Quick-play accounts become email accounts (same password also works with the email; Forgot password works).
- Phone: saved as "not verified" until SMS verification is added later (`users.mobile`, `users.mobile_verified`).
- API: `POST /api/bind/email/send`, `/api/bind/email/confirm`, `/api/bind/phone`; `/api/promo/summary` adds `emailState`, `mobile`, `mobileVerified`.

## v27 (APK v14) — Daily Check-in, one ID per phone, fast start
- Free Bonus now shows only the tasks / 100 VC. Daily Check-in + Promo Code live in a new "Daily Check-in" window (bottom nav "Check-in", drawer, landscape lobby).
- Member Center and My Rewards pages removed. Everything they held is in the side drawer (Profile, Daily Check-in, Free Bonus, VIP Gift, Scratch Cards, Weekly/Monthly, Profit And Loss, Deposit/Withdrawal Record, Leaderboard, Provably Fair...). Commission withdrawal stays in Refer & Earn.
- One account per phone: the app sends a secret device id (Android: hash of ANDROID_ID, survives reinstall; browser: random id in storage). Server stores only a hash in table `devices`.
  - Quick Play from a phone that already has an account returns the SAME account (no new ID, no new bonus).
  - Registering a second account from the same phone is refused (409).
  - On start the app signs the phone's own account in automatically (works even when the tunnel address changed). If the player logged out, a CONTINUE button shows the ID.
  - Free a phone link (e.g. player sold the phone): `node manage.js release-device PLAYER-ID`
- Faster start (APK v14): the loading picture stays until the lobby is painted (no blank page); pictures/sounds are cached on the phone; dark background is set before anything loads.

## v27.1 (APK v14.1) — speed + recovery
- Lobby pictures: small copies (`/art/s/NAME.jpg?w=240`, made once by the server in the background into `data/thumbs`, pure JS) instead of the 100 KB originals. Falls back to the full picture if anything fails.
- `guard.js`: if the game has not appeared after 12 s, a "Still loading… RELOAD" bar (with the error text) shows instead of a silent blank page.
- Android: removed the picture cache hook (it could stall loading); splash hides when the lobby is painted (or after 6 s).
- A successful ID + password login now moves the phone's link to that account (lets a player take back an old ID).

## v28 — profile card, passwords, first-deposit rule
- Profile card: two columns in landscape (no scrolling), shows the password for every ID (stored encrypted on the server; "GET MY PASSWORD" makes a new one for old accounts that have none). Profile button removed from the landscape bottom bar.
- First-deposit rule: players whose `can_play` flag is 0 get HTTP 402 `deposit_required` on /api/play and table bets; the app shows the DEPOSIT NOW popup. An approved deposit sets `can_play=1` forever (existing depositors are migrated). Admin grants/bonuses do not unlock play.
- Operator commands: `node manage.js deposit-gate on|off`, `node manage.js allow-play PLAYER-ID`, `node manage.js reset-password PLAYER-ID "new password"` (now works with player IDs).
- tests/v28.js added; other tests set REQUIRE_DEPOSIT=0.

## v29 — compact profile card, small Refer & Earn, download-each-game-once (APK v15)
- Profile card: narrow single column (reference layout), no scrolling in landscape. Password hidden by default with an eye button + copy. GET MY PASSWORD removed (`/api/password/new` deleted): players ask Customer Service; an admin reset (`/api/admin/reset-password` or `node manage.js reset-password ID "pw"`) stores the new password and the card shows it.
- Landscape bottom bar: Refer & Earn only spans under the big featured tile; the other tabs are spaced out.
- Downloads: `GET /api/assets` lists `{path: size-mtime}`. `public/dl.js` wraps `openGame`: on the Android app, if a game's pictures are not on the phone, a small ring with a download icon appears on that game's tile, the files are downloaded (3 at a time, retries), then the game opens. Cached games open instantly. A lobby pack (tiles/banners) downloads once on first start with a small "Preparing games… %" bar. Native side (MainActivity): private `filesDir/vr` cache, `shouldInterceptRequest` for `/art/*`, bridge `missing()` / `download()`. Browsers are unchanged.
- Tests: `tests/v28.js` (19 checks).

## v30 — instant deposits, win windows, simpler login/rules/menu
- `GET /api/pulse` + `public/pulse.js`: the app checks every 2.5 s; an approved deposit shows at once (balance, coin shower, "Deposit received", level-up) instead of waiting for the next game action.
- BIG / MEGA / SUPER WIN window redesigned and shown only in slots, immediately when the reels stop. Removed from arcade, cards and live games.
- Login: 18+ checkbox, email sign-up link/tab and Admin link removed; QUICK PLAY and LOGIN small, side by side.
- Rules: slots show only Payouts / Paylines / Bonuses; the Fair tab, studio/RTP box and "all games are trusted" footer are gone for every game.
- Side menu: only items not already on the home screen.
- No APK change needed (APK v15 loads these files from the server).

## v31 — piggy bank, daily scratch card, jackpots, Lucky Spin, new game looks, home pop-ups

**Login:** QUICK PLAY and LOGIN text are now exactly centred in both buttons (same height).

**Piggy bank (gulak):** a pot icon at the top right of the home screen (next to More in landscape, left of the wallet in portrait). Every promotional bonus (VIP gifts, check-in, free-bonus tasks, scratch prizes, promo codes, weekly/monthly cards) is now stored in the piggy bank instead of going straight to the wallet. 25% of every VC the player wagers is released (`PIGGY_RATE` in `promo.js`). The BONUS window shows stored / ready / locked and a Collect button; collecting credits the wallet and adds the usual wager requirement (`promo_wager`, default 2x). Server: table `piggy`, `GET /api/piggy`, `POST /api/piggy/collect`; `/api/pulse` now also returns `g` (ready) and `k` (locked).

**Scratch card:** one free card every day (Pakistan time, an unused one expires at midnight) plus the existing deposit cards (1 per 2,000 VC deposited, never expire). New canvas scratch-off ticket (3 cells), prize ladder (5 · 10 · 20 · 50 · 100 · 200 · 500 · 2,000 VC), REWARD RULES window, red close button. The prize is chosen by the server on the first scratch and goes to the piggy bank. Prize odds are unchanged (about 26 VC per card on average).

**Progressive jackpots (every slot + Royal Derby):** MINI / MINOR / MAJOR / GRAND pools shared by all players, new `jackpot.js`, `GET /api/jackpots`. Each paid spin feeds 1.2% of the bet into the pools (0.4 / 0.3 / 0.25 / 0.25). Any paid spin can win one pool; chance = `jp_boost` (default 1.5) x bet x share / pool, capped at 1% per spin, so a bigger bet has a bigger chance. A hit pays the whole pool, which restarts from its seed (200 / 1,000 / 5,000 / 25,000, paid by the house). Free spins do not feed or win. Slots show the four pools above the reels with live values; a jackpot win has its own celebration window. Operator tuning: setting `jp_boost` (0 switches wins off). **RTP note:** the jackpot adds up to about +1.8% to the effective return of slots and Royal Derby; the figures in `rtp-data.js` were not recalculated.

**Thunder Buffalo bonus:** a golden bull coin can land on any cell (about 1 in 70). 3 or more bulls open a Lucky Spin wheel: PRIZE x2 / x3 / x5 / x10 of the bet, FREE 5 / 8 / 12 spins, or EXPANDING WILD (8 free spins with the walking wild reel). About 0.12% of spins, about +0.7% RTP. Explained in the Bonuses tab (also lists the jackpot rules for all slots).

**New looks:** Chicken Road (pavement, asphalt, manhole multipliers, top-down traffic, bar with Bet - +, Difficulty, PLAY); Gem Mines (stone tiles, chest ladder, Mines - / +, Next Win / You Win); Royal Derby (six horses, odds cells, your chip, 3-2-1 countdown, last winners, jackpot pools). Original art only.

**Home pop-ups:** after login and every time the player returns to the home screen: first deposit (only if never deposited), daily scratch card, piggy bank, daily check-in, Refer & Earn (max 3 shown, one at a time). Each has a red round close button with a black X; it closes only that showing and comes back next time. They wait while the "Save your login" window or any other window is open.

**Tests:** `tests/v33.js` (jackpot module, bull wheel, daily scratch, piggy release/collect, pulse). `tests/v28.js` and `tests/integration.js` still pass.

## v32 — percent jackpots, rarer buffalo bonus + echo, level scratch cards, recalculated RTP
- **Jackpots pay a percent of the pool:** MINI 20% · MINOR 15% · MAJOR 10% · GRAND 10%. The rest stays in the pool. Seeds 100 / 500 / 2,000 / 10,000. Hit odds are set per spin (`bet × share / (percent × pool)`, max 1%) so payouts equal exactly what the pools take in: jackpots cost the house nothing long-term (1.2% of every paid bet goes in, 1.2% comes out). `jp_boost` default is now 1.
- **Thunder Buffalo bonus is much rarer:** natural trigger 1 in 2,400 spins (was about 1 in 70 bull sightings). Lucky Spin prizes: x5, x8, x10, x20, FREE 8/12/15, Expanding Wild 8. After a natural trigger there is a 25% chance of an ECHO: the bonus returns once, exactly 3–8 spins later (`buf_echo` table). The wheel shows "BONUS ECHO!". Teaser bulls (1–2) still appear on normal spins but never open the wheel.
- **Scratch cards:** 1 daily card + 1 card per level-up (only for levels reached after the first visit). Deposit cards are no longer given (unused old ones still work). Cards never expire (cap 30 unused). Every card pays a VC prize (to wallet, whole VC paid, fraction carried as `dust`) and a BONUS prize (piggy). Prize range 0.1 to max by level: 5/6/8/10/14/20/30/45/70/100. Seven tiers, biggest = max, very rare.
- **Piggy bank now counts tenths of a VC** (one-time x10 migration flagged by setting `piggy_tenths`). API shows decimals; `collect` pays whole VC only.
- **RTP regenerated** (`tools/gen-rtp.js`): buffalo measured separately (wheel EV per trigger + echo), jackpot 1.2% and `withJackpot` figures added.
- Tests: `tests/v32.js`.

## v33 — golden buffalo, bet-based jackpots with locks, level scratch packs
- **Jackpots are now bet-based** (`jackpot.js` rewritten): MINI 50x, MINOR 100x, GRAND 200x the bet (bet 1 = 50/100/200). Only bets of 50 or more can win; below 50 the HUD shows chains and a padlock. Random hit chance gives back 1.2% of the bet (1 in 10,000 / 25,000 / 66,667). Applies to every slot and Royal Derby. The old shared pools and percent payouts are gone (`jp_boost` still scales the odds).
- **Thunder Buffalo:** new golden buffalo tile (`sym-buffalo-gold.jpg`), new FREE and WILD tiles (`sym-buffalo-free2.jpg`, `sym-buffalo-wild2.jpg`, with shine/glow). 3+ golden buffalo (1 in 2,400 spins, plus the echo) open an 8-segment Lucky Spin: JACKPOT x1/x2/x3 (= MINI/MINOR/GRAND, locked below bet 50), FREE 5/10/15 (plain free spins), EXPANDING WILD (8 spins, one full reel walks) and DOUBLE EXPANDING WILD (6 spins, two full reels walk). `bonuses.mode` column (`w1` / `w2` / `plain`) remembers the free-spin type. The three art files are NEW names: copy them into `public/art/` on the server.
- **Scratch cards:** one kind only. Every level-up gives a pack of 30 cards, one card can be scratched per day, cards never expire. No daily or deposit cards any more. Low levels show one prize (CASH or BONUS); from level 4 some cards show both (10% at L4 up to 70% at L10). Seven CASH/BONUS prize steps. New window (card stack, holographic foil, hand hint, prize pedestals).
- RTP regenerated: buffalo 90.3% at bet 50+ (+1.2% jackpots), 89.9% below 50 (no jackpots).
- Tests: `tests/v33.js` replaces v32.js.

## v34 — paytables, JACKPOT tile, full-screen Lucky Spin, paid Expanding Wild
- **Paytables like the reference games.** Every slot now has eight paying symbols (four letters + four pictures; two new letter symbols per game, no new art) with prizes for 3 / 4 / 5 of a kind. BULL style (wolf-type symbol 35 / 80 / 300, top symbol 70 / 170 / 400): Dragon's Vault, Savannah Gold, Tiger's Fortune. CAT style (35 / 80 / 650, top symbol 75 / 175 / 1,250): Thunder Buffalo, Pharaoh's Treasure, Enchanted Forest. Multipliers are of the line stake (bet ÷ 9). Reel weights were solved with `tools/tune.js` (exact calculation) and verified by `tools/gen-rtp.js` (4,000,000 simulated spins per game): all six slots return 89.4 – 90.1% (+1.2% jackpots at bet 50+).
- **FREE symbols** = 5 / 8 / 12 free spins (3 / 4 / 5) in every game. In Thunder Buffalo they give plain free spins only (no wheel, no wild); the old 2×–10× bonus wheel is gone from Thunder Buffalo (Savannah Gold and Pharaoh's Treasure keep it with their walking wild).
- **JACKPOT tile** (`public/art/sym-jackpot.jpg`, one tile for all slots): 3 in a row from reel 1 on a payline = MINOR (50× bet), 4 = MAJOR (100×), 5 = GRAND (200×). MINI is gone. Bet 50+ only (locked below). The server rolls the chance (`jackpot.roll`), the engine lays the tiles on a random payline; 1–2 tease tiles appear now and then at bet 50+, never 3. HUD order MINOR | GRAND | MAJOR. Royal Derby keeps a random hit with the same three tiers.
- **Lucky Spin** opens only on 3+ golden buffalo: full-screen, vibrant, every prize written in its section, a single SPIN button in the centre, no other buttons; the landed prize is played automatically (jackpot window, free spins, or wild rounds). Wheel: MINOR / MAJOR / GRAND, FREE 5 / 10 / 15, EXPANDING WILD, DOUBLE EXPANDING WILD.
- **Expanding Wild** (look of the reference): a tall maroon-and-gold WILD column. 5 rounds; one full reel moves forward one reel per round (reel 5 → 1); Double: reels 4+5 move forward, on the last round one column stays on reel 1 and the other lands on a random reel. **Wild rounds are played with the player's VC** (the spin's bet every round). Not enough VC: the bonus waits exactly where it stopped (saved in `bonuses`, mode `w1`/`w2`); the player can deposit later and carry on. Fixed: the double wild never ran in the live flow in v33 (mode name mismatch).
- Server: `/api/me` bonuses include `mode`; env `API_RATE_LIMIT` (default 900/min) for tests. Tests: `tests/v34.js` (replaces v33.js), `tests/engine.test.js` updated. `index.html` assets `?v=36`.
