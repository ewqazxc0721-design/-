/* Visual plan editor; retains the JSON import/export boundary. */
(function(){
  'use strict';
  const $=id=>document.getElementById(id),esc=escapeHtml;
  const drafts=new Map();let current=null,search='',muscle='';
  const fields=['planDayNameEdit','planFocusEdit','planProteinEdit'];
  const signature=day=>JSON.stringify([day.day,day.focus,day.items,day.protein,day.moduleId,day.moduleName,day.moduleType,day.equipmentPresets||[]]);
  const library=()=>getExerciseLibrary();
  function capture(){if(!current)return;current.day=$('planDayNameEdit').value;current.focus=$('planFocusEdit').value;current.protein=$('planProteinEdit').value;}
  function dirty(){if(!current)return;capture();current.dirty=true;$('pe-status').textContent='有未保存的修改';}
  const C=window.TrainingCore;
  function planRows(day,visible=null){
    return day.items.map((text,i)=>({text,origin:visible?visible.items.indexOf(text):i,
      presets:C.list(day.equipmentPresets).filter(p=>p?.itemIndex===i)}));
  }
  function renderEquipment(row,model){
    const W=window.TrainingWorkout,ui=window.TrainingEnhancements;
    if(!W||!ui?.planEquipment)return;
    const text=model.text.trim();
    const parts=text&&!/^(不进行|不做|避免|禁止|暂停训练)/.test(text)?getPlanGroupSpecs(text,{},null).specs:[];
    const inventory=ui.personalStock();
    row.querySelectorAll('.pe-gear').forEach((button,partIndex)=>{
      const spec=parts[partIndex],profile=spec&&W.recordProfile(spec.action);
      button.hidden=!profile||!Number.isInteger(spec.plannedGroups)||spec.plannedGroups<1||spec.plannedGroups>100;
      if(button.hidden)return;
      const {action}=spec;
      const values=W.presetFor(model.presets,null,partIndex,spec);
      const label=W.presetSummary(values,profile,inventory);
      button.querySelector('span').textContent=label;
      button.setAttribute('aria-label',action.displayName+' 预设器材 '+label);
      button.onclick=()=>ui.planEquipment({action,values,onSave(sets){
        const edit=current?.rows.indexOf(model)??-1;
        if(edit<0||model.text.trim()!==text)throw Error('计划已变化，请重新打开器材设置');
        model.presets=C.list(model.presets).filter(p=>p.partIndex!==partIndex);
        if(sets.some(Boolean))model.presets.push({partIndex,exerciseKey:action.exerciseKey,sets});
        dirty();
        renderEquipment($('pe-rows').children[edit],model);
      }});
    });
  }
  function doseControls(text){
    const parts=C.planGroupParts(text);
    if(!parts.length)parts.push('');
    return parts.map((part,j)=>{
      const d=C.planDose(part);
      const name=part.slice(0,d.group?.index??d.from??part.length).trim();
      return `<div class="pe-dose" data-part="${j}">
        ${parts.length>1?`<strong>${j+1} · ${esc(name)}</strong>`:''}
        <label class="pe-sets"><span>组数</span><input type="number" inputmode="numeric" min="1" max="100" step="1" value="${d.groups??''}" placeholder="未设" /></label>
        <label class="pe-reps"><span>每组数量（${d.perSide?'每侧':''}${d.unit}）</span><input type="text" value="${esc(d.amount)}" placeholder="未设" /></label>
        <button type="button" class="btn-outline pe-gear" hidden>预设器材<span></span><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg></button>
      </div>`;
    }).join('');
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
    const box=input.closest('.pe-dose'),row=box.closest('.pe-row'),i=Number(row.dataset.row),j=Number(box.dataset.part);
    const {value,valid}=checkDose(box),isSets=input.hasAttribute('data-sets');
    dirty();
    if(isSets){
      input.setCustomValidity(Number.isInteger(+input.value)&&+input.value>=1&&+input.value<=100?'':'组数应为 1–100 的整数');
      if(!input.validity.valid)return;
    }else if(!valid)return;
    const text=current.rows[i].text,parts=C.planGroupParts(text);
    const base=isSets?parts[j]:input._originalPart??parts[j];
    parts[j]=C.setPlanField(base||'',isSets?'sets':'amount',isSets?String(+input.value):value);
    row.querySelector('textarea').value=current.rows[i].text=parts.join(' + ')+(text.match(/[;；][\s\S]*/)?.[0]||'');
    renderEquipment(row,current.rows[i]);
  }
  function load(){
    if(!document.getElementById('weeklyScheduleBody')?.hidden)renderWeeklySchedule();
    if($('planTemplateBody').classList.contains('collapsed'))return;
    const day=getPlanDays()[activePlanDay];if(!day)return;
    if(current?.dirty&&current.index!==activePlanDay)drafts.set(current.index,current);
    const draft=drafts.get(activePlanDay);
    if(current?.index!==activePlanDay || (!current.dirty&&current.signature!==signature(day))){
      current=draft?.dirty?draft:{index:activePlanDay,signature:signature(day),day:day.day,focus:day.focus,protein:day.protein,scope:'week',dirty:false,rows:planRows(day)};
    }
    $('editorDayLabel').textContent=current.day||'';
    $('planDayNameEdit').value=current.day||'';$('planFocusEdit').value=current.focus||'';$('planProteinEdit').value=current.protein||'';
    const daySelect=$('planEditDaySelect');
    if(daySelect){daySelect.innerHTML=weeklyModuleChoices().slots.map((d,i)=>`<option value="${i}">${esc(d.day)} · ${esc(d.label)}</option>`).join('');daySelect.value=String(activePlanDay);daySelect.onchange=()=>setActivePlanDay(Number(daySelect.value));}
    render();
  }
  function render(){
    const host=$('visualPlanEditor');if(!host||!current)return;
    if(gesture?.list===$('pe-rows'))endGesture(false);
    closeDelete();
    const regions=window.TrainingCore?.REGIONS||{};
    host.innerHTML=`<div class="pe-scope"><label for="pe-scope">保存范围</label><select id="pe-scope"><option value="week">本周所选星期</option><option value="template">所选星期 + 后续周模板</option></select><span>${esc(getDateForPlanDayInCurrentWeek(current.day,current.index))}</span></div>
      <p class="help">每组可填固定值（12）、区间（8–12）或逐组数量（12/10/8）。</p>
      <ol id="pe-rows" class="pe-rows">${current.rows.map(row=>`<li class="pe-row">
        <div class="pe-line">
          <label class="pe-text"><span></span><textarea rows="3">${esc(row.text)}</textarea></label>
          <div class="pe-doses">${doseControls(row.text)}</div>
          ${grip('aria-expanded="false"','训练项目')}
        </div>
        <button type="button" class="pe-remove" hidden><svg aria-hidden="true" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 6.5h17M9 6.5v-2a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M5.5 6.5l.9 12.2a2 2 0 0 0 2 1.8h7.2a2 2 0 0 0 2-1.8l.9-12.2M10 10v7M14 10v7"/></svg></button>
      </li>`).join('')}</ol>
      ${current.rows.length?'':'<p class="softbox">暂无动作，可保存为休息日。</p>'}
      <div class="pe-picker"><h3>从训练动作库添加</h3><div class="pe-filters"><label>肌肉分布<select id="pe-muscle"><option value="">全部肌群</option>${Object.entries(regions).map(([key,name])=>`<option value="${esc(key)}">${esc(name)}</option>`).join('')}</select></label><label>搜索动作<input id="pe-search" type="search" placeholder="动作名称、别名或器械" value="${esc(search)}" /></label></div><p id="pe-result-count" class="help" aria-live="polite"></p><div id="pe-results" class="pe-results"></div></div>
      <div class="pe-footer"><button type="button" class="btn-outline" id="pe-restore">恢复所选星期模板</button><button type="button" class="btn-outline" id="pe-discard">放弃未保存修改</button><span id="pe-status" role="status">${current.dirty?'有未保存的修改':'已载入当前生效计划'}</span></div>`;
    numberItems();
    $('pe-scope').value=current.scope;$('pe-muscle').value=muscle;
    $('pe-scope').onchange=e=>{current.scope=e.target.value;dirty();};
    $('pe-search').oninput=e=>{search=e.target.value;renderLibrary();};
    $('pe-muscle').onchange=e=>{muscle=e.target.value;renderLibrary();};
    $('pe-rows').onfocusin=e=>{
      if(e.target.matches('[data-reps]')){
        const box=e.target.closest('.pe-dose');
        e.target._originalPart=C.planGroupParts(box.closest('.pe-row').querySelector('textarea').value)[box.dataset.part];
      }
    };
    $('pe-rows').oninput=e=>{
      const el=e.target;
      if(el.matches('[data-text]')){
        current.rows[Number(el.dataset.text)].text=el.value;
        el.closest('.pe-row').querySelector('.pe-doses').innerHTML=doseControls(el.value);
        numberItems();dirty();
      }else if(el.matches('input'))editDose(el);
    };
    $('pe-restore').onclick=()=>{
      const day=getPlanTemplate().days[current.index],visible=getPlanDays()[current.index];
      capture();
      current.rows=planRows(day,visible);
      current.restoredModule={moduleId:day.moduleId||"",moduleName:day.moduleName||"",moduleType:day.moduleType||""};
      current.day=day.day;current.focus=day.focus;current.protein=day.protein;current.scope='week';current.dirty=true;
      $('planDayNameEdit').value=current.day;$('planFocusEdit').value=current.focus;$('planProteinEdit').value=current.protein;render();
    };
    $('pe-discard').onclick=()=>{drafts.delete(current.index);current=null;load();};
    renderLibrary();
  }
  function numberItems(){
    Array.from($('pe-rows').children).forEach((row,i)=>{
      const text=row.querySelector('textarea'),handle=row.querySelector('.pe-grip');
      const name='项目 '+(i+1);
      row.dataset.row=text.dataset.text=handle.dataset.itemDrag=String(i);
      row.querySelector('.pe-text span').textContent=name;
      text.setAttribute('aria-label',name+' 内容');
      row.querySelectorAll('.pe-dose').forEach((box,j)=>{
        const key=j?i+'-'+j:String(i),label=name+(j?' 动作 '+(j+1):'');
        const sets=box.querySelector('.pe-sets input'),qty=box.querySelector('.pe-reps input');
        sets.dataset.sets=key;qty.dataset.reps=key;
        sets.setAttribute('aria-label',label+' 组数');
        qty.setAttribute('aria-label',label+' '+box.querySelector('.pe-reps span').textContent);
        checkDose(box);
      });
      renderEquipment(row,current.rows[i]);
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
  function renderLibrary(){
    const regions=window.TrainingCore?.REGIONS||{},q=search.trim().toLowerCase();
    const results=library().filter(a=>(!muscle||[...(a.primaryMuscles||[]),...(a.secondaryMuscles||[])].includes(muscle))&&(!q||JSON.stringify([a.displayName,a.englishName,a.aliases,a.equipment]).toLowerCase().includes(q)));
    $('pe-result-count').textContent=`${results.length} 个动作${muscle?' · 包含主要及辅助参与肌群':''}`;
    $('pe-results').innerHTML=results.map(a=>`<div class="pe-result"><div><b>${esc(a.displayName)}</b><small>主要：${esc((a.primaryMuscles||[]).map(k=>regions[k]||k).join('、')||'未标注')}${muscle&&(a.secondaryMuscles||[]).includes(muscle)?' · 此肌群辅助参与':''}</small></div><button type="button" class="btn-outline" data-add-exercise="${esc(a.exerciseKey)}" aria-label="添加${esc(a.displayName)}">添加</button></div>`).join('')||'<p class="help">没有匹配的动作，请切换肌群或搜索词。</p>';
    $('pe-results').querySelectorAll('[data-add-exercise]').forEach(el=>el.onclick=()=>{
      const action=library().find(a=>a.exerciseKey===el.dataset.addExercise);capture();current.rows.push({text:`${action.displayName} 3组 × ${action.laterality==='unilateral'?'每侧':''}${action.recordingMode==='time'?'30秒':'8–12次'}`,origin:-1});dirty();render();$('pe-status').textContent=`已添加${action.displayName}，保存后生效`;
    });
  }
  function save(){
    if(!current)return;capture();
    const invalid=$('visualPlanEditor').querySelector('input:invalid');if(invalid){invalid.reportValidity();return;}
    const day={...current.restoredModule,day:current.day.trim()||`第${current.index+1}天`,focus:current.focus.trim(),protein:current.protein.trim(),items:current.rows.map(r=>r.text.trim())};
    if(day.items.some(t=>!t)){ $('pe-status').textContent='请补全空项目，或删除该项目后保存';return; }
    try{
      day.equipmentPresets=current.rows.flatMap((row,itemIndex)=>C.list(row.presets).map(p=>({...p,itemIndex})));
      const saved=persistVisualPlanDay(current.index,day,current.scope,current.rows.map(r=>r.origin));
      const scope=current.scope;drafts.delete(current.index);current=null;
      $('planItemsEdit').value=saved.items.join('\n');renderPlan();updateSummary();
      $('pe-status').textContent=scope==='template'?'已保存本周当天，并更新后续周模板':'已保存，本周当天的动作和顺序持续生效';
    }catch(error){$('pe-status').textContent=`保存失败，修改仍保留：${error.message}`;}
  }
  function commitWeeklyChange(action){
    if([...drafts.values(),current].some(d=>d?.dirty))throw Error('请先保存或放弃计划管理中的未保存修改，再调整本周顺序。');
    action();drafts.clear();current=null;renderPlan();updateSummary();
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
  window.PlanEditor={save,refresh:load,
    hasDraft:index=>!!(current?.index===index&&current.dirty||drafts.get(index)?.dirty),
    applyWeekOrder:order=>commitWeeklyChange(()=>applyWeeklyDayOrder(order,{source:"coach_week_order"}))
  };
  fields.forEach(id=>$(id)?.addEventListener('input',dirty));
  $('savePlanDayBtn').onclick=save;
  window.addEventListener('beforeunload',e=>{if([...drafts.values(),current].some(d=>d?.dirty)){e.preventDefault();e.returnValue='';}});
})();
