/* ===== نواة التشفير: AES-256-GCM + PBKDF2، مفتاح بيانات مغلَّف بكلمة السر وبمفتاح الاسترجاع ===== */
(function(){
const te=new TextEncoder(),td=new TextDecoder(),sub=crypto.subtle;
const b64=u=>{let s='';new Uint8Array(u).forEach(c=>s+=String.fromCharCode(c));return btoa(s);};
const ub=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const rnd=n=>crypto.getRandomValues(new Uint8Array(n));
const IT_P=600000,IT_R=100000,AAD=te.encode('muin1');
const normP=s=>String(s||'').normalize('NFKC');
const normR=s=>String(s||'').toUpperCase().replace(/[^A-Z2-7]/g,'');
async function kek(secret,salt,it){const m=await sub.importKey('raw',te.encode(secret),'PBKDF2',false,['deriveKey']);return sub.deriveKey({name:'PBKDF2',salt,iterations:it,hash:'SHA-256'},m,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);}
async function wrapDK(dk,k){const iv=rnd(12),raw=await sub.exportKey('raw',dk),ct=await sub.encrypt({name:'AES-GCM',iv,additionalData:AAD},k,raw);return{iv:b64(iv),ct:b64(ct)};}
async function unwrapDK(w,k){const raw=await sub.decrypt({name:'AES-GCM',iv:ub(w.iv),additionalData:AAD},k,ub(w.ct));return sub.importKey('raw',raw,'AES-GCM',true,['encrypt','decrypt']);}
function b32(u){const A='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';let bits=0,v=0,o='';for(const x of u){v=(v<<8)|x;bits+=8;while(bits>=5){o+=A[(v>>>(bits-5))&31];bits-=5;}}if(bits>0)o+=A[(v<<(5-bits))&31];return o;}
const fmtRK=s=>s.match(/.{1,4}/g).join('-');
const E={on:false,dk:null,hdr:null,
 isEnv(s){if(typeof s!=='string'||s.length<40||s.charCodeAt(0)!==123)return false;try{return JSON.parse(s).muinEnc===1;}catch(e){return false;}},
 /* يُنشئ مفاتيح جديدة دون تفعيلها */
 async prepare(pw,withRecovery=true){const dk=await sub.generateKey({name:'AES-GCM',length:256},true,['encrypt','decrypt']);
  const sP=rnd(16),h={kdf:{salt:b64(sP),it:IT_P}};h.wp=await wrapDK(dk,await kek(normP(pw),sP,IT_P));let rk=null;
  if(withRecovery){const sR=rnd(16);rk=fmtRK(b32(rnd(20)));h.kdfR={salt:b64(sR),it:IT_R};h.wr=await wrapDK(dk,await kek(normR(rk),sR,IT_R));}
  return{dk,hdr:h,rk};},
 commit(p){E.dk=p.dk;E.hdr=p.hdr;E.on=true;},
 async seal(plain,dk,hdr,upd){const iv=rnd(12),ct=await sub.encrypt({name:'AES-GCM',iv,additionalData:AAD},dk,te.encode(plain));let u=upd;if(!u){try{u=(JSON.parse(plain)._meta||{}).updated||0;}catch(e){u=0;}}
  return JSON.stringify(Object.assign({muinEnc:1,_meta:{updated:u}},hdr,{iv:b64(iv),ct:b64(ct)}));},
 async wrap(plain){if(!E.on||E.isEnv(plain))return plain;return E.seal(plain,E.dk,E.hdr);},
 async dec(env){const o=typeof env==='string'?JSON.parse(env):env;return td.decode(await sub.decrypt({name:'AES-GCM',iv:ub(o.iv),additionalData:AAD},E.dk,ub(o.ct)));},
 /* فتح غلاف بكلمة سر أو بمفتاح استرجاع؛ يعيد {plain,dk,hdr} أو يرمي خطأ */
 async open(env,secret,recovery){const o=typeof env==='string'?JSON.parse(env):env;let dk;
  if(recovery){if(!o.wr)throw new Error('norecovery');dk=await unwrapDK(o.wr,await kek(normR(secret),ub(o.kdfR.salt),o.kdfR.it));}
  else dk=await unwrapDK(o.wp,await kek(normP(secret),ub(o.kdf.salt),o.kdf.it));
  const plain=td.decode(await sub.decrypt({name:'AES-GCM',iv:ub(o.iv),additionalData:AAD},dk,ub(o.ct)));
  const hdr={kdf:o.kdf,wp:o.wp};if(o.wr){hdr.kdfR=o.kdfR;hdr.wr=o.wr;}return{plain,dk,hdr};},
 /* تغيير كلمة السر مع إبقاء مفتاح الاسترجاع */
 async rewrapPw(pw){const sP=rnd(16),h=Object.assign({},E.hdr);h.kdf={salt:b64(sP),it:IT_P};h.wp=await wrapDK(E.dk,await kek(normP(pw),sP,IT_P));return h;},
 async sealStandalone(plain,pw){const p=await E.prepare(pw,false);return E.seal(plain,p.dk,p.hdr);},
 /* تشفير ملفات (بايتات) بمفتاح البيانات نفسه: MUINF1 + iv + نص مشفر */
 async encBytes(u8){const iv=rnd(12),ct=new Uint8Array(await sub.encrypt({name:'AES-GCM',iv,additionalData:AAD},E.dk,u8)),o=new Uint8Array(18+ct.length);o.set(te.encode('MUINF1'));o.set(iv,6);o.set(ct,18);return o;},
 async decBytes(u8){if(td.decode(u8.slice(0,6))!=='MUINF1')throw new Error('badfile');return new Uint8Array(await sub.decrypt({name:'AES-GCM',iv:u8.slice(6,18),additionalData:AAD},E.dk,u8.slice(18)));},
 normR,
};
window.ENC=E;window.__ENC_WRAP=s=>E.wrap(s);
/* ===== شاشة القفل ===== */
const FK='muin_lockfail';
function fails(){try{return JSON.parse(localStorage.getItem(FK)||'{}');}catch(e){return{};}}
function setFails(o){try{localStorage.setItem(FK,JSON.stringify(o));}catch(e){}}
E.boot=function(raw){
 if(!E.isEnv(raw))return Promise.resolve(raw);
 return new Promise(res=>{
  const d=document.createElement('div');d.id='lockScr';d.setAttribute('dir','rtl');
  d.style.cssText='position:fixed;inset:0;z-index:99999;background:#0f2a3a;display:flex;align-items:center;justify-content:center;font-family:Tahoma,Arial,sans-serif;color:#fff';
  d.innerHTML='<div style="background:#16384c;border-radius:14px;padding:28px;width:min(92vw,380px);box-shadow:0 10px 40px #0008"><h2 style="margin:0 0 6px">🔒 المعين في الحراسة</h2><div style="opacity:.8;margin-bottom:14px;font-size:14px">المعطيات مشفّرة. أدخل كلمة السر لفتحها.</div><input id="lk_p" type="password" autocomplete="off" style="width:100%;box-sizing:border-box;padding:11px;border-radius:8px;border:0;font-size:16px" placeholder="كلمة السر"><div id="lk_m" style="min-height:22px;color:#ffb4b4;font-size:13px;margin:8px 0"></div><button id="lk_b" style="width:100%;padding:11px;border:0;border-radius:8px;background:#d4a017;font-size:16px;font-weight:700;cursor:pointer">فتح</button><div style="margin-top:14px;font-size:13px"><a href="#" id="lk_r" style="color:#9fd3ff">نسيت كلمة السر؟ استعمال مفتاح الاسترجاع</a></div></div>';
  document.body.appendChild(d);const $=i=>d.querySelector('#'+i);let rec=false,busy=false,tm=null;
  function wait(){const f=fails();const left=((f.until||0)-Date.now())/1000;return left>0?Math.ceil(left):0;}
  function tick(){const w=wait();if(w>0){$('lk_m').textContent='محاولات خاطئة متكررة. انتظر '+w+' ث';$('lk_b').disabled=true;tm=setTimeout(tick,1000);}else{$('lk_b').disabled=false;if(tm&&/انتظر/.test($('lk_m').textContent))$('lk_m').textContent='';}}
  async function go(){if(busy||wait()>0)return;const v=$('lk_p').value;if(!v)return;busy=true;$('lk_b').textContent='جارٍ التحقق…';
   try{const r=await E.open(raw,v,rec);E.dk=r.dk;E.hdr=r.hdr;E.on=true;setFails({});d.remove();res(r.plain);
    if(rec)setTimeout(()=>{try{toast('فُتحت بمفتاح الاسترجاع. غيّر كلمة السر من «الحماية والأمان».');}catch(e){}},1500);}
   catch(e){const f=fails();f.n=(f.n||0)+1;f.until=f.n>=3?Date.now()+Math.min(300,Math.pow(2,f.n-2))*1000:0;setFails(f);$('lk_m').textContent=(e&&e.message==='norecovery')?'هذه النسخة بلا مفتاح استرجاع':(rec?'مفتاح الاسترجاع غير صحيح':'كلمة السر غير صحيحة');$('lk_b').textContent='فتح';busy=false;$('lk_p').value='';$('lk_p').focus();tick();}}
  $('lk_b').onclick=go;$('lk_p').onkeydown=e=>{if(e.key==='Enter')go();};
  $('lk_r').onclick=e=>{e.preventDefault();rec=!rec;$('lk_p').type=rec?'text':'password';$('lk_p').placeholder=rec?'XXXX-XXXX-XXXX-…':'كلمة السر';$('lk_r').textContent=rec?'العودة إلى كلمة السر':'نسيت كلمة السر؟ استعمال مفتاح الاسترجاع';$('lk_m').textContent='';$('lk_p').value='';$('lk_p').focus();};
  $('lk_p').focus();tick();});};
})();
