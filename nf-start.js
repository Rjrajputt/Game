'use strict';
// Container entry point (Northflank / any Docker host).
// 1) makes sure the data folder exists (mount a persistent volume at /data),
// 2) optionally seeds the database from seed/velvet.sqlite on the very first start,
// 3) optionally creates the first administrator from ADMIN_LOGIN + ADMIN_PASSWORD (only if no admin exists yet),
// 4) starts the game on $PORT (default 8080).
const fs = require('node:fs'), path = require('node:path');
process.chdir(__dirname);
process.env.NODE_ENV = process.env.NODE_ENV || 'production';
process.env.PORT = process.env.PORT || '8080';
process.env.TRUST_PROXY = process.env.TRUST_PROXY || '1';
const dataDir = process.env.DATA_DIR || '/data';
process.env.DB_PATH = process.env.DB_PATH || path.join(dataDir, 'velvet.sqlite');
fs.mkdirSync(path.dirname(process.env.DB_PATH), { recursive: true });
try { fs.accessSync(path.dirname(process.env.DB_PATH), fs.constants.W_OK); }
catch { console.error('STARTUP ERROR: ' + path.dirname(process.env.DB_PATH) + ' is not writable. Attach a persistent volume at ' + dataDir + '.'); process.exit(1); }
const seed = path.join(__dirname, 'seed', 'velvet.sqlite');
if (!fs.existsSync(process.env.DB_PATH) && fs.existsSync(seed)) {
  fs.copyFileSync(seed, process.env.DB_PATH);
  console.log('Seeded the database from seed/velvet.sqlite (first start only).');
}
(async () => {
  const login = process.env.ADMIN_LOGIN, pass = process.env.ADMIN_PASSWORD;
  if (login && pass) {
    const { db, hashPassword, loginId } = require('./store');
    try {
      if (db.prepare("SELECT id FROM users WHERE role='admin' LIMIT 1").get()) console.log('Administrator already exists; ADMIN_LOGIN/ADMIN_PASSWORD ignored.');
      else {
        const id = loginId(login);
        if (!id || pass.length < 12 || pass.length > 128) throw Error('ADMIN_LOGIN must be an email or +countrycode number and ADMIN_PASSWORD 12-128 characters.');
        const hash = await hashPassword(pass);
        db.prepare("INSERT INTO users(phone,password,role,balance,created) VALUES(?,?,'admin',0,?)").run(id, hash, Date.now());
        console.log('Administrator created: ' + id);
      }
    } catch (e) { console.error('Admin setup skipped: ' + e.message); }
  }
  require('./server.js');
})();
