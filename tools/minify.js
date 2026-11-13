'use strict';
/* Build step (run on the developer machine, NOT on the server):  npm i esbuild  &&  node tools/minify.js
   Writes public/min/*  = minified copies of the client scripts and style sheets + manifest.json (sha1 of each source).
   The server uses a minified copy only while its recorded source hash still matches, so a forgotten rebuild can never
   serve stale code. */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const esbuild = require('esbuild');
const PUB = path.join(__dirname, '..', 'public'), OUT = path.join(PUB, 'min');
const html = fs.readFileSync(path.join(PUB, 'index.html'), 'utf8');
const js = [...html.matchAll(/<script src="\/([A-Za-z0-9._-]+\.js)(?:\?v=\d+)?"/g)].map(m => m[1]);
const css = [...html.matchAll(/<link rel="stylesheet" href="\/([A-Za-z0-9._-]+\.css)/g)].map(m => m[1]);
for (const extra of ['admin.js', 'admin-support.js', 'admin-tools.js', 'admin-staff.js']) js.push(extra);
css.push('admin.css');
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const man = {}; let before = 0, after = 0;
const sha = b => crypto.createHash('sha1').update(b).digest('hex');
for (const f of [...new Set([...js, ...css])]) {
  const p = path.join(PUB, f); if (!fs.existsSync(p)) continue;
  const src = fs.readFileSync(p, 'utf8');
  const r = esbuild.transformSync(src, { loader: f.endsWith('.css') ? 'css' : 'js', minify: true, legalComments: 'none', target: f.endsWith('.css') ? 'chrome80' : 'es2019' });
  fs.writeFileSync(path.join(OUT, f), r.code); man[f] = sha(src); before += src.length; after += r.code.length;
}
fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(man));
console.log('minified', Object.keys(man).length, 'files:', before, '->', after, 'bytes (' + Math.round(100 - after / before * 100) + '% smaller)');
