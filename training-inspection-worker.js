// One disposable worker per lookup. It has no page, live storage or cloud client.
'use strict';
const memory = new Map();
const localStorage = Object.freeze({getItem:key=>memory.get(key)??null});
importScripts('./training-plan-view.js?v=20261220-sync');
self.window=self;
importScripts('./training-core.js?v=20261220-sync','./training-workout.js?v=4',
  './training-records.js?v=3','./training-app.js?v=64','./mcp-inspect.js?v=3');

const fields=createAppStateSchema();
const keys=[...cloudFields,'lastCloudSyncAt','localStateMeta'].map(name=>fields[name].key);
self.postMessage({keys});

// Only switch in-memory inputs. Old exercise aliases and stock must come from
// the same snapshot as the requested plan, even when both sides are returned.
function selectSide(s){
  memory.clear();
  for(const k of ['planTemplate','tempDailyPlanOverrides','dailyLogs','planChecks','planCheckMeta',
      'customExerciseLibrary','personalEquipment','recordDeletions','trainingSession']){
    if(s[k]!=null)memory.set(fields[k].key,JSON.stringify(s[k]));
  }
  exerciseLibraryCache=null;
}

// Keep set IDs, action IDs and measurements private to the worker. An empty
// value filled on a peer is not an overwrite. Zero is a recorded value.
function compareTrainingSets(state,next){
  const list=TrainingCore.list,changes=[];
  const rows=log=>{
    const active=[],removed=new Set();
    for(const e of list(log?.exerciseEntries)){
      if(!e)continue;
      const gone=e.deletedAt||e.deleted||e.revoked;
      const identity=s=>s.id&&JSON.stringify([e.exerciseKey,s.id]);
      for(const s of list(e.sets)){
        if(s?.id&&(gone||s.deleted||s.deletedAt||s.revoked))removed.add(identity(s));
      }
      if(gone)continue;
      for(const s of TrainingCore.trainingSets(e,log)){
        const values=[s.reps,s.durationSeconds,s.leftReps,s.rightReps,s.leftSeconds,s.rightSeconds,
          s.externalLoadKg,s.equipmentSnapshot?.kind,s.equipmentSnapshot?.kg,s.equipmentSnapshot?.count];
        active.push({id:identity(s),values,key:JSON.stringify([e.exerciseKey,values])});
      }
    }
    return {active,removed};
  };
  const dates=new Set([...Object.keys(state.dailyLogs||{}),...Object.keys(next.dailyLogs||{})]);
  for(const date of [...dates].sort()){
    const before=rows(state.dailyLogs?.[date]).active,after=rows(next.dailyLogs?.[date]);
    const change={date,filled:0,changed:0,removed:0,unmatched:0,added:0};
    const index=(items,field)=>{
      const map=new Map();
      for(const item of items)if(item[field]){
        if(!map.has(item[field]))map.set(item[field],[]);
        map.get(item[field]).push(item);
      }
      return map;
    };
    const byId=index(after.active,'id'),remaining=new Set(after.active),unknown=[];
    for(const item of before){
      const options=byId.get(item.id);
      if(!options?.length){
        if(after.removed.has(item.id)||(!next.dailyLogs?.[date]&&next.recordDeletions?.['day:'+date]))change.removed++;
        else unknown.push(item);
        continue;
      }
      const equal=options.findIndex(r=>r.key===item.key);
      const [match]=options.splice(Math.max(0,equal),1);
      remaining.delete(match);
      if(match.key===item.key)continue;
      if(item.values.every((v,i)=>v==null||v===match.values[i]))change.filled++;
      else change.changed++;
    }
    // A reorder can change a generated set ID. Only accept a complete exact
    // measurement match, once per occurrence, if the original ID is absent.
    const exact=index(remaining,'key');
    for(const item of unknown){
      const match=exact.get(item.key)?.pop();
      if(match)remaining.delete(match);
      else change.unmatched++;
    }
    change.added=remaining.size;
    if(change.filled||change.changed||change.removed||change.unmatched||change.added)changes.push(change);
  }
  return changes;
}

function compareWeekPlan(state,next){
  const fields=d=>({
    template:d?.moduleId||null,focus:d?.focus||'',items:d?.items||[],note:d?.protein||'',
    actions:d?.items?.map((_,i)=>d.exerciseKeys?.[i]||null)||[],
    equipment:(d?.equipmentPresets||[]).slice().sort((a,b)=>a.itemIndex-b.itemIndex||a.partIndex-b.partIndex)
  });
  return recordWeekDates().flatMap((date,i)=>{
    const a=fields(snapshotPlanDay(state,i)),b=fields(snapshotPlanDay(next,i));
    const changed=Object.keys(a).filter(k=>!sameCloudValue(a[k],b[k]));
    return changed.length?[{date,fields:changed}]:[];
  });
}

// Rehearse the production exchange on private copies without invoking I/O.
function previewExchange(local,remote,row,marker,base){
  const [left,right,ancestor]=structuredClone([local,remote,base]);
  const exchange=prepareCloudExchange(left,{snapshot:right,remote:row,missing:false},{
    marker,checkpoint:marker.version?{version:marker.version,base:ancestor}:null,firstBase:ancestor});
  const side=(prefix,state)=>{
    const next=exchange.snapshot||(exchange.action==='idle'?state:remote);
    const plans=compareWeekPlan(state,next),sets=compareTrainingSets(state,next);
    return {
      [prefix+'PlanChanges']:plans.map(p=>p.date),[prefix+'PlanFields']:plans,
      [prefix+'SetsPreserved']:!sets.some(c=>c.changed||c.removed||c.unmatched),
      [prefix+'SetChanges']:sets
    };
  };
  return {action:exchange.action,...side('local',local),...side('cloud',remote)};
}

function statusReport(local,remote,row,marker,base,automatic,legacyPet){
  const sameVersion=marker.version===cloudRevision(row);
  const a=checkpointContent(local),b=checkpointContent(remote);
  const differences=cloudFields.filter(k=>!sameCloudValue(a[k],b[k]));
  const weekDates=recordWeekDates().filter((date,i)=>
    !sameCloudValue(a.dailyLogs[date],b.dailyLogs[date])||
    !sameCloudValue(snapshotPlanDay(a,i),snapshotPlanDay(b,i)));
  const report={dirty:!!marker.dirty,automatic,baseline:base?(marker.version?'checkpoint':'before-first-edit'):'missing',
    sameVersion,cloudUpdatedAt:row.updated_at||null,localDiffers:differences.length>0,
    differences,weekDates,conflicts:[],complete:true};
  if(!base&&(marker.version||marker.dirty))return {...report,status:'missing_baseline',complete:false};
  const direction=chooseAutoSyncDirection({missing:false,dirty:report.dirty,sameVersion,known:!!marker.version});
  if(direction==='idle')return {...report,status:direction};
  if(direction==='restore')return {...report,status:direction,preview:previewExchange(local,remote,row,marker,base)};
  // Use the actual merge rules without calling a push, restore or sync handler.
  const diagnosis=diagnoseCloudMerge(base,local,remote);
  if(legacyPet?.lastBubbleAt!==row.ai_pet_state_json?.lastBubbleAt)diagnosis.resolved.push('aiPetState.lastBubbleAt');
  const preview=diagnosis.conflicts.length?undefined:previewExchange(local,remote,row,marker,base);
  return {...report,status:preview?.action||'conflict',resolved:diagnosis.resolved,preview,
    conflicts:diagnosis.conflicts,complete:!diagnosis.truncated};
}

function inspect({values,marker,automatic,base,raw,library,action,args}){
  memory.clear();
  for(const key of keys)if(values[key]!=null)memory.set(key,values[key]);
  externalExerciseLibraryActions=library;
  library.forEach(a=>OFFICIAL_EXERCISE_LIBRARY_KEYS.add(a.exerciseKey));
  exerciseLibraryCache=null;
  appState.load();
  const local=normalizeAppStateSnapshot(appState.exportSnapshot());
  const row=normalizeCloudSnapshot(raw);
  if(action==='sync_status'){
    // The production sync resolves dated progress and week flags before merging.
    const remote=readCloudAdapterSnapshot(createSupabaseCloudAdapter(),row);
    return statusReport(local,remote,row,marker,base,automatic,safeJsonParse(values[fields.aiPetState.key],{}));
  }
  const source=action==='integrity'?'compare':args.source;
  const out={source};
  for(const side of ['local','cloud']){
    if(source!=='compare'&&source!==side)continue;
    const s=side==='local'?local:normalizeAppStateSnapshot(cloudRecordToAppStateSnapshot(row));
    selectSide(s);
    out[side]=action==='integrity'?TrainingInspect.integrity(s):TrainingInspect.view(s,args);
  }
  if(source==='compare'){
    const a=out.local,b=out.cloud;
    out.localDiffers=!sameCloudValue(a,b);
    out.differences=Object.keys({...a,...b}).filter(k=>!sameCloudValue(a[k],b[k]));
  }
  return out;
}
self.onmessage=({data})=>{
  try{self.postMessage({value:inspect(data)});}
  catch(error){
    // Return a code location for support without disclosing any exception payload.
    const location=String(error?.stack).match(/(training-[\w-]+\.js|mcp-inspect\.js)(?:\?[^:\s]*)?:(\d+):\d+/);
    const hint=location?'（'+location[1]+' 第 '+location[2]+' 行）':'';
    self.postMessage({error:'无法在本机核对这份快照，请检查存档格式和当前网站版本。'+hint});
  }
};
