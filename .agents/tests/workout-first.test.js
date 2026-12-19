'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const W=require('../../training-workout.js');
const C=require('../../training-core.js');
const catalogue=require('../../训练动作库/actions.json').actions;
const fly=catalogue.find(a=>a.displayName==='哑铃飞鸟');
const row=catalogue.find(a=>a.displayName==='单臂哑铃划船');
const profile=W.loadProfile(fly),stock={'dumbbell:10':2,'dumbbell:8':2,'dumbbell:6':2,'dumbbell:4':1};
const pick=kg=>W.choice(profile,stock,'dumbbell:'+kg);
function log(action=fly,count=3,values=[[12],[10],[8]],loads=[pick(10),pick(8),pick(6)]){
  const text=action.displayName+'3组×12次';
  const p={itemId:'fly1',snapshotItemText:text,planCheckKey:'d1_i0',exerciseKey:action.exerciseKey,targetAmount:3,unit:'组'};
  const data={date:'2026-12-15',dayType:'training',allItems:[text],planProgressItems:[p]};
  const spec={action,plannedGroups:3,count,values,loads,dose:C.planDose(text)};
  return C.recordPlanGroups(data,p.itemId,[spec]);
}
const observations=data=>C.observations({[data.date]:data},catalogue);
test('personal inventory starts empty, includes fingerboard and parallel bars, and normalizes one stock key per size',()=>{
  assert.deepEqual(W.listStock(),[]);
  assert.equal(W.item('fingerboard').name,'指力板');
  assert.equal(W.item('parallel-bars').name,'双杠');
  assert.equal(new Set(W.catalogue.map(t=>t.key)).size,W.catalogue.length);
  assert.equal(W.stockKey('dumbbell',2.50),'dumbbell:2.5');
  assert.deepEqual(W.normalizeStock({...stock,'barbell:0':1,fingerboard:1,'parallel-bars':1,'unknown':1,
    'barbell:2.1':2,'vest:Infinity':1,'dumbbell:1.500':2,'fingerboard:2':1}),{...stock,fingerboard:1,'parallel-bars':1});
  assert.throws(()=>W.stockKey('dumbbell',0.0001));
  assert.throws(()=>W.stockKey('vest',Infinity));
  for(const type of W.catalogue.filter(t=>t.weights)){
    const p=W.loadProfile({equipment:[type.key]});
    for(const n of type.weights){
      const id=W.stockKey(type.key,n);
      assert.equal(W.choice(p,{[id]:type.key==='dumbbell'?2:1},id).kg,n);
    }
  }
});
test('all loaded catalogue movements match inventory by equipment, laterality and count',()=>{
  for(const action of catalogue.filter(a=>a.equipment.some(key=>W.item(key)?.weights))){
    const p=W.loadProfile(action);
    assert.ok(p?.kinds.some(k=>action.equipment.includes(k)),action.displayName);
  }
  assert.deepEqual(W.available(profile,stock).map(g=>g.kg),[6,8,10]);
  assert.equal(W.choice(W.loadProfile(row),stock,'dumbbell:10').count,1);
  assert.equal(W.choice(W.loadProfile(row),stock,'dumbbell:4').count,1);
  assert.throws(()=>W.choice(profile,stock,'dumbbell:4'),/重新选择/);
  assert.throws(()=>W.choice(profile,stock,'manual',10),/已有/);
  assert.throws(()=>W.choice(profile,{},'manual',-2));
  assert.throws(()=>W.choice(profile,{},'manual',10,'barbell'));
  assert.equal(W.choice(profile,{'dumbbell:4':1},'manual',5.25).count,2);
  assert.equal(W.choice(profile,stock,'none'),null);
  assert.equal(W.loadProfile({displayName:'弹力绳肩外旋',equipment:['band']}),null);
  assert.equal(W.loadProfile({displayName:'放松',supportsLoad:false}),null);
  const hang=W.loadProfile({equipment:['fingerboard'],recordingMode:'time',userCreated:true});
  assert.deepEqual(W.available(hang,{'dumbbell:6':2,'vest:5':1,'belt:6':1}).map(g=>g.kind),['vest','belt']);
  assert.equal(W.choice(hang,{},'body').kg,0);
});
test('per-set equipment and quantity remain separate; total is the sum of actual set products',()=>{
  const data=log(),rows=observations(data);
  assert.deepEqual(rows.map(r=>[r.gear.kg,r.load,r.reps]),[[10,20,12],[8,16,10],[6,12,8]]);
  assert.equal(rows.reduce((n,r)=>n+r.load*r.reps,0),496);
  const revised=C.recordPlanGroups(data,'fly1',[{action:fly,plannedGroups:3,count:2,values:[[12],[7]],loads:[undefined,null]}]);
  const latest=observations(revised);
  assert.deepEqual(latest.map(r=>[r.load,r.reps]),[[20,12],[null,7]]);
  assert.equal(data.exerciseEntries[0].sets[0].revisionId,revised.exerciseEntries[0].sets[0].revisionId);
  assert.equal(data.exerciseEntries[0].sets[1].externalLoadKg,16);
  assert.match(C.planGroups(revised,revised.planProgressItems[0])[0].detail,/10 kg × 2/);
  assert.throws(()=>log(row,1,[[3,4]],[pick(8)]),/器材/);
});
test('unilateral and timed sets do not double the load or fabricate unrecorded weights',()=>{
  const load=W.choice(W.loadProfile(row),stock,'dumbbell:10');
  const unilateral=log(row,1,[[8,7]],[load]);
  const observation=observations(unilateral)[0];
  assert.deepEqual([observation.load,observation.leftReps,observation.rightReps,observation.reps],[10,8,7,15]);
  const [h]=W.recordBook([observation],row.exerciseKey);
  assert.deepEqual([h.metrics.left.value,h.metrics.right.value],[8,7]);
  const timed=catalogue.find(a=>a.displayName==='平板支撑');
  const t=log(timed,2,[[30],[25]],[W.choice(W.loadProfile(timed),{'vest:5':1},'vest:5'),null]);
  const actual=observations(t);
  assert.deepEqual(actual.map(r=>[r.seconds,r.reps,r.load]),[[30,null,5],[25,null,null]]);
  assert.equal(C.stats({[t.date]:t},catalogue).seconds,55);
  assert.equal(W.recordBook(actual,timed.exerciseKey)[0].metrics.daily.value,30);
  assert.equal(W.recordBook(actual,timed.exerciseKey)[1].metrics.daily.value,25);
});

test('direct completion fills missing groups without guessing gear or counting targets as personal records',()=>{
  const first=log(fly,1,[[11]],[pick(8)]);
  const full=C.recordPlanGroups(first,'fly1',[{action:fly,plannedGroups:3,dose:C.planDose('哑铃飞鸟3组×12次')}],
    {complete:true,source:'plan_check'});
  const rows=observations(full);
  assert.deepEqual(rows.map(r=>[r.reps,r.load,r.planOnly]),[[11,16,false],[12,null,true],[12,null,true]]);
  const [pr]=W.recordBook(rows,fly.exerciseKey);
  assert.equal(pr.metrics.single.value,11);
  assert.equal(pr.metrics.daily.value,11);
  const deleted=C.recordPlanGroups(full,'fly1',[{action:fly,plannedGroups:3,count:0}]);
  assert.deepEqual(W.recordBook(observations(deleted),fly.exerciseKey),[]);
});
test('personal records match same-set weight, deduplicate sessions and recalculate after removal',()=>{
  const rows=observations(log(fly,3,[[8],[12],[10]],[pick(10),pick(8),pick(6)]));
  rows.forEach(row=>row.sessionKey='s1');
  rows.push({...rows[0],date:'2026-12-16',sessionKey:'s2',id:'s2-1',reps:9,load:15});
  const all=rows.concat(rows[1],{...rows[0],id:'warm',reps:50,phase:'warmup'},{...rows[0],id:'target',reps:60,planOnly:true});
  const [record]=W.recordBook(all,fly.exerciseKey);
  assert.deepEqual(record.metrics.single,{value:12,load:16,date:'2026-12-15'});
  assert.equal(record.metrics.daily.value,30);assert.equal(record.metrics.load.value,20);
  assert.equal(record.sessions.size,2);assert.equal(record.recent,'2026-12-16');
  const [now]=W.recordBook(all.filter(r=>r.id!==rows[0].id&&r.id!==rows[1].id),fly.exerciseKey);
  assert.equal(now.metrics.single.value,10);assert.equal(now.metrics.load.value,15);
  assert.equal(now.metrics.load.date,'2026-12-16');
});
test('current and session ETA exclude the last rest, and count a running break exactly once',()=>{
  const movement={durations:[45]},others={durations:[45,45,45]};
  assert.equal(W.estimate([movement],30),75);
  assert.equal(W.estimate([movement,others],30),420);
  assert.equal(W.estimate([movement,{durations:[]}]),45);
  assert.equal(W.estimate([{durations:[30,25]}]),115);
  assert.equal(W.estimate([{durations:[]}],120),0);
  assert.equal(W.timeText(75),'1 分 15 秒');
});
test('draft keys isolate date, account and action and are never included in an upgrade backup',()=>{
  const storage={getItem:k=>storage[k]??null,setItem:(k,v)=>{storage[k]=v;},removeItem:k=>{delete storage[k];}};
  let account='abc';
  const drafts=W.draftStore(storage,()=>account),key=drafts.key('2026-12-15','squat:1');
  const first={signature:'original',rows:[{gear:pick(8),values:['11']}],count:1};
  drafts.write(key,first);
  assert.deepEqual(drafts.read(key),first);
  assert.equal(drafts.read(drafts.key('2026-12-16','squat:1')),null);
  assert.equal(drafts.read(drafts.key('2026-12-15','squat:2')),null);
  account='another';
  assert.equal(drafts.read(drafts.key('2026-12-15','squat:1')),null);
  assert.throws(()=>drafts.write(key,first),/账号/);
  storage.setItem('official','saved');
  C.persistBackup(storage,Object.keys(storage));
  assert.deepEqual(JSON.parse(storage['gain-training-v3-backup']).values,{official:'saved'});
  drafts.clearAll();assert.equal(drafts.read(key),null);assert.equal(storage.official,'saved');
  storage.setItem=()=>{throw Error('quota exceeded');};
  assert.throws(()=>drafts.write(drafts.key('2026-12-15','squat:2'),first),/quota/);
});
test('wake lock ends with the session even when its request resolves late, and retries after a system release',async()=>{
  const states=[],waiters=[];
  const manager=W.wakeManager({request:()=>new Promise(resolve=>waiters.push(resolve)),update:s=>states.push(s)});
  const makeLock=()=>({released:false,listener:null,addEventListener(k,fn){this.listener=fn;},release(){this.released=true;this.listener?.();}});
  const first=manager.sync('day1');await Promise.resolve();assert.equal(states.at(-1),'pending');
  await manager.sync('');
  const late=makeLock();waiters.shift()(late);await first;
  assert.equal(late.released,true);assert.equal(states.at(-1),'idle');
  const next=manager.sync('day2');await Promise.resolve();
  const lock=makeLock();waiters.shift()(lock);await next;
  assert.equal(states.at(-1),'active');
  await manager.sync('day2');assert.equal(waiters.length,0);
  lock.release();assert.equal(states.at(-1),'released');
  const retry=manager.sync('day2',true);await Promise.resolve();
  const active=makeLock();waiters.shift()(active);await retry;
  assert.equal(states.at(-1),'active');
  await manager.sync('');assert.equal(active.released,true);
  const denied=W.wakeManager({request:()=>Promise.reject(Error('denied')),update:s=>states.push(s)});
  await denied.sync('day3');assert.equal(states.at(-1),'blocked');
  await W.wakeManager({request:null,update:s=>states.push(s)}).sync('day4');
  assert.equal(states.at(-1),'unavailable');
});

test('per-set presets match the exercise, required pieces and present inventory only',()=>{
  const source=[{itemIndex:2,partIndex:1,exerciseKey:fly.exerciseKey,sets:[pick(10),pick(8),pick(6)]}];
  const spec={action:fly,plannedGroups:4};
  assert.deepEqual(W.presetFor(source,2,1,{...spec,plannedGroups:201}),[]);
  const selected=W.presetFor(source,2,1,spec);
  assert.deepEqual(selected,[pick(10),pick(8),pick(6),null]);
  assert.deepEqual(W.presetFor(source,0,1,spec),[null,null,null,null]);
  assert.deepEqual(W.presetFor(source,2,1,{...spec,action:row}),[null,null,null,null]);
  assert.equal(W.presetSummary(selected,profile,stock),'已设 3 / 4 组');
  assert.equal(W.presetSummary(selected.slice(0,3),profile,stock),'哑铃 10 / 8 / 6 kg × 2 只');
  const remaining={'dumbbell:10':1,'dumbbell:8':2};
  assert.deepEqual(W.usablePresets(selected,profile,remaining),[null,pick(8),null,null]);
  assert.equal(W.presetSummary(selected,profile,remaining),'器材需重选');
  const manual=W.choice(profile,{},'manual',8);
  assert.deepEqual(W.resolveGear(profile,stock,manual),pick(8));
  assert.throws(()=>W.resolveGear(profile,stock,{...pick(8),count:1}),/规格/);
});
test('non-weight apparatus records the selected stock item without inventing kilograms',()=>{
  for(const kind of ['pull-up-bar','parallel-bars','fingerboard','band','bench','support']){
    const action={displayName:W.item(kind).name,exerciseKey:kind,equipment:[kind],recordingMode:'reps'};
    const p=W.recordProfile(action);
    assert.throws(()=>W.choice(p,{},kind));
    const gear=W.choice(p,{[kind]:1},kind);
    assert.equal(gear.kg,null);
    assert.equal(W.weightText(gear),W.item(kind).name);
    const data=log(action,1,[[12]],[gear]),[saved]=observations(data);
    assert.equal(saved.load,null);
    assert.equal(saved.gear.kind,kind);
    assert.ok(C.groupDetail(data.exerciseEntries[0].sets,action).includes(W.item(kind).name));
  }
  assert.equal(W.recordProfile({displayName:'弹力绳肩外旋'}).supports[0],'band');
});
test('only new sets use plan defaults and only entered values feed personal records',()=>{
  const start=log(fly,0,[],[]);
  const spec={action:fly,plannedGroups:3,dose:C.planDose('哑铃飞鸟 3组 × 12次'),
    equipmentPresets:[pick(10),pick(8),pick(6)],values:[[11]],loads:[pick(8),null],verified:[true]};
  const data=C.recordPlanGroups(start,'fly1',[spec],{complete:true,source:'plan_check'});
  const rows=observations(data);
  assert.deepEqual(rows.map(r=>[r.reps,r.load,r.planOnly]),[[11,16,false],[12,null,true],[12,12,true]]);
  assert.equal(W.recordBook(rows,fly.exerciseKey)[0].metrics.daily.value,11);
  const cancelled=C.recordPlanGroups(data,'fly1',[{action:fly,plannedGroups:3,count:0}]);
  const restored=C.recordPlanGroups(cancelled,'fly1',[{action:fly,plannedGroups:3,equipmentPresets:[pick(10),pick(10),pick(10)]}],{complete:true});
  assert.deepEqual(observations(restored).map(r=>[r.reps,r.load]),[[11,16],[12,null],[12,12]]);
});
