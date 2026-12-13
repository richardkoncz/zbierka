const $=id=>document.getElementById(id);
const icon={CD:'💿',DVD:'📀',Kniha:'📖'};
let type='CD',img='',items=[],stream=null,scanning=false;

function setType(t){type=t;document.querySelectorAll('#type button').forEach(b=>b.classList.toggle('on',b.dataset.t===t));
  $('l1').textContent=t==='CD'?'Interpret':t==='DVD'?'Režisér / značka':'Autor';
  $('l2').textContent=t==='Kniha'?'Názov knihy':t==='DVD'?'Názov filmu':'Názov albumu';}
document.querySelectorAll('#type button').forEach(b=>b.onclick=()=>setType(b.dataset.t));

function status(msg,err){const s=$('status');s.hidden=!msg;s.textContent=msg||'';s.classList.toggle('err',!!err);}
function showCover(){$('coverBox').hidden=!img;if(img)$('cover').src=img;}

async function doLookup(){
  const code=$('c').value.trim();if(!code)return;
  status('Hľadám…');
  if(Lookup.isBook(code.replace(/\D/g,''))&&type!=='Kniha')setType('Kniha');
  const r=await Lookup.find(type,code);
  if(r){$('a').value=r.a||'';$('t').value=r.t||'';$('y').value=r.y||'';img=r.img||'';showCover();status('Nájdené. Skontroluj údaje a ulož.');}
  else status('Nič sa nenašlo. Doplň údaje ručne.',true);
}
$('lookup').onclick=doLookup;
$('c').addEventListener('keydown',e=>{if(e.key==='Enter')doLookup();});

// --- skenovanie ---
async function startScan(){
  if(!navigator.mediaDevices){status('Kamera nie je dostupná (potrebné HTTPS).',true);return;}
  try{stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}}});}
  catch(e){status('Prístup ku kamere bol zamietnutý.',true);return;}
  const v=$('video');v.srcObject=stream;await v.play();$('scanBox').hidden=false;scanning=true;
  let det=null;
  if('BarcodeDetector' in window){try{det=new BarcodeDetector({formats:['ean_13','ean_8','upc_a','upc_e']});}catch(e){}}
  const zx=!det&&window.ZXing?new ZXing.BrowserMultiFormatReader():null;
  const c=document.createElement('canvas');
  const tick=async()=>{
    if(!scanning)return;
    try{
      let code='';
      if(det){const r=await det.detect(v);if(r.length)code=r[0].rawValue;}
      else if(zx&&v.videoWidth){c.width=v.videoWidth;c.height=v.videoHeight;c.getContext('2d').drawImage(v,0,0);
        try{code=zx.decodeBitmap(new ZXing.BinaryBitmap(new ZXing.HybridBinarizer(new ZXing.HTMLCanvasElementLuminanceSource(c)))).getText();}catch(e){}}
      if(code){stopScan();$('c').value=code;if(navigator.vibrate)navigator.vibrate(60);doLookup();return;}
    }catch(e){}
    setTimeout(tick,det?150:300);
  };
  tick();
}
function stopScan(){scanning=false;if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;$('scanBox').hidden=true;}
$('scanBtn').onclick=startScan;$('scanStop').onclick=stopScan;

// --- ukladanie ---
function clearForm(){['a','t','y','n','c'].forEach(i=>$(i).value='');img='';showCover();status('');}
$('save').onclick=async()=>{
  const a=$('a').value.trim(),t=$('t').value.trim();if(!a&&!t){$('t').focus();return;}
  await Store.put({id:Store.newId(),type,a,t,y:$('y').value.trim(),c:$('c').value.trim(),n:$('n').value.trim(),img,added:new Date().toISOString()});
  clearForm();await load();
};
function esc(s){return String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))}
async function load(){items=await Store.all();render();}
function render(){
  const q=$('q').value.toLowerCase(),f=$('f').value;
  const r=items.filter(i=>(!f||i.type===f)&&(!q||[i.a,i.t,i.c,i.n].join(' ').toLowerCase().includes(q)));
  $('cnt').textContent=items.length?r.length+' z '+items.length+' položiek':'';
  $('list').innerHTML=r.length?r.map(i=>'<div class="item"><div class="thumb">'+(i.img?'<img src="'+i.img+'" alt="">':icon[i.type])+'</div><div class="meta"><b>'+esc(i.t||'—')+'</b><span>'+esc(i.a)+(i.y?' · '+esc(i.y):'')+' · '+i.type+'</span></div><button class="x" data-id="'+i.id+'" aria-label="Zmazať">×</button></div>').join(''):'<p class="cnt">Zatiaľ nič. Pridaj prvú položku vyššie.</p>';
  document.querySelectorAll('.x').forEach(b=>b.onclick=async()=>{if(confirm('Zmazať položku?')){await Store.del(b.dataset.id);load();}});
}
$('q').oninput=render;$('f').onchange=render;

// --- export / import ---
function download(name,text,mime){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:mime}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);}
const stamp=()=>new Date().toISOString().slice(0,10);
$('expJson').onclick=()=>download('zbierka-'+stamp()+'.json',JSON.stringify(items,null,1),'application/json');
$('expCsv').onclick=()=>{const h=['Typ','Interpret/Autor','Názov','Rok','Kód','Poznámka','Pridané'];
  const q=v=>'"'+String(v||'').replace(/"/g,'""')+'"';
  download('zbierka-'+stamp()+'.csv','﻿'+[h.map(q).join(';')].concat(items.map(i=>[i.type,i.a,i.t,i.y,i.c,i.n,i.added].map(q).join(';'))).join('\r\n'),'text/csv');};
$('imp').onchange=async e=>{const f=e.target.files[0];if(!f)return;
  try{const d=JSON.parse(await f.text());if(!Array.isArray(d))throw 0;
    await Store.bulkPut(d.filter(i=>i&&i.id&&i.type).map(i=>({added:new Date().toISOString(),...i})));await load();alert('Importované: '+d.length);}
  catch(err){alert('Súbor nie je platná záloha.');}
  e.target.value='';};

if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
if(navigator.storage&&navigator.storage.persist)navigator.storage.persist();
load();
