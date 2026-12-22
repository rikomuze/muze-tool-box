// Opt-in only. Separate namespaces from exchange and DAY. Never change their keys.
(function(){
"use strict";
const api="https://muze-toolbox-api.logical-bear-ishi.workers.dev/api/exchange-v2";
const slots={town:"little-town-rikomuze-v1",deadline:"muze-deadline-board:v1"};
const config=t=>"muze-link-v1:"+t;
const get=k=>localStorage.getItem(k);
const encoder=new TextEncoder(),bytes=s=>encoder.encode(s),json=JSON.stringify;
const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes(s))),b=>b.toString(16).padStart(2,"0")).join("");
const b64=a=>{let s="";for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(s)};
const raw=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
function requireThat(ok,msg="記録の形式を確認できません。"){if(!ok)throw Error(msg)}
function normalize(s){
 const k=String(s||"").toUpperCase().replace(/[\s_-]/g,"");
 requireThat(/^MUZE[A-Z2-9]{12}$/.test(k),"MUZE KEYの形式を確認してください。");
 return k.match(/.{4}/g).join("-");
}
function object(v){return v!==null&&typeof v==="object"&&!Array.isArray(v)}
function safe(v,depth=0){
 return !v||typeof v!=="object"||depth<16&&Object.keys(v).every(k=>!["constructor","prototype","__proto__"].includes(k)&&safe(v[k],depth+1));
}
const unique=a=>new Set(a).size===a.length;
const id=x=>typeof x==="string"&&x.length>0&&x.length<=250&&!Object.hasOwn(Object.prototype,x)&&!/[<>"'&\x00-\x1f]/.test(x);
const logId=x=>json([x.id,x.day]);
function validate(t,v){
 requireThat(object(v)&&safe(v));
 if(t==="town"){
  requireThat(Array.isArray(v.tasks)&&v.tasks.length<=3&&v.tasks.every(x=>object(x)&&id(x.id)&&typeof x.name==="string")&&unique(v.tasks.map(x=>x.id)));
  requireThat(Array.isArray(v.log)&&v.log.every(x=>object(x)&&id(x.id)&&typeof x.day==="string"&&/^\d{4}-\d\d-\d\d$/.test(x.day)&&(!x.name||typeof x.name==="string")));
  requireThat((!v.name||typeof v.name==="string")&&(!v.avatar||typeof v.avatar==="string"&&/^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=\s]+$/.test(v.avatar))&&(!v.settings||object(v.settings))&&(!v.townDecor||object(v.townDecor)));
 }else{
  requireThat(t==="deadline"&&(Object.hasOwn(v,"state")||Object.hasOwn(v,"custom")));
  v={...v,state:v.state??{},custom:v.custom??[]};
  const status=x=>(x.status===undefined||["todo","applied","won","lost","paid","watched","skip"].includes(x.status))&&(x.decision===undefined||["","yes","no"].includes(x.decision));
  requireThat(object(v.state)&&Object.entries(v.state).every(([i,x])=>id(i)&&object(x)&&status(x)&&Object.keys(x).every(k=>["status","decision"].includes(k))));
  requireThat(Array.isArray(v.custom)&&v.custom.every(x=>object(x)&&id(x.id)&&status(x)&&typeof (x.short||x.title)==="string"&&(!x.url||/^https?:\/\//i.test(x.url))&&Object.values(x).every(f=>["string","boolean"].includes(typeof f)))&&unique(v.custom.map(x=>x.id)));
 }
 return v;
}
function summary(t,v){
 if(!v)return "記録なし";
 return t==="town"?(v.log.length>=75?"MAP 2 解放済み":"MAP 1")+" ・ "+v.log.length+"回達成 ・ "+v.tasks.length+"タスク":
  "個人設定 "+Object.keys(v.state).length+"件 ・ 追加 "+v.custom.length+"件";
}
function merge(t,primary,other){
 if(!primary||!other)return primary||other;
 const union=(a,b,fn)=>{const ids=new Set(a.map(fn));return a.concat(b.filter(x=>!ids.has(fn(x))))};
 if(t==="town")return validate(t,{...primary,log:union(primary.log,other.log,logId)});
 return validate(t,{...primary,state:{...other.state,...primary.state},custom:union(primary.custom,other.custom,x=>x.id)});
}
async function cipher(key,salt){
 const m=await crypto.subtle.importKey("raw",bytes(key),"PBKDF2",false,["deriveKey"]);
 return crypto.subtle.deriveKey({name:"PBKDF2",hash:"SHA-256",iterations:180000,salt},m,{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
}
async function encrypt(key,data){
 const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
 const plain=bytes(json(data));
 requireThat(plain.length<=824000,"記録が大きすぎます。画像を含む場合はファイルで引き継いでください。");
 const ct=await crypto.subtle.encrypt({name:"AES-GCM",iv},await cipher(key,salt),plain);
 return {v:2,alg:"AES-GCM",kdf:"PBKDF2-SHA256",iter:180000,salt:b64(salt),iv:b64(iv),ct:b64(new Uint8Array(ct))};
}
async function decrypt(key,e){
 requireThat(e&&e.v===2&&e.iter===180000&&e.alg==="AES-GCM"&&e.kdf==="PBKDF2-SHA256"&&typeof e.ct==="string"&&e.ct.length<=1100000);
 const plain=await crypto.subtle.decrypt({name:"AES-GCM",iv:raw(e.iv)},await cipher(key,raw(e.salt)),raw(e.ct));
 return JSON.parse(new TextDecoder().decode(plain));
}
async function request(address,envelope){
 const c=new AbortController(),timer=setTimeout(()=>c.abort(),20000);
 try{
  const headers={"X-MUZE-ID":address};
  if(envelope)headers["Content-Type"]="application/json";
  const r=await fetch(api,{method:envelope?"PUT":"GET",headers,body:envelope?json({envelope}):undefined,signal:c.signal,cache:"no-store",credentials:"omit",referrerPolicy:"no-referrer"});
  requireThat(r.ok,"通信できませんでした。接続を確認してください。");
  const j=await r.json();
  requireThat(j&&(envelope?j.ok===true:typeof j.found==="boolean"));
  return j;
 }finally{clearTimeout(timer)}
}
// Local safety copies. Keep conflicts and first imports, rotate the last automatic copy.
async function archive(mode,records){
 const db=await new Promise((resolve,reject)=>{
  const q=indexedDB.open("muze-record-history-v1",1);
  q.onupgradeneeded=()=>q.result.createObjectStore("copies",{keyPath:"id"});
  q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);
 });
 try{return await new Promise((resolve,reject)=>{
  const tx=db.transaction("copies",mode),s=tx.objectStore("copies");
  const q=records?records.forEach(x=>s.put(x)):s.getAll();
  tx.oncomplete=()=>resolve(q?.result);
  tx.onabort=()=>reject(tx.error);
 })}finally{db.close()}
}
const link=t=>JSON.parse(get(config(t))||"null");
function unchanged(p){
 requireThat(get(slots[p.t])===p.localRaw&&get(config(p.t))===p.linkRaw,"別の画面で変更されました。もう一度比較してください。");
}
async function inspect(t,k){
 requireThat(Object.hasOwn(slots,t));
 const key=normalize(k),localRaw=get(slots[t]),linkRaw=get(config(t)),saved=link(t);
 const local=localRaw===null?null:validate(t,JSON.parse(localRaw));
 const secret="MUZE-TOOL-BOX:RECORDS:1:"+t+":"+key;
 const address=await hash("ID:"+secret);
 const reply=await request(address);
 const packet=reply.found?await decrypt(secret,reply.envelope):null;
 if(reply.found)requireThat(packet&&packet.tool===t&&packet.version===1&&Array.isArray(packet.parents)&&packet.parents.length<=32&&packet.parents.every(x=>/^[a-f0-9]{64}$/.test(x)));
 const remote=packet?validate(t,packet.value):null;
 const a=local?await hash(json(local)):null,b=remote?await hash(json(remote)):null;
 const base=saved?.key===key?saved.base:null;
 let action="conflict";
 if(!a&&!b)action="empty";
 else if(a===b)action="same";
 else if(!base)action=!a?"receive":!b?"send":"conflict";
 else if(b===base&&a)action="send";
 else if(a===base&&b&&packet.parents.includes(base))action="receive";
 const p={t,key,localRaw,linkRaw,local,remote,a,b,base,action,parents:packet?.parents||[],secret,address};
 unchanged(p);return p;
}
async function apply(p,choice,auto=false,canWrite=()=>true){
 const {t,key,a,b,local,remote,base}=p;
 unchanged(p);
 requireThat(["same","send","receive","local","remote"].includes(choice));
 requireThat(choice===p.action||p.action==="conflict"&&["local","remote"].includes(choice)&&local&&remote);
 if(auto)requireThat(base&&choice===p.action);
 const value=choice==="local"?merge(t,local,remote):choice==="remote"?merge(t,remote,local):choice==="receive"?remote:local;
 const digest=await hash(json(value));
 const now=Date.now(),copies=[];
 for(const [source,data,h] of [["local",local,a],["remote",remote,b]]){
  if(data&&h!==digest)copies.push({id:t+":"+(auto?"last":source+":"+h),t,source,data,now});
 }
 if(copies.length)await archive("readwrite",copies);
 const envelope=digest!==b?await encrypt(p.secret,{tool:t,version:1,value,parents:[...new Set([b,a,...p.parents].filter(Boolean))].slice(0,32)}):null;
 if(choice!=="same"){
  const latest=await inspect(t,key);
  requireThat(latest.b===b,"クラウドが更新されました。再確認してください。");
  unchanged(p);requireThat(canWrite(),"編集中のため保留しました。");
  if(envelope){
   await request(p.address,envelope);
   const result=await inspect(t,key);
   requireThat(result.b===digest,"同時に更新されました。再確認してください。");
  }
 }
 unchanged(p);requireThat(canWrite(),"編集中のため保留しました。");
 if(digest!==a){
  localStorage.setItem(slots[t],json(value));
  requireThat(get(slots[t])===json(value),"端末に保存できませんでした。");
 }
 localStorage.setItem(config(t),json({key,base:digest}));
 return digest!==a;
}
function error(e){return e?.name==="Error"?e.message:"同期を確認できませんでした。通信と端末の空き容量を確認してください。"}
window.MuzeRecords={normalize,inspect,apply,summary,merge,link,error,
 stop:t=>localStorage.removeItem(config(t)),copies:async t=>(await archive("readonly")).filter(x=>x.t===t).sort((a,b)=>b.now-a.now)};
const mode=document.currentScript.dataset.watch;
if(window!==window.top){
 document.querySelectorAll("[data-record-link]").forEach(a=>a.style.display="none");
 return;
}
if(!mode||document.querySelector('meta[name="muze-local-preview"]'))return;
const tools=mode==="all"?Object.keys(slots):[mode];
const active=new Set(),timers={},again=new Set();
const ready=()=>!document.hidden&&!document.querySelector("dialog[open],.modal:not([hidden]),iframe,#editDecor[aria-pressed='true']")&&!document.activeElement?.matches("input,textarea,select,[contenteditable=true]");
const notes=Object.create(null);
if(mode==="all"){
 window.MuzeRecords.statusFor=t=>notes[t]||"";
 window.MuzeRecords.refresh=refresh;
 window.addEventListener("muze-record-saved",e=>{
  const t=e.detail;if(tools.includes(t))try{if(link(t))status(t,"端末に保存・同期待ち")}catch{}
 });
 window.addEventListener("storage",e=>{
  for(const t of tools)if(!e.key||e.key===config(t)||e.key===slots[t])status(t,"");
 });
}
function status(t,msg){
 notes[t]=msg;
 document.querySelectorAll('[data-sync-note="'+t+'"]').forEach(el=>el.textContent=msg);
}
async function run(t){
 if(document.hidden)return;
 if(active.has(t)){again.add(t);return}
 const sending=()=>!document.hidden&&mode==="all"&&!!document.querySelector("iframe");
 if(!ready()&&!sending()){
  try{if(link(t))timers[t]=setTimeout(()=>run(t),8000)}catch{}
  return;
 }
 active.add(t);
 try{
  const s=link(t);if(!s){if(mode==="all")status(t,"端末のみ");return}
   if(mode==="all")status(t,"確認中…");
  const p=await inspect(t,s.key);
  if(!p.base||["empty","conflict"].includes(p.action)){status(t,"記録の比較が必要です");return}
  if(p.action==="receive"&&!ready()){
    if(mode==="all"){status(t,"編集中のため保留");timers[t]=setTimeout(()=>run(t),8000)}
    return;
   }
  if(p.action!=="same"&&await apply(p,p.action,true,()=>ready()||p.action==="send"&&sending())){
   if(mode==="town"){location.reload();return}
   window.dispatchEvent(new StorageEvent("storage",{key:slots[t],newValue:get(slots[t]),storageArea:localStorage}));
  }
  status(t,mode==="all"?"同期済み "+new Date().toLocaleTimeString("ja-JP",{hour:"2-digit",minute:"2-digit",hourCycle:"h23"}):"同期済み");
 }catch(e){status(t,"同期を再確認してください")}
 finally{active.delete(t);if(again.delete(t))schedule(t)}
}
function schedule(t){
 clearTimeout(timers[t]);
 timers[t]=setTimeout(()=>run(t),1200);
}
function refresh(){tools.forEach(schedule)}
window.addEventListener("pageshow",refresh);
document.addEventListener("visibilitychange",()=>{if(!document.hidden)refresh()});
window.addEventListener("online",refresh);
window.addEventListener("popstate",refresh);
window.addEventListener("storage",e=>{
 if(mode==="town"&&e.key===slots.town&&ready()&&get(config("town")))location.reload();
});
document.addEventListener("close",refresh,true);
if(mode==="town"){
 const start=getTown();
 function getTown(){try{return get(slots.town)}catch{return null}}
 let snapshot=start;
 window.addEventListener("muze-record-saved",()=>{snapshot=getTown()});
 function checkTown(){
  if(ready()&&snapshot!==getTown()&&get(config("town")))location.reload();
 }
 window.addEventListener("pageshow",checkTown);
 document.addEventListener("visibilitychange",checkTown);
}
window.addEventListener("muze-record-saved",e=>{if(tools.includes(e.detail))schedule(e.detail)});
window.addEventListener("storage",e=>tools.filter(t=>e.key===slots[t]||e.key===config(t)).forEach(schedule));
setInterval(refresh,120000);
})();
