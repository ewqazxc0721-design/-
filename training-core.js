/* Training record semantics. Original implementation for this tracker. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;root.TrainingCore=api;})(typeof globalThis==='object'?globalThis:this,function(){
  'use strict';
  const REGIONS={chest:'胸部',deltoids:'肩部','upper-back':'背阔与上背',trapezius:'斜方肌',serratus:'前锯肌',biceps:'肱二头肌',triceps:'肱三头肌',forearm:'前臂',abs:'腹直肌',obliques:'腹斜肌','lower-back':'下背',gluteal:'臀部',quadriceps:'股四头肌',hamstring:'腘绳肌',adductors:'内收肌','hip-flexors':'髋屈肌',calves:'小腿',tibialis:'胫前肌'};
  const list=v=>Array.isArray(v)?v:[];
  const copy=v=>JSON.parse(JSON.stringify(v));
  const uid=prefix=>prefix+'_'+(typeof crypto!=='undefined'&&crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+'_'+Math.random().toString(36).slice(2));
  const number=v=>v===null||v===undefined||String(v).trim()===''?null:Number.isFinite(Number(v))?Number(v):null;
  const dayKey=d=>{const x=d instanceof Date?d:new Date(d);return `${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,'0')}-${String(x.getDate()).padStart(2,'0')}`;};
  function range(kind='week',now=new Date(),from='',to=''){
    const end=new Date(now.getFullYear(),now.getMonth(),now.getDate()),start=new Date(end);
    if(kind==='week'||kind==='lastWeek'){start.setDate(start.getDate()-((start.getDay()+6)%7));if(kind==='lastWeek'){start.setDate(start.getDate()-7);end.setTime(start.getTime());end.setDate(end.getDate()+6);}}
    else if(kind==='month')start.setDate(1);else if(kind==='30')start.setDate(start.getDate()-29);
    else if(kind==='custom')return {from,to};
    return {from:dayKey(start),to:dayKey(end)};
  }
  function validateSet(input,mode='reps',laterality='bilateral'){
    const s=copy(input||{}),errors=[];
    s.phase=s.phase==='warmup'?'warmup':'work';s.status=s.status==='completed'?'completed':'pending';
    for(const k of ['reps','durationSeconds','externalLoadKg','leftReps','rightReps','leftSeconds','rightSeconds'])s[k]=number(s[k]);
    if(s.countOnly&&['reps','durationSeconds','leftReps','rightReps','leftSeconds','rightSeconds'].every(k=>s[k]===null)){
      s.reps=null;s.durationSeconds=null;
    }else if(mode==='time'){
      if(laterality==='unilateral'){
        if(s.leftSeconds===null||s.rightSeconds===null||s.leftSeconds<0||s.rightSeconds<0||s.leftSeconds+s.rightSeconds<=0)errors.push('请填写左右两侧保持秒数（未做的一侧填 0）');
        s.durationSeconds=s.leftSeconds===null||s.rightSeconds===null?null:s.leftSeconds+s.rightSeconds;
      }
      if(!(s.durationSeconds>0))errors.push('请输入大于 0 的秒数');
      s.reps=null;
    }else if(laterality==='unilateral'){
      if(!Number.isInteger(s.leftReps)||s.leftReps<0||!Number.isInteger(s.rightReps)||s.rightReps<0||s.leftReps+s.rightReps<=0)errors.push('请填写左右两侧实际次数（未做的一侧填 0）');
      s.reps=s.leftReps===null||s.rightReps===null?null:s.leftReps+s.rightReps;
    }else if(!Number.isInteger(s.reps)||s.reps<=0)errors.push('请输入大于 0 的整数次数');
    if(s.externalLoadKg!==null&&s.externalLoadKg<0)errors.push('外加重量不能为负数');
    s.loadInputMode=s.loadInputMode==='perDumbbell'?'perDumbbell':'total';
    if(laterality==='unilateral'&&s.loadInputMode==='perDumbbell')errors.push('单侧动作请填单侧实际使用的器械重量，不按双哑铃乘二');
    s.loadInputKg=number(s.loadInputKg);
    if(s.loadInputKg!==null){if(s.loadInputKg<0)errors.push('重量不能为负数');s.externalLoadKg=s.loadInputKg*(s.loadInputMode==='perDumbbell'?2:1);}
    if(s.effort&&s.effort.value!==''&&s.effort.value!==null){const n=number(s.effort.value);if(!['RIR','RPE'].includes(s.effort.scale)||n===null||n<0||n>10||(s.effort.scale==='RPE'&&n<1))errors.push('RIR 为 0–10，RPE 为 1–10');else s.effort={scale:s.effort.scale,value:n};}else s.effort=null;
    if(!s.id)s.id=uid('set');
    return {ok:!errors.length,errors,set:s};
  }
  function editSet(original,patch,now=new Date().toISOString()){
    return {...copy(original),...copy(patch),id:original.id,baseRevisionId:original.revisionId||null,ancestorRevisionIds:[...new Set([...list(original.ancestorRevisionIds),original.revisionId].filter(Boolean))],revisionId:uid('rev'),revision:(original.revision||0)+1,updatedAt:now};
  }
  // A plan set has a stable ID. Two offline check-ins can record the exact
  // same measurement with different revision IDs and times.
  function sameSetContent(a,b){
    if(a.conflictVersions||b.conflictVersions||!a.revisionId||!b.revisionId)return false;
    const fields=({revision,revisionId,baseRevisionId,ancestorRevisionIds,updatedAt,createdAt,
      resolvedRevisionIds,conflictResolvedAt,deletedAt,source,...measurement})=>({
      ...measurement,deletedAt:!!deletedAt,source:source==='plan_check'?'quick_groups':source
    });
    const left=fields(a),right=fields(b);
    return [...new Set([...Object.keys(left),...Object.keys(right)])]
      .every(key=>JSON.stringify(left[key]??null)===JSON.stringify(right[key]??null));
  }
  function coalesceSetRevisions(a,b){
    const [winner,other]=[a,b].sort((x,y)=>(y.revision||0)-(x.revision||0)||
      String(y.updatedAt||'').localeCompare(String(x.updatedAt||''))||String(y.revisionId).localeCompare(String(x.revisionId)));
    const ancestors=new Set([...list(winner.ancestorRevisionIds),...list(other.ancestorRevisionIds),
      ...list(other.resolvedRevisionIds),winner.baseRevisionId,other.baseRevisionId,other.revisionId].filter(Boolean));
    ancestors.delete(winner.revisionId);
    return {...copy(winner),ancestorRevisionIds:[...ancestors]};
  }
  function mergeSets(a,b){
    const map=new Map();
    for(const s of [...list(a),...list(b)]){
      if(!s||!s.id)continue;
      const old=map.get(s.id);if(!old){map.set(s.id,copy(s));continue;}
      const equal=JSON.stringify(old)===JSON.stringify(s);
      if(equal)continue;
      if(list(s.resolvedRevisionIds).includes(old.revisionId)){map.set(s.id,copy(s));continue;}
      if(list(old.resolvedRevisionIds).includes(s.revisionId))continue;
      if(list(s.ancestorRevisionIds).includes(old.revisionId)){map.set(s.id,copy(s));continue;}
      if(list(old.ancestorRevisionIds).includes(s.revisionId))continue;
      // A direct descendant wins even if the editing device clock is behind.
      if(s.baseRevisionId&&s.baseRevisionId===old.revisionId){map.set(s.id,copy(s));continue;}
      if(old.baseRevisionId&&old.baseRevisionId===s.revisionId)continue;
      if(old.revisionId&&old.revisionId===s.revisionId){
        if(s.conflictResolvedAt&&!old.conflictResolvedAt)map.set(s.id,copy(s));
        continue;
      }
      if(sameSetContent(old,s)){map.set(s.id,coalesceSetRevisions(old,s));continue;}
      const variants=[...(old.conflictVersions||[]),old,...(s.conflictVersions||[]),s].map(v=>{const x=copy(v);delete x.conflictVersions;return x;});
      const unique=Array.from(new Map(variants.map(v=>[v.revisionId||JSON.stringify(v),v])).values());
      const winner=copy([...unique].sort((x,y)=>(y.revision||0)-(x.revision||0)||String(y.updatedAt||'').localeCompare(String(x.updatedAt||''))||String(y.revisionId||'').localeCompare(String(x.revisionId||'')))[0]);
      winner.conflictVersions=unique;
      // Do not resurrect a deleted row while a concurrent edit awaits resolution.
      if(unique.some(v=>v.deletedAt))winner.deletedAt=unique.find(v=>v.deletedAt).deletedAt;
      map.set(s.id,winner);
    }
    return Array.from(map.values());
  }
  // IDs made from the original slot stay with an entry when the plan moves.
  // A new exercise in that slot must not reuse its predecessor's set IDs.
  function availableEntryId(base,used){
    let id=base,n=1;
    while(used.has(id))id=base+'_copy_'+(++n);
    return id;
  }
  function renamePlanEntry(log,e,id){
    const base=e.id;
    e.id=id;
    for(const s of list(e.sets)){
      if(!s.id?.startsWith(base+'_group_'))continue;
      const old=s.id;
      s.id=id+old.slice(base.length);
      for(const v of list(s.conflictVersions))v.id=s.id;
      if(e.acceptedSetDoses?.[old]){
        e.acceptedSetDoses[s.id]=e.acceptedSetDoses[old];
        delete e.acceptedSetDoses[old];
      }
    }
    for(const p of list(log.planProgressItems)){
      if(p.itemId===e.planItemId&&p.doseRevisionSource===base)p.doseRevisionSource=id;
    }
  }
  // A first check on each side of a reorder creates IDs from two different
  // positions. Align only newly generated rows, never independent manual sets.
  function alignPlanEntryIds(log,target,common){
    const peers=list(target?.exerciseEntries);
    if(!peers.length)return;
    const known=new Set(list(common?.exerciseEntries).map(e=>e.id));
    const used=new Set([...peers,...list(log.exerciseEntries)].map(e=>e.id));
    const generated=e=>String(e.id).startsWith('plan_groups_');
    const key=e=>JSON.stringify([e.planItemId,e.exerciseKey,e.occurrence||0]);
    const linked=peers.filter(e=>generated(e)&&e.planItemId&&!known.has(e.id));
    for(const e of list(log.exerciseEntries)){
      if(!generated(e)||known.has(e.id))continue;
      const match=e.planItemId&&linked.find(x=>key(x)===key(e));
      const collision=peers.some(x=>x.id===e.id);
      if(!match&&!collision)continue;
      const next=match?match.id:availableEntryId(e.id,used);
      if(next===e.id)continue;
      used.add(next);
      renamePlanEntry(log,e,next);
    }
  }
  function normalizePlanLog(log){
    const entries=list(log?.exerciseEntries);
    if(entries.length<2)return log;
    const used=new Set(entries.map(e=>e?.id));
    if(used.size===entries.length)return log;
    // Repair old collisions within one dated snapshot, before combining devices.
    // A moved row may legitimately have a different planItemId on another device.
    const seen=new Map();
    let result=log;
    for(const [i,entry] of entries.entries()){
      const base=entry?.id;
      if(!String(base).startsWith('plan_groups_'))continue;
      if(!seen.has(base)){seen.set(base,entry);continue;}
      if(entry.planItemId&&seen.get(base).planItemId===entry.planItemId)continue;
      if(result===log)result=copy(log);
      const e=result.exerciseEntries[i],id=availableEntryId(base,used);
      used.add(id);
      renamePlanEntry(result,e,id);
    }
    return result;
  }
  function mergeEntries(a,b,chooseEntry){
    const map=new Map();
    for(const e of [...list(a),...list(b)]){
      if(!e||!e.id)continue;const old=map.get(e.id);
      if(!old){map.set(e.id,copy(e));continue;}
      const latest=chooseEntry?.(old,e)||(String(e.updatedAt||'')>String(old.updatedAt||'')?e:old);
      map.set(e.id,{...copy(latest),linkedFactIds:[...new Set([...list(old.linkedFactIds),...list(e.linkedFactIds)])],sets:mergeSets(old.sets,e.sets)});
    }
    return Array.from(map.values());
  }
  function activeSets(e){return list(e.sets).filter(s=>s.status==='completed'&&!s.deletedAt&&!s.deleted&&!s.revoked&&!s.conflictVersions);}
  function isReminderText(text){
    return /^(?:\[[^\]]*\]\s*)?(?:不进行|不做|避免|禁止|暂停训练|记录|保证|拍照|拍同角度|睡眠|喝水|多睡|多吃|体重记录|热量记录|蛋白安排)/.test(String(text||'').trim());
  }
  // A reminder check in a legacy log can look like a completed work set,
  // including after the plan has changed. Use its original text, never the
  // movement that now occupies the same row. Keep measurements intact.
  function trainingSets(entry,log){
    if(!entry||entry.deletedAt||entry.deleted||entry.revoked)return [];
    const sets=activeSets(entry);
    if(!sets.length)return sets;
    const text=entry.planText||(entry.planItemId&&list(log?.planProgressItems).find(p=>p.itemId===entry.planItemId)?.snapshotItemText)||entry.displayNameSnapshot;
    if(!isReminderText(text))return sets;
    return sets.filter(set=>{
      if(set.confirmedByUser||set.quantitySource==='entered'||set.equipmentSnapshot||set.externalLoadKg!=null)return true;
      const source=set.source||entry.source;
      const measured=[set.reps,set.durationSeconds,set.leftReps,set.rightReps,set.leftSeconds,set.rightSeconds].some(v=>Number(v)>0);
      if(source==='plan_check')return measured&&set.quantitySource!=='plan_confirmed';
      // Early versions did not set source on automatic count-only rows.
      return !!source||!set.countOnly||!(entry.planItemId||entry.previousPlanItemId)||measured;
    });
  }
  // A row position is not evidence of a link. An earlier plan must contain
  // both the previous item and the movement that was actually recorded.
  function entryLink(e,log){
    if(e.planItemId&&e.reconciliationState!=='unlinked'&&list(log?.planProgressItems).some(p=>p.itemId===e.planItemId))return 'current';
    if(e.confirmedAsRecorded&&e.previousPlanItemId&&e.originalExercise?.key===e.exerciseKey&&
        e.originalExercise.planItemId===e.previousPlanItemId)return 'historical';
    if(e.previousPlanItemId&&list(log?.planRevisions).some(rev=>list(rev.planProgressItems).some(old=>
      old.itemId===e.previousPlanItemId&&(!e.planText||e.planText===old.snapshotItemText)&&
      (old.exerciseKey===e.exerciseKey||list(old.simpleSetTargets).some(t=>t.exerciseKey===e.exerciseKey)))))return 'historical';
    return e.planItemId||e.previousPlanItemId||e.planCheckKey||e.planText?'unlinked':'extra';
  }
  // Project once per dated log. Repeated IDs from a mirror count once. Old
  // generated collisions are first disambiguated by normalizePlanLog.
  function trainingEntries(log){
    const seen=new Set(),rows=[];
    for(const entry of list(normalizePlanLog(log)?.exerciseEntries)){
      if(!entry||entry.deletedAt||entry.deleted||entry.revoked)continue;
      const active=activeSets(entry);
      if(!active.length)continue;
      const training=trainingSets(entry,log),ignored=active.length-training.length;
      const sets=training.filter(s=>{
        if(!s.id)return true;
        if(seen.has(s.id))return false;
        seen.add(s.id);return true;
      });
      if(sets.length||ignored)rows.push({entry,sets,ignored,link:entryLink(entry,log)});
    }
    return rows;
  }
  function planEvidence(log,rows){
    const pending=new Set(rows.flatMap(r=>list(r.unmatched).map(old=>old.entryId)));
    const counts={historicalSets:0,unlinkedSets:0,needsReviewSets:0,ignoredReminderSets:0};
    const entries=trainingEntries(log);
    for(const r of entries){
      counts.ignoredReminderSets+=r.ignored;
      if(pending.has(r.entry.id))r.link='needs_review';
      if(r.link==='historical')counts.historicalSets+=r.sets.length;
      if(r.link==='unlinked')counts.unlinkedSets+=r.sets.length;
      if(r.link==='needs_review')counts.needsReviewSets+=r.sets.length;
    }
    return {entries,counts};
  }
  function migrateLogs(logs){
    const out=copy(logs||{});for(const log of Object.values(out)){log.schemaVersion=Math.max(3,Number(log.schemaVersion)||0);log.exerciseEntries=list(log.exerciseEntries);}return out;
  }
  // Older journal formats can report a session total and a single-set best
  // independently. A total alone must never become a personal set record.
  function aggregateDose(value){
    const amount=number(value.amount);
    const groups=number(value.sets)||(['组','set'].includes(value.unit)?amount:null);
    const per=number(value.repsPerSet),best=number(value.bestSetReps);
    const reps=groups>0&&per>0?groups*per:number(value.reps)||(['次','个','下','rep','reps'].includes(value.unit)?amount:null);
    const unit=value.durationUnit||value.unit,duration=number(value.duration)||(unit===value.unit?amount:null);
    const seconds=!(groups>0)&&duration>0&&['秒','second','分钟','minute'].includes(unit)?duration*(['分钟','minute'].includes(unit)?60:1):null;
    if(!(groups>0||reps>0||best>0||seconds>0||per>0))return null;
    return {groups:groups>0?groups:null,reps:reps>0?reps:null,seconds,repsPerSet:per>0?per:null,bestSetReps:best>0?best:null};
  }
  const planPhase=(log,text,phase='work')=>{
    if(/^\s*热身\s*[：:]/.test(text||''))return 'warmup';
    return log.dayType==='note_only'||/^\s*不进行/.test(text||'')?'recovery':phase;
  };
  // Compress consecutive equal measurements for a single day. No notes, plan,
  // chat, set identifiers, deleted facts, or editing state enter the index.
  // Keep load paired with reps: adding separate maxima inflates volume.
  function summarizeDay(date,log,library){
    if(list(log.exerciseEntries).some(e=>list(e.sets).some(s=>s.conflictVersions)))return null;
    const points=[],seen=new Set();
    let previous;
    for(const r of observations({[date]:log},library)){
      if(r.id&&seen.has(r.id))continue;
      if(r.id)seen.add(r.id);
      const tuple=JSON.stringify([r.exerciseKey,r.name,r.phase,r.mode,r.source,r.groups,r.reps,r.seconds,r.load,
        r.leftReps,r.rightReps,r.leftSeconds,r.rightSeconds,r.gear?.kind,r.gear?.count,r.sessionKey,!!r.planOnly]);
      // Order matters for the load associated with a daily record.
      if(tuple===previous)points.at(-1)[0]++;
      else points.push([1,...JSON.parse(tuple)]);
      previous=tuple;
    }
    return {points};
  }
  function observations(logs,library,evidenceByDate,summaries){
    const lib=new Map(list(library).map(a=>[a.exerciseKey,a])),out=[];
    for(const [date,day] of Object.entries(summaries||{})){
      if(logs?.[date])continue;
      for(const [n,exerciseKey,name,phase,mode,source,groups,reps,seconds,load,leftReps,rightReps,
        leftSeconds,rightSeconds,kind,count,sessionKey,planOnly] of day.points){
        const action=lib.get(exerciseKey)||{},gear=kind?{kind,count}:undefined;
        for(let i=0;i<n;i++)out.push({id:'summary-'+out.length,date,exerciseKey,name,phase,mode,source,groups,
          reps,seconds,load,leftReps,rightReps,leftSeconds,rightSeconds,sessionKey,planOnly,action,gear});
      }
    }
    for(const [date,log] of Object.entries(logs||{})){
      const linked=new Set(),covered=new Set(),measured=new Set(),precisePlans=new Set(),preciseRecords=new Set(),aggregateActions=new Set();
      for(const e of list(log.exerciseEntries)){
        for(const id of list(e.linkedFactIds))linked.add(id);
        if(e.planItemId&&e.replacedLegacyProgress)covered.add(e.planItemId);
      }
      for(const {entry:e,sets,link} of evidenceByDate?.[date]?.entries||trainingEntries(log)){
        if(!sets.length)continue;
        if(e.planItemId)measured.add(e.planItemId);
        const action=lib.get(e.exerciseKey)||{};
        // A logged set keeps its original training/recovery classification after a plan swap.
        const context=!e.planItemId&&e.previousPlanItemId?{dayType:e.previousDayType}:log;
        const phase=e.planItemId||e.planText?planPhase(context,e.planText,e.phase):e.phase;
        for(const s of sets)out.push({id:s.id,date,entryId:e.id,link,exerciseKey:e.exerciseKey,name:e.displayNameSnapshot||action.displayName||e.exerciseKey,phase:phase&&phase!=='work'?phase:s.phase||'work',mode:e.mode||'reps',reps:number(s.reps),seconds:number(s.durationSeconds),load:number(s.externalLoadKg),leftReps:s.leftReps,rightReps:s.rightReps,leftSeconds:s.leftSeconds,rightSeconds:s.rightSeconds,quantitySource:s.quantitySource,source:'sets',action,sessionId:e.sessionId||e.id,sessionKey:s.trainingSessionId||e.sessionId,gear:s.equipmentSnapshot,planOnly:s.source==='plan_check'&&s.quantitySource!=='entered'&&!s.confirmedByUser});
      }
      // Only user-stated aggregate values, not the prescribed dose from check marks.
      for(const r of list(log.aiCaptureRecords)){
        if(r.recordType!=='training_fact')continue;
        const write=r.structuredWrite;
        if(r.revoked||r.deleted||r.deletedAt||linked.has(r.id)||['pending_confirmation','skipped'].includes(write?.status)){
          if(r.id)preciseRecords.add(r.id);
          if(write?.eventId)preciseRecords.add(write.eventId);
          continue;
        }
        const v=(r.userModified?r.currentValue:r.originalValue)||r.currentValue||r.originalValue||{};
        const p=list(log.planProgressItems).find(p=>(write?.itemId&&p.itemId===write.itemId)||(write?.planCheckKey&&p.planCheckKey===write.planCheckKey));
        const action=lib.get(r.exerciseKey||v.exerciseKey||p?.exerciseKey)||list(library).find(a=>a.displayName===v.exercise||list(a.aliases).includes(v.exercise));
        const dose=aggregateDose(v);
        if(!action||!dose||p&&covered.has(p.itemId))continue;
        const phase=p?planPhase(log,p.snapshotItemText,v.phase||r.phase):v.phase||r.phase||'work';
        out.push({id:'capture:'+date+':'+r.id,date,exerciseKey:action.exerciseKey,name:action.displayName,phase,mode:action.recordingMode||'reps',...dose,source:'legacy-aggregate',action});
        if(write?.eventId)preciseRecords.add(write.eventId);
        preciseRecords.add(r.id);aggregateActions.add(action.exerciseKey);if(p)precisePlans.add(p.itemId);
      }
      // Protocol v2 also has a standalone records form. Do not add an overlapping
      // AI projection for the same action again when explicit linkage is unavailable.
      for(const r of list(log.records)){
        if(!['plan_progress','extra_training','training_fact'].includes(r.type))continue;
        const ids=[r.recordId,r.candidateId,r.extraEventId].filter(Boolean);
        if(r.revoked||r.deleted||r.deletedAt||ids.some(id=>linked.has(id)||preciseRecords.has(id))){
          ids.forEach(id=>preciseRecords.add(id));
          continue;
        }
        const action=lib.get(r.exerciseKey)||list(library).find(a=>a.displayName===r.exerciseName||list(a.aliases).includes(r.exerciseName));
        if(!action)continue;
        const extra=r.type==='extra_training'||r.extraEventId&&!r.planItemId;
        const p=!extra&&list(log.planProgressItems).find(p=>r.planItemId?p.itemId===r.planItemId:p.exerciseKey===action.exerciseKey);
        const mirrored=!extra&&aggregateActions.has(action.exerciseKey)&&(!r.planItemId||precisePlans.has(r.planItemId));
        if(mirrored||(p&&covered.has(p.itemId))){
          ids.forEach(id=>preciseRecords.add(id));
          continue;
        }
        const dose=aggregateDose(r);
        if(!dose)continue;
        const phase=p?planPhase(log,p.snapshotItemText,r.phase):r.phase||'work';
        out.push({id:'protocol:'+date+':'+(r.recordId||r.candidateId),date,exerciseKey:action.exerciseKey,name:action.displayName,phase,mode:action.recordingMode||'reps',...dose,source:'legacy-aggregate',action});
        ids.forEach(id=>preciseRecords.add(id));
        if(p)precisePlans.add(p.itemId);
      }
      // Legacy projections are only used when not replaced by explicitly linked detail.
      for(const p of list(log.planProgressItems)){
        if(p.revoked||p.deletedAt||p.deleted||covered.has(p.itemId)||measured.has(p.itemId)||precisePlans.has(p.itemId)||!(Number(p.completedAmount)>0))continue;
        const action=lib.get(p.exerciseKey)||{};
        // Old check marks may be derived from a plan, not a user stated actual dose.
        if(isReminderText(p.snapshotItemText)||p.setRecordManaged&&!(Number(p.setRecordBaseAmount)>0))continue;
        out.push({id:'legacy:'+date+':'+p.itemId,date,exerciseKey:p.exerciseKey,name:p.snapshotDisplayName||action.displayName||p.exerciseKey,phase:planPhase(log,p.snapshotItemText,p.phase),mode:action.recordingMode||'reps',groups:null,reps:null,seconds:null,source:'legacy-completion',action});
      }
      for(const e of list(log.extraTrainingEvents)){
        if(e.revoked||e.deleted||e.deletedAt||e.countsTowardTraining===false||[e.id,e.sourceRecordId,e.sourceMessageId].some(id=>id&&(linked.has(id)||preciseRecords.has(id))))continue;
        const action=lib.get(e.exerciseKey)||{};
        const dose=aggregateDose(e);
        if(!dose&&!(number(e.amount)>0))continue;
        out.push({id:'extra:'+date+':'+e.id,date,exerciseKey:e.exerciseKey,name:e.snapshotDisplayName||action.displayName||e.exerciseKey,phase:e.phase||'work',mode:action.recordingMode||'reps',...dose,source:'legacy-aggregate',action});
      }
    }
    return out;
  }
  const isRecovery=row=>row.phase==='recovery'||row.action.category==='recovery'||['stretch','mobility','cardio'].includes(row.action.exerciseType);
  function stats(logs,library,period,summaries){
    const rows=observations(logs,library,null,summaries).filter(r=>(!period?.from||r.date>=period.from)&&(!period?.to||r.date<=period.to));
    const muscles=Object.fromEntries(Object.keys(REGIONS).map(k=>[k,{primary:0,secondary:0,unknown:0,rows:[]}]));
    const days={},actions={},seen=new Set();let groups=0,reps=0,seconds=0,volume=0,legacy=0,detail=0,unknown=0,conflicts=0;
    for(const log of Object.values(logs||{}))for(const e of list(log.exerciseEntries))for(const s of list(e.sets))if(s.conflictVersions)conflicts++;
    for(const r of rows){
      const key=r.id?r.date+':'+r.id:r;
      if(seen.has(key))continue;seen.add(key);
      const recovery=isRecovery(r);
      const warmup=r.phase==='warmup',n=r.source==='sets'?1:r.groups;
      const d=days[r.date]||(days[r.date]={strength:false,recovery:false,groups:0,rows:[]});d.rows.push(r);
      if(recovery)d.recovery=true;else if(!warmup)d.strength=true;
      if(r.source==='sets')detail++;else legacy++;
      if(recovery||warmup)continue;
      if(n!==null&&n!==undefined){groups+=n;d.groups+=n;}
      if(r.reps!==null&&r.reps!==undefined)reps+=r.reps;
      if(r.seconds!==null&&r.seconds!==undefined)seconds+=r.seconds;
      if(r.load!==null&&r.load!==undefined&&r.reps!==null&&r.reps!==undefined)volume+=r.load*r.reps;
      const prim=list(r.action.primaryMuscles),sec=list(r.action.secondaryMuscles);
      if(!prim.length)unknown++;
      for(const [keys,role] of [[prim,'primary'],[sec,'secondary']])for(const m of new Set(keys))if(muscles[m]){if(n!==null&&n!==undefined)muscles[m][role]+=n;else muscles[m].unknown++;muscles[m].rows.push({...r,role});}
      const a=actions[r.exerciseKey]||(actions[r.exerciseKey]={key:r.exerciseKey,name:r.name,points:{},bestReps:null,bestSeconds:null,bestLoad:null,records:[]});
      const p=a.points[r.date]||(a.points[r.date]={date:r.date,reps:null,seconds:null,load:null,totalReps:0,volume:0});
      if(r.source==='sets'){
        if(r.reps!==null){p.reps=Math.max(p.reps||0,r.reps);a.bestReps=Math.max(a.bestReps||0,r.reps);}
        if(r.seconds!==null){p.seconds=Math.max(p.seconds||0,r.seconds);a.bestSeconds=Math.max(a.bestSeconds||0,r.seconds);}
        if(r.load!==null){p.load=Math.max(p.load||0,r.load);a.bestLoad=Math.max(a.bestLoad||0,r.load);}
      }
      if(r.reps!==null&&r.reps!==undefined)p.totalReps+=r.reps;
      if(r.load!==null&&r.load!==undefined&&r.reps!==null&&r.reps!==undefined)p.volume+=r.load*r.reps;
    }
    return {rows,days,muscles,actions,groups,reps,seconds,volume,detail,legacy,unknown,conflicts,trainingDays:Object.values(days).filter(d=>d.strength).length,recoveryDays:Object.values(days).filter(d=>d.recovery).length};
  }
  // Compare full repetitions. Activation drills, holds, horizontal rows and
  // eccentric-only negatives are separate exercises even when named 引体.
  function feedbackExercise(row){
    if(row.mode==='time'||row.action.exerciseType==='choice')return null;
    const name=String(row.action.displayName||row.name||row.exerciseKey||'');
    if(/肩胛|悬垂|停留|静止|下拉|水平|离心|scapular|hang|hold|horizontal|eccentric|negative/i.test(name))return null;
    if(/俯卧撑|push[- ]?ups?\b/i.test(name))return 'pushup';
    if(/引体|(?:pull|chin)[- ]?ups?\b/i.test(name))return 'pullup';
    return null;
  }
  function weeklyFeedbackMetrics(logs,library,period=range()){
    const week=Object.fromEntries(Object.entries(logs||{}).filter(([date,log])=>log&&date>=period.from&&date<=period.to));
    const {days,trainingDays}=stats(week,library);
    const result={trainingDays:trainingDays||null,pushupBest:null,pullupBest:null,pullupTotal:null};
    for(const day of Object.values(days))for(const row of day.rows){
      if(row.phase==='warmup'||isRecovery(row))continue;
      const family=feedbackExercise(row);
      if(!family)continue;
      const best=row.source==='sets'?row.reps:row.bestSetReps||row.repsPerSet||(row.groups===1?row.reps:null);
      const field=family+'Best';
      if(Number.isInteger(best)&&best>0)result[field]=Math.max(result[field]||0,best);
      if(family==='pullup'&&Number.isInteger(row.reps)&&row.reps>0)result.pullupTotal=(result.pullupTotal||0)+row.reps;
    }
    return result;
  }
  function projection(entry){
    const work=activeSets(entry).filter(s=>s.phase!=='warmup');
    return {groups:work.length,reps:work.reduce((n,s)=>n+(number(s.reps)||0),0),seconds:work.reduce((n,s)=>n+(number(s.durationSeconds)||0),0)};
  }
  function planGroupParts(text){
    const prescription=String(text).split(/[;；]/)[0];
    const split=value=>value.split(/[+＋]/).map(s=>s.trim()).filter(Boolean);
    // Imported plans can put the action list before a colon and the doses after it.
    const paired=prescription.match(/^(.+[+＋].+?)[:：]\s*(各?\d.*)$/);
    if(paired){
      const names=split(paired[1]),doses=split(paired[2]);
      if(doses.length===names.length||doses.length===1)return names.map((name,i)=>name+' '+(doses[i]||doses[0]));
    }
    return split(prescription);
  }
  // Both editors use the same prescription. Never pick up rest or tempo in a note.
  function planDose(part){
    const text=String(part).split(/[;；]/)[0];
    const group=/(\d+(?:\s*[-–—~～至]\s*\d+)?)\s*(组|轮)/.exec(text);
    const after=group?group.index+group[0].length:0;
    const tail=text.slice(after);
    const quantity=/(每侧|每边|每组|左右各)?\s*(\d+(?:\.\d+)?(?:\s*[-–—~～至]\s*\d+(?:\.\d+)?|(?:\s*\/\s*\d+)+)?)\s*(次|个|下|reps?|秒|分钟|min|s)/i;
    const hit=tail.match(/目标\s*(\d+(?:\s*\/\s*\d+)+)(?![\d/])/);
    const plain=group&&tail.match(/^\s*(?:[xX×*]|每组)\s*(每侧|每边|左右各)?\s*(\d+(?:\s*[-–—~～至]\s*\d+|(?:\s*\/\s*\d+)+)?)\s*$/);
    const m=hit||plain||tail.match(quantity);
    // A rest period or tempo following a bare group count is not a set target.
    if(group&&m&&/休息|间歇|停留|顶峰|离心|组间/.test(tail.slice(0,m.index)))return planDose(text.slice(0,after));
    const value=m?(hit?hit[1]:m[2]):'';
    const unit=hit?'次':/^(秒|s)$/i.test(m?.[3])?'秒':/^(分钟|min)$/i.test(m?.[3])?'分钟':'次';
    const amount=value.replace(/\s/g,'').replace(/[-—~～至]/g,'–');
    const groups=group?Number(group[1].split(/[-–—~～至]/).pop()):null;
    const from=m?after+m.index+m[0].indexOf(value):null;
    const perSide=!hit&&!!m&&/每侧|每边|左右各/.test(m[1]);
    return {groups,amount,unit,perSide,group,from,to:from===null?null:from+value.length,after};
  }
  function setPlanField(part,field,value){
    const d=planDose(part);
    const insert=(i,str)=>part.slice(0,i)+str+part.slice(i);
    if(field==='sets'){
      if(d.group)return part.replace(d.group[0],value+d.group[2]);
      if(d.from!=null){
        const i=part.slice(0,d.from).replace(/(?:每侧|每边|每组|左右各|目标)?\s*$/,'').length;
        return part.slice(0,i).trimEnd()+' '+value+'组 × '+part.slice(i).trimStart();
      }
      return part.trimEnd()+' '+value+'组';
    }
    if(d.from!=null){
      if(!value)return part.slice(0,d.from).replace(/(?:[，,]?\s*目标|[xX×*]\s*)?\s*(?:每侧|每边|每组|左右各)?\s*$/,'')+part.slice(d.to).replace(/^\s*(次|个|下|reps?|分钟|min|秒|s)?/i,'');
      const suffix=part.slice(d.to);
      const missingUnit=/目标\s*$/.test(part.slice(0,d.from))&&!value.includes('/')&&!/^\s*(次|个|下)/.test(suffix);
      return part.slice(0,d.from)+value+(missingUnit?'次':'')+suffix;
    }
    if(!value)return part;
    return d.group?insert(d.after,' × '+value+'次'):part.trimEnd()+' '+value+'次';
  }
  function prescribedValue(spec,index){
    if(!spec.dose||index>=spec.plannedGroups)return null;
    const {amount,unit,perSide}=spec.dose;
    if((spec.action.recordingMode==='time')!==(unit!=='次') || !amount || !/^\d+(?:\.\d+)?(?:\/\d+)*$/.test(amount) || (spec.action.laterality==='unilateral'&&!perSide))return null;
    const parts=amount.split('/');
    const value=Number(parts.length>1?parts[index]:amount);
    if(!(value>0)||!Number.isFinite(value))return null;
    return unit==='分钟'?value*60:value;
  }
  function workSets(entries){
    return entries.flatMap(e=>activeSets(e).filter(s=>s.phase!=='warmup'));
  }
  function setFields(action){
    const seconds=action.recordingMode==='time';
    return action.laterality==='unilateral'?(seconds?['leftSeconds','rightSeconds']:['leftReps','rightReps']):[seconds?'durationSeconds':'reps'];
  }
  function setQuantity(s,spec,i,now){
    const fields=setFields(spec.action);
    const proposed=spec.values?.[i];
    const fixed=prescribedValue(spec,i);
    const values=proposed||fields.map(()=>fixed);
    if(values.length!==fields.length)throw Error('请核对每组数量');
    const patch=Object.fromEntries(fields.map((field,j)=>[field,number(values[j])]));
    if(fields.every(k=>patch[k]===number(s[k])))return;
    patch.countOnly=fields.every(k=>patch[k]===null);
    if(patch.countOnly)Object.assign(patch,{reps:null,durationSeconds:null});
    const checked=validateSet({...s,...patch},spec.action.recordingMode,spec.action.laterality);
    if(!checked.ok)throw Error(spec.action.displayName+' 第'+(i+1)+'组：'+checked.errors[0]);
    for(const key of ['reps','durationSeconds'])patch[key]=checked.set[key];
    patch.quantitySource=patch.countOnly?null:values.every(v=>number(v)===fixed)?'plan_confirmed':'entered';
    Object.assign(s,editSet(s,patch,now));
  }
  function setEquipment(s,spec,i,now,created){
    // Presets apply to new sets only. An explicit null skips the preset,
    // and re-checking must restore the original measured weight.
    const entered=spec.loads?.[i];
    const gear=entered===undefined&&created?spec.equipmentPresets?.[i]:entered;
    if(gear===undefined)return;
    if(gear===null&&!s.equipmentSnapshot&&s.externalLoadKg==null&&s.loadInputKg==null)return;
    const dual=gear?.count===2;
    const apparatus=gear?.kg===null&&gear.source==='stock'&&gear.count===1&&typeof gear.name==='string'&&gear.name.trim();
    if(gear&&!apparatus&&(!Number.isFinite(gear.kg)||gear.kg<0||gear.kg>9999||(!gear.kg&&gear.kind!=='body')||
        ![1,2].includes(gear.count)||dual&&(gear.kind!=='dumbbell'||spec.action.laterality==='unilateral')))throw Error('请核对本组器材和重量');
    const next={equipmentSnapshot:gear||null,loadInputMode:dual?'perDumbbell':'total',loadInputKg:gear?.kg??null,
      externalLoadKg:gear?.kg!=null?Math.round(gear.kg*gear.count*1000)/1000:null};
    if(Object.keys(next).every(k=>JSON.stringify(s[k]??null)===JSON.stringify(next[k])))return;
    Object.assign(s,editSet(s,next,now));
  }
  // Bind observations only after resolving the prescribed movement independently.
  // An inferred text match, row index or stale full-row check cannot substitute a
  // different action (or a different side/unit) for the current target.
  function projectPlanRows(rows,log){
    const entries=trainingEntries(log);
    return rows.map(row=>{
      const p=row.source;
      if(!row.specs.length||!p?.itemId)return row;
      const all=entries.filter(e=>e.entry.planItemId===p.itemId&&e.link==='current');
      const specs=row.specs.map(spec=>({...spec,recorded:0,accepted:0,count:0,sets:[]}));
      const unmatched=[];
      for(const {entry:e,sets} of all){
        const work=sets.filter(s=>s.phase!=='warmup');
        if(!work.length)continue;
        const slot=specs.findIndex(s=>s.action.exerciseKey===e.exerciseKey&&(s.occurrence||0)===(e.occurrence||0));
        const spec=specs[slot],a=spec?.action;
        if(!a||e.mode&&a.recordingMode&&a.recordingMode!==e.mode||e.laterality&&a.laterality&&a.laterality!==e.laterality){
          const prior=list(p.simpleSetTargets).findIndex(t=>t.exerciseKey===e.exerciseKey&&(t.occurrence||0)===(e.occurrence||0));
          const target=slot>=0?slot:specs.length===1?0:specs[prior]?prior:-1;
          unmatched.push({slot:target,exerciseKey:e.exerciseKey,name:e.displayNameSnapshot||e.exerciseKey,
            mode:e.mode,side:e.laterality,recorded:work.length,accepted:e.reconciliationState==='accepted'?work.length:0,entryId:e.id,sets:work});
          continue;
        }
        spec.sets.push(...work);
        spec.count=spec.recorded=spec.sets.length;
        if(e.reconciliationState==='accepted')spec.accepted+=work.length;
      }
      for(const old of unmatched){
        const target=specs[old.slot]||(specs.length===1&&specs[0]);
        if(target&&!target.recordedAs)target.recordedAs=old;
      }
      const measured=unmatched.length||specs.some(s=>s.recorded)||p.setRecordManaged;
      const done=measured?specs.every(s=>s.accepted>=s.plannedGroups):row.done;
      return {...row,specs,done,unmatched};
    });
  }
  // Preserve the source row and slot even when multiple plan lines share a card.
  function dayGroups(rows,parts=planGroupParts){
    const cards=new Map();
    rows.forEach(({key,text,source,done,specs})=>{
      const names=parts(text);
      if(!specs.length||/^(不进行|不做|避免|禁止|暂停训练)/.test(text)){
        cards.set(key,{key,text,source,done,items:[],simple:true});
        return;
      }
      specs.forEach((spec,slot)=>{
        const a=spec.action;
        const group=JSON.stringify([a.exerciseKey||key,a.recordingMode,a.laterality]);
        if(!cards.has(group))cards.set(group,{key,group,source,text:specs.length===1?text:names[slot]||a.displayName,items:[],done:true,goal:0,actual:0,simple:true});
        const card=cards.get(group);
        card.items.push({key,slot,text,spec,source});
        card.simple=card.items.length===1&&specs.length===1&&!spec.recordedAs;
        card.goal+=spec.plannedGroups;
        card.actual+=spec.recorded;
        card.done=card.done&&!!((done&&!spec.recordedAs)||(spec.accepted??spec.recorded)>=spec.plannedGroups);
        if(card.items.length>1){
          const doses=card.items.map(({spec:s})=>(s.dose.perSide?'每侧':'')+(s.dose.amount?s.dose.amount+s.dose.unit:''));
          const same=doses.every(d=>d===doses[0]);
          card.text=a.displayName+' '+card.goal+' 组'+(same&&doses[0]?' × '+doses[0]:!same?' · '+card.items.map(({spec:s},j)=>s.plannedGroups+' 组'+(doses[j]?' × '+doses[j]:'')).join('，'):'');
        }
      });
    });
    return Array.from(cards.values());
  }
  function movementProgress(cards,rawRows){
    return {rawRows,total:cards.length,completed:cards.filter(c=>c.done).length,pending:cards.filter(c=>!c.done).map(c=>c.text)};
  }
  function mismatchSummary(old){
    if(!old)return {};
    const {exerciseKey,name,mode,side,recorded,accepted}=old;
    return {recordedAs:{exerciseKey,name,mode,side,recorded,accepted}};
  }
  function planSetTargets(specs){
    return specs.map(s=>({exerciseKey:s.action.exerciseKey,groups:s.plannedGroups,occurrence:s.occurrence||0,displayName:s.action.displayName}));
  }
  function recordPlanGroups(input,itemId,specs,{complete=false,now=new Date().toISOString(),source='quick_groups',sessionId=''}={}){
    const log=copy(normalizePlanLog(input)),p=list(log.planProgressItems).find(p=>p.itemId===itemId);
    if(!p)throw new Error('找不到该动作的计划记录，请重新打开计划');
    if(isRestInstruction(log,p.snapshotItemText,p))throw Error('提醒只需勾选，无需记录组数');
    if(!list(specs).length)throw new Error('该计划没有可记录的动作');
    if(specs.some(s=>s.recordedAs&&!s.unchanged))throw Error('原记录与当前动作不一致，请到「工具 → 云同步 → 查看同步冲突详情」核对。原记录已保留');
    log.exerciseEntries=list(log.exerciseEntries);log.schemaVersion=Math.max(3,Number(log.schemaVersion)||0);
    p.simpleSetTargets=planSetTargets(specs).map((t,i)=>specs[i].recordedAs&&specs[i].unchanged&&p.simpleSetTargets?.[i]||t);
    p.setRecordManaged=true;p.setRecordBaseAmount=0;p.groupRecordUpdatedAt=now;p.updatedAt=now;
    for(const spec of specs){
      // Older plan lines can own several independent exercises. Preserve the untouched siblings.
      if(spec.unchanged)continue;
      const a=spec.action;
      if(!a?.exerciseKey||!Number.isInteger(spec.plannedGroups)||spec.plannedGroups<1)throw new Error('计划组数无效');
      const occurrence=spec.occurrence||0;
      let entries=log.exerciseEntries.filter(e=>e.planItemId===itemId&&e.exerciseKey===a.exerciseKey&&(e.occurrence||0)===occurrence);
      const existing=workSets(entries);
      const revisions=existing.map(s=>s.revisionId);
      const count=complete?Math.max(spec.plannedGroups,existing.length,Number(spec.count)||0):Number(spec.count);
      if(!Number.isInteger(count)||count<0||count>200)throw new Error('组数请输入 0–200 的整数');
      if(entries.some(e=>list(e.sets).some(s=>s.conflictVersions)))throw new Error('该动作存在同步冲突，请先在历史记录中处理');
      if(!entries.length){
        const base='plan_groups_'+log.date+'_'+encodeURIComponent(itemId)+'_'+encodeURIComponent(a.exerciseKey)+(occurrence?'_part_'+occurrence:'');
        const id=availableEntryId(base,new Set(log.exerciseEntries.map(e=>e.id)));
        entries=[{id,occurrence,exerciseKey:a.exerciseKey,displayNameSnapshot:a.displayName,mode:a.recordingMode||'reps',laterality:a.laterality||'bilateral',planItemId:itemId,planCheckKey:p.planCheckKey,planText:p.snapshotItemText,...(a.equipmentCount?{equipmentCount:a.equipmentCount}:{}),source,sets:[],createdAt:now}];
        log.exerciseEntries.push(entries[0]);
      }
      const rows=entries.flatMap(e=>list(e.sets).filter(s=>s.phase!=='warmup'));
      for(const s of existing.slice(count))Object.assign(s,editSet(s,{deletedAt:now},now));
      // Only restore trailing count reductions. Filling a gap would shift the
      // surviving measurements to a different set's weight and revision ID.
      let missing=Math.max(0,count-existing.length);
      const tail=existing.length?rows.indexOf(existing[existing.length-1])+1:0;
      for(const s of rows.slice(tail)){
        if(missing<=0)break;
        if(!s.deletedAt||s.removedIndividually||s.deleted||s.revoked||s.status!=='completed')continue;
        Object.assign(s,editSet(s,{status:'completed',phase:'work',deletedAt:null},now));missing--;
      }
      const target=entries[entries.length-1],created=new Set();
      while(missing>0){
        let slot=1;while(target.sets.some(s=>s.id===target.id+'_group_'+slot))slot++;
        const id=target.id+'_group_'+slot;
        created.add(id);
        target.sets.push({id,revisionId:id+'_initial',revision:1,status:'completed',phase:'work',countOnly:true,reps:null,durationSeconds:null,externalLoadKg:null,source,...(sessionId?{trainingSessionId:sessionId}:{}),updatedAt:now});missing--;
      }
      const saved=workSets(entries);
      saved.forEach((set,i)=>{
        // A completion fills only new sets. Existing measurements and old unknowns survive.
        if(spec.values?.[i]||(!existing.includes(set)&&set.countOnly))setQuantity(set,spec,i,now);
        setEquipment(set,spec,i,now,created.has(set.id));
        if(spec.verified?.[i]&&!set.confirmedByUser)Object.assign(set,editSet(set,{confirmedByUser:true},now));
      });
      // Saving one part of a compound row must not confirm another part's
      // pending dose, or replace its edit timestamp during a cloud merge.
      if(specs.length>1&&!complete&&count>0&&existing.length===count&&saved.every((s,i)=>s.revisionId===revisions[i]))continue;
      for(const e of entries){
        e.reconciliationState='accepted';e.replacedLegacyProgress=true;e.updatedAt=now;
        e.linkedFactIds=[...new Set([...list(e.linkedFactIds),...list(log.aiCaptureRecords).filter(r=>r.structuredWrite?.itemId===itemId).map(r=>r.id),...list(log.records).filter(r=>r.exerciseKey===a.exerciseKey&&r.planItemId===itemId).flatMap(r=>[r.recordId,r.candidateId]).filter(Boolean)])];
      }
    }
    rebuildSetProgress(log);
    log.updatedAtIso=now;
    return log;
  }
  // A confirmed day-specific dose can change the displayed snapshot. Resolve
  // older labels only through the matching entry, never via a similar name.
  function planSourceText(log,p){
    if(!p?.doseRevisionSource||!p.snapshotItemText?.endsWith('（各组剂量按已确认实际记录）'))return p?.snapshotItemText;
    const entry=list(log.exerciseEntries).find(e=>e.id===p.doseRevisionSource&&e.planItemId===p.itemId);
    return entry&&(p.doseRevisionOriginalText||entry.planText)||p.snapshotItemText;
  }
  function groupDetail(sets,action){
    const actual=sets.length;
    const timed=(action?.mode||action?.recordingMode)==='time';
    const values=sets.map(s=>number(timed?s.durationSeconds:s.reps));
    const known=values.filter(v=>v!==null);
    const unit=timed?'秒':'次';
    const total=known.reduce((sum,n)=>sum+n,0);
    const paired=action?.laterality==='unilateral'&&sets.every(s=>s.countOnly||(timed?s.leftSeconds!=null&&s.rightSeconds!=null:s.leftReps!=null&&s.rightReps!=null));
    const series=paired?sets.map((s,i)=>values[i]===null?'—':(timed?s.leftSeconds:s.leftReps)+'+'+(timed?s.rightSeconds:s.rightReps)):values;
    const amounts=!actual?'':!known.length?'每组数量未记':
      (paired?'左+右 ':'')+series.map(n=>n??'—').join(' / ')+unit+' · '+(known.length<actual?'已记':'共')+total+unit;
    const loads=sets.map(s=>{
      if(s.externalLoadKg==null)return s.equipmentSnapshot?.name||'—';
      if(s.equipmentSnapshot?.kind==='body')return '自重';
      return s.loadInputMode==='perDumbbell'&&s.loadInputKg!=null?s.loadInputKg+' kg × 2':s.externalLoadKg+' kg';
    });
    return amounts+(loads.some(v=>v!=='—')?' · '+loads.join(' / '):'');
  }
  // Show each part of a compound row separately. Only accepted sets advance the plan.
  function planGroups(log,p){
    const entries=list(log.exerciseEntries).filter(e=>e.planItemId===p.itemId);
    return list(p.simpleSetTargets).map(target=>{
      const matching=entries.filter(e=>e.exerciseKey===target.exerciseKey&&(e.occurrence||0)===(target.occurrence||0));
      let actual=0,accepted=0;
      for(const e of matching){
        const groups=projection(e).groups;
        actual+=groups;
        if(e.reconciliationState==='accepted')accepted+=groups;
      }
      const sets=workSets(matching);
      const detail=groupDetail(sets,matching[0]);
      return {detail,name:matching[0]?.displayNameSnapshot||target.displayName||p.snapshotDisplayName||target.exerciseKey,target:Number(target.groups)||1,actual,accepted};
    });
  }
  function clearQuickGroups(log,now=new Date().toISOString()){
    const changed=new Set();
    for(const entry of list(log.exerciseEntries)){
      if(!entry.planItemId)continue;
      for(const set of list(entry.sets)){
        if(set.deletedAt||set.phase==='warmup'||!['quick_groups','plan_check'].includes(set.source||entry.source))continue;
        if(set.conflictVersions)throw Error('存在同步冲突，请先在历史记录中处理。');
        if(set.status!=='completed')continue;
        Object.assign(set,editSet(set,{deletedAt:now},now));
        entry.updatedAt=now;
        changed.add(entry.planItemId);
      }
    }
    for(const p of list(log.planProgressItems)){
      if(changed.has(p.itemId))p.updatedAt=p.groupRecordUpdatedAt=now;
    }
    if(changed.size)rebuildSetProgress(log);
    return changed.size;
  }
  function rebuildSetProgress(log){
    for(const p of list(log.planProgressItems)){
      if(!p.setRecordManaged)continue;
      if(isRestInstruction(log,p.snapshotItemText,p))continue;
      const entries=list(log.exerciseEntries).filter(e=>e.planItemId===p.itemId&&e.reconciliationState==='accepted');
      let amount=Number(p.setRecordBaseAmount)||0;
      for(const e of entries){const x=projection(e);amount+=p.unit==='组'?x.groups:p.unit==='秒'?x.seconds:p.unit==='分钟'?x.seconds/60:x.reps;}
      if(list(p.simpleSetTargets).length){
        const ratios=planGroups(log,p).map(group=>group.accepted/group.target);
        amount=(Number(p.targetAmount)||1)*Math.min(...ratios);
      }
      p.completedAmount=Math.min(Number(p.targetAmount)||0,amount);
      p.status=p.completedAmount>=Number(p.targetAmount)&&Number(p.targetAmount)>0?'completed':'active';
      p.setRecordExtraAmount=Math.max(0,amount-(Number(p.targetAmount)||0));
    }
    // Completion is a view of the same facts. Match by plan row, because
    // identical exercise text can legitimately occur more than once.
    const rows=list(log.planProgressItems),managed=rows.filter(p=>(p.setRecordManaged||p.recordRevision)&&!isRestInstruction(log,p.snapshotItemText,p));
    if(managed.length){
      const old=list(log.completedItems);
      const byIndex=new Map(rows.map(p=>[p.sourcePlanItemIndex,p]));
      const all=list(log.allItems);
      if(all.length && managed.every(p=>Number.isInteger(p.sourcePlanItemIndex)&&all[p.sourcePlanItemIndex]!==undefined)){
        log.completedItems=all.filter((text,index)=>{
          const p=byIndex.get(index);
          if(p&&managed.includes(p))return p.status==='completed';
          if(all.indexOf(text)!==all.lastIndexOf(text))return p?.status==='completed';
          return old.includes(text);
        });
      }else{
        const names=new Set(managed.map(p=>p.snapshotItemText).filter(Boolean));
        log.completedItems=old.filter(name=>!names.has(name)).concat(managed.filter(p=>p.status==='completed'&&p.snapshotItemText).map(p=>p.snapshotItemText));
      }
      log.completedCount=log.completedItems.length;
    }
    return log;
  }
  // Some older snapshots gave a "do not train" reminder its own progress row.
  // It follows the manual check, unless real sets are still linked to the row.
  function isRestInstruction(log,text,p){
    return isReminderText(text)&&(!p?.itemId||!list(log.exerciseEntries).some(e=>e.planItemId===p.itemId&&trainingSets(e,log).length));
  }
  function syncReminderProgress(log){
    for(const p of list(log.planProgressItems)){
      if(!isRestInstruction(log,p.snapshotItemText,p))continue;
      const done=list(log.completedItems).includes(p.snapshotItemText);
      p.status=done?'completed':'active';
      p.completedAmount=done?Number(p.targetAmount)||1:0;
    }
  }
  function projectWeek(logs,checks,meta,dates){
    for(const [index,date] of dates.entries()){
      const log=logs[date];
      if(!log)continue;
      // A set belongs to its calendar day even when it was corrected in a
      // different week, or another device's clock crosses midnight first.
      const weekStart=range('week',new Date(date+'T12:00:00')).from;
      const prefix='d'+index+'_i';
      const rows=list(log.planProgressItems),done=new Set(list(log.completedItems));
      if(log.planEditedAt){
        // An edited day can contain reminders outside planProgressItems. Keep
        // only existing checks that still belong to the dated plan's rows.
        const valid=new Set(rows.map(p=>p.planCheckKey));
        list(log.allItems).forEach((text,i)=>{if(done.has(text))valid.add(prefix+i);});
        for(const key of new Set([...Object.keys(checks),...Object.keys(meta)])){
          if(key.startsWith(prefix)&&!valid.has(key)){delete checks[key];delete meta[key];}
        }
      }
      for(const p of rows){
        const key=p.planCheckKey;
        if(!key?.startsWith(prefix)||(!p.setRecordManaged&&!p.recordRevision&&!log.planEditedAt))continue;
        const reminder=isRestInstruction(log,p.snapshotItemText,p);
        const complete=reminder?done.has(p.snapshotItemText):p.status==='completed';
        if(!complete){delete checks[key];delete meta[key];continue;}
        if(reminder)continue;
        checks[key]=true;
        if(p.setRecordManaged)meta[key]={source:'set_records',updatedAt:p.groupRecordUpdatedAt||log.updatedAtIso||p.updatedAt||'',weekStart};
      }
    }
  }
  const backupKeys=['gain-training-v3-backup','gain-plan-editor-v1-backup','training-before-mcp-v2'];
  function buildBackup(storage,keys){
    const data={createdAt:new Date().toISOString(),values:{}};
    // Immutable recovery copies must never recursively include each other.
    for(const k of keys)if(!k.startsWith('gain-quick-draft-v1:')&&!backupKeys.includes(k))data.values[k]=storage.getItem(k);
    return data;
  }
  function persistBackup(storage,keys,backupKey='gain-training-v3-backup'){
    if(storage.getItem(backupKey))return false;
    storage.setItem(backupKey,JSON.stringify(buildBackup(storage,keys)));
    if(!storage.getItem(backupKey))throw new Error('备份未能保存');return true;
  }
  return {REGIONS,list,copy,uid,number,dayKey,range,validateSet,editSet,mergeSets,mergeEntries,normalizePlanLog,alignPlanEntryIds,activeSets,trainingSets,trainingEntries,entryLink,planEvidence,projectPlanRows,dayGroups,movementProgress,mismatchSummary,isReminderText,migrateLogs,summarizeDay,observations,stats,weeklyFeedbackMetrics,projection,planGroupParts,planDose,planSourceText,setPlanField,prescribedValue,workSets,setFields,planGroups,groupDetail,planSetTargets,recordPlanGroups,clearQuickGroups,rebuildSetProgress,isRestInstruction,syncReminderProgress,projectWeek,persistBackup,buildBackup,backupKeys:Object.freeze(backupKeys)};
});
