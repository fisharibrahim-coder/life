/* Dorra app – family sync through Supabase (outside Claude).
   Gives the app the same small db interface it uses inside Claude:
   doc(path) / collection(path) with get, set, update, onSnapshot. */
(function(){
const SB_URL="https://pmmfgycssyrlgqkfyqns.supabase.co";
const SB_KEY="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBtbWZneWNzc3lybGdxa2Z5cW5zIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc2MzA5MjgsImV4cCI6MjExMzIwNjkyOH0.sswCFxwZg16FYcH5JxQt8KcMhALRO7co0uoHj7R5knI";
const CK="dorra-family",CACHE="dorra-cloud-cache",PEND="dorra-cloud-pending",CUR="dorra-cloud-cursor";
const ls={get:(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:v}catch(e){return d}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}},del:k=>{try{localStorage.removeItem(k)}catch(e){}}};

function rpc(fn,body){
  return fetch(SB_URL+"/rest/v1/rpc/"+fn,{method:"POST",headers:{apikey:SB_KEY,Authorization:"Bearer "+SB_KEY,"Content-Type":"application/json"},body:JSON.stringify(body)})
    .then(async r=>{if(!r.ok){const t=await r.text();const e=new Error(t);e.status=r.status;e.badCode=/bad code/.test(t);throw e}return r.json()});
}
async function check(code){try{await rpc("dorra_all",{code});return true}catch(e){if(e.badCode)return false;throw e}}

function merge(a,b){const o={...(a||{})};for(const k in b){const v=b[k];o[k]=(v&&typeof v==="object"&&!Array.isArray(v)&&o[k]&&typeof o[k]==="object"&&!Array.isArray(o[k]))?merge(o[k],v):v}return o}

function open(){
  const code=ls.get(CK,null);if(!code)return null;
  let store=new Map();try{store=new Map(JSON.parse(ls.get(CACHE,"[]")))}catch(e){}
  let pend={};try{pend=JSON.parse(ls.get(PEND,"{}"))}catch(e){}
  let fromCache=true,flushing=false;const subs=[];
  const save=()=>{ls.set(CACHE,JSON.stringify([...store]));ls.set(PEND,JSON.stringify(pend))};
  const last=p=>p.split("/").pop();
  const docSnap=p=>{const d=store.get(p);return Object.freeze({id:last(p),exists:store.has(p),data:()=>d===undefined?undefined:JSON.parse(JSON.stringify(d)),metadata:{fromCache,hasPendingWrites:!!pend[p]}})};
  const colSnap=c=>{const docs=[...store.keys()].filter(k=>k.startsWith(c+"/")&&!k.slice(c.length+1).includes("/")).sort().map(docSnap);return{docs,size:docs.length,empty:!docs.length,docChanges:()=>[],metadata:{fromCache,hasPendingWrites:docs.some(d=>d.metadata.hasPendingWrites)}}};
  const notify=()=>subs.forEach(s=>{try{s.next(s.kind==="doc"?docSnap(s.path):colSnap(s.path))}catch(e){console.warn(e)}});
  async function flush(){
    if(flushing)return;flushing=true;
    try{for(const p of Object.keys(pend)){await rpc("dorra_put",{code,p,d:store.get(p)??{}});delete pend[p];save()}}
    catch(e){if(e.badCode)window.dispatchEvent(new Event("dorra-badcode"))}
    finally{flushing=false}
  }
  let cursor=ls.get(CUR,null),busy=false;
  async function refresh(full){
    if(busy)return;busy=true;
    try{
      if(full||!cursor){
        const rows=await rpc("dorra_all",{code});const next=new Map();
        for(const r of rows){if(!(r.data&&r.data._deleted))next.set(r.path,r.data);if(!cursor||r.updated_at>cursor)cursor=r.updated_at}
        for(const p of Object.keys(pend))next.set(p,store.get(p));
        store=next;
      }else{
        /* only what changed since the last check: keeps downloads tiny */
        const rows=await rpc("dorra_since",{code,since:cursor});
        for(const r of rows){if(!pend[r.path]){if(r.data&&r.data._deleted)store.delete(r.path);else store.set(r.path,r.data)}if(r.updated_at>cursor)cursor=r.updated_at}
      }
      if(cursor)ls.set(CUR,cursor);
      const changed=fromCache||true;fromCache=false;save();notify();flush();window.dispatchEvent(new Event("dorra-synced"));
    }catch(e){if(e.badCode)window.dispatchEvent(new Event("dorra-badcode"))}
    finally{busy=false}
  }
  function put(p,d){store.set(p,d);pend[p]=1;save();notify();flush();return Promise.resolve()}
  function sub(kind,path,next,err){const s={kind,path,next,err};subs.push(s);setTimeout(()=>next(kind==="doc"?docSnap(path):colSnap(path)),0);return()=>{const i=subs.indexOf(s);if(i>=0)subs.splice(i,1)}}
  function ref(path){return{id:last(path),path,
    get:async()=>docSnap(path),
    set:d=>put(path,JSON.parse(JSON.stringify(d))),
    update:d=>put(path,merge(store.get(path),JSON.parse(JSON.stringify(d)))),
    delete:()=>{store.delete(path);pend[path]=1;save();notify();return rpc("dorra_put",{code,p:path,d:{_deleted:true}}).catch(()=>{})},
    onSnapshot:(n,e)=>sub("doc",path,n,e),
    collection:p=>col(path+"/"+p)}}
  function col(path){return{path,doc:id=>ref(path+"/"+(id||("x"+Date.now().toString(36)+Math.random().toString(36).slice(2,6)))),
    onSnapshot:(n,e)=>sub("col",path,n,e),get:async()=>colSnap(path),
    where(){return this},orderBy(){return this},limit(){return this},
    add:async d=>{const r=ref(path+"/x"+Date.now().toString(36));await r.set(d);return r}}}
  refresh(true);
  setInterval(()=>{if(!document.hidden)refresh()},20000);
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)refresh()});
  addEventListener("online",refresh);
  return{doc:ref,collection:col,refresh};
}
window.DorraCloud={open,check,
  setCode:c=>ls.set(CK,c),getCode:()=>ls.get(CK,null),
  forget:()=>{ls.del(CK);ls.del(CACHE);ls.del(PEND);ls.del(CUR)},
  makeCode:(u,p)=>String(u||"").trim().toLowerCase()+":"+String(p||""),
  changePassword:(oldC,newC)=>rpc("dorra_change_password",{old_code:oldC,new_code:newC})};
})();
