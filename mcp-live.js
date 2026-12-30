// Loaded on the paired training tab only. All data edits start from a dated snapshot.
(() => {
  'use strict';
  const C=window.TrainingCore, ui=window.TrainingLiveAdapter;
  const M=window.McpWorkout,W=window.TrainingWorkout;
  const fail=msg=>{throw Error(msg)};
  const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const active=e=>C.activeSets(e).filter(s=>s.phase!=='warmup');
  const today=()=>new Date(Date.now()+28800000).toISOString().slice(0,10);
  function timer({operation,seconds},owner){
    if(!['status','start','set','pause','resume','adjust','reset','dismiss'].includes(operation))fail('未知计时器指令');
    if(seconds!==undefined&&(!Number.isInteger(seconds)||!['set','start','adjust'].includes(operation)||Math.abs(seconds)>5999||(!seconds||seconds<0&&operation!=='adjust')))fail('时长应为 1–5999 秒，调整可为负数');
    if(['set','adjust'].includes(operation)&&seconds===undefined)fail('请提供秒数');
    if(timerRunning)tickTimer();
    if(operation==='set'||operation==='start'&&seconds!==undefined)applyTimerPreset(seconds);
    if(operation==='resume'&&(timerAlarmPending||timerRemainingMs<=0))fail('倒计时已结束，请重新开始');
    if(operation==='start'||operation==='resume')timerStart();
    if(operation==='pause'&&timerRunning)timerPause();
    if(operation==='adjust')adjustTimerBySeconds(seconds);
    if(operation==='reset')timerReset();
    if(operation==='dismiss'&&(timerAlarmPending||timerAlarmActive))stopAlarmLoop();
    if(operation==='reset'||operation==='set'||operation==='dismiss'||operation==='start')M.controls.timerOwner(operation==='start'?owner||null:null);
    return {running:timerRunning,alarm:timerAlarmActive||timerAlarmPending,remainingMs:timerRemainingMs,
      initialMs:timerInitialMs,endsAt:timerRunning?new Date(timerEndAt).toISOString():null,display:document.getElementById('timerDisplay').textContent};
  }

  function snapshot(date,row){
    if(!/^\d{4}-\d\d-\d\d$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date||date>today())fail('只能记录有效的今天或过去日期');
    if(formatDateKey(new Date())!==today())fail('请将训练网页时区与上海时间对齐');
    const f=row.form_json,logs=row.daily_logs_json??f.__dailyLogs??{},checks=planChecksForWeek(row.plan_checks_json??f.__planChecks??{},f.__planCheckMeta);
    const dates=recordWeekDates(),i=dates.indexOf(date),index=i<0?getPlanDayIndexForDate(date):i;
    const saved=logs[date],day=getPlanDays()[index];
    const generation=()=>getRecordDeletionMarks()['day:'+date]||0;
    let mismatch=M.recordDifferences(row,[date]).has(date);
    if(i>=0&&!M.sameDay(M.visibleDay(row,index),day))mismatch=true;
    if(!same(M.stock(),W.normalizeStock(f.__personalEquipment)))mismatch=true;
    // A past date with no snapshot has no known plan. Never borrow this week's template.
    const blank={date,schemaVersion:3,dayType:'training',allItems:[],planProgressItems:[],exerciseEntries:[],completedItems:[],records:[],extraTrainingEvents:[],aiCaptureRecords:[]};
    let log;
    if(i<0&&!saved?.allItems?.length)log={...blank,...C.copy(saved||{})};
    else if(saved?.allItems?.length&&Array.isArray(saved.planProgressItems))log=C.copy(saved);
    else log={...saved,...buildDailyLogShell(date,saved||{})};
    log.date=date;
    log.exerciseEntries=C.list(log.exerciseEntries);
    const session=getTrainingSession(),current=isOpenTrainingSession(session)&&session.date===date;
    const busy=ui.editing()||!same(session||null,f.__trainingSession||null)||
      current&&(!session.workout||!!session.setEntries?.length);
    const guard=()=>JSON.stringify([cloudAccount,today(),generation(),getDailyLogs()[date],getPlanDays()[index],getPlanChecks(),
      getPlanCheckMeta(),getTrainingSession(),M.stock(),M.dateKeys(date),readSyncMarker().owner]);
    const original=guard();
    return M.makeCards({date,index,dates,day:i>=0?day:null,log,logs,checks,meta:f.__planCheckMeta||{},mismatch,busy,
      sessionId:current&&session.workout?session.id:'',original,guardOK:()=>guard()===original,consumed:[],notes:{}},context);
  }
  const context=(s,row)=>{
    const n=Number(row.split('_i')[1]),text=s.log.allItems?.[n];
    if(row!=='d'+s.index+'_i'+n||!text)fail('计划行不属于该日，请重新读取');
    return ui.planGroupContext(s.index,text,row,{[s.date]:s.log},s.date);
  };
  function describe(s,search){
    const {date,index,log,day}=s;
    const plan=C.list(log.allItems).map((text,n)=>{
      const row='d'+index+'_i'+n,checked=C.list(log.completedItems).includes(text);
      const q=s.contexts.get(row);
      if(!q)return {row,text,checked,unavailable:true};
      return {row,text,checked:q.done,alternatives:q.alternatives,parts:q.specs.map((spec,part)=>{
        const {action,recorded,plannedGroups}=spec;
        return {part,exerciseKey:action.exerciseKey,name:action.displayName,mode:action.recordingMode,side:action.laterality,
          plannedGroups,recorded,accepted:spec.accepted,...C.mismatchSummary(spec.recordedAs),...M.dose(spec),equipmentPresets:C.list(spec.equipmentPresets).map(M.gearView),
          equipment:M.equipmentFor(action)};
      })};
    });
    const evidence=C.planEvidence(log,[...s.contexts.values()]);
    const entries=evidence.entries.map(({entry:e,sets,link})=>({name:e.displayNameSnapshot,exerciseKey:e.exerciseKey,row:e.planCheckKey||null,
      state:e.reconciliationState,link,mode:e.mode,side:e.laterality,sets:sets.map(set=>({
        setId:set.id,phase:set.phase,reps:set.reps,seconds:set.durationSeconds,kg:set.externalLoadKg,
        gear:M.gearView(set.equipmentSnapshot),quantitySource:set.quantitySource||null,
        planOnly:set.source==='plan_check'&&set.quantitySource!=='entered'&&!set.confirmedByUser,
        left:set.leftReps??set.leftSeconds,right:set.rightReps??set.rightSeconds
      }))})).filter(e=>e.sets.length);
    const matches=search?M.library({search,limit:18}).actions:undefined;
    const totals=C.stats({[date]:log},getExerciseLibrary());
    const checked=plan.filter(p=>p.checked).map(p=>p.text);
    const muscles=Object.entries(totals.muscles).filter(([,v])=>v.primary||v.secondary)
      .map(([key,{primary,secondary}])=>({key,name:C.REGIONS[key],primary,secondary}));
    const catalog=day&&trainingTemplateCatalog(),binding=catalog?.bindings[index];
    return {date,templateId:binding?.id||null,binding:binding?.kind||null,
      templateName:catalog?.modules.get(binding?.id)?.name||day?.moduleName||null,note:day?.protein??null,
      focus:day?.focus??log.focus??'',plan,entries,matches,localDiffers:s.mismatch,draftOpen:s.busy,
      checked,completedItems:checked.slice(),progress:C.movementProgress(s.cards,plan.length),
      ...evidence.counts,
      ...M.estimates(s,{exclude:s.consumed.map(d=>d.id)}),
      stats:{groups:totals.groups,reps:totals.reps,seconds:totals.seconds,volume:totals.volume,muscles}};
  }

  function measurement(old,value,entry,now,correct=false,boundAction){
    const timed=entry.mode==='time',one=entry.laterality==='unilateral';
    const qty=timed?'seconds':'reps',fields=one?['left','right']:[qty];
    if(!value||Object.keys(value).some(k=>!['kg','equipmentId','manualKg','manualKind',...fields].includes(k)))fail('请按动作类型填写次数、秒数或左右两侧');
    const patch={status:'completed',phase:old.phase||'work',confirmedByUser:true};
    const action={...(boundAction||getExerciseLibrary().find(a=>a.exerciseKey===entry.exerciseKey)||{}),
      displayName:entry.displayNameSnapshot,recordingMode:entry.mode,laterality:entry.laterality};
    const gear=M.gearInput(value,action);
    if(gear!==undefined)Object.assign(patch,M.loadFields(gear));
    else if('kg' in value){
      if(value.kg!==null&&(!Number.isFinite(value.kg)||value.kg<0))fail('重量不能为负数');
      const options=W.available(W.recordProfile(action),M.stock()).filter(g=>g.kg!=null);
      if(value.kg>0&&options.length){
        const chosen=options.filter(g=>Math.round(g.kg*g.count*1000)/1000===value.kg);
        if(chosen.length!==1)fail('请从可用器材中选择该组的 equipmentId');
        Object.assign(patch,M.loadFields(M.gearInput({equipmentId:chosen[0].id},action)));
      }else Object.assign(patch,{equipmentSnapshot:null,externalLoadKg:value.kg,loadInputMode:'total',loadInputKg:value.kg});
    }
    if(!correct||fields.some(k=>k in value)){
      if(fields.some(k=>k in value)&&!fields.every(k=>Number.isFinite(value[k])))fail('请填写完整的左右两侧数据');
      const countOnly=!fields.some(k=>k in value);
      Object.assign(patch,{countOnly,quantitySource:countOnly?null:'entered',leftReps:null,rightReps:null,leftSeconds:null,rightSeconds:null,reps:null,durationSeconds:null});
      if(!countOnly)C.setFields({recordingMode:entry.mode,laterality:entry.laterality}).forEach((k,i)=>patch[k]=value[fields[i]]);
    }
    const checked=C.validateSet({...old,...patch},entry.mode,entry.laterality);
    if(!checked.ok)fail('逐组数据无效：'+checked.errors.join('，'));
    return C.editSet(old,checked.set,now);
  }
  function review(log,entry,previous){
    if(!entry.planItemId)return;
    const p=log.planProgressItems.find(p=>p.itemId===entry.planItemId);
    if(!p)fail('动作关联已失效，请先在网页核对');
    // Apply the same per-exercise targets and prior confirmations as the editor.
    Object.assign(entry,ui.prepareEntry(log,entry,previous));
  }
  function change(s,args,now){
    const {operation:op,sets,row,part,exerciseName,setId}=args;
    let {exerciseKey}=args;
    if(exerciseName&&op!=='extra')fail('只有计划外训练可指定动作名称');
    const log=s.log;
    const hasGroups=Array.isArray(sets)&&sets.length>=1&&sets.length<=200;
    if(['replace','extra','correct'].includes(op)!==hasGroups)fail('请核对逐组数据');
    if(['check','uncheck','complete_day'].includes(op)){
      if(setId||exerciseKey||op!=='complete_day'&&!row)fail('请使用指定日期的计划行');
      M.applyChecks(s,args,now);
    }else if(op==='replace'){
      if(!row||setId||exerciseKey)fail('请使用指定日期的计划行');
      const q=context(s,row),selected=part??(q.specs.length===1?0:-1);
      if(!q.p||!q.specs[selected])fail('请指定可记录的 part 子动作编号');
      if(log.exerciseEntries.some(e=>e.planItemId===q.p.itemId&&e.reconciliationState==='needs_confirmation'))fail('该动作剂量待确认，请先在网页核对');
      const specs=q.specs.map((spec,i)=>i===selected?{...spec,count:sets.length}:{...spec,unchanged:true});
      s.log=C.recordPlanGroups(log,q.p.itemId,specs,{source:'quick_groups',now,sessionId:s.sessionId});
      const spec=specs[selected];
      let j=0;
      for(const e of s.log.exerciseEntries){
        if(e.planItemId!==q.p.itemId||e.exerciseKey!==spec.action.exerciseKey||(e.occurrence||0)!==spec.occurrence)continue;
        for(const set of active(e))Object.assign(set,measurement(set,sets[j++],e,now,false,spec.action));
        review(s.log,e,log.exerciseEntries.find(saved=>saved.id===e.id));
      }
      if(j!==sets.length)fail('保存数量与实际组不符');
    }else if(op==='extra'){
      if(row||setId||part!=null||!!exerciseKey===!!exerciseName)fail('计划外记录需要一个动作键或名称');
      let a=getExerciseLibrary().find(x=>x.exerciseKey===exerciseKey&&x.exerciseType!=='choice');
      if(exerciseName){
        if(!/^[^<>\u0000-\u001f]{1,60}$/.test(exerciseName))fail('动作名称无效');
        const candidates=getExerciseLibrary().filter(x=>x.exerciseType!=='choice'&&[x.displayName,...C.list(x.aliases)].includes(exerciseName));
        if(candidates.length>1)fail('动作名称有歧义，请先用 search 查动作键');
        a=candidates[0]||{exerciseKey:makeExerciseKey('mcp',exerciseName),displayName:exerciseName,
          recordingMode:sets.some(v=>'seconds' in v)?'time':'reps',laterality:sets.some(v=>'left' in v)?'unilateral':'bilateral'};
        exerciseKey=a.exerciseKey;
      }
      if(!a)fail('动作不在动作库，请先用 search 查询');
      const id='mcp_extra_'+s.date+'_'+encodeURIComponent(exerciseKey);
      const entry={id,exerciseKey,displayNameSnapshot:a.displayName,date:s.date,mode:a.recordingMode||'reps',laterality:a.laterality||'bilateral',
        source:'manual',linkedFactIds:[],sets:[],reconciliationState:'unlinked',createdAt:now};
      let target=log.exerciseEntries.find(e=>e.id===id);
      if(!target){target=entry;log.exerciseEntries.push(entry)}
      const added=sets.map(v=>measurement({id:C.uid('set'),source:'manual',...(s.sessionId?{trainingSessionId:s.sessionId}:{})},v,target,now));
      const signature=rows=>rows.map(x=>[x.reps,x.durationSeconds,x.leftReps,x.rightReps,x.leftSeconds,x.rightSeconds,x.externalLoadKg,x.equipmentSnapshot?.kind]);
      if(log.exerciseEntries.some(e=>!e.planItemId&&e.exerciseKey===exerciseKey&&eq(signature(active(e).slice(-sets.length)),signature(added))))fail('该日已有相同的计划外记录，请核对后再补记');
      target.sets.push(...added);target.updatedAt=now;
    }else if(op==='correct'||op==='remove'){
      if(!setId||row||part!=null||exerciseKey||op==='correct'&&(sets.length!==1||!Object.keys(sets[0]).length))fail('请指定唯一一组');
      const matches=log.exerciseEntries.flatMap(e=>C.activeSets(e).filter(x=>x.id===setId).map(set=>({e,set})));
      if(matches.length!==1)fail('该组不存在或存在冲突');
      const {e,set}=matches[0],previous=C.copy(e);
      Object.assign(set,op==='remove'?C.editSet(set,{deletedAt:now,removedIndividually:true},now):measurement(set,sets[0],e,now,true));
      e.updatedAt=now;review(log,e,previous);
      const p=C.list(log.planProgressItems).find(p=>p.itemId===e.planItemId);
      if(p)p.groupRecordUpdatedAt=now;
    }else fail('未知记录操作');
  }
  function finalize(s,now){
    C.rebuildSetProgress(s.log);
    C.syncReminderProgress(s.log);
    s.log.schemaVersion=Math.max(3,Number(s.log.schemaVersion)||0);
    s.log.updatedAtIso=now;s.log.updatedAt=new Date(now).toLocaleString('zh-CN');
    s.log.completedCount=C.list(s.log.completedItems).length;
    if(!s.log.aiDailySummary?.userModified)s.log.aiDailySummary=generateAiDailySummaryForLog(s.log);
    M.makeCards(s,context);
  }
  async function save(s,row,io,stamp){
    const {date,log,dates}=s, f=row.form_json;
    const logs={...s.logs,[date]:log},checks={...s.checks},meta={...s.meta};
    C.projectWeek({[date]:log},checks,meta,dates);
    if(dates.includes(date))for(const [key,done] of Object.entries(s.notes)){
      if(done){checks[key]=true;meta[key]={source:'manual',updatedAt:stamp,weekStart:getCurrentWeekRange().start};}
      else{delete checks[key];delete meta[key];}
    }
    const range=getCurrentWeekRange(parseDateKey(date));
    const refreshWeek=(all,days)=>({...all,[range.start]:{
      ...buildWeeklyDraft(range,days,all?.[range.start]),generatedAt:stamp,localUpdatedAt:stamp
    }});
    const fields={__dailyLogs:logs,__planChecks:checks,__planCheckMeta:meta,__aiWeeklySummaries:refreshWeek(f.__aiWeeklySummaries,logs)};
    if(window.TrainingVault?.cache&&s.consumed.length){
      const drafts={...f.__quickDrafts},prefix='gain-quick-draft-v1:'+encodeURIComponent(io.uid)+':';
      for(const {id,version} of s.consumed){
        const key=id.slice(prefix.length);
        if(!id.startsWith(prefix)||drafts[key]&&drafts[key].version!==version)fail('云端草稿有更新，请先同步并重新核对。');
        delete drafts[key];
      }
      fields.__quickDrafts=drafts;
    }
    const columns={};
    if('daily_logs_json' in row)columns.daily_logs_json=logs;
    if('plan_checks_json' in row)columns.plan_checks_json=checks;
    await M.commit({row,io,stamp,columns,fields,guard:s.guardOK,
      backup:[DAILY_LOGS_KEY,PLAN_CHECKS_KEY,PLAN_CHECK_META_KEY,AI_WEEKLY_SUMMARIES_KEY],apply:after=>{
      const saved=(after.daily_logs_json??after.form_json.__dailyLogs)?.[date];
      if(saved?.updatedAtIso!==stamp)fail('未能确认保存结果');
      const localLogs=getDailyLogs(),localChecks=getPlanChecks(),localMeta=getPlanCheckMeta();
      localLogs[date]=saved;
      if(dates.includes(date)){
        const keys=new Set([...Object.keys(localChecks),...Object.keys(localMeta),...Object.keys(checks),...Object.keys(meta)]);
        for(const k of keys)if(k.startsWith('d'+s.index+'_i')){
          if(checks[k])localChecks[k]=true;else delete localChecks[k];
          if(meta[k])localMeta[k]=meta[k];else delete localMeta[k];
        }
      }
      trainingRecords.save({[DAILY_LOGS_KEY]:localLogs,[PLAN_CHECKS_KEY]:localChecks,[PLAN_CHECK_META_KEY]:localMeta,
        [AI_WEEKLY_SUMMARIES_KEY]:refreshWeek(getAiWeeklySummaries(),{...logs,...localLogs})});
      for(const {id,version} of s.consumed){
        if(!version||safeJsonParse(trainingRecords.storage.getItem(id),null)?.version!==version)fail('草稿已更新');
        trainingRecords.storage.removeItem(id);
      }
      if(getDailyLogs()[date]?.updatedAtIso!==stamp)fail('本机校验失败');
    }});
  }
  function ordered(v){
    if(Array.isArray(v))return v.map(ordered);
    if(v&&typeof v==='object')return Object.fromEntries(Object.keys(v).sort().map(k=>[k,ordered(v[k])]));
    return v;
  }
  function same(a,b){return eq(ordered(a),ordered(b))}
  async function run(job,io){
    const args=job.args;
    if(job.action==='timer'&&(args.date||args.row||args.part!=null)&&(!args.date||!args.row||args.operation!=='start'))
      fail('关联动作时请同时指定 start、date 和 row');
    if(job.action==='timer'&&!args.row){
      if(!io.uid||!await io.canWrite())fail('请先配对并登录');
      return timer(args);
    }
    if(job.action==='health'){
      if(!io.uid||!await io.canWrite())fail('请重新配对或登录');
      if(!window.AppleHealth?.forLocalMcp)fail('请刷新训练控制页，等待苹果健康加载完成');
      const {from,to,weights,sleepDays,avgSleep,latestSleep}=await window.AppleHealth.forLocalMcp(io.uid);
      if(!await io.canWrite())fail('登录或配对状态已变化');
      return {from,to,weights:weights.map(({date,kg})=>({date,kg})),sleepDays,avgSleep,latestSleep};
    }
    if(!io.uid||!await io.canWrite())fail('请先配对并登录');
    const row=await io.read();
    M.checkOwner(io,row);
    if(!await io.canWrite())fail('登录或配对已变化');
    const archive=window.TrainingVault?.cache;
    if(archive&&args.date&&archive.cold(args.date)){
      const saved=row.daily_logs_json?.[args.date];
      if(!saved||row.form_json.__syncRevision!==archive.inventory().revision)fail('历史日期版本已变化，请先同步。');
      await archive.acceptDates([args.date],row.form_json.__syncRevision,{[args.date]:saved});
      if(!await io.canWrite())fail('登录或配对已变化');
    }
    if(job.action==='workout'&&args.operation==='status'){
      const state=await M.manage(job,io,row);
      const date=args.date||state.session?.date||today();
      const s=snapshot(date,row);
      return {...state,date,localDiffers:state.localDiffers||s.mismatch,...M.estimates(s)};
    }
    if(!['day','record','draft','timer'].includes(job.action))return M.manage(job,io,row);
    const s=snapshot(args.date,row);
    if(job.action==='timer'){
      if(args.operation!=='start'||s.mismatch)fail('请在对应日期的有效动作上启动计时器');
      return timer(args,{date:s.date,group:M.findCard(s,args.row,args.part).group});
    }
    const revision=await M.digest([io.uid,s.date,today(),row.updated_at,row.form_json.__updatedAt,row.form_json.__syncRevision,s.original]);
    if(job.action==='day'){
      // Never attach a local title or equipment preset to a different cloud log.
      if(s.mismatch)return {date:s.date,source:'compare',localDiffers:true,revision,
        message:'本机与云端有差异，请查看分开的本机与云端结果。'};
      return {...describe(s,args.search),source:'cloud',revision};
    }
    if(job.action==='draft'&&args.operation==='get')return {...M.draftChange(s,args).result,date:s.date,revision,localDiffers:s.mismatch,editing:s.busy};
    if(args.revision!==revision)fail('记录版本已变化，请重新读取指定日期');
    if(s.busy||!s.guardOK())fail('有未完成的训练草稿或已发生变化，请先处理并重新读取');
    if(s.mismatch)fail('该日、器材或计划与本机不一致，请先核对同步');
    const stamp=new Date().toISOString();
    let completed;
    if(job.action==='draft'){
      const pending=M.draftChange(s,args);
      if(!pending.finish)return M.localDraft(s,pending,io,args);
      completed=pending.result;
    }else change(s,args,stamp);
    finalize(s,stamp);
    const result=describe(s);
    if(args.preview===false)await save(s,row,io,stamp);
    else if(args.preview!==true)fail('缺少预览或写入标记');
    return {...result,...completed,preview:!!args.preview,verified:!args.preview};
  }
  window.TrainingLive={run};
})();
