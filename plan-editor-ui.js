/* Visual plan editor; retains the JSON import/export boundary. */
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
  const status=$('pe-status');
  document.body.append(status);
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
  function load(id){
    if(!$('weeklyScheduleBody')?.hidden)renderWeeklySchedule();
    if($('planTemplateBody').classList.contains('collapsed'))return;
    const {modules,week,order}=trainingTemplateCatalog();
    const key=[id,current?.id,week[activePlanDay],order[0]].find(k=>modules.has(k));
    if(!key)return;
    const module=modules.get(key);
    const selector=$('planModuleSelect');
    const options=Array.from(modules.values()),counts=new Map();
    selector.innerHTML=options.map(m=>{
      const occurrence=(counts.get(m.name)||0)+1;
      counts.set(m.name,occurrence);
      const label=options.some(other=>other!==m&&other.name===m.name)?`${m.name}（${occurrence}）`:m.name;
      return `<option value="${esc(m.id)}">${esc(label)}</option>`;
    }).join('');
    selector.value=key;
    current=drafts.get(key)||{id:key,signature:trainingTemplateSignature(module),name:module.name,focus:module.focus,protein:module.protein,
      rows:trainingTemplateRows(module).map(cardModel)};
    $('planModuleNameEdit').value=current.name;
    $('planModuleNameEdit').setCustomValidity('');
    $('planFocusEdit').value=current.focus;
    $('planProteinEdit').value=current.protein;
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
      const i=current.rows.indexOf(model);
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
      const found=entries.filter(entry=>(!region||entry.primary.includes(region)||entry.secondary.includes(region))&&entry.search.includes(q));
      $('pe-result-count').textContent=found.length?`${found.length} 个动作`:'没有匹配的动作';
      list.innerHTML=found.map(({a,primary,secondary})=>{
        const inPlan=assigned.has(a.exerciseKey);
        const label=replacing?.exerciseKey===a.exerciseKey?'当前动作':inPlan?'已添加':replacing?'替换':'添加';
        const muscles=primary.map(k=>C.REGIONS[k]||k).join('、')||'未标注';
        return `<div class="pe-result"><div><b>${esc(a.displayName)}</b><small>主要肌群 · ${esc(muscles)}${region&&secondary.includes(region)?' · 辅助参与':''}</small></div>
          <button type="button" class="btn-outline wo-small" data-add-exercise="${esc(a.exerciseKey)}" aria-label="${label}${esc(a.displayName)}" ${inPlan?'disabled':''}>${label}</button></div>`;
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
      saveTrainingTemplate(id,current,current.signature);
      drafts.delete(id);renderPlan();updateSummary();
      flash('计划已保存');
    }catch(error){flash('未保存，'+error.message,true);}
  }
  function commitWeeklyChange(action){
    action();renderPlan();updateSummary();
  }
  function finishWeeklyChange(action){
    try{commitWeeklyChange(action);}
    catch(error){alert('本周编排未保存：'+error.message);renderWeeklySchedule();}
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
    p.scroll=window.scrollY;
    p.bottom=Math.min(window.innerHeight,document.querySelector('.tabs').getBoundingClientRect().top);
    p.list.classList.add('pe-sorting');
    p.parts[p.from].classList.add('pe-dragging');
  }
  function positionSort(p){
    const {from,boxes,parts}=p,src=boxes[from],last=boxes.length-1;
    const dy=Math.max(boxes[0].top-src.top,Math.min(boxes[last].bottom-src.bottom,p.y-p.startY+window.scrollY-p.scroll));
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
    const distance=p.y<65?p.y-65:Math.max(0,p.y-p.bottom+55);
    if(!distance)return;
    // Keep scrolling until the edge row is clear of the fixed bottom bar.
    const prev=window.scrollY,shift=p.scroll-prev;
    const available=distance<0?8-p.boxes[0].top-shift:p.boxes.at(-1).bottom+shift-p.bottom+8;
    if(available<1)return;
    const step=Math.min(available,16,Math.max(2,Math.abs(distance)*.24));
    window.scrollBy({top:Math.sign(distance)*step,behavior:'instant'});
    if(window.scrollY!==prev)positionSort(p);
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
      if(e.key==='Escape'){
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
      list.children[to]?.querySelector('.pe-grip').focus({preventScroll:true});
    });
  }
  function moveWeekDay(from,to){
    if(from===to||to<0||to>=getPlanDays().length)return;
    const order=getPlanDays().map((_,i)=>i),[source]=order.splice(from,1);order.splice(to,0,source);
    finishWeeklyChange(()=>applyWeeklyDayOrder(order));
  }
  function renderWeeklySchedule(){
    const root=$('weeklyScheduleList');if(!root)return;
    const days=getPlanDays(),{slots}=weeklyModuleChoices(days);
    function optionsFor(index){
      return slots.map(slot=>{
        const repeated=slots.some(other=>other.index!==slot.index && other.label===slot.label);
        const label=repeated ? `${slot.day} · ${slot.label}` : slot.label;
        return `<option value="${slot.index}" ${index===slot.index?"selected":""}>${esc(label)}</option>`;
      }).join("");
    }
    if(gesture?.list===root)endGesture(false);
    root.innerHTML=days.map((d,i)=>`<div class="pe-week-row" data-week-index="${i}">
      <div class="pe-week-day"><b>${esc(d.day)}</b><small>${esc(getDateForPlanDayInCurrentWeek(d.day,i).slice(5))}</small></div>
      <div class="pe-week-content">
        <select data-week-module="${i}" aria-label="${esc(d.day)}训练模块">
          ${optionsFor(i)}
        </select>
        ${grip(`data-week-drag="${i}"`,d.day+'训练安排')}
      </div>
    </div>`).join('');
    root.querySelectorAll('[data-week-module]').forEach(el=>el.onchange=()=>{
      const slot=slots[el.value];
      if(!slot)return renderWeeklySchedule();
      finishWeeklyChange(()=>changeScheduledTrainingModule(Number(el.dataset.weekModule),slot.id,slot.index));
    });
  }
  bindOrder($('weeklyScheduleList'),moveWeekDay);
  bindOrder($('visualPlanEditor'),moveItem);
  $('weeklyScheduleCollapseBtn').onclick=()=>{const open=$('weeklyScheduleBody').hidden;$('weeklyScheduleBody').hidden=!open;$('weeklyScheduleCollapseBtn').setAttribute('aria-expanded',String(open));$('weeklyScheduleCollapseBtn').textContent=open?'收起':'展开';if(open)renderWeeklySchedule();};
  function accountChanged(clear=false){
    endGesture(false);
    closeDelete();
    if(clear)draftsByAccount.clear();
    drafts=draftsByAccount.get(cloudAccount)||new Map();
    draftsByAccount.set(cloudAccount,drafts);
    current=null;
    status.hidden=true;
    $('planModuleSelect').replaceChildren();
    $('visualPlanEditor').replaceChildren();
    fields.forEach(id=>{$(id).value='';});
    load();
  }
  window.PlanEditor={save,refresh:load,accountChanged,
    hasDraft(index){
      if(!drafts.size)return false;
      const {week,order}=trainingTemplateCatalog();
      return drafts.has(week[index])||drafts.has(order[index]);
    },
    applyWeekOrder:order=>commitWeeklyChange(()=>applyWeeklyDayOrder(order,{source:"coach_week_order"}))
  };
  fields.forEach(id=>$(id).addEventListener('input',dirty));
  $('planModuleSelect').onchange=e=>load(e.target.value);
  $('savePlanDayBtn').onclick=save;
  $('pe-discard').onclick=()=>{
    if(!current)return;
    drafts.delete(current.id);load(current.id);flash('已放弃本次修改');
  };
  window.addEventListener('beforeunload',e=>{if(Array.from(draftsByAccount.values()).some(d=>d.size)){e.preventDefault();e.returnValue='';}});
})();
