# Velvet Royale

A virtual-coin ("VC") card, slot and arcade game platform: a Node.js server with a SQLite database, a browser/phone web client, a browser admin panel, and an Android wrapper app.
Currency rule: **1 VC = Rs 1**. Players buy chips from official chips sellers; withdrawals are handled **manually** by the owner (nothing is paid automatically).

> 18+ only. Original game art and rules; no third-party game assets are redistributed unmodified (see `ASSET-LICENSES.md`).

## What is in here

| Path | What it is |
|---|---|
| `server.js`, `index.js` | Express server, accounts, rounds, admin routes, static files |
| `store.js`, `engine.js`, `games2-4.js`, `tables.js`, `pattitable.js`, `jackpot.js` | Database and game engines (slots, tables, arcade) |
| `wallet.js` | Withdrawals, payout accounts, limits, commission withdrawal |
| `referral.js` | Phone OTP, Refer & Earn account, two-level bet commission, holds / freezes / pause, owner deletes a Refer & Earn account |
| `sellers.js` | Chips sellers, USDT (TRC20) purchase orders (checked by hand), send chips by ID, cash records |
| `staff.js` | Staff accounts with limited permissions, owner "needs attention" counters |
| `safety.js`, `support.js`, `promo.js`, `extras.js`, `trust.js`, `mailer.js` | Protection tools, support chat, promotions, backups/reports, fairness page, email |
| `public/` | Web client (`client.js`, `pages.js`, `seller-ui.js`, `promo-ui.js`, `slots.js`, ...) and admin panel (`admin.html`, `admin*.js`, `admin.css`) |
| `android/` | Android wrapper source (`build-apk.sh`) with a native bridge: WhatsApp links, portrait lock |
| `tools/` | Art generators, RTP simulators, deploy helpers |
| `tests/` | Automated tests |
| `docs/` | Older notes and checklists |

## Run it

```bash
npm install --omit=dev
node manage.js admin +923000000001 "ChooseAStrongPassword"   # creates the owner account
PORT=3000 node server.js
```

Open `http://localhost:3000` for the game and `http://localhost:3000/admin` for the owner/staff panel.

Useful environment variables: `PORT`, `DB_PATH` (SQLite file), `PUBLIC_URL`, `NO_BACKUP=1`, `TRUST_PROXY=1` (behind a proxy), `ALLOW_PHONE_SIGNUP=1`, `REQUIRE_DEPOSIT=0`, `API_RATE_LIMIT`.
Never commit `admin-setup.json`, `hosting.json`, `pointer-private.pem`, keystores or database files (they are in `.gitignore`).

## Game art

Most pictures are generated: `python3 tools/build-art.py` (needs Pillow) writes `public/art/*.jpg`.
Crowns of Kemet and Rock Climber use licensed Unity packages that are **not** in this repository; their pictures are already in `public/art`. To regenerate them, extract the packages into `assets-src/unity/` and run `tools/build-art-unity.py`.

## Tests

```bash
node tests/integration.js   # accounts, admin isolation, games, ledger
node tests/v28.js && node tests/v34.js
node tests/v45.js           # OTP, Refer & Earn, bet commission, holds, limits
node tests/v46.js           # staff roles, chips sellers, cash records
node tests/v47.js           # owner deletes a Refer & Earn account, number reusable
```

## Features by area

**Players**: 36+ games, wallet, wager rule, levels, daily rewards, support chat, records (Cash, Bets, Profit/Loss, Deposits, Withdrawals, Commission, Transactions).
**Wallet pages** (vertical, one screen): Deposit shows the chip prices and the Official Chips Seller list (players recharge by chatting with a seller on WhatsApp); Withdraw to Easypaisa / JazzCash / bank with a transaction password. Amounts 100 / 300 / 500 / 1,000 / 2,000 / 5,000 / 10,000 / 50,000 VC, 3 a day.
**Refer & Earn** (sideways): phone OTP, commission only on bets (Level 1 0.18%, Level 2 0.06%), commission withdrawal 1,000–10,000 VC, 5 a day, no transaction password. Tabs: How To Earn, Commission, Ranking, Members, Templates (+ Chips Store for sellers only).
**Owner tools**: hold any withdrawal (private reason), freeze one player, pause all withdrawals, delete a player's Refer & Earn account (frees the verified number).
**Chips sellers**: the owner appoints sellers (Admin → Sellers & USDT). Only sellers see the Chips Store tab. A seller buys stock with USDT (TRC20) at the owner's rate with a bonus; the owner checks the payment and approves. Sellers send chips to a player ID. The owner's own WhatsApp is listed first as "Velvet Royale Official".
**Admin panel**: dashboard with "needs attention" counters, player search, wallet requests, support inbox, Refer & Earn settings, sellers & USDT settings, safety tools, backups, activity log.
**Staff accounts**: helpers get only the permissions the owner ticks; they cannot change settings, grant VC, reset passwords, open backups or create staff; every action is logged with their name.

## Android app

`android/` contains the wrapper (full-screen WebView, saved server address, download-once art, `VelvetNative` bridge: `share`, `openUrl` for WhatsApp / Telegram / browser links, `orientation('portrait'|'landscape'|'free')`).
Build with the Android SDK build-tools and a keystore you create yourself: `ANDROID_JAR=... BUILD_TOOLS=... KEYSTORE=... KEY_ALIAS=... KEYSTORE_PASSWORD=... bash android/build-apk.sh`.

## Deploying on a small Node host

Upload the files (without `node_modules`), run `npm install --omit=dev`, start with `node index.js`, set the environment variables above. Updates are shipped as zips that overwrite the files, followed by a restart; the database is kept.
