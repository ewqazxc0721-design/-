const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const {read}=require('./webapp-sources');
const W=require('../../training-workout.js');
const plain=value=>JSON.parse(JSON.stringify(value));
const file=(...templates)=>JSON.stringify({format:'training-templates',version:1,templates});
const sample=(name='力量',reps=12)=>({name,focus:'胸背',protein:'每组间歇 90 秒',
  items:['哑铃飞鸟 3组 × '+reps+'次','悬垂 1组 × 30秒'],exerciseKeys:['fly','hang']});

function shell(){
  const source=read('.agents/tests/daily-log-v2-action-library.test.js').split('\ntest(')[0];
  const env={require,__dirname,__filename,console,setTimeout,clearTimeout,setInterval,clearInterval,Date:class extends Date{}};
  vm.runInNewContext(source+'\nglobalThis.run=loadApp;',env);
  const app=env.run();
  Object.assign(app.context.window,{TrainingCore:require('../../training-core.js'),TrainingWorkout:W});
  vm.runInContext(read('training-template-io.js'),app.context);
  return app;
}

function library(...entries){
  const {context:c}=shell(),writes=[];
  const modules=new Map(entries.map((m,i)=>['local-'+i,{...m,id:'local-'+i}]));
  c.trainingTemplateCatalog=()=>({modules,order:['local-1'],week:['local-0']});
  c.storeTrainingTemplateBatch=changes=>{
    writes.push(plain(changes));
    for(const change of changes){
      const id=change.id||'local-'+modules.size;
      modules.set(id,{...change,id});
    }
  };
  return {c,modules,writes};
}

test('file round trip keeps ordered prescriptions and detached gear snapshots only',()=>{
  const gear={kind:'dumbbell',source:'stock',kg:7.5,count:2};
  const bar={kind:'pull-up-bar',source:'stock',kg:null,count:1,name:'单杠'};
  const extra={id:'private',type:'rest',weekday:7,schedule:{},history:['private'],stockId:'private',__extra:{}};
  const equipmentPresets=[
    {itemIndex:0,partIndex:0,exerciseKey:'fly',sets:[{...gear,...extra},null,{...gear,source:'manual'}],...extra},
    {itemIndex:1,partIndex:0,exerciseKey:'hang',sets:[{...bar,...extra}]}
  ];
  const {c,modules}=library({...sample(),...extra,equipmentPresets},sample('核心'));
  const out=c.buildTrainingTemplateExport(['local-1','local-0','local-1']);
  const expected={...sample(),equipmentPresets:[
    {itemIndex:0,partIndex:0,exerciseKey:'fly',sets:[gear,null,{...gear,source:'manual'}]},
    {itemIndex:1,partIndex:0,exerciseKey:'hang',sets:[bar]}
  ]};
  assert.deepEqual(plain(out),JSON.parse(file({...sample('核心'),equipmentPresets:[]},expected)));
  let downloaded;
  c.downloadJson=(filename,value)=>{assert.match(filename,/\.json$/);downloaded=plain(value);};
  c.exportTrainingTemplates('local-0');
  assert.deepEqual(downloaded,JSON.parse(file(expected)));
  out.templates[1].equipmentPresets[0].sets[0].kg=100;
  assert.equal(modules.get('local-0').equipmentPresets[0].sets[0].kg,7.5);
  const target=library();
  const preview=target.c.previewTrainingTemplates(file({...sample(),...extra,equipmentPresets}));
  assert.equal(target.writes.length,0);
  target.c.importTrainingTemplates(preview,[0]);
  assert.deepEqual(target.writes,[[{...expected,id:null,type:'training'}]]);
  const saved=target.writes[0][0].equipmentPresets[0].sets;
  assert.equal(W.presetSummary(saved,{kinds:['dumbbell'],pair:true},{}),'器材需重选');
  assert.deepEqual(plain(target.c.buildTrainingTemplateExport('local-0')),downloaded);
});

test('preview and subset selection skip duplicates, retain same-name variants and recognize kept copies',()=>{
  const {c,writes}=library(sample(),sample('力量（2）',5));
  const raw=file(sample(),sample('力量',8),sample('力量',9),sample('新名称'),sample('新名称'));
  const preview=c.previewTrainingTemplates(raw);
  assert.deepEqual(Array.from(preview.items,i=>i.status),['duplicate','conflict','conflict','new','duplicate']);
  assert.equal(writes.length,0);
  const result=c.importTrainingTemplates(preview,[0,1,3,3,4]);
  assert.deepEqual(plain(result),{added:2,updated:0,skipped:2});
  assert.deepEqual(writes[0].map(m=>[m.name,m.id]),[['力量（3）',null],['新名称',null]]);
  const again=c.previewTrainingTemplates(raw);
  assert.equal(again.items[1].status,'duplicate');
  assert.equal(again.items[2].status,'conflict');
  assert.deepEqual(plain(c.importTrainingTemplates(again,[1,2],'skip')),{added:0,updated:0,skipped:2});
  assert.equal(writes.length,1);
});

test('overwrite uses only the local name match and can never overwrite the same target twice',()=>{
  const {c,writes}=library(sample(),sample('其他'));
  const preview=c.previewTrainingTemplates(file({...sample('力量',8),id:'local-1'},sample('力量',9),
    {...sample('新模板'),id:'local-0'},sample('新模板',15)));
  preview.items[0].matchId='local-1';
  const result=c.importTrainingTemplates(preview,[0,1,2,3],'overwrite');
  assert.deepEqual(plain(result),{added:3,updated:1,skipped:0});
  assert.deepEqual(writes[0].map(m=>[m.name,m.id]),[['力量','local-0'],['力量（2）',null],['新模板',null],['新模板（2）',null]]);
  const ambiguous=library(sample(),sample('力量',8));
  const candidate=ambiguous.c.previewTrainingTemplates(file(sample('力量',9)));
  assert.throws(()=>ambiguous.c.importTrainingTemplates(candidate,[0],'overwrite'),/多个同名/);
  assert.equal(ambiguous.writes.length,0);
});

test('legacy days, plan wrappers and unscheduled modules contribute no IDs, dates, order or logs',()=>{
  const {c,writes}=library();
  const first={moduleName:'腿部',moduleId:'foreign',day:'周五',weekday:5,focus:'均衡',protein:'备注',
    items:[{name:'深蹲',sets:3,reps:12,id:'foreign'},'热身 30 秒']};
  const days=[first,{...first,weekday:5,moduleName:'恢复日',items:[]}];
  const preview=c.previewTrainingTemplates('\uFEFF'+JSON.stringify({plan:{days,schedule:{moduleOrder:[]},dailyLogs:{}}}));
  c.importTrainingTemplates(preview,[0,1]);
  assert.deepEqual(writes[0][0],{id:null,name:'腿部',type:'training',focus:'均衡',protein:'备注',
    items:['深蹲 3组 · 12次','热身 30 秒'],exerciseKeys:[],equipmentPresets:[]});
  assert.equal(writes[0][1].type,'rest');
  const modules=[{...sample('甲'),id:'foreign'},{...sample('乙'),id:'foreign'}];
  const legacy={modules,days,schedule:{moduleOrder:['foreign','foreign']}};
  assert.deepEqual(Array.from(c.previewTrainingTemplates(JSON.stringify(legacy)).items,i=>i.module.name),['甲','乙']);
});

test('bad files, outdated previews and invalid selections do not partially import',()=>{
  const {c,modules,writes}=library(sample());
  for(const raw of ['{','{}',file(),JSON.stringify({format:'training-templates',version:2,templates:[sample()]}),
    file(sample(),{name:' ',items:[]}),file({name:'甲',items:[{}]}),file({name:'甲',items:[' ']}),
    file({...sample(),exerciseKeys:['fly']}),file({...sample(),equipmentPresets:[{itemIndex:1,partIndex:0,exerciseKey:'f',sets:[{}]}]})]){
    assert.throws(()=>c.previewTrainingTemplates(raw));
  }
  assert.throws(()=>c.buildTrainingTemplateExport([]));
  assert.throws(()=>c.buildTrainingTemplateExport(['missing']));
  const preview=c.previewTrainingTemplates(file(sample('甲')));
  assert.throws(()=>c.importTrainingTemplates(preview,[0,1]));
  assert.throws(()=>c.importTrainingTemplates(preview,[]));
  assert.throws(()=>c.importTrainingTemplates(preview,[0],'unknown'));
  modules.get('local-0').protein='更新';
  assert.throws(()=>c.importTrainingTemplates(preview,[0]),/重新预览/);
  const newer=c.previewTrainingTemplates(file(sample('甲')));
  vm.runInContext("cloudAccount='other'",c);
  assert.throws(()=>c.importTrainingTemplates(newer,[0]),/重新预览/);
  assert.equal(writes.length,0);
});

test('real batch persistence gives fresh IDs without scheduling additions or importing unrelated data',()=>{
  const {context:c,localStorage:storage}=shell();
  let sequence=0;
  c.crypto.randomUUID=()=>'generated-'+(++sequence);
  storage.setItem('gain-personal-equipment-v1','{"dumbbell:6":2}');
  const original=c.trainingTemplateCatalog(),ids=Array.from(original.modules.keys());
  const defaults=c.buildTrainingTemplateExport(ids);
  assert.ok(c.previewTrainingTemplates(JSON.stringify(defaults)).items.every(item=>item.status==='duplicate'));
  const week=()=>JSON.stringify(c.getPlanDays());
  const before=week(),untouched=['gain-temp-daily-plan-overrides','gain-plan-checks','gain-plan-check-meta',
    'gain-daily-logs','gain-personal-equipment-v1'];
  const snapshot=()=>untouched.map(key=>storage.getItem(key));
  const records=snapshot();
  const candidate={...sample('新练习'),id:ids[0],rowIds:['foreign1','foreign2'],weekday:1,history:['foreign'],inventory:{'dumbbell:30':2}};
  const preview=c.previewTrainingTemplates(file(candidate,{...sample('额外练习'),id:ids[0]}));
  assert.deepEqual(plain(c.importTrainingTemplates(preview,[0,1])),{added:2,updated:0,skipped:0});
  const saved=c.trainingTemplateCatalog(),fresh=Array.from(saved.modules.keys()).filter(id=>!original.modules.has(id));
  assert.equal(fresh.length,2);
  assert.equal(new Set(fresh.flatMap(id=>Array.from(saved.modules.get(id).rowIds))).size,4);
  assert.equal(c.buildTrainingTemplateExport(fresh).templates.some(m=>'rowIds' in m),false);
  assert.deepEqual(plain(saved.order),plain(original.order));
  assert.deepEqual(plain(saved.week),plain(original.week));
  assert.equal(week(),before);
  assert.deepEqual(snapshot(),records);
  assert.doesNotMatch(storage.getItem('gain-plan-template'),/foreign|dumbbell:30/);
  assert.deepEqual(plain(c.buildTrainingTemplateExport(ids)),plain(defaults));
  const update=c.previewTrainingTemplates(file({...candidate,protein:'修改后的备注'}));
  assert.equal(update.items[0].matchId,fresh[0]);
  assert.deepEqual(plain(c.importTrainingTemplates(update,[0],'overwrite')),{added:0,updated:1,skipped:0});
  assert.equal(c.trainingTemplateCatalog().modules.get(fresh[0]).protein,'修改后的备注');
  assert.equal(week(),before);
  assert.deepEqual(snapshot(),records);
});

test('a failed batch of additions and scheduled replacements rolls back the entire import',()=>{
  const {context:c,localStorage:storage}=shell();
  const {modules,order}=c.trainingTemplateCatalog();
  const current=modules.get(order[1]);
  const preview=c.previewTrainingTemplates(file({...sample(current.name),id:order[0]},sample('额外训练')));
  const keys=['gain-plan-template','gain-temp-daily-plan-overrides','gain-plan-checks','gain-plan-check-meta','gain-daily-logs'];
  const snapshot=()=>keys.map(key=>storage.getItem(key));
  const before=snapshot(),write=storage.setItem.bind(storage);
  let failed=false;
  storage.setItem=(key,value)=>{
    if(key==='gain-daily-logs'&&!failed){failed=true;throw Error('quota exceeded');}
    write(key,value);
  };
  assert.throws(()=>c.importTrainingTemplates(preview,[0,1],'overwrite'),/quota exceeded/);
  assert.deepEqual(snapshot(),before);
  assert.deepEqual(plain(c.importTrainingTemplates(preview,[0,1],'overwrite')),{added:1,updated:1,skipped:0});
  const after=c.trainingTemplateCatalog();
  assert.deepEqual(plain(after.order),plain(order));
  assert.deepEqual(plain(after.modules.get(order[1]).items),sample().items);
  assert.equal(after.modules.size,modules.size+1);
});
