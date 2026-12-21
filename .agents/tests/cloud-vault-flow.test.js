'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const uid='11111111-1111-4111-8111-111111111111';
const date='2026-12-16';
const clone=structuredClone;
async function device(){
  const {setup,read}=await import('../../training-mcp/test/fixture.mjs');
  const {run}=setup(),c=run('globalThis');
  c.demoUID=uid;
  const disk=c.localStorage;
  for(const key of Object.keys(disk._store))disk.removeItem(key);
  const journal=new Map(),user={id:uid};
  const db={writes:0,reads:0,epoch:randomUUID(),seq:0};
  const client={auth:{getUser:async()=>({data:{user}})}};
  c.window.TrainingVault={uid,user,active:id=>id===uid,storage:disk,guest:()=>null,legacy:()=>null};
  c.window.TrainingCloudTransport={
    async pull(){db.reads++;if(db.error)throw Error('中断');return {supported:true,row:clone(db.row||null)};},
    async push({row,previous,replace,operationId}){
      assert.equal(previous?.cloud_v2?.version,db.row?.cloud_v2?.version);
      assert.equal(operationId,row.form_json.__syncRevision);
      db.writes++;db.previous=clone(db.row);db.replace=replace;
      if(replace)db.epoch=randomUUID();
      db.row={...clone(row),cloud_v2:{epoch:db.epoch,version:++db.seq}};
      return {ok:true,row:clone(db.row)};
    },async backups(){return [];},legacyDifferences(){return []}
  };
  c.cloudJournal=async(key,value,options={})=>{
    if(db.fail&&key.startsWith(db.fail))throw Error("备份测试失败");
    if(value!==undefined&&(!options.keepExisting||!journal.has(key)))journal.set(key,clone(value));
    return clone(journal.get(key));
  };
  c.window.TrainingEnhancements=undefined;c.client=client;
  run('sb=client;cloudAccount=demoUID;applyAppStateToUi=()=>{};appState.load()');
  run(read('training-copies.js'));
  const state=()=>clone(run('appState.load()'));
  const put=s=>{
    c.incoming=s;
    run('appState.importSnapshot(incoming);queueAutoSync("合成测试")');
  };
  const seed=s=>{
    const stamp=new Date().toISOString(),row=run('createSupabaseRowsFromAppStateSnapshot')(uid,s,stamp)[0];
    row.form_json.__syncRevision=randomUUID();
    db.row={...clone(row),cloud_v2:{epoch:db.epoch,version:++db.seq}};
  };
  const sync=()=>run('syncCloudAccount({id:demoUID},"测试同步",true,null)');
  return {c,db,run,user,seed,put,state,disk,journal,sync,review:c.window.TrainingReview,load:()=>run('firstCloudRead()')};
}
function sets(n=3){
  return {date,exerciseEntries:[{id:'e',exerciseKey:'bodyweight-squat',displayNameSnapshot:'深蹲',mode:'reps',laterality:'bilateral',
    sets:Array.from({length:n},(_,i)=>({id:'s'+i,status:'completed',revisionId:'r'+i,revision:1,reps:10,phase:'work',externalLoadKg:8}))}]};
}
const groups=x=>x.dailyLogs[date].exerciseEntries[0].sets;
test('first read after startup tolerates only generated empty shells and never pushes',async()=>{
  const d=await device(),s=d.state();
  s.form.notes='云端内容';d.seed(s);
  d.run('suppressAutoSync=true;ensureTodayDailyLogSnapshot();suppressAutoSync=false');
  assert.equal(d.run('hasUserTraining(appState.load())'),false);
  const test=d.state(),day=Object.keys(test.dailyLogs)[0];
  for(const pair of [{note:'备注'},{weight:0},{futureField:true},{feedbackEvents:[{}]}]){
    assert.equal(d.run('hasUserTraining')({...test,dailyLogs:{[day]:{...test.dailyLogs[day],...pair}}}),true);
  }
  await d.load();assert.equal(d.state().form.notes,'云端内容');assert.equal(d.db.writes,0);
  await d.load();assert.equal(d.db.reads,1);
});
test('foreground poll imports a remote change without writing back',async()=>{
  const d=await device(),s=d.state();
  s.form.notes='初始记录';
  d.seed(s);
  await d.load();
  d.c.document.visibilityState='visible';
  d.run('cloudReady=true;setAutoSyncEnabled(true)');
  const remote=d.state();
  remote.form.notes='另一台设备的记录';
  d.seed(remote);
  assert.equal(await d.run('pollCloudVersion()'),true);
  assert.equal(d.state().form.notes,remote.form.notes);
  assert.equal(d.db.writes,0);
});
test('local startup survives a failed verification and only syncs after recovery',async()=>{
  const d=await device(),s=d.state();
  s.form.notes='已保存';
  d.seed(s);
  await d.load();
  d.c.window.TrainingVault.localStartup=true;
  d.c.document.visibilityState='visible';
  d.c.navigator.onLine=false;
  d.run('setAutoSyncEnabled(true)');
  assert.equal(await d.run('checkCloudAtStartup()'),true);
  assert.equal(d.db.reads,1);
  d.c.navigator.onLine=true;
  const auth=d.c.client.auth;
  const verify=auth.getUser;
  auth.getUser=async()=>({error:{status:503}});
  assert.equal(await d.run('pollCloudVersion()'),false);
  assert.equal(d.db.reads,1);
  assert.equal(d.state().form.notes,'已保存');
  auth.getUser=verify;
  assert.equal(await d.run('pollCloudVersion()'),true);
  assert.equal(d.db.reads,2);
  assert.equal(d.db.writes,0);
});
test('a failed initial read cannot create an empty cloud or a successful checkpoint',async()=>{
  const d=await device();d.db.error=true;
  await assert.rejects(d.load());assert.equal(d.run('needsFirstCloudRead()'),true);assert.equal(d.db.writes,0);
  d.db.error=false;await d.load();assert.equal(d.db.writes,0);
  await d.sync();assert.equal(d.db.writes,0);
  const s=d.state();s.form.notes='首次手填';d.put(s);await d.sync();assert.equal(d.db.writes,1);
});
test('missing baseline allows a checked download with a recoverable copy and zero cloud writes',async()=>{
  const d=await device(),s=d.state(),l=d.state();
  s.form.notes='云端';l.form.notes='本机';d.seed(s);d.put(l);
  assert.equal((await d.review.inspect()).status,'missing_baseline');
  const p=await d.review.replacementPreview('download');
  assert.equal(d.state().form.notes,'本机');
  await d.review.commit(p.token);await d.review.commit(p.token);
  assert.equal(d.state().form.notes,'云端');assert.equal(d.db.writes,0);
  const versions=await d.review.backups();assert.equal(versions.length,1);
  const rollback=await d.review.replacementPreview('device',versions[0].id);
  await d.review.commit(rollback.token);assert.equal(d.state().form.notes,'本机');
  await assert.rejects(d.sync(),/暂停/);assert.equal(d.db.writes,0);
});
test('full replacement is version guarded, aborts on backup failure and submits only once',async()=>{
  const d=await device(),r=d.review,s=d.state();s.form.notes='本机';d.seed(d.state());d.put(s);
  const expired=await r.replacementPreview('upload');d.seed(d.state());
  await assert.rejects(r.commit(expired.token),/过期/);assert.equal(d.db.writes,0);
  const p=await r.replacementPreview('upload');
  d.db.fail='copy:';await assert.rejects(r.commit(p.token),/备份/);assert.equal(d.db.writes,0);
  d.db.fail=null;const final=await r.replacementPreview('upload');
  await Promise.all([r.commit(final.token),r.commit(final.token)]);
  assert.equal(d.db.writes,1);assert.equal(d.db.replace,true);assert.equal(d.db.row.form_json.notes,'本机');
  assert.equal((await r.inspect()).status,'idle');
});
test('controller partially syncs independent edits, preserving conflict after reload and bulk choice',async()=>{
  const d=await device(),s=d.state();s.dailyLogs[date]=sets();d.seed(s);await d.load();
  const a=d.state(),b=d.state(),edit=d.c.window.TrainingCore.editSet;
  const change=(s,i,n)=>{groups(s)[i]=edit(groups(s)[i],{reps:n})};
  change(a,0,12);change(b,0,15);change(a,1,14);change(b,2,16);
  d.seed(b);d.put(a);
  await d.sync();
  assert.deepEqual(groups(d.state()).map(s=>s.reps),[12,14,16]);
  assert.deepEqual(d.db.row.daily_logs_json[date].exerciseEntries[0].sets.map(s=>s.reps),[15,14,16]);
  const result=await d.review.inspect();
  assert.ok(result.bulk,JSON.stringify(result.items));assert.equal(result.items.length,1);
  const preview=await d.review.preview(result.token,{[result.items[0].id]:'local'});
  const receipt=await d.review.commit(preview.token);
  assert.equal(d.db.row.daily_logs_json[date].exerciseEntries[0].sets[0].reps,12);
  assert.equal((await d.review.inspect()).status,'idle');
  await d.review.commit((await d.review.undoPreview(receipt.id)).token);
  const afterUndo=await d.review.inspect();
  assert.equal(afterUndo.items.length,1);
  assert.equal(afterUndo.items[0].kind,'set');
  assert.ok(afterUndo.bulk);
  await d.review.commit((await d.review.preview(afterUndo.token,{[afterUndo.items[0].id]:'cloud'})).token);
  assert.deepEqual(groups(d.state()).map(s=>s.reps),[15,14,16]);
});
test('guest transfer never reads other settings, remaps object IDs and protects existing order',async()=>{
  const d=await device(),c=d.c,copy=c.window.TrainingCopies;
  const source={'gain-daily-logs':JSON.stringify({[date]:sets()}),'gain-tracker-form':JSON.stringify({notes:'游客备注'})};
  c.window.TrainingVault.guests=()=>[{id:'sample'}];
  c.window.TrainingVault.guest=()=>({id:'sample',getItem:k=>{
    assert.doesNotMatch(k,/settings|chat|health|token|auth/);return source[k]??null;
  }});
  const before=d.state(),report=await copy.list('guest');
  assert.equal(report.items.length,2);
  await copy.commit(report.token,[0,1]);
  const after=d.state();assert.equal(after.form.notes,'游客备注');assert.notEqual(groups(after)[0].id,'s0');
  assert.deepEqual(after.planTemplate,before.planTemplate);assert.equal((await copy.list('guest')).items.length,0);
  await assert.rejects(copy.commit(report.token,[0]));assert.equal(d.db.writes,0);
});

test('two first devices share a confirmed empty ancestor only after an authenticated empty read',async()=>{
  const d=await device();await d.load();
  const a=d.state(),b=d.state();a.form.notes="手机";b.form.diet="电脑";
  d.put(a);d.seed(b);
  await d.sync();
  assert.equal(d.db.row.form_json.notes,"手机");
  assert.equal(d.db.row.form_json.diet,"电脑");
  assert.equal(d.state().form.diet,"电脑");
});
test('a changed epoch and a lost ancestor never authorize automatic replacement',async()=>{
  const d=await device(),s=d.state();d.seed(s);await d.load();
  d.db.epoch=randomUUID();s.form.diet="新存档";d.seed(s);
  await assert.rejects(d.sync(),/替换|重新/);
  assert.equal(d.state().form.diet,"");assert.equal(d.db.writes,0);
  assert.equal((await d.review.inspect()).status,"missing_baseline");
  await d.review.commit((await d.review.replacementPreview("download")).token);
  assert.equal(d.state().form.diet,"新存档");
  assert.equal(d.db.writes,0);
});
test('a stale preview or different owner cannot change either side',async()=>{
  const d=await device(),s=d.state();s.form.notes="example";d.seed(s);await d.load();
  const p=await d.review.replacementPreview("download");
  const l=d.state();l.form.notes="changed";d.put(l);await assert.rejects(d.review.commit(p.token),/过期/);
  assert.equal(d.state().form.notes,"changed");assert.equal(d.db.writes,0);
  const q=await d.review.replacementPreview("upload");
  d.run("cloudAccount='another'");await assert.rejects(d.review.commit(q.token));assert.equal(d.db.writes,0);
});
test('transferring an ID collision never overwrites the original target or the source',async()=>{
  const d=await device(),s=d.state();s.dailyLogs[date]=sets(1);d.put(s);
  const other=sets(1);other.exerciseEntries[0].sets[0].reps=17;
  const source={'gain-daily-logs':JSON.stringify({[date]:other})};
  const c=d.c,copy=c.window.TrainingCopies;
  c.window.TrainingVault.guests=()=>[{id:'sample'}];
  c.window.TrainingVault.guest=()=>({id:'sample',getItem:key=>source[key]??null});
  const pick=await copy.list('guest');
  assert.equal(pick.items[0].overlap,true);
  assert.match(pick.items[0].comparison,/当前账号 · 深蹲 10次.*来源 · 深蹲 17次/s);
  await copy.commit(pick.token,[0]);const entries=d.state().dailyLogs[date].exerciseEntries;
  assert.equal(entries.length,2);assert.notEqual(entries[0].id,entries[1].id);
  assert.deepEqual(entries.map(e=>e.sets[0].reps),[10,17]);
  assert.equal((await copy.list('guest')).items.length,0);
});

test('edited guest sets update only their linked copies once and stop when a target changed',async()=>{
  for(const overlap of [false,true]){
    const d=await device(),s=d.state(),c=d.c,copy=c.window.TrainingCopies;
    if(overlap){s.dailyLogs[date]=sets(1);d.put(s);}
    const other=sets(1);
    c.window.TrainingVault.guests=()=>[{id:'guest'}];
    c.window.TrainingVault.guest=()=>({id:'guest',getItem:k=>k==='gain-daily-logs'?JSON.stringify({[date]:other}):null});
    const first=await copy.list('guest');
    await copy.commit(first.token,[0]);
    const logs=()=>d.state().dailyLogs[date].exerciseEntries;
    const id=logs().at(-1).sets[0].id;
    other.exerciseEntries[0].sets[0].reps=19;
    other.exerciseEntries[0].sets.push(sets(2).exerciseEntries[0].sets[1]);
    const next=await copy.list('guest');
    assert.match(next.items[0].update,/新增 1 组，修改 1 组/);
    await copy.commit(next.token,[0]);
    assert.equal(logs().at(-1).sets[0].id,id);
    assert.deepEqual(logs().flatMap(e=>e.sets.map(v=>v.reps)),overlap?[10,19,10]:[19,10]);
    assert.equal((await copy.list('guest')).items.length,0);
    const edited=d.state();edited.dailyLogs[date].exerciseEntries.at(-1).sets[0].reps=21;d.put(edited);
    other.exerciseEntries[0].sets[0].reps=24;
    const blocked=await copy.list('guest');
    assert.ok(blocked.items[0].blocked);
    await assert.rejects(copy.commit(blocked.token,[0]),/双方/);
    assert.equal(logs().at(-1).sets[0].reps,21);
    assert.equal(d.db.writes,0);
  }
});
