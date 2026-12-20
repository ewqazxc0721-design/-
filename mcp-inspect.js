// Read-only training projections. Each invocation receives one snapshot and
// the exercise catalogue configured for that same side by the companion page.
(() => {
  'use strict';
  const C=window.TrainingCore,W=window.TrainingWorkout;
  const list=C.list;
  const reminder=C.isReminderText;
  const gear=g=>g?{kind:g.kind,kg:g.kg??null,count:g.count,source:g.source}:null;
  const dose=spec=>({
    exerciseKey:spec.action.exerciseKey,name:spec.action.displayName,mode:spec.action.recordingMode,side:spec.action.laterality,
    groups:spec.plannedGroups,quantity:spec.dose?.amount||null,perSide:!!spec.dose?.perSide,
    unit:spec.dose?.amount?spec.dose.unit:spec.action.recordingMode==='time'?'秒':'次',
    targets:Array.from({length:Math.min(200,spec.plannedGroups)},(_,i)=>C.prescribedValue(spec,i))
  });
  const planOnly=set=>set.source==='plan_check'&&set.quantitySource!=='entered'&&!set.confirmedByUser;
  const entriesFor=entries=>entries.filter(r=>r.sets.length).map(({entry:e,sets,link})=>({
    name:e.displayNameSnapshot,exerciseKey:e.exerciseKey,row:e.planCheckKey||null,state:e.reconciliationState,link,
    mode:e.mode,side:e.laterality,sets:sets.map(set=>({
      setId:set.id,phase:set.phase,reps:set.reps,seconds:set.durationSeconds,kg:set.externalLoadKg,
      gear:gear(set.equipmentSnapshot),quantitySource:set.quantitySource??null,planOnly:planOnly(set),
      left:set.leftReps??set.leftSeconds,right:set.rightReps??set.rightSeconds
    }))
  }));
  const actualFor=rows=>rows.map(r=>({
    exerciseKey:r.exerciseKey,name:r.name,phase:r.phase,source:r.source,link:r.link,equipment:gear(r.gear),
    planOnly:!!r.planOnly,quantitySource:r.quantitySource??null,groups:r.source==='sets'?1:r.groups,
    reps:r.reps,seconds:r.seconds,kg:r.load,leftReps:r.leftReps,rightReps:r.rightReps,
    leftSeconds:r.leftSeconds,rightSeconds:r.rightSeconds
  }));
  function totals(logs,library){
    const {groups,reps,seconds,volume,detail,legacy,trainingDays,recoveryDays,conflicts,muscles}=C.stats(logs,library);
    return {groups,reps,seconds,volume,detail,legacy,trainingDays,recoveryDays,conflicts,
      muscles:Object.entries(muscles).filter(([,v])=>v.primary||v.secondary)
        .map(([key,{primary,secondary}])=>({key,name:C.REGIONS[key],primary,secondary}))};
  }

  function context(s){
    const range=getCurrentWeekRange(),template=normalizePlanTemplate(s.planTemplate);
    const overrides=normalizeTempDailyPlanOverrides(s.tempDailyPlanOverrides);
    const visible=template.days.map((d,i)=>isActivePlanOverride(overrides[i])?applyPlanDayOverride(d,overrides[i]):d);
    const catalog=trainingTemplateCatalog(template,visible);
    const dates=visible.map(d=>range.dates[d.weekday-1]);
    const logs=Object.fromEntries(range.dates.map(date=>[date,C.normalizePlanLog(s.dailyLogs?.[date]||{})]));
    const checks=planChecksForWeek(s.planChecks,s.planCheckMeta,range);
    const library=getExerciseLibrary();
    return {...range,dates,template,visible,...catalog,logs,checks,library,stock:W.normalizeStock(s.personalEquipment)};
  }
  // The read-only match is never an edit target or a sortable slot.
  function assignment(ctx,i,scope='week'){
    const {template,visible,order,modules,dates}=ctx,day=visible[i];
    const selected=scope==='week'?day:template.days[i];
    const valid=id=>id&&modules.has(id)&&(!Array.isArray(template.libraryIds)||template.libraryIds.includes(id))?id:null;
    const defaultId=valid(order[i]);
    const binding=ctx.bindings[i],weekId=binding.id;
    const templateId=scope==='week'?weekId:defaultId;
    const displayName=modules.get(templateId)?.name||selected.moduleName||selected.focus||selected.day;
    return {date:dates[i],index:i,weekday:selected.weekday,day:selected.day,slotId:'day:'+i,
      templateId,defaultId,weekId,binding:scope==='week'?binding.kind:'default',
      name:displayName,displayName,templateName:modules.get(templateId)?.name||selected.moduleName||null,
      temporary:!!selected.isTemporary||!!selected.customized||!templateId,
      reordered:isWeeklyOrderSource(selected.source),pinned:!!selected.pinned};
  }
  function templates(ctx,id){
    const slots=ctx.visible.map((_,i)=>assignment(ctx,i));
    const summary=m=>({id:m.id,name:m.name,type:m.type,focus:m.focus,note:m.protein,
      weekdays:slots.filter(d=>d.defaultId===m.id).map(d=>d.weekday),
      dates:slots.filter(d=>d.weekId===m.id).map(d=>d.date),items:m.items.length,rowCount:trainingTemplateRows(m).length});
    if(!id)return {templates:Array.from(ctx.modules.values(),summary)};
    const m=ctx.modules.get(id);
    if(!m)throw Error('所选数据源中没有此模板');
    const rows=trainingTemplateRows(m).map((r,index)=>{
      if(!r.action)return {index,text:r.text,reminder:true};
      const spec=getPlanGroupSpecs(r.text,{},null,r.exerciseKey).specs[0];
      const resolved=W.usablePresets(r.sets,W.recordProfile(r.action),ctx.stock);
      return {index,text:r.text,...dose(spec),equipment:r.sets.map((g,i)=>g?{...gear(g),available:!!resolved[i]}:null)};
    });
    return {...summary(m),rows};
  }

  // Keep the raw rows for existing MCP consumers, and count the same movement
  // cards as the UI. A dated log cannot borrow a different row's progress.
  function progress(day,index,log,checks){
    const rows=projectedPlanRows(day,index,log,checks);
    const cards=W.dayGroups(rows,C.planGroupParts);
    const plan=rows.map(({key,text,specs,done},i)=>{
      const parts=specs.map((spec,part)=>{
        const a=spec.action;
        const preset=list(day.equipmentPresets).find(p=>p?.itemIndex===i&&p.partIndex===part&&p.exerciseKey===a.exerciseKey);
        return {part,...dose(spec),recorded:spec.recorded,accepted:spec.accepted,
          ...C.mismatchSummary(spec.recordedAs),equipment:list(preset?.sets).slice(0,spec.plannedGroups).map(gear)};
      });
      return {row:key,text,checked:done,reminder:!parts.length,parts};
    });
    const checked=rows.filter(r=>r.done).map(r=>r.text);
    return {plan,checked,completedItems:checked.slice(),progress:C.movementProgress(cards,rows.length),evidence:C.planEvidence(log,rows)};
  }
  function dayView(ctx,i,date=ctx.dates[i],log=ctx.logs[date]||{},detail=false){
    const d=i>=0?ctx.visible[i]:{items:list(log.allItems),focus:log.focus||'',dayType:log.dayType};
    const {evidence,...summary}=progress(d,i>=0?i:getPlanDayIndexForDate(date),log,i>=0?ctx.checks:null);
    const identity=i>=0?assignment(ctx,i):{date,templateId:null,templateName:null};
    return {...identity,focus:d.focus,note:d.protein,items:d.items.slice(),...summary,...evidence.counts,
      ...(detail?{entries:entriesFor(evidence.entries)}:{}),
      actual:actualFor(C.observations({[date]:log},ctx.library,{[date]:evidence}))};
  }
  function view(s,args){
    const ctx=context(s);
    if(args.operation&&!['get','list'].includes(args.operation))throw Error('仅支持只读查询');
    switch(args.tool){
      case 'templates':{
        if(args.operation==='get'&&!args.id)throw Error('请选择模板');
        return templates(ctx,args.id);
      }
      case 'schedule':{
        const scope=args.scope||'week';
        if(!['week','default'].includes(scope))throw Error('请选择本周或默认排期');
        const days=scope==='week'?ctx.visible:ctx.template.days;
        return {scope,start:ctx.start,days:days.map((d,i)=>({...assignment(ctx,i,scope),focus:d.focus,note:d.protein,items:d.items.slice()}))};
      }
      case 'week':
        return {start:ctx.start,end:ctx.end,today:C.dayKey(new Date()),days:ctx.visible.map((_,i)=>dayView(ctx,i)),
          stats:totals(ctx.logs,ctx.library)};
      case 'day':{
        const {date}=args;
        if(!/^\d{4}-\d\d-\d\d$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)throw Error('日期无效');
        const i=ctx.dates.indexOf(date),log=ctx.logs[date]||C.normalizePlanLog(s.dailyLogs?.[date]||{});
        return {...dayView(ctx,i,date,log,true),stats:totals({[date]:log},ctx.library)};
      }
      default:throw Error('不支持此只读查询');
    }
  }

  function integrity(s){
    const ctx=context(s),issues=[];
    const {template,visible,dates,logs,library}=ctx;
    const known=new Set(library.map(a=>a.exerciseKey));
    if(dates.length!==7||dates.includes(undefined)||new Set(dates).size!==7)issues.push({code:'invalid_weekdays'});
    const order=template.schedule?.moduleOrder;
    if(order&&order.length!==7)issues.push({code:'invalid_default_order',length:order.length});
    const catalogIds=new Set(template.libraryIds||ctx.modules.keys());
    for(const id of catalogIds)if(!ctx.modules.has(id))issues.push({code:'missing_library_template',templateId:id});
    const days=visible.map((d,i)=>{
      const slot=assignment(ctx,i),date=dates[i],log=logs[date]||{};
      const flag=(code,info={})=>issues.push({code,date,...info});
      if(!slot.defaultId||order&&!catalogIds.has(order[i]))flag('invalid_default_template',{templateId:order?.[i]||template.days[i].moduleId||null});
      if(order?.[i]&&template.days[i].moduleId&&order[i]!==template.days[i].moduleId)flag('default_binding_mismatch');
      if(d.baseItems&&!slot.templateId)flag(d.moduleId?'missing_template':slot.binding==='ambiguous'?'ambiguous_template':'independent_adjustment',{slotId:slot.slotId,templateId:d.moduleId||null});
      const {plan,checked,progress:cards,evidence}=progress(d,i,log,ctx.checks);
      const expected=new Map();
      plan.forEach(({row,text,reminder:hint,parts},j)=>{
        const ref=d.exerciseKeys?.[j];
        // Draft movements do not require a custom library entry. Only accept
        // the exact derived key for the saved text, never an arbitrary id.
        if(ref&&!known.has(ref)&&ref!==makeExerciseKey('custom',getPlanItemExerciseName(text)||text)){
          flag('unknown_exercise',{row,exerciseKey:ref});
        }
        if(!hint)expected.set(row,parts);
      });
      const rows=list(log.planProgressItems);
      if(log.allItems?.length&&(log.allItems.length!==d.items.length||log.allItems.some((text,j)=>
        text!==d.items[j]&&C.planSourceText(log,rows.find(p=>p.planCheckKey==='d'+i+'_i'+j))!==d.items[j])))flag('dated_plan_differs');
      for(const {entry:e,sets,link} of evidence.entries){
        const p=e.planItemId&&rows.find(p=>p.itemId===e.planItemId);
        const row=p?.planCheckKey||e.planCheckKey||null;
        if(!sets.length)continue;
        const info={row,exerciseKey:e.exerciseKey,name:e.displayNameSnapshot,sets:sets.length};
        if(e.reconciliationState==='needs_confirmation')flag('needs_confirmation',info);
        if(link==='historical'||link==='unlinked'){
          const prior=link==='historical';
          flag(prior?'historical_entry':'unlinked_entry',info);
        }
        if(reminder(e.planText||p?.snapshotItemText||e.displayNameSnapshot)){
          const countedGroups=C.stats({[date]:{dayType:log.dayType,exerciseEntries:[e]}},library).groups;
          flag('reminder_with_sets',{...info,countedGroups,planOnly:sets.every(planOnly)});
        }
        // A detached row key may now point to a completely unrelated movement.
        if(!p||!expected.has(row)||e.reconciliationState==='unlinked')continue;
        const actions=expected.get(row),a=actions.find(a=>a.exerciseKey===e.exerciseKey);
        if(!a){
          const corresponding=actions.filter(part=>part.recordedAs?.exerciseKey===e.exerciseKey);
          flag('exercise_key_mismatch',{...info,expected:(corresponding.length?corresponding:actions).map(a=>a.exerciseKey)});
        }else if((e.mode&&a.mode&&e.mode!==a.mode)||(e.laterality&&a.side&&e.laterality!==a.side))
          flag('measurement_mismatch',{...info,mode:e.mode,expectedMode:a.mode,side:e.laterality,expectedSide:a.side});
      }
      const {groups,reps,seconds,detail,legacy,conflicts}=totals({[date]:log},library);
      if(conflicts)flag('set_conflicts',{sets:conflicts});
      return {...slot,rawRows:cards.rawRows,checked:checked.length,total:cards.total,completed:cards.completed,
        groups,reps,seconds,detail,legacy,...evidence.counts};
    });
    return {start:ctx.start,end:ctx.end,templateCount:ctx.modules.size,days,issues,stats:totals(logs,library)};
  }
  window.TrainingInspect={integrity,view};
})();
