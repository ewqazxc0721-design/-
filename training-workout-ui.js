'use strict';
window.createWorkoutUI = function(ui){
  const { $,esc,openSheet,closeSheet,planGroupContext,attachTimer,notify,showDay,editorEntry,applyEditorLoad }=ui;
  const W=window.TrainingWorkout,C=window.TrainingCore;
  const cache=new Map(),expanded=new Set();
  let quick=null,preset=null,view='',returnView='',selection=null,adding=null,dirty=false,priorView='',delay=0;
  let wakeState='idle',timerOwner=null,clock=0,session=null;
  const wakeKey='gain-workout-keep-awake';
  const scope=()=>cloudAccount||'local';
  const drafts=W.draftStore(localStorage,scope);
  const glyph={
    close:'M6 6l12 12 M18 6L6 18',back:'M19 12H5 M12 5l-7 7 7 7',next:'M9 5l7 7-7 7',
    down:'M5 9l7 7 7-7',up:'M5 15l7-7 7 7',plus:'M4 12h16 M12 4v16',check:'m4 12 5 5 11-11',
    dumbbell:'M2 9v6 M5 6v12 M19 6v12 M22 9v6 M5 12h14 M2 12h3 M19 12h3',
    barbell:'M1 12h22 M4 6v12 M7 4v16 M17 4v16 M20 6v12',kettlebell:'M8 9a5 5 0 1 1 8 0 M6 10q6-3 12 0l2 5q1 6-8 6t-8-6Z',
    machine:'M3 21h18 M5 21V3h14v18 M12 3v6 M9 9h6v3H9z M9 13h6v3H9z M9 17h6v3H9z',
    cable:'M3 21V4h17 M16 4a3 3 0 1 0 6 0a3 3 0 1 0-6 0 M16 4v12h-4l4-5 4 5h-4 M5 21h4',
    vest:'M8 3l-4 2 2 4-3 3 2 9h14l2-9-3-3 2-4-4-2q-4 5-8 0Z M12 7v14 M7 13h2 M15 13h2',
    belt:'M3 6q9-4 18 0v7q-9 4-18 0Z M7 15q5 12 10 0 M10 9h4v4h-4z',
    bench:'M2 11h20v4H2Z M5 15v5 M19 15v5 M3 8h12',
    'pull-up-bar':'M3 20V5h18v15 M6 5v3 M18 5v3',
    'parallel-pull-up-bar':'M3 20V5h18v15 M8 5v6 M16 5v6',
    'parallel-bars':'M3 20V10l7-6v11 M14 20V10l7-6v11 M1 20h4 M12 20h4',
    fingerboard:'M3 5h18v14H3Z M6 9h4 M14 9h4 M6 13h2 M11 13h2 M16 13h2',
    band:'M4 12C8 4 21 2 21 8S12 20 6 20q-6 0-2-8Z M5 17q4 0 9-5',
    support:'M3 7h18v4H3z M5 11v9 M19 11v9 M5 16h14',
    clock:'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18Z M12 7v5l4 2',
    info:'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18Z M9 12h6'
  };
  const icon=(k,n=18)=>`<svg width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${glyph[k]||glyph.dumbbell}"/></svg>`;
  const btn=(cmd,label,cls='btn-outline',attrs='')=>`<button type="button" data-te="${cmd}" class="${cls}" ${attrs}>${label}</button>`;
  const round=(cmd,name,k,attrs='')=>btn(cmd,icon(k,20),'btn-outline wo-round',`aria-label="${esc(name)}" ${attrs}`);
  const back=()=>round('wo-back','返回','back');
  const close=()=>round('close','关闭','close');
  const settingRow=(cmd,name,value,attrs='')=>`<div class="wo-line">
    <label for="${cmd}-button">${name}</label>
    ${btn(cmd,`<span>${value}</span>${icon('next',15)}`,'btn-outline',
      `id="${cmd}-button" aria-label="${value}" aria-haspopup="dialog" ${attrs}`)}
  </div>`;
  function panel(page,title,body,foot='',left='',right=close()){
    view=page;
    const content=typeof body==='string'?body+'<div id="te-status" class="te-status" role="status"></div>':body;
    openSheet(`<div class="te-head wo-head">${left}<h2>${esc(title)}</h2>${right}</div>`,content,foot);
    const overlay=$('te-overlay');
    overlay.dataset.workout=page;
    overlay.querySelector('.te-sheet').setAttribute('aria-label',title);
  }
  function stock(){
    const owner=readSyncMarker().owner;
    if(owner&&cloudAccount&&owner!==cloudAccount)return {};
    return getPersonalEquipment();
  }
  function showInventory(){
    const all=stock(),groups=W.catalogue.filter(t=>W.listStock(all,t.key).length);
    const owned=groups.map(type=>{
      const key=type.key,items=W.listStock(all,key),attr=`data-kind="${key}"`;
      const row=`${icon(key,21)}<strong>${type.name}</strong>`;
      if(!type.weights)return `<div class="wo-item">${row}${round('wo-remove','移除'+type.name,'close',`data-stock="${key}"`)}</div>`;
      const open=expanded.has(key);
      return `<div class="wo-inventory">
        ${btn('wo-fold',`${row}<small>${items.length} 种规格</small>${icon(open?'up':'down')}`,'wo-item',`${attr} aria-expanded="${open}"`)}
        ${open?`<div class="wo-specs">${items.map(g=>`<div class="wo-item"><strong>${g.kg} kg</strong>
          ${key==='dumbbell'?btn('wo-count',g.count===2?'一对':'单只','btn-outline wo-small',`data-stock="${g.id}" aria-label="${g.kg} kg ${g.count===2?'一对，改为单只':'单只，改为一对'}"`):''}
          ${round('wo-remove','移除'+g.kg+' kg '+type.name,'close',`data-stock="${g.id}"`)}</div>`).join('')}
          ${btn('wo-specs',icon('plus',15)+'添加规格','wo-link',attr)}</div>`:''}</div>`;
    }).join('');
    panel('inventory','我的器材',owned?`<div class="wo-list">${owned}</div>`:'<div class="te-empty">还没有器材</div>',
      btn('wo-add',icon('plus')+'添加器材','btn wo-add'),returnView?back():'',returnView?'':close());
  }
  function showCatalogue(){
    const data=stock();
    function group(weighted){
      return `<div class="wo-list">${W.catalogue.filter(t=>!!t.weights===weighted).map(type=>{
        const n=W.listStock(data,type.key).length;
        const end=type.weights?(n?n+' 种规格':''):n?'已添加':'';
        return btn('wo-type',`${icon(type.key,21)}<strong>${type.name}</strong><small>${end}</small>${icon(type.weights?'next':n?'check':'plus')}`,
          'wo-item',`data-kind="${type.key}" ${n&&!type.weights?'disabled':''}`);
      }).join('')}</div>`;
    }
    panel('catalogue','添加器材',`<h3 class="wo-caption">负重器材</h3>${group(true)}<h3 class="wo-caption">其他器材</h3>${group(false)}`,'',back(),'');
  }
  function showSpecs(){
    const {kind,chosen,count}=adding,type=W.item(kind),data=stock();
    const options=[...new Set([...type.weights,...chosen,...W.listStock(data,kind).map(g=>g.kg)])].sort((a,b)=>a-b);
    const counts=kind==='dumbbell'?`<div class="wo-quantity">${[1,2].map(n=>btn('wo-quantity',n===1?'单只':'一对','btn-outline wo-small',`aria-pressed="${count===n}" data-n="${n}"`)).join('')}</div>`:'';
    const list=options.map(kg=>{
      const exists=data[W.stockKey(kind,kg)];
      return btn('wo-weight',kg+' kg','btn-outline wo-small',`data-kg="${kg}" aria-pressed="${chosen.has(kg)}" ${exists?'disabled':''}`);
    }).join('');
    panel('specs','添加规格',`<div class="wo-row"><h3 class="wo-caption">${type.name} · ${type.unit}</h3>${counts}</div>
      <div class="wo-grid">${list}</div>
      <div class="wo-input"><input id="wo-custom" type="number" min="0.001" max="9999" step="0.001" inputmode="decimal" placeholder="其他规格" aria-label="其他规格"><span>kg</span>${btn('wo-custom','选取','btn-outline wo-small')}</div>`,
      btn('wo-save-stock',chosen.size?'添加（'+chosen.size+'）':'添加','btn',chosen.size?'':'disabled'),back(),'');
  }
  function inventoryClick(cmd,b){
    const {kind,stock:id}=b.dataset;
    switch(cmd){
      case 'my-equipment':returnView='';showInventory();break;
      case 'wo-manage':returnView='pick';showInventory();break;
      case 'wo-add':showCatalogue();break;
      case 'wo-fold':
        if(expanded.has(kind))expanded.delete(kind);else expanded.add(kind);
        keepScroll(showInventory);break;
      case 'wo-type':case 'wo-specs':{
        if(!W.item(kind)?.weights){
          savePersonalEquipment({...stock(),[W.stockKey(kind)]:1});showInventory();
        }else{
          adding={kind,chosen:new Set(),count:kind==='dumbbell'?2:1,origin:view};showSpecs();
        }
        break;
      }
      case 'wo-weight':case 'wo-custom':{
        const kg=cmd==='wo-custom'?Number($('wo-custom').value):Number(b.dataset.kg);
        if(!W.validWeight(kg))throw Error('请输入有效的公斤数，最多三位小数');
        if(stock()[W.stockKey(adding.kind,kg)])throw Error('该规格已经添加');
        if(cmd==='wo-weight'&&adding.chosen.has(kg))adding.chosen.delete(kg);else adding.chosen.add(kg);
        keepScroll(showSpecs);break;
      }
      case 'wo-quantity':adding.count=Number(b.dataset.n);keepScroll(showSpecs);break;
      case 'wo-save-stock':{
        const data=stock();
        for(const kg of adding.chosen)data[W.stockKey(adding.kind,kg)]??=adding.count;
        savePersonalEquipment(data);expanded.add(adding.kind);showInventory();break;
      }
      case 'wo-count':{
        const data=stock();
        if(!data[id])throw Error('器材已变更，请重新打开');
        data[id]=data[id]===1?2:1;savePersonalEquipment(data);keepScroll(showInventory);break;
      }
      case 'wo-remove':{
        const data=stock(),g=W.listStock(data).find(x=>x.id===id);
        if(!g||!confirm('移除'+W.item(g.kind).name+(g.kg?' '+g.kg+' kg':'')+'？已记录的训练会保留。'))break;
        delete data[id];savePersonalEquipment(data);keepScroll(showInventory);break;
      }
    }
  }
  function keepScroll(fn){
    const y=$('te-overlay').querySelector('.te-sheet-body').scrollTop;
    fn();$('te-overlay').querySelector('.te-sheet-body').scrollTop=y;
  }

  function recordDetail(card){
    const saved=card.items.flatMap(({spec})=>spec.sets.map(set=>({set,action:spec.action})));
    if(!saved.length)return '';
    const rows=saved.map(({set,action},i)=>{
      const fields=C.setFields(action),unit=action.recordingMode==='time'?'秒':'次';
      const amount=fields.every(k=>set[k]==null)?'—':fields.map((k,j)=>(fields.length===2?(j?'右 ':'左 '):'')+(set[k]??'—')).join(' / ')+' '+unit;
      const gear=W.readWeight(set);
      return `<div><b>第 ${i+1} 组</b><span>${gear?esc(W.weightText(gear,gear.kind!=='dumbbell')):''}</span><span>${esc(amount)}</span></div>`;
    }).join('');
    return btn('wo-log','查看记录'+icon('down',14),'wo-link wo-log-link','aria-expanded="false"')+`<div class="wo-log" hidden>${rows}</div>`;
  }
  // All three screens count movements, not the storage slots of older combined rows.
  function movementCards(day,index,log,checks,snapshots,targets){
    const rows=projectedPlanRows(day,index,log,snapshots?null:checks,snapshots,targets);
    return W.dayGroups(rows,C.planGroupParts);
  }
  function dayProgress(day,index,log,checks){
    const cards=movementCards(day,index,log||{},checks);
    return C.movementProgress(cards,day.items.length);
  }
  function calendarProgress(log,targets){
    // Historical dates use their original snapshot, even after a week is rearranged.
    if(!log)return null;
    const items=getCalendarPlanProgressItems(log);
    if(!items.length)return null;
    const day={dayType:log.dayType,items:items.map(p=>p.snapshotItemText||p.snapshotDisplayName||'')};
    const cards=movementCards(day,0,log,{},items,targets);
    const changed=c=>c.items.some(x=>x.spec.recordedAs)||c.done!==(c.source?.status==='completed');
    if(cards.every(c=>c.simple&&!changed(c)))return null;
    const parts=new Map();
    const projected=cards.map(c=>{
      if(!c.items.length||c.simple&&!changed(c))return c.source;
      const action=c.items[0].spec.action,name=action.displayName;
      const rows=c.items.flatMap(x=>x.spec.sets);
      const accepted=c.items.reduce((n,x)=>n+Math.min(x.spec.plannedGroups,x.spec.accepted),0);
      const item={snapshotDisplayName:name,snapshotItemText:c.text,unit:'组',targetAmount:c.goal,
        completedAmount:c.done?c.goal:accepted,status:c.done?'completed':'active'};
      if(rows.length)parts.set(item,[{name,actual:c.actual,target:c.goal,accepted:c.done?c.actual:accepted,detail:C.groupDetail(rows,action)}]);
      return item;
    });
    return {items:projected,parts,completed:cards.filter(c=>c.done).length,total:cards.length};
  }
  function planCards(day,index,logs,checks){
    const date=getDateForPlanDayInCurrentWeek(day.day,index);
    const cards=movementCards(day,index,logs[date]||{},checks);
    for(const c of cards){
      c.detail=recordDetail(c);
      if(c.group)readCardDraft(c,date);
    }
    cache.set(index,{date,cards});
    return cards;
  }
  function stateFor(card,contexts){
    const sources=card.items.map(({key,slot,spec})=>{
      const ctx=contexts.get(key),fresh=ctx?.specs[slot];
      if(!ctx?.p||!fresh||fresh.action.exerciseKey!==spec.action.exerciseKey)throw Error('计划已变化，请重新打开');
      return {key,slot,ctx,spec:fresh};
    });
    const date=sources[0].ctx.date;
    const signature=JSON.stringify([date,sources.map(({key,slot,ctx,spec})=>[
      key,slot,ctx.p.itemId,ctx.p.snapshotItemText,spec.action.exerciseKey,spec.action.recordingMode,
      spec.action.laterality,spec.plannedGroups,spec.dose,spec.sets.map(s=>[s.id,s.revisionId])
    ])]);
    return {sources,contexts,date,signature};
  }
  function cardState(dayIndex,card,logs){
    const contexts=new Map(),day=getPlanDays()[dayIndex];
    for(const {key,text} of card.items){
      const item=parsePlanCheckKey(key);
      if(!item||day?.items[item.itemIndex]!==text)throw Error('计划已变化，请重新打开');
      if(!contexts.has(key))contexts.set(key,planGroupContext(dayIndex,text,key,logs));
      if(contexts.get(key).date!==cache.get(dayIndex)?.date)throw Error('计划已变化，请重新打开');
    }
    return stateFor(card,contexts);
  }

  // Only rows explicitly edited or counted by the user are measurements. A
  // check supplies the missing work without converting all targets to PRs.
  function completedSpec(spec,rows){
    const enteredCount=rows.reduce((n,row,i)=>row.counted||row.extra?i+1:n,0);
    const n=Math.max(spec.plannedGroups,spec.sets.length,enteredCount);
    const values=[],loads=[],verified=[];
    for(let i=0;i<n;i++){
      const row=rows[i],base=spec.sets[i];
      if(!row)continue;
      try{
        if(row.pendingWeight)throw Error('请先在记录组数中确认手填重量');
        const fixed=C.prescribedValue(spec,i);
        const fields=C.setFields(spec.action);
        const filled=row.values.map((v,j)=>v===''||v==null?(base?.[fields[j]]??fixed):v);
        if(row.edited||row.counted){
          const entered=readValues({...row,values:filled},spec.action);
          if(row.touched?.some(Boolean)||entered.some((v,j)=>v!==(base?base[fields[j]]??null:fixed)))values[i]=entered;
        }
        if(row.loadChanged)loads[i]=checkedGear(row,spec.action);
        verified[i]=!!(row.edited||row.counted&&!base);
      }catch(err){throw Error(spec.action.displayName+' 第 '+(i+1)+' 组，'+err.message);}
    }
    return {...spec,count:n,values,loads,verified};
  }
  // Build every update against the same pre-save snapshot. One old plan line
  // may own several movements, and one movement may span several old lines.
  function prepareChecks(contexts,done,selected,consumed){
    const rows=Array.from(contexts,([key,ctx])=>({key,text:ctx.text,specs:ctx.specs}));
    const cards=W.dayGroups(rows,C.planGroupParts);
    const updates=new Map();
    for(const card of cards){
      if(selected?.group&&selected.group!==card.group)continue;
      if(!card.items.length)continue;
      const state=stateFor(card,contexts);
      const sets=state.sources.map(()=>[]);
      if(done){
        const q=makeQuick(state.sources[0].ctx.dayIndex,card,state);
        const draft=drafts.read(q.id);
        const matched=draft&&matchDraft(draft,q);
        if(matched)consumed.push({id:q.id,version:draft.version});
        for(const row of matched?.rows||q.rows){
          sets[row.owner].push({...row,counted:!!matched&&row.counted});
        }
      }
      state.sources.forEach(({key,ctx,spec,slot},owner)=>{
        if(!updates.has(key))updates.set(key,ctx.specs.map(s=>({...s,unchanged:true})));
        updates.get(key)[slot]=done?completedSpec(spec,sets[owner]):{...spec,count:0};
      });
    }
    if(contexts.size&&!updates.size)throw Error('计划已变化，请重新打开');
    return updates;
  }
  function buildCardLog(state,rows,sessionId){
    const {contexts,sources}=state;
    let nextLog;
    for(const [key,ctx] of contexts){
      const specs=ctx.specs.map((spec,j)=>{
        const owner=sources.findIndex(s=>s.key===key&&s.slot===j);
        if(owner===-1)return {...spec,unchanged:true};
        const sets=rows.filter(row=>row.owner===owner);
        return {...spec,count:sets.length,values:sets.map(row=>readValues(row,spec.action)),
          loads:sets.map(row=>checkedGear(row,spec.action)),
          verified:sets.map(row=>!row.base||row.edited)};
      });
      nextLog=C.recordPlanGroups(nextLog||ctx.log,ctx.p.itemId,specs,
        {source:'quick_groups',sessionId});
    }
    return nextLog;
  }
  function commitCard(state,logs,rows,consumedDrafts){
    const {date}=state;
    logs[date]=buildCardLog(state,rows,session?.date===date?session.id:'');
    commitTrainingEntries(logs,{},{planDates:[date],consumedDrafts});
  }
  async function checkCard(button){
    try{
      const key=button.dataset.check,dayIndex=parsePlanCheckKey(key).dayIndex;
      const card=cache.get(dayIndex)?.cards[Number(button.dataset.workoutCard)];
      if(!card||card.key!==key)throw Error('计划已变化，请重新打开');
      const keys=card.items.length?card.items.map(r=>r.key):[key],done=!card.done;
      await saveTrainingCheck(()=>{
        if(card.items.length)cardState(dayIndex,card,getDailyLogs());
        ui.savePlanChecks(keys,done,{card});
      });
    }catch(e){alert('未能更新打卡，'+e.message);}
  }
  function checkedGear(row,action){
    if(!row.loadChanged)return undefined;
    return W.resolveGear(W.recordProfile(action),stock(),row.gear);
  }
  function readValues(row,action){
    if(row.invalid?.some(Boolean))throw Error('请核对每组数量');
    const values=row.values.map(v=>v===''||v==null?null:Number(v));
    if(values.every(v=>v===null))return values;
    const fields=C.setFields(action);
    const checked=C.validateSet(Object.fromEntries(fields.map((k,i)=>[k,values[i]])),action.recordingMode,action.laterality);
    if(!checked.ok)throw Error(checked.errors[0]);
    return values;
  }
  function makeRow(owner,spec,index){
    const s=spec.sets[index],fields=C.setFields(spec.action);
    return {owner,base:s?.id||null,gear:s?W.readWeight(s):spec.equipmentPresets?.[index]||null,loadChanged:false,edited:false,
      values:fields.map(k=>String((s?s[k]:C.prescribedValue(spec,index))??''))};
  }
  function initialRows(sources){
    const existing=[],pending=[];
    sources.forEach(({spec},owner)=>{
      const length=Math.max(spec.sets.length,spec.plannedGroups);
      if(!Number.isInteger(length)||length+existing.length+pending.length>200)throw Error('合计超过 200 组，请检查计划');
      for(let i=0;i<length;i++){
        (i<spec.sets.length?existing:pending).push(makeRow(owner,spec,i));
      }
    });
    const goal=sources.reduce((n,{spec})=>n+spec.plannedGroups,0);
    return {rows:existing.concat(pending),count:existing.length,goal,target:existing.length+pending.length};
  }
  function extendRows(q,n){
    const owner=q.sources.length-1;
    while(q.rows.length<n)q.rows.push(makeRow(owner,q.sources[owner].spec,q.rows.length));
  }

  function makeQuick(dayIndex,card,state=cardState(dayIndex,card,getDailyLogs())){
    const action=state.sources[0].spec.action;
    const rows=initialRows(state.sources);
    return {...state,...rows,id:drafts.key(state.date,card.group),scope:scope(),action,
      profile:W.recordProfile(action),dayIndex,card,version:null,draftError:''};
  }
  function matchDraft(saved,q){
    if(!saved?.version||!Number.isInteger(saved.count)||saved.count<0||saved.count>saved.rows.length)return null;
    let old;
    try{old=JSON.parse(saved.signature);}catch{return null;}
    if(!Array.isArray(old)||old[0]!==q.date||!Array.isArray(old[1])||old[1].length!==q.sources.length)return null;
    const now=JSON.parse(q.signature)[1],byOwner=q.sources.map(()=>[]);
    for(const [i,r] of saved.rows.entries()){
      if(!Number.isInteger(r?.owner)||!byOwner[r.owner]||!Array.isArray(r.values)||
        r.values.length!==C.setFields(q.action).length)return null;
      byOwner[r.owner].push({...r,counted:i<saved.count});
    }
    let recover=false;
    const restored=q.sources.map(()=>[]);
    for(const [owner,{spec}] of q.sources.entries()){
      const prior=old[1][owner],fresh=now[owner];
      if(!Array.isArray(prior)||!Array.isArray(prior[9])||!Number.isInteger(prior[7]))return null;
      // A unique movement can follow edits to its position and prescription.
      // Repeated movements need their original slots to avoid mixing sets.
      const unchanged=JSON.stringify(prior.slice(0,9))===JSON.stringify(fresh.slice(0,9));
      if(!unchanged&&(q.sources.length!==1||!prior[4]||[4,5,6].some(j=>prior[j]!==fresh[j])))return null;
      const ids=prior[9],rows=byOwner[owner];
      if(rows.length<Math.max(ids.length,prior[7])||JSON.stringify(ids)!==JSON.stringify(fresh[9].slice(0,ids.length)))return null;
      // The old release could write plan-only sets without consuming a draft.
      // A measured or subsequently edited set must never be overwritten here.
      for(const s of spec.sets.slice(ids.length)){
        if(s.source!=='plan_check'||s.confirmedByUser||s.quantitySource==='entered'||s.externalLoadKg!=null||s.equipmentSnapshot)return null;
        recover=true;
      }
      for(const [i,row] of rows.entries()){
        if(row.base!==(ids[i]?.[0]??null))return null;
        const base=makeRow(owner,spec,i);
        // Earlier drafts stored a validity flag only on the edited inputs.
        const touched=row.values.map((_,j)=>row.touched?.[j]===true||row.invalid?.[j]!=null);
        const values=row.values.map((v,j)=>unchanged||row.counted||touched[j]?v:base.values[j]);
        const extra=i>=spec.plannedGroups&&i<prior[7]&&touched.some((t,j)=>t&&values[j]!=='');
        restored[owner].push({...row,base:base.base,values,touched,extra,gear:row.loadChanged?row.gear:base.gear});
      }
    }
    const rows=q.rows.map(r=>restored[r.owner].shift()||r).concat(...restored);
    return rows.length<=200?{rows,recover}:null;
  }
  function openPlan(index,text,key='',cardIndex){
    const day=getPlanDays()[index];
    if(!day)throw Error('找不到训练日');
    const cards=cache.get(index)?.cards||planCards(day,index,getDailyLogs(),getPlanChecks());
    const card=cardIndex!=null?cards[Number(cardIndex)]:cards.find(c=>c.key===key||c.text===text);
    if(!card||key&&card.key!==key)throw Error('计划已变化，请刷新页面');
    if(!card.items.length){alert('这项提醒只需勾选。');return;}
    quick=makeQuick(index,card);
    dirty=false;
    let saved;
    try{saved=drafts.read(quick.id);}catch{quick.draftError='无法读取本机草稿';}
    if(saved){
      const match=matchDraft(saved,quick);
      quick.version=saved.version;
      if(match?.recover&&card.done){
        // Repair the old "0 draft sets / already checked" case on first use.
        // Never rewrite an unrelated log just because the page was loaded.
        try{
          ui.savePlanChecks(card.items.map(r=>r.key),true,{card});
          const updated=cache.get(index).cards.find(c=>c.group===card.group);
          quick=makeQuick(index,updated);
        }catch(err){quick.draftError=err.message;}
      }else if(match){
        Object.assign(quick,{count:match.recover?Math.max(quick.count,saved.count):saved.count,rows:match.rows});
      }else{
        // A real edit of the plan or a later measurement takes precedence.
        // Keep the old values visible in context without a blocking dialog.
        quick.unmatched=saved;
      }
    }
    renderQuick();
  }
  function draftError(message){
    if(!quick)return;
    quick.draftError=message;
    if($('te-status'))$('te-status').textContent=message;
  }
  function currentDraft(q){
    if((drafts.read(q.id)?.version??null)===q.version)return true;
    draftError('草稿已在其他页面更新，请重新打开');
    return false;
  }
  function persist(){
    clearTimeout(delay);
    const q=quick;
    if(!q||!dirty||q.scope!==scope())return true;
    try{
      if(!currentDraft(q))return false;
      const version=C.uid('draft');
      drafts.write(q.id,{signature:q.signature,stamp:stamp(q.card),version,rows:q.rows,count:q.count});
      if(window.TrainingVault?.cache)queueAutoSync('逐组草稿更新');
      q.card.draft={rows:q.rows,count:q.count};
      q.version=version;dirty=false;
      if(q.draftError)draftError('');
      return true;
    }catch{
      draftError('暂存失败，请保存组数');return false;
    }
  }
  function changed(typing=false){
    dirty=true;
    clearTimeout(delay);
    if(typing)delay=setTimeout(persist,240);
    else persist();
    refreshEstimate();
  }
  function cancelQuick(){
    const q=quick;
    if(!q||q.saving||view!=='record'||qClosed())return;
    // A different tab may already have saved a newer draft. Cancel only
    // the version from this sheet, and never touch the committed daily log.
    if(q.version&&q.scope===scope()&&drafts.read(q.id)?.version===q.version){
      drafts.clear(q.id);
      if(window.TrainingVault?.cache)queueAutoSync('已取消逐组草稿');
    }
    clearTimeout(delay);dirty=false;
    readCardDraft(q.card,q.date);
    closeSheet();
    refreshEstimate();
  }
  async function saveQuickGroups(){
    const q=quick;
    if(!q||q.saving||view!=='record'||$('te-overlay').hidden)return;
    if(q.scope!==scope())throw Error('账号已切换，请重新打开');
    if(!countValid())throw Error('组数请输入 0–200 的整数');
    if(Number($('quick-count-0').value)!==q.count)adjustCount();
    // Final writes, including auto-completion, must use the same draft revision as autosave.
    if(!currentDraft(q))return;
    const rows=q.rows.slice(0,q.count);
    for(const [i,row] of rows.entries()){
      try{
        readValues(row,q.action);
        checkedGear(row,q.action);
        if(row.pendingWeight)throw Error('请确认手填重量或选择跳过');
      }catch(e){throw Error('第 '+(i+1)+' 组，'+e.message);}
    }
    q.saving=true;
    try{
      const input=JSON.stringify([q.version,q.count,rows]);
      const recovery=saveTrainingCheck(()=>{
        if(quick!==q||view!=='record'||qClosed()||q.scope!==scope()||
            input!==JSON.stringify([q.version,q.count,q.rows.slice(0,q.count)]))throw Error('输入已变化，请核对后重新保存');
        const logs=getDailyLogs(),state=cardState(q.dayIndex,q.card,logs);
        if(state.signature!==q.signature)throw Error('记录已变化，请收起后重新打开核对');
        commitCard(state,logs,rows,q.version?[{id:q.id,version:q.version}]:[]);
      });
      if(recovery)await recovery;
      dirty=false;clearTimeout(delay);
      quick=null;closeSheet();
    }catch(e){q.saving=false;throw e;}
  }

  function unmatchedDraft(){
    const previous=quick.unmatched?.rows;
    return previous?`<details class="wo-trend"><summary>查看未合并的旧草稿</summary><div class="wo-log">${previous.map((r,i)=>
      `<div><b>第 ${i+1} 组</b><span>${esc(W.weightText(r?.gear))}</span><span>${esc(C.list(r?.values).join(' / '))}</span></div>`).join('')}</div></details>`:'';
  }
  function displayGoal(q){
    // A saved over-target set in one old slot cannot replace a missing set in another.
    return q.sources.length>1?q.target:q.goal;
  }
  function renderQuick(){
    const q=quick,name=esc(q.action.displayName),{dose}=q.sources[0].spec;
    const singleDose=q.sources.every(({spec})=>JSON.stringify(spec.dose)===JSON.stringify(dose));
    const goal=singleDose&&dose?.amount?(dose.perSide?'每侧 ':'每组 ')+dose.amount+' '+dose.unit:'';
    panel('record','记录组数',`<div class="wo-counter">
      <div class="wo-row"><label for="quick-count-0">${name}</label><small>${esc(goal)}</small></div>
      <div class="te-quick-input" role="group" aria-label="${name}组数">
        ${btn('step-groups',renderStepIcon(false),'btn-outline',`data-step="-1" aria-label="${name}减少一组"`)}
        <div class="wo-value"><input id="quick-count-0" data-quick-count="0" type="number" inputmode="numeric" min="0" max="200" step="1" required value="${q.count}" aria-label="${name}完成组数"><b>/ ${displayGoal(q)} 组</b></div>
        ${btn('step-groups',renderStepIcon(true),'btn',`data-step="1" aria-label="${name}增加一组"`)}
      </div>
      <div id="wo-now"></div>
      ${settingRow('wo-details','逐组设置',(q.profile?'器材与':'')+(q.action.recordingMode==='time'?'时长':'次数'))}
    </div><div class="wo-note">${icon('clock',15)}<span id="wo-current-eta"></span></div>
    <div id="quickTimerSlot"></div>`,btn('wo-cancel','取消记录')+btn('save-quick-groups','保存组数','btn'));
    attachTimer();
    paintCount();
    setClock();
  }
  function paintCount(){
    const q=quick;
    $('quick-count-0').style.width=Math.max(1,String(q.count).length)+'.2ch';
    const i=Math.min(q.count,q.rows.length-1),row=q.rows[i];
    $('wo-now').innerHTML=q.profile?settingRow('wo-pick',`第 ${i+1} 组器材`,row.gear?esc(W.weightText(row.gear)):'选择器材',
      `data-index="${i}"`):'';
    $('te-status').textContent=q.draftError;
    refreshEstimate();
  }
  function countValid(){
    const input=$('quick-count-0');
    return !!input?.validity.valid&&input.value!=='';
  }
  function adjustCount(){
    if(!countValid()){$('te-status').textContent='请输入 0–200 的整数';return;}
    quick.count=Number($('quick-count-0').value);
    extendRows(quick,quick.count);
    paintCount();
    changed();
  }
  function step(button){
    if(!quick||view!=='record'||$('te-overlay').hidden)return;
    if(!countValid())throw Error('组数请输入 0–200 的整数');
    const input=$('quick-count-0'),before=Number(input.value),delta=Number(button.dataset.step);
    input.value=stepCounter(before,delta,200);
    if(before===Number(input.value))return;
    adjustCount();
    if(delta===1&&before+1===quick.target)return saveQuickGroups();
  }
  function showDetails(){
    const q=quick,time=q.action.recordingMode==='time',unit=time?'秒':'次';
    const groups=q.rows.slice(0,Math.max(displayGoal(q),q.count)).map((row,i)=>{
      const label='第 '+(i+1)+' 组',state=i<q.count?'已记':i===q.count?'下一组':'待记';
      const load=q.profile?btn('wo-pick',`${row.gear?esc(W.weightText(row.gear)):'选择器材'}${icon('next',13)}`,
        'btn-outline wo-picker',`data-index="${i}" aria-label="${label}器材 ${esc(W.weightText(row.gear))}"`):'';
      const values=row.values.map((v,j)=>{
        const side=row.values.length===2?(j?'右':'左'):'';
        return `<label>${side}<input type="number" min="${side?0:time?0.001:1}" step="${time?'any':'1'}" inputmode="${time?'decimal':'numeric'}"
          data-wo-row="${i}" data-wo-field="${j}" value="${esc(v)}" aria-label="${label}${side}${time?'秒数':'次数'}" placeholder="—">${unit}</label>`;
      }).join('');
      return `<div class="wo-group"><div><b>${label}</b><small class="${i===q.count?'wo-next':''}">${state}</small></div>${load}<div class="wo-fields">${values}</div></div>`;
    }).join('');
    panel('details','逐组设置',`<div class="wo-row"><h3 class="wo-caption">${esc(q.action.displayName)}</h3><small>已记 ${q.count} / ${displayGoal(q)} 组</small></div>
      <div class="wo-list ${q.profile?'':'wo-plain'}"><div class="wo-group wo-title"><span>组次</span>
      ${q.profile?`<span>${q.profile.kinds.length===1&&q.profile.kinds[0]==='dumbbell'?'每只重量':'器材'}</span>`:''}
      <span>${time?'时长':'次数'}</span></div>${groups}</div>${unmatchedDraft()}`,
      btn('wo-back','返回记录组数'),back(),btn('wo-back','完成','btn wo-small'));
    $('te-status').textContent=q.draftError;
    $('te-overlay').querySelector('.te-sheet-body').scrollTop=q.detailTop||0;
  }
  function input(t){
    if(!quick||qClosed())return;
    if(t.matches('[data-quick-count]'))adjustCount();
    if(t.matches('[data-wo-row]')){
      const row=quick.rows[Number(t.dataset.woRow)],j=Number(t.dataset.woField);
      row.values[j]=t.value;row.edited=true;
      (row.touched??=[])[j]=true;
      (row.invalid??=[])[j]=!t.validity.valid;
      changed(true);
    }
    if(t.id==='wo-manual'&&selection?.index!=null){
      const row=quick.rows[selection.index];
      row.pendingWeight=t.value;
      row.pendingKind=selection.kind;
      changed(true);
    }
  }
  function qClosed(){return $('te-overlay').hidden;}

  function profileForEntry(e){
    const action=getExerciseLibrary().find(a=>a.exerciseKey===e.exerciseKey);
    return W.recordProfile({...action,displayName:action?.displayName||e.displayNameSnapshot,
      equipmentCount:e.equipmentCount||action?.equipmentCount,recordingMode:e.mode,laterality:e.laterality});
  }
  function editorPicker(e,s,i){
    if(!profileForEntry(e))return '';
    const gear=W.readWeight(s);
    return btn('wo-edit-pick',`${gear?esc(W.weightText(gear,true)):'选择器材'}${icon('next',14)}`,
      'btn-outline wo-picker',`data-id="${esc(s.id)}" data-index="${i}" aria-label="第 ${i+1} 组器材 ${esc(W.weightText(gear))}"`);
  }
  function openLibrary(title,body){
    if(quick||view||editorEntry())return false;
    panel('plan-library',title,body);
    return true;
  }
  function openPreset({action,values,onSave}){
    const profile=W.recordProfile(action);
    if(!profile||!values.length||quick||view)return;
    preset={action,profile,values:values.slice(),onSave,top:0};
    showPreset();
  }
  function showPreset(){
    const {action,profile,values,top}=preset,inventory=stock();
    const row=(i,name,value)=>btn('wo-preset-pick',`<strong>${name}</strong><span>${esc(value)}</span>${icon('next',15)}`,
      'wo-item',`data-index="${i}"`);
    const all=values.length>1?row(-1,'全部组',W.presetSummary(values,profile,inventory)):'';
    const sets=values.map((g,i)=>row(i,'第 '+(i+1)+' 组',W.presetSummary([g],profile,inventory))).join('');
    panel('preset','预设器材',`<h3 class="wo-caption">${esc(action.displayName)}</h3><div class="wo-list wo-presets">${all}${sets}</div>`,
      btn('close','取消')+btn('wo-preset-save','完成','btn'));
    $('te-overlay').querySelector('.te-sheet-body').scrollTop=top;
  }
  function pickPreset(index){
    priorView='preset';
    preset.top=$('te-overlay').querySelector('.te-sheet-body').scrollTop;
    const {values,profile}=preset;
    const gear=index>=0?values[index]:values.every(g=>JSON.stringify(g)===JSON.stringify(values[0]))?values[0]:null;
    selection={profile,index,gear,kind:profile.kinds.includes(gear?.kind)?gear.kind:profile.kinds[0],input:''};
    showPick();
  }
  function savePreset(){
    const inventory=stock();
    const values=preset.values.map((g,i)=>{
      try{return W.resolveGear(preset.profile,inventory,g);}catch{throw Error('第 '+(i+1)+' 组器材已变化，请重新选择或清除');}
    });
    preset.onSave(values);
    closeSheet();
  }
  function openPick(b,editor=false){
    const i=Number(b.dataset.index);
    priorView=editor?'editor':view;
    if(view==='details')quick.detailTop=$('te-overlay').querySelector('.te-sheet-body').scrollTop;
    const entry=editor?editorEntry():null,id=editor?b.dataset.id:null;
    const profile=editor?profileForEntry(entry):W.recordProfile(quick.sources[quick.rows[i].owner].spec.action);
    const row=editor?null:quick.rows[i];
    const gear=editor?W.readWeight(entry.sets.find(s=>s.id===id)):row.gear;
    const kind=[row?.pendingKind,gear?.kind].find(k=>profile.kinds.includes(k))||profile.kinds[0];
    selection={profile,index:i,id,gear,kind,input:row?.pendingWeight||''};
    showPick();
  }
  function showPick(){
    returnView='';
    const {profile,gear,kind,index}=selection;
    const options=W.available(profile,stock());
    const option=(id,label,selected,key='')=>btn('wo-use',`${key?icon(key,20):''}<strong>${label}</strong>${selected?icon('check'):''}`,
      'wo-item',`data-choice="${id}" aria-pressed="${selected}"`);
    const choices=options.map(g=>option(g.id,esc(W.weightText(g,true)),g.kind===gear?.kind&&g.kg===gear.kg&&g.count===gear.count,g.kind)).join('');
    const current=W.item(kind);
    const types=profile.kinds.length>1?`<div class="wo-types">${profile.kinds.map(k=>
      btn('wo-kind',W.item(k).name,'btn-outline wo-small',`data-kind="${k}" aria-pressed="${k===kind}"`)).join('')}</div>`:'';
    const manual=!current||options.some(g=>g.kg!=null)?'':`<div class="wo-manual">${types}<label for="wo-manual">${current.name} · ${current.unit}</label><div class="wo-input">
      <input id="wo-manual" type="number" min="0.001" max="9999" step="0.001" inputmode="decimal" placeholder="手填重量"
        value="${esc(selection.input||(gear?.source==='manual'&&gear.kind===kind?gear.kg:''))}"><span>kg${kind==='dumbbell'&&profile.pair?' × 2':''}</span>
        ${btn('wo-use','确定','btn wo-small','data-choice="manual"')}</div></div>`;
    const skip=priorView==='preset'?'不预设':profile.kinds.length?'不记重量':'不记器材';
    panel('pick',index<0?'全部组器材':'第 '+(index+1)+' 组器材',`<div class="wo-row"><h3 class="wo-caption">${options.length?'可用器材':'暂无匹配的器材'}</h3>${btn('wo-manage','我的器材'+icon('next',14),'wo-link')}</div>
      ${manual}<div class="wo-list">${choices}
      ${profile.body?option('body','自重',gear?.kind==='body'):''}${option('none',skip,!gear)}</div>`,'',back(),'');
  }
  function selectGear(id){
    const {index,kind,profile}=selection;
    const result=W.choice(profile,stock(),id,Number($('wo-manual')?.value),kind);
    if(priorView==='preset'){
      if(index<0)preset.values.fill(result);
      else preset.values[index]=result;
      goBack();return;
    }
    if(priorView==='editor'){
      const target=selection.id;
      selection=null;view='';
      applyEditorLoad(target,result);
      return;
    }
    Object.assign(quick.rows[index],{gear:result,loadChanged:true,edited:true,pendingWeight:'',pendingKind:''});
    changed();goBack();
  }
  function goBack(){
    switch(view){
      case 'specs':if(adding.origin==='inventory')showInventory();else showCatalogue();break;
      case 'catalogue':showInventory();break;
      case 'inventory':if(returnView==='pick')showPick();else closeSheet();break;
      case 'pick':
        selection=null;
        if(priorView==='editor'){view='';ui.renderEditor();}
        else if(priorView==='preset')showPreset();
        else if(priorView==='details')showDetails();
        else renderQuick();
        break;
      case 'details':
        for(const [i,row] of quick.rows.slice(0,Math.max(displayGoal(quick),quick.count)).entries()){
          try{readValues(row,quick.action);}catch(e){throw Error('第 '+(i+1)+' 组，'+e.message);}
        }
        renderQuick();break;
      default:closeSheet();
    }
  }

  function stamp(card){
    return JSON.stringify(card.items.map(({key,slot,text,spec})=>[key,slot,text,spec.plannedGroups,spec.sets.map(s=>[s.id,s.revisionId])]));
  }
  function readCardDraft(card,date){
    const id=drafts.key(date,card.group);
    card.draft=null;
    try{
      const d=drafts.read(id);
      if(d?.stamp===stamp(card)&&Number.isInteger(d.count)&&d.count>=0&&d.count<=d.rows.length)card.draft=d;
    }catch{}
  }
  function remaining(card,progress){
    if(!card.items.length||card.done&&!progress)return [];
    const sources=card.items;
    const goal=sources.reduce((n,x)=>n+Math.max(x.spec.plannedGroups,x.spec.sets.length),0);
    if(!Number.isInteger(goal)||goal>200)return [];
    const count=progress?.count??card.actual,rows=progress?.rows||initialRows(sources).rows;
    const durations=[];
    for(let i=count;i<goal;i++){
      const row=rows[i],spec=sources[row?.owner]?.spec;
      if(!spec)continue;
      if(spec.action.recordingMode==='time'){
        const seconds=row.values.reduce((total,v)=>total+Number(v||0),0);
        durations.push(seconds>0?seconds:null);
      }else durations.push(45*(spec.action.laterality==='unilateral'?2:1));
    }
    return durations;
  }

  // Persist only the association with the running timer. Controls and time values belong to the timer tool.
  const timerKey='gain-workout-rest-owner-v1';
  function ownTimer(owner){
    timerOwner=owner;
    try{
      if(owner)sessionStorage.setItem(timerKey,JSON.stringify({...owner,scope:scope()}));
      else sessionStorage.removeItem(timerKey);
    }catch{}
  }
  function readTimerOwner(){
    try{
      const stored=JSON.parse(sessionStorage.getItem(timerKey)||'null');
      timerOwner=stored?.scope===scope()?stored:null;
    }catch{timerOwner=null;}
  }
  readTimerOwner();

  function rest(date,card){
    if(!timerOwner||timerOwner.date!==date||(card&&timerOwner.group!==card.group))return 0;
    const ms=timerRunning?timerEndAt-Date.now():timerRemainingMs;
    return Math.max(0,Math.ceil(ms/1000))||0;
  }
  function refreshEstimate(){
    const q=quick;
    if(q&&view==='record'&&$('wo-current-eta')){
      const durations=remaining(q.card,q);
      const seconds=W.estimate([{durations}],rest(q.date,q.card));
      $('wo-current-eta').textContent=!durations.length?'本动作已达标':durations.includes(null)?'本动作还剩 '+durations.length+' 组':'本动作约剩 '+W.timeText(seconds);
    }
    const targets=document.querySelectorAll('[data-day-eta],[data-coach-eta]');
    if(!targets.length)return;
    const day=session&&cache.get(Number(session.dayIndex));
    const visible=day&&day.date===session.date;
    let text='';
    if(visible){
      const actions=day.cards.map(card=>{
        const current=q&&q.scope===scope()&&q.date===day.date&&q.card.group===card.group;
        return {durations:remaining(card,current?q:card.draft)};
      });
      const seconds=W.estimate(actions,rest(day.date));
      const groups=actions.reduce((n,a)=>n+a.durations.length,0);
      const end=new Date(Date.now()+seconds*1000);
      const at=[end.getHours(),end.getMinutes()].map(x=>String(x).padStart(2,'0')).join(':');
      text=!groups?'本次训练已达标':actions.some(a=>a.durations.includes(null))?`本次还剩 ${groups} 组`:
        `本次约剩 ${W.timeText(seconds)} · 预计 ${at} 结束`;
    }
    for(const el of targets){
      el.hidden=!(visible&&Number(el.dataset.dayEta??el.dataset.coachEta)===Number(session.dayIndex));
      if(!el.hidden&&el.textContent!==text)el.textContent=text;
    }
  }
  function setClock(){
    clearInterval(clock);clock=0;
    if(!document.hidden&&(session||quick))clock=setInterval(refreshEstimate,1000);
    refreshEstimate();
  }
  // The countdown remains the original tool. Observe its owner without driving the clock.
  document.addEventListener('click',event=>{
    const b=event.target.closest('#timerStartBtn,#timerResetBtn,#timerPauseBtn,[data-timer-preset]');
    if(!b)return;
    if(b.id==='timerStartBtn'&&!timerRunning){
      ownTimer(view==='record'&&quick?{date:quick.date,group:quick.card.group}:null);
    }else if(b.id==='timerResetBtn'||b.hasAttribute('data-timer-preset'))ownTimer(null);
    queueMicrotask(refreshEstimate);
  },true);

  const preference=()=>localStorage.getItem(wakeKey)==='1';
  const wake=W.wakeManager({
    request:navigator.wakeLock?.request?()=>navigator.wakeLock.request('screen'):null,
    update(value){wakeState=value;updateSwitch();}
  });
  function updateSwitch(){
    if(view!=='settings')return;
    const on=preference();
    const labels={idle:'开始训练后生效',pending:'正在申请',active:'常亮中',released:'系统已暂停常亮',blocked:'系统未允许常亮',unavailable:'当前浏览器不支持常亮'};
    $('wo-switch')?.setAttribute('aria-checked',String(on));
    if($('wo-wake-state'))$('wo-wake-state').textContent=!on?'已关闭':!navigator.wakeLock?.request?labels.unavailable:labels[wakeState];
    if($('wo-retry'))$('wo-retry').hidden=!(on&&['released','blocked'].includes(wakeState));
  }
  function setWake(enabled){
    localStorage.setItem(wakeKey,enabled?'1':'0');
    syncWake();
  }
  function toolSettings(button){
    const card=button.closest('.card'),form=card.querySelector('.tool-settings-body');
    if(!form)return;
    button.focus({preventScroll:true});
    panel('tool-settings',card.querySelector('h2').textContent,form);
    if(form.id==='cloudSyncBody')void refreshCloudUi();
    if(form.id==='storageBody')window.TrainingHistory?.renderStorage();
    if(form.id==='healthBody')window.AppleHealth?.refresh(true);
  }
  // Only choices and opaque review handles live here. The sync layer owns the snapshots,
  // stale checks, backups and writes. Closing the sheet drops all pending UI decisions.
  let review=null;
  const reviewBack=(cmd='wo-cloud-list',label='返回核对目录')=>round(cmd,label,'back');
  const reviewHold=()=>btn('close','暂不处理');
  const reviewNote=text=>'<p class="wo-review-note">'+esc(text)+'</p>';
  const reviewBox=(title,detail,style='')=>'<div class="wo-list wo-review-box '+style+'"><strong>'+esc(title)+'</strong>'+
    (detail?'<small>'+esc(detail)+'</small>':'')+'</div>';
  const reviewLines=lines=>lines?.length?'<ul class="wo-list wo-review-lines">'+
    lines.map(line=>'<li>'+esc(line)+'</li>').join('')+'</ul>':'';
  const reviewDone=()=>review.editable&&review.report.items.every(item=>review.choices.has(item.id));
  const reviewUndoable=()=>review.report.receipt?.id&&review.report.receipt.canUndo&&!['missing_baseline','blocked'].includes(review.report.status);
  const reviewPreview=()=>btn('wo-cloud-preview','预览变更','btn',reviewDone()?'':'disabled');
  const reviewKinds={plan:'当天计划',set:'训练组',history:'历史实练',template:'训练模板',schedule:'训练顺序',equipment:'我的器材',other:'其他差异'};
  const reviewReason=item=>item.reason+(item.affectedSets>0?' · 影响 '+item.affectedSets+' 组':'');
  function reviewPanel(page,title,body,foot,left=''){
    panel('cloud-'+page,title,'<div id="wo-cloud-report" class="wo-review">'+body+'</div>',foot,left);
    const heading=$('te-overlay').querySelector('.wo-head h2');
    if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});}
  }
  async function reviewRequest(title,request,success,writing=false){
    const state=review,owner=scope();
    reviewPanel('wait',title,'<div role="status">'+reviewBox(writing?'正在核对版本并处理…':'正在只读核对本机与云端…',
      writing?'请稍候，关闭页面不会取消已确认的操作。':'本次查看不会上传或恢复数据。')+'</div>','');
    const active=()=>review===state&&view==='cloud-wait';
    try{
      const result=await request();
      if(active()&&scope()!==owner)throw Error('账号已切换，请重新核对。');
      if(active())success(result);
    }catch(error){
      if(!active())return;
      review=null;
      const stale=error?.code==='STALE'||/过期|版本已变|有新修改/.test(error?.message);
      const detail=/^[\u4e00-\u9fff]/.test(error?.message)?error.message:'请检查网络和登录状态。';
      reviewPanel('error',stale?'预览已过期':'需要重新核对',
        reviewBox(stale?'原选择已失效':'无法确认结果',detail,'wo-review-warn')+
        reviewNote(writing?'请先核对两端及最近回执，避免重复提交。':'重新核对将读取双方的最新版本。'),
        reviewHold()+btn('wo-cloud-inspect','重新核对','btn'),reviewBack('wo-cloud-back','返回云同步'));
    }
  }
  function inspectCloud(){
    if(!window.TrainingReview?.inspect)return inspectCloudSummary();
    review={choices:new Map()};
    return reviewRequest('同步冲突详情',()=>window.TrainingReview.inspect(),report=>{
      const items=report.items||[];
      const ids=new Set(items.map(item=>item.id));
      const editable=report.status==='needs_review'&&!!report.token&&items.length>0&&ids.size===items.length&&
        items.every(item=>item.id&&item.options?.length);
      const groups=new Map();
      items.forEach((item,i)=>{
        const label=item.date||reviewKinds[item.kind]||reviewKinds.other;
        if(!groups.has(label))groups.set(label,[]);
        groups.get(label).push(i);
      });
      const dated=key=>/^\d{4}-\d{2}-\d{2}$/.test(key);
      const sections=Array.from(groups).sort(([a],[b])=>Number(dated(b))-Number(dated(a))||a.localeCompare(b,'zh'));
      Object.assign(review,{report,sections,editable,order:sections.flatMap(([,indexes])=>indexes)});
      reviewList();
    });
  }
  function reviewList(){
    if(review.completed)return reviewReceipt(review.report.receipt,review.wasUndo);
    const {report,sections,choices,editable}=review;
    review.preview=null;
    const {status,items,receipt}=report;
    const heading={idle:'本机与云端一致',safe:'可安全合并',needs_review:'有变更待核对',
      blocked:'已暂停同步',missing_baseline:'缺少可核对的共同版本'}[status]||'暂时无法核对';
    const banner=reviewBox(heading,report.message,editable||status==='idle'||status==='safe'?'':'wo-review-warn');
    const directory=sections.map(([label,indexes])=>{
      const links=indexes.map(i=>{
        const item=items[i],option=item.options?.find(o=>o.value===choices.get(item.id));
        return btn('wo-cloud-item','<span><strong>'+esc(item.title)+'</strong><small>'+esc(reviewReason(item))+'</small></span>'+
          (option?'<b>'+esc(option.label)+'</b>':'')+icon('next',17),'wo-item wo-review-link','data-index="'+i+'"');
      });
      return '<h3 class="wo-caption">'+esc(label)+'</h3><div class="wo-list">'+links.join('')+'</div>';
    }).join('');
    const count=editable?reviewNote('已选 '+choices.size+' / '+items.length+' 项。全部选好后再预览，暂缓期间仍可在本机记录。'):
      status==='needs_review'?reviewNote('本批有无法核对的项目，暂时不能提交。'):'';
    const at=Date.parse(receipt?.at);
    const last=receipt?.id?'<details class="wo-review-receipt"><summary>最近回执'+
      (Number.isFinite(at)?' · '+esc(new Date(at).toLocaleString('zh-CN')):'')+'</summary>'+
      reviewBox('操作编号',receipt.id)+reviewLines(receipt.changes)+'</details>'+
      (reviewUndoable()?btn('wo-cloud-undo','预览撤销','btn-outline full'):''):'';
    const foot=editable?reviewHold()+reviewPreview():btn('close','关闭')+btn('wo-cloud-inspect','重新核对','btn');
    const bulk=editable&&report.bulk?reviewNote('仅统一处理下方冲突。两端独立新增和修改仍会合并。')+
      '<div class="tool-row">'+btn('wo-cloud-local','以本机为准')+btn('wo-cloud-remote','以云端为准')+'</div>':'';
    const recovery=['missing_baseline','blocked'].includes(status)&&window.TrainingReview.replacementPreview?
      btn('wo-cloud-download','下载云端副本','btn-outline full')+btn('wo-cloud-backups','备份与恢复','btn-outline full'):'';
    reviewPanel('list','同步冲突详情',banner+bulk+recovery+count+directory+reviewLines(report.changes)+last,foot,
      reviewBack('wo-cloud-back','返回云同步'));
    if(review.index!=null)$('wo-cloud-report').querySelector('[data-index="'+review.index+'"]')?.focus();
  }
  function reviewDetail(index){
    const {report,choices,editable,order}=review;
    const item=report.items[index];
    if(!item)return;
    review.index=index;
    const options=editable?item.options:[];
    const selected=options.find(o=>o.value===choices.get(item.id));
    const labels=item.kind==='history'?['实练来源','训练目标']:['本机','云端'];
    const pair='<div class="wo-review-pair">'+['local','cloud'].map((side,i)=>
      '<div><small>'+labels[i]+'</small><strong>'+esc(item[side]??'暂无内容')+'</strong></div>').join('')+'</div>';
    const buttons=options.map((o,n)=>btn('wo-cloud-pick',esc(o.label),'btn-outline wo-small',
      'data-index="'+n+'" aria-pressed="'+(o===selected)+'"')).join('');
    const detail=['history','plan'].includes(item.kind)?'实际记录':'影响范围';
    const actual=item.actual?'<div class="wo-review-actual"><strong>'+detail+'</strong><small>'+esc(item.actual)+'</small></div>':'';
    const comparison='<div class="wo-list wo-review-compare">'+pair+actual+'</div>';
    const actions=editable?'<div class="wo-review-options">'+buttons+'</div><div role="status">'+
      reviewNote(selected?selected.label+' · '+selected.effect:'只选择这一项。预览并确认后才会写入。')+'</div>':'';
    const label=[item.date,reviewKinds[item.kind]||reviewKinds.other].filter(Boolean).join(' · ');
    const progress='<div class="wo-row"><strong>'+esc(label)+'</strong><small>'+(order.indexOf(index)+1)+' / '+order.length+'</small></div>';
    const next=reviewDone()?reviewPreview():btn('wo-cloud-next','下一项','btn',selected?'':'disabled');
    reviewPanel('detail',item.kind==='history'?'核对历史实练':'核对同步项目',
      progress+reviewBox(item.title,reviewReason(item))+comparison+actions,
      editable?reviewHold()+next:btn('wo-cloud-list','返回目录'),reviewBack());
  }
  function reviewPick(index){
    if(!review.editable)return;
    const item=review.report.items[review.index],option=item.options[index];
    if(!option)return;
    if(review.choices.get(item.id)===option.value)review.choices.delete(item.id);
    else review.choices.set(item.id,option.value);
    const scroll=$('te-overlay').querySelector('.te-sheet-body').scrollTop;
    reviewDetail(review.index);
    $('te-overlay').querySelector('.te-sheet-body').scrollTop=scroll;
    $('wo-cloud-report').querySelector('[data-index="'+index+'"]')?.focus({preventScroll:true});
  }
  function reviewBeforeWrite(undo){
    const {report,choices,order}=review;
    if(!(undo?reviewUndoable():reviewDone()))return;
    const heading=undo?'撤销前预览':'确认前预览';
    return reviewRequest(heading,()=>undo?window.TrainingReview.undoPreview(report.receipt.id):
      window.TrainingReview.preview(report.token,Object.fromEntries(choices)),preview=>{
      if(!preview.token||!preview.changes?.length)throw Error('未能核对具体变更，请重新检查。');
      review.preview=preview;review.undo=undo;review.ack=false;
      const selected=undo?reviewBox('将撤销这次操作',report.receipt.id):order.map(i=>{
        const item=report.items[i],option=item.options.find(o=>o.value===choices.get(item.id));
        return reviewBox([item.date,item.title].filter(Boolean).join(' · '),option.label+' · '+option.effect);
      }).join('');
      const detail='<h3 class="wo-caption">本次变更</h3>'+reviewLines(preview.changes)+
        reviewNote('确认后将核验双方版本。写入记录前会备份受影响的内容。若有新增修改，需重新核对。')+
        btn('wo-cloud-ack','已核对以上变更','btn-outline wo-small full','aria-pressed="false"');
      reviewPanel('preview',heading,selected+detail,btn('wo-cloud-list',undo?'取消撤销':'返回修改')+
        btn('wo-cloud-commit',undo?'确认撤销':'确认应用','btn','disabled'),reviewBack());
    });
  }
  function reviewCommit(){
    if(!review.ack||!review.preview?.token)return;
    if(review.replace&&!confirm(['server','upload'].includes(review.replace)?'再次确认，确定完整替换云端存档吗？':'再次确认，确定替换本机存档吗？不会上传本机内容。'))return;
    const {undo,preview}=review;
    review.preview=null;review.ack=false;
    return reviewRequest(undo?'正在撤销':'正在应用',()=>window.TrainingReview.commit(preview.token),
      receipt=>reviewReceipt(receipt,undo),true);
  }
  function reviewReceipt(receipt,undo){
    review={report:{receipt},completed:true,wasUndo:undo};
    reviewPanel('receipt',undo?'已撤销变更':receipt.canUndo?'已应用变更':'已完成核对',
      reviewBox('操作回执',receipt.id)+reviewLines(receipt.changes)+
      (!undo?reviewNote('重新核对可查看仍需确认的历史实练。')+btn('wo-cloud-inspect','重新核对','btn-outline full'):'')+
      (receipt.canUndo?reviewNote('已保存本次备份。撤销前会核对后续修改。'):''),
      (receipt.canUndo?btn('wo-cloud-undo','预览撤销'):'')+btn('close','完成','btn'));
  }
  async function removeDeviceCopy(){
    const uid=cloudAccount;
    if(!uid||!window.TrainingVault.active(uid))return;
    if(readSyncMarker().dirty){
      if(!confirm('此设备还有未上传的修改。先导出本机备份吗？取消将保留原件。'))return;
      downloadJson('移除本机副本前的训练记录.json',checkpointContent(appState.load()));
    }
    if(!confirm('将移除此账号在本机的副本、草稿和备份。云端内容不会改变。确认已妥善保存需要的内容吗？'))return;
    try{
      await withCloudSyncLock(async()=>{
        if(cloudAccount!==uid||!window.TrainingVault.active(uid)||autoSyncInFlight)throw Error('账号或同步状态已变化。');
        await window.TrainingVault.removeLocal(uid);
        location.reload();
      });
    }catch{alert('移除未完整完成，请刷新并重新检查。');}
  }
  function showSource(kind,id){
    review={choices:new Map()};
    const title=kind==='legacy'?'旧版待认领存档':'本机游客训练';
    return reviewRequest(title,()=>window.TrainingCopies.list(kind,id),result=>{
      review.source=result;review.selected=new Set();review.sameSession=new Set();review.sourceTitle=title;
      sourceList();
    });
  }
  function sourceList(){
    const {source,selected,sourceTitle}=review;
    const options=source.guests.length>1?source.guests.map((id,i)=>btn('wo-cloud-source','游客存档 '+(i+1),
      'btn-outline wo-small','data-index="'+i+'" aria-pressed="'+(id===source.id)+'"')).join(''):'';
    const rows=source.items.map((item,i)=>{
      if(item.comparison){
        const same=review.sameSession.has(i),both=selected.has(i);
        return '<div class="wo-item"><div><strong>'+esc(item.title)+'</strong><small>'+esc(item.comparison)+'</small>'+
          '<div class="wo-review-options">'+
          btn('wo-cloud-same','同一次',(same?'btn':'btn-outline')+' wo-small','aria-pressed="'+same+'" data-index="'+i+'"')+
          btn('wo-cloud-select','两次都做了',(both?'btn':'btn-outline')+' wo-small','aria-pressed="'+both+'" data-index="'+i+'"')+
          '</div><small>'+(same?'保留账号原记录，本次跳过。':both?'将来源训练追加到这一天。':'同日有记录，未选择时跳过。')+'</small></div></div>';
      }
      return btn('wo-cloud-select','<span><strong>'+esc(item.title)+'</strong><small>'+
      esc(item.blocked||item.update||(item.changed?'来源已更新 · ':'')+(item.overlap?(item.type==='date'?'同日有记录，仅当两次都做了才追加':'可能重复，请核对'):'可复制'))+
      '</small></span>'+icon(selected.has(i)?'check':'plus',18),'wo-item wo-review-link',(item.blocked?'disabled ':'')+'aria-pressed="'+selected.has(i)+'" data-index="'+i+'"');
    }).join('');
    const note=source.kind==='legacy'?'请只选择确认属于当前账号的数据。':'可返回游客存档继续训练。';
    reviewPanel('source',sourceTitle,options+reviewBox('复制到 '+source.account,note+' 原件保留，默认顺序和本周安排不变。')+
      (rows?'<div class="wo-list">'+rows+'</div>':reviewNote('暂无未复制的训练内容。'))+
      (source.kind==='guest'?btn('wo-cloud-continue','继续使用此游客存档','btn-outline full'):''),
      reviewHold()+btn('wo-cloud-copy','复制所选（'+selected.size+'）','btn',selected.size?'':'disabled'),reviewBack('wo-cloud-back','返回云同步'));
  }
  function copySource(){
    const {source,selected}=review;
    if(!selected.size)return;
    const note=[...selected].map(i=>source.items[i]);
    if(!confirm('确认将所选 '+selected.size+' 项复制到 '+source.account+'？会带入所需的自定义动作，保留原件。'+
      (note.some(r=>r.update)?'更新选中且未被修改的原副本，保留当前账号其他训练。':'')+
      (note.some(r=>r.overlap)?'已选疑似重复内容。同日训练按追加处理，现有体重和睡眠优先，重名模板另存。':'')+
      (isAutoSyncEnabled()?'复制后按当前账号的自动同步设置上传。':'复制后留在当前账号本机副本。')))return;
    return reviewRequest('复制所选数据',()=>window.TrainingCopies.commit(source.token,[...selected]),count=>{
      reviewPanel('copied','已复制到本机',reviewBox(source.account,'已复制 '+count+' 项，原件仍然保留。'),btn('close','完成','btn'));
    },true);
  }
  function showBackups(){
    review={choices:new Map()};
    return reviewRequest('备份与恢复',()=>window.TrainingReview.backups(),rows=>{
      review.backups=rows;
      const versions=rows.map((r,i)=>btn('wo-cloud-version',
        esc((r.kind==='device'?'本机':'云端')+' · '+new Date(r.at).toLocaleString('zh-CN')),
        'btn-outline full','data-index="'+i+'"')).join('');
      reviewPanel('backups','备份与恢复',
        reviewNote('选择备份后先预览差异。本机备份恢复后会暂停上传。')+
        (versions||reviewBox('还没有可恢复的备份','替换前会保存当前版本。'))+
        '<h3 class="wo-caption">高级操作</h3>'+
        reviewNote('以下操作会完整替换目标存档。只想处理冲突时，请返回同步冲突详情。')+
        btn('wo-cloud-upload','强制上传本机全部数据','btn-outline full')+
        btn('wo-cloud-download','强制下载云端全部数据','btn-outline full')+
        btn('wo-cloud-remove','移除此账号的本机副本','btn-outline full'),
        btn('wo-cloud-back','返回云同步'),reviewBack('wo-cloud-back','返回云同步'));
    });
  }
  function replacePreview(mode,id){
    const title={download:'下载云端副本',upload:'强制上传本机全部数据',server:'恢复云端备份',device:'恢复本机备份'}[mode];
    review={choices:new Map(),replace:mode};
    return reviewRequest(title,()=>window.TrainingReview.replacementPreview(mode,id),preview=>{
      review.preview=preview;review.ack=false;
      reviewPanel('preview',title,
        reviewBox('完整替换 · 请核对目标账号',preview.changes[0],'wo-review-warn')+
        reviewLines(preview.changes.slice(1))+
        reviewNote('会先验证备份和双方版本。备份失败或预览过期将取消替换。')+
        btn('wo-cloud-ack','我已核对替换方向和影响','btn-outline full','aria-pressed="false"'),
        reviewHold()+btn('wo-cloud-commit','确认替换','btn','disabled'),reviewBack('wo-cloud-back','返回云同步'));
    });
  }
  function bulkPreview(side){
    if(!review?.editable||!review.report.bulk||!['local','cloud'].includes(side))return;
    const choices=new Map();
    for(const item of review.report.items){
      const value=item.kind==='credentials'?'preserve':side;
      if(item.kind==='history'||!item.options.some(o=>o.value===value))return;
      choices.set(item.id,value);
    }
    review.choices=choices;
    return reviewBeforeWrite(false);
  }
  function cloudClick(cmd,b){
    if(cmd==='wo-cloud-inspect'&&view!=='cloud-wait')return inspectCloud();
    if(cmd==='wo-cloud-back'){
      review=null;
      return toolSettings($('cloudSyncCollapseBtn'));
    }
    if(view==='cloud-wait')return;
    if(cmd==='wo-cloud-backups')return showBackups();
    if(cmd==='wo-cloud-download')return replacePreview('download');
    if(cmd==='wo-cloud-guest'||cmd==='wo-cloud-legacy')return showSource(cmd==='wo-cloud-legacy'?'legacy':'guest');
    if(!review)return;
    if(view==='cloud-source'){
      const i=Number(b.dataset.index);
      if(cmd==='wo-cloud-source')return showSource('guest',review.source.guests[i]);
      if((cmd==='wo-cloud-select'||cmd==='wo-cloud-same'&&review.source.items[i]?.comparison)&&review.source.items[i]&&!review.source.items[i].blocked){
        const top=$('te-overlay').querySelector('.te-sheet-body').scrollTop;
        if(cmd==='wo-cloud-same'){
          review.selected.delete(i);
          review.sameSession.add(i);
        }else{
          review.sameSession.delete(i);
          if(review.selected.has(i))review.selected.delete(i);else review.selected.add(i);
        }
        sourceList();
        $('te-overlay').querySelector('.te-sheet-body').scrollTop=top;
        return;
      }
      if(cmd==='wo-cloud-copy')return copySource();
      if(cmd==='wo-cloud-continue'){
        const id=review.source.id;
        return Promise.resolve(window.TrainingVault.flush?.()).then(()=>window.TrainingVault.continueGuest(id));
      }
    }
    if(cmd==='wo-cloud-version'&&view==='cloud-backups'){
      const entry=review.backups[Number(b.dataset.index)];
      if(entry)return replacePreview(entry.kind,entry.id);
    }
    if(cmd==='wo-cloud-upload'&&view==='cloud-backups')return replacePreview('upload');
    if(cmd==='wo-cloud-remove'&&view==='cloud-backups')return removeDeviceCopy();
    if(view==='cloud-list'&&cmd==='wo-cloud-local')return bulkPreview('local');
    if(view==='cloud-list'&&cmd==='wo-cloud-remote')return bulkPreview('cloud');
    if(cmd==='wo-cloud-list'&&['cloud-detail','cloud-preview'].includes(view))return reviewList();
    if(cmd==='wo-cloud-item'&&view==='cloud-list')return reviewDetail(Number(b.dataset.index));
    if(cmd==='wo-cloud-pick'&&view==='cloud-detail')return reviewPick(Number(b.dataset.index));
    if(cmd==='wo-cloud-next'&&view==='cloud-detail'){
      const next=review.order.find(i=>!review.choices.has(review.report.items[i].id));
      if(next!=null)reviewDetail(next);
    }
    if(cmd==='wo-cloud-preview'&&['cloud-list','cloud-detail'].includes(view))return reviewBeforeWrite(false);
    if(cmd==='wo-cloud-undo'&&['cloud-list','cloud-receipt'].includes(view))return reviewBeforeWrite(true);
    if(cmd==='wo-cloud-ack'&&view==='cloud-preview'){
      review.ack=!review.ack;
      b.setAttribute('aria-pressed',String(review.ack));
      $('te-overlay').querySelector('[data-te="wo-cloud-commit"]').disabled=!review.ack;
    }
    if(cmd==='wo-cloud-commit'&&view==='cloud-preview')return reviewCommit();
  }
  async function inspectCloudSummary(){
    panel('cloud-inspect','同步冲突详情','<div id="wo-cloud-report" class="wo-list" role="status">正在只读核对本机与云端…</div>',
      '',round('wo-cloud-back','返回云同步','back'));
    const host=$('wo-cloud-report');
    try{
      const client=await getSupabaseClient();
      const owner=async()=>(await client.auth.getSession()).data?.session?.user?.id;
      const uid=await owner();
      if(!uid)throw Error('请先登录后查看。');
      const read=async()=>{
        const {data,error}=await client.from('app_state').select('*').eq('user_id',uid).limit(2);
        if(error||data?.length!==1)throw Error('无法确认唯一的云端存档。');
        return data[0];
      };
      const report=await window.TrainingInspection.query({uid,read,authorised:async()=>await owner()===uid},'sync_status');
      if(view!=='cloud-inspect'||host!==$('wo-cloud-report'))return;
      const sections={form:'本周反馈',dailyLogs:'训练日志',planChecks:'打卡',planCheckMeta:'打卡信息',
        planTemplate:'训练模板',tempDailyPlanOverrides:'本周安排',personalEquipment:'我的器材',
        aiPetState:'教练显示状态',aiMilestones:'训练进度',trainingSession:'训练会话',aiSettings:'教练设置',
        aiWeeklySummaries:'周总结',characterChatHistory:'聊天记录',history:'周记录',aiLastFeedback:'教练反馈'};
      const label=path=>sections[path.split('.')[0]]||'其他数据';
      const headline=report.status==='missing_baseline'?'缺少可核对的共同版本':
        report.reviewRequired?'有变更待核对，请更新页面后再查看详情':
        report.conflicts.length?'发现 '+report.conflicts.length+' 个冲突字段':
        report.localDiffers?'存在版本差异，请核对实际影响':'本机和云端一致';
      const row=(title,detail)=>'<div class="wo-item"><div><strong>'+esc(title)+'</strong><small>'+esc(detail)+'</small></div></div>';
      const preview=report.preview;
      const changes=(prefix,side)=>{
        if(!preview)return '';
        const names={template:'模板来源',focus:'训练重点',items:'训练内容',actions:'动作关联',equipment:'预设器材',note:'备注'};
        const plans=preview[prefix+'PlanFields']||[],sets=preview[prefix+'SetChanges']||[];
        const summary=new Map();
        for(const plan of plans){
          const label=plan.fields.map(f=>names[f]).join('、');
          if(!summary.has(label))summary.set(label,[]);
          summary.get(label).push(plan.date.slice(5));
        }
        const labels={filled:'补填',changed:'改值',removed:'删除',unmatched:'未匹配',added:'新增'};
        return [...summary].map(([what,dates])=>row(side+'计划 · '+what,dates.join('、'))).join('')+
          sets.map(c=>row(side+'记录 · '+c.date,Object.entries(labels).filter(([k])=>c[k])
            .map(([k,label])=>label+' '+c[k]+' 组').join('、'))).join('');
      };
      host.innerHTML=row(headline,'仅检查，不执行上传或恢复')+
        report.conflicts.map(c=>row(label(c.path),c.path+' · '+c.reason)).join('')+
        (report.resolved?.some(k=>k.startsWith('aiLastFeedback'))?row('教练反馈可合并','按生成时间显示最新一条，两端的反馈都保留在历史里。'):'')+
        (report.resolved?.includes('aiPetState.lastBubbleAt')?row('教练气泡','显示时间只保存在各自设备上。'):'')+
        (preview&&(!preview.localSetsPreserved||!preview.cloudSetsPreserved)?
          row('请核对训练记录','预演发现已有数值会改变、被删除或无法匹配。请先对照两端记录。'):'')+
        changes('local','预计本机')+changes('cloud','预计云端')+
        (report.weekDates?.length?row('本周计划或日志有差异的日期',report.weekDates.join('、')):'')+
        (!report.complete?row('检查未完成','请保留两端存档，避免覆盖未核对的数据。'):'');
    }catch(e){
      if(host=== $('wo-cloud-report'))host.textContent=/^[\u4e00-\u9fff]/.test(e.message)?e.message:'检查失败，请确认网络和登录状态。';
    }
  }
  function settings(){
    panel('settings','训练设置',`<div class="wo-list"><div class="wo-item"><div>
      <strong>训练时保持屏幕常亮</strong><small id="wo-wake-state" role="status"></small></div>
      ${btn('wo-wake','<span></span>','wo-switch','role="switch" id="wo-switch" aria-label="训练时保持屏幕常亮"')}</div></div>
      ${btn('wo-retry','重新申请','btn-outline','id="wo-retry" hidden')}`);
    updateSwitch();
  }
  function syncWake(retry=false){
    const wanted=!!session&&!document.hidden&&preference();
    wake.sync(wanted?session.id:'',retry&&wanted);
    updateSwitch();
  }
  let suspendedSession='';
  function sessionChanged(){
    const active=getTrainingSession();
    const owner=active&&readSyncMarker().owner;
    const permitted=!owner||cloudAccount===owner;
    session=permitted&&isOpenTrainingSession(active)&&active.workout&&active.id!==suspendedSession?active:null;
    syncWake();
    setClock();
  }
  function accountChanged(){
    // Login checks can finish while the user is looking at this same sheet.
    // Other views may contain account-specific drafts and must still close.
    if(view&&!(view==='tool-settings'&&$('cloudSyncBody')?.hidden===false))closeSheet();
    expanded.clear();
    if(!cloudAccount)ownTimer(null);else readTimerOwner();
    suspendedSession=!cloudAccount?getTrainingSession()?.id:'';
    session=null;wake.sync('');
    for(const day of cache.values())for(const card of day.cards)if(card.group)readCardDraft(card,day.date);
    sessionChanged();
  }
  function clearLocal(){
    dirty=false;quick=null;clearTimeout(delay);
    drafts.clearAll();localStorage.removeItem(wakeKey);
    cache.clear();ownTimer(null);accountChanged();
  }
  function closing(){
    if(!persist()&&!confirm('本机暂存失败，仍要关闭并放弃未保存的输入吗？'))return false;
    review=null;
    clearTimeout(delay);dirty=false;
    view='';returnView='';selection=null;quick=null;adding=null;preset=null;priorView='';
    setClock();return true;
  }
  document.addEventListener('focusout',event=>{
    if(event.target.matches?.('[data-wo-row],#wo-manual,[data-quick-count]'))persist();
  });
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)persist();
    sessionChanged();
  });
  window.addEventListener('pagehide',()=>{persist();wake.sync('');clearInterval(clock);});
  window.addEventListener('pageshow',sessionChanged);
  window.addEventListener('storage',event=>{
    if(event.key===wakeKey)syncWake();
    if(event.key?.startsWith('gain-quick-draft-v1:')){
      if(quick&&quick.id===event.key){
        try{currentDraft(quick);}catch{draftError('无法读取本机草稿');}
      }
      for(const day of cache.values())for(const card of day.cards)if(card.group)readCardDraft(card,day.date);
      refreshEstimate();
    }
  });

  function recordHistory(h){
    const date=new Date(),to=C.dayKey(date);
    date.setDate(date.getDate()-29);
    const from=C.dayKey(date);
    const days=[...h.days.values()].filter(d=>d.date>=from&&d.date<=to).sort((a,b)=>b.date.localeCompare(a.date));
    const fields=['total','load'].filter(field=>days.some(d=>d[field]>0));
    if(!fields.length)return '';
    const charts=fields.map((field,i)=>{
      const rows=days.filter(d=>d[field]>0),high=Math.max(...rows.map(d=>d[field]));
      const unit=field==='load'?'kg':h.unit;
      return `<div data-trend-panel="${field}" ${i?'hidden':''}>${rows.map(day=>btn('wo-source',
        `<time>${esc(day.date.slice(5))}</time><span><i style="width:${day[field]/high*100}%"></i></span><b>${day[field]} ${unit}</b>`,
        'wo-history-bar',`data-date="${esc(day.date)}"`)).join('')}</div>`;
    }).join('');
    return `<details class="wo-trend"><summary>近 30 天趋势</summary><div class="wo-types">${fields.map((field,i)=>
      btn('wo-trend',field==='load'?'最大外加重量':h.unit==='秒'?'总时长':'总次数','btn-outline wo-small',`data-field="${field}" aria-pressed="${i===0}"`)).join('')}</div>${charts}</details>`;
  }
  function personalRecord(action){
    const history=W.recordBook(C.observations(getDailyLogs(),getExerciseLibrary(),null,window.TrainingVault?.cache?.summaries()),action.exerciseKey);
    if(!history.length)return '';
    const cards=history.map(h=>{
      const g=h.gear,gear=g?.kind==='body'?'自重':W.item(g?.kind)?.name||'';
      const caption=[g?.count===2?'双哑铃':gear,h.side?'左右侧':'',h.unit==='秒'?'计时':'次数'].filter(Boolean).join(' · ');
      const labels={single:h.side?'单组两侧合计最高':h.unit==='秒'?'单组最长':'单组最高',daily:'单日最高总量',left:'左侧最高',right:'右侧最高',load:'最大外加重量'};
      const cells=Object.entries(labels).map(([key,label])=>{
        const best=h.metrics[key];
        if(!best)return '';
        const value=best.value+(key==='load'?' kg':' '+h.unit);
        const annotation=key==='load'&&g?.count===2?'每只 '+best.value/2+' kg':key==='single'&&best.load>0?'外加 '+best.load+' kg':'';
        return btn('wo-source',`<small>${label}</small><strong>${value}</strong>${annotation?`<small>${annotation}</small>`:''}<time>${esc(best.date)}</time>`,'btn-outline wo-best',`data-date="${esc(best.date)}"`);
      }).join('');
      const sessions=h.knownSessions?h.sessions.size+' 次':h.days.size+' 天';
      const summary=btn('wo-source',`<small>累计训练</small><strong>${sessions}</strong><small>上次训练</small><time>${esc(h.recent)}</time>`,'btn-outline wo-best',`data-date="${esc(h.recent)}"`);
      return `<div class="wo-record"><b>${esc(caption)}</b><div class="wo-bests">${cells}${summary}</div>${recordHistory(h)}</div>`;
    }).join('');
    return `<section class="wo-records"><h3>个人纪录</h3>${cards}</section>`;
  }
  function click(cmd,b){
    if(cmd.startsWith('wo-cloud-'))return cloudClick(cmd,b);
    switch(cmd){
      case 'wo-back':goBack();break;
      case 'wo-details':showDetails();break;
      case 'wo-preset-pick':pickPreset(Number(b.dataset.index));break;
      case 'wo-preset-save':savePreset();break;
      case 'wo-cancel':cancelQuick();break;
      case 'wo-pick':case 'wo-edit-pick':openPick(b,cmd==='wo-edit-pick');break;
      case 'wo-kind':
        selection.kind=b.dataset.kind;selection.input='';
        if(quick){Object.assign(quick.rows[selection.index],{pendingWeight:'',pendingKind:selection.kind});changed();}
        showPick();break;
      case 'wo-use':selectGear(b.dataset.choice);break;
      case 'wo-log':{
        const log=b.nextElementSibling;
        log.hidden=!log.hidden;
        b.innerHTML=log.hidden?'查看记录'+icon('down',14):'收起记录'+icon('up',14);
        b.setAttribute('aria-expanded',String(!log.hidden));break;
      }
      case 'wo-tool-settings':toolSettings(b);break;
      case 'workout-settings':settings();break;
      case 'wo-wake':setWake(!preference());break;
      case 'wo-retry':syncWake(true);break;
      case 'wo-source':{
        if(!/^\d{4}-\d{2}-\d{2}$/.test(b.dataset.date))break;
        if(editorEntry()){notify('请先保存或关闭当前编辑');closePlanGuideModal();break;}
        closePlanGuideModal();showDay(b.dataset.date);break;
      }
      case 'wo-trend':{
        const chart=b.closest('.wo-trend');
        chart.querySelectorAll('[data-field]').forEach(el=>el.setAttribute('aria-pressed',String(el===b)));
        chart.querySelectorAll('[data-trend-panel]').forEach(el=>{el.hidden=el.dataset.trendPanel!==b.dataset.field;});
        break;
      }
      default:inventoryClick(cmd,b);
    }
  }
  // Only the paired control page receives this adapter. The same snapshot,
  // validity checks and write format are used by the ordinary counter.
  const controls={
    stock,prepareChecks,buildCardLog,extendRows,remaining,rest,stamp,displayGoal,setWake,
    wake:()=>({enabled:preference(),supported:!!navigator.wakeLock?.request,state:wakeState}),
    timerOwner:owner=>{ownTimer(owner);refreshEstimate();},
    quickState(card,contexts){
      const state=stateFor(card,contexts);
      const q=makeQuick(state.sources[0].ctx.dayIndex,card,state);
      const saved=drafts.read(q.id);
      if(saved){
        const match=matchDraft(saved,q);
        q.version=saved.version;
        if(!match)q.unmatched=true;
        else Object.assign(q,{count:match.recover?Math.max(q.count,saved.count):saved.count,rows:match.rows});
      }
      return q;
    }
  };
  return {controls,stock,planCards,dayProgress,calendarProgress,prepareChecks,checkCard,openPlan,openPreset,openLibrary,editorPicker,personalRecord,input,step,saveQuickGroups,click,closing,
    accountChanged,clearLocal,sessionChanged,refreshEstimate,persist,editing:()=>!!quick||!!view};
};
