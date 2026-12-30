// UID-bound cloud protocol. Reads are pure (including pending operation lookups).
// A normal page can resume a verified, date-scoped V2 checkpoint. Explicit
// exports, MCP and replacement reviews always use the full document lane.
(function(root){
  "use strict";
  const cache = new WeakMap();
  const columns = ["form_json","history_json","daily_logs_json","plan_checks_json","plan_template_json"];
  const maps = new Set(["__dailyLogs","__planChecks","__planCheckMeta","__recordDeletions",
    "__tempDailyPlanOverrides","__planTemplate","__aiWeeklySummaries"]);
  const object = x => !!x && typeof x==="object" && !Array.isArray(x);
  const clone = x => JSON.parse(JSON.stringify(x));
  const validMeta = m => object(m) && typeof m.epoch==="string" && !!m.epoch &&
    Number.isSafeInteger(m.version) && m.version>0;
  const error = (code,message) => Object.assign(new Error(message),{code});
  const invalid = () => error("CLOUD_INVALID","云端返回内容不完整，已保留本机存档。");
  const changed = () => error("CLOUD_CHANGED","云端版本已改变，请重新核对后再同步。");
  const unsupported = () => error("CLOUD_UPGRADE_REQUIRED","云端尚未完成升级，本机修改已保留，暂时只允许下载。");
  const storage = () => root.TrainingVault?.storage||root.localStorage;
  const outbox = uid => "gain-cloud-v2-pending:"+uid;
  function check({userId,signal}){
    if(signal?.aborted)throw signal.reason || Error("云端请求已取消。");
    if(!userId || (root.TrainingVault && !root.TrainingVault.active(userId))){
      throw error("CLOUD_ACCOUNT","账号已切换，请重新登录后操作。");
    }
  }
  async function rpc(context,body,write=false){
    const {client,userId,signal}=context;
    check(context);
    if(typeof client?.rpc!=="function")throw unsupported();
    const name=write?"training_cloud_commit_v2":"training_cloud_read_v2";
    let request=client.rpc(name,{p_user:userId,[write?"p_command":"p_query"]:body});
    if(signal && typeof request.abortSignal==="function")request=request.abortSignal(signal);
    const {data,error:e,status}=await request;
    check(context);
    if(e){
      if(e.code==="PGRST202")throw unsupported();
      if(e.code==="23505" || e.message==="CLOUD_CHANGED")throw changed();
      if(e.message==="CLOUD_REMOVED")throw error("CLOUD_REMOVED","原云端存档已移除或重建，已停止上传。请核对恢复记录。");
      if(e.message==="CLOUD_OPERATION_REUSED")throw error("CLOUD_OPERATION_REUSED","此操作已处理或取消，请重新读取云端。");
      if(e.message==="CLOUD_INVALID")throw invalid();
      if(e.message==="CLOUD_LEGACY_CONFLICT")throw legacyError();
      if(e.message==="CLOUD_BACKUP_FAILED")throw error("CLOUD_BACKUP_FAILED","云端备份校验失败，已取消写入。");
      if(e.code==="42501" || status===401 || status===403)throw error("CLOUD_ACCOUNT","无法验证当前账号，请重新登录后继续。");
      throw Object.assign(Error(e.message||"云端请求失败。"),{code:e.code,status});
    }
    if(!object(data)||data.userId!==userId)throw invalid();
    return data;
  }
  function validateRow(row,userId){
    if(!row||row.user_id!==userId||!validMeta(row.cloud_v2)||!row.updated_at||
        columns.some(k=>k==="history_json"?!Array.isArray(row[k]):!object(row[k])))throw invalid();
    return row;
  }
  function remember(client,userId,row,windowed=false){
    if(row)validateRow(row,userId);
    if(row&&!windowed&&!root.TrainingVault?.cache)cache.set(client,clone(row));
    else cache.delete(client);
    return {supported:true,row};
  }
  function validPath(path){
    return Array.isArray(path)&&path.length>=1&&path.length<=3&&columns.includes(path[0])&&
      (path.length<3||(path[0]==="form_json"&&maps.has(path[1])))&&
      path.every(k=>typeof k==="string"&&!["__proto__","constructor","prototype"].includes(k));
  }
  function applyPatch(origin,changes){
    if(!Array.isArray(changes))throw invalid();
    const copy=clone(origin);
    for(const edit of changes){
      if(!object(edit)||!validPath(edit.path))throw invalid();
      const path=edit.path;
      let parent=copy;
      for(const k of path.slice(0,-1)){
        if(!Object.hasOwn(parent,k)||!object(parent[k]))throw invalid();
        parent=parent[k];
      }
      const last=path[path.length-1];
      if(edit.op==="set"&&Object.hasOwn(edit,"value"))parent[last]=edit.value;
      else if(edit.op==="remove"&&path.length>1)delete parent[last];
      else throw invalid();
    }
    return copy;
  }
  // JSONB sorts keys, while normalized form objects use the UI's field order.
  // Reordering keys must not make every stored date a changed date.
  function sameJSON(a,b){
    if(a===b)return true;
    if(Array.isArray(a))return Array.isArray(b)&&a.length===b.length&&a.every((v,i)=>sameJSON(v,b[i]));
    if(!object(a)||!object(b))return false;
    const keys=Object.keys(a);
    return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&sameJSON(a[k],b[k]));
  }
  // Legacy rows can contain two independent versions. Keep both in the
  // migration backup; never let normalization implicitly choose a winner.
  const legacyError = () => error("CLOUD_LEGACY_CONFLICT","旧版云端存档存在不同副本。已保留原件，暂停自动写入，请先核对备份。");
  function legacyDifferences(row){
    const form=row?.form_json;
    if(!object(form))return [];
    return [["__history","history_json","周记录"],["__dailyLogs","daily_logs_json","训练日志"],
      ["__planChecks","plan_checks_json","打卡记录"],["__planTemplate","plan_template_json","训练模板"]]
      .filter(([key,column])=>Object.hasOwn(form,key)&&Object.hasOwn(row,column)&&!sameJSON(form[key],row[column]))
      .map(([,,label])=>label);
  }
  function buildPatch(before,next){
    const changes=[];
    function compare(path,a,b){
      if(a===b)return;
      if(!validPath(path))throw invalid();
      if(object(a)&&object(b)&&(path.length===1||(path[0]==="form_json"&&maps.has(path[1])&&path.length===2))){
        const keys=new Set([...Object.keys(a),...Object.keys(b)]);
        for(const k of keys)compare([...path,k],Object.hasOwn(a,k)?a[k]:undefined,Object.hasOwn(b,k)?b[k]:undefined);
      }else if(b===undefined){
        changes.push({op:"remove",path});
      }else if(!sameJSON(a,b)){
        changes.push({op:"set",path,value:b});
      }
    }
    for(const key of columns)compare([key],before?.[key],next[key]);
    return changes;
  }
  async function pull(context){
    const {client,userId,windowed=false}=context;
    check(context);
    const cached=windowed?context.baseRow:cache.get(client);
    const before=cached?.user_id===userId?cached:null;
    const request=base=>rpc(context,{kind:"pull",base:base?.cloud_v2||null});
    let data;
    try{data=await request(before);}
    catch(e){
      if(e.code==="CLOUD_UPGRADE_REQUIRED")return {supported:false};
      throw e;
    }
    if(data.kind==="missing"){
      if(before)throw error("CLOUD_REMOVED","未找到已载入的云端存档，已暂停上传。");
      return remember(client,userId,null,windowed);
    }
    if(data.kind==="delta"){
      if(!before||!validMeta(data.head)||data.head.epoch!==before.cloud_v2.epoch||
          data.head.version<before.cloud_v2.version||data.from!==before.cloud_v2.version||
          !Array.isArray(data.changes)||((data.head.version===data.from)!==(data.changes.length===0)))throw invalid();
      try{
        // An evicted date is absent in BOTH maps. A V2 delta can restore
        // it, update it or explicitly remove it on another device.
        const row=applyPatch(before,data.changes);
        if(windowed){
          const dates=new Set(before.cacheScope?.dates||[]);
          const media=new Set(before.cacheScope?.media||[]);
          for(const {path:[field,key]} of data.changes){
            if(field==="daily_logs_json"){
              if(key===undefined)dates.clear();else dates.delete(key);
            }
            if(field==="form_json"){
              if(key===undefined)media.clear();else media.delete(key);
            }
          }
          row.cacheScope={dates:[...dates],media:[...media]};
          // Private keys never enter the wire checkpoint. Retrieve that one
          // field at the exact revision, only for an explicitly synced key.
          if(before.cacheScope?.settings&&!data.changes.some(e=>e.path[0]==="form_json"&&
            (e.path.length===1||e.path[1]==="__aiSettings"))){
            const extra=await project(context,["settings:form_json->__aiSettings"],row.form_json.__syncRevision);
            if(!object(extra.settings))throw invalid();
            row.form_json.__aiSettings=extra.settings;
          }
        }
        row.cloud_v2=data.head;
        row.updated_at=data.updatedAt;
        return remember(client,userId,row,windowed);
      }catch(e){
        // A replaced parent can invalidate a nested path. Never apply a
        // partial response. Read the entire document from the same account.
        if(e.code!=="CLOUD_INVALID")throw e;
        data=await request(null);
      }
    }
    if(data.kind!=="full"||!data.row)throw invalid();
    return remember(client,userId,data.row,windowed);
  }
  // RLS still governs the existing app_state SELECT. A partial response is
  // never a checkpoint, a new account, or permission to write.
  async function project(context,fields,revision){
    const {client,userId,signal}=context;
    check(context);
    if(!revision||!client?.from)throw invalid();
    let query=client.from("app_state").select(["user_id","revision:form_json->>__syncRevision",...fields].join(","))
      .eq("user_id",userId).limit(2);
    if(signal&&query.abortSignal)query=query.abortSignal(signal);
    const {data,error:e}=await query;
    check(context);
    if(e)throw Object.assign(Error(e.message||"历史记录读取失败"),{code:e.code});
    if(!Array.isArray(data)||data.length!==1||data[0]?.user_id!==userId)throw invalid();
    if(data[0].revision!==revision)throw changed();
    if(fields.some(field=>!Object.hasOwn(data[0],field.split(":")[0])))throw invalid();
    return data[0];
  }
  async function month(context){
    const {month,revision}=context;
    if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))throw invalid();
    const [year,m]=month.split("-").map(Number);
    const dates=Array.from({length:new Date(Date.UTC(year,m,0)).getUTCDate()},(_,i)=>month+"-"+String(i+1).padStart(2,"0"));
    const row=await project(context,dates.map((d,i)=>'d'+i+':daily_logs_json->"'+d+'"'),revision);
    const logs={};
    for(const [i,date] of dates.entries()){
      const log=row["d"+i];
      if(log===null)continue;
      if(!object(log)||log.date&&log.date!==date)throw invalid();
      logs[date]=log;
    }
    return logs;
  }
  async function images(context){
    const names=context.names;
    if(!Array.isArray(names)||!names.length||names.some(k=>!["__pageBackground","__aiPetIcon"].includes(k)))throw invalid();
    const row=await project(context,names.map(k=>k+":form_json->"+k),context.revision);
    if(names.some(k=>typeof row[k]!=="string"||!row[k]))throw invalid();
    return Object.fromEntries(names.map(k=>[k,row[k]]));
  }
  function parseReceipt(data,id){
    const r=data.receipt;
    if(!validMeta(r)||r.operationId!==id||typeof r.current!=="boolean")throw invalid();
    return r;
  }
  async function receipt(context){
    const {operationId}=context;
    if(!operationId)throw invalid();
    const data=await rpc(context,{kind:"receipt",operationId});
    return data.receipt===null?null:parseReceipt(data,operationId);
  }
  async function backups(context){
    const data=await rpc(context,{kind:"backups"});
    if(!Array.isArray(data.backups)||!data.backups.every(b=>validMeta(b)&&b.id&&b.createdAt&&b.reason))throw invalid();
    return data.backups;
  }
  async function backup(context){
    if(!context.id)throw invalid();
    const data=await rpc(context,{kind:"backup",id:context.id});
    if(data.id!==context.id)throw invalid();
    return validateRow(data.row,context.userId);
  }
  // Fence a late POST only when a new upload has actually been requested.
  // Under the per-user transaction lock either the prior write completed,
  // or its ID is marked cancelled before a future late request can use it.
  async function settle(context,key,pending){
    const r=await receipt({...context,operationId:pending});
    if(!r){
      const result=await rpc(context,{kind:"cancel",operationId:pending},true);
      if(result.cancelled!==true && result.committed!==true)throw invalid();
    }
    check(context);
    if(storage().getItem(key)!==pending)throw changed();
    storage().removeItem(key);
  }
  async function push(context){
    const {client,userId,row,previous,operationId,replace=false}=context;
    check(context);
    if(!operationId||row?.form_json?.__syncRevision!==operationId||row.user_id!==userId||
        (previous&&previous.user_id!==userId))throw invalid();
    if(previous&&!validMeta(previous.cloud_v2))throw unsupported();
    if(replace&&!previous)throw changed();
    if(previous)validateRow(previous,userId);
    if(!replace&&legacyDifferences(previous).length)throw legacyError();
    if(previous?.cacheScope&&replace)throw invalid();
    if(previous&&!replace){
      // A cache miss, partial import or stale tab is NEVER a delete command.
      // The paired maps must remain identical even for a sparse V2 delta.
      if(!sameJSON(row.form_json.__dailyLogs,row.daily_logs_json))throw invalid();
      for(const day of Object.keys(previous.daily_logs_json)){
        if(!/^\d{4}-\d\d-\d\d$/.test(day)||Object.hasOwn(row.daily_logs_json,day))continue;
        const key="day:"+day;
        if(!(row.form_json.__recordDeletions?.[key]>(previous.form_json.__recordDeletions?.[key]||0)))
          throw error("CLOUD_INCOMPLETE","日志不完整，缺少明确删除标记，已停止上传。");
      }
      for(const date of previous.cacheScope?.dates||[]){
        if(Object.hasOwn(row.daily_logs_json,date))throw error("CLOUD_INCOMPLETE","请先从日历载入对应月份，再核对这一天的修改。");
      }
      for(const name of previous.cacheScope?.media||[]){
        if(!row.form_json[name])row.form_json[name]=previous.form_json[name];
      }
    }
    const key=outbox(userId);
    const pending=storage().getItem(key);
    if(pending&&pending!==operationId)await settle(context,key,pending);
    check(context);
    const command={kind:"push",operationId,replace,base:previous?.cloud_v2||null,
      changes:buildPatch(replace?null:previous,row)};
    storage().setItem(key,operationId);
    if(storage().getItem(key)!==operationId)throw Error("本机未能保存上传编号，本次未提交。");
    const answer=await rpc(context,command,true);
    const r=parseReceipt(answer,operationId);
    if(!r.current)throw changed();
    if(r.version!==(previous?.cloud_v2.version||0)+1 ||
        (previous&&((previous.cloud_v2.epoch===r.epoch)===replace)) ||
        (replace&&!r.backupId))throw invalid();
    // The RPC compares every stored column against the patched JSON before
    // committing, so the ack only needs to carry server-generated values.
    const raw={...row,updated_at:answer.updatedAt,cloud_v2:{epoch:r.epoch,version:r.version}};
    if(answer.id!=null)raw.id=answer.id;
    if(previous?.cacheScope)raw.cacheScope={dates:previous.cacheScope.dates||[],
      media:(previous.cacheScope.media||[]).filter(k=>!row.form_json[k])};
    remember(client,userId,raw,!!context.windowed||!!raw.cacheScope);
    if(storage().getItem(key)===operationId)storage().removeItem(key);
    return {ok:true,row:raw,receipt:r};
  }
  root.TrainingCloudTransport=Object.freeze({pull,push,receipt,backups,backup,month,images,legacyDifferences});
})(typeof window==="undefined"?globalThis:window);
