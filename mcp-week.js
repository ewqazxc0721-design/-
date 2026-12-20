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
  const equipment=g=>g?{kind:g.kind,kg:g.kg??null,count:g.count,source:g.source}:null;
  function prescription(day,index,library,custom){
    const plan=buildMcpPlanSnapshot(day,index,library,custom,true);
    for(const [itemIndex,row] of plan.entries())for(const part of row.parts){
      const preset=list(day.equipmentPresets).find(p=>p?.itemIndex===itemIndex&&p.partIndex===part.part&&p.exerciseKey===part.exerciseKey);
      part.equipment=list(preset?.sets).slice(0,part.groups).map(equipment);
    }
    return plan;
  }
  // Retain pinned actions and per-set equipment on a move or a dose edit.
  // Do not guess between repeated occurrences of the same movement.
  function carryRows(source,patch,index,library,custom){
    const before=prescription(source,index,library,custom);
    const after=prescription(patch,index,library,custom);
    const identity=r=>r.parts.map(p=>p.exerciseKey).join('\0');
    const origins=after.map(({text},i)=>{
      if(before.length===after.length&&before.every((r,j)=>r.text===after[j].text))return i;
      if(before.filter(r=>r.text===text).length>1||after.filter(r=>r.text===text).length>1)return -1;
      return before.findIndex(r=>r.text===text);
    });
    const used=new Set(origins);
    for(const [n,r] of after.entries()){
      if(origins[n]>=0||!identity(r))continue;
      const same=before.map((v,i)=>!used.has(i)&&identity(v)===identity(r)?i:-1).filter(i=>i>=0);
      if(same.length===1&&after.filter((v,i)=>origins[i]<0&&identity(v)===identity(r)).length===1){
        origins[n]=same[0];used.add(same[0]);
      }
    }
    if(before.some((row,i)=>!origins.includes(i)&&after.some(r=>r.text===row.text)&&
       (source.rowIds?.[i]||list(source.equipmentPresets).some(p=>p.itemIndex===i))))throw Error('重复动作的来源不明确，请在训练计划管理中逐项调整');
    patch.rowIds=editedPlanRowIds(source,origins);
    const keys=origins.map(i=>source.exerciseKeys?.[i]||'');
    if(keys.some(Boolean))patch.exerciseKeys=keys;
    const presets=prescription(patch,index,library,custom).flatMap((r,itemIndex)=>r.parts.flatMap(({exerciseKey,part,groups})=>{
      const old=origins[itemIndex];
      if(old<0)return [];
      const p=list(source.equipmentPresets).find(v=>v?.itemIndex===old&&v.partIndex===part&&v.exerciseKey===exerciseKey);
      const sets=list(p?.sets).slice(0,groups);
      return sets.some(Boolean)?[{itemIndex,partIndex:part,exerciseKey,sets}]:[];
    }));
    if(presets.length)patch.equipmentPresets=presets;
  }
  // The companion works without an app tab. Resolve the same per-part counts
  // and movement cards as the app against the cloud snapshot only.
  function weekProgress(plan,log,checks,day){
    const C=TrainingCore;
    const rows=C.projectPlanRows(plan.map(({row:key,text,parts},i)=>{
      const id=day.rowIds?.[i],stored=list(log.planProgressItems);
      const p=id&&stored.find(p=>p.rowId===id)||stored.find(p=>p.planCheckKey===key);
      const source=p&&(!id||!p.rowId||id===p.rowId)&&(C.planSourceText(log,p)===text||p.snapshotItemText===text)?p:null;
      const specs=parts.map((part,i)=>({
        action:{exerciseKey:part.exerciseKey,displayName:part.name,recordingMode:part.mode,laterality:part.side},
        plannedGroups:part.groups,dose:{amount:part.quantity,unit:part.unit,perSide:part.perSide},
        occurrence:parts.slice(0,i).filter(other=>other.exerciseKey===part.exerciseKey).length,
        recorded:0,accepted:0,sets:[]
      }));
      return {key,text,source,specs,done:(!p||!!source)&&!!checks[source?.planCheckKey||key]};
    }),log);
    rows.forEach(({specs,done},i)=>{
      plan[i].checked=done;
      specs.forEach((s,j)=>Object.assign(plan[i].parts[j],{recorded:s.recorded,accepted:s.accepted},C.mismatchSummary(s.recordedAs)));
    });
    const checked=rows.filter(r=>r.done).map(r=>r.text);
    return {checked,completedItems:checked.slice(),progress:C.movementProgress(C.dayGroups(rows),rows.length),evidence:C.planEvidence(log,rows)};
  }
  async function week(row,library,now=new Date()){
    const {today,start,end,dates}=calendar(now), f=row.form_json||{};
    const logs=logsOf(row),actions=[...library,...list(f.__customExerciseLibrary)];
    const checks=planChecksForWeek(row.plan_checks_json??f.__planChecks??{},f.__planCheckMeta,{start,end},shanghaiDate);
    const template=normalizePlanTemplate(row.plan_template_json?.days||row.plan_template_json?.modules?row.plan_template_json:f.__planTemplate);
    const overrides=normalizeTempDailyPlanOverrides(f.__tempDailyPlanOverrides);
    const bytes=new TextEncoder().encode(JSON.stringify([start,row.user_id,row.updated_at,f.__updatedAt,f.__syncRevision,f.__trainingSession?.status,f.__customExerciseLibrary,template.days,f.__tempDailyPlanOverrides,checks,dates.map(d=>logs[d])]));
    const revision=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
    if(template.days.length!==7||new Set(template.days.map(d=>d.weekday)).size!==7)throw Error('云端计划缺少日期或星期重复');
    const visible=template.days.map((d,i)=>{
      const o=overrides[i];
      return o&&!o.deletedAt&&o.weekStart===start?applyPlanDayOverride(d,o):d;
    });
    const {modules,bindings}=buildMcpTemplateCatalog(template,visible);
    const days=dates.map((date,i)=>{
      const index=template.days.findIndex(d=>d.weekday===i+1), base=template.days[index];
      const o=overrides[index],active=o&&!o.deletedAt&&o.weekStart===start;
      const day=visible[index];
      const plan=prescription(day,index,library,list(f.__customExerciseLibrary));
      const log=logs[date]||{};
      const {evidence,...progress}=weekProgress(plan,log,checks,day);
      const actual=TrainingCore.observations({[date]:log},actions,{[date]:evidence}).map(r=>({
        exerciseKey:r.exerciseKey,name:r.name,phase:r.phase,source:r.source,link:r.link,equipment:equipment(r.gear),
        planOnly:!!r.planOnly,quantitySource:r.quantitySource??null,groups:r.source==='sets'?1:r.groups,
        reps:r.reps,seconds:r.seconds,kg:r.load,leftReps:r.leftReps,rightReps:r.rightReps,
        leftSeconds:r.leftSeconds,rightSeconds:r.rightSeconds
      }));
      const reason=lockReason(date,today,f.__trainingSession,log,checks,index);
      const binding=bindings[index];
      return {date,index,templateId:binding.id,binding:binding.kind,templateName:modules.get(binding.id)?.name||day.moduleName||null,note:day.protein,
        focus:day.focus,items:day.items,plan,temporary:!!day.isTemporary,reordered:!!active&&isWeeklyOrderSource(o.source),actual,
        ...progress,...evidence.counts,editable:!reason,lockReason:reason};
    });
    const totals=TrainingCore.stats(Object.fromEntries(dates.map(d=>[d,logs[d]||{}])),actions);
    const {groups,reps,seconds,volume,trainingDays,recoveryDays,conflicts}=totals;
    const muscles=Object.entries(totals.muscles).filter(([,v])=>v.primary||v.secondary)
      .map(([key,{primary,secondary}])=>({key,name:TrainingCore.REGIONS[key],primary,secondary}));
    return {start,end,today,revision,cloudUpdatedAt:f.__updatedAt||row.updated_at,days,
      stats:{groups,reps,seconds,volume,trainingDays,recoveryDays,conflicts,muscles},
      note:'actual 每行是一个有效组或一条历史汇总。planOnly 为按计划补齐的数量，空值未记录，checked 和 completedItems 不重复累加。此工具不包含健康数据。仅在用户明确需要且另行授权后可使用 training_health。'};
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
    const source=target.temporary||target.reordered?applyPlanDayOverride(base,normalizeTempDailyPlanOverrides(old)[index]):base;
    // This text-only endpoint has no per-occurrence selection. Keep existing
    // repeats on a note edit, but create new copies in the structured editor.
    if(new Set(items).size!==items.length&&JSON.stringify(items)!==JSON.stringify(source.items))
      throw Error('请在训练计划管理中逐项添加重复动作');
    if(args.note!==undefined&&(typeof args.note!=='string'||args.note.length>4000||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(args.note)))throw Error('请检查备注内容或长度');
    const patch={day:base.day,weekday:base.weekday,focus,items:[...items],protein:args.note?.trim()??source.protein??'',
      moduleId:source.moduleId||'',moduleName:source.moduleName||'',moduleType:source.moduleType||'',
      source:'local_mcp',message:'本机 MCP 修改',weekStart:w.start,createdAt:target.temporary&&previous.createdAt||stamp,updatedAt:stamp};
    carryRows(source,patch,index,library,list(f.__customExerciseLibrary));
    const updated={form_json:{...f,__updatedAt:stamp,__syncRevision:crypto.randomUUID(),__lastCloudSyncAt:stamp,__tempDailyPlanOverrides:{...old,[index]:patch}}};
    // The app reads dated snapshots before the weekly override. Replace the
    // prescription and its item IDs atomically, retaining notes and history.
    const logs=logsOf(row),prior=logs[date];
    if(prior){
      const snapshot=buildMcpPlanSnapshot(patch,index,library,list(f.__customExerciseLibrary),false,date);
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
    return {updated,result:{date,preview,calendarUpdated:!!prior,before:{items:target.items,focus:target.focus,note:target.note},
      after:{items,focus,note:patch.protein,plan:prescription(patch,index,library,list(f.__customExerciseLibrary))}}};
  }
  root.TrainingWeek={calendar,week,change};
})(globalThis);
