// Vrstva ukladania. Appka vola iba Store.*; neskor sa da pridat serverova implementacia
// (napr. Supabase) bez zmeny zvysku. Zaznam: {id,type,a,t,y,c,n,img,added}
const Store=(()=>{
  const DB='zbierka',OS='items';
  const open=()=>new Promise((res,rej)=>{const r=indexedDB.open(DB,1);
    r.onupgradeneeded=()=>r.result.createObjectStore(OS,{keyPath:'id'});
    r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);});
  const tx=async(mode,fn)=>{const db=await open();return new Promise((res,rej)=>{
    const t=db.transaction(OS,mode),s=t.objectStore(OS);let out;
    out=fn(s);t.oncomplete=()=>res(out&&out.result!==undefined?out.result:out);t.onerror=()=>rej(t.error);});};
  return{
    all:()=>tx('readonly',s=>s.getAll()).then(a=>a.sort((x,y)=>y.added.localeCompare(x.added))),
    put:it=>tx('readwrite',s=>s.put(it)),
    del:id=>tx('readwrite',s=>s.delete(id)),
    bulkPut:items=>tx('readwrite',s=>{items.forEach(i=>s.put(i))}),
    newId:()=>crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random().toString(16).slice(2)
  };
})();
