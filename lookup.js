// Vyhladavanie podla ciaroveho kodu. Vrati {a,t,y,img?} alebo null.
const Lookup=(()=>{
  const j=async(u)=>{const r=await fetch(u,{headers:{Accept:'application/json'}});if(!r.ok)throw new Error(r.status);return r.json();};
  const toThumb=async(url)=>{try{const r=await fetch(url);if(!r.ok)return '';const b=await r.blob();
    const bmp=await createImageBitmap(b);const s=Math.min(1,200/Math.max(bmp.width,bmp.height));
    const c=document.createElement('canvas');c.width=bmp.width*s;c.height=bmp.height*s;
    c.getContext('2d').drawImage(bmp,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.7);}catch(e){return '';}};
  async function book(code){
    try{const d=await j('https://openlibrary.org/api/books?bibkeys=ISBN:'+code+'&format=json&jscmd=data');
      const b=d['ISBN:'+code];
      if(b)return{a:(b.authors||[]).map(x=>x.name).join(', '),t:b.title+(b.subtitle?': '+b.subtitle:''),y:(b.publish_date||'').match(/\d{4}/)?.[0]||'',img:b.cover?await toThumb(b.cover.medium):''};
    }catch(e){}
    try{const d=await j('https://www.googleapis.com/books/v1/volumes?q=isbn:'+code);
      const v=d.items&&d.items[0]&&d.items[0].volumeInfo;
      if(v)return{a:(v.authors||[]).join(', '),t:v.title+(v.subtitle?': '+v.subtitle:''),y:(v.publishedDate||'').slice(0,4),img:v.imageLinks?await toThumb(v.imageLinks.thumbnail.replace('http:','https:')):''};
    }catch(e){}
    return null;
  }
  async function cd(code){
    try{const d=await j('https://musicbrainz.org/ws/2/release/?query=barcode:'+code+'&fmt=json&limit=1');
      const r=d.releases&&d.releases[0];
      if(r)return{a:(r['artist-credit']||[]).map(x=>x.name).join(', '),t:r.title,y:(r.date||'').slice(0,4),
        img:await toThumb('https://coverartarchive.org/release/'+r.id+'/front-250')};
    }catch(e){}
    return null;
  }
  async function dvd(code){
    try{const d=await j('https://api.upcitemdb.com/prod/trial/lookup?upc='+code);
      const i=d.items&&d.items[0];
      if(i)return{a:i.brand||'',t:i.title,y:'',img:i.images&&i.images[0]?await toThumb(i.images[0]):''};
    }catch(e){}
    return null;
  }
  return{find:async(type,code)=>{
    code=code.replace(/\D/g,'');if(!code)return null;
    const isbn=/^97[89]/.test(code);
    if(type==='Kniha'||isbn)return book(code);
    return type==='CD'?cd(code):dvd(code);
  },isBook:c=>/^97[89]/.test(c)};
})();
