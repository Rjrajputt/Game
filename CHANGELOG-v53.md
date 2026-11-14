## v53
- **Chips Store** (Refer & Earn → Chips Store, sellers only) redesigned to match the reference screen: My Chips balance with Send, Records and Rules buttons, a "10% extra chips" line and four chip-pile packs (Rs5,000 / 10,000 / 20,000 / 50,000). Tapping a pack opens a USDT quote, then the pay-and-submit-TXID pop-up. Send, Records and Rules open as pop-ups on the same screen.
- **Referral attribution fixed**: opening an invite link (`/r/ID`, `/download?ref=ID`, `/app.apk?ref=ID`) remembers the visitor's network address for 7 days. The first new account (register or quick play) made from that address without a typed code becomes that player's Level 1 referral. One click attaches one player; a typed code always wins. No new APK is needed.
- **Team count** under the player's name on the Commission tab (person icon + number); the count is now the real total, not capped at 300.
- Download page no longer asks friends to type the ID; it explains they are added automatically.
- Test: `node tests/v53.js` (15 checks).
