// Shared by the paired control page only. No API keys, account credentials,
// raw health records or internal backup blobs belong in a tool response.
(() => {
  'use strict';
  const C=window.TrainingCore,W=window.TrainingWorkout,ui=window.TrainingLiveAdapter,controls=ui.workout;
  const fail=msg=>{throw Error(msg);};
  const today=()=>new Date(Date.now()+28800000).toISOString().slice(0,10);
  const digest=async data=>{
    const bytes=new TextEncoder().encode(JSON.stringify(data));
    return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
  };
  const stock=()=>controls.stock();
  const findAction=key=>getExerciseLibrary().find(a=>a.exerciseKey===key&&a.exerciseType!=='choice');
  const gearView=g=>g?{
    id:g.id||(g.source==='stock'?W.stockKey(g.kind,g.kg):g.source),
    kind:g.kind,name:W.item(g.kind)?.name||(g.kind==='body'?'自重':'外加重量'),
    kg:g.kg??null,count:g.count,totalKg:g.kg==null?null:Math.round(g.kg*g.count*1000)/1000
  }:null;
  function equipmentFor(action,inventory=stock()){
    const p=W.recordProfile(action);
    if(!p)return null;
    const choices=W.available(p,inventory);
    return {choices:choices.map(gearView),bodyweight:p.body,manualKinds:choices.some(g=>g.kg!=null)?[]:p.kinds,
      pairedDumbbells:p.pair};
  }
  function gearInput(value,action,inventory=stock()){
    const {equipmentId:id,manualKg,manualKind}=value;
    if(id==null&&manualKg==null&&manualKind==null)return undefined;
    if(!id||id!=='manual'&&(manualKg!=null||manualKind!=null)||Object.hasOwn(value,'kg'))fail('请只选择一项器材，手填重量需使用 manual');
    return W.choice(W.recordProfile(action),inventory,id,manualKg,manualKind);
  }
  function loadFields(g){
    return {equipmentSnapshot:g,loadInputMode:g?.count===2?'perDumbbell':'total',
      externalLoadKg:g?.kg!=null?Math.round(g.kg*g.count*1000)/1000:null,loadInputKg:g?.kg??null};
  }
  const dose=spec=>({groups:spec.plannedGroups,quantity:spec.dose?.amount||null,
    unit:spec.dose?.amount?spec.dose.unit:spec.action.recordingMode==='time'?'秒':'次',
    perSide:!!spec.dose?.perSide,targets:Array.from({length:Math.min(200,spec.plannedGroups)},(_,i)=>C.prescribedValue(spec,i))});
  function actionView(a,inventory){
    return {exerciseKey:a.exerciseKey,name:a.displayName,mode:a.recordingMode,side:a.laterality,
      type:a.exerciseType,aliases:C.list(a.aliases),muscles:C.list(a.primaryMuscles),muscleNames:C.list(a.primaryMuscles).map(k=>C.REGIONS[k]||k),
      equipment:C.list(a.equipment),recording:equipmentFor(a,inventory)};
  }
  function library(args){
    const inventory=stock(),text=s=>String(s??'').normalize('NFKC').toLowerCase().trim();
    const equipment=W.catalogue.find(t=>text(t.name)===text(args.equipment))?.key||args.equipment;
    const matches=getExerciseLibrary().filter(a=>a.exerciseType!=='choice').filter(a=>{
      if(args.exerciseKey&&a.exerciseKey!==args.exerciseKey)return false;
      if(args.type&&a.exerciseType!==args.type)return false;
      if(args.muscle&&!C.list(a.primaryMuscles).some(m=>text(m+C.REGIONS[m]).includes(text(args.muscle))))return false;
      const kinds=C.list(a.equipment);
      if(equipment&&!kinds.includes(equipment)){
        const profile=W.recordProfile(a);
        if(!profile?.kinds.includes(equipment)&&!profile?.supports?.includes(equipment))return false;
      }
      return !args.search||[a.exerciseKey,a.displayName,...C.list(a.aliases),...C.list(a.primaryMuscles).flatMap(k=>[k,C.REGIONS[k]]),
        ...kinds.flatMap(k=>[k,W.item(k)?.name])].some(s=>text(s).includes(text(args.search)));
    });
    const start=args.offset||0,end=start+(args.limit||25);
    return {total:matches.length,nextOffset:end<matches.length?end:null,actions:matches.slice(start,end).map(a=>actionView(a,inventory))};
  }
  function personalRecords({exerciseKey,limit=10},row){
    const observations=C.observations(row.daily_logs_json??row.form_json.__dailyLogs??{},getExerciseLibrary());
    const action=findAction(exerciseKey),matching=observations.filter(r=>r.exerciseKey===exerciseKey);
    if(!action&&!matching.length)fail('没有这个动作，请先查询动作库');
    const records=W.recordBook(matching,exerciseKey).map(h=>({
      unit:h.unit,perSide:h.side,kind:h.gear?.kind||null,count:h.gear?.count||null,
      recent:h.recent,days:h.days.size,sessions:h.knownSessions?h.sessions.size:null,
      best:h.metrics,history:[...h.days.values()].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,limit)
    }));
    return {exerciseKey,name:action?.displayName||matching[0].name,records};
  }
  const dateKeys=date=>{
    const prefix='gain-quick-draft-v1:'+encodeURIComponent(cloudAccount||'local')+':'+date+':';
    const found=[];
    for(let i=0;i<localStorage.length;i++){
      const key=localStorage.key(i);
      if(key?.startsWith(prefix))found.push([key,localStorage.getItem(key)]);
    }
    return found.sort(([a],[b])=>a.localeCompare(b));
  };
  function checkOwner(io,row){
    const owner=readSyncMarker().owner;
    if(!io.uid||row.user_id!==io.uid||cloudAccount!==io.uid||owner&&owner!==io.uid)fail('配对账号和网页存档不一致，请重新登录并同步');
    if(formatDateKey(new Date())!==today())fail('请将训练网页时区与上海时间对齐');
  }
  const visibleGear=v=>W.listStock(v).map(gearView);
  const sessionView=s=>isOpenTrainingSession(s)?{date:s.date,status:s.status,workout:!!s.workout,startedAt:s.startedAt}:null;
  const rawPlan=row=>row.plan_template_json?.days||row.plan_template_json?.modules?row.plan_template_json:row.form_json.__planTemplate;
  const sameLibrary=row=>sameCloudValue(C.copy(getPlanTemplate()),C.copy(normalizePlanTemplate(rawPlan(row))));
  // Only compare fields the app actually round-trips. Imported defaults may
  // have implicit versions and an old calendar can contain expired overrides.
  const planData=d=>[d.moduleId||'',d.moduleName||'',d.focus,d.protein,d.items,d.exerciseKeys||[],d.equipmentPresets||[],d.rowIds||[]];
  function sameDay(a,b){return !!a&&!!b&&sameCloudValue(planData(a),planData(b));}
  function visibleDay(row,i){
    const day=normalizePlanTemplate(rawPlan(row)).days[i];
    const o=normalizeTempDailyPlanOverrides(row.form_json.__tempDailyPlanOverrides)[i];
    return day&&isActivePlanOverride(o)?applyPlanDayOverride(day,o):day;
  }
  // A cloud-only check can exist even if the local device has no dated log yet.
  // Compare the affected days before staging any reorder or template replacement.
  function recordDifferences(row,dates,local=getDailyLogs()){
    const f=row.form_json,logs=row.daily_logs_json??f.__dailyLogs??{};
    const checks=planChecksForWeek(row.plan_checks_json??f.__planChecks??{},f.__planCheckMeta);
    const mine=getPlanChecks(),meta=getPlanCheckMeta(),removed=getRecordDeletionMarks(),week=recordWeekDates();
    const facts=l=>[l?.note||'',logBodyFields(l||{}),l?.aiDailySummary?.userModified?l.aiDailySummary.text:'',
      ...['exerciseEntries','records','aiCaptureRecords','extraTrainingEvents','feedbackEvents','captureAttempts','completedItems'].map(k=>C.list(l?.[k])),
      C.list(l?.planProgressItems).filter(p=>p&&(Number(p.completedAmount)>0||Number(p.setRecordBaseAmount)>0||
        ['completed','partial','needs_confirmation'].includes(p.status)))];
    const same=(a,b)=>sameCloudValue(C.copy(a),C.copy(b));
    return new Set(dates.filter(date=>{
      const i=week.indexOf(date),saved=logs[date]?C.normalizePlanLog(C.copy(logs[date])):null,here=local[date];
      if((removed['day:'+date]||0)!==(f.__recordDeletions?.['day:'+date]||0)||!same(facts(saved),facts(here)))return true;
      if(here&&saved&&!same(here.allItems||[],saved.allItems||[]))return true;
      if(i<0)return false;
      const relevant=(values,info)=>Object.keys(values).filter(k=>k.startsWith('d'+i+'_i')&&values[k]).sort().map(k=>[k,info?.[k]]);
      return !same(relevant(checks,f.__planCheckMeta),relevant(mine,meta));
    }));
  }
  function redraw(fields){
    appState.load();
    window.TrainingEnhancements?.sessionChanged?.();
    renderPlan();renderHistory();updateSummary();renderTrainingCaptureCards();
    window.TrainingEnhancements?.refresh?.();
    if(['__planTemplate','__tempDailyPlanOverrides','__personalEquipment'].some(k=>k in fields))window.PlanEditor?.refresh?.();
  }
  // The control page and standalone editor share the authenticated upload
  // path. A timeout is never permission to issue a second write.
  async function commit({row,io,fields,columns={},backup,guard,apply,stamp}){
    const f=row.form_json;
    if(!f.__updatedAt||!(Date.parse(f.__updatedAt)<Date.parse(stamp)))fail('无法核对存档版本，请先同步');
    const revision=crypto.randomUUID();
    const patch={...columns,form_json:{...f,...fields,__syncRevision:revision,__updatedAt:stamp,__lastCloudSyncAt:stamp}};
    if('updated_at' in row)patch.updated_at=stamp;
    const valid=async()=>await io.canWrite()&&io.uid===cloudAccount&&guard()&&!ui.editing()&&!trainingRecords.busy&&!autoSyncInFlight;
    if(!await valid())fail('登录或训练内容已变化，请重新读取');
    const scoped=typeof window!=='undefined'&&window.TrainingVault;
    if(scoped&&(!row.cloud_v2||!io.saveRevision))fail('云端尚未完成升级，暂时只允许读取。');
    C.persistBackup(localStorage,new Set([...batchKeys(),...backup]),'training-before-mcp-v2');
    if(scoped){
      await window.TrainingVault.flush?.();
      if(!await valid())fail('本机状态已变，请重新读取。');
      io.check?.();
      await io.saveRevision(io.client,io.uid,row,patch,io.signal);
    }else{
      let query=io.client.from('app_state').update(patch).eq('user_id',io.uid).eq('form_json->>__updatedAt',f.__updatedAt);
      if(f.__syncRevision)query=query.eq('form_json->>__syncRevision',f.__syncRevision);
      if(row.updated_at)query=query.eq('updated_at',row.updated_at);
      if(row.id!=null)query=query.eq('id',row.id);
      io.check?.();
      if(io.signal&&query.abortSignal)query=query.abortSignal(io.signal);
      const result=await query.select('user_id');
      if(result.error||result.data?.length!==1)fail('保存存在冲突或失败，请重新读取，勿重复提交');
    }
    io.check?.();
    const after=await io.read();
    if(after.user_id!==io.uid||after.form_json.__syncRevision!==revision||after.form_json.__updatedAt!==stamp)
      fail('云端结果未确认，请重新读取，勿重复提交');
    try{verifyCloudTrainingWrite(cloneAppStateValue(patch),after);}
    catch{fail('云端结果未确认，请重新读取，勿重复提交');}
    if(!await valid())fail('云端已保存，网页有新变化，已保留本机数据，请核对同步');
    try{
      trainingRecords.run(()=>apply(after));
      if(scoped)await window.TrainingVault.flush?.();
      redraw(fields);
    }catch{fail('云端已保存，本机未确认，请同步后核对，勿重复提交');}
  }

  function getQuick(s,card){
    const subset=new Map(card.items.map(r=>[r.key,s.contexts.get(r.key)]));
    return controls.quickState(card,subset);
  }
  function findCard(s,row,part){
    const all=s.cards.filter(c=>c.items.some(i=>i.key===row&&(part==null||part===i.slot)));
    if(all.length!==1)fail('请读取当日训练动作，按 row 和 part 选择一个动作');
    return all[0];
  }
  function makeCards(s,context){
    s.contexts=new Map();
    const keys=C.list(s.log.allItems).map((text,i)=>{
      const key='d'+s.index+'_i'+i;
      try{
        const q=context(s,key);
        s.contexts.set(key,q);
        const done=q.p?q.p.status==='completed':C.list(s.log.completedItems).includes(text);
        const tracked=q.specs.some(spec=>spec.recorded||spec.recordedAs)||q.p?.setRecordManaged;
        q.done=tracked&&q.specs.length?q.specs.every(spec=>spec.accepted>=spec.plannedGroups):done;
        return {key,text,specs:q.specs,done:q.done};
      }catch{return {key,text,specs:[],unavailable:true};}
    });
    s.cards=W.dayGroups(keys,C.planGroupParts);
    return s;
  }
  function estimates(s,{exclude=[]}={}){
    const movements=[],parts=[];
    for(const card of s.cards){
      if(!card.items.length)continue;
      const q=getQuick(s,card);
      const draft=!exclude.includes(q.id)&&q.version&&!q.unmatched;
      const pending=controls.remaining(card,draft?q:null);
      const unknown=pending.includes(null);
      parts.push({durations:pending});
      movements.push({name:q.action.displayName,exerciseKey:q.action.exerciseKey,
        rows:card.items.map(r=>({row:r.key,part:r.slot})),planned:q.goal,recorded:card.actual,
        draftCount:draft?q.count:null,draftConflict:!!q.unmatched,remainingGroups:pending.length,
        remainingSeconds:unknown?null:W.estimate([{durations:pending}],controls.rest(s.date,card))});
    }
    const remainingGroups=parts.reduce((n,p)=>n+p.durations.length,0);
    const remainingSeconds=parts.some(p=>p.durations.includes(null))?null:W.estimate(parts,controls.rest(s.date));
    return {movements,remainingGroups,remainingSeconds,estimatedEnd:remainingSeconds?new Date(Date.now()+remainingSeconds*1000).toISOString():null};
  }
  function quickView(q){
    const timed=q.action.recordingMode==='time',one=q.action.laterality==='unilateral';
    const quantity=v=>v===''||v==null?null:Number(v);
    return {name:q.action.displayName,exerciseKey:q.action.exerciseKey,goal:controls.displayGoal(q),
      count:q.count,hasDraft:!!q.version,conflict:!!q.unmatched,mode:timed?'time':'reps',perSide:one,
      available:equipmentFor(q.action),sets:q.rows.map((r,i)=>({
        group:i+1,counted:i<q.count,gear:gearView(r.gear),
        ...(one?{left:quantity(r.values[0]),right:quantity(r.values[1])}:{[timed?'seconds':'reps']:quantity(r.values[0])})
      }))};
  }
  function editQuick(q,args){
    const fields=C.setFields(q.action);
    const names=fields.length===2?['left','right']:[q.action.recordingMode==='time'?'seconds':'reps'];
    const groups=new Set();
    for(const set of args.sets||[]){
      const i=set.group-1;
      if(!Number.isInteger(i)||i<0||i>=q.rows.length||groups.has(i))fail('逐组设置需要未重复的有效组号，从 1 开始');
      groups.add(i);
      const row=q.rows[i],gear=gearInput(set,q.action);
      if(gear!==undefined){
        Object.assign(row,{gear,loadChanged:true,pendingWeight:'',pendingKind:''});
      }
      const qty=['reps','seconds','left','right'].filter(k=>k in set);
      if(!qty.length&&gear===undefined)fail('请填写要修改的器材或数量');
      if(qty.length){
        if(qty.length!==names.length||names.some(k=>!Number.isFinite(set[k])))fail('请按动作类型填写次数、秒数或完整的左右两侧');
        const checked=C.validateSet(Object.fromEntries(fields.map((k,j)=>[k,set[names[j]]])),q.action.recordingMode,q.action.laterality);
        if(!checked.ok)fail(checked.errors[0]);
        Object.assign(row,{values:names.map(k=>String(set[k])),touched:names.map(()=>true),invalid:[],edited:true});
      }
    }
  }
  function draftChange(s,args){
    const card=findCard(s,args.row,args.part),q=getQuick(s,card),op=args.operation;
    if(op==='get')return {q,result:quickView(q)};
    if(s.index<0||!s.dates.includes(s.date))fail('本机训练草稿只支持本周日期');
    if(op==='cancel'&&(args.sets||args.count!=null))fail('取消草稿不能同时改组数或器材');
    if(op==='cancel')return {q,result:{cancelled:!!q.version,savedCount:card.actual},clear:true};
    if(q.unmatched)fail('草稿和记录已变化，请先在网页核对或取消该草稿');
    if(!['update','increment','decrement','save'].includes(op))fail('未知草稿操作');
    if(op==='save'&&!q.version&&!args.sets?.length&&args.count==null)fail('没有待保存的草稿');
    if(op==='update'&&!args.sets?.length&&args.count==null)fail('请指定已做组数或逐组修改');
    if((op==='increment'||op==='decrement')&&args.count!=null)fail('加减组数时不能同时指定组数');
    const before=q.count;
    q.count=op==='increment'?q.count+1:op==='decrement'?q.count-1:args.count??q.count;
    if(!Number.isInteger(q.count)||q.count<0||q.count>200)fail('组数需要在 0 到 200 之间');
    controls.extendRows(q,q.count);
    editQuick(q,args);
    const finish=op==='save'||op==='increment'&&before<controls.displayGoal(q)&&q.count===controls.displayGoal(q);
    if(!finish)return {q,result:quickView(q),draft:{signature:q.signature,stamp:controls.stamp(card),version:C.uid('draft'),rows:q.rows,count:q.count}};
    if(q.rows.slice(0,q.count).some(r=>r.pendingWeight))fail('请先确认手填重量');
    if(q.sources.some(({ctx})=>C.list(s.log.exerciseEntries).some(e=>e.planItemId===ctx.p.itemId&&e.reconciliationState==='needs_confirmation')))fail('该动作剂量待确认，请先在网页核对');
    s.log=controls.buildCardLog(q,q.rows.slice(0,q.count),s.sessionId);
    if(q.version)s.consumed.push({id:q.id,version:q.version});
    return {q,finish:true,result:{savedCount:q.count,autoCompleted:op==='increment'}};
  }
  async function localDraft(s,change,io,args){
    if(args.preview!==false)return {...change.result,hasDraft:!change.clear,localOnly:true,preview:true,verified:false};
    if(!await io.canWrite()||!s.guardOK()||ui.editing()||trainingRecords.busy||autoSyncInFlight)fail('草稿或记录已在其他页面更新，请重新读取');
    const {q,draft,clear}=change;
    const store=W.draftStore(localStorage,()=>cloudAccount);
    if(clear){if(q.version)store.clear(q.id);}
    else store.write(q.id,draft);
    const saved=store.read(q.id);
    if(clear?!!saved:saved?.version!==draft.version)fail('本机草稿未确认，请重新读取');
    if(window.TrainingVault?.cache){
      queueAutoSync('逐组草稿变化');
      await window.TrainingVault.flush();
    }
    renderPlan();
    return {...change.result,hasDraft:!!saved,preview:false,verified:true,localOnly:true};
  }
  function applyChecks(s,args,now){
    const all=args.operation==='complete_day',done=args.operation!=='uncheck';
    if(all&&(args.row||args.part!=null||!s.dates.includes(s.date)))fail('一键完成只针对本周指定日期，不接受单个动作');
    if(all&&(!s.log.allItems?.length||s.contexts.size!==s.log.allItems.length))fail('当日没有完整计划，请先核对');
    const card=!all&&args.part!=null?findCard(s,args.row,args.part):null;
    const keys=all?[...s.contexts.keys()]:card?[...new Set(card.items.map(r=>r.key))]:[args.row];
    const contexts=new Map(),checked=new Set(C.list(s.log.completedItems));
    for(const key of keys){
      const ctx=s.contexts.get(key);
      if(!ctx)fail('计划行不属于该日，请重新读取');
      if(!ctx.p){
        if(done)checked.add(ctx.text);else checked.delete(ctx.text);
        s.notes[key]=done;
      }else{
        if(done&&s.log.exerciseEntries.some(e=>e.planItemId===ctx.p.itemId&&e.reconciliationState==='needs_confirmation'))
          fail('该动作剂量待确认，请先在网页核对');
        contexts.set(key,ctx);
      }
    }
    s.log.completedItems=[...checked];
    // The UI identifies a movement by all of its physical rows, including
    // duplicate slots in older programs. Never consume half a shared draft.
    for(const candidate of s.cards){
      if(!done||!candidate.items.some(item=>contexts.has(item.key))||card&&card!==candidate)continue;
      const q=getQuick(s,candidate);
      if(q.unmatched)fail('有不匹配的草稿，请先在训练页核对');
      if(q.version&&candidate.items.some(item=>!contexts.has(item.key)))fail('同一动作跨行暂存，请指定 part 完成整个动作');
    }
    const prepared=controls.prepareChecks(contexts,done,card,s.consumed);
    for(const [key,specs] of prepared){
      s.log=C.recordPlanGroups(s.log,contexts.get(key).p.itemId,specs,{complete:done,source:'plan_check',sessionId:s.sessionId,now});
    }
  }

  function inventoryView(){
    return {inventory:visibleGear(stock()),catalogue:W.catalogue.map(t=>({kind:t.key,name:t.name,
      unit:t.unit||null,suggestedKg:t.weights||[],counts:t.key==='dumbbell'?[1,2]:[1]}))};
  }
  function equipmentChange(args){
    const next={...stock()},seen=new Set();
    if(!['add','remove','update'].includes(args.operation)||!args.items?.length)fail('请选择要添加、修改或移除的器材规格');
    for(const {kind,kg,count} of args.items){
      const type=W.item(kind);
      if(!type||!type.weights&&kg!=null)fail('请使用器材库的有效类型，无重量器材不填公斤数');
      const key=W.stockKey(kind,kg);
      if(seen.has(key))fail('同一规格只能提交一次');
      seen.add(key);
      if(args.operation==='remove'){
        if(!next[key])fail('器材已不在清单中，请重新读取');
        delete next[key];
      }else{
        if(args.operation==='add'&&next[key])fail('已有该器材规格，请用 update 修改数量');
        if(args.operation==='update'&&(!next[key]||!count))fail('请指定已有规格及新数量');
        const n=count??(kind==='dumbbell'?2:1);
        if(n!==1&&!(n===2&&kind==='dumbbell'))fail('只有哑铃可选一对');
        next[key]=n;
      }
    }
    savePersonalEquipment(next);
    return {inventory:visibleGear(stock()),changed:[...seen]};
  }
  function scheduleView(scope='week'){
    if(!['week','default'].includes(scope))fail('请选择本周或默认排期');
    const dates=recordWeekDates(),{bindings,order,modules}=trainingTemplateCatalog();
    const days=scope==='week'?getPlanDays():getPlanTemplate().days;
    return {scope,start:getCurrentWeekRange().start,days:days.map((d,i)=>{
      const weekId=bindings[i].id;
      const templateId=scope==='week'?weekId:order[i];
      const displayName=modules.get(templateId)?.name||d.moduleName||d.focus||d.day;
      return {date:dates[i],day:d.day,weekday:d.weekday,templateId,weekId,defaultId:order[i],
        slotId:'day:'+i,binding:scope==='week'?bindings[i].kind:'default',name:displayName,displayName,focus:d.focus,note:d.protein,items:d.items,
        temporary:!!d.isTemporary||!!d.customized||!modules.has(templateId)};
    })};
  }
  function editSchedule(args){
    const {scope='week',operation,templateId}=args;
    const signature=trainingScheduleSignature(),{days}=scheduleView(scope);
    let ids=scope==='week'?trainingTemplateCatalog().weekSlots.slice():days.map(d=>d.templateId);
    if(operation==='assign'){
      if(!!args.date===!!args.weekday||args.dates||args.weekdays)fail('请指定一个 date 或 weekday');
      const i=days.findIndex(d=>args.date!=null?d.date===args.date:d.weekday===args.weekday);
      if(i<0)fail('请选择本周排期中的日期或星期');
      if(!trainingTemplateCatalog().modules.has(templateId))fail('请从模板库选择有效的 templateId');
      ids[i]=templateId;
    }else{
      if(args.date||args.weekday||templateId||!!args.dates===!!args.weekdays)fail('请用 dates 或 weekdays 指定排期顺序');
      const keys=days.map(d=>args.dates?d.date:d.weekday);
      const selected=(args.dates||args.weekdays).map(value=>keys.indexOf(value));
      if(selected.includes(-1)||new Set(selected).size!==selected.length)fail('请使用本周不重复的日期或星期');
      if(operation==='swap'&&selected.length===2){
        const [a,b]=selected;
        [ids[a],ids[b]]=[ids[b],ids[a]];
      }else if(operation==='reorder'&&selected.length===days.length){
        ids=selected.map(i=>ids[i]);
      }else fail('互换需要两天，重排需要按目标顺序传入本周全部原日期或星期');
    }
    saveTrainingSchedule(scope,ids,signature);
    return scheduleView(scope);
  }
  function rowView(r,index,inventory){
    if(!r.action)return {index,text:r.text,reminder:true};
    const spec=getPlanGroupSpecs(r.text,{},null,r.exerciseKey).specs[0];
    const resolved=W.usablePresets(r.sets,W.recordProfile(r.action),inventory);
    return {index,text:r.text,exerciseKey:r.exerciseKey,name:r.action.displayName,...dose(spec),
      equipment:r.sets.map((g,i)=>g?{...gearView(g),available:!!resolved[i]}:null),
      options:equipmentFor(r.action,inventory)};
  }
  function templateView(id,includeRows=true){
    const {modules,order,bindings}=trainingTemplateCatalog(),dates=recordWeekDates(),days=getPlanTemplate().days;
    const summary=m=>({id:m.id,name:m.name,type:m.type,focus:m.focus,note:m.protein,
      weekdays:order.flatMap((key,i)=>key===m.id?[days[i].weekday]:[]),
      dates:bindings.flatMap((b,i)=>b.id===m.id?[dates[i]]:[]),items:m.items.length});
    if(!id)return {templates:[...modules.values()].map(summary)};
    const m=modules.get(id);
    if(!m)fail('找不到训练模板，请先读取列表中的 id');
    if(!includeRows)return summary(m);
    const inventory=stock();
    return {...summary(m),rows:trainingTemplateRows(m).map((r,i)=>rowView(r,i,inventory))};
  }
  function buildRows(specs,before){
    const originals=before?trainingTemplateRows(before):[],used=new Set(),seen=new Map(),inventory=stock();
    return specs.map(spec=>{
      const old=spec.index!=null?originals[spec.index]:null;
      if(spec.index!=null&&(!old||used.has(spec.index)))fail('原行编号无效或重复，请重新读取模板');
      if(old)used.add(spec.index);
      const action=spec.exerciseKey?findAction(spec.exerciseKey):old?.action;
      if(!action){
        if(!spec.exerciseKey&&old&&!old.action&&Object.keys(spec).length===1)return old;
        fail('请从动作库选择有效 exerciseKey，提醒项只能原样保留或移除');
      }
      const key=action.exerciseKey,changed=!old||old.exerciseKey!==key;
      if(seen.has(key)&&(changed||seen.get(key)))fail('同一动作不能重复添加');
      seen.set(key,changed);
      const original=C.planDose(old?.text||''),time=action.recordingMode==='time';
      const compatible=old?.action&&time===(old.action.recordingMode==='time');
      const groups=spec.groups??original.groups??(changed?3:1);
      const perSide=changed? action.laterality==='unilateral':original.perSide||!original.amount&&action.laterality==='unilateral';
      const unit=original.amount&&compatible?original.unit:time?'秒':'次';
      if(!Number.isInteger(groups)||groups<1||groups>200)fail('组数应为 1 到 200 的整数');
      const value=String(spec.quantity??(compatible?original.amount:time?'30':'8–12')??'')
        .trim().replace(/\s/g,'').replace(/[—~～至-]/g,'–').replace(/／/g,'/');
      const nums=value.split(/[–/]/).map(Number);
      if(value&&(!/^\d+(?:\.\d+)?(?:–\d+(?:\.\d+)?|(?:\/\d+)+)?$/.test(value)||
         nums.some(n=>!(n>0&&Number.isFinite(n))||unit==='次'&&!Number.isSafeInteger(n))||
         value.includes('–')&&nums[1]<nums[0]||value.includes('/')&&nums.length!==groups))fail('请核对每组数量、区间和组数');
      let text;
      if(changed){
        const prefix=old?.text.match(/^(.{1,10})[:：]/)?.[1];
        text=(prefix?prefix+'：':'')+action.displayName+' '+groups+'组'+(value?' × '+(perSide?'每侧':'')+value+unit:'');
      }else{
        text=old.text;
        if(spec.groups!=null&&groups!==original.groups)text=C.setPlanField(text,'sets',String(groups));
        if(spec.quantity!=null&&value!==original.amount){
          if(!original.amount&&value){
            if(!C.planDose(text).group)text=C.setPlanField(text,'sets',String(groups));
            const p=C.planDose(text).after;
            text=text.slice(0,p)+' × '+(perSide?'每侧':'')+value+unit+text.slice(p);
          }else text=C.setPlanField(text,'amount',value);
        }
      }
      const entry=getPlanGroupSpecs(text,{},null,key).specs[0],profile=W.recordProfile(entry.action);
      if(entry.action.exerciseKey!==key||spec.groups!=null&&entry.plannedGroups!==groups||
         spec.quantity!=null&&(entry.dose?.amount||'')!==value)fail('网页无法按指定的组数或每组数量解析该动作');
      let sets=changed?W.usablePresets(old?.sets||[],profile,inventory):old.sets.slice();
      if(spec.equipment!==undefined){
        const choices=spec.equipment;
        if(!Array.isArray(choices)||![0,1,entry.plannedGroups].includes(choices.length))fail('预设器材须为全部组共用一项、逐组一项，或空数组清空');
        sets=Array.from({length:choices.length?entry.plannedGroups:0},(_,i)=>{
          const gear=choices.length===1?choices[0]:choices[i];
          return gear==null?null:gearInput(gear,entry.action,inventory);
        });
      }
      return {text,exerciseKey:key,origin:changed?-1:old.origin,partIndex:changed?0:old.partIndex,action:entry.action,sets:sets.slice(0,entry.plannedGroups)};
    });
  }
  function editTemplate(args){
    const {operation,id,replacementId}=args;
    if(replacementId&&operation!=='delete')fail('只有删除模板可以指定 replacementId');
    if(operation==='create'){
      if(id||!args.name)fail('请填写新模板名称，id 将在保存时生成');
      const created=createTrainingTemplate({name:args.name,focus:args.focus??'',protein:args.note??'',rows:buildRows(args.rows||[])});
      // A staged preview generates a throwaway id that cannot be scheduled.
      return {...templateView(created),id:args.preview===false?created:null};
    }
    const {modules,order,week}=trainingTemplateCatalog(),m=modules.get(id);
    if(!m)fail('请指定长期训练模板 id');
    const hasEdits=[args.name,args.note,args.focus,args.rows].some(v=>v!=null);
    if(operation==='delete'){
      if(hasEdits)fail('删除模板时不能同时修改内容');
      if((order.includes(id)||week.includes(id))&&!replacementId)fail('模板正在使用，请指定 replacementId 替换所有排期引用');
      if(replacementId&&(!modules.has(replacementId)||replacementId===id))fail('请用 replacementId 指定另一个现有模板');
      const {dates,weekdays}=templateView(id,false);
      deleteTrainingTemplate(id,replacementId,trainingTemplateSignature(m));
      return {deletedId:id,name:m.name,replacementId:replacementId??null,dates,weekdays};
    }
    if(operation!=='update'||!hasEdits)fail('请指定需要修改的字段');
    const rows=args.rows?buildRows(args.rows,m):trainingTemplateRows(m);
    saveTrainingTemplate(m.id,{name:args.name??m.name,focus:args.focus??m.focus,
      protein:args.note??m.protein,rows},trainingTemplateSignature(m));
    return templateView(m.id);
  }

  const batchKeys=()=>[PLAN_TEMPLATE_KEY,TEMP_DAILY_PLAN_OVERRIDES_KEY,PERSONAL_EQUIPMENT_KEY,
    TRAINING_SESSION_KEY,DAILY_LOGS_KEY,PLAN_CHECKS_KEY,PLAN_CHECK_META_KEY,AI_WEEKLY_SUMMARIES_KEY];
  const hasPlanDraft=dates=>window.PlanEditor?.hasAnyDraft?.()??dates.some((_,i)=>!!window.PlanEditor?.hasDraft?.(i));
  function trainingGuard(){
    const dates=recordWeekDates();
    return JSON.stringify([today(),cloudAccount,readSyncMarker().owner,getRecordDeletionMarks(),
      ...batchKeys().map(k=>trainingRecords.storage.getItem(k)),controls.wake().enabled,
      dates.map(dateKeys),hasPlanDraft(dates),
      getExerciseLibrary().map(a=>[a.exerciseKey,a.displayName,a.recordingMode,a.laterality,a.equipment])]);
  }
  // Login creates an empty snapshot for today even before the first upload.
  // Only a pristine, automatically generated local shell may fill a missing
  // cloud day. Keep edits, feedback, tombstones and all other days protected.
  function freshToday(date,local,remote){
    if(date!==today()||!local||local.completedCount||getRecordDeletionMarks()['day:'+date])return false;
    const fields=({createdAt,updatedAt,updatedAtIso,legacyCompatibility,...value})=>{
      // A second load sets these two migration flags on the same empty day.
      const {allItemsMigrated,completedItemsMigrated,...legacy}=legacyCompatibility||{};
      return {...value,legacy};
    };
    const empty=fields(C.copy(buildDailyLogShell(date)));
    return sameCloudValue(fields(local),empty)&&(!remote||sameCloudValue(fields(remote),empty));
  }
  function changesFromPage(row,batch,stamp){
    const f=row.form_json,fields={},columns={},local={},dates=recordWeekDates();
    const read=k=>JSON.parse(batch.get(k)??'null');
    const equal=(a,b)=>sameCloudValue(C.copy(a??null),C.copy(b??null));
    const copyColumn=(key,prop,column,next)=>{
      fields[prop]=next;
      if(column&&column in row)columns[column]=next;
      local[key]=next;
    };
    if(batch.has(PERSONAL_EQUIPMENT_KEY))copyColumn(PERSONAL_EQUIPMENT_KEY,'__personalEquipment',null,read(PERSONAL_EQUIPMENT_KEY));
    if(batch.has(TRAINING_SESSION_KEY))copyColumn(TRAINING_SESSION_KEY,'__trainingSession',null,read(TRAINING_SESSION_KEY));
    if(batch.has(PLAN_TEMPLATE_KEY)){
      if(!sameLibrary(row))fail('本机与云端长期模板不同，请先同步');
      copyColumn(PLAN_TEMPLATE_KEY,'__planTemplate','plan_template_json',read(PLAN_TEMPLATE_KEY));
    }
    if(batch.has(TEMP_DAILY_PLAN_OVERRIDES_KEY)){
      const prev=getTempDailyPlanOverrides(),next=read(TEMP_DAILY_PLAN_OVERRIDES_KEY);
      const patches={...f.__tempDailyPlanOverrides};
      for(const i of dates.keys()){
        if(equal(prev[i],next[i]))continue;
        if(next[i])patches[i]=next[i];else delete patches[i];
      }
      fields.__tempDailyPlanOverrides=patches;
      local[TEMP_DAILY_PLAN_OVERRIDES_KEY]=next;
    }
    // Patch only dates and check keys which the domain operation changed.
    // In particular an older local device cannot erase another week's logs.
    const logs={...(row.daily_logs_json??f.__dailyLogs)},before=getDailyLogs(),updatedDates=[];
    if(batch.has(DAILY_LOGS_KEY)){
      const after=read(DAILY_LOGS_KEY);
      for(const date of new Set([...Object.keys(before),...Object.keys(after)])){
        if(equal(before[date],after[date]))continue;
        const remote=logs[date]?C.normalizePlanLog(C.copy(logs[date])):null;
        if(!after[date]||!equal(before[date],remote)&&!freshToday(date,before[date],remote))
          fail('该日训练记录与云端不一致，请先同步');
        logs[date]=after[date];updatedDates.push(date);
      }
      if(updatedDates.length){
        fields.__dailyLogs=logs;
        if('daily_logs_json' in row)columns.daily_logs_json=logs;
        local[DAILY_LOGS_KEY]=after;
      }
    }
    const savedChecks=row.plan_checks_json??f.__planChecks??{};
    for(const [key,prop,old,cloud] of [
      [PLAN_CHECKS_KEY,'__planChecks',getPlanChecks(),planChecksForWeek(savedChecks,f.__planCheckMeta)],
      [PLAN_CHECK_META_KEY,'__planCheckMeta',getPlanCheckMeta(),f.__planCheckMeta||{}]
    ]){
      if(!batch.has(key))continue;
      const next=read(key),joined={...cloud};
      let changed=false;
      for(const k of new Set([...Object.keys(old),...Object.keys(next)])){
        if(equal(old[k],next[k]))continue;
        if(!equal(old[k],cloud[k]))fail('有关打卡存在未同步修改，请先同步');
        if(k in next)joined[k]=next[k];else delete joined[k];
        changed=true;
      }
      if(changed){
        fields[prop]=joined;local[key]=next;
        if(key===PLAN_CHECKS_KEY&&'plan_checks_json' in row)columns.plan_checks_json=joined;
      }
    }
    if(updatedDates.length){
      const refresh=(summaries,records)=>{
        const next={...summaries};
        for(const date of updatedDates){
          const range=getCurrentWeekRange(parseDateKey(date));
          next[range.start]={...buildWeeklyDraft(range,records,next[range.start]),generatedAt:stamp,localUpdatedAt:stamp};
        }
        return next;
      };
      fields.__aiWeeklySummaries=refresh(f.__aiWeeklySummaries,logs);
      local[AI_WEEKLY_SUMMARIES_KEY]=refresh(getAiWeeklySummaries(),read(DAILY_LOGS_KEY));
    }
    return {fields,columns,local,updatedDates};
  }
  function workoutChange(args){
    const current=getTrainingSession(),open=isOpenTrainingSession(current);
    if(args.operation==='start'){
      if(open)fail('当前已有未结束的训练');
      const index=recordWeekDates().indexOf(args.date||today());
      if(index<0||(args.date&&args.date>today())||!getPlanDays()[index]?.items.length)fail('请选择本周今天或之前有安排的训练日');
      setTrainingSession(newTrainingSession(index));
    }else if(['finish','discard'].includes(args.operation)){
      if(!open||!current.workout||args.date&&current.date!==args.date)fail('找不到该日进行中的训练');
      if(current.setEntries?.length)fail('还有逐组编辑中的训练会话，请在训练页核对后结束');
      const result=finishTrainingSession({save:args.operation==='finish',silent:true});
      if(!['finished','discarded'].includes(result.status))fail('结束训练失败，请核对会话');
    }else fail('未知训练指令');
    return {session:sessionView(getTrainingSession()),operation:args.operation};
  }
  async function manage(job,io,row){
    const {action,args}=job,op=args.operation;
    if(action==='library')return library(args);
    if(action==='personal_records')return personalRecords(args,row);
    const f=row.form_json,scope=trainingGuard(),guard=()=>scope===trainingGuard();
    const revision=await digest([action,io.uid,row.updated_at,f.__updatedAt,f.__syncRevision,scope]);
    const inventoryMatches=sameCloudValue(stock(),W.normalizeStock(f.__personalEquipment));
    const sessionMatches=sameCloudValue(getTrainingSession()||null,f.__trainingSession||null);
    const managesPlan=['templates','schedule','planner'].includes(action);
    // The visible days alone cannot reveal a changed unscheduled template or
    // a default assignment hidden behind this week's override.
    const days=getPlanDays(),matches=(!managesPlan||sameLibrary(row))&&
      days.every((d,i)=>{
        const remote=visibleDay(row,i);
        // An identical-looking one-day override must not be overwritten by
        // editing the template it shadows on a different device.
        const binding=day=>[day.weekday,!!day.baseItems,!!day.isTemporary,!!day.pinned,!!day.customized,day.source||''];
        return sameDay(d,remote)&&(!managesPlan||sameCloudValue(binding(d),binding(remote)));
      });
    const localLogs=action==='equipment'?null:getDailyLogs();
    const differences=localLogs?recordDifferences(row,recordWeekDates(),localLogs):new Set();
    const status={revision,localDiffers:!inventoryMatches||!sessionMatches||!matches||differences.size>0,
      ...(['templates','schedule'].includes(action)&&['list','get'].includes(op)?{source:'local'}:{})};
    if(action==='equipment'&&op==='list')return {...status,...inventoryView()};
    if(action==='templates'&&op==='list')return {...status,...templateView()};
    if(action==='templates'&&op==='get'){
      if(!args.id)fail('请指定模板 id');
      return {...status,...templateView(args.id)};
    }
    if(action==='schedule'&&op==='get')return {...status,...scheduleView(args.scope)};
    if(action==='workout'&&op==='status')return {...status,session:sessionView(getTrainingSession()),wake:controls.wake()};
    if(args.revision&&args.revision!==revision||args.preview===false&&args.revision!==revision)fail('缺少当前版本或版本已变化，请先重新读取');
    if(action==='workout'&&op==='keep_awake'){
      if(typeof args.enabled!=='boolean')fail('请明确常亮开关的值');
      if(args.preview!==false)return {...status,enabled:args.enabled,preview:true,localOnly:true};
      if(!await io.canWrite()||!guard())fail('训练状态已变化，请重新读取');
      controls.setWake(args.enabled);
      if(controls.wake().enabled!==args.enabled)fail('常亮设置未保存');
      return {wake:controls.wake(),preview:false,localOnly:true,verified:true};
    }
    if(!inventoryMatches||action!=='equipment'&&(!sessionMatches||!matches))fail('本机训练计划、器材或会话与云端不同，请先核对同步');
    if(ui.editing()||trainingRecords.busy||autoSyncInFlight||!guard())fail('页面正在编辑、同步或已变化，请重新读取');
    if(managesPlan){
      if(isOpenTrainingSession(getTrainingSession()))fail('请先结束当前训练会话');
      if(hasPlanDraft(days))fail('请先处理网页上未保存的模板或排期编辑');
    }
    let command,receipt;
    if(action==='equipment')command=()=>equipmentChange(args);
    if(action==='templates')command=()=>editTemplate(args);
    if(action==='schedule')command=()=>editSchedule(args);
    if(action==='workout')command=()=>workoutChange(args);
    if(action==='planner'){
      if(!window.CoachPanel?.planner?.prepareProgram)fail('定制训练计划尚未加载，请刷新训练页');
      const {store,...proposal}=window.CoachPanel.planner.prepareProgram(args.profile,args.days);
      receipt=await digest([revision,args.profile,proposal]);
      if(args.preview===false&&args.approval!==receipt)fail('请先预览这份整周计划，用户确认后再提交对应的 approval');
      command=()=>{store();return proposal;};
    }
    if(!command)fail('未知的训练工具或操作');
    if(!guard())fail('计划已变化，请重新读取');
    const stamp=new Date().toISOString(),batch=trainingRecords.stage(()=>{
      const value=command();
      if(managesPlan){
        const after=getPlanDays();
        // A template name or note can change without invalidating a counter.
        // A move, replacement or dose edit must not strand a pending draft.
        const recipe=d=>[d.items,d.exerciseKeys||[],d.equipmentPresets||[],d.rowIds||[]];
        for(const [i,date] of recordWeekDates().entries()){
          if(sameCloudValue(recipe(days[i]),recipe(after[i]))&&days[i].focus===after[i].focus)continue;
          const cloudSnapshot=(row.daily_logs_json??f.__dailyLogs)?.[date];
          if(differences.has(date)||!localLogs[date]&&cloudSnapshot?.allItems?.length)
            fail(date+' 的打卡或训练记录与云端不同，请先核对同步');
          if(dateKeys(date).length&&!sameCloudValue(recipe(days[i]),recipe(after[i])))
            fail(date+' 有未保存的逐组草稿，请先保存或取消草稿');
        }
      }
      return value;
    });
    const {fields,columns,local,updatedDates}=changesFromPage(row,batch.values,stamp);
    const changes=Object.keys(fields).length>0;
    const response={...batch.result,changed:changes,updatedDates,preview:args.preview!==false};
    if(response.preview)return {...status,...response,approval:receipt,verified:false};
    if(changes){
      await commit({row,io,fields,columns,stamp,backup:Object.keys(local),guard,apply:()=>{
        trainingRecords.save(local);
        for(const [k,v] of Object.entries(local)){
          if(!sameCloudValue(JSON.parse(trainingRecords.storage.getItem(k)||'null'),v))fail('本机写入失败');
        }
      }});
    }
    return {...response,verified:true};
  }
  window.McpWorkout={manage,checkOwner,recordDifferences,commit,digest,sameDay,visibleDay,dateKeys,gearView,equipmentFor,gearInput,loadFields,dose,
    makeCards,applyChecks,draftChange,localDraft,estimates,findCard,sessionView,library,stock,controls};
})();
