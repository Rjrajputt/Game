VELVET ROYALE - UPDATE v14   (landscape lobby, 8 new games, Refer & Earn, APK v8)
===================================================================================

WHAT IS NEW
 1. LANDSCAPE LOBBY. Hold the phone sideways and the lobby looks like a game hall: wallet bar (ADD / Withdraw) on top,
    category buttons on the left, a featured tile, two rows of games that scroll sideways, and a bottom strip with
    Refer & Earn, Rewards, Service, Activity, Fair Play, Member and ADD CASH. Upright phones and computers keep the old
    lobby. Sign-in is two columns when sideways.
 2. EIGHT NEW ORIGINAL GAMES (32 in the lobby): Teen Patti Classic, Muflis Patti, Joker Patti, Red vs Black,
    Card War, Jhandi Munda, Royal Derby, Rally Wheel. Minimum bet 10 VC, server-controlled like every other game.
    Return to player: Patti games 96.0%, Red vs Black 96%, Card War 97.1%, Jhandi Munda 95.1%, Derby and Rally 96%.
    Ties return the bet. The (?) button of each game shows the rules and return.
 3. REFER & EARN replaces the word "Agent" everywhere (page, menu, nav, admin tab). The commission rules did not change.
 4. APK v8 (Velvet-Royale-v8.apk): opens sideways. Same signing key as v6/v7, so it installs over them.
    The web update works without it, but players only get the landscape lock with the new APK.

NOT INCLUDED (on purpose)
 Copies or "templates" of other companies' games (Gate of Olympus, Zeus, etc.) and Wingo-style colour prediction.

INSTALL
 1. Back up the "data" folder (and data/secret.key).
 2. Stop the server.
 3. Extract this zip over the main folder. Do NOT overwrite or delete:
    data/  package.json  admin-setup.json  hosting.json  node_modules/
    NEW FILE THAT MUST BE NEXT TO server.js: games4.js.  (games3.js, trust.js and tools/ from v13 must already be there.)
 4. Start the server again. A restart changes the temporary tunnel address; the app finds it by itself.
 5. Page links were bumped to ?v=15 so phones load the new files.

FILES CHANGED OR NEW
 games4.js (new), games2.js, trust.js, wallet.js, tools/gen-rtp.js, tests/games4.js, tests/games4-ui.cjs,
 public/index.html, client.js, pages.js, music.js, style.css, admin.js, admin.html, arcade2.js, arcade4.js (new),
 lobby-l.js (new), info.js, rtp-data.js, art/tile-* and banner-* for the 8 new games, art/lobby-bg.jpg, art/refer-banner.jpg.
