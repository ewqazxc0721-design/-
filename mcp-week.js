// Shared by the Pages companion and the offline tests.
(function(root){
  const list=x=>Array.isArray(x)?x:[];
  const logsOf=row=>row.daily_logs_json??row.form_json?.__dailyLogs??{};
  const current=r=>r && !r.revoked && !r.deleted && !r.deletedAt;
  function hasTraining(log){
    // Login materializes the prescribed dose, including zero-progress rows.
    // Do not use the presence of a calendar entry or a target amount as proof of work.
    const fact=r=>current(r)&&!['body_metric','body_state','feedback','technical_feedback','safety_feedback','note'].includes(r.recordType||r.type);
    return Number(log.completedCount)>0 || list(log.completedItems).length>0 ||
      list(log.planProgressItems).some(p=>p&&(Number(p.completedAmount)>0||Number(p.setRecordBaseAmount)>0||
        ['completed','partial','needs_confirmation'].includes(p.status))) ||
      list(log.exerciseEntries).some(e=>current(e)&&(e.reconciliationState==='needs_confirmation'||list(e.sets).some(current))) ||
      list(log.records).some(fact)||list(log.aiCaptureRecords).some(fact)||list(log.extraTrainingEvents).some(current);
  }
  function lockReason(date,today,session,log,checks,index){
    if(date<today)return '日期已过';
    if(isOpenTrainingSession(session))return '训练会话进行中';
    if(Object.keys(checks).some(k=>k.startsWith('d'+index+'_i')&&checks[k]))return '已有勾选';
    if(hasTraining(log))return '已有训练记录或待核对的进度';
    return '';
  }
  const shanghaiDate=now=>new Date(+now+28800000).toISOString().slice(0,10);
  function calendar(now){
    const today=shanghaiDate(now);
    const base=Date.parse(today), offset=(new Date(base).getUTCDay()+6)%7;
    const dates=Array.from({length:7},(_,i)=>new Date(base+(i-offset)*86400000).toISOString().slice(0,10));
    return {today,start:dates[0],end:dates[6],dates};
  }
  async function week(row,library,now=new Date()){
    const {today,start,end,dates}=calendar(now), f=row.form_json||{};
    const logs=logsOf(row);
    const checks=planChecksForWeek(row.plan_checks_json??f.__planChecks??{},f.__planCheckMeta,{start,end},shanghaiDate);
    const template=normalizePlanTemplate(row.plan_template_json?.days||row.plan_template_json?.modules?row.plan_template_json:f.__planTemplate);
    const overrides=normalizeTempDailyPlanOverrides(f.__tempDailyPlanOverrides);
    const bytes=new TextEncoder().encode(JSON.stringify([start,row.user_id,row.updated_at,f.__updatedAt,f.__syncRevision,f.__trainingSession?.status,template.days,overrides,checks,dates.map(d=>logs[d])]));
    const revision=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
    if(template.days.length!==7||new Set(template.days.map(d=>d.weekday)).size!==7)throw Error('云端计划缺少日期或星期重复');
    const days=dates.map((date,i)=>{
      const index=template.days.findIndex(d=>d.weekday===i+1), base=template.days[index];
      const o=overrides[index],active=o&&!o.deletedAt&&o.weekStart===start;
      const day=active?{...base,...o}:base;
      const log=logs[date]||{};
      const actual=TrainingCore.observations({[date]:log},library).map(r=>({
        name:r.name,phase:r.phase,source:r.source,groups:r.source==='sets'?1:r.groups,
        reps:r.reps,seconds:r.seconds,kg:r.load,leftReps:r.leftReps,rightReps:r.rightReps,
        leftSeconds:r.leftSeconds,rightSeconds:r.rightSeconds
      }));
      const checked=day.items.filter((_,n)=>checks['d'+index+'_i'+n]);
      const reason=lockReason(date,today,f.__trainingSession,log,checks,index);
      return {date,index,focus:day.focus,items:day.items,temporary:!!active,checked,actual,
        completedItems:list(log.completedItems).filter(s=>typeof s==='string'),editable:!reason,lockReason:reason};
    });
    return {start,end,today,revision,cloudUpdatedAt:f.__updatedAt||row.updated_at,days,
      note:'actual 每行是一个有效组或一条历史汇总。空值未记录，checked 和 completedItems 不重复累加。此工具不包含健康数据。仅在用户明确需要且另行授权后可使用 training_health。'};
  }
  function change(row,w,args,now=new Date(),library=[]){
    const {date,revision,items,focus,preview}=args;
    if(w.revision!==revision||calendar(now).start!==w.start)throw Error('版本已变化，请重新读取本周');
    const target=w.days.find(d=>d.date===date);
    if(!target||date<calendar(now).today)throw Error('只能修改本周今天或未来日期');
    if(!target.editable)throw Error('该日计划暂时无法修改，'+target.lockReason);
    const ok=s=>typeof s==='string'&&s===s.trim()&&s.length>0&&s.length<=240&&!/[<>\u0000-\u001f]/.test(s);
    if(!ok(focus)||!Array.isArray(items)||items.length>24||!items.every(ok)||normalizePlanItemsList(items).length!==items.length||typeof preview!=='boolean')throw Error('请检查动作内容、重复项或长度');
    const f=row.form_json, old=f.__tempDailyPlanOverrides||{},index=target.index;
    const template=normalizePlanTemplate(row.plan_template_json?.days||row.plan_template_json?.modules?row.plan_template_json:f.__planTemplate);
    const base=template.days[index],previous=old[index],stamp=now.toISOString();
    const source=target.temporary?{...base,...previous}:base;
    const patch={day:base.day,weekday:base.weekday,focus,items:[...items],protein:source.protein||'',
      moduleId:source.moduleId||'',moduleName:source.moduleName||'',moduleType:source.moduleType||'',
      source:'local_mcp',message:'本机 MCP 修改',weekStart:w.start,createdAt:target.temporary&&previous.createdAt||stamp,updatedAt:stamp};
    const updated={form_json:{...f,__updatedAt:stamp,__syncRevision:crypto.randomUUID(),__lastCloudSyncAt:stamp,__tempDailyPlanOverrides:{...old,[index]:patch}}};
    // The app reads dated snapshots before the weekly override. Replace the
    // prescription and its item IDs atomically, retaining notes and history.
    const logs=logsOf(row),prior=logs[date];
    if(prior){
      const snapshot=buildMcpPlanSnapshot(patch,index,library,list(f.__customExerciseLibrary));
      const log={...prior,...snapshot,date,planDay:patch.day,focus,allItems:patch.items,baseItems:base.items,
        completedItems:[],completedCount:0,totalItems:items.length,isTemporaryPlan:true,
        planSource:patch.source,aiAdjustMessage:patch.message,planEditedAt:stamp,updatedAtIso:stamp,
        updatedAt:now.toLocaleString('zh-CN',{timeZone:'Asia/Shanghai'}),snapshotVersion:(Number(prior.snapshotVersion)||1)+1,
        planRevisions:[...list(prior.planRevisions),{at:stamp,focus:prior.focus??target.focus,
          allItems:prior.allItems??target.items,planProgressItems:list(prior.planProgressItems)}]};
      updated.form_json.__dailyLogs={...logs,[date]:log};
      if('daily_logs_json' in row)updated.daily_logs_json=updated.form_json.__dailyLogs;
    }
    if('updated_at' in row)updated.updated_at=stamp;
    return {updated,result:{date,preview,calendarUpdated:!!prior,before:{items:target.items,focus:target.focus},after:{items,focus}}};
  }
  root.TrainingWeek={calendar,week,change};
})(globalThis);
