// Per-vault IndexedDB. The synchronous UI reads an isolated working set.
// A successful save/sync waits for the IDB transaction, never just IDBRequest.
(function(root){
  "use strict";
  const LOGS="gain-daily-logs",MARKER="gain-cloud-marker-v2",DRAFT="gain-quick-draft-v1:";
  const DRAFTS="gain-active-drafts-v1";
  const media={__pageBackground:["pageBackground","gain-page-bg-data"],__aiPetIcon:["aiPetIcon","gain-ai-pet-icon"]};
  const tables=["fields","days","common","summary","meta"];
  const name=id=>"gain-records-v1:"+id;
  const dateKey=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
  function cutoff(today=new Date()){
    const d=new Date(today.getFullYear(),today.getMonth(),today.getDate(),12);
    d.setDate(d.getDate()-29);
    return dateKey(d);
  }
  const record=x=>!!x&&typeof x==="object"&&!Array.isArray(x);
  const dayKey=k=>/^\d{4}-\d\d-\d\d$/.test(k);
  const encode=JSON.stringify,decode=JSON.parse;
  const issue=message=>Error(message||"本机记录校验失败，已保留原档。请勿清除网站数据。");
  const stale=()=>issue("其他页面已修改本机记录。请先导出本页改动，再重新载入。");
  const managed=k=>k===LOGS||k==="training-before-mcp-v2"||
    (k.startsWith("gain-")&&!k.startsWith("gain-cloud-v2-pending:")&&k!=="gain-account-loaded-v2");
  const validLogs=logs=>record(logs)&&Object.entries(logs).every(([d,value])=>
    dayKey(d)&&record(value)&&(!value.date||value.date===d));
  const pair=(a,b)=>encode(encode(a)===encode(b)?[a]:[a,b]);
  // PostgreSQL JSONB can change key order. Only compare data, never timestamps
  // alone. Keep all differing values until a verified checkpoint matches.
  function equal(a,b){
    if(a===b)return true;
    if(Array.isArray(a))return Array.isArray(b)&&a.length===b.length&&a.every((v,i)=>equal(v,b[i]));
    if(!record(a)||!record(b))return false;
    const keys=Object.keys(a);
    return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&equal(a[k],b[k]));
  }
  function parts(raw){
    if(!raw)return [null,null];
    const values=decode(raw);
    return [values[0],values.length===1?values[0]:values[1]];
  }

  function connect(id,create){
    return new Promise((resolve,reject)=>{
      let done=false;
      const stop=e=>{done=true;clearTimeout(timer);reject(e);};
      const timer=setTimeout(()=>stop(issue("打开训练数据库超时，请关闭旧页面后重试。")),10000);
      const open=root.indexedDB.open(name(id),1);
      open.onblocked=()=>stop(issue("训练数据库被其他页面占用，请关闭旧页面后重试。"));
      open.onupgradeneeded=()=>{
        if(!create||done){open.transaction.abort();return;}
        for(const k of tables)open.result.createObjectStore(k);
      };
      open.onsuccess=()=>{
        clearTimeout(timer);
        const db=open.result;
        if(done){db.close();return;}
        db.onversionchange=()=>db.close();
        resolve(db);
      };
      open.onerror=()=>stop(issue("无法打开本机训练数据库，请检查浏览器存储权限并保留网站数据。"));
    });
  }
  async function remove(id){
    if(!root.indexedDB)return;
    return new Promise((resolve,reject)=>{
      const r=root.indexedDB.deleteDatabase(name(id));
      r.onsuccess=()=>resolve();
      r.onblocked=()=>reject(issue("请关闭仍在使用此存档的页面，再移除本机副本。"));
      r.onerror=()=>reject(r.error);
    });
  }
  function read(db,stores=tables){
    return new Promise((resolve,reject)=>{
      const tx=db.transaction(stores,"readonly"),out={};
      for(const store of stores){
        const table=tx.objectStore(store),keys=table.getAllKeys(),values=table.getAll();
        values.onsuccess=()=>{out[store]=new Map(keys.result.map((k,i)=>[k,values.result[i]]));};
      }
      tx.oncomplete=()=>resolve(out);
      tx.onabort=()=>reject(tx.error||issue());
    });
  }
  // Each request reads the revision inside the SAME write transaction. A
  // delayed operation can neither overwrite another tab nor cross an account.
  function write(db,ops,expected,guard){
    return new Promise((resolve,reject)=>{
      const scope=[...new Set(["meta",...ops.map(([table])=>table)])];
      let tx,failure;
      try{tx=db.transaction(scope,"readwrite",{durability:"strict"});}
      catch(e){if(e.name!=="TypeError")throw e;tx=db.transaction(scope,"readwrite");}
      const meta=tx.objectStore("meta"),revision=meta.get("revision");
      revision.onsuccess=()=>{
        try{
          guard();
          if((revision.result??0)!==expected)throw stale();
          for(const [table,k,v] of ops){
            const store=tx.objectStore(table);
            if(v===null)store.delete(k);else store.put(v,k);
          }
          meta.put(expected+1,"revision");
        }catch(e){failure=e;tx.abort();}
      };
      tx.oncomplete=()=>resolve();
      tx.onabort=()=>reject(failure||tx.error||issue());
    });
  }

  function asLogs(map){
    return Object.fromEntries(Array.from(map,([d,raw])=>[d,decode(raw)]));
  }
  async function guest(id,allowed,guard){
    const db=await connect(id,false);
    try{
      const {fields,days,meta}=await read(db,["fields","days","meta"]);
      guard();
      if(meta.get("id")!==id||meta.get("uid")!=="")throw issue();
      const out=new Map([...fields].filter(([k])=>allowed(k)));
      if(days.size)out.set(LOGS,encode(asLogs(days)));
      return out;
    }finally{db.close();}
  }
  async function open({id,uid,readOnly,guard,installed,legacy,activate,notify,onFailure,inFlight}){
    guard();
    const db=await connect(id,!installed&&!readOnly);
    let state;
    try{
      state=await read(db);
      guard();
      if(!installed){
        if(readOnly)throw issue();
        const raw=legacy.get(LOGS),logs=raw===undefined?{}:decode(raw);
        if(!validLogs(logs))throw issue("旧训练日志的日期或格式异常，原件未删除。");
        const entries=[...legacy].filter(([k])=>managed(k)&&k!==LOGS);
        if(!state.meta.has("revision")){
          const ops=[["meta","id",id],["meta","uid",uid],["meta","logs",raw!==undefined],
            ["meta","legacyBase",uid&&legacy.has(MARKER)?true:null],
            ...entries.map(([k,v])=>["fields",k,v]),...Object.entries(logs).map(([d,v])=>["days",d,encode(v)])];
          await write(db,ops,0,guard);
          state=await read(db);
        }
        // Reopening after an interrupted cutover is safe only for an exact
        // read-back. Never prefer an empty DB over an existing source.
        if(state.days.size!==Object.keys(logs).length||state.fields.size!==entries.length||
          Object.entries(logs).some(([d,v])=>state.days.get(d)!==encode(v))||
          entries.some(([k,v])=>state.fields.get(k)!==v))throw issue();
      }
      if(state.meta.get("id")!==id||state.meta.get("uid")!==uid||!Number.isSafeInteger(state.meta.get("revision")))throw issue();
      guard();
      if(!installed)activate();
    }catch(e){db.close();throw e;}

    let staged=null,pending=[],scheduled=false,failed=null,writing=0,last=Promise.resolve(),serialized,dayRevision=0;
    const value=(table,k)=>state[table].get(k);
    const marker=()=>decode(value("fields",MARKER)||"{}");
    const head=()=>decode(value("meta","checkpoint")||"null");
    const revision=()=>value("meta","revision");
    const assertWrite=()=>{
      guard();
      if(readOnly)throw issue("只读连接不能修改存档。");
      if(failed)throw failed;
    };
    function submit(){
      scheduled=false;
      if(!pending.length||failed)return;
      const ops=pending,expected=revision();
      pending=[];
      state.meta.set("revision",expected+1);
      writing++;
      const submitted=write(db,ops,expected,guard).then(()=>{
        try{notify?.(expected+1);}catch{/* Version checks never depend on notifications. */}
      },error=>{
        if(!failed){
          failed=error?.name==="QuotaExceededError"?
            issue("本机空间不足，最新更改尚未保存。请立即导出本页记录，保留本站数据。"):error;
          onFailure?.(failed);
        }
      }).finally(()=>{writing--;});
      last=Promise.all([last,submitted]).then(()=>{});
    }
    async function flush(){
      do{submit();await last;}while(!failed&&(pending.length||writing));
      if(failed)throw failed;
      guard();
    }
    function apply(ops){
      assertWrite();
      for(const [table,k,v] of ops){
        const map=state[table];
        if(v===null?!map.has(k):map.get(k)===v)continue;
        if(v===null)map.delete(k);else map.set(k,v);
        if(table==="days"||table==="meta"&&k==="logs"){serialized=undefined;dayRevision++;}
        if(table==="summary")dayRevision++;
        pending.push([table,k,v]);
      }
      if(pending.length&&!scheduled){scheduled=true;queueMicrotask(submit);}
    }
    const prefix=DRAFT+encodeURIComponent(uid||"local")+":";
    function draftKeys(){return [...state.fields.keys()].filter(k=>k.startsWith(prefix));}
    function getItem(key){
      guard();
      if(key===DRAFTS)return encode(Object.fromEntries(draftKeys().map(k=>[k.slice(prefix.length),decode(value("fields",k))])));
      if(key!==LOGS)return value("fields",key)??null;
      if(!value("meta","logs")&&!state.days.size)return null;
      // Only legacy string consumers (backup & inspection) need this view.
      return serialized??=encode(asLogs(state.days));
    }
    const keys=()=>[...state.fields.keys(),...(state.days.size||value("meta","logs")?[LOGS]:[])];
    // Only touched dates are decoded. Reading one plan card does not clone,
    // normalize or serialize the rest of the archive.
    const lazy=new WeakMap();
    function logs(normalize){
      guard();
      const out={},refs=new Map();
      lazy.set(out,refs);
      for(const [date,text] of state.days){
        const assign=v=>Object.defineProperty(out,date,{value:v,writable:true,enumerable:true,configurable:true});
        const get=()=>{
          const v=decode(text),log=normalize?normalize(v):v;
          assign(log);return log;
        };
        refs.set(date,{text,get});
        Object.defineProperty(out,date,{get,set:assign,enumerable:true,configurable:true});
      }
      return out;
    }
    function writeLogs(raw,ops,restoring){
      const data=typeof raw==="string"?decode(raw):raw??{};
      if(!record(data))throw issue();
      const refs=lazy.get(data);
      // A month can arrive between opening an editor and saving it. The
      // editor has no authority over dates it has never seen.
      for(const [date,current] of state.days){
        if(Object.hasOwn(data,date)||refs&&!refs.has(date))continue;
        if(refs&&refs.get(date).text!==current)throw stale();
        ops.push(["days",date,null]);
      }
      for(const date of Object.keys(data)){
        const ref=refs?.get(date);
        if(refs&&ref?.text!==state.days.get(date))throw stale();
        if(ref&&ref.get===Object.getOwnPropertyDescriptor(data,date).get)continue;
        const log=data[date];
        if(!dayKey(date)||!record(log)||log.date&&log.date!==date)throw issue();
        if(!restoring&&state.summary.has(date))throw issue("请先联网载入 "+date.slice(0,7)+" 的记录，再修改这一天。");
        const text=encode(log);
        if(text!==state.days.get(date))ops.push(["days",date,text]);
      }
      ops.push(["meta","logs",raw!==null]);
    }
    function checkpointOps({checkpoint,wire,slot},ops){
      const {dailyLogs,...base}=checkpoint.base;
      const row=wire&&wire.cloud_v2?{
        user_id:wire.user_id,id:wire.id,updated_at:wire.columnUpdatedAt||wire.updated_at,
        cloud_v2:wire.cloud_v2,form_json:{...wire.form_json},history_json:wire.history_json,
        plan_template_json:wire.plan_template_json,plan_checks_json:wire.plan_checks_json,
        cacheScope:{media:wire.cacheScope?.media||[]}
      }:null;
      const common=new Map();
      if(row){
        if(!uid||row.user_id!==uid||row.cloud_v2.epoch!==checkpoint.epoch)throw issue();
        row.embedded=Object.hasOwn(row.form_json,"__dailyLogs");
        delete row.form_json.__dailyLogs;
        if(row.form_json.__aiSettings?.apiKey){
          row.cacheScope.settings=true;
          row.form_json.__aiSettings={...row.form_json.__aiSettings,apiKey:""};
        }
      }
      for(const [name,[field]] of Object.entries(media)){
        if(base[field]||row?.form_json[name])common.set(name,pair(base[field],row?.form_json[name]));
        delete base[field];
        if(row)delete row.form_json[name];
      }
      for(const d of new Set([...Object.keys(dailyLogs),...Object.keys(wire?.daily_logs_json||{})])){
        common.set(d,pair(dailyLogs[d],wire?.daily_logs_json?.[d]));
      }
      const omitted=new Set(wire?.cacheScope?.dates||[]);
      for(const d of state.summary.keys())if(!omitted.has(d)||common.has(d))ops.push(["summary",d,null]);
      for(const k of state.common.keys())if(!common.has(k))ops.push(["common",k,null]);
      for(const [k,v] of common)if(v!==value("common",k))ops.push(["common",k,v]);
      ops.push(["meta","checkpoint",encode({...checkpoint,slot,base,wire:row})]);
    }
    function commit(batch){
      assertWrite();
      const ops=[],m=batch.get(MARKER),next=m?decode(m):null;
      const restoring=next?.version&&next.owner===uid&&staged&&
        next.version===staged.checkpoint.version&&next.slot===staged.slot&&next.epoch===staged.checkpoint.epoch;
      if(restoring)checkpointOps(staged,ops);
      for(const [k,v] of batch){
        if(!managed(k))throw issue();
        if(k===LOGS)writeLogs(v,ops,restoring);
        else if(k===DRAFTS){
          // Profile identifiers never travel with a draft. A synchronized
          // consume/cancel and the matching new day belong to the same batch.
          const incoming=decode(v||"{}");
          if(!record(incoming))throw issue();
          for(const id of draftKeys())if(!Object.hasOwn(incoming,id.slice(prefix.length)))ops.push(["fields",id,null]);
          for(const [suffix,draft] of Object.entries(incoming)){
            if(!/^\d{4}-\d\d-\d\d:.+/.test(suffix)||!record(draft)||!Array.isArray(draft.rows)||
              draft.rows.length>200||!draft.version)throw issue("训练草稿格式异常，未覆盖本机内容。");
            ops.push(["fields",prefix+suffix,encode(draft)]);
          }
        }
        else ops.push(["fields",k,v]);
      }
      apply(ops);
      if(batch.has(MARKER))staged=null;
    }
    function stage(slot,checkpoint,wire){
      assertWrite();
      if(!uid||!checkpoint?.version||!checkpoint.base?.dailyLogs)throw issue();
      staged={slot,checkpoint,wire};
    }
    function commonSnapshot(m=marker()){
      guard();
      const h=head();
      if(!h||m.owner!==uid||m.version!==h.version||m.epoch!==h.epoch||(m.slot||0)!==h.slot)return null;
      const {wire,slot,...checkpoint}=h;
      const base=checkpoint.base;
      base.dailyLogs={};
      if(wire){
        wire.daily_logs_json={};
        if(wire.embedded)wire.form_json.__dailyLogs=wire.daily_logs_json;
        delete wire.embedded;
        wire.cacheScope.dates=[...state.summary.keys()];
      }
      for(const [k,text] of state.common){
        const [a,b]=parts(text);
        if(dayKey(k)){
          if(a)base.dailyLogs[k]=a;
          if(wire&&b)wire.daily_logs_json[k]=b;
        }else if(media[k]){
          base[media[k][0]]=a||"";
          if(wire&&b!==null)wire.form_json[k]=b;
        }
      }
      for(const [name,[field]] of Object.entries(media)){
        base[field]??="";
        if(wire&&wire.cacheScope.media.includes(name))wire.form_json[name]="";
      }
      return {checkpoint,wire};
    }
    function inventory(now=new Date()){
      guard();
      const m=marker(),h=head(),min=cutoff(now);
      const trusted=!!(uid&&h?.wire?.form_json.__syncRevision&&h.wire.embedded&&
        m.owner===uid&&m.version===h.version&&m.epoch===h.epoch&&m.slot===h.slot);
      const drafts=[...state.fields.keys()].filter(k=>k.startsWith(DRAFT));
      const session=decode(value("fields","gain-training-session")||"null");
      const localDrafts=decode(getItem(DRAFTS)),baseline=trusted?h.base.quickDrafts||{}:{};
      const draftIds=new Set([...Object.keys(localDrafts),...Object.keys(baseline)]);
      const pendingDrafts=[...draftIds].filter(k=>!equal(localDrafts[k],baseline[k])).length+
        Number(!equal(session,trusted?h.base.trainingSession??null:null));
      const protectedDates=new Set(drafts.map(k=>k.split(":")[2]));
      if(session?.date)protectedDates.add(session.date);
      const eligible=[],changed=[],assets=[];
      const uploading=!!inFlight?.();
      const safe=trusted&&!m.hold&&!m.unresolved&&!failed&&!uploading;
      for(const d of new Set([...state.days.keys(),...[...state.common.keys()].filter(dayKey)])){
        const current=value("days",d),raw=value("common",d);
        const [a,b]=parts(raw);
        const synced=trusted&&current&&a&&b&&equal(a,b)&&(current===encode(a)||equal(a,decode(current)));
        if(!synced)changed.push(d);
        else if(safe&&d<min&&!protectedDates.has(d))eligible.push(d);
      }
      for(const [name,[,key]] of Object.entries(media)){
        const [a,b]=parts(value("common",name));
        if(safe&&a&&b===a&&value("fields",key)===a)assets.push(name);
      }
      return {trusted,safe,eligible,changed,assets,protectedDates,uploading,drafts:drafts.length+Number(!!session),pendingDrafts,min,
        cached:state.days.size,archived:state.summary.size,dirty:!!m.dirty,held:!!m.hold,conflicts:m.unresolved||0,
        revision:trusted?h.wire.form_json.__syncRevision:null,media:h?.wire?.cacheScope.media||[]};
    }
    function bytes(){
      guard();
      const utf=new TextEncoder(),byStore={};
      for(const table of tables){
        let n=0;
        for(const [k,v] of state[table])n+=utf.encode(k).length+utf.encode(String(v)).length;
        byStore[table]=n;
      }
      return byStore;
    }
    async function trim(summarize,{images=false,keepMonth="",pinned=new Set(),now=new Date()}={}){
      await flush();
      const info=inventory(now),ops=[];
      if(!info.safe)return {days:0,images:0};
      let count=0;
      for(const d of info.eligible){
        if(pinned.has(d)||keepMonth&&d.startsWith(keepMonth+"-"))continue;
        const summary=summarize(d,decode(value("days",d)));
        if(!record(summary))continue;
        ops.push(["summary",d,encode(summary)],["days",d,null],["common",d,null]);
        count++;
      }
      if(images&&info.assets.length){
        const h=head();
        for(const k of info.assets){
          h.wire.cacheScope.media.push(k);
          ops.push(["fields",media[k][1],null],["common",k,null]);
        }
        ops.push(["meta","checkpoint",encode(h)]);
      }
      if(ops.length){apply(ops);await flush();}
      return {days:count,images:images?info.assets.length:0};
    }
    async function acceptMonth(month,revision,logs){
      assertWrite();
      if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))throw issue();
      return acceptDates([...state.summary.keys()].filter(d=>d.startsWith(month+"-")),revision,logs);
    }
    async function acceptDates(dates,revision,logs){
      assertWrite();
      if(!revision||inventory().revision!==revision||!validLogs(logs))throw stale();
      const ops=[];
      for(const d of dates){
        if(!state.summary.has(d)||!logs[d]||state.days.has(d)||state.common.has(d))throw issue("历史月份返回不完整，已保留本机数据。");
        ops.push(["days",d,encode(logs[d])],["common",d,pair(logs[d],logs[d])],["summary",d,null]);
      }
      if(ops.length){apply(ops);await flush();}
      return ops.length/3;
    }
    async function acceptImages(revision,images){
      assertWrite();
      if(!revision||inventory().revision!==revision)throw stale();
      const ops=[],h=head(),names=h.wire.cacheScope.media;
      for(const [k,v] of Object.entries(images)){
        if(!names.includes(k)||!media[k]||!v||value("fields",media[k][1]))throw stale();
        ops.push(["fields",media[k][1],v],["common",k,pair(v,v)]);
        names.splice(names.indexOf(k),1);
      }
      ops.push(["meta","checkpoint",encode(h)]);
      apply(ops);await flush();
    }
    async function refresh(version){
      guard();
      if(version<=revision())return [];
      await flush();
      const data=await read(db);
      guard();
      if(failed||writing||pending.length||data.meta.get("revision")<=revision())return [];
      if(data.meta.get("id")!==id||data.meta.get("uid")!==uid)throw issue();
      const changed=[...new Set([...state.fields.keys(),...data.fields.keys()])].filter(k=>state.fields.get(k)!==data.fields.get(k));
      if(state.days.size!==data.days.size||[...data.days].some(([d,v])=>state.days.get(d)!==v))changed.push(LOGS);
      state=data;serialized=undefined;dayRevision++;
      return changed;
    }
    // Only called after a confirmed local reset. Cache cleanup never uses it.
    function resetIndex(){
      staged=null;
      apply([...[...state.common.keys()].map(k=>["common",k,null]),
        ...[...state.summary.keys()].map(k=>["summary",k,null]),["meta","checkpoint",null],
        ["fields",MARKER,null],["fields","gain-sync-verified-at",null]]);
    }
    async function retireLegacyBase(remove){
      if(!value("meta","legacyBase"))return;
      await flush();
      const verified=commonSnapshot();
      if(!verified?.wire||!inventory().safe)return;
      const saved=await read(db,["meta","fields","common"]);
      guard();
      if(saved.meta.get("revision")!==revision()||saved.fields.get(MARKER)!==value("fields",MARKER)||
          saved.meta.get("checkpoint")!==value("meta","checkpoint")||saved.common.size!==state.common.size||
          [...saved.common].some(([k,v])=>value("common",k)!==v))return;
      await remove();
      apply([["meta","legacyBase",null]]);
      await flush();
    }
    return Object.freeze({getItem,keys,logs,commit,flush,stage,commonSnapshot,inventory,bytes,
      trim,acceptMonth,acceptDates,acceptImages,refresh,resetIndex,retireLegacyBase,close:()=>db.close(),
      summaries(){guard();return asLogs(state.summary);},
      summary(date){guard();const v=value("summary",date);return v?decode(v):null;},
      hasMonth(month){guard();for(const d of state.summary.keys())if(d.startsWith(month+"-"))return true;return false;},
      cold(date){guard();return state.summary.has(date);},
      get dayRevision(){return dayRevision;},get hasDays(){return !!state.days.size;},
      get busy(){return !!(pending.length||writing);},get revision(){return revision();},get error(){return failed;}});
  }
  root.TrainingCache=Object.freeze({open,remove,guest,cutoff,managed});
})(window);
