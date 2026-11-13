# Small-group pilot checklist

## Before inviting players

- [ ] Hosting provider explicitly permits this virtual-coin game backend.
- [ ] Node/npm/native SQLite dependency installation succeeds on the hosting plan.
- [ ] A public HTTPS domain serves the game and `/api/health` without platform authentication.
- [ ] `PUBLIC_URL` matches the domain; cookies are Secure in production.
- [ ] Proxy/IP handling is configured correctly; no unrestricted trust in user-supplied forwarding headers.
- [ ] Database is on persistent private storage, outside `public/`.
- [ ] Administrator has a strong unique password; credentials are not shared with players.
- [ ] Separate player signup starts at exactly 2,000 coins.
- [ ] A player request to an admin endpoint returns 403.
- [ ] An admin grant adds the amount exactly once and creates audit/ledger records.
- [ ] Maintenance pauses new rounds but allows active rounds to finish.
- [ ] Suspension prevents sign-in and invalidates existing sessions.
- [ ] A database backup and restore have been tested.
- [ ] A server restart preserves accounts, balances, free spins and active rounds.
- [ ] Server clock is synchronized, with sufficient disk space and logs monitored.
- [ ] HTTPS loads from mobile data as well as Wi-Fi.

## Android acceptance

- [ ] APK installs and launches on each supported test phone.
- [ ] Existing demo installation updates without signing conflicts.
- [ ] The hosting address is accepted by the APK setup health check.
- [ ] Phone/password signup and sign-in work in Android System WebView.
- [ ] Touch targets, text, keyboard and safe-area insets work in portrait and landscape.
- [ ] All seven games complete rounds; no controls are clipped.
- [ ] Sound activates only after a user gesture and pauses with the app.
- [ ] Android Back closes dialogs, handles active rounds and offers server settings from the lobby.
- [ ] Closing/reopening restores the session and unfinished rounds.
- [ ] Losing connectivity after a bet does not charge it twice when recovered.
- [ ] Switching to another app during a flight does not pause the server-side crash clock.
- [ ] Low-balance behavior explains that only the admin can grant extra coins.

## Player communication

- Start with a small invited test group even though registration is open.
- Explain that phone numbers are unverified; use only a number the tester controls.
- Tell players there is no money, withdrawal, purchase or transfer functionality.
- Explain returns versus profit, and that displayed flight time can lag the server.
- Collect issues with phone model, Android/WebView version, time, game, round ID, expected behavior, actual behavior and screenshot. Never ask testers to send passwords.
- Clearly disclose that this is a pilot and losses are virtual, not financial.
- Stop new rounds if balances diverge from the ledger or a security issue is suspected.
- Do not publicly market a production-ready service until device, deployment, security, recovery and load testing are complete.

## Outstanding before wider launch

Phone verification and secure recovery; admin MFA; stronger registration abuse controls; documented privacy/retention/deletion procedures; automated monitoring/backups/restore drills; persistent/distributed rate limits as appropriate; concurrency/load tests; independent security review; game-math and statistical checks; deployment-specific provider/legal/platform review; owner-controlled release signing and update process.
