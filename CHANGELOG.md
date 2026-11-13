# Changelog (recent)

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
