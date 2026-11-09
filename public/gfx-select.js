'use strict';
/* Picture pop-up pickers: every Risk / Difficulty drop-down in the game becomes a button that opens a pop-up window with big cards.
   The original <select> stays (hidden) so every game keeps working exactly as before. */
(()=>{
const RISK={low:['🛡️','LOW RISK','Wins come often · smaller prizes','#2fbf71'],medium:['⚖️','MEDIUM RISK','A balance of hits and big prizes','#e8b02e'],high:['🔥','HIGH RISK','Rare hits · the biggest prizes','#e0452a']};
const META={
 difficulty:{title:'CHOOSE DIFFICULTY',icon:'🐔',opts:{easy:['🐥','EASY','Wide gaps between cars · safest','#2fbf71'],medium:['🐔','MEDIUM','Busier road · bigger multipliers','#e8b02e'],hard:['🔥','HARD','Dense traffic · huge multipliers','#e0452a']}},
 risk:{title:'CHOOSE RISK LEVEL',icon:'⚖️',opts:RISK},
 'wh-risk':{title:'CHOOSE RISK LEVEL',icon:'⚖️',opts:RISK},
 'cr-auto':{title:'AUTO CASH-OUT',icon:'🎯',opts:{'0':['✋','OFF','You collect by hand','#8a6cf0'],'1.5':['🎯','1.5×','Safe and steady','#2fbf71'],'2':['🎯','2×','Doubles your bet','#4fb0ff'],'3':['🎯','3×','Triples your bet','#e8b02e'],'5':['🚀','5×','Bold flight','#ff8a3d'],'10':['🚀','10×','High flyer','#e0452a'],'25':['🌟','25×','The very top','#a43bd6']}},
 'tw-diff':{title:'CHOOSE DIFFICULTY',icon:'🏰',opts:{easy:['🌱','EASY','1 broken tile in 4 · safest climb','#2fbf71'],medium:['⚔️','MEDIUM','1 broken tile in 3','#e8b02e'],hard:['🔥','HARD','1 broken tile in 2','#e0452a'],expert:['💀','EXPERT','2 broken tiles in 3 · extreme','#a43bd6']}}
};
let ov=null;
function closePop(){if(ov){ov.classList.add('out');const o=ov;ov=null;setTimeout(()=>o.remove(),160);document.removeEventListener('keydown',onKey)}}
window.gfxClose=()=>closePop();
function onKey(e){if(e.key==='Escape')closePop()}
function pop(sel,m){
  closePop();
  ov=document.createElement('div');ov.className='gs-ov';ov.setAttribute('role','dialog');ov.setAttribute('aria-modal','true');
  const cards=[...sel.options].map(o=>{
    const d=m.opts[o.value]||[m.icon,o.textContent.split('·')[0].trim().toUpperCase(),o.textContent.split('·').slice(1).join('·').trim(),'#8a6cf0'];
    const extra=(o.textContent.split('·')[1]||'').trim();
    return `<button type="button" class="gs-card${o.value===sel.value?' on':''}" data-v="${o.value}" style="--c:${d[3]}"><span class="gs-ic">${d[0]}</span><b>${d[1]}</b><small>${d[2]}</small>${extra&&!m.opts[o.value]?'':''}<i class="gs-ck">✓</i></button>`}).join('');
  ov.innerHTML=`<div class="gs-box"><button type="button" class="gs-x" aria-label="Close">✕</button><h3>${m.title}</h3><div class="gs-row">${cards}</div></div>`;
  document.body.appendChild(ov);
  ov.onclick=e=>{if(e.target===ov)closePop()};ov.querySelector('.gs-x').onclick=closePop;
  ov.querySelectorAll('.gs-card').forEach(c=>c.onclick=()=>{sel.value=c.dataset.v;sel.dispatchEvent(new Event('change',{bubbles:true}));try{window.sfx&&sfx.click()}catch{};closePop()});
  document.addEventListener('keydown',onKey);
}
function upgrade(sel){
  if(sel.dataset.gs)return;sel.dataset.gs='1';
  const m=META[sel.id]||{title:'CHOOSE',icon:'🎚️',opts:{}};
  const btn=document.createElement('button');btn.type='button';btn.className='gs-btn';btn.setAttribute('aria-label',sel.getAttribute('aria-label')||'Choose');
  sel.style.display='none';sel.after(btn);
  const proto=Object.getPrototypeOf(sel),vd=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value'),dd=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'disabled');
  const paint=()=>{const o=sel.options[sel.selectedIndex];const d=o&&m.opts[o.value];const name=d?d[1]:(o?o.textContent.split('·')[0].trim():'');btn.style.setProperty('--c',d?d[3]:'#8a6cf0');btn.innerHTML=`<span class="gs-bi">${d?d[0]:m.icon}</span><span class="gs-bt"><em>${(sel.getAttribute('aria-label')||'').toUpperCase()}</em><b>${name}</b></span><span class="gs-ch">▾</span>`;btn.disabled=dd.get.call(sel)};
  Object.defineProperty(sel,'value',{get(){return vd.get.call(sel)},set(v){vd.set.call(sel,v);paint()},configurable:true});
  Object.defineProperty(sel,'disabled',{get(){return dd.get.call(sel)},set(v){dd.set.call(sel,v);btn.disabled=!!v},configurable:true});
  sel.addEventListener('change',paint);
  btn.onclick=()=>{if(!btn.disabled){try{window.sfx&&sfx.click()}catch{};pop(sel,m)}};
  paint();
}
function scan(root){(root||document).querySelectorAll('#extra-controls select, .gs-auto select, #cr-auto').forEach(upgrade)}
new MutationObserver(()=>scan()).observe(document.documentElement,{childList:true,subtree:true});
window.gfxSelectScan=scan;scan();
})();
