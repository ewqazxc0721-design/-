/* The library owns templates. Weekly arrangements edit references in a private draft. */
(function(){
  'use strict';
  const $=id=>document.getElementById(id),esc=escapeHtml;
  const C=window.TrainingCore,W=window.TrainingWorkout;
  const draftsByAccount=new Map(),fields=['planModuleNameEdit','planFocusEdit','planProteinEdit'];
  let drafts=new Map();
  draftsByAccount.set(cloudAccount,drafts);
  const library=()=>getExerciseLibrary();
  let current=null,statusTimer=0;
  const paths={edit:'M14.5 5.5l4 4 M4 20l4.8-1 11-11a2.82 2.82 0 0 0-4-4l-11 11L4 20Z',
    plus:'M12 5v14M5 12h14',next:'m9 5 7 7-7 7',check:'m4 12 5 5 11-11'};
  const icon=(key,size=18)=>`<svg width="${size}" height="${size}" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[key]}"/></svg>`;
  const status=$('pe-status'),overlay=$('pe-overlay'),scroll=overlay.querySelector('.te-sheet-body');
  const panels=overlay.querySelectorAll('[data-pe-pane]');
  let pane='',opener=null,previousOverflow='',catalogScroll=0,catalogButton=null;
  let schedule=null,removal=null,transfer=null,fileRequest=0;
  document.body.append(overlay,status);
  paths.close='M5 5l14 14M19 5 5 19';
  paths.back='m15.5 5-7 7 7 7';
  $('pe-close').innerHTML=icon('close',20);
  $('pe-back').innerHTML=icon('back',20);
  function flash(message,error=false){
    clearTimeout(statusTimer);
    status.textContent=message;
    status.classList.toggle('pe-error',error);
    status.hidden=false;
    statusTimer=setTimeout(()=>{status.hidden=true;status.textContent='';},error?5200:2200);
  }
  function capture(){
    if(!current)return;
    current.name=$('planModuleNameEdit').value;
    current.focus=$('planFocusEdit').value;
    current.protein=$('planProteinEdit').value;
  }
  function dirty(){
    if(!current)return;
    capture();
    $('planModuleNameEdit').setCustomValidity('');
    drafts.set(current.id,current);
  }
  function cardModel(row){
    const dose=C.planDose(row.text),action=row.action;
    const category=row.text.match(/^(.{1,10})[:：]/)?.[1];
    const unit=dose.amount?dose.unit:action?.recordingMode==='time'?'秒':'次';
    const name=action?.displayName||row.text;
    return {...row,original:row.text,dose,name,unit,category:category&&name!==row.text?category:'',
      groups:String(dose.groups??1),quantity:dose.amount,perSide:dose.perSide||(!dose.amount&&action?.laterality==='unilateral')};
  }
  function show(next,title,trigger){
    if(!pane){
      opener=trigger||document.activeElement;
      previousOverflow=document.body.style.overflow;
      document.body.style.overflow='hidden';
    }else if(pane==='catalog'){
      catalogScroll=scroll.scrollTop;
      catalogButton=trigger;
    }
    fileRequest++;
    status.hidden=true;
    endGesture(false);
    closeDelete();
    pane=next;
    overlay.dataset.pane=pane;
    overlay.hidden=false;
    for(const panel of panels)panel.hidden=panel.dataset.pePane!==pane;
    const nested=['transfer','remove'].includes(pane)||(pane==='editor'&&!!current.id);
    $('pe-back').hidden=!nested;
    $('pe-close').hidden=nested;
    $('pe-title').textContent=title;
    scroll.scrollTop=0;
    $('pe-title').focus({preventScroll:true});
  }
  function close(){
    if(!pane)return;
    fileRequest++;
    endGesture(false);
    closeDelete();
    weekDock.cancel();
    overlay.hidden=true;
    document.body.style.overflow=previousOverflow;
    pane='';
    schedule=removal=transfer=current=null;
    catalogButton=null;
    opener?.focus?.({preventScroll:true});
    opener=null;
  }
  function back(discard=false){
    if(!discard&&((current&&drafts.has(current.id))||weekChanged())&&!confirm('放弃尚未保存的修改？'))return;
    const toCatalog=!$('pe-back').hidden;
    if(current)drafts.delete(current.id);
    current=removal=transfer=null;
    if(!toCatalog)return close();
    const prior=catalogButton;
    show('catalog','训练模板库');
    renderCatalog();
    scroll.scrollTop=catalogScroll;
    const target=typeof prior==='string'
      ?Array.from($('pe-templates').querySelectorAll('button')).find(b=>b.dataset.editTemplate===prior)
      :prior;
    if(target?.isConnected)target.focus({preventScroll:true});
  }
  function moduleLabels(modules){
    // Old libraries can contain independent templates with identical display names.
    const counts=new Map(),labels=new Map(),used=new Set();
    for(const {name} of modules.values())counts.set(name,(counts.get(name)||0)+1);
    for(const {id,name} of modules.values()){
      let label=name,i=0;
      if(counts.get(name)>1){
        do{label=name+'（'+(++i)+'）';}while(used.has(label)||counts.has(label));
      }
      labels.set(id,label);used.add(label);
    }
    return labels;
  }
  function renderCatalog(){
    const {modules}=trainingTemplateCatalog(),labels=moduleLabels(modules);
    $('pe-templates').innerHTML=Array.from(modules.values(),m=>`<div class="wo-item">
      <strong>${esc(labels.get(m.id))}</strong>
      <button type="button" class="btn-outline wo-small" data-edit-template="${esc(m.id)}" aria-label="编辑 ${esc(labels.get(m.id))}">编辑</button>
      <button type="button" class="btn-danger wo-small" data-delete-template="${esc(m.id)}" aria-label="删除 ${esc(labels.get(m.id))}">删除</button>
    </div>`).join('')||'<p class="te-note">暂无模板，可返回计划页新建。</p>';
    $('exportPlanTemplateBtn').disabled=!modules.size;
  }
  function openTemplates(){
    if(pane)return;
    show('catalog','训练模板库',$('planTemplateCollapseBtn'));
    renderCatalog();
  }
  function newTemplate(){
    if(pane)return;
    loadEditor(null);
  }
  function editTemplate(id){
    if(!pane)openTemplates();
    if(pane!=='catalog')return;
    const module=trainingTemplateCatalog().modules.get(id);
    if(!module){renderCatalog();flash('此模板已删除',true);return;}
    loadEditor(module);
  }
  function loadEditor(module,reloading=false){
    const id=module?.id||'';
    current=drafts.get(id)||(module?{id,signature:trainingTemplateSignature(module),name:module.name,focus:module.focus,protein:module.protein,
      rows:trainingTemplateRows(module).map(cardModel)}:{id,name:'',focus:'',protein:'',rows:[]});
    if(!reloading)show('editor',module?'编辑训练模板':'新建训练模板',module?id:$('planTemplateCreateBtn'));
    $('savePlanDayBtn').textContent=module?'保存模板':'创建模板';
    $('planModuleNameEdit').value=current.name;
    $('planModuleNameEdit').setCustomValidity('');
    $('planFocusEdit').value=current.focus||'';
    $('planProteinEdit').value=current.protein||'';
    render();
  }
  function doseControls(row){
    if(!row.action)return '';
    return `<div class="pe-dose" data-part="0">
      <label class="pe-sets"><span>组数</span><input type="number" inputmode="numeric" required min="1" max="100" step="1" value="${esc(row.groups)}"></label>
      <label class="pe-reps"><span>${row.perSide?'每侧数量':'每组数量'}（${row.unit}）</span><input type="text" value="${esc(row.quantity)}" placeholder="未设" autocomplete="off"></label>
      <div class="pe-equipment"><span>器材</span><button type="button" class="btn-outline pe-gear"></button></div>
    </div>`;
  }
  function renderEquipment(row,model){
    const button=row.querySelector('.pe-gear');
    if(!button)return;
    const ui=window.TrainingEnhancements,action=model.action,profile=W.recordProfile(action);
    const count=Number(model.groups);
    const enabled=Number.isInteger(count)&&count>0&&count<=100&&profile&&ui?.planEquipment;
    button.disabled=!enabled;
    if(!profile){
      button.textContent='不适用';
      button.setAttribute('aria-label',model.name+' 无需器材');
      return;
    }
    const values=enabled?Array.from({length:count},(_,i)=>model.sets[i]||null):[];
    const summary=W.presetSummary(values,profile,ui.personalStock()),configured=values.some(Boolean);
    const label=summary==='器材需重选'?'重新选择':'预设器材';
    button.classList.toggle('pe-set',configured);
    button.innerHTML=`<span>${label}</span>${icon(configured&&label==='预设器材'?'check':'next',14)}`;
    button.setAttribute('aria-label',model.name+' 预设器材 '+summary);
    button.title=summary;
    button.onclick=()=>ui.planEquipment({action,values,onSave(sets){
      const i=current?.rows.indexOf(model)??-1;
      if(i<0)throw Error('模板已变化，请重新打开器材设置');
      model.sets=sets;
      dirty();renderEquipment($('pe-rows').children[i],model);
    }});
  }
  function checkDose(box){
    const sets=box.querySelector('.pe-sets input'),qty=box.querySelector('.pe-reps input');
    const value=qty.value.trim().replace(/\s/g,'').replace(/[—~～至-]/g,'–').replace(/／/g,'/');
    const timed=/秒|分钟/.test(box.querySelector('.pe-reps span').textContent);
    const numbers=value.split(/[–/]/).map(Number);
    const valid=/^\d+(?:\.\d+)?(?:–\d+(?:\.\d+)?|(?:\/\d+)+)?$/.test(value)
      &&numbers.every(n=>n>0&&Number.isFinite(n)&&(timed||Number.isSafeInteger(n)))&&(!value.includes('–')||numbers[1]>=numbers[0]);
    qty.setCustomValidity(value&&!valid?'请填正数、从小到大的区间或逐组数量，次数需为整数':value.includes('/')&&numbers.length!==Number(sets.value)?'逐组数量需与组数一致':'');
    return {value,valid:!value||valid};
  }
  function editDose(input){
    const box=input.closest('.pe-dose'),node=box.closest('.pe-row'),row=current.rows[Number(node.dataset.row)];
    const sets=box.querySelector('.pe-sets input'),qty=box.querySelector('.pe-reps input');
    row.groups=sets.value;row.quantity=qty.value;
    dirty();
    const {value,valid}=checkDose(box);
    renderEquipment(node,row);
    if(!sets.validity.valid||!valid||!qty.validity.valid)return;
    // Rebuild from the untouched prescription so editing a count never drops
    // a time unit, side, body-part cue, or an imported note.
    let text=row.original;
    if(+row.groups!==(row.dose.groups??1))text=C.setPlanField(text,'sets',row.groups);
    if(value!==row.dose.amount){
      if(!row.dose.amount&&value){
        if(!C.planDose(text).group)text=C.setPlanField(text,'sets',row.groups);
        const i=C.planDose(text).after;
        text=text.slice(0,i)+' × '+(row.perSide?'每侧':'')+value+row.unit+text.slice(i);
      }else text=C.setPlanField(text,'amount',value);
    }
    row.text=text;
  }
  function render(){
    const host=$('visualPlanEditor');if(!host||!current)return;
    if(gesture?.list===$('pe-rows'))endGesture(false);
    closeDelete();
    host.innerHTML=`<p class="help pe-help">每组可填固定值（12）、区间（8–12）或逐组数量（12/10/8）。</p>
      <ol id="pe-rows" class="pe-rows">${current.rows.map(row=>`<li class="pe-row">
        <div class="pe-line">
          <div class="pe-index"></div>
          <button class="btn-outline pe-edit" type="button"><span>${esc(row.name)}</span>${icon('edit',19)}</button>
          ${grip('aria-expanded="false"','训练项目')}
          ${doseControls(row)}
        </div>
        <button type="button" class="pe-remove" hidden><svg aria-hidden="true" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 6.5h17M9 6.5v-2a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M5.5 6.5l.9 12.2a2 2 0 0 0 2 1.8h7.2a2 2 0 0 0 2-1.8l.9-12.2M10 10v7M14 10v7"/></svg></button>
      </li>`).join('')}</ol>
      ${current.rows.length?'':'<p class="softbox">暂无动作，可保存为休息日。</p>'}
      <button type="button" class="btn-outline full" id="pe-add">${icon('plus',20)}添加训练动作</button>`;
    numberItems();
    $('pe-add').onclick=()=>openLibrary();
    $('pe-rows').oninput=e=>{if(e.target.matches('.pe-dose input'))editDose(e.target);};
  }
  function numberItems(){
    Array.from($('pe-rows').children).forEach((row,i)=>{
      const model=current.rows[i],handle=row.querySelector('.pe-grip'),edit=row.querySelector('.pe-edit');
      const name='项目 '+(i+1);
      row.dataset.row=handle.dataset.itemDrag=String(i);
      row.querySelector('.pe-index').textContent=name+(model.category?' · '+model.category:'');
      edit.setAttribute('aria-label','修改动作 '+model.name);
      edit.dataset.edit=String(i);
      edit.onclick=()=>openLibrary(model);
      const box=row.querySelector('.pe-dose');
      if(box){
        const sets=box.querySelector('.pe-sets input'),qty=box.querySelector('.pe-reps input');
        sets.dataset.sets=qty.dataset.reps=String(i);
        sets.setAttribute('aria-label',name+' 组数');
        qty.setAttribute('aria-label',name+' '+box.querySelector('.pe-reps span').textContent);
        checkDose(box);
        renderEquipment(row,model);
      }
      handle.setAttribute('aria-label','拖动'+name+'调整顺序，向左滑动显示删除');
      const remove=row.querySelector('.pe-remove');
      remove.dataset.remove=String(i);
      remove.setAttribute('aria-label','删除'+name);
    });
  }
  function moveItem(from,to){
    const list=$('pe-rows'),row=list.children[from],target=list.children[to];
    const [item]=current.rows.splice(from,1);
    current.rows.splice(to,0,item);
    // Move the actual controls so typed values, validation and the row origin stay together.
    list.insertBefore(row,to<from?target:target.nextElementSibling);
    numberItems();dirty();
  }
  // A swipe only exposes the button. Removing an exercise is always a separate
  // action on the current draft, even after a full-width swipe.
  const revealWidth=62;
  let revealed=null;
  function closeDelete(){
    if(!revealed)return;
    revealed.style.removeProperty('--slide');
    revealed.querySelector('.pe-remove').hidden=true;
    revealed.querySelector('.pe-grip').setAttribute('aria-expanded','false');
    revealed=null;
  }
  function showDelete(row){
    if(revealed!==row)closeDelete();
    revealed=row;
    row.querySelector('.pe-remove').hidden=false;
    row.querySelector('.pe-grip').setAttribute('aria-expanded','true');
    row.style.setProperty('--slide',-revealWidth+'px');
  }
  document.addEventListener('pointerdown',e=>{
    if(revealed&&!revealed.contains(e.target))closeDelete();
  },true);
  $('visualPlanEditor').addEventListener('click',e=>{
    const button=e.target.closest('.pe-remove');
    if(!button||button.hidden||gesture||button.closest('.pe-row')!==revealed)return;
    const row=revealed,i=Number(button.dataset.remove);
    closeDelete();
    current.rows.splice(i,1);
    row.remove();dirty();
    if(!current.rows.length)render();
    else{
      numberItems();
      if(e.detail===0)$('pe-rows').children[Math.min(i,current.rows.length-1)].querySelector('.pe-grip').focus();
    }
  });
  function openLibrary(replacing=null){
    const ui=window.TrainingEnhancements,target=current;
    const title=replacing?'修改训练动作':'添加训练动作';
    const body=`<div class="pe-picker">
      <div class="pe-filters">
        <label>肌肉分布<select id="pe-muscle"><option value="">全部肌群</option>${Object.entries(C.REGIONS).map(([key,name])=>`<option value="${esc(key)}">${esc(name)}</option>`).join('')}</select></label>
        <label>搜索动作<input id="pe-search" type="search" placeholder="动作、别名或器材" autocomplete="off"></label>
      </div>
      <p id="pe-result-count" role="status"></p>
      <div id="pe-results" class="pe-results"></div>
    </div>`;
    if(!ui.planLibrary(title,body))return;
    const list=$('pe-results'),search=$('pe-search'),muscle=$('pe-muscle');
    const entries=library().map(a=>{
      const equipment=C.list(a.equipment).map(k=>W.item(k)?.name||(k==='bodyweight'?'自重':k));
      const names=[a.displayName,a.englishName,...C.list(a.aliases),...C.list(a.equipment),...equipment];
      return {a,search:names.join(' ').toLowerCase(),primary:C.list(a.primaryMuscles),secondary:C.list(a.secondaryMuscles)};
    });
    const assigned=new Set(current.rows.map(row=>row.exerciseKey));
    function renderLibrary(){
      const region=muscle.value,q=search.value.trim().toLowerCase();
      const found=entries.filter(entry=>(!region||entry.primary.includes(region)||entry.secondary.includes(region))&&
        (isStreetSkillLibraryMatch(entry.a,q)||entry.search.includes(q)));
      $('pe-result-count').textContent=found.length?`${found.length} 个动作`:'没有匹配的动作';
      list.innerHTML=found.map(({a,primary,secondary})=>{
        const inPlan=assigned.has(a.exerciseKey);
        const currentAction=replacing?.exerciseKey===a.exerciseKey;
        const label=currentAction?'当前动作':replacing?'替换':inPlan?'再添加':'添加';
        const muscles=primary.map(k=>C.REGIONS[k]||k).join('、')||'未标注';
        return `<div class="pe-result"><div><b>${esc(a.displayName)}</b><small>主要肌群 · ${esc(muscles)}${region&&secondary.includes(region)?' · 辅助参与':''}</small></div>
          <button type="button" class="btn-outline wo-small" data-add-exercise="${esc(a.exerciseKey)}" aria-label="${label}${esc(a.displayName)}" ${currentAction?'disabled':''}>${label}</button></div>`;
      }).join('');
      list.scrollTop=0;
    }
    search.oninput=muscle.onchange=renderLibrary;
    list.onclick=event=>{
      const button=event.target.closest('[data-add-exercise]');
      if(!button||button.disabled||target!==current)return;
      const action=library().find(a=>a.exerciseKey===button.dataset.addExercise);
      const i=replacing?current.rows.indexOf(replacing):current.rows.length;
      if(!action||i<0)return;
      capture();
      const timed=action.recordingMode==='time',side=action.laterality==='unilateral';
      const compatible=replacing?.action&&timed===(replacing.unit!=='次');
      const groups=replacing?.action&&Number(replacing.groups)>0?replacing.groups:'3';
      const quantity=compatible?replacing.quantity:timed?'30':'8–12',unit=compatible?replacing.unit:timed?'秒':'次';
      const prefix=replacing?.category?replacing.category+'：':'';
      const text=prefix+action.displayName+' '+groups+'组'+(quantity?' × '+(side?'每侧':'')+quantity+unit:'');
      const profile=W.recordProfile(action);
      const sets=profile?W.usablePresets(replacing?.sets||[],profile,ui.personalStock()):[];
      const model=cardModel({origin:-1,partIndex:0,text,exerciseKey:action.exerciseKey,action,sets});
      current.rows.splice(i,replacing?1:0,model);
      dirty();ui.closePlanLibrary();render();
      const card=$('pe-rows').children[i];
      card.querySelector('.pe-edit').focus({preventScroll:true});
      card.scrollIntoView({block:'nearest'});
    };
    renderLibrary();
  }
  function save(){
    if(!current)return;
    capture();
    const name=$('planModuleNameEdit');
    name.setCustomValidity(current.name.trim()?'':'请填写模板名称');
    const invalid=$('planTemplateBody').querySelector('input:invalid');
    if(invalid){invalid.reportValidity();return;}
    try{
      const id=current.id;
      if(id)saveTrainingTemplate(id,current,current.signature);
      else createTrainingTemplate(current);
      back(true);
      renderPlan();updateSummary();
      flash(id?'模板已保存':'模板已创建，可在本周训练顺序中选用');
    }catch(error){flash('未保存，'+error.message,true);}
  }
  function commitWeeklyChange(action){
    action();renderPlan();updateSummary();
  }
  // Give explicit replacements for every current and default reference.
  function removeTemplate(id){
    const {modules,week,order}=trainingTemplateCatalog(),module=modules.get(id);
    if(!module){renderCatalog();flash('此模板已删除',true);return;}
    const days=getPlanDays();
    const uses=(label,ids)=>{
      const names=days.filter((_,i)=>ids[i]===id).map(d=>d.day);
      return names.length?`<p><b>${label}</b>　${esc(names.join('、'))}</p>`:'';
    };
    const references=uses('本周安排',week)+uses('每周默认',order);
    const labels=moduleLabels(modules);
    const options=Array.from(modules.values()).filter(m=>m.id!==id)
      .map(m=>`<option value="${esc(m.id)}">${esc(labels.get(m.id))}</option>`).join('');
    removal={id,signature:trainingTemplateSignature(module),schedule:trainingScheduleSignature()};
    show('remove','删除训练模板',id);
    $('pe-delete-detail').innerHTML=`<p>确定删除「${esc(labels.get(id))}」吗？</p>
      ${references?`<div class="wo-list">${references}</div>
        ${options?`<label class="label" for="pe-replacement">选择替代模板</label>
          <select id="pe-replacement" required><option value="">请选择</option>${options}</select>`
          :'<p>请先新建一个模板，再替换上述安排。</p>'}`:''}
      <p class="te-note">已完成的训练记录会保留在原日期。</p>`;
    const select=$('pe-replacement');
    $('pe-delete').disabled=!!references;
    if(select)select.onchange=()=>{$('pe-delete').disabled=!select.value;};
  }
  function confirmDelete(){
    if(!removal)return;
    try{
      const {id,signature,schedule}=removal;
      if(schedule!==trainingScheduleSignature())throw Error('训练顺序已变化，请返回目录重新核对');
      deleteTrainingTemplate(id,$('pe-replacement')?.value||'',signature);
      drafts.delete(id);
      back(true);
      renderPlan();updateSummary();flash('模板已删除');
    }catch(e){flash(e.message,true);}
  }
  function showTransfer(preview=null){
    const modules=trainingTemplateCatalog().modules,labelsById=moduleLabels(modules);
    const items=preview?.items||Array.from(modules.values(),module=>({module}));
    const importing=!!preview;
    transfer={items,preview};
    show('transfer',importing?'导入训练模板':'导出训练模板',$(importing?'importPlanTemplateBtn':'exportPlanTemplateBtn'));
    $('pe-transfer-note').textContent=importing?'仅导入模板，跳过相同内容。每周顺序保持不变。':'仅导出所选模板，不含每周顺序和训练记录。';
    $('pe-transfer').textContent=importing?'导入所选模板':'导出所选模板';
    $('pe-policy-row').hidden=!items.some(item=>item.status==='conflict');
    $('pe-policy').value='keep';
    const labels={new:'新增',duplicate:'已有相同内容',conflict:'同名，内容不同'};
    $('pe-transfer-list').innerHTML=items.map(({module,status},i)=>`<label class="wo-item">
      <input type="checkbox" value="${i}" ${status==='duplicate'?'disabled':importing?'checked':''}>
      <div><strong>${esc(importing?module.name:labelsById.get(module.id))}</strong><small>${module.items.length?module.items.length+' 个项目':'休息'}${status?' · '+labels[status]:''}</small></div>
    </label>`).join('');
    updateSelection();
  }
  function updateSelection(){
    const choices=Array.from($('pe-transfer-list').querySelectorAll('input:enabled'));
    const indices=choices.filter(c=>c.checked).map(c=>Number(c.value));
    $('pe-selected-count').textContent=`已选择 ${indices.length} / ${transfer.items.length} 个`;
    $('pe-select-all').disabled=!choices.length;
    $('pe-select-all').textContent=choices.length&&choices.length===indices.length?'取消全选':'全选';
    $('pe-transfer').disabled=!indices.length;
    return indices;
  }
  async function readTemplates(){
    const file=$('planTemplateFile').files?.[0],request=++fileRequest;
    $('planTemplateFile').value='';
    if(!file||pane!=='catalog')return;
    try{
      const text=await file.text();
      if(request!==fileRequest)return;
      showTransfer(previewTrainingTemplates(text));
    }catch(e){if(request===fileRequest)flash('无法导入，'+e.message,true);}
  }
  function submitTransfer(){
    if(!transfer)return;
    const {items,preview}=transfer,indices=updateSelection();
    if(!indices.length)return;
    try{
      if(!preview){
        exportTrainingTemplates(indices.map(i=>items[i].module.id));
        back(true);
        return;
      }
      const policy=$('pe-policy').value;
      const overwrite=indices.filter(i=>items[i].status==='conflict');
      if(policy==='overwrite'&&overwrite.length){
        const names=overwrite.map(i=>items[i].module.name);
        if(!confirm(`确认覆盖本地同名模板「${names.join('」「')}」？已使用这些模板的安排也会更新。`))return;
      }
      const {added,updated,skipped}=importTrainingTemplates(preview,indices,policy);
      back(true);
      renderPlan();updateSummary();
      flash(`新增 ${added} 个，更新 ${updated} 个${skipped?'，跳过 '+skipped+' 个':''}`);
    }catch(e){flash(e.message,true);}
  }
  const bars='<svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 7h18M3 12h18M3 17h18"/></svg>';
  function grip(attr,name){
    return `<button type="button" class="pe-grip" ${attr} aria-label="拖动${esc(name)}调整顺序" aria-keyshortcuts="ArrowUp ArrowDown Home End" title="拖动排序，或用上下方向键移动">${bars}</button>`;
  }

  // The labels for Monday through Sunday stay fixed. Only the training content
  // moves between slots. In the daily editor the entire exercise moves.
  let gesture=null;
  function beginSort(p){
    const rows=Array.from(p.list.children);
    p.parts=rows.map(row=>row.querySelector('.pe-week-content')||row);
    p.boxes=rows.map(row=>row.getBoundingClientRect());
    p.scroll=scroll.scrollTop;
    const bounds=scroll.getBoundingClientRect();
    p.top=bounds.top;
    p.bottom=bounds.bottom;
    p.list.classList.add('pe-sorting');
    p.parts[p.from].classList.add('pe-dragging');
  }
  function positionSort(p){
    const {from,boxes,parts}=p,src=boxes[from],last=boxes.length-1;
    const dy=Math.max(boxes[0].top-src.top,Math.min(boxes[last].bottom-src.bottom,p.y-p.startY+scroll.scrollTop-p.scroll));
    const edge=dy<0?src.top+dy:src.bottom+dy;
    let to=from;
    if(dy>0)while(to<last&&edge>=boxes[to+1].top+boxes[to+1].height/2)to++;
    if(dy<0)while(to>0&&edge<=boxes[to-1].top+boxes[to-1].height/2)to--;
    parts[from].style.transform=`translate3d(0,${dy}px,0)`;
    if(to!==p.to){
      const gap=boxes[1].top-boxes[0].bottom;
      parts.forEach((item,i)=>{
        if(i===from)return;
        const offset=i>from&&i<=to?-1:i<from&&i>=to?1:0;
        item.style.transform=offset?`translate3d(0,${offset*(src.height+gap)}px,0)`:'';
      });
      p.to=to;
    }
    if(!p.frame)p.frame=requestAnimationFrame(()=>scrollSort(p));
  }
  function scrollSort(p){
    p.frame=0;
    if(gesture!==p)return;
    const distance=p.y<p.top+55?p.y-p.top-55:Math.max(0,p.y-p.bottom+55);
    if(!distance)return;
    // The sticky actions and title frame the scrollable sheet body.
    const prev=scroll.scrollTop,shift=p.scroll-prev;
    const available=distance<0?p.top+8-p.boxes[0].top-shift:p.boxes.at(-1).bottom+shift-p.bottom+8;
    if(available<1)return;
    const step=Math.min(available,16,Math.max(2,Math.abs(distance)*.24));
    scroll.scrollBy({top:Math.sign(distance)*step,behavior:'instant'});
    if(scroll.scrollTop!==prev)positionSort(p);
  }
  function endGesture(commit){
    const p=gesture;if(!p)return;
    gesture=null;
    p.listeners.abort();
    if(p.row.hasPointerCapture(p.id))p.row.releasePointerCapture(p.id);
    if(p.kind==='swipe'){
      p.row.classList.remove('pe-swiping');
      if(commit?p.distance>=revealWidth/2:p.open)showDelete(p.row);
      else{
        p.row.style.removeProperty('--slide');
        p.row.querySelector('.pe-remove').hidden=true;
        closeDelete();
      }
    }else if(!p.kind&&p.open&&commit)closeDelete();
    if(p.kind==='sort'){
      cancelAnimationFrame(p.frame);
      p.list.classList.remove('pe-sorting');
      p.parts.forEach(part=>{part.style.removeProperty('transform');part.classList.remove('pe-dragging');});
      if(commit&&p.row.isConnected&&p.to!==p.from)p.move(p.from,p.to);
    }
  }
  function trackGesture(e){
    const p=gesture;if(!p||e.pointerId!==p.id)return;
    if(!p.row.isConnected)return endGesture(false);
    const dx=e.clientX-p.startX,dy=e.clientY-p.startY;
    if(!p.kind){
      if(Math.max(Math.abs(dx),Math.abs(dy))<5)return;
      if(p.editable&&Math.abs(dx)>Math.abs(dy)&&(dx<0||p.open)){
        p.kind='swipe';
        p.row.classList.add('pe-swiping');
        p.row.querySelector('.pe-remove').hidden=false;
      }else if(p.handle&&Math.abs(dy)>=Math.abs(dx)&&p.list.children.length>1){
        closeDelete();
        p.kind='sort';
        beginSort(p);
      }else return endGesture(false);
      p.row.setPointerCapture(p.id);
    }
    if(e.cancelable)e.preventDefault();
    if(p.kind==='swipe'){
      p.distance=Math.max(0,Math.min(revealWidth,(p.open?revealWidth:0)-dx));
      p.row.style.setProperty('--slide',-p.distance+'px');
    }else{
      p.y=e.clientY;positionSort(p);
    }
  }
  function bindOrder(root,move){
    root.addEventListener('touchmove',e=>{
      if(gesture?.kind&&e.cancelable)e.preventDefault();
    },{passive:false});
    root.addEventListener('pointerdown',e=>{
      if(gesture||!e.isPrimary||e.button!==0)return;
      const row=e.target.closest('.pe-week-row,.pe-row'),handle=e.target.closest('.pe-grip');
      if(!row||e.target.closest('.pe-remove'))return;
      const editable=row.classList.contains('pe-row');
      if(!handle&&!editable)return;
      if(handle)e.preventDefault();
      const list=row.parentElement,from=Array.prototype.indexOf.call(list.children,row);
      const listeners=new AbortController(),options={signal:listeners.signal};
      gesture={id:e.pointerId,row,list,handle,move,from,to:from,startX:e.clientX,startY:e.clientY,listeners,editable,open:revealed===row};
      window.addEventListener('pointermove',trackGesture,options);
      window.addEventListener('pointerup',event=>{if(event.pointerId===e.pointerId)endGesture(true);},options);
      const cancel=event=>{if(event.pointerId===e.pointerId)endGesture(false);};
      window.addEventListener('pointercancel',cancel,options);
      // Touch transfers its implicit capture from the button to the row.
      row.addEventListener('lostpointercapture',event=>{if(event.target===row)cancel(event);},options);
      window.addEventListener('blur',()=>endGesture(false),options);
    });
    root.addEventListener('keydown',e=>{
      if(e.key==='Escape'&&(gesture||revealed)){
        e.preventDefault();
        endGesture(false);
        revealed?.querySelector('.pe-grip').focus({preventScroll:true});
        closeDelete();return;
      }
      const handle=e.target.closest('.pe-grip');if(!handle||gesture)return;
      const row=handle.closest('.pe-week-row,.pe-row'),list=row.parentElement;
      if(row.classList.contains('pe-row')&&['Delete','ArrowLeft','Enter',' '].includes(e.key)){
        e.preventDefault();
        showDelete(row);
        row.querySelector('.pe-remove').focus({preventScroll:true});
        return;
      }
      const from=Array.prototype.indexOf.call(list.children,row);
      const to={ArrowUp:from-1,ArrowDown:from+1,Home:0,End:list.children.length-1}[e.key];
      if(to==null)return;
      e.preventDefault();
      if(to===from||!list.children[to])return;
      closeDelete();move(from,to);
      list.children[to]?.querySelector('.pe-grip').focus();
    });
  }
  function weekChanged(){
    return schedule?.ids.some((id,i)=>id!==schedule.initial[i])||false;
  }
  function openSchedule(){
    if(pane)return;
    show('week','本周训练顺序',$('weeklyScheduleCollapseBtn'));
    loadSchedule('week');
  }
  const weekDock=createLiquidDock($('pe-week-nav'),'.view-tab',button=>{
    const scope=button.dataset.scope;
    if(!schedule||schedule.scope===scope)return weekDock.sync({animate:true});
    if(weekChanged()&&!confirm('切换后会放弃当前未保存的顺序，继续切换吗？'))return weekDock.sync({animate:true});
    loadSchedule(scope,true);
  },{allowVerticalScroll:true});
  function loadSchedule(scope,animate=false){
    const {modules,weekSlots:week,order,bindings}=trainingTemplateCatalog(),days=getPlanDays();
    const initial=scope==='week'?week:order;
    const labels=moduleLabels(modules);
    if(scope==='week')week.forEach((id,i)=>{
      const day=days[i];
      if(!labels.has(id))labels.set(id,(labels.get(bindings[i].id)||day.moduleName||day.focus||day.day)+'（本周调整）');
    });
    schedule={scope,initial,ids:initial.slice(),labels,days,signature:trainingScheduleSignature()};
    for(const tab of $('pe-week-nav').querySelectorAll('.view-tab')){
      const active=tab.dataset.scope===scope;
      tab.classList.toggle('active',active);
      tab.setAttribute('aria-pressed',String(active));
    }
    $('pe-week-note').textContent=scope==='week'?'仅调整本周，已完成的训练留在原日期。':'从下周起生效，不改变本周安排。';
    weekDock.sync({animate});
    renderWeeklySchedule();
    scroll.scrollTop=0;
  }
  function moveWeekDay(from,to){
    if(from===to||to<0||to>=schedule.ids.length)return;
    const [source]=schedule.ids.splice(from,1);
    schedule.ids.splice(to,0,source);
    renderWeeklySchedule();
  }
  function renderWeeklySchedule(){
    const root=$('weeklyScheduleList'),{scope,ids,labels,days}=schedule;
    if(gesture?.list===root)endGesture(false);
    const options=[];
    for(const [id,label] of labels){
      const slots=[];
      ids.forEach((assigned,i)=>{if(id===assigned)slots.push(i);});
      if(!slots.length)slots.push(-1);
      for(const slot of slots)options.push({id,slot,label:slots.length===1?label:`${label} · ${days[slot].day}`});
    }
    root.innerHTML=days.map((d,i)=>`<div class="pe-week-row" data-week-index="${i}">
      <div class="pe-week-day"><b>${esc(d.day)}</b>${scope==='week'?`<small>${esc(getDateForPlanDayInCurrentWeek(d.day,i).slice(5))}</small>`:''}</div>
      <div class="pe-week-content">
        <select data-week-module="${i}" aria-label="${esc(d.day)}训练模板">
          ${options.map(({id,slot,label})=>`<option value="${esc(id)}" ${i===slot?'selected':''}>${esc(label)}</option>`).join('')}
        </select>
        ${grip(`data-week-drag="${i}"`,d.day+'训练安排')}
      </div>
    </div>`).join('');
    root.querySelectorAll('[data-week-module]').forEach((el,i)=>el.onchange=()=>{
      const selected=options[el.selectedIndex];
      if(!selected||selected.slot===i)return;
      // Selecting a scheduled template swaps two dates. Unassigned templates replace just this date.
      if(selected.slot>=0)ids[selected.slot]=ids[i];
      ids[i]=selected.id;
      renderWeeklySchedule();
      root.children[i].querySelector('select').focus({preventScroll:true});
    });
    $('pe-save-week').disabled=!weekChanged();
  }
  async function saveSchedule(){
    if(!weekChanged()||overlay.inert)return;
    const draft=schedule,{scope,ids,signature}=draft,button=$('pe-save-week');
    endGesture(false);
    overlay.inert=true;
    button.textContent='正在保存…';
    try{
      await saveTrainingScheduleWithBackup(scope,ids.slice(),signature);
    }catch(e){
      if(schedule===draft)flash(isStorageQuotaError(e)?
        '本机存储空间不足，顺序未保存。请先导出所有记录，保留本站数据。':'未保存，'+e.message,true);
      return;
    }finally{
      overlay.inert=false;
      button.textContent='保存顺序';
    }
    if(schedule!==draft)return;
    try{
      close();
      renderPlan();updateSummary();
      if(cloudMarkerFailed)flash('顺序已在本机保存，云同步已暂停。请先导出所有记录。',true);
      else flash(scope==='week'?'本周顺序已保存':'默认顺序已保存，下周起生效');
    }catch(e){flash('顺序已保存，页面刷新失败，请重新打开。',true);}
  }
  function refresh(){
    if(pane==='catalog')renderCatalog();
    if(pane==='week'&&!weekChanged()&&schedule.signature!==trainingScheduleSignature())loadSchedule(schedule.scope);
    if(pane==='editor'&&current&&!drafts.has(current.id)){
      if(current.id){
        const module=trainingTemplateCatalog().modules.get(current.id);
        if(!module){back(true);flash('此模板已删除',true);return;}
        if(current.signature!==trainingTemplateSignature(module)){
          loadEditor(module,true);
          return;
        }
      }
      const rows=$('pe-rows');
      current.rows.forEach((row,i)=>renderEquipment(rows.children[i],row));
    }
  }
  function accountChanged(clear=false){
    close();
    if(clear)draftsByAccount.clear();
    drafts=draftsByAccount.get(cloudAccount)||new Map();
    draftsByAccount.set(cloudAccount,drafts);
    status.hidden=true;status.textContent='';
    for(const id of ['pe-templates','pe-delete-detail','pe-transfer-list','visualPlanEditor','weeklyScheduleList'])$(id).replaceChildren();
    fields.forEach(id=>{$(id).value='';});
  }
  window.PlanEditor={save,refresh,accountChanged,openTemplates,openSchedule,newTemplate,editTemplate,
    hasAnyDraft:()=>weekChanged()||drafts.size>0,
    hasDraft(index){
      if(weekChanged())return true;
      if(!drafts.size)return false;
      const {week,order}=trainingTemplateCatalog();
      return drafts.has(week[index])||drafts.has(order[index]);
    },
    applyWeekOrder:order=>commitWeeklyChange(()=>applyWeeklyDayOrder(order,{source:"coach_week_order"}))
  };
  bindOrder($('weeklyScheduleList'),moveWeekDay);
  bindOrder($('visualPlanEditor'),moveItem);
  fields.forEach(id=>$(id).addEventListener('input',dirty));
  $('weeklyScheduleCollapseBtn').onclick=openSchedule;
  $('planTemplateCollapseBtn').onclick=openTemplates;
  $('planTemplateCreateBtn').onclick=newTemplate;
  $('pe-templates').onclick=e=>{
    const button=e.target.closest('button');
    if(button?.dataset.editTemplate)editTemplate(button.dataset.editTemplate);
    if(button?.dataset.deleteTemplate)removeTemplate(button.dataset.deleteTemplate);
  };
  $('coachPlanStart').addEventListener('click',close,true);
  $('pe-close').onclick=$('pe-back').onclick=()=>back();
  $('pe-discard').onclick=$('pe-cancel-week').onclick=$('pe-cancel-delete').onclick=()=>back(true);
  $('savePlanDayBtn').onclick=save;
  $('pe-save-week').onclick=saveSchedule;
  $('pe-delete').onclick=confirmDelete;
  $('exportPlanTemplateBtn').onclick=()=>showTransfer();
  $('importPlanTemplateBtn').onclick=()=>$('planTemplateFile').click();
  $('planTemplateFile').onchange=readTemplates;
  $('pe-transfer').onclick=submitTransfer;
  $('pe-transfer-list').onchange=updateSelection;
  $('pe-select-all').onclick=()=>{
    const choices=Array.from($('pe-transfer-list').querySelectorAll('input:enabled'));
    const select=choices.some(c=>!c.checked);
    choices.forEach(c=>{c.checked=select;});
    updateSelection();
  };
  // The existing action and equipment pickers run in their own higher sheet.
  // Handle keyboard navigation only while this sheet owns focus.
  overlay.addEventListener('keydown',e=>{
    if(e.defaultPrevented||!$('te-overlay')?.hidden||$('timerDoneModal')?.style.display==='flex')return;
    if(e.key==='Escape'){e.preventDefault();back();return;}
    if(e.key!=='Tab')return;
    const controls=Array.from(overlay.querySelectorAll('button,input,select,textarea')).filter(c=>!c.disabled&&c.getClientRects().length);
    const first=controls[0],last=controls.at(-1);
    if(e.shiftKey&&(e.target===first||e.target===$('pe-title'))){
      e.preventDefault();last?.focus();
    }else if(!e.shiftKey&&(e.target===last||e.target===$('pe-title'))){
      e.preventDefault();first?.focus();
    }
  });
  window.addEventListener('beforeunload',e=>{
    if(weekChanged()||Array.from(draftsByAccount.values()).some(d=>d.size)){e.preventDefault();e.returnValue='';}
  });
})();
