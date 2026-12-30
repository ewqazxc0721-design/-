// One-way, user-selected training imports. Never read credentials, pairing,
// chat, health authorizations or connection settings from a different profile.
window.TrainingCopies=(()=>{
  "use strict";
  const ledgerKey="gain-training-copy-index-v1";
  const uuid=()=>crypto.randomUUID();
  const fields=["dailyLogs","history","form","planTemplate","personalEquipment","customExerciseLibrary"];
  const catalog=t=>trainingTemplateCatalog(t,t.days).modules;
  const copy=x=>JSON.parse(JSON.stringify(x));
  const getSource=(kind,id)=>kind==="legacy"?window.TrainingVault.legacy():window.TrainingVault.guest(id);
  function snapshot(src){
    if(!src)throw Error("来源已变化，请重新查看。");
    const schema=createAppStateSchema(),raw={};
    for(const k of fields){
      const value=src.getItem(schema[k].key);
      if(value===null)continue;
      try{JSON.parse(value);}catch{throw Error("来源格式异常，未写入。");}
      raw[k]=schema[k].read(value);
    }
    const s=normalizeAppStateSnapshot(raw);
    if(!raw.planTemplate)s.planTemplate=null;
    return Object.fromEntries(fields.map(k=>[k,s[k]]));
  }
  const label=(type,info)=>({date:"训练日志",module:"训练模板",stock:"器材规格",history:"周记录",form:"周反馈",action:"自定义动作"}[type]+" · "+info);
  const cleanFeedback=row=>Object.fromEntries(Object.keys(defaultForm).filter(k=>Object.hasOwn(row,k)).map(k=>[k,row[k]]));
  const identity=(src,k,key)=>JSON.stringify([src.id,k,key]);
  async function fingerprint(value){
    const data=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify(value)));
    return Array.from(new Uint8Array(data),b=>b.toString(16).padStart(2,'0')).join("");
  }
  const stale=()=>Error("来源、目标存档或登录已变，请重新核对。");
  let current;
  async function list(kind,id){
    if(kind==="guest")await window.TrainingVault.prepareGuests?.();
    const vault=window.TrainingVault,uid=vault.uid,src=getSource(kind,id);
    if(!uid||!vault.active(uid)||!src)throw stale();
    const source=snapshot(src);
    const months=new Set(Object.keys(source.dailyLogs).filter(d=>vault.cache?.cold(d)).map(d=>d.slice(0,7)));
    for(const month of months)await window.TrainingHistory.month(month);
    const local=appState.load(),marker=readSyncMarker();
    const index=localStorage.getItem(ledgerKey)||"{}",ledger=JSON.parse(index);
    const entries=[],templates=catalog(local.planTemplate);
    function add(type,key,info,value,overlap=false){
      entries.push({type,key,title:label(type,info),value,overlap,ref:identity(src,type,key)});
    }
    const describe=log=>asArray(log?.exerciseEntries).map(entry=>{
      const sets=window.TrainingCore.trainingSets(entry,log);
      return !sets.length?"":(entry.displayNameSnapshot||entry.exerciseKey||"动作")+" "+sets.map(set=>
        set.reps!=null?set.reps+"次":set.durationSeconds!=null?set.durationSeconds+"秒":"1组").join(" / ");
    }).filter(Boolean).join("、")||"无逐组明细";
    for(const [date,log] of Object.entries(source.dailyLogs)){
      if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!log||isInitialTrainingShell(log))continue;
      const existing=local.dailyLogs[date];
      const n=asArray(log.exerciseEntries).reduce((a,e)=>a+window.TrainingCore.trainingSets(e,log).length,0);
      add("date",date,date+" · "+n+" 组",log,!!existing&&!isInitialTrainingShell(existing)||!!local.recordDeletions?.["day:"+date]);
    }
    if(source.planTemplate)for(const [key,m] of catalog(source.planTemplate)){
      if([...templates.values()].some(x=>sameCloudValue({...x,id:""},{...m,id:""})))continue;
      add("module",key,m.name,m,[...templates.values()].some(x=>x.name===m.name));
    }
    for(const [key,count] of Object.entries(source.personalEquipment||{})){
      if((local.personalEquipment[key]||0)<count)add("stock",key,key+" × "+count,count,!!local.personalEquipment[key]);
    }
    for(const act of source.customExerciseLibrary){
      if(!act.exerciseKey||local.customExerciseLibrary.some(x=>sameCloudValue(x,act)))continue;
      add("action",act.exerciseKey,act.displayName,act,local.customExerciseLibrary.some(x=>x.exerciseKey===act.exerciseKey));
    }
    for(const [i,row] of source.history.entries()){
      const ref=row.id||String(i);
      add("history",ref,row.weekLabel||row.date||String(i+1),row,local.history.some(x=>x.id===ref||x.weekLabel&&x.weekLabel===row.weekLabel));
    }
    const form=cleanFeedback(source.form);
    if(Object.values(form).some(Boolean))add("form","current",form.weekLabel||"当前填写",form,Object.values(cleanFeedback(local.form)).some(Boolean));
    const sigs=await Promise.all(entries.map(e=>fingerprint(e.value)));
    const rows=entries.map((e,i)=>({...e,hash:sigs[i]})).filter(e=>ledger[e.ref]?.hash!==e.hash);
    for(const r of rows){
      const previous=ledger[r.ref];
      if(!previous||r.type!=="date")continue;
      const log=local.dailyLogs[r.key];
      r.blocked="已复制的训练在账号中发生变化或缺少来源，已保留双方记录。";
      if(!log||!previous.links||!previous.targetHash||local.recordDeletions?.["day:"+r.key])continue;
      const ids=new Map(previous.links);
      const linked=previous.targets||[];
      const matched=asArray(log.exerciseEntries).filter(e=>linked.includes(e.id));
      if(await fingerprint(previous.detached?matched:log)!==previous.targetHash)continue;
      const candidate=remap(r.value,new Map(),ids);
      const entries=asArray(candidate.exerciseEntries);
      if(!linked.every(id=>entries.filter(e=>e.id===id).length===1))continue;
      if(previous.detached&&(!linked.length||!entries.length))continue;
      const wrap=exerciseEntries=>({dailyLogs:{[r.key]:{exerciseEntries}}});
      const diff=compareTrainingSets(wrap(matched),wrap(entries))[0];
      if(diff?.removed||diff?.unmatched){
        r.blocked="来源中的组已移除或无法对应，保留双方原记录。";
        continue;
      }
      if(previous.detached&&!diff){r.blocked="原记录与账号同日训练已合并，未重复追加。";continue;}
      r.blocked="";
      r.update=(previous.detached?"仅更新已复制的训练动作":"更新原副本")+" · 新增 "+(diff?.added||0)+" 组，修改 "+((diff?.changed||0)+(diff?.filled||0))+" 组";
      r.overlap=false;
    }
    for(const r of rows)if(r.type==="date"&&r.overlap&&!r.blocked){
      if(local.recordDeletions?.["day:"+r.key])r.blocked="此日期在当前账号已删除，请先核对删除记录。";
      else r.comparison="当前账号 · "+describe(local.dailyLogs[r.key])+"\n来源 · "+describe(r.value);
    }
    if(!vault.active(uid))throw stale();
    const token=uuid();
    current={token,kind,source,src,local,marker,index,ledger,rows,uid,at:Date.now()};
    return {token,id:src.id,account:cloudAccountLabel||uid,kind,
      guests:kind==="guest"?vault.guests().map(v=>v.id):[],
      items:rows.map(e=>({title:e.title,comparison:e.comparison,blocked:e.blocked,update:e.update,changed:!!ledger[e.ref],overlap:e.overlap,type:e.type}))};
  }
  function remap(value,actions,ids,field=""){
    if(Array.isArray(value))return value.map(x=>remap(x,actions,ids,field));
    if(value&&typeof value==="object")return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,remap(v,actions,ids,k)]));
    if(typeof value!=="string")return value;
    if(["exerciseKey","exerciseKeys","actionKey"].includes(field))return actions.get(value)||value;
    if(/^(id|itemId|entryId|setId|recordId|sessionId|trainingSessionId|rowId|rowIds|sourceEntryId|planItemId|moduleId|templateId|revisionId|previousPlanItemId)$/.test(field)&&value){
      if(!ids.has(value))ids.set(value,uuid());
      return ids.get(value);
    }
    return value;
  }
  function appendLog(existing,incoming){
    const next=copy(existing);
    // Detached extra exercises must never complete a same-position planned item.
    const incomingEntries=asArray(incoming.exerciseEntries).map(e=>({...e,planItemId:null,
      previousPlanItemId:e.planItemId||null,planCheckKey:null,sourcePlanItemIndex:null,reconciliationState:"detached"}));
    next.exerciseEntries=[...asArray(next.exerciseEntries),...incomingEntries];
    for(const k of ["records","aiCaptureRecords","extraTrainingEvents","feedbackEvents"]){
      next[k]=[...asArray(next[k]),...asArray(incoming[k]).map(r=>({...r,planItemId:null,planCheckKey:null}))];
    }
    next.note=[next.note,incoming.note].filter(Boolean).join("\n");
    for(const k of ["weight","sleep"])if(!next[k]&&incoming[k])next[k]=incoming[k];
    next.bodyState={...incoming.bodyState,...next.bodyState};
    return next;
  }
  async function commit(token,indices){
    const state=current;
    if(!state||state.token!==token||!Array.isArray(indices)||!indices.length)throw stale();
    const {uid,src,source,marker,rows,local,ledger,index,kind}=state;
    const chosen=[...new Set(indices)].map(i=>rows[i]);
    if(chosen.some(x=>!x))throw stale();
    const blocked=chosen.find(x=>x.blocked);
    if(blocked)throw Error(blocked.blocked);
    return withCloudSyncLock(async()=>{
      const vault=window.TrainingVault;
      if(kind==="guest")await vault.prepareGuests?.();
      const validate=()=>{if(!vault.active(uid)||uid!==cloudAccount||autoSyncInFlight||trainingRecords.busy||
        Date.now()-state.at>600000||state!==current||!sameCloudValue(marker,readSyncMarker())||
        !sameCloudValue(cloudContent(local),cloudContent(appState.load()))||
        !sameCloudValue(source,snapshot(getSource(kind,src.id)))||(localStorage.getItem(ledgerKey)||"{}")!==index)throw stale();};
      validate();
      const next=copy(local),actions=new Map(),ids=new Map(),library=catalog(next.planTemplate);
      const used=JSON.stringify(chosen.map(r=>r.value));
      const saved=copy(ledger);
      for(const a of source.customExerciseLibrary){
        const key=a.exerciseKey,ref=identity(src,"action",key);
        if(!key||!used.includes(JSON.stringify(key)))continue;
        const match=next.customExerciseLibrary.find(x=>sameCloudValue(x,a)||x.exerciseKey===ledger[ref]?.target);
        const exerciseKey=match?.exerciseKey||uuid();
        actions.set(key,exerciseKey);
        if(!match)next.customExerciseLibrary.push({...a,exerciseKey});
        saved[ref]={target:exerciseKey,hash:rows.find(r=>r.ref===ref)?.hash};
      }
      for(const r of chosen){
        const previous=ledger[r.ref];
        const links=r.type==="date"?new Map(previous?.links):ids;
        const v=remap(r.value,actions,links);
        switch(r.type){
          case "date":{
            if(next.recordDeletions["day:"+r.key])throw Error("此日期在当前账号已明确删除，请先核对删除记录。");
            if(r.overlap&&!asArray(v.exerciseEntries).length&&asArray(v.planProgressItems).some(p=>p.completedAmount>0))
              throw Error("同日旧日志只有汇总数量，请先核对原存档，未复制。");
            const detached=previous?.detached??r.overlap;
            if(r.update&&detached){
              // Only the entries we previously copied are ours to update.
              // Never append the same day's notes or totals a second time.
              const target=next.dailyLogs[r.key],incoming=appendLog({},v).exerciseEntries;
              const byId=new Map(incoming.map(e=>[e.id,e]));
              target.exerciseEntries=target.exerciseEntries.map(e=>previous.targets.includes(e.id)?byId.get(e.id):e);
              target.exerciseEntries.push(...incoming.filter(e=>!previous.targets.includes(e.id)));
            }else next.dailyLogs[r.key]=r.overlap?appendLog(next.dailyLogs[r.key],v):v;
            const targets=asArray(v.exerciseEntries).map(e=>e.id);
            saved[r.ref]={links:[...links],targets,detached};
            break;
          }
          case "module":{
            v.id=newTrainingTemplateId(library);
            if(r.overlap)v.name+="（副本）";
            library.set(v.id,v);
            break;
          }
          case "stock":next.personalEquipment[r.key]=v;break;
          case "history":next.history.push({...v,id:uuid()});break;
          case "form":if(r.overlap)next.history.push({...v,id:uuid()});else next.form=v;break;
        }
        saved[r.ref]={...saved[r.ref],hash:r.hash};
      }
      if(chosen.some(r=>r.type==="module"))writeTrainingLibrary(next.planTemplate,library,null);
      const updated=reconcileTrainingSnapshot(next);
      await Promise.all(chosen.filter(r=>r.type==="date").map(async r=>{
        const record=saved[r.ref],log=updated.dailyLogs[r.key];
        const entries=asArray(log.exerciseEntries).filter(e=>record.targets.includes(e.id));
        if(record.targets.every(Boolean)&&new Set(record.targets).size===record.targets.length&&entries.length===record.targets.length)
          record.targetHash=await fingerprint(record.detached?entries:log);
      }));
      validate();
      const schema=createAppStateSchema(),writes={[ledgerKey]:saved,[CLOUD_MARKER_KEY]:{...marker,vault:true,dirty:uuid()}};
      for(const k of [...fields,"planChecks","planCheckMeta","aiWeeklySummaries"])if(!sameCloudValue(updated[k],local[k]))writes[schema[k].key]=updated[k];
      trainingRecords.save(writes);
      await vault.flush?.();
      current=null;
      applyAppStateToUi(appState.load(),{reason:"复制本机记录",stopTimers:false});
      scheduleCloudCheck("复制本机记录",1200);
      return chosen.length;
    });
  }
  return Object.freeze({list,commit});
})();
