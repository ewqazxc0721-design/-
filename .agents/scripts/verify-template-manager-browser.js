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
  const value=s=>$(s).value,pane=()=>$('#pe-overlay').hidden?'':$('#pe-overlay').dataset.pane;
  const pick=id=>{
    if(!pane())click(manager);
    if(pane()==='editor')click('#pe-back');
    if(pane()!=='catalog')throw Error('Expected template catalog before selecting '+id);
    click(`[data-edit-template="${id}"]`);
  };
  const upload=async payload=>{
    const file=new File([JSON.stringify(payload)],'training.json',{type:'application/json'}),dt=new DataTransfer();
    dt.items.add(file);
    $('#planTemplateFile').files=dt.files;
    $('#planTemplateFile').dispatchEvent(new Event('change',{bubbles:true}));
    for(let i=0;i<100&&pane()!=='transfer';i++)await new Promise(resolve=>setTimeout(resolve,10));
    if(pane()!=='transfer')throw Error('No import preview '+$('#pe-status').textContent);
  };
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
  check('both manager controls have one size and right inset',matched()&&[schedule,manager].every(s=>$(s).textContent==='管理')&&$('#planTemplateCreateBtn').textContent==='新建');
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
  check('settings launchers match the plan card edges and centered text',
    panelButtons.every(s=>equivalent(s)&&$(s).textContent==='设置'&&$(s).getAttribute('aria-haspopup')==='dialog'),panelButtons.map(headGeometry));
  const bodies=['','#aiSettingsBody','#cloudSyncBody','#healthBody'];
  const toolSheet=$('#te-overlay'),exitSheet=()=>click('#te-overlay [data-te="close"]');
  const scrollBox=toolSheet.querySelector('.te-sheet-body'),inputsBefore=$('#aiModel');
  const beforeHeight=$('#tools').offsetHeight;
  for(const [i,selector] of panelButtons.entries()){
    const opener=$(selector),card=opener.closest('.card'),form=i?$(bodies[i]):null;
    click(selector);
    check('shared settings dialog opens for '+selector,!toolSheet.hidden&&
      toolSheet.querySelector('[role="dialog"]').getAttribute('aria-label')===card.querySelector('h2').textContent&&
      scrollBox.scrollTop===0&&(!form||scrollBox.contains(form)&&!form.hidden));
    check('settings never resize tools '+selector,near($('#tools').offsetHeight,beforeHeight)&&equivalent(selector));
    const over=Array.from(scrollBox.querySelectorAll('button,input,a,select')).filter(e=>e.offsetWidth&&
      (e.getBoundingClientRect().right>scrollBox.getBoundingClientRect().right+1||e.matches('.btn,.btn-outline,.btn-danger')&&e.offsetHeight<43));
    check('settings body fits '+selector,scrollBox.scrollWidth<=scrollBox.clientWidth+1&&!over.length,
      [scrollBox.clientWidth,scrollBox.scrollWidth,over.map(el=>el.id)]);
    if(i===1){
      send('#aiModel','deepseek-v4-pro','change');
      click('#aiToggleKeyBtn');
      check('AI fields retain existing events',$('#aiApiKey').type==='text'&&getAiSettings().model==='deepseek-v4-pro');
      document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
    }else exitSheet();
    check('content returns home '+selector,toolSheet.hidden&&(!form||card.contains(form)&&form.hidden&&document.activeElement===opener));
  }
  click('#aiSettingsCollapseBtn');
  check('reopening preserves model and masks the key',inputsBefore===$('#aiModel')&&value('#aiModel')==='deepseek-v4-pro'&&$('#aiApiKey').type==='password');
  send('#aiModel','deepseek-flash','change');
  exitSheet();
  click('#cloudSyncCollapseBtn');
  check('sync and restore remain available in the same form',scrollBox.contains($('#cloudRestoreBtn'))&&scrollBox.contains($('#cloudLegacyBackupBtn')));
  exitSheet();
  click('#healthCollapseBtn');
  check('health setup links and permissions live in the dialog',scrollBox.contains($('#healthPair'))&&scrollBox.contains($('#healthAI'))&&
    scrollBox.querySelector('a[download="TrainingHealth.zip"]')&&scrollBox.querySelector('a[href*="apple-health.html"]'));
  exitSheet();
  switchTab('plan',false);click(manager);click('#coachPlanStart');
  click('[data-planner="settings"]');
  check('coach setup opens the live AI sheet directly',!toolSheet.hidden&&scrollBox.contains(inputsBefore)&&
    $('#tools').classList.contains('active')&&$('#aiCoachPanelModal').style.display==='none'&&$('#pe-overlay').hidden);
  exitSheet();
  switchTab('library',false);
  const gearButton='#personalEquipmentCard [data-te="my-equipment"]';
  check('personal equipment has its own card directly below the library',!!$('#library>.card + #personalEquipmentCard')&&
    $('#exerciseLibraryTitle').closest('.card').nextElementSibling===$('#personalEquipmentCard')&&$(gearButton).textContent==='管理'&&equivalent(gearButton),
    {ref,gear:headGeometry(gearButton),planPageWidth,libraryPageWidth:document.documentElement.clientWidth});
  click(gearButton);
  check('new management button opens the existing inventory',$('#te-overlay').dataset.workout==='inventory'&&$('#te-overlay h2').textContent==='我的器材');
  cmd('close');switchTab('plan',false);
  const originalOrder=trainingTemplateCatalog().order,originalWeek=trainingTemplateCatalog().week;
  click(schedule);
  check('schedule opens on its own with seven fixed rows and no exchange controls',pane()==='week'&&all('[data-week-module]').length===7&&
    $('#pe-week-nav').classList.contains('ready')&&$('#exportPlanTemplateBtn').hidden&&$('#importPlanTemplateBtn').hidden);
  send('[data-week-module="5"]','pullup_back','change');
  check('selecting an assigned template swaps a draft only',value('[data-week-module="1"]')===originalWeek[5]&&value('[data-week-module="5"]')==='pullup_back'&&trainingTemplateCatalog().week.join()===originalWeek.join());
  click('#pe-cancel-week');
  check('discarding a schedule leaves both assignments untouched',!pane()&&trainingTemplateCatalog().week.join()===originalWeek.join()&&trainingTemplateCatalog().order.join()===originalOrder.join());
  click(schedule);send('[data-week-module="5"]','pullup_back','change');click('#pe-save-week');
  check('a weekly swap leaves the recurring order intact',!pane()&&getPlanDays()[5].moduleId==='pullup_back'&&getPlanDays()[1].moduleId===originalWeek[5]&&trainingTemplateCatalog().order.join()===originalOrder.join());
  const afterSwap=trainingTemplateCatalog().week.join();
  click(schedule);click('[data-scope="default"]');
  $('[data-week-drag="0"]').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true,cancelable:true}));
  check('default order keyboard move is staged',value('[data-week-module="1"]')===originalOrder[0]&&trainingTemplateCatalog().order.join()===originalOrder.join());
  click('#pe-save-week');
  check('default order changes keep this week unchanged',trainingTemplateCatalog().order[1]===originalOrder[0]&&trainingTemplateCatalog().week.join()===afterSwap);
  click(schedule);click('[data-scope="default"]');send('[data-week-module="0"]',originalOrder[0],'change');click('#pe-save-week');
  check('default order can be restored independently',trainingTemplateCatalog().order.join()===originalOrder.join()&&trainingTemplateCatalog().week.join()===afterSwap);
  click(manager);
  check('template directory has distinct edit and delete buttons with no weekday selector',pane()==='catalog'&&!$('#planModuleSelect')&&all('[data-edit-template]').length===7&&all('[data-delete-template]').length===7&&matched());
  const labels=all('#pe-templates strong').map(o=>o.textContent);
  check('seven module labels without dates or weekdays',labels.length===7&&new Set(labels).size===7&&labels.includes('练背')&&labels.every(l=>!/^周[一二三四五六日天]/.test(l)),labels);
  check('no old scope, status or restore controls',!$('#planTemplateBody').textContent.match(/恢复默认|已载入当前|恢复所选|放弃未保存|选择要编辑的星期|当前编辑|保存范围/));
  pick('pullup_back');
  check('choosing a module does not change the homepage day',activePlanDay===0&&title(0)==='肩胛引体'&&!$('#pe-rows textarea'),[activePlanDay,title(0)]);
  const templateTitle='#planModuleNameEdit',note='#planProteinEdit';
  check('the existing plan note is available without migration',value(note)===getPlanTemplate().days[1].protein&&
    $('label[for="planProteinEdit"]').textContent==='备注'&&!$('#planTemplateBody').textContent.includes('蛋白安排'));
  send(templateTitle,'    ');click('#savePlanDayBtn');
  check('a whitespace-only template name cannot be saved',!$(templateTitle).validity.valid&&getPlanTemplate().days[1].moduleName==='练背');
  send(templateTitle,'背部草稿');send(note,'第一条备注');window.confirm=()=>false;click('#pe-back');window.confirm=()=>true;
  check('canceling back keeps pending edits in the child card',pane()==='editor'&&value(templateTitle)==='背部草稿'&&value(note)==='第一条备注');
  click('#pe-discard');
  check('explicit discard returns to the directory',pane()==='catalog'&&!PlanEditor.hasAnyDraft());
  pick('pullup_back');
  check('discard resets name and note but not the schedule',value(templateTitle)==='练背'&&value(note)===getPlanTemplate().days[1].protein&&trainingTemplateCatalog().week.join()===afterSwap);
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
  renderPlan();
  check('redrawing the page preserves the unsaved editor and its assignments',value('#planFocusEdit')==='练背草稿'&&value(reps(0))==='12/10/8'&&getPlanDays()[5].moduleId==='pullup_back'&&getPlanTemplate().schedule.moduleOrder.join()===oldOrder);
  check('unsaved template is marked for its current and default days',PlanEditor.hasDraft(1)&&PlanEditor.hasDraft(5)&&!PlanEditor.hasDraft(3));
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
  const roundtrip=buildTrainingTemplateExport(['pullup_back']).templates[0];
  check('template-only JSON round-trips movement references',roundtrip.exerciseKeys?.[initial]===side.exerciseKey&&roundtrip.items[0]===day.items[0]);
  check('saving returns to directory and clears editor draft',pane()==='catalog'&&!PlanEditor.hasAnyDraft());
  pick('pullup_back');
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
      JSON.stringify(trainingTemplateRows(saved).map(r=>r.text.trim()))===JSON.stringify(expected)&&saved.focus===source.focus&&saved.protein===source.protein&&
      !$('#pe-status').classList.contains('pe-error'),[expected,saved.items,$('#pe-status').textContent]);
    pick(id);
    check(id+' keeps its assignment and is stable on reopening the editor',saved.moduleId===id&&value(templateTitle)===trainingTemplateCatalog().modules.get(id).name&&
      JSON.stringify(trainingTemplateRows(saved).map(r=>r.text))===JSON.stringify(expected));
  }
  pick('shoulders_core');
  const shoulderIndex=all('#pe-rows .pe-edit span').findIndex(span=>span.textContent.includes('哑铃肩推'));
  click(gear(shoulderIndex));choose(-1,'dumbbell:10');choose(1,'dumbbell:8');choose(2,'dumbbell:6');cmd('wo-preset-save');
  key(shoulderIndex,'ArrowUp');click('#savePlanDayBtn');
  pick('full_rest');pick('shoulders_core');
  check('equipment follows a saved movement through sort and reload',$(gear(shoulderIndex-1)).title.includes('10 / 8 / 6'));
  const snapshot=getPlanTemplate().days[4];
  click(`[data-edit="${shoulderIndex-1}"]`);click(result(side));click('#pe-discard');pick('shoulders_core');
  check('discard restores all saved per-set weights',$(gear(shoulderIndex-1)).title.includes('10 / 8 / 6')&&JSON.stringify(getPlanTemplate().days[4])===JSON.stringify(snapshot));
  check('the split warm-up retains seconds and per-side quantities',snapshot.items[0].includes('1分钟')&&snapshot.items[1].includes('每侧12次'));
  const copy=previewTrainingTemplates(JSON.stringify(buildTrainingTemplateExport(['shoulders_core']))).items[0].module;
  check('gear and action bindings survive an export round-trip',sameCloudValue(copy.equipmentPresets,snapshot.equipmentPresets)&&copy.exerciseKeys.join()===snapshot.exerciseKeys.join());
  click('#pe-back');click('#pe-close');
  setActivePlanDay(5);
  click('[data-check="d5_i0"][data-workout-card="0"]');
  const date=getDateForPlanDayInCurrentWeek(getPlanDays()[5].day,5);
  const prior=getDailyLogs()[date].exerciseEntries[0];
  check('direct check uses the moved module and saved series',prior.sets.map(s=>s.reps).join()==='12,10,8'&&getPlanChecks().d5_i0);
  pick('pullup_back');click('[data-edit="0"]');click(result(timed));click('#savePlanDayBtn');
  const log=getDailyLogs()[date],entry=log.exerciseEntries.find(e=>e.id===prior.id);
  check('a replacement never inherits a previous check or rewrites history',!getPlanChecks().d5_i0&&entry.previousPlanItemId&&!entry.planItemId&&JSON.stringify(entry.sets)===JSON.stringify(prior.sets));
  check('old sets remain readable on their original date',renderEarlierPlanEntries(log).includes('肩胛引体')&&renderEarlierPlanEntries(log).includes('12 / 10 / 8次'));
  const name='背部 & 引体 <进阶>',comment='第 1 条备注\n<测试> & 节奏';
  const kept=JSON.stringify([getPlanDays()[5].items,getPlanChecks(),getDailyLogs()]);
  pick('pullup_back');send(templateTitle,'  '+name+'  ');send(note,comment);click('#savePlanDayBtn');
  const listed=$('[data-edit-template="pullup_back"]').previousElementSibling.textContent;
  click('#pe-close');click(schedule);
  check('renaming a moved template changes the directory and schedule without changing IDs',listed===name&&value('[data-week-module="5"]')==='pullup_back'&&$('[data-week-module="5"]').selectedOptions[0].textContent===name);
  click('#pe-close');
  check('name and note save independently of the training focus and previous measurements',
    getPlanDays()[5].focus==='练背草稿'&&kept===JSON.stringify([getPlanDays()[5].items,getPlanChecks(),getDailyLogs()]));
  check('homepage encodes user text and preserves line breaks',$('.day-panel.active h2').textContent.includes(name)&&
    $('.day-panel.active .plan-note b').textContent==='备注'&&$('.day-panel.active .plan-note').textContent.includes(comment)&&
    getComputedStyle($('.day-panel.active .plan-note')).whiteSpace==='pre-wrap');
  pick('pullup_back');send(note,'');click('#savePlanDayBtn');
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
  click(schedule);
  const choices=all('[data-week-module="0"] option').filter(el=>el.textContent.startsWith('自定义训练'));
  check('two identically named independent modules stay distinguishable without weekday prefixes',
    choices.length===2&&choices[0].textContent!==choices[1].textContent&&choices[0].value!==choices[1].value);
  click('#pe-close');
  const plans=()=>JSON.stringify([trainingTemplateCatalog().week,trainingTemplateCatalog().order]);
  const before=plans(),priorSets=JSON.stringify(getDailyLogs()[date].exerciseEntries.find(e=>e.id===prior.id).sets);
  click('#planTemplateCreateBtn');
  check('new opens the shared blank editor directly',pane()==='editor'&&!value(templateTitle)&&!value(note)&&!title(0)&&$('#pe-back').hidden);
  send(templateTitle,'独立模板');click('#pe-add');click(result(chest));send(reps(0),'10');click('#savePlanDayBtn');
  const created=Array.from(trainingTemplateCatalog().modules.values()).find(m=>m.name==='独立模板');
  check('creation returns home without assigning a day',!!created&&!pane()&&plans()===before&&created.items[0].includes('10次'));
  click(manager);click('#exportPlanTemplateBtn');
  check('a user can pick individual templates',pane()==='transfer'&&$('#pe-transfer').disabled&&all('#pe-transfer-list input').length===8);
  click('#pe-select-all');check('select all enables export',all('#pe-transfer-list input:checked').length===8);
  click('#pe-select-all');
  all('#pe-transfer-list input').at(-1).click();
  let exported;
  const originalDownload=downloadJson;
  try{downloadJson=(_,file)=>{exported=file;};click('#pe-transfer');}finally{downloadJson=originalDownload;}
  check('export never includes foreign IDs or the schedule',exported?.templates?.length===1&&exported.templates[0].name===created.name&&!('id' in exported.templates[0])&&
    !['days','schedule','week','moduleOrder','logs'].some(k=>k in exported)&&pane()==='catalog');
  const conflict={...exported.templates[0],id:'pullup_back',focus:'文件中的同名模板'};
  const foreign={...exported.templates[0],id:created.id,name:'文件中的独立模板'};
  await upload({...exported,templates:[exported.templates[0],conflict,foreign],schedule:{moduleOrder:[]},days:[]});
  check('preview protects duplicates and defers conflicts to an explicit choice',all('#pe-transfer-list input:disabled').length===1&&
    all('#pe-transfer-list input:checked').length===2&&value('#pe-policy')==='keep'&&trainingTemplateCatalog().modules.size===8);
  click('#pe-transfer');
  const imported=Array.from(trainingTemplateCatalog().modules.values());
  const copyItem=imported.find(m=>m.focus===conflict.focus),foreignItem=imported.find(m=>m.name===foreign.name);
  check('keep-both allocates local IDs even if incoming IDs collide',copyItem&&foreignItem&&copyItem.name!==created.name&&
    copyItem.id!=='pullup_back'&&foreignItem.id!==created.id&&trainingTemplateCatalog().modules.get(created.id).name===created.name&&plans()===before);
  await upload({...exported,templates:[conflict,foreign]});
  check('importing the same templates twice skips existing copies',all('#pe-transfer-list input:disabled').length===2&&$('#pe-transfer').disabled);
  click('#pe-back');
  click(`[data-delete-template="${copyItem.id}"]`);check('unassigned templates do not require replacements',!$('#pe-replacement'));
  click('#pe-delete');check('unassigned removal keeps schedule and records',!trainingTemplateCatalog().modules.has(copyItem.id)&&plans()===before);
  click('#pe-close');click(schedule);
  const oldSlot=value('[data-week-module="0"]');
  send('[data-week-module="0"]',created.id,'change');click('#pe-save-week');
  check('new template can replace one date',trainingTemplateCatalog().week[0]===created.id&&trainingTemplateCatalog().order[0]===oldSlot);
  click(manager);click(`[data-delete-template="${created.id}"]`);
  check('a scheduled template cannot be removed without a replacement',!!$('#pe-replacement')&&$('#pe-delete').disabled);
  send('#pe-replacement',oldSlot,'change');click('#pe-delete');
  check('replacement restores the assignment and preserves completed sets',!trainingTemplateCatalog().modules.has(created.id)&&plans()===before&&
    JSON.stringify(getDailyLogs()[date].exerciseEntries.find(e=>e.id===prior.id).sets)===priorSets);
  click('#pe-close');
  return JSON.stringify(results);
})();
