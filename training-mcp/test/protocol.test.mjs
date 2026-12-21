import test from 'node:test';
import assert from 'node:assert/strict';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {InMemoryTransport} from '@modelcontextprotocol/sdk/inMemory.js';
import {createTrainingServer, liveAction} from '../service.mjs';
import {setup,read} from './fixture.mjs';

async function connection(t, responder) {
  const home = setup({items:['哑铃平板卧推 3组 × 10次','平板支撑 2组 × 30秒'],planner:true,different:true});
  const events = [];
  let calls = 0;
  const server = createTrainingServer(async (action, args) => {
    events.push({action,args});
    if (responder) return responder(action,args);
    assert.ok(liveAction(action));
    assert.equal(++calls,1);
    try { return await home.call(action,args); }
    finally { calls--; }
  });
  const [local, remote] = InMemoryTransport.createLinkedPair();
  const client = new Client({name:'training-acceptance',version:'1.0.0'});
  await Promise.all([server.connect(remote),client.connect(local)]);
  t.after(async()=>{await client.close(); await server.close();});
  async function request(name, args={}) {
    const reply = await client.callTool({name:'training_'+name,arguments:args});
    if (reply.isError) throw Error(reply.content[0].text);
    return JSON.parse(reply.content[0].text);
  }
  return { client, events, home, request };
}

test('MCP SDK dispatches the public schemas and defaults without logging in or touching a real device', async t => {
  const { client, request, events, home } = await connection(t);
  assert.equal(client.getServerVersion().version,JSON.parse(read('training-mcp/package.json')).version);
  const list = (await client.listTools()).tools;
  assert.equal(list.length,16);
  const readOnly = list.filter(e=>e.annotations.readOnlyHint).map(e=>e.name).sort();
  assert.deepEqual(readOnly,['training_day','training_health','training_integrity','training_library','training_personal_records','training_sync_status','training_week']);
  for(const tool of list) {
    const action = tool.name.slice('training_'.length);
    assert.equal(liveAction(action),!['week','edit_day','integrity','sync_status'].includes(action));
    if (action==='planner') assert.ok(tool.inputSchema.properties.approval);
    if (action==='templates') assert.equal(tool.inputSchema.properties.preview.default,true);
  }
  const [library, equipment, templates, schedule, workout] = await Promise.all(
    ['library','equipment','templates','schedule','workout'].map(action=>request(action)));
  assert.equal(equipment.inventory.length,0);
  assert.ok(library.total>50);
  assert.equal(templates.templates.length,7);
  assert.equal(schedule.days.length,7);
  assert.equal(workout.remainingGroups,5);
  assert.equal(events.find(e=>e.action==='equipment').args.operation,'list');
  const add={operation:'add',items:[{kind:'dumbbell',kg:10,count:2}]};
  const preview=await request('equipment',add);
  assert.equal(preview.preview,true);
  assert.equal(home.row().form_json.__personalEquipment,undefined);
  assert.ok((await request('equipment',{...add,revision:preview.revision,preview:false})).verified);
  const {date}=workout;
  const day=await request('day',{date});
  const row=day.plan[0].row;
  const draft=await request('draft',{date,row});
  assert.equal(draft.available.choices[0].totalKg,20);
  const update={operation:'increment',sets:[{group:1,reps:9,equipmentId:'dumbbell:10'}],revision:draft.revision,date,row};
  assert.equal((await request('draft',update)).preview,true);
  assert.equal((await request('draft',{date,row})).count,0);
  assert.ok((await request('draft',{...update,preview:false})).localOnly);
  const next=await request('day',{date});
  const done=await request('record',{operation:'complete_day',date,revision:next.revision,preview:false});
  assert.equal(done.remainingGroups,0);
  assert.equal(done.stats.reps,29);
  const pr=await request('personal_records',{exerciseKey:draft.exerciseKey});
  assert.equal(pr.records[0].history[0].best,9);
  const plan=await request('planner',{profile:{days:2}});
  assert.equal(plan.days.length,7);
  assert.ok(plan.approval);
  assert.equal((await request('timer',{operation:'status'})).running,false);
  assert.ok(!events.some(e=>e.action==='health'));
});

test('diagnostic tools and explicit source reads use only the paired connection channel', async t => {
  const { request,events }=await connection(t,(action,args)=>{
    assert.equal(liveAction(action),false);
    if (action==='sync_status') return {status:'conflict',conflicts:[{path:'aiPetState.lastBubbleAt',reason:'不同'}]};
    if (action==='integrity') return {source:'compare',local:{issues:[]},cloud:{issues:[]}};
    if (action==='week') return {days:[]};
    assert.equal(action,'inspect');
    const side={note:'训练备注',exerciseKey:'squat',equipment:[{kg:10}]};
    return {source:args.source,...(args.source==='compare'?{local:side,cloud:side}:{[args.source]:side})};
  });
  assert.equal((await request('sync_status')).conflicts[0].path,'aiPetState.lastBubbleAt');
  assert.deepEqual((await request('integrity')).local.issues,[]);
  await request('week');
  await request('week',{source:'cloud'});
  await request('day',{source:'compare',date:'2026-12-19'});
  await request('templates',{source:'local'});
  await request('templates',{source:'cloud',operation:'get',id:'full_rest'});
  await request('schedule',{source:'local'});
  await request('schedule',{source:'compare',scope:'default'});
  assert.deepEqual(events,[
    {action:'sync_status',args:{}},{action:'integrity',args:{}},{action:'week',args:{}},
    {action:'inspect',args:{tool:'week',source:'cloud'}},
    {action:'inspect',args:{tool:'day',source:'compare',date:'2026-12-19'}},
    {action:'inspect',args:{tool:'templates',operation:'list',source:'local'}},
    {action:'inspect',args:{tool:'templates',operation:'get',id:'full_rest',source:'cloud'}},
    {action:'inspect',args:{tool:'schedule',operation:'get',scope:'week',source:'local'}},
    {action:'inspect',args:{tool:'schedule',operation:'get',scope:'default',source:'compare'}},
  ]);
});

test('diagnostic calls reject write parameters, unexpected selectors and invalid operations before dispatch', async t => {
  const { request,events }=await connection(t);
  for (const [name,args] of [
    ['sync_status',{forceRestore:true}],['integrity',{repair:true}],
    ['week',{source:'both'}],['day',{date:'2026-12-18',source:'compare',search:'深蹲'}],
    ['templates',{source:'local',operation:'delete',id:'abc'}],
    ['templates',{source:'local',operation:'get'}],['templates',{source:'compare',rows:[]}],
    ['schedule',{source:'local',operation:'assign'}],
    ['schedule',{source:'cloud',operation:'get',preview:false}],
    ['schedule',{source:'cloud',revision:'a'.repeat(64)}],
  ]) await assert.rejects(request(name,args));
  assert.equal(events.length,0);
});

test('merge forecast accepts only fixed plan fields and per-date counts, with no record payloads', async t=>{
  const date='2026-12-16';
  const changes={date,filled:4,changed:0,removed:0,unmatched:0,added:0};
  const preview={action:'merge',localSetsPreserved:true,cloudSetsPreserved:true,
    localPlanChanges:[date],cloudPlanChanges:[],localSetChanges:[changes],cloudSetChanges:[],
    localPlanFields:[{date,fields:['template','actions','equipment']}],cloudPlanFields:[]};
  const {request}=await connection(t,()=>({status:'merge',conflicts:[],preview}));
  assert.deepEqual((await request('sync_status')).preview,preview);
  preview.localSetChanges[0].reps=4;
  await assert.rejects(request('sync_status'),/隐私校验/);
  delete preview.localSetChanges[0].reps;
  preview.localPlanFields[0].fields=['private'];
  await assert.rejects(request('sync_status'),/隐私校验/);
});

test('V2 reports connection differences as a flag and never returns their values', async t=>{
  const item={kind:'credentials',date:null,affectedSets:0};
  const report={status:'needs_review',conflicts:[],reviewItems:[item],allowAutoApply:false,reviewRequired:true,complete:true};
  const {request}=await connection(t,()=>report);
  assert.deepEqual(await request('sync_status'),report);
  for(const field of ['apiKey','apiBaseUrl','proxyUrl','provider','value','local','cloud','credentials','token']){
    report.reviewItems=[{...item,[field]:'must-not-appear'}];
    await assert.rejects(request('sync_status'),e=>e.message.includes('隐私校验')&&!e.message.includes('must-not-appear'));
  }
  for(const change of [{date:'2026-12-20'},{affectedSets:1},{kind:'apiKey'}]){
    report.reviewItems=[{...item,...change}];
    await assert.rejects(request('sync_status'),/隐私校验/);
  }
  report.reviewItems=[item];
  assert.deepEqual(await request('sync_status'),report);
});

test('private diagnostic payloads and mismatched sources are blocked without echoing values', async t => {
  const { request }=await connection(t,(action,args)=>{
    if (action==='sync_status') return {status:'conflict',conflicts:[{path:'form',reason:'test',local:'do-not-return'}]};
    if (action==='integrity') return {source:'compare',local:{issues:[{data:{apiKey:'do-not-return'}}]},cloud:{}};
    if (args.tool==='week') return {source:'local',local:{foo:'do-not-return'}};
    if (args.tool==='day') return {source:'local',local:{},cloud:{foo:'do-not-return'}};
    return {source:'compare',local:{},cloud:{health:{weight:55}}};
  });
  for(const [name,args] of [['sync_status',{}],['integrity',{}],['week',{source:'compare'}],['templates',{source:'compare'}],['day',{date:'2026-12-19',source:'local'}]]) {
    await assert.rejects(request(name,args),err=>err.message.includes('隐私校验')&&!err.message.includes('do-not-return'));
  }
});

test('strict validation rejects unsupported fields before calling the paired page and the queue survives errors', async t => {
  const {request,events}=await connection(t);
  for (const [name,params] of [
    ['library',{limit:0}],['equipment',{operation:'add',items:[{kind:'band',extra:'x'}]}],
    ['draft',{date:'2026-12-19',row:'x'}],['templates',{rows:[{index:0,desc:'x'}]}],
    ['planner',{profile:{apiKey:'not-allowed'}}],['health',{readAll:true}],
    ['schedule',{dates:['2026-12-19','2026-12-40']}],['record',{operation:'check',date:'2026-12-19'}],
  ]) await assert.rejects(request(name,params));
  assert.equal(events.length,0);
  await assert.rejects(request('equipment',{operation:'remove',items:[{kind:'band'}]}),/不在清单/);
  assert.equal((await request('equipment')).inventory.length,0);
});
