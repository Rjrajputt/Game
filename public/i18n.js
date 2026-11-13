/* Language support: English (default) and Urdu (اردو). The choice is saved in localStorage.
   Urdu works by translating text as it appears on screen: text nodes, placeholders, titles,
   canvas text, alert/confirm boxes and the messages the server sends. */
(function(){
  var KEY='velvet-lang',lang='en';
  try{lang=localStorage.getItem(KEY)==='ur'?'ur':'en'}catch(e){}
  var LANG=window.LANG={code:lang,ur:lang==='ur',
    set:function(c){try{localStorage.setItem(KEY,c==='ur'?'ur':'en')}catch(e){}location.reload()}};
  window.__t=function(s){return s};
  /* floating language switch on the login screen (the Settings dialog has one too) */
  function authButton(){
    var a=document.getElementById('auth');if(!a||document.getElementById('lang-btn'))return;
    var b=document.createElement('button');b.type='button';b.id='lang-btn';b.className='lang-btn';
    b.textContent=lang==='ur'?'English':'اردو';b.setAttribute('aria-label','Language');
    b.onclick=function(){LANG.set(lang==='ur'?'en':'ur')};a.appendChild(b);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',authButton);else authButton();
  if(lang!=='ur')return;

  document.documentElement.lang='ur';document.documentElement.classList.add('ur');
  document.write('<script src="/i18n-ur.js?v=1"><\/script>');
  var D=null,PFX=null,cache=new Map();
  function init(){
    if(D)return true;if(!window.__UR)return false;D=window.__UR.m;
    PFX=Object.keys(window.__UR.p).sort(function(a,b){return b.length-a.length});return true;
  }
  function T(x){var t=tr(x);return t===null?x:t}
  var RULES=[
    [/^(.+) is played in landscape so the whole table fits\.$/,function(m){return T(m[1])+' لینڈ اسکیپ میں کھیلی جاتی ہے تاکہ پوری ٹیبل سما جائے۔'}],
    [/^\. Three (.+) pay (\d[\d,.]*)× that, which is$/,function(m){return '۔ تین '+T(m[1])+' اس کا '+m[2]+'× ادا کرتے ہیں، جو ہے'}],
    [/^Play (.+)$/,function(m){return 'کھیلیں: '+T(m[1])}],
    [/^Player (\d+)$/,function(m){return 'پلیئر '+m[1]}],
    [/^Tile (\d+)$/,function(m){return 'ٹائل '+m[1]}],
    [/^Chip (\d+)$/,function(m){return 'چپ '+m[1]}],
    [/^Page (\d+)$/,function(m){return 'صفحہ '+m[1]}],
    [/^Split (.+?) \/ (.+?) · (.*)$/,function(m){return 'اسپلٹ '+m[1]+' / '+m[2]+' · '+T(m[3])}],
    [/^Street (\S+) · (.*)$/,function(m){return 'اسٹریٹ '+m[1]+' · '+T(m[2])}]
  ];
  var SYM_L=/^[^a-z0-9{(“"]*/,SYM_R=/[^a-z0-9.!?:)}”'’"]*$/;
  function fill(v,nums){var i=0;return v.replace(/\{#\}/g,function(){return i<nums.length?nums[i++]:''})}
  function units(s){return s.replace(/\bVC\b/g,'وی سی').replace(/\bRs\.?(?=\s*\d)/g,'روپے ').replace(/\bRs\b/g,'روپے')}
  function lookup(n){
    if(D[n]!==undefined)return D[n];
    if(n.slice(-1)==='.'&&D[n.slice(0,-1)]!==undefined)return D[n.slice(0,-1)]+'۔';
    return null;
  }
  /* returns the Urdu text, or null when there is nothing to translate */
  function tr(raw){
    if(!/[A-Za-z]/.test(raw))return null;
    var hit=cache.get(raw);if(hit!==undefined)return hit;
    var out=null;
    try{out=translate(raw)}catch(e){out=null}
    if(cache.size>6000)cache.clear();cache.set(raw,out);return out;
  }
  function translate(raw){
    if(!init())return null;
    var m=raw.match(/^(\s*)([\s\S]*?)(\s*)$/),lead=m[1],core=m[2],trail=m[3];if(!core)return null;
    var nums=[];
    var n=core.replace(/&nbsp;|\u00a0/g,' ').replace(/\d+(?:[,.]\d+)*/g,function(x){nums.push(x);return '{#}'}).replace(/\s+/g,' ').toLowerCase();
    var v=lookup(n);
    if(v!==null)return lead+fill(v,nums)+trail;
    /* strip emoji / arrows / bullets at the edges */
    var pl=n.match(SYM_L)[0],body=n.slice(pl.length),pr=body.match(SYM_R)[0];if(pr)body=body.slice(0,body.length-pr.length);
    if(body&&(pl||pr)){
      v=lookup(body);
      if(v!==null){
        var cl=core.match(/^[^A-Za-z0-9\u0600-\u06ff]*/)[0],cr=core.match(/[^A-Za-z0-9.!?:)”'’"\u0600-\u06ff]*$/)[0];
        return lead+cl+fill(v,nums)+cr+trail;
      }
    }
    /* messages that start with a known sentence and end with details */
    for(var i=0;i<PFX.length;i++){var p=PFX[i];
      if(n.indexOf(p)===0){var rest=core.slice(p.length).replace(/^\s+/,'');return lead+window.__UR.p[p]+(rest?' '+units(rest):'')+trail}}
    /* patterns with a name or number inside */
    for(var r=0;r<RULES.length;r++){var mm=core.match(RULES[r][0]);if(mm)return lead+RULES[r][1](mm)+trail}
    /* pieces joined with " · " */
    if(/\s·\s/.test(core)){
      var parts=core.split(/\s*·\s*/),any=false,res=parts.map(function(s){var t=translate(s);if(t!==null){any=true;return t}return units(s)});
      if(any)return lead+res.join(' · ')+trail;
    }
    /* last resort: only translate the units */
    var u=units(core);return u!==core?lead+u+trail:null;
  }
  window.__t=function(s){var t=typeof s==='string'?tr(s):null;return t===null?s:t};

  var BLOCK={P:1,LI:1,H1:1,H2:1,H3:1,H4:1,LABEL:1,SMALL:1,TD:1,TH:1};
  function textNode(nd){
    var s=nd.data;if(nd.__ur===s)return;
    var p=nd.parentNode;if(p&&(p.nodeName==='SCRIPT'||p.nodeName==='STYLE'||p.nodeName==='TEXTAREA'||p.isContentEditable))return;
    var t=tr(s);if(t===null)return;
    nd.__ur=t;nd.data=t;if(p&&BLOCK[p.nodeName]&&!p.hasAttribute('dir'))p.setAttribute('dir','auto');
  }
  var ATTRS=['placeholder','title','aria-label','alt'];
  function attrs(el){
    for(var i=0;i<ATTRS.length;i++){var a=ATTRS[i],v=el.getAttribute&&el.getAttribute(a);
      if(v&&el['__ur_'+a]!==v){var t=tr(v);if(t!==null){el['__ur_'+a]=t;el.setAttribute(a,t)}}}
    if(el.nodeName==='INPUT'&&(el.type==='button'||el.type==='submit')&&el.value){var tv=tr(el.value);if(tv!==null)el.value=tv}
  }
  function walk(root){
    if(root.nodeType===3){textNode(root);return}
    if(root.nodeType!==1&&root.nodeType!==11)return;
    if(root.nodeType===1){if(root.nodeName==='SCRIPT'||root.nodeName==='STYLE')return;attrs(root)}
    var w=document.createTreeWalker(root,5,null),n;
    while((n=w.nextNode())){if(n.nodeType===3)textNode(n);else if(n.nodeName!=='SCRIPT'&&n.nodeName!=='STYLE')attrs(n)}
  }
  var busy=false;
  var mo=new MutationObserver(function(list){
    if(busy)return;busy=true;
    try{for(var i=0;i<list.length;i++){var r=list[i];
      if(r.type==='characterData')textNode(r.target);
      else if(r.type==='attributes')attrs(r.target);
      else for(var j=0;j<r.addedNodes.length;j++)walk(r.addedNodes[j]);}}
    finally{busy=false;mo.takeRecords()}
  });
  function start(){
    if(!init()){setTimeout(start,30);return}
    document.title=window.__t(document.title);
    walk(document.documentElement);
    mo.observe(document.documentElement,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:ATTRS});
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();

  /* canvas text (reels, wheels, labels drawn inside games) */
  var C=window.CanvasRenderingContext2D&&CanvasRenderingContext2D.prototype;
  if(C)['fillText','strokeText','measureText'].forEach(function(f){var o=C[f];
    C[f]=function(t){if(typeof t==='string'&&/[A-Za-z]{2}/.test(t)){arguments[0]=window.__t(t)}return o.apply(this,arguments)}});
  /* browser dialogs */
  ['alert','confirm','prompt'].forEach(function(f){var o=window[f];if(!o)return;
    window[f]=function(m){var a=[].slice.call(arguments);a[0]=window.__t(String(m));return o.apply(window,a)}});
})();
