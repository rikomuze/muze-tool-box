/* Shared exchange storage and encrypted cloud transport. Never changes the MUZE KEY. */
(function(g){"use strict";
const BASE="muze_exchange_log_v1",API="https://muze-toolbox-api.logical-bear-ishi.workers.dev/api/exchange-v2",ITER=180000;
const valid=k=>/^MUZE-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(k||"");
const slot=k=>BASE+(k?":"+k:""),dirty=k=>"muze_exchange_dirty_v2:"+k;
function checkKey(k){if(!valid(k)||localStorage.getItem("muze_tool_box_key_v1")!==k)throw Error("MUZE KEYが変更されました。画面を開き直してください。")}
function raw(k){return localStorage.getItem(slot(k))}
function decode(v){if(v===null)return [];const a=JSON.parse(v);if(!Array.isArray(a)||a.some(r=>!r||typeof r!=="object"||Array.isArray(r)))throw Error("交換記録を安全に読み取れません");return a}
function read(k){return decode(raw(k))}
function write(k,rows,mark=true){
 if(k)checkKey(k);
 if(!Array.isArray(rows))throw Error("記録の形式が違います");
 const v=JSON.stringify(rows);
 if(mark&&k)localStorage.setItem(dirty(k),"1");
 localStorage.setItem(slot(k),v);
 if(raw(k)!==v)throw Error("端末に保存できませんでした");
 return v;
}
function change(k,id,expected,replacement){
 if(k)checkKey(k);
 const rows=read(k),current=rows.find(x=>x.id===id);
 if(expected===null?!!current:!current||JSON.stringify(current)!==JSON.stringify(expected))throw Error("別の画面で取引が変更されました。開き直してください。");
 if(replacement!==null&&replacement.id!==id)throw Error("取引IDが一致しません");
 const next=replacement===null?rows.filter(x=>x.id!==id):current?rows.map(x=>x.id===id?replacement:x):rows.concat(replacement);
 write(k,next);return next;
}
function b64(bytes){let s="";for(let i=0;i<bytes.length;i+=32768)s+=String.fromCharCode.apply(null,bytes.subarray(i,i+32768));return btoa(s)}
function unb64(s){return Uint8Array.from(atob(s),c=>c.charCodeAt(0))}
async function keyID(k){const h=await crypto.subtle.digest("SHA-256",new TextEncoder().encode("MUZE-TOOL-BOX:EXCHANGE:ID:V2:"+k));return Array.from(new Uint8Array(h),x=>x.toString(16).padStart(2,"0")).join("")}
async function aes(k,salt){const m=await crypto.subtle.importKey("raw",new TextEncoder().encode(k),"PBKDF2",false,["deriveKey"]);return crypto.subtle.deriveKey({name:"PBKDF2",salt,iterations:ITER,hash:"SHA-256"},m,{name:"AES-GCM",length:256},false,["encrypt","decrypt"])}
async function encrypt(k,rows){const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12)),a=await aes(k,salt),ct=await crypto.subtle.encrypt({name:"AES-GCM",iv},a,new TextEncoder().encode(JSON.stringify(rows)));return {v:2,alg:"AES-GCM",kdf:"PBKDF2-SHA256",iter:ITER,salt:b64(salt),iv:b64(iv),ct:b64(new Uint8Array(ct))}}
async function decrypt(k,e){if(!e||e.v!==2||!e.salt||!e.iv||!e.ct||e.iter&&e.iter!==ITER)throw Error("暗号化データを確認できません");const a=await aes(k,unb64(e.salt));const p=await crypto.subtle.decrypt({name:"AES-GCM",iv:unb64(e.iv)},a,unb64(e.ct));return decode(new TextDecoder().decode(p))}
async function request(k,method,envelope){const h={"X-MUZE-ID":await keyID(k)},controller=new AbortController(),timer=setTimeout(()=>controller.abort(),20000);if(envelope)h["Content-Type"]="application/json";try{const r=await fetch(API,{method,headers:h,signal:controller.signal,...(envelope?{body:JSON.stringify({envelope})}:{})});if(!r.ok)throw Error("HTTP "+r.status);return await r.json()}finally{clearTimeout(timer)}}
const queues=new Map();
function locked(k,fn){if(g.navigator?.locks?.request)return g.navigator.locks.request("muze-exchange-sync:"+k,fn);const p=(queues.get(k)||Promise.resolve()).catch(()=>{}).then(fn);queues.set(k,p);return p}
async function sync(k){
 checkKey(k);
 return locked(k,async()=>{
 for(let attempt=0;attempt<3;attempt++){
 checkKey(k);const before=raw(k),rows=decode(before),isDirty=localStorage.getItem(dirty(k))==="1";
 if(isDirty){
 const envelope=await encrypt(k,rows);checkKey(k);if(raw(k)!==before)continue;
 const res=await request(k,"PUT",envelope);if(!res||res.ok!==true)throw Error("クラウド保存を確認できません");
 checkKey(k);if(raw(k)===before){localStorage.removeItem(dirty(k));return {state:"ok",rows:read(k)}}continue;
 }
 const res=await request(k,"GET");
 checkKey(k);if(raw(k)!==before||localStorage.getItem(dirty(k))==="1")continue;
 if(res?.found){const remote=await decrypt(k,res.envelope);checkKey(k);if(raw(k)!==before||localStorage.getItem(dirty(k))==="1")continue;if(JSON.stringify(remote)!==before)write(k,remote,false);return {state:"ok",rows:remote}}
 if(!res||res.found!==false)throw Error("クラウドの応答を確認できません");
 if(rows.length){localStorage.setItem(dirty(k),"1");continue}
 return {state:"ok",rows};
 }
 return {state:"pending",rows:read(k)};
 });
}
g.MUZEExchangeStore={slot,read,raw,write,change,sync,valid};
})(window);
