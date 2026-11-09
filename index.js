'use strict';
// OptikLink / Pterodactyl entry point (BOT JS FILE = index.js). Starts the secure tunnel + the game.
const path=require('node:path'),{spawnSync}=require('node:child_process');
process.chdir(__dirname);
// npm 12 blocks native install scripts by default, which leaves the SQLite engine without its binary.
// If that happened, fetch the ready-made binary for this Node version here (one time).
function sqliteOk(){const r=spawnSync(process.execPath,['-e',"new (require('better-sqlite3'))(':memory:').close()"],{cwd:__dirname,encoding:'utf8'});return r.status===0}
if(!sqliteOk()){
  console.log('Velvet: preparing the SQLite engine for Node '+process.versions.node+' (one time, about 1 minute)...');
  const dir=path.join(__dirname,'node_modules','better-sqlite3'),pi=path.join(__dirname,'node_modules','prebuild-install','bin.js');
  let r=spawnSync(process.execPath,[pi],{cwd:dir,stdio:'inherit'});
  if(r.status!==0||!sqliteOk()){
    console.log('Velvet: ready-made binary not available, trying to compile (needs build tools)...');
    spawnSync('npm',['rebuild','better-sqlite3','--foreground-scripts'],{cwd:__dirname,stdio:'inherit'});
  }
  if(!sqliteOk()){console.error('VELVET STARTUP ERROR: the SQLite engine could not be installed for Node '+process.versions.node+'. In Startup, choose the Node.js 22 image and start again. If it still fails, send me the lines above.');process.exit(1);}
  console.log('Velvet: SQLite engine ready.');
}
process.env.VELVET_ENTRY='1';
require('./tunnel-start.js');
