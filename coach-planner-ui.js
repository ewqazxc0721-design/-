// In-panel setup. Keep personal details in memory and explicitly review every write.
window.createCoachPlanner=function(context){
  "use strict";
  const {view,show,weekState,active,clearPreview}=context;
  const P=window.CoachPlanner,R=window.CoachRuntime,C=window.TrainingCore;
  const $=id=>document.getElementById(id),esc=value=>escapeHtml(String(value));
  const welcome=$("coachWelcome");
  const dismissKey=()=>"gain-coach-welcome-v1:"+(cloudAccount||"device");
  let loaded=false,skipped=false,sequence=0,busy=false,controller=null;
  let form=P.normalize(),notes="",revision="",draft=null,editing=null,screen="form",error="";

  const equipment=()=>window.TrainingEnhancements?.personalStock?.()||{};
  function owned(){
    const W=window.TrainingWorkout;
    if(!W)return [];
    const keys=new Set(W.listStock(equipment()).map(row=>row.kind));
    return W.catalogue.filter(type=>keys.has(type.key)).map(type=>type.name);
  }
  function poolFor(profile){
    const W=window.TrainingWorkout,stock=equipment();
    const library=getExerciseLibrary();
    if(!W||!Object.keys(stock).length)return P.catalog(profile,library);
    const mine=owned(),chosen=profile.gear.filter(name=>mine.includes(name));
    const candidates=library.filter(a=>{
      const needsWeight=a.equipment?.some(key=>W.item(key)?.weights);
      return !needsWeight||W.available(W.loadProfile(a),stock).length;
    });
    return P.catalog({...profile,gear:chosen},candidates);
  }

  let gearPicked=false;
  function fresh(){
    if(!loaded||skipped)return false;
    if(localStorage.getItem(dismissKey())==="1"||getHistory()?.length||isOpenTrainingSession(getTrainingSession()))return false;
    if(Object.values(getPlanChecks()).some(Boolean)||Object.values(getTempDailyPlanOverrides()).some(isActivePlanOverride))return false;
    const template=getPlanTemplate(),base=normalizePlanTemplate(DEFAULT_PLAN_TEMPLATE);
    if(template.days.length&&(template.days.length!==base.days.length||template.days.some((d,i)=>!matchesWeeklyModule(d,base.days[i])||d.weekday!==base.days[i].weekday)))return false;
    if(Object.values(getDailyLogs()).some(log=>P.hasTraining(log,C.activeSets)))return false;
    return !Object.values(window.TrainingVault?.cache?.summaries()||{}).some(day=>day.trained);
  }
  function refreshWelcome(){
    if(!welcome)return;
    try{welcome.hidden=!fresh();}catch{welcome.hidden=true;}
  }
  function ready(){
    loaded=true;refreshWelcome();
  }
  function dismiss(){
    skipped=true;welcome.hidden=true;
    try{localStorage.setItem(dismissKey(),"1");}catch{}
  }
  function reset(){
    leave();draft=null;gearPicked=false;form=P.normalize();screen="form";notes="";revision="";error="";editing=null;
  }
  function accountChanged(){
    reset();skipped=false;loaded=!isAutoSyncEnabled();
    if(active())show("chat");
    refreshWelcome();
  }
  function leave(){
    sequence++;busy=false;controller?.abort();controller=null;
    view.querySelector(".coach-planner")?.remove();
  }
  function configured(){
    const s=getAiSettings();
    return !!(s.enabled&&(s.apiMode==="direct"?s.apiKey:s.proxyUrl));
  }
  function fromChat(text){
    if(/^(?:请|帮我|我想|能不能|想){0,4}(?:修改|调整|编辑)(?:一下)?(?:我的|我的这份|已保存的|之前的|现在的|当前的)?(?:定制|每周|整周|一周|训练)(?:训练)?计划[。！!？?]?$/.test(text.trim())&&(getPlanTemplate().meta.coachSetup||fresh())){
      reset();show("planner");
      if(getPlanTemplate().meta.coachSetup)try{loadSaved();}catch(e){fail(e);}
      return true;
    }
    const values=P.fromChat(text);
    if(!values)return false;
    reset();
    notes=values.constraints||"";
    gearPicked=values.gear.length>0||/徒手|无器械|不用器材/.test(text);
    form={...form,...values,gear:values.gear.length?values.gear:["徒手"],targets:values.targets.length?values.targets:["全身"]};
    show("planner");
    return true;
  }
  function snapshot(){
    const state=R.state(),week=weekState(state),overrides=getTempDailyPlanOverrides(),base=getPlanTemplate();
    const locked=week?.slots.filter(slot=>slot.locked||isActivePlanOverride(overrides[slot.index]))||[];
    const range=getCurrentWeekRange();
    const untouched=!week&&!state.session&&!Object.values(state.checks).some(Boolean)&&
      !Object.values(overrides).some(isActivePlanOverride)&&
      state.days.every((day,i)=>inferPlanWeekday(day,i)===i+1)&&
      range.dates.every(date=>!P.hasTraining(state.logs[date],C.activeSets));
    const version=JSON.stringify([cloudAccount,range.start,base,week?.version,overrides,untouched]);
    return {version,week,locked,untouched};
  }
  // Read back the actual prescription, including edits made in plan management.
  // Never restore a hidden second copy or infer a dose from a completed set.
  function loadSaved(){
    const template=getPlanTemplate(),settings=template.meta.coachSetup;
    const {goal,level,gear,targets,minutes,weekdays}=settings;
    const profile=P.normalize({goal,level,gear,targets,minutes,weekdays});
    const pool=poolFor(profile);
    const days=template.days.map((day,i)=>{
      const weekday=i+1;
      if(!profile.weekdays.includes(weekday)){
        if(day.items.length)throw Error("休息日已有其他安排，可在训练计划管理中编辑，或重新定制。");
        return {weekday,items:[]};
      }
      const items=day.items.map(text=>{
        const {specs}=getPlanGroupSpecs(text),s=specs[0],a=pool.find(entry=>entry.exerciseKey===s?.action.exerciseKey);
        const item={exerciseKey:a?.exerciseKey,sets:s?.plannedGroups,amount:Number(s?.dose.amount)};
        if(!a||specs.length!==1||P.itemText(a,item)!==text)throw Error(P.week[i]+"包含自定义内容，可在训练计划管理中继续编辑，或重新定制。");
        return item;
      });
      return {weekday,items};
    });
    const plan=P.validate(profile,pool,{days}),current=snapshot();
    draft={profile,pool,plan,source:"当前模板",version:current.version,keep:current.locked.map(s=>P.week[s.index])};
    form={...profile};revision="";notes="";screen="preview";render();
  }
  function guard(){
    const current=snapshot();
    if(!current.untouched&&!current.week?.slots.every((s,i)=>s.index===i))
      throw Error("当前模板的日期不完整或顺序不规则，请先在训练计划管理中检查周一至周日。");
    if(current.version!==draft.version||JSON.stringify(poolFor(draft.profile))!==JSON.stringify(draft.pool))
      throw Error("计划、动作库或训练进度已经变化。请返回修改需求，重新生成预览。");
    return current;
  }
  function storePlan(current,{profile,pool,plan}){
    if(window.PlanEditor?.hasAnyDraft?.()||P.week.some((_,i)=>window.PlanEditor?.hasDraft(i)))
      throw Error("训练计划管理中还有未保存的修改。请先保存或放弃这些修改，再采用新计划。");
    const template=P.buildTemplate(profile,pool,plan);
    // Assert that the logging editor can interpret every movement and dose.
    plan.days.forEach(({items},i)=>items.forEach((item,j)=>{
      const text=template.modules[i].items[j],{specs}=getPlanGroupSpecs(text),first=specs[0];
      const action=pool.find(a=>a.exerciseKey===item.exerciseKey);
      if(specs.length!==1||first.action.exerciseKey!==item.exerciseKey||first.plannedGroups!==item.sets||
        Number(first.dose.amount)!==item.amount||first.dose.unit!==action.unit||first.dose.perSide!==action.perSide)
        throw Error(P.week[i]+"的“"+text+"”无法正确记录，请换一个动作。");
    }));
    trainingRecords.run(()=>{
      const patches=getTempDailyPlanOverrides(),now=new Date().toISOString();
      for(const {day,index} of current.locked){
        if(isActivePlanOverride(patches[index]))continue;
        // Pin this week's existing prescription before replacing the repeating
        // template. Never clear a started day, its checkmarks or its actual sets.
        patches[index]={...day,source:"coach_week_order",weekStart:current.week.range.start,createdAt:now,updatedAt:now};
      }
      if(current.locked.length)trainingRecords.save({[TEMP_DAILY_PLAN_OVERRIDES_KEY]:patches});
      setPlanTemplate(template,false,{keepLibrary:true});
      const saved=getPlanTemplate();
      if(saved.days.length!==7||saved.days.some((d,i)=>!matchesWeeklyModule(d,template.modules[i])))
        throw Error("写入后核对计划失败，原计划未更改。");
    });
  }
  // No live model call and no private profile lookup. Both Codex and the
  // interactive planner validate and store a reviewed plan the same way.
  function prepareProgram(input,days){
    if(input.gear?.some(name=>!P.gear.includes(name)))throw Error("请使用训练计划支持的器材名称");
    if(input.days!=null&&input.weekdays&&input.weekdays.length!==input.days)throw Error("训练天数与指定星期不符");
    const profile=P.normalize(input),pool=poolFor(profile);
    const plan=days?P.validate(profile,pool,{days}):P.localPlan(profile,pool);
    const current=snapshot();
    if(!current.untouched&&!current.week?.slots.every((s,i)=>s.index===i))
      throw Error('请先在训练计划管理中核对周一至周日');
    const template=P.buildTemplate(profile,pool,plan);
    return {days:plan.days,titles:template.modules.map(m=>({name:m.name,items:m.items})),
      locked:current.locked.map(s=>s.index+1),store:()=>storePlan(current,{profile,pool,plan})};
  }
  function apply(){
    storePlan(guard(),draft);
    dismiss();clearPreview();reset();
    closeAiCoachPanel();
    switchTab("plan");renderPlan();renderHistory();updateSummary();
    $("plan").scrollIntoView?.({block:"start"});
    showCoachBubble("已设为每周计划。可以在计划管理或教练里继续修改。","normal",4200,{force:true});
  }
  const btn=(action,label,primary=false,extra="")=>`<button type="button" class="${primary?"btn":"btn-outline"}" data-planner="${action}" ${extra}>${esc(label)}</button>`;
  const options=(values,value,label=x=>x)=>values.map(x=>`<option value="${esc(x)}"${x===value?" selected":""}>${esc(label(x))}</option>`).join("");
  const select=(key,label,values,value,format)=>`<label>${esc(label)}<select data-field="${key}">${options(values,value,format)}</select></label>`;
  const choices=(name,label,values,selected)=>`<fieldset class="planner-choices"><legend>${label}</legend>
    <div class="planner-buttons ${name}">${values.map((v,i)=>{
      const value=name==="weekdays"?i+1:v,pressed=selected.includes(value);
      return btn("choose",v,pressed,`data-choice="${name}" data-value="${value}" aria-pressed="${pressed}"`);
    }).join("")}</div></fieldset>`;
  function formHtml(){
    const ai=configured(),mine=owned();
    if(!gearPicked&&!draft)form.gear=mine.length?mine:["徒手"];
    const gearOptions=mine.length?["徒手",...mine]:P.gear.filter(name=>["徒手","哑铃","弹力带","单杠","训练凳","健身房"].includes(name)||form.gear.includes(name));
    return `${!draft&&getPlanTemplate().meta.coachSetup?btn("saved","修改已保存的定制计划"):""}
    <section class="cp-box cp-stack">
      <div><h3>你想怎么练？</h3></div>
      <div class="planner-grid">${select("goal","训练目标",P.goals,form.goal)}${select("level","训练经验",P.levels,form.level)}</div>
      ${choices("targets","想练的部位 · 可多选",P.targets,form.targets)}
      <div class="planner-grid">${select("days","每周训练",[1,2,3,4,5,6,7],form.weekdays.length,n=>n+" 天")}
        ${select("minutes","每次可用时间",P.minutes,form.minutes,n=>n+" 分钟")}</div>
      ${choices("weekdays","训练日 · 点选调整",P.week,form.weekdays)}
      ${choices("gear",mine.length?"我的器材":"可用器材",gearOptions,form.gear)}
    </section>
    <section class="cp-box cp-stack">
      <div><h3>身体数据 · 选填</h3></div>
      <div class="planner-grid body-fields">${P.bodyFields.map(([key,name,unit,min,max])=>`<label>${name} (${unit})<input data-field="${key}" inputmode="${key==="age"?"numeric":"decimal"}" type="number" min="${min}" max="${max}" step="${key==="age"?1:"any"}" placeholder="选填" autocomplete="off" value="${esc(form[key]??"")}"></label>`).join("")}</div>
      ${ai||notes?`<label>给 AI 的补充要求 · 选填<textarea data-field="notes" maxlength="400" rows="2" placeholder="例如，不安排跳跃动作">${esc(notes)}</textarea></label>`:""}
      ${ai?`<small>选择 AI 生成会将上述资料、要求和可用动作发送给你配置的 AI 服务。请勿填写姓名或密钥。</small>`:
        `<small>AI 未连接，本机方案不使用身体数据。</small>`}
      ${ai?btn("ai","用 AI 生成一周计划",true):btn("local","在本机生成一周计划",true)}
      <div class="cp-actions">${ai?btn("local","仅用本机生成"):btn("settings","设置 AI 教练")}${draft?btn("resume","返回原预览"):btn("back","返回聊天")}</div>
    </section>`;
  }

  function previewHtml(){
    const {profile,plan,pool,source,keep}=draft;
    const template=P.buildTemplate(profile,pool,plan);
    const ai=configured();
    return `<section class="cp-box cp-stack">
        <div class="cp-row"><strong>一周计划预览</strong><span>${source}${source==="当前模板"?"":" · 未保存"}</span></div>
        <div class="planner-overview">${esc(template.meta.goal)}<br>每周 ${profile.weekdays.length} 天 · 每次可用 ${profile.minutes} 分钟</div>
        <small>每次先热身，组间间隔 ${P.interval(profile)} 秒，按状态调整。</small>
        <div class="cp-actions">${btn("form","修改需求")}${btn("discard","放弃草稿")}</div>
      </section>
      <section class="cp-box planner-week" aria-label="七天安排">${template.modules.map((m,i)=>m.type==="rest"?
        `<div class="planner-rest cp-row"><b>${P.week[i]}</b><span>休息日</span></div>`:
        `<article><div class="cp-row"><strong>${P.week[i]} · ${esc(m.name)}</strong>${btn("edit","修改",false,`data-day="${i}" aria-label="修改${P.week[i]}"`)}</div>
        <ul>${m.items.map((t,j)=>{
          const row=plan.days[i].items[j],a=pool.find(x=>x.exerciseKey===row.exerciseKey);
          return `<li><span>${esc(a.displayName)}</span><b>${esc(t.slice(a.displayName.length).trim())}</b></li>`;
        }).join("")}</ul></article>`).join("")}
      </section>
      ${ai?`<section class="cp-box cp-stack"><label>让 AI 修改方案<textarea data-field="revision" maxlength="400" rows="2" placeholder="例如，周三改成哑铃练背，其他天不变">${esc(revision)}</textarea></label>
          <small>修改时会将本次资料、草稿和要求发送给 AI。</small>${btn("revise","让 AI 修改")}</section>`:""}
      <section class="cp-box cp-stack">
        <strong>设为每周训练计划</strong>
        <small>确认后保存训练偏好和每周模板，更新本周尚未开始的日期。身体数据和补充要求不会写入模板。历史日志和已经记录的训练不会被覆盖。${keep.length?"本周保留原安排的日期有"+keep.join("、")+"，下周起按新模板执行。":""}</small>
        ${btn("apply","确认采用为每周计划",true)}
      </section>`;
  }

  function editorHtml(){
    const {index,items}=editing,{pool,profile}=draft,label=P.week[index];
    const groups=[...new Set(pool.map(P.area))];
    return `<section class="cp-box cp-stack"><div class="cp-row"><strong>修改${label}</strong><span>每组按动作单位填写</span></div>
      ${items.map((r,i)=>{
        const a=pool.find(x=>x.exerciseKey===r.exerciseKey);
        return `<div class="planner-exercise cp-stack"><label>动作 ${i+1}
          <select data-row="${i}" data-part="exerciseKey">${groups.map(g=>`<optgroup label="${g}">${pool.filter(x=>P.area(x)===g).map(x=>`<option value="${esc(x.exerciseKey)}"${x===a?" selected":""}>${esc(x.displayName)}</option>`).join("")}</optgroup>`).join("")}</select></label>
          <div class="planner-grid">
            <label>组数<input type="number" inputmode="numeric" data-row="${i}" data-part="sets" min="1" max="6" value="${esc(r.sets)}"></label>
            <label>每组${a.perSide?"每侧":""} (${a.unit})<input type="number" inputmode="numeric" data-row="${i}" data-part="amount" min="1" max="${P.maxAmount(a)}" value="${esc(r.amount)}"></label>
          </div>
          ${items.length>1?btn("remove","移除该动作",false,`data-index="${i}" aria-label="移除${esc(a.displayName)}"`):""}
        </div>`;
      }).join("")}
      ${items.length<P.maxItems(profile)&&items.length<pool.length?btn("add","添加动作"):""}
      <div class="cp-actions">${btn("cancel","取消")}${btn("save","更新草稿",true)}</div>
    </section>`;
  }
  function render(keepScroll=false){
    if(!active())return;
    const top=keepScroll?view.scrollTop:0;
    const html=busy?`<div class="cp-box planner-working" role="status"><strong>正在用 AI ${screen==="preview"?"修改":"编排"}一周计划…</strong><p>核对训练日、器材和每组数量，原计划保持不变。</p>${btn("stop","返回草稿")}</div>`:
      screen==="preview"?previewHtml():screen==="edit"?editorHtml():formHtml();
    view.innerHTML=`<div class="cp-stack coach-planner">${error?`<div class="cp-box planner-error" role="alert">${esc(error)}</div>`:""}${html}</div>`;
    view.scrollTop=top;
  }
  function fail(e){
    busy=false;error=e.message||"操作未完成，请重试。";render();
  }
  function changeChoice(data){
    const key=data.choice,initial=key==="targets"?"全身":key==="gear"?"徒手":null;
    const v=key==="weekdays"?Number(data.value):data.value;
    if(key==="gear")gearPicked=true;
    let values=form[key].filter(x=>x!==initial);
    if(initial===v)values=[];
    else if(values.includes(v))values=values.filter(x=>x!==v);
    else values.push(v);
    if(!values.length&&!initial)return;
    form[key]=values.length?values:[initial];
    render(true);
  }
  function editField(input){
    const {field,part,row}=input.dataset,v=input.value;
    if(field==="revision")revision=v;
    else if(field==="notes")notes=v;
    else if(field==="days"){form.weekdays=P.schedule(Number(v));render(true);}
    else if(field)form[field]=field==="minutes"?Number(v):v;
    if(part&&editing){
      if(part==="exerciseKey"){
        editing.items[row]=P.amountFor(draft.profile,draft.pool.find(a=>a.exerciseKey===v));render(true);
      }else editing.items[row][part]=v===""?"":Number(v);
    }
  }
  function saveDay(){
    const {index,items}=editing;
    const days=draft.plan.days.map((d,i)=>i===index?{...d,items}:d);
    draft.plan=P.validate(draft.profile,draft.pool,{days});
    if(!draft.source.includes("已编辑"))draft.source+=" · 已编辑";
    editing=null;screen="preview";render();
  }
  async function generate(useAI,revise){
    const profile=revise?draft.profile:P.normalize(form);
    const current=snapshot(),pool=poolFor(profile);
    if(!pool.length)throw Error("暂时没有可用的动作，请检查动作库是否加载成功。");
    if(revise)guard();
    const change=(revise?revision:notes).trim();
    if(revise&&!change)throw Error("请写下想调整的动作、组数或训练要求。");
    if(!useAI&&change)throw Error("本机方案不能理解文字要求。请使用 AI 生成，或清空补充要求后手动编辑。");
    let plan;
    if(useAI){
      if(!configured())throw Error("AI 连接未配置，请打开工具里的 AI 教练设置。");
      if(/api[_ -]?key|sk-[A-Za-z0-9]{12,}|密码|私钥|Bearer /i.test(change))throw Error("请不要在训练要求中填写密钥或密码。");
      const requestId=++sequence;
      controller=new AbortController();
      busy=true;render();
      const response=await callAiCoach("personal_plan",P.request(profile,pool,revise?draft.plan:null,change,draft?.requirements),{timeoutMs:90000,signal:controller.signal});
      if(sequence!==requestId||!active())return;
      busy=false;controller=null;
      if(!response.ok){
        const reason=String(response.error||"").includes("预算")?"超出今日 AI 预算":"AI 暂时无法生成方案";
        throw Error(reason+"。原计划未改，可重试或使用本机方案。");
      }
      plan=P.validate(profile,pool,response.data);
      if(revise&&JSON.stringify(plan)===JSON.stringify(draft.plan))throw Error("AI 没有改变计划，请换一种描述，或直接修改某一天。");
      if(snapshot().version!==current.version)throw Error("生成期间训练进度或计划有变化，请重新生成预览。");
    }else plan=P.localPlan(profile,pool);
    draft={profile,pool,plan,source:useAI?"AI 方案":"本机方案",requirements:revise?draft.requirements:change,
      version:current.version,keep:current.locked.map(s=>P.week[s.index])};
    screen="preview";revision="";render();
  }

  async function click(data){
    const cmd=data.planner;
    if(!cmd||busy&&cmd!=="stop")return;
    error="";
    switch(cmd){
      case "stop":leave();break;
      case "saved":loadSaved();return;
      case "choose":changeChoice(data);return;
      case "ai":case "revise":case "local":return generate(cmd!=="local",cmd==="revise");
      case "edit":{
        const index=Number(data.day);
        editing={index,items:draft.plan.days[index].items.map(x=>({...x}))};
        screen="edit";break;
      }
      case "remove":editing.items.splice(Number(data.index),1);render(true);return;
      case "add":{
        const action=draft.pool.find(a=>!editing.items.some(r=>r.exerciseKey===a.exerciseKey));
        if(action)editing.items.push(P.amountFor(draft.profile,action));
        render(true);return;
      }
      case "save":saveDay();return;
      case "resume":case "cancel":editing=null;screen="preview";break;
      case "form":screen="form";break;
      case "discard":reset();break;
      case "apply":apply();return;
      case "settings":
        closeAiCoachPanel();switchTab("tools");
        $("aiSettingsCollapseBtn")?.click();return;
      case "back":show("chat");return;
      default:return;
    }
    render();
  }
  view.addEventListener("click",event=>{
    const button=event.target.closest("[data-planner]");
    if(active()&&button)click(button.dataset).catch(fail);
  });
  view.addEventListener("input",event=>{
    if(active()&&event.target.tagName!=="SELECT")editField(event.target);
  });
  view.addEventListener("change",event=>{
    if(active()&&event.target.tagName==="SELECT")editField(event.target);
  });
  for(const id of ["coachWelcomeStart","coachPlanStart"]){
    $(id)?.addEventListener("click",()=>openAiCoachPanel(false,{planner:true}));
  }
  $("coachWelcomeSkip")?.addEventListener("click",dismiss);
  return {ready,refreshWelcome,accountChanged,prepareProgram,welcoming:()=>!!welcome&&!welcome.hidden,fromChat,render,leave};
};
