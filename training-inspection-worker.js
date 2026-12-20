// One disposable worker per lookup. It has no page, live storage or cloud client.
'use strict';
const memory = new Map();
const localStorage = Object.freeze({getItem:key=>memory.get(key)??null});
importScripts('./training-plan-view.js?v=20261220-inspect');
self.window=self;
importScripts('./training-core.js?v=20261220-workout4','./training-workout.js?v=4',
  './training-records.js?v=3','./training-app.js?v=61','./mcp-inspect.js?v=1');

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

function statusReport(local,remote,row,marker,base,automatic){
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
  if(direction==='idle'||direction==='restore')return {...report,status:direction};
  // Use the actual merge rules without calling a push, restore or sync handler.
  const diagnosis=diagnoseCloudMerge(base,local,remote);
  return {...report,status:diagnosis.conflicts.length?'conflict':direction,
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
    return statusReport(local,remote,row,marker,base,automatic);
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
