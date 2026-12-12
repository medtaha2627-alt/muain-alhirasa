
/* ===== طبقة التخزين: IndexedDB (سعة كبيرة) مع رجوع إلى localStorage عند التعذر ===== */
const KV_NAME='muin_store',KV_KEY='mouakaba_blank_v1';
let _kvDb=null;
function kvOpen(){return _kvDb||(_kvDb=new Promise((res,rej)=>{const r=indexedDB.open(KV_NAME,1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);r.onblocked=()=>rej(new Error('blocked'));}));}
async function kvGet(k){const db=await kvOpen();return new Promise((res,rej)=>{const q=db.transaction('kv','readonly').objectStore('kv').get(k);q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error);});}
async function kvSet(k,v){const db=await kvOpen();return new Promise((res,rej)=>{const tx=db.transaction('kv','readwrite');tx.objectStore('kv').put(v,k);tx.oncomplete=()=>res();tx.onerror=()=>rej(tx.error);tx.onabort=()=>rej(tx.error||new Error('abort'));});}
(async function(){
 window.__IDB_OK=false;window.__RAW=null;let leg=null;
 try{leg=localStorage.getItem(KV_KEY);}catch(e){}
 try{
  const t0=await Promise.race([kvGet(KV_KEY),new Promise((_,rej)=>setTimeout(()=>rej(new Error('timeout')),3000))]);
  window.__IDB_OK=true;
  if(t0==null){window.__RAW=leg;if(leg){try{await kvSet(KV_KEY,leg);window.__MIGRATED=true;}catch(e){window.__IDB_OK=false;}}}
  else{window.__RAW=t0;
   if(leg){try{const a=(JSON.parse(leg)._meta||{}).updated||0,b=(JSON.parse(t0)._meta||{}).updated||0;if(a>b){window.__RAW=leg;await kvSet(KV_KEY,leg);}}catch(e){}}}
 }catch(e){window.__IDB_OK=false;window.__RAW=leg;}
 if(document.readyState==='loading')await new Promise(r=>document.addEventListener('DOMContentLoaded',r));
 window.__RAW=await ENC.boot(window.__RAW);
 const s=document.createElement('script');s.src='src/app.js';s.onerror=()=>{const b=document.getElementById('bootMsg');if(b)b.textContent='تعذر تحميل ملف التطبيق src/app.js';};document.body.appendChild(s);
})();
