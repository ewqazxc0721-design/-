// Only a verified V2 snapshot supplies the archive index. Calendar reads and
// cache eviction intentionally have no dependency on any cloud write method.
window.TrainingHistory=(()=>{
  "use strict";
  const cache=()=>window.TrainingVault?.cache;
  const requests=new Map();
  const media={__pageBackground:"pageBackground",__aiPetIcon:"aiPetIcon"};
  const monthKey=d=>formatDateKey(d).slice(0,7);
  const currentMonth=()=>monthKey(calendarCursor);
  const visible=()=>$("history")?.classList.contains("active")&&!$("te-logs")?.hidden;
  const hint=text=>{
    const box=$("calendarArchiveStatus");
    if(!box)return;
    box.hidden=!text;
    box.textContent=text||"";
  };
  let lastMonth="",attempt="",manualCleanup=false;
  function summarize(date,log,library){
    const data=window.TrainingCore.summarizeDay(date,log,library);
    if(!data)return null;
    const weight=parseFloat(log.bodyState?.weight||log.weight);
    const sleep=parseTrendSleepHours(log.bodyState?.sleep||log.sleep);
    if(Number.isFinite(weight)&&weight>0)data.weight=weight;
    if(Number.isFinite(sleep)&&sleep>0)data.sleep=sleep;
    const progress=window.TrainingEnhancements?.calendarProgress?.(log,new Map());
    const trained=window.CoachPlanner?.hasTraining?.(log,window.TrainingCore.activeSets)??!!(data.points.length||log.completedCount);
    return {...data,trained,label:getDayTypeLabel(log.focus||log.planDay||""),
      completed:progress?.completed??log.completedCount??0,total:progress?.total??log.totalItems??0};
  }
  function summaries(period){
    if(!cache()||period?.from&&period.from>=window.TrainingCache.cutoff())return {};
    return Object.fromEntries(Object.entries(cache().summaries()).filter(([d])=>
      (!period?.from||d>=period.from)&&(!period?.to||d<=period.to)));
  }
  async function maintain(manual=false){
    if(!cache())return;
    const db=cache(),info=db.inventory();
    if(!info.safe||!info.eligible.length&&!(manual&&info.assets.length))return {days:0,images:0};
    // A replacement/review without a local receipt is still recoverable.
    // Do not evict anything (or prevent offline startup) in that state.
    const pending=await cloudJournal("review-pending:"+window.TrainingVault.uid).catch(()=>({id:true}));
    if(pending?.id){
      if(manual)throw Error("还有待核对的同步操作，请先查看同步冲突详情。");
      return {days:0,images:0};
    }
    const library=getExerciseLibrary();
    if(!library.length)return {days:0,images:0};
    const keepMonth=manual?"":$("calendarDayModal")?.open?selectedCalendarDate.slice(0,7):lastMonth;
    const pinned=new Set([...reviewedDates,...pendingTrainingDates]);
    const result=await db.trim((date,log)=>summarize(date,log,library),{keepMonth,images:manual,pinned});
    if(result.days||result.images){
      knownTrainingBase=cache().commonSnapshot()?.checkpoint.base||null;
      appState.load();
      calendarView=null;
    }
    return result;
  }
  // Full-document operations (export, review and deliberate replacement)
  // borrow *only* deliberately evicted dates and pictures. Local edits and
  // deliberate deletions always take precedence over the read-only overlay.
  function complete(state,remote){
    if(!cache()||!state||!remote)return state;
    const result={...state,dailyLogs:{...state.dailyLogs}};
    for(const [d,log] of Object.entries(remote.dailyLogs||{})){
      if(cache().cold(d)&&!result.dailyLogs[d])result.dailyLogs[d]=log;
    }
    for(const k of cache().inventory().media){
      const field=media[k];
      if(!result[field])result[field]=remote[field];
    }
    return result;
  }
  async function userContext(){
    const vault=window.TrainingVault,uid=vault?.uid;
    if(!uid||!vault.active(uid))throw Error("请先登录此存档对应的账号。");
    if(navigator.onLine===false)throw Error("当前离线，联网后可查看历史明细。本机记录仍可使用。");
    const user=await getCurrentUser(),client=await getSupabaseClient();
    if(user?.id!==uid||!vault.active(uid)||cloudAccount!==uid)throw Error("登录状态已变更，请重新核对。");
    return {userId:uid,client};
  }
  async function projected(kind,args){
    const ctx=await userContext(),db=cache();
    await db.flush();
    const {revision}=db.inventory();
    if(!revision)throw Error("请先完成一次云同步，再查看历史记录。");
    try{
      const data=await withCloudOperationTimeout(signal=>
        window.TrainingCloudTransport[kind]({...ctx,...args,revision,signal}),"读取云端缓存",20000);
      if(!window.TrainingVault.active(ctx.userId)||cache()!==db||db.inventory().revision!==revision)
        throw Error("云端版本已更新，请重新打开。");
      return {data,revision};
    }catch(e){
      if(e.code==="CLOUD_CHANGED")throw Error("云端有新版本。请先在工具里立即同步，再打开本月。");
      if(e.code==="CLOUD_ACCOUNT")throw e;
      throw Error("暂时无法读取云端明细。已保留本机记录，请联网重试。");
    }
  }
  function month(month){
    if(!cache()||!/^\d{4}-\d\d$/.test(month))return Promise.reject(Error("月份无效。"));
    if(requests.has(month))return requests.get(month);
    const task=withCloudSyncLock(async()=>{
      const {data,revision}=await projected("month",{month});
      const count=await cache().acceptMonth(month,revision,data);
      lastMonth=month;
      if(count){
        calendarView=null;
        appState.load();
        knownTrainingBase=cache().commonSnapshot()?.checkpoint.base||null;
      }
      return count;
    }).finally(()=>requests.delete(month));
    requests.set(month,task);
    return task;
  }
  async function day(date){
    if(!cache()?.cold(date))return;
    await month(date.slice(0,7));
    if(cache().cold(date)||!getDailyLogs()[date])throw Error("未能核对当天记录，请稍后重试。");
  }
  function calendar(force=false){
    const db=cache();
    if(!db||!visible())return;
    const target=currentMonth(),min=window.TrainingCache.cutoff();
    const needed=target<=min.slice(0,7)&&db.hasMonth(target);
    if(lastMonth&&lastMonth!==target&&!$("calendarDayModal")?.open){
      lastMonth=target;
      void withCloudSyncLock(()=>maintain()).catch(()=>{}); // Retain extra days on any failure.
    }
    if(!needed){hint("");attempt="";return;}
    const key=target+"@"+db.inventory().revision;
    if(!force&&attempt===key)return;
    attempt=key;
    hint("正在读取 "+target+" 的训练明细…");
    month(target).then(()=>{
      if(target!==currentMonth())return;
      hint("");renderCalendar();
    }).catch(e=>{
      if(target!==currentMonth())return;
      hint(e.message+" 点击日期可重试。");
    });
  }
  function rollover(){
    lastMonth=visible()?currentMonth():"";
    void withCloudSyncLock(()=>maintain()).then(()=>renderStorage()).catch(()=>{});
  }
  // AI's existing three-month analysis needs notes as well as totals. Read
  // only the missing months on this explicit request, without retaining them.
  async function range(from,to){
    const logs=getDailyLogs();
    if(!cache())return logs;
    const dates=Object.keys(summaries({from,to}));
    const version=cache().inventory().revision;
    for(const m of new Set(dates.map(d=>d.slice(0,7)))){
      const {data,revision}=await projected("month",{month:m});
      if(version!==revision)throw Error("读取期间版本变化，请重试。");
      for(const d of dates)if(d.startsWith(m+"-")){
        if(!data[d])throw Error("历史记录尚未载入完整，已停止分析。");
        logs[d]=data[d];
      }
    }
    return logs;
  }
  async function images(){
    const db=cache(),names=db?.inventory().media;
    if(!names?.length)return;
    await withCloudSyncLock(async()=>{
      const {data,revision}=await projected("images",{names});
      await db.acceptImages(revision,data);
      paintPageBackground(getPageBackgroundData());updateBackgroundStatus();updateAiPetAvatar();
      appState.load();
    });
  }
  async function fullExport(payload){
    const db=cache(),info=db?.inventory();
    if(!info||!info.archived&&!info.media.length)return payload;
    const generation=db.dayRevision;
    const {userId}=await userContext();
    const row=await withCloudOperationTimeout(signal=>fetchCloudSnapshot(userId,signal),"读取完整训练备份",60000);
    if(!row||!window.TrainingVault.active(userId)||db!==cache()||cloudColumnDifferences(row).length||
      row.form_json.__syncRevision!==info.revision||db.inventory().revision!==info.revision)
      throw Error("云端版本有变化，请同步后重新导出。");
    if(generation!==db.dayRevision||info.media.join()!==db.inventory().media.join())
      throw Error("本机缓存有变化，请重新导出。");
    const result=complete(payload,readCloudAdapterSnapshot(createSupabaseCloudAdapter(),row));
    if(Object.keys(db.summaries()).some(d=>!result.dailyLogs[d])||info.media.some(k=>!result[media[k]]))
      throw Error("云端记录不完整，请先核对同步。");
    return result;
  }
  // A deliberate import needs the verified original for each archived day
  // it edits. Do not interpret any unlisted day as a removal.
  async function prepareImport(payload){
    const db=cache();
    if(!db)return;
    await db.flush();
    const dates=Object.keys(payload.dailyLogs||{}).filter(d=>db.cold(d));
    if(!dates.length)return;
    const revision=db.inventory().revision,version=db.revision;
    const verified=await fullExport(appState.load());
    if(db.busy||db.revision!==version)throw Error("核对期间本机内容已改变，请重新导入。");
    await db.acceptDates(dates,revision,Object.fromEntries(dates.map(d=>[d,verified.dailyLogs[d]])));
    knownTrainingBase=db.commonSnapshot()?.checkpoint.base||null;
    calendarView=null;
  }
  const size=n=>n<1024?n+" B":n<1048576?(n/1024).toFixed(1)+" KB":(n/1048576).toFixed(2)+" MB";
  let storageView=0;
  function renderStorage(message=""){
    const view=++storageView;
    const db=cache(),set=(key,value)=>{$(key).textContent=value;};
    if(!$("storageBody")||$("storageBody").hidden)return;
    $("storageClean").disabled=true;
    $("storagePictures").hidden=true;
    $("storageSync").disabled=!window.TrainingVault?.uid||autoSyncInFlight||manualCleanup;
    if(!db){
      set("storageStatus","当前浏览器未启用 IndexedDB，原存档已保留。请检查网站存储权限。");
      return;
    }
    const info=db.inventory(),bytes=db.bytes();
    set("storageBytes",size(Object.values(bytes).reduce((sum,v)=>sum+v,0)));
    set("storageDays",info.cached+" 天明细 · "+info.archived+" 天摘要");
    const pending=[];
    if(info.changed.length)pending.push(info.changed.length+" 天"+(!info.trusted?"待核验":""));
    if(info.pendingDrafts)pending.push("草稿变动 "+info.pendingDrafts+" 份");
    if(info.uploading)pending.push("上传待确认");
    else if(info.dirty&&!pending.length)pending.push("有其他修改");
    if(info.conflicts)pending.push(info.conflicts+" 项待核对");
    set("storagePending",pending.join(" · ")||"0 天");
    set("storageDrafts",info.drafts+" 份");
    const stamp=Date.parse(localStorage.getItem("gain-sync-verified-at")||getLastCloudSyncAt());
    set("storageLast",Number.isFinite(stamp)?new Date(stamp).toLocaleString("zh-CN",{hour12:false}):"尚未同步");
    set("storageRange",info.min+" 至今");
    set("storageEligible",info.eligible.length+" 天明细 · "+info.assets.length+" 张图片");
    const blocked=!!(autoSyncInFlight||manualCleanup||db.error||db.busy);
    if(db.busy&&!db.error){
      const refresh=()=>{if(view===storageView&&window.TrainingVault.active())renderStorage(message);};
      db.flush().then(refresh,refresh);
    }
    $("storageClean").disabled=blocked||!info.safe||(!info.eligible.length&&!info.assets.length);
    $("storagePictures").hidden=!info.media.length;
    $("storagePictures").disabled=blocked;
    const conflict=info.conflicts?"有 "+info.conflicts+" 项差异，已暂停清理。请到「云同步 → 查看同步冲突详情」核对。":"";
    set("storageStatus",db.error?.message||conflict||message||(!window.TrainingVault.uid?"游客记录只保存在本机，登录并同步后才可清理。":
      !info.trusted?"完成一次云同步后，可安全清理已核对的缓存。":info.held||info.uploading?"仍有差异待处理，已暂停清理。":
      navigator.onLine===false?"当前离线，已下载的记录可以正常使用。":!isAutoSyncEnabled()?"自动同步已关闭，可在这里手动同步。":
      info.dirty?"自动同步已开启，联网后会重试。":"自动同步已开启。"));
  }
  async function clean(){
    if(!cache()||manualCleanup||autoSyncInFlight)return;
    const info=cache().inventory();
    if(!info.safe||!info.eligible.length&&!info.assets.length)return;
    if(!confirm("清理本机 "+info.eligible.length+" 天已同步的旧记录明细和 "+info.assets.length+" 张已同步图片？\n云端历史、最近 30 天、未同步记录和草稿都会保留。"))return;
    manualCleanup=true;
    renderStorage("正在核对本机缓存…");
    let message;
    try{
      const result=await withCloudSyncLock(async()=>{
        if(autoSyncInFlight||readSyncMarker().hold||cache().inventory().revision!==info.revision)
          throw Error("同步状态已变，请重新核对。");
        return maintain(true);
      });
      lastMonth="";attempt="";
      if(result.images){paintPageBackground(getPageBackgroundData());updateAiPetAvatar();updateBackgroundStatus();}
      message="已清理 "+result.days+" 天明细、"+result.images+" 张图片。云端记录未修改。";
    }catch(e){message=e.message;}
    finally{manualCleanup=false;renderStorage(message);}
  }
  function bind(){
    if(!$("storageBody"))return;
    $("storageClean").onclick=clean;
    $("storageSync").onclick=async()=>{
      const task=syncToCloud(true);renderStorage("正在核对云端…");
      await task;renderStorage($("cloudStatusText").textContent);
    };
    $("storagePictures").onclick=async()=>{
      try{await images();renderStorage("已取回图片。");}catch(e){renderStorage(e.message);}
    };
    $("storageExport").onclick=exportData;
    window.addEventListener("online",()=>{calendar(true);renderStorage();});
    window.addEventListener("offline",()=>renderStorage());
    window.addEventListener("training-cache-updated",()=>{
      if(!window.TrainingVault.active())return;
      appState.load();calendarView=null;renderStorage();renderPlan();renderHistory();
    });
  }
  bind();
  return Object.freeze({calendar,month,day,summaries,complete,range,maintain,rollover,renderStorage,images,fullExport,prepareImport});
})();
