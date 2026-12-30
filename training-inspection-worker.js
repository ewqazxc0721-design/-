// One disposable worker per lookup. It has no page, live storage or cloud client.
'use strict';
const memory = new Map();
const localStorage = Object.freeze({getItem:key=>memory.get(key)??null});
importScripts('./training-plan-view.js?v=20261230-cache30');
self.window=self;
importScripts('./training-core.js?v=20261230-cache30','./training-workout.js?v=5',
  './training-records.js?v=4','./training-app.js?v=20261230-cache30','./mcp-inspect.js?v=4');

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


// Rehearse the production exchange on private copies without invoking I/O.
function previewExchange(local,remote,row,marker,base){
  const [left,right,ancestor]=structuredClone([local,remote,base]);
  const exchange=prepareCloudExchange(left,{snapshot:right,remote:row,missing:false},{
    marker,checkpoint:marker.version?{version:marker.version,epoch:marker.epoch,base:ancestor}:null,firstBase:ancestor});
  if(exchange.action==='blocked'){
    if(!exchange.review?.candidate)return undefined;
    exchange.snapshot=exchange.review.candidate;
    exchange.action=marker.dirty?'merge':'restore';
  }
  const side=(prefix,state)=>{
    const next=(exchange.partial&&exchange.partial[prefix==='local'?'local':'remote'])||exchange.snapshot||(exchange.action==='idle'?state:remote);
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
  if(marker.vault&&marker.legacyMismatch)
    return {...report,status:'conflict',complete:false,allowAutoApply:false,reviewRequired:true,affectedDates:weekDates,
      reviewItems:[{kind:'other',date:null,affectedSets:0}]};
  if(marker.vault&&marker.epoch&&marker.epoch!==row.cloud_v2?.epoch)
    return {...report,status:'missing_baseline',complete:false,allowAutoApply:false,reviewRequired:true,affectedDates:weekDates};
  if(marker.vault&&(!base?.dailyLogs||!base.planTemplate?.days||!marker.version)&&!marker.pendingReview&&!marker.hold){
    const exchange=prepareCloudExchange(local,{snapshot:remote,remote:row,missing:false},{marker,checkpoint:null});
    if(exchange.action==='restore')return {...report,status:'restore',complete:true,
      allowAutoApply:true,reviewRequired:false,affectedDates:weekDates,preview:previewExchange(local,remote,row,marker,null)};
  }
  if(!base?.dailyLogs||!base.planTemplate?.days||!marker.version)return {...report,status:'missing_baseline',complete:false,
    allowAutoApply:false,reviewRequired:true,affectedDates:weekDates};
  const review=reviewTrainingCopies(base,local,remote,null,true,{incremental:!!marker.vault});
  const diagnosis=review.diagnostic;
  if(legacyPet?.lastBubbleAt!==row.ai_pet_state_json?.lastBubbleAt)diagnosis.resolved.push('aiPetState.lastBubbleAt');
  const preview=diagnosis.conflicts.length?undefined:previewExchange(local,remote,row,marker,base);
  const reviewItems=review.items.map(item=>({kind:item.kind,date:item.date||null,affectedSets:item.affectedSets||0}));
  if(marker.pendingReview)reviewItems.push({kind:'other',date:null,affectedSets:0});
  const reviewRequired=!!marker.hold||!!reviewItems.length||!!diagnosis.conflicts.length||diagnosis.truncated;
  return {...report,status:diagnosis.conflicts.length?'conflict':reviewRequired?'needs_review':preview?.action||'idle',
    allowAutoApply:!reviewRequired,reviewRequired,affectedDates:review.dates,reviewItems,
    resolved:diagnosis.resolved,preview,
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
