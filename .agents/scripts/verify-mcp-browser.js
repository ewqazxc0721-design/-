return await (async()=>{
  if(location.hostname!=='127.0.0.1'||location.port!=='8765'||location.search.indexOf('mcp=1')<0||
     localStorage instanceof Storage)throw Error('Use a temporary in-memory storage on the isolated test site only');
  const results=[],$=selector=>document.querySelector(selector);
  const check=(name,value)=>{if(!value)throw Error(name);results.push({name,passed:true});};
  const wait=async ready=>{
    for(let i=0;i<120;i++){
      if(ready())return;
      await new Promise(resolve=>requestAnimationFrame(resolve));
    }
    throw Error('MCP browser assets missing');
  };
  await wait(()=>window.TrainingLive&&window.CoachPanel?.planner?.prepareProgram&&getExerciseLibrary().length>90);
  check('live client and planner loaded together',!!window.McpWorkout&&!!window.TrainingLiveAdapter);
  const uid='mcp-test-account';
  localStorage.setItem('supabase-auto-sync-enabled','0');
  syncToCloud=async()=>{throw Error('No live synchronization permitted in this test')};
  cloudAccount=uid;
  for(const key of [TEMP_DAILY_PLAN_OVERRIDES_KEY,DAILY_LOGS_KEY,PLAN_CHECKS_KEY,PLAN_CHECK_META_KEY,TRAINING_SESSION_KEY,PERSONAL_EQUIPMENT_KEY])localStorage.removeItem(key);
  const dates=recordWeekDates(),date=formatDateKey(new Date()),index=dates.indexOf(date);
  check('today belongs to the displayed week',index>=0);
  const template={days:getPlanDays().map((d,i)=>({day:d.day,weekday:i+1,focus:'训练'+(i+1),
    items:['哑铃平板卧推 3组 × 10次','平板支撑 2组 × 30秒']}))};
  localStorage.setItem(PLAN_TEMPLATE_KEY,JSON.stringify(template));
  appState.load();setActivePlanDay(index);switchTab('plan',false);renderPlan();
  const row='d'+index+'_i0',key='opengym-0289';
  let saved={user_id:uid,form_json:{__updatedAt:'2026-01-01T00:00:00Z',keep:true},plan_template_json:template,
    plan_checks_json:{},daily_logs_json:{},cloud_v2:{epoch:'fixture',version:1}};
  const io={uid,read:async()=>structuredClone(saved),canWrite:async()=>true,
    client:{from(){throw Error('unexpected direct write');}},
    async saveRevision(client,user,previous,patch){
      if(client!==io.client||user!==uid||previous.user_id!==uid||previous.cloud_v2.epoch!==saved.cloud_v2.epoch||
         previous.cloud_v2.version!==saved.cloud_v2.version||previous.form_json.__updatedAt!==saved.form_json.__updatedAt||
         previous.form_json.__syncRevision!==saved.form_json.__syncRevision||!patch.form_json.__syncRevision||
         patch.form_json.__syncRevision===saved.form_json.__syncRevision)throw Error('unexpected version');
      saved=structuredClone({...saved,...patch,cloud_v2:{...saved.cloud_v2,version:saved.cloud_v2.version+1}});
    }};
  const request=(action,args={})=>window.TrainingLive.run({action,args},io);
  const save=async(action,args)=>{
    const before=JSON.stringify(saved);
    const p=await request(action,{...args,preview:true});
    check(action+' preview leaves server unchanged',p.preview&&JSON.stringify(saved)===before);
    const s=await request(action,{...args,revision:p.revision||args.revision,approval:p.approval,preview:false});
    check(action+' verified',s.verified);
    return s;
  };
  const day=()=>request('day',{date});
  const add=await save('equipment',{operation:'add',items:[...[6,8,10].map(kg=>({kind:'dumbbell',kg})),{kind:'fingerboard'},{kind:'parallel-bars'}]});
  check('five owned specifications',add.inventory.length===5&&getPersonalEquipment()['dumbbell:10']===2);
  const actions=(await request('library',{search:'卧推'})).actions;
  check('all paired dumbbells available',actions.find(a=>a.exerciseKey===key).recording.choices.length===3);
  const id=(await request('templates',{operation:'list'})).templates[index].id;
  window.PlanEditor.editTemplate(id);
  await save('templates',{operation:'update',id,name:'自定义推日',note:'动作备注',rows:[
    {index:0,exerciseKey:key,quantity:'12/10/8',equipment:[10,8,6].map(n=>({equipmentId:'dumbbell:'+n}))},{index:1}]});
  check('open template editor refreshed',$('#planModuleNameEdit').value==='自定义推日'&&$('#planProteinEdit').value==='动作备注');
  $('#pe-back').click();$('#pe-close').click();
  const next=await day();
  check('template, note and per-set goals',next.note==='动作备注'&&next.templateName==='自定义推日'&&next.plan[0].parts[0].targets.join()==='12,10,8');
  check('template refresh visible on page',document.body.textContent.includes('自定义推日')&&document.body.textContent.includes('动作备注'));
  const draft=await save('draft',{operation:'increment',date,row,sets:[{group:1,reps:9}],revision:next.revision});
  check('draft does not write to the calendar',draft.hasDraft&&!saved.daily_logs_json[date]?.completedCount);
  const status=await request('workout',{operation:'status'});
  check('remaining time uses local draft',status.remainingGroups===4&&status.remainingSeconds>0);
  const done=await save('record',{operation:'complete_day',date,revision:(await day()).revision});
  check('saved exact quantities',done.entries[0].sets.map(s=>s.reps).join()==='9,10,8');
  check('saved both-hand loads',done.entries[0].sets.map(s=>s.kg).join()==='20,16,12');
  check('cleared only committed drafts',!(await request('draft',{operation:'get',date,row})).hasDraft);
  check('calendar and checkmarks',getPlanChecks()[row]&&getDailyLogs()[date].completedCount===2&&saved.daily_logs_json[date].completedCount===2);
  const pr=await request('personal_records',{exerciseKey:key});
  check('PR excludes unconfirmed fills',pr.records[0].history[0].best===9);
  const reverted=await save('record',{operation:'uncheck',row:'d'+index+'_i1',date,revision:(await day()).revision});
  check('reversal retains a different exercise',reverted.stats.groups===3&&reverted.stats.volume===436&&reverted.entries[0].sets[0].reps===9);
  const plan=await request('planner',{profile:{days:3,minutes:30,targets:['胸部']}});
  check('whole week preview includes the locked day',plan.days.length===7&&plan.locked.includes(index+1)&&plan.approval);
  check('planner never applied on preview',getPlanDays()[index].moduleName==='自定义推日'&&saved.form_json.keep);
  return JSON.stringify(results);
})();
