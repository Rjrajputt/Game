## v53
- **Chips Store** (Refer & Earn → Chips Store, sellers only) redesigned to match the reference screen: My Chips balance with Send, Records and Rules buttons, a "10% extra chips" line and four chip-pile packs (Rs5,000 / 10,000 / 20,000 / 50,000). Tapping a pack opens a USDT quote, then the pay-and-submit-TXID pop-up. Send, Records and Rules open as pop-ups on the same screen.
- **Referral attribution fixed**: opening an invite link (`/r/ID`, `/download?ref=ID`, `/app.apk?ref=ID`) remembers the visitor's network address for 7 days. The first new account (register or quick play) made from that address without a typed code becomes that player's Level 1 referral. One click attaches one player; a typed code always wins. No new APK is needed.
- **Team count** under the player's name on the Commission tab (person icon + number); the count is now the real total, not capped at 300.
- Download page no longer asks friends to type the ID; it explains they are added automatically.
- Test: `node tests/v53.js` (15 checks).

## v54
- Phone and e-mail binding removed from the player side: no Phone/Email BIND rows in the profile, no e-mail sign-up tab or "forgot password" link, Refer & Earn opens by itself (no SMS step), commission withdrawal needs no phone. Set `REQUIRE_BINDING=1` to bring the old checks back.
- Crowns of Kemet: new tile, banner, background and symbols. Rock Climber hidden from the lobby until its symbol pictures are made.
- Test: `node tests/v54.js`.

## v60
- Automatic daily record to Google Sheets (sheets.js, Apps Script webhook, admin Tools card).
- New download page (one picture, fits any screen); appgate allows /art/dl-page.jpg for browsers.
- Seller can send chips to own account; new Send-chips window and confirm popup.

## Update 63 (v62 build)
- Removed games: Lucky Dice, Fortune Wheel, Hi-Lo Cards (server, client, music, admin lists, RTP page, tests).
- Slots: bonus wheel after free spins removed (only Thunder Buffalo's Lucky Spin wheel stays). FREE reels in a row: 3/4/5 = 5/10/15 free spins on every slot incl. Buffalo; retrigger inside free spins is very rare. Reel weights re-tuned (RTP about 88-89% base+free, unchanged); rtp-data.js regenerated. Pop-ups always fit the screen.
- Scratch cards now come from recharges (approved deposit or chips sent by a seller): 100=2, 300=4, 500=6, 1000=10, 2000=16, 5000=30, 10000=50 cards. Level-up packs stopped (cards already held stay). Scratch window smaller, nothing overlaps.
- Weekly / Monthly cards: real money only; BUY shows "no payment method available, JazzCash and EasyPaisa later"; server refuses VC purchases; running VC-bought cards removed once and the unused part of the price refunded (ledger kind card_refund).
- VIP gifts: one state per gift (locked / counting down / play to earn / collect). Reward = 0.5% / 0.6% / 0.8% of own bets since last collect (daily / weekly / monthly), capped by VIP level; collect again after 24 h / 7 d / 30 d.
- Download-once: a ledger on the phone (localStorage velvet-dl2) remembers a game's pictures are stored; failed pictures retried at most once a day.
- Landscape lobby: big tile is now a 5-slide slider (swipe, dots, auto-advance); edit SLIDES at the top of lobby-l.js to swap a game for an ad. (Old timer never ran because the lobby is position:fixed.)
- Support: new "Talk to an agent" topic with calming "an agent will be here shortly" messages; Quick answers (FAQ) on the support page. Replies come from the admin/staff inbox as before.
- Portrait status line wraps instead of being cut off.
- Download page: "36+ games" changed to "35 games" (picture and text). APK v24 (versionCode 27) bundled in downloads/Sitara-Royale.apk: native "download each game once" support.

## Update 65 (APK v25)
- **Stuck "Recover your previous request" fixed:** a request whose answer was lost (network drop, app in background) is now replayed automatically with the same id before the next bet, when the phone is back online, and every 15 s. No bet is ever played twice. The recover button was hidden while inside a game; it is no longer needed. Slot loop can no longer freeze the screen after an error.
- **VIP gifts:** VIP 1 = 5 / 10 / 15 VC (daily / weekly / monthly), rising with every level (daily 5,10,15,25,40,60,90,130,200,300; weekly 10,20,40,60,100,160,250,400,650,1000; monthly 15,50,100,200,300,500,800,1300,2200,3500). Fixed amounts, no bets needed. Collect again after 24 h / 7 d / 30 d.
- **Portrait rewards window** now has buttons for VIP Gift, Free Bonus, Scratch and Cards (before, portrait players could not open them at all).
- Golden Scratch title fits on narrow screens.
- APK launcher icon: Sitara star (from mark.svg).


## Update 66 (APK v26)
- **App icon:** the new crown + star + chips artwork (all five Android sizes).
- **Scratch cards:** every VIP level you reach gives **30 cards** (levels already reached are paid once, automatically). One card can be scratched per day. Recharges still give extra cards: approved deposits, chips from a seller (also a seller sending to their own account) and admin grants (100 = 2 … 10,000 = 50).
- **Scratch window:** compact fixed size on every landscape phone (fits 320-px-high screens), width-based in portrait.
- **VIP gifts open on fixed days (Pakistan time):** daily every day, weekly every **Friday**, monthly on the **1st**. A gift can only be collected on its day, once; other days the button says "OPENS IN …" with a countdown, and after collecting it says "COLLECTED". Days can be changed with the settings `vip_week_day` (0 = Sunday … 6) and `vip_month_day` (1–28).
- **Teen Patti / Muflis / Joker Patti on portrait phones:** new tall-table layout (seats no longer cut off, status text readable, no overlapping log).
- Earlier in this release line: stuck-request auto-recovery, portrait Rewards quick row, VIP gift amounts (5/10/15 at VIP 1, growing per level).

## Update 67 (server only, no new APK needed)
- **Chips Store pay window:** payment method tiles (USDT active; JazzCash and Easypaisa shown as "Coming soon").
- **Payment screenshot:** the seller adds a photo of the payment (shrunk to ~200 KB on the phone, stored privately, only the owner can open it). A screenshot alone is enough; the TXID is now optional ("I have the TXID instead"). A pasted Tronscan link also works. Pasting the wallet address gets a clear message. The same screenshot cannot be used for two orders.
- **Owner panel (Sellers → Seller purchases):** each order shows a screenshot thumbnail (tap to open full size) beside the TXID.
- **WhatsApp help:** "Need help? Send it on WhatsApp" opens the owner's WhatsApp with the order details typed in.
