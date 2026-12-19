// The companion has no training UI. Reuse the app's pure plan and catalogue
// code without booting its DOM handlers, storage, timers or cloud sync.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname,'../..');
const read = name => fs.readFileSync(path.join(root,name),'utf8').replace(/\r\n/g,'\n');
const app = read('training-app.js');
function section(start,end){
  const i=app.indexOf('    '+start), j=app.indexOf('\n    '+end,i+1);
  if(i<0 || j<0) throw Error('Missing training-app.js section '+start);
  return app.slice(i,j).trimEnd();
}
function fn(name){
  const match=app.match(new RegExp('^    function '+name+'\\([\\s\\S]*?^    }','m'));
  if(!match) throw Error('Missing training-app.js function '+name);
  return match[0];
}
const code = [
  '// Generated from training-app.js by .agents/scripts/generate-mcp-plan.js.',
  'globalThis.buildMcpPlanSnapshot = function(day, dayIndex, library, custom){',
  '    "use strict";',
  section('const OFFICIAL_EXERCISE_LIBRARY_KEYS','const CUSTOM_EXERCISE_LIBRARY_KEY'),
  section('const EXERCISE_GUIDES','let externalExerciseLibraryActions'),
  section('const TRAINING_CAPTURE_ACTION_ALIASES','function normalizeTrainingSearchText'),
  section('function stableTextHash','function getCustomExerciseLibraryActions'),
  section('function getExerciseLibraryAliasPatches','function getExerciseMentionResolverSource'),
  ...['getExerciseActionForPlanItem','normalizeTrainingSearchText','formatPlannedRepsText',
    'parsePlanItemTrainingDose','getPlanItemExerciseName','getPlanDayType','getPlanItemTargetDose',
    'makePlanProgressItemId','buildPlanProgressItem','isTrackablePlanProgressItemText'].map(fn),
  `    let exerciseLibraryCache;
    const externalExerciseLibraryActions=library;
    const getCustomExerciseLibraryActions=()=>custom.filter(a=>a?.exerciseKey&&a.displayName).map(a=>({...a,userCreated:true}));
    for(const a of library)if(a.exerciseKey)OFFICIAL_EXERCISE_LIBRARY_KEYS.add(a.exerciseKey);
    const dayType=getPlanDayType(day),planProgressItems=[];
    day.items.forEach((text,i)=>{
      if(dayType!=='note_only'||isTrackablePlanProgressItemText(text)){
        planProgressItems.push(buildPlanProgressItem(dayIndex,i,text,[],{},null,day.exerciseKeys?.[i]));
      }
    });
    return {dayType,planProgressItems};
};`, ''
].join('\n').replace(/[ \t]+$/gm,'');
if(process.argv.includes('--check')){
  if(read('mcp-plan.js')!==code) throw Error('Run node .agents/scripts/generate-mcp-plan.js');
}else fs.writeFileSync(path.join(root,'mcp-plan.js'),code);
