return await (async()=>{
  'use strict';
  if(location.hostname!=='127.0.0.1'||location.port!=='8765')throw Error('Only isolated localhost test data may be changed');
  const results=[],$=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s));
  const rect=selector=>$(selector).getBoundingClientRect(),near=(x,y)=>Math.abs(x-y)<1.1;
  const check=(name,value,detail='')=>{if(!value)throw Error(name+' '+JSON.stringify(detail));results.push({name,passed:true});};
  const click=s=>{if(!$(s)||$(s).disabled)throw Error('Unavailable '+s);$(s).click();};
  const cmd=(name,attrs='')=>click(`[data-te="${name}"]${attrs}`);
  const send=(s,v,event='input')=>{const e=$(s);e.value=String(v);e.dispatchEvent(new Event(event,{bubbles:true}));};
  const key=(i,key)=>$(`[data-item-drag="${i}"]`).dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true,cancelable:true}));
  const pick=id=>send('#planModuleSelect',id,'change'),value=s=>$(s).value;
  const gear=i=>`#pe-rows [data-row="${i}"] .pe-gear`,reps=i=>`#pe-rows [data-reps="${i}"]`,sets=i=>`#pe-rows [data-sets="${i}"]`;
  const title=i=>$(`#pe-rows [data-edit="${i}"] span`)?.textContent;
  const choose=(i,id)=>{cmd('wo-preset-pick',`[data-index="${i}"]`);cmd('wo-use',`[data-choice="${id}"]`);};
  const result=a=>`#pe-results [data-add-exercise="${a.exerciseKey}"]`;
  const actions=getExerciseLibrary(),lookup=s=>actions.find(a=>a.displayName===s);
  window.confirm=()=>true;window.alert=m=>{throw Error(m);};
  localStorage.setItem('supabase-auto-sync-enabled','0');
  syncToCloud=async()=>false;handleAiExerciseCompleted=async()=>{};handleAiDayComplete=async()=>{};maybePromptTrainingSessionClose=()=>{};
  $('#coachWelcomeSkip')?.click();setActivePlanDay(0);switchTab('plan',false);
  savePersonalEquipment({'dumbbell:10':2,'dumbbell:8':2,'dumbbell:6':2,'pull-up-bar':1});
  const schedule='#weeklyScheduleCollapseBtn',manager='#planTemplateCollapseBtn';
  const matched=()=>['width','height','right'].every(key=>near(rect(schedule)[key],rect(manager)[key]));
  check('both collapsed controls have one size and right inset',matched());
  const headGeometry=selector=>{
    const b=rect(selector),head=$(selector).parentElement.querySelector('h2').getBoundingClientRect();
    return {x:b.left,right:b.right,w:b.width,h:b.height,aligned:near(b.top+b.height/2,head.top+head.height/2)};
  };
  const ref=headGeometry(manager),planPageWidth=document.documentElement.clientWidth;
  const equivalent=selector=>{
    const pos=headGeometry(selector);
    return pos.aligned&&['x','right','w','h'].every(k=>near(pos[k],ref[k]));
  };
  switchTab('tools',false);
  const panelButtons=['[data-te="workout-settings"]','#aiSettingsCollapseBtn','#cloudSyncCollapseBtn','#healthCollapseBtn'];
  check('settings and the three expand buttons match the plan card edges and centered text',panelButtons.every(equivalent),panelButtons.map(headGeometry));
  for(const s of panelButtons.slice(1)){
    click(s);
    check('expanded '+s+' keeps dimensions and alignment',$(s).textContent==='收起'&&equivalent(s));
    click(s);
  }
  switchTab('library',false);
  const gearButton='#personalEquipmentCard [data-te="my-equipment"]';
  check('personal equipment has its own card directly below the library',!!$('#library>.card + #personalEquipmentCard')&&
    $('#exerciseLibraryTitle').closest('.card').nextElementSibling===$('#personalEquipmentCard')&&$(gearButton).textContent==='管理'&&equivalent(gearButton),
    {ref,gear:headGeometry(gearButton),planPageWidth,libraryPageWidth:document.documentElement.clientWidth});
  click(gearButton);
  check('new management button opens the existing inventory',$('#te-overlay').dataset.workout==='inventory'&&$('#te-overlay h2').textContent==='我的器材');
  cmd('close');switchTab('plan',false);
  click(manager);click(schedule);
  check('expanded controls are aligned',matched());
  const labels=all('#planModuleSelect option').map(o=>o.textContent);
  check('seven module labels without dates or weekdays',labels.length===7&&new Set(labels).size===7&&labels.includes('练背')&&labels.every(l=>!/^周[一二三四五六日天]/.test(l)),labels);
  check('no old scope, status or restore controls',!$('#planTemplateBody').textContent.match(/恢复默认|已载入当前|恢复所选|放弃未保存|选择要编辑的星期|当前编辑|保存范围/));
  pick('pullup_back');
  check('choosing a module does not change the homepage day',activePlanDay===0&&title(0)==='肩胛引体'&&!$('#pe-rows textarea'),[activePlanDay,title(0)]);
  const templateTitle='#planModuleNameEdit',note='#planProteinEdit';
  check('the existing plan note is available without migration',value(note)===getPlanDays()[1].protein&&
    $('label[for="planProteinEdit"]').textContent==='备注'&&!$('#planTemplateBody').textContent.includes('蛋白安排'));
  send(templateTitle,'    ');click('#savePlanDayBtn');
  check('a whitespace-only template name cannot be saved',!$(templateTitle).validity.valid&&getPlanDays()[1].moduleName==='练背');
  send(templateTitle,'背部草稿');send(note,'第一条备注');pick('chest_strength');pick('pullup_back');
  check('name and note drafts survive switching',value(templateTitle)==='背部草稿'&&value(note)==='第一条备注');
  click('#pe-discard');
  check('discard resets the name and note but not the schedule',value(templateTitle)==='练背'&&value(note)===getPlanDays()[1].protein);
  check('every movement has a pencil and separate handle',all('#pe-rows .pe-row').every(r=>r.querySelector('.pe-edit svg')&&r.querySelector('.pe-grip svg')));
  const layout=()=>all('#pe-rows .pe-dose').every(r=>{
    const [a,b,c]=Array.from(r.querySelectorAll('input,button'),e=>e.getBoundingClientRect());
    return a.width>25&&near(a.top,b.top)&&near(b.top,c.top)&&a.right<=b.left&&b.right<=c.left&&c.right<=r.getBoundingClientRect().right+1;
  });
  check('sets quantity and preset share one line',layout(),[rect(sets(0)),rect(reps(0)),rect(gear(0))]);
  check('single wide add button, no inline library',near(rect('#pe-add').width,rect('#pe-rows').width)&&!$('#pe-results'));
  check('aligned save and discard actions',near(rect('#savePlanDayBtn').width,rect('#pe-discard').width)&&near(rect('#savePlanDayBtn').top,rect('#pe-discard').top));
  check('manual export, import and notes retained',$('#exportPlanTemplateBtn')&&$('#importPlanTemplateBtn')&&$('#planProteinEdit'));
  const beforeLogs=JSON.stringify(getDailyLogs());
  const original=getPlanTemplate(),oldOrder=original.schedule.moduleOrder.join(),initial=all('#pe-rows .pe-row').length;
  send('#planFocusEdit','练背草稿');send(sets(0),3);send(reps(0),'12/10/8');
  pick('chest_strength');send('#planFocusEdit','练胸草稿');pick('pullup_back');
  check('unsaved text and values stay with the module',value('#planFocusEdit')==='练背草稿'&&value(reps(0))==='12/10/8');
  send('[data-week-module="5"]','1','change');
  check('changing this week leaves editor selection and recurring order intact',value('#planModuleSelect')==='pullup_back'&&value(reps(0))==='12/10/8'&&getPlanDays()[5].moduleId==='pullup_back'&&getPlanTemplate().schedule.moduleOrder.join()===oldOrder);
  pick('chest_strength');click('#pe-discard');
  check('discard just one unsaved template',value('#planFocusEdit')===original.days[3].focus);
  pick('pullup_back');check('other module draft survives discard',value('#planFocusEdit')==='练背草稿'&&value(sets(0))==='3');
  click('#pe-add');
  check('add modal lists the whole catalog',all('#pe-results button').length===actions.length&&$('#te-overlay').dataset.workout==='plan-library');
  check('existing movements are marked as unavailable',$(result(lookup('肩胛引体'))).disabled);
  send('#pe-search','这个名字一定不存在');check('empty results can be cleared',!$('#pe-results button')&&$('#pe-result-count').textContent.includes('没有匹配'));
  const chest=lookup('哑铃平板卧推'),timed=lookup('平板支撑'),side=lookup('单臂哑铃划船');
  const named=actions.find(a=>a.aliases?.some(v=>v&&v!==a.displayName));
  send('#pe-search',named.aliases.find(v=>v&&v!==named.displayName));check('aliases resolve to the selected library entry',$(result(named)));
  send('#pe-search','哑铃');check('search by equipment',$(result(chest))&&all('#pe-results button').length<actions.length);
  send('#pe-muscle',chest.primaryMuscles[0],'change');
  check('search combines with muscle filter',$(result(chest))&&all('#pe-results button').every(b=>{
    const a=actions.find(x=>x.exerciseKey===b.dataset.addExercise);
    return [...a.primaryMuscles,...a.secondaryMuscles].includes(chest.primaryMuscles[0]);
  }));
  click(result(chest));
  check('added card has its own set and quantity inputs',title(initial)===chest.displayName&&value(sets(initial))==='3'&&value(reps(initial))==='8–12'&&$('#te-overlay').hidden);
  send(reps(initial),'12/10/8');click(gear(initial));choose(-1,'dumbbell:10');choose(1,'dumbbell:8');choose(2,'dumbbell:6');cmd('wo-preset-save');
  check('different equipment is visible to accessibility tools',$(gear(initial)).title.includes('10 / 8 / 6')&&$(gear(initial)).getAttribute('aria-label').includes('10 / 8 / 6'));
  key(initial,'Home');
  check('movement, dose and apparatus move together',title(0)===chest.displayName&&value(reps(0))==='12/10/8'&&$(gear(0)).title.includes('10 / 8 / 6'));
  click('#pe-rows [data-edit="0"]');cmd('close');
  check('closing replace leaves the card untouched',title(0)===chest.displayName&&$(gear(0)).title.includes('10 / 8 / 6'));
  const pair=actions.find(a=>a.exerciseKey!==chest.exerciseKey&&TrainingWorkout.recordProfile(a)?.pair&&a.recordingMode!=='time'&&!all('#pe-rows .pe-edit span').some(e=>e.textContent===a.displayName));
  click('#pe-rows [data-edit="0"]');click(result(pair));
  check('compatible replacement keeps position quantity and weights',title(0)===pair.displayName&&value(reps(0))==='12/10/8'&&$(gear(0)).title.includes('10 / 8 / 6'));
  click('#pe-rows [data-edit="0"]');click(result(timed));
  check('timed replacement converts default and drops incompatible gear',title(0)===timed.displayName&&value(reps(0))==='30'&&$(reps(0)).getAttribute('aria-label').includes('秒')&&!$(gear(0)).classList.contains('pe-set'));
  click('#pe-add');click(result(side));send(reps(initial+1),'8-10');
  check('unilateral addition creates per-side dose',$(reps(initial+1)).getAttribute('aria-label').includes('每侧'));
  key(0,'ArrowLeft');
  check('a swipe or keyboard reveal cannot delete by itself',!$('.pe-row .pe-remove').hidden&&title(0)===timed.displayName);
  click('[data-remove="0"]');check('explicit delete renumbers controls',title(0)==='肩胛引体'&&title(initial)===side.displayName&&layout());
  send(reps(0),'9/8');click('#savePlanDayBtn');
  check('incomplete series cannot be saved',!$(reps(0)).validity.valid&&getPlanTemplate().days[1].focus===original.days[1].focus);
  send(reps(0),'12/10/8');send('#planProteinEdit','新训练备注');click('#savePlanDayBtn');
  const day=getPlanTemplate().days[1],moved=getPlanDays()[5];
  check('save updates only occurrences of this module',day.focus==='练背草稿'&&moved.focus===day.focus&&day.protein==='新训练备注'&&getPlanDays()[1].focus===original.days[5].focus);
  check('save keeps library identifiers and per-side doses',day.exerciseKeys[initial]===side.exerciseKey&&day.items[initial].includes('每侧8–10次')&&day.items[0].includes('12/10/8次'),day.items);
  check('unused templates and other days remain unchanged',getPlanTemplate().days[3].focus===original.days[3].focus&&getPlanTemplate().schedule.moduleOrder.join()===oldOrder);
  check('saving a plan never creates a training log',JSON.stringify(getDailyLogs())===beforeLogs&&!Object.keys(getPlanChecks()).length);
  const roundtrip=parseTrainingPlanImport(JSON.stringify(buildWeeklyPlanExport()));
  check('visible week JSON round-trips movement references',roundtrip.days[5].exerciseKeys?.[initial]===side.exerciseKey&&roundtrip.days[5].items[0]===day.items[0]);
  check('no horizontal overflow',document.documentElement.scrollWidth<=innerWidth+1&&$('#planTemplateBody').scrollWidth<=$('#planTemplateBody').clientWidth+1);
  // Save every built-in prescription, including all old warm-ups, the two
  // distinct rest modules and the per-side timed core work.
  for(const [index,id] of original.schedule.moduleOrder.entries()){
    if(id==='pullup_back')continue;
    const source=original.days[index],split=trainingTemplateRows(source);
    pick(id);
    const expected=split.map(r=>r.text.trim());
    check(id+' has one card per part, supported controls fit',all('#pe-rows .pe-row').length===split.length&&layout()&&!$('#pe-rows input:invalid'));
    click('#savePlanDayBtn');
    const saved=getPlanTemplate().days[index];
    check(id+' preserves labels, instructions, per-side doses, category and notes on save',
      JSON.stringify(saved.items)===JSON.stringify(expected)&&saved.focus===source.focus&&saved.protein===source.protein&&
      !$('#pe-status').classList.contains('pe-error'),[expected,saved.items,$('#pe-status').textContent]);
    check(id+' keeps its assignment and is stable on reopening the editor',saved.moduleId===id&&value('#planModuleSelect')===id&&
      JSON.stringify(trainingTemplateRows(saved).map(r=>r.text))===JSON.stringify(expected));
  }
  pick('shoulders_core');
  const shoulderIndex=all('#pe-rows .pe-edit span').findIndex(span=>span.textContent.includes('哑铃肩推'));
  click(gear(shoulderIndex));choose(-1,'dumbbell:10');choose(1,'dumbbell:8');choose(2,'dumbbell:6');cmd('wo-preset-save');
  key(shoulderIndex,'ArrowUp');click('#savePlanDayBtn');
  pick('full_rest');pick('shoulders_core');
  check('equipment follows a saved movement through sort and reload',$(gear(shoulderIndex-1)).title.includes('10 / 8 / 6'));
  const snapshot=getPlanTemplate().days[4];
  click(`[data-edit="${shoulderIndex-1}"]`);click(result(side));click('#pe-discard');
  check('discard restores all saved per-set weights',$(gear(shoulderIndex-1)).title.includes('10 / 8 / 6')&&JSON.stringify(getPlanTemplate().days[4])===JSON.stringify(snapshot));
  check('the split warm-up retains seconds and per-side quantities',snapshot.items[0].includes('1分钟')&&snapshot.items[1].includes('每侧12次'));
  const weekCopy=parseTrainingPlanImport(JSON.stringify(buildWeeklyPlanExport()));
  check('gear and action bindings survive an export round-trip',JSON.stringify(weekCopy.days[4].equipmentPresets)===JSON.stringify(snapshot.equipmentPresets)&&weekCopy.days[4].exerciseKeys.join()===snapshot.exerciseKeys.join());
  pick('pullup_back');
  setActivePlanDay(5);
  click('[data-check="d5_i0"][data-workout-card="0"]');
  const date=getDateForPlanDayInCurrentWeek(getPlanDays()[5].day,5);
  const prior=getDailyLogs()[date].exerciseEntries[0];
  check('direct check uses the moved module and saved series',prior.sets.map(s=>s.reps).join()==='12,10,8'&&getPlanChecks().d5_i0);
  click('[data-edit="0"]');click(result(timed));click('#savePlanDayBtn');
  const log=getDailyLogs()[date],entry=log.exerciseEntries.find(e=>e.id===prior.id);
  check('a replacement never inherits a previous check or rewrites history',!getPlanChecks().d5_i0&&entry.previousPlanItemId&&!entry.planItemId&&JSON.stringify(entry.sets)===JSON.stringify(prior.sets));
  check('old sets remain readable on their original date',renderEarlierPlanEntries(log).includes('肩胛引体')&&renderEarlierPlanEntries(log).includes('12 / 10 / 8次'));
  const name='背部 & 引体 <进阶>',comment='第 1 条备注\n<测试> & 节奏';
  const kept=JSON.stringify([getPlanDays()[5].items,getPlanChecks(),getDailyLogs()]);
  send(templateTitle,'  '+name+'  ');send(note,comment);click('#savePlanDayBtn');
  check('renaming a moved template changes both selectors without changing IDs',value('#planModuleSelect')==='pullup_back'&&
    $('#planModuleSelect').selectedOptions[0].textContent===name&&$('[data-week-module="5"]').selectedOptions[0].textContent===name);
  check('name and note save independently of the training focus and previous measurements',
    getPlanDays()[5].focus==='练背草稿'&&kept===JSON.stringify([getPlanDays()[5].items,getPlanChecks(),getDailyLogs()]));
  check('homepage encodes user text and preserves line breaks',$('.day-panel.active h2').textContent.includes(name)&&
    $('.day-panel.active .plan-note b').textContent==='备注'&&$('.day-panel.active .plan-note').textContent.includes(comment)&&
    getComputedStyle($('.day-panel.active .plan-note')).whiteSpace==='pre-wrap');
  send(note,'');click('#savePlanDayBtn');
  check('empty note hides the block and survives clearing',!$('.day-panel.active .plan-note')&&getPlanTemplate().days[1].protein==='');
  pick('chest_strength');pick('pullup_back');
  check('name remains exact after switching away and back',value(templateTitle)===name&&value(note)==='');
  const owner=cloudAccount;
  send('#planProteinEdit','账号一未提交的草稿');
  setCloudAccount('isolated-account-two');pick('pullup_back');
  check('changing accounts hides the previous draft',value('#planProteinEdit')!=='账号一未提交的草稿');
  send('#planProteinEdit','账号二独立草稿');
  setCloudAccount(owner);pick('pullup_back');
  check('the original account retains its own pending edit',value('#planProteinEdit')==='账号一未提交的草稿');
  click('#pe-discard');setCloudAccount('isolated-account-two');pick('pullup_back');
  check('discard never drops a draft in another account',value('#planProteinEdit')==='账号二独立草稿');
  click('#pe-discard');setCloudAccount(owner);
  const equalNames=getPlanTemplate();
  for(const m of equalNames.modules)if(['legs_core','chest_strength'].includes(m.id))m.name='自定义训练';
  setPlanTemplate(equalNames);renderPlan();
  const choices=all('#planModuleSelect option').filter(el=>el.textContent.startsWith('自定义训练'));
  check('two identically named independent modules stay distinguishable without weekday prefixes',
    choices.length===2&&choices[0].textContent!==choices[1].textContent&&choices[0].value!==choices[1].value);
  return JSON.stringify(results);
})();
