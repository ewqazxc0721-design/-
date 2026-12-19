// Loaded on the paired training tab only. All data edits start from a dated snapshot.
(() => {
  'use strict';
  const C=window.TrainingCore, ui=window.TrainingLiveAdapter;
  const fail=msg=>{throw Error(msg)};
  const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const active=e=>C.activeSets(e).filter(s=>s.phase!=='warmup');
  const today=()=>new Date(Date.now()+28800000).toISOString().slice(0,10);
  function timer({operation,seconds}){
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
    return {running:timerRunning,alarm:timerAlarmActive||timerAlarmPending,remainingMs:timerRemainingMs,
      initialMs:timerInitialMs,endsAt:timerRunning?new Date(timerEndAt).toISOString():null,display:document.getElementById('timerDisplay').textContent};
  }

  function snapshot(date,row){
    if(!/^\d{4}-\d\d-\d\d$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date||date>today())fail('只能记录有效的今天或过去日期');
    if(formatDateKey(new Date())!==today())fail('请将训练网页时区与上海时间对齐');
    const f=row.form_json,logs=row.daily_logs_json??f.__dailyLogs??{},checks=planChecksForWeek(row.plan_checks_json??f.__planChecks??{},f.__planCheckMeta);
    const dates=recordWeekDates(),i=dates.indexOf(date),index=i<0?getPlanDayIndexForDate(date):i;
    const saved=logs[date],local=getDailyLogs()[date],day=getPlanDays()[index];
    // A live write replaces this date locally. Check the user's other fields
    // as well as the sets before allowing a cloud row to replace a local log.
    const fields=l=>[l?.note||'',logBodyFields(l||{}),l?.aiDailySummary?.userModified?l.aiDailySummary.text:'',
      ...['exerciseEntries','records','aiCaptureRecords','extraTrainingEvents','feedbackEvents','captureAttempts','completedItems'].map(k=>C.list(l?.[k]))];
    const generation=()=>getRecordDeletionMarks()['day:'+date]||0;
    const relevant=o=>Object.keys(o).filter(k=>k.startsWith('d'+index+'_i')&&o[k]).sort();
    let mismatch=!same(fields(saved),fields(local))||generation()!==(f.__recordDeletions?.['day:'+date]||0)||
      i>=0&&!eq(relevant(checks),relevant(getPlanChecks()));
    if(i>=0){
      const tpl=normalizePlanTemplate(row.plan_template_json?.days||row.plan_template_json?.modules?row.plan_template_json:f.__planTemplate);
      const override=normalizeTempDailyPlanOverrides(f.__tempDailyPlanOverrides)[index];
      const remote=isActivePlanOverride(override)?override:tpl.days[index];
      if(!eq(remote?.items,day.items))mismatch=true;
    }
    // A past date with no snapshot has no known plan. Never borrow this week's template.
    const blank={date,schemaVersion:3,dayType:'training',allItems:[],planProgressItems:[],exerciseEntries:[],completedItems:[],records:[],extraTrainingEvents:[],aiCaptureRecords:[]};
    let log;
    if(i<0&&!saved?.allItems?.length)log={...blank,...C.copy(saved||{})};
    else if(saved?.allItems?.length&&Array.isArray(saved.planProgressItems))log=C.copy(saved);
    else log={...saved,...buildDailyLogShell(date,saved||{})};
    log.date=date;
    log.exerciseEntries=C.list(log.exerciseEntries);
    const session=s=>s?.date===date&&isOpenTrainingSession(s);
    const busy=session(getTrainingSession())||session(f.__trainingSession)||ui.editing();
    const guard=()=>JSON.stringify([generation(),getDailyLogs()[date],getPlanDays()[index],getPlanChecks(),getTrainingSession()]);
    return {date,index,dates,log,logs,checks,meta:f.__planCheckMeta||{},mismatch,busy,guard,original:guard()};
  }
  const context=(s,row)=>{
    const n=Number(row.split('_i')[1]),text=s.log.allItems?.[n];
    if(row!=='d'+s.index+'_i'+n||!text)fail('计划行不属于该日，请重新读取');
    return ui.planGroupContext(s.index,text,row,{[s.date]:s.log},s.date);
  };
  function describe(s,search){
    const {date,index,log}=s;
    const plan=C.list(log.allItems).map((text,n)=>{
      const row='d'+index+'_i'+n;
      const checked=C.list(log.completedItems).includes(text);
      try{
        const q=context(s,row);
        return {row,text,checked:q.p?q.p.status==='completed':checked,alternatives:q.alternatives,parts:q.specs.map(({action,recorded,plannedGroups},part)=>({
          part,exerciseKey:action.exerciseKey,name:action.displayName,mode:action.recordingMode,side:action.laterality,plannedGroups,recorded}))};
      }catch{return {row,text,checked,unavailable:true}}
    });
    const entries=log.exerciseEntries.map(e=>({name:e.displayNameSnapshot,exerciseKey:e.exerciseKey,row:e.planCheckKey||null,
      state:e.reconciliationState,mode:e.mode,side:e.laterality,sets:C.activeSets(e).map(set=>({
        setId:set.id,phase:set.phase,reps:set.reps,seconds:set.durationSeconds,kg:set.externalLoadKg,
        left:set.leftReps??set.leftSeconds,right:set.rightReps??set.rightSeconds
      }))})).filter(e=>e.sets.length);
    const matches=search?getExerciseLibrary().filter(a=>a.exerciseType!=='choice'&&[a.exerciseKey,a.displayName,...C.list(a.aliases)].some(x=>String(x).includes(search)))
      .slice(0,18).map(a=>({exerciseKey:a.exerciseKey,name:a.displayName,mode:a.recordingMode,side:a.laterality})):undefined;
    return {date,plan,entries,matches,localDiffers:s.mismatch,draftOpen:s.busy};
  }

  function measurement(old,value,entry,now,correct=false){
    const timed=entry.mode==='time',one=entry.laterality==='unilateral';
    const qty=timed?'seconds':'reps',fields=one?['left','right']:[qty];
    if(!value||Object.keys(value).some(k=>k!=='kg'&&!fields.includes(k)))fail('请按动作类型填写次数、秒数或左右两侧');
    const patch={status:'completed',phase:old.phase||'work'};
    if('kg' in value){
      if(value.kg!==null&&(!Number.isFinite(value.kg)||value.kg<0))fail('重量不能为负数');
      Object.assign(patch,{externalLoadKg:value.kg,loadInputMode:'total',loadInputKg:value.kg});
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
    if(['check','uncheck','replace'].includes(op)){
      if(!row||setId||exerciseKey||op!=='replace'&&part!=null)fail('请使用指定日期的计划行');
      const q=context(s,row),done=op==='check';
      if(!q.p){
        if(op==='replace')fail('提醒项没有组数');
        const checked=new Set(C.list(log.completedItems));
        if(done)checked.add(q.text);else checked.delete(q.text);
        log.completedItems=[...checked];s.note={row,done};
      }else{
        const selected=part??(q.specs.length===1?0:-1);
        if(op==='replace'&&!q.specs[selected])fail('组合动作请指定 part 子动作编号');
        if(op!=='uncheck'&&log.exerciseEntries.some(e=>e.planItemId===q.p.itemId&&e.reconciliationState==='needs_confirmation'))fail('该动作剂量待确认，请先在网页核对');
        const specs=q.specs.map((spec,i)=>({...spec,dose:null,count:op==='uncheck'?0:op==='replace'&&selected===i?sets.length:spec.recorded}));
        s.log=C.recordPlanGroups(log,q.p.itemId,specs,{complete:done,source:op==='replace'?'quick_groups':'plan_check',now});
        if(op==='replace'){
          const spec=specs[selected];
          let j=0;
          for(const e of s.log.exerciseEntries){
            if(e.planItemId!==q.p.itemId||e.exerciseKey!==spec.action.exerciseKey||(e.occurrence||0)!==spec.occurrence)continue;
            for(const set of active(e))Object.assign(set,measurement(set,sets[j++],e,now));
            review(s.log,e,log.exerciseEntries.find(saved=>saved.id===e.id));
          }
          if(j!==sets.length)fail('保存数量与实际组不符');
        }
      }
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
      const added=sets.map(v=>measurement({id:C.uid('set'),source:'manual'},v,target,now));
      const signature=rows=>rows.map(x=>[x.reps,x.durationSeconds,x.leftReps,x.rightReps,x.leftSeconds,x.rightSeconds,x.externalLoadKg]);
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
    C.rebuildSetProgress(s.log);
    C.syncReminderProgress(s.log);
    s.log.schemaVersion=Math.max(3,Number(s.log.schemaVersion)||0);
    s.log.updatedAtIso=now;s.log.updatedAt=new Date(now).toLocaleString('zh-CN');
    s.log.completedCount=C.list(s.log.completedItems).length;
    if(!s.log.aiDailySummary?.userModified)s.log.aiDailySummary=generateAiDailySummaryForLog(s.log);
  }
  async function save(s,row,io,stamp){
    const {date,log,dates}=s, f=row.form_json;
    const logs={...s.logs,[date]:log},checks={...s.checks},meta={...s.meta};
    C.projectWeek({[date]:log},checks,meta,dates);
    if(s.note&&dates.includes(date)){
      if(s.note.done){checks[s.note.row]=true;meta[s.note.row]={source:'manual',updatedAt:stamp}}
      else{delete checks[s.note.row];delete meta[s.note.row]}
    }
    if(!f.__updatedAt||!(Date.parse(f.__updatedAt)<Date.parse(stamp)))fail('无法核对存档版本，请先同步');
    const range=getCurrentWeekRange(parseDateKey(date)),revision=crypto.randomUUID();
    const refreshWeek=(all,days)=>({...all,[range.start]:{
      ...buildWeeklyDraft(range,days,all?.[range.start]),generatedAt:stamp,localUpdatedAt:stamp
    }});
    const patch={form_json:{...f,__dailyLogs:logs,__planChecks:checks,__planCheckMeta:meta,
      __aiWeeklySummaries:refreshWeek(f.__aiWeeklySummaries,logs),__syncRevision:revision,__updatedAt:stamp,__lastCloudSyncAt:stamp}};
    if('updated_at' in row)patch.updated_at=stamp;
    if('daily_logs_json' in row)patch.daily_logs_json=logs;
    if('plan_checks_json' in row)patch.plan_checks_json=checks;
    if(!await io.canWrite()||s.guard()!==s.original||ui.editing()||trainingRecords.busy||autoSyncInFlight)fail('登录或训练内容已变化，请重新读取');
    C.persistBackup(localStorage,[DAILY_LOGS_KEY,PLAN_CHECKS_KEY,PLAN_CHECK_META_KEY,AI_WEEKLY_SUMMARIES_KEY],'training-before-mcp-v1');
    let query=io.client.from('app_state').update(patch).eq('user_id',io.uid).eq('form_json->>__updatedAt',f.__updatedAt);
    if(f.__syncRevision)query=query.eq('form_json->>__syncRevision',f.__syncRevision);
    if(row.updated_at)query=query.eq('updated_at',row.updated_at);
    if(row.id!=null)query=query.eq('id',row.id);
    const result=await query.select('user_id');
    if(result.error||result.data?.length!==1)fail('保存存在冲突或失败，请重新读取，勿重复提交');
    const after=await io.read();
    const saved=(after.daily_logs_json??after.form_json.__dailyLogs)?.[date];
    if(after.form_json.__syncRevision!==revision||after.form_json.__updatedAt!==stamp||saved?.updatedAtIso!==stamp)
      fail('云端结果未确认，请重新读取，勿重复提交');
    try{verifyCloudTrainingWrite(cloneAppStateValue(patch),after);}
    catch{fail('云端结果未确认，请重新读取，勿重复提交');}
    if(!await io.canWrite()||s.guard()!==s.original||ui.editing()||trainingRecords.busy)fail('云端已保存，网页有新变化，已保留本机数据，请核对同步');
    try{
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
        [AI_WEEKLY_SUMMARIES_KEY]:refreshWeek(getAiWeeklySummaries(),localLogs)});
      appState.load();renderPlan();renderHistory();updateSummary();renderTrainingCaptureCards();
      if(getDailyLogs()[date]?.updatedAtIso!==stamp)fail('本机校验失败');
    }catch{fail('云端已保存，本机未确认，请同步后核对，勿重复提交')}
  }
  function ordered(v){
    if(Array.isArray(v))return v.map(ordered);
    if(v&&typeof v==='object')return Object.fromEntries(Object.keys(v).sort().map(k=>[k,ordered(v[k])]));
    return v;
  }
  function same(a,b){return eq(ordered(a),ordered(b))}
  async function run(job,io){
    const args=job.args;
    if(job.action==='timer')return timer(args);
    if(job.action==='health'){
      if(!io.uid||!await io.canWrite())fail('请重新配对或登录');
      if(!window.AppleHealth?.forLocalMcp)fail('请刷新训练控制页，等待苹果健康加载完成');
      const {from,to,weights,sleepDays,avgSleep,latestSleep}=await window.AppleHealth.forLocalMcp(io.uid);
      if(!await io.canWrite())fail('登录或配对状态已变化');
      return {from,to,weights:weights.map(({date,kg})=>({date,kg})),sleepDays,avgSleep,latestSleep};
    }
    if(!['day','record'].includes(job.action))fail('未知工具');
    const row=await io.read(),s=snapshot(args.date,row);
    const bytes=new TextEncoder().encode(JSON.stringify([io.uid,s.date,today(),row.updated_at,row.form_json.__updatedAt,row.form_json.__syncRevision,s.original]));
    const revision=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
    if(job.action==='day')return {...describe(s,args.search),revision};
    if(args.revision!==revision)fail('记录版本已变化，请重新读取指定日期');
    if(s.busy)fail('有未完成的训练草稿，请先处理草稿');
    if(s.mismatch)fail('该日或计划与本机不一致，请先核对同步');
    const stamp=new Date().toISOString();
    change(s,args,stamp);
    const result=describe(s);
    if(args.preview===false)await save(s,row,io,stamp);
    else if(args.preview!==true)fail('缺少预览或写入标记');
    return {...result,preview:!!args.preview,verified:!args.preview};
  }
  window.TrainingLive={run};
})();
