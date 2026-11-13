# Changelog (recent)

## v51
- The game is now called **Sitara Royale** (was Velvet Royale): app name, new star icon and logo, login and loading screens, lobby, footer, Download page, admin panel, e-mails/SMS texts, share texts, Urdu text. The Android package ID, cookie and saved-data names stay the same on purpose, so the new app installs over the old one and nobody loses their login. Live blackjack is now "Sitara Blackjack"; studio name "Sitara Studios".
- Game withdrawal accounts and commission withdrawal accounts are now two separate lists (3 each). Linking an account in one list no longer shows in the other; the same number may be used in both. Accounts linked before this update stay in the game list; the commission list starts empty. Admin player view labels each account [GAME] or [COMMISSION].
- Wallet (Deposit / Withdraw), Withdraw Details and the seller pages are locked upright in the app (the app now really forces portrait on these pages instead of following the phone's sensor). App v20.
- The download file on the server is `downloads/Sitara-Royale.apk` (the old name `Velvet-Royale.apk` still works as a fallback).
- New test `tests/v51.js` (19 checks).

## v50
- No more waiting period for a newly linked payout account: players can withdraw straight away (the admin setting was removed; an old stored value is ignored). Withdrawals are still refused when the admin froze or held the account.
- The web game is closed for good. Only the Android app (v19) can open the game, its pictures and its wallet/game API. Browsers get the Download page; player logins from a browser are refused. The owner's admin panel (`/admin`) stays reachable because it is how the game is run. How it works: the app adds a secret token (`app-key.txt` on the server, same value compiled into the APK) to its User-Agent; `appgate.js` checks it. `app-key.txt` is secret and is NOT in the GitHub repo: create it (20+ random characters) or set `APP_KEY`. Without it nobody can open the game. Tests use `ALLOW_BROWSER=1`.
- Speed: client scripts and style sheets are minified (`node tools/minify.js`, uses esbuild on the developer machine only, output in `public/min`, used only while it matches the source), brotli (level 11/10) for the bundle and style sheets (JS 150 -> 125 KB, CSS 65 -> 51 KB on the wire), 7-day cache for versioned files, SQLite tuned (synchronous NORMAL, bigger cache, memory temp store, memory-mapped reads).
- New test `tests/v50.js` (36 checks); `tests/v10.js` updated.

## v49
- Commission withdrawal no longer asks for a transaction password. Linking a payout account (Bank Accounts) no longer needs it either; game-money withdrawals still do.
- Commission "Withdraw Details" page is simple: commission collected, an amount box, a WITHDRAW button and the withdraw method. No yellow card, no price chips. The button is green at 1,000 or more and a locked gray button below that (any amount 1,000-10,000).
- Deposit page: price tiles are small, 3 per row; the Official Chips Seller button is small.
- Urdu (اردو) language. Players pick it in Settings (Profile menu > Settings) or with the language button on the login screen. The choice is saved on the phone (localStorage `velvet-lang`). Everything on screen is translated at runtime (`public/i18n.js` + `public/i18n-ur.js`, ~1,850 phrases) including toasts, placeholders, canvas text and server error messages. The admin panel stays English.
- New test `tests/v49.js`.

## v48
- Wallet is vertical, one screen, no bottom bar: Deposit shows only chip prices (display only) and a small Official Chips Seller button; the amount / transaction-ID deposit form is gone from the app. Withdraw shows balance, amounts, transaction password and the Withdraw Method list.
- Records: none on the Deposit page; Withdraw and Withdraw Details each have a "records" button with their own list (game withdrawals / commission withdrawals). The Records menu has separate Withdrawals and Commission tabs.
- Refer & Earn: every tab fits the screen sideways, pictures on every tab, Withdraw button in the top-right corner, white "Commission in your account" box on the Commission tab only.
- Bottom navigation (Home / Wallet / Refer / Check-in / Profile) is hidden on every page while the phone is upright.

## v47
- Refer & Earn is horizontal again with a right-hand tab rail. Admin: owner can delete a player's Refer & Earn account (frees the verified number; optional: detach invited players, clear commission). Shorter WhatsApp and invite messages.

## v46b
- Chips Store tab only for appointed sellers; commission withdrawal without transaction password; owner WhatsApp as Official seller; manual USDT checking; admin needs-attention strip, search, help, activity log. Android v18: `VelvetNative.openUrl`.

## v46
- Staff accounts and permissions, USDT TRC20 seller purchases, send chips by ID, Cash records, Official Chips Seller page, admin visual refresh.

## v45
- Phone OTP gate, Refer & Earn redesign, bet-only two-level commission, new withdrawal limits, admin hold / freeze / pause.
