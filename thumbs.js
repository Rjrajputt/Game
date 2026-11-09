'use strict';
/* Small copies of the art for the lobby. The big pictures (100 KB each, 36 of them) made the lobby slow on a phone
   connection; the small copies are ~10-15 KB. Made once on the server (pure JavaScript, no extra install), then kept on disk. */
const fs=require('fs'),path=require('path');
let jpeg=null;try{jpeg=require('./vendor/jpeg-js')}catch{}
const ART=path.join(__dirname,'public','art'),CACHE=path.join(__dirname,'data','thumbs');
try{fs.mkdirSync(CACHE,{recursive:true})}catch{}
const mem=new Map();
const clampW=w=>Math.max(120,Math.min(900,Math.round((parseInt(w,10)||280)/20)*20));
function shrink(src,w){
  const sw=src.width,sh=src.height;if(sw<=w)return src;
  const dw=w,dh=Math.max(1,Math.round(sh*w/sw)),out=Buffer.alloc(dw*dh*4),fx=sw/dw,fy=sh/dh;
  for(let y=0;y<dh;y++){const y0=Math.floor(y*fy),y1=Math.min(sh,Math.max(y0+1,Math.floor((y+1)*fy)));
    for(let x=0;x<dw;x++){const x0=Math.floor(x*fx),x1=Math.min(sw,Math.max(x0+1,Math.floor((x+1)*fx)));
      let r=0,g=0,b=0,n=0;for(let yy=y0;yy<y1;yy++){let i=(yy*sw+x0)*4;for(let xx=x0;xx<x1;xx++,i+=4){r+=src.data[i];g+=src.data[i+1];b+=src.data[i+2];n++}}
      const o=(y*dw+x)*4;out[o]=r/n;out[o+1]=g/n;out[o+2]=b/n;out[o+3]=255}}
  return {width:dw,height:dh,data:out};
}
function get(name,w){
  if(!jpeg||!/^[A-Za-z0-9_-]{1,60}$/.test(name))return null;
  w=clampW(w);const key=name+'-'+w;if(mem.has(key))return mem.get(key);
  const file=path.join(CACHE,key+'.jpg'),srcFile=path.join(ART,name+'.jpg');
  let st;try{st=fs.statSync(srcFile)}catch{return null}
  try{const c=fs.statSync(file);if(c.mtimeMs>=st.mtimeMs){const b=fs.readFileSync(file);mem.set(key,b);return b}}catch{}
  try{
    const src=jpeg.decode(fs.readFileSync(srcFile),{useTArray:true,maxMemoryUsageInMB:256});
    let b;if(src.width<=w){b=fs.readFileSync(srcFile)}else{b=Buffer.from(jpeg.encode(shrink(src,w),60).data)}
    try{fs.writeFileSync(file,b)}catch{}
    mem.set(key,b);return b;
  }catch(e){return null}
}
/* make the small copies in the background right after the server starts, a few at a time */
function prewarm(){
  let files=[];try{files=fs.readdirSync(ART).filter(f=>/\.jpg$/.test(f)).map(f=>f.slice(0,-4))}catch{return}
  const jobs=[];for(const n of files){if(/^tile-/.test(n))jobs.push([n,240],[n,320]);else if(/^banner-/.test(n))jobs.push([n,640]);else if(n==='login-bg'||n==='lobby-bg')jobs.push([n,720]);else if(n==='refer-banner')jobs.push([n,640])}
  let i=0;const step=()=>{if(i>=jobs.length)return;const [n,w]=jobs[i++];try{get(n,w)}catch{}setTimeout(step,25)};setTimeout(step,1500);
}
module.exports={get,prewarm};
