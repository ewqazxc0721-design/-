/* The coach stays inside the existing avatar dialog. */
window.CoachPanel=(function(R,C){
  "use strict";
  const $=id=>document.getElementById(id), esc=escapeHtml;
  const panel=$("aiCoachPanelModal"),sheet=panel.querySelector(".ai-coach-panel-card");
  const view=$("aiCoachPanelContent"),chat=$("aiCoachChatBox"),log=$("characterChatLog"),input=$("characterChatInput");
  let mode="chat",preview=null,editing="",reminderTimer,updateTimer;
  const fmt=(n,suffix="")=>n==null?"—":Number(n.toFixed(2))+suffix;
  const metric=(label,value)=>`<div><span>${label}</span><strong>${value}</strong></div>`;
  const row=(label,value)=>`<div class="cp-row"><span>${esc(label)}</span><b>${esc(value)}</b></div>`;
  const action=(name,label,cls="btn-outline")=>`<button type="button" class="${cls}" data-cp="${name}">${label}</button>`;
  function message(content){
    setCharacterChatHistory([...getCharacterChatHistory(),{role:"assistant",content,at:new Date().toISOString()}]);
  }
  function daySummary(){
    const s=R.state(),i=s.session?.dayIndex??getTodayPlanDayIndex(),day=s.days[i];
    if(!day)return;
    const {pending,total}=R.progress(s,i,s.session?.date||s.today);
    const finished=total-pending.length;
    const elapsed=s.session?Math.max(0,Math.floor((Date.now()-Date.parse(s.session.startedAt))/60000)):0;
    const stats=s.session?R.analysis(s):null;
    const ref=R.reference();
    const entry=ref&&s.logs[ref.date]?.exerciseEntries?.find(e=>e.id===ref.id&&C.activeSets(e).length);
    const recent=entry&&Date.now()-Date.parse(ref.at)<1800000&&ref.date===(s.session?.date||s.today)?entry:null;
    const last=stats?.actions.find(a=>a.key===recent?.exerciseKey)?.history.find(p=>p.date<s.today);
    $("coachFocus").innerHTML=`<div class="cp-row"><b>${s.session?"训练中 · "+elapsed+" 分钟":esc(day.day)+" · 今日进度"}</b><span>${finished} / ${total} 项</span></div>
      <div class="cp-track"><i style="width:${100*finished/Math.max(1,total)}%"></i></div>
      ${s.session?`<div class="workout-eta" data-coach-eta="${i}" hidden></div><small>${pending.length?"下一项 · "+esc(pending[0]):"今天的计划已完成"}${last?" · 上次 "+fmt(last.reps," 次"):""}</small>`:""}`;
    if(!day.items.length&&day.moduleType==="rest"&&!s.session)$("coachFocus").innerHTML=`<div class="cp-row"><b>${esc(day.day)} · 休息日</b><span>今天不安排正式训练</span></div>`;
    window.TrainingEnhancements?.refreshEstimate?.();
    const first=planner.welcoming();
    if(first)$("coachFocus").innerHTML='<div class="cp-row"><b>第一次来？我可以为你定制一周计划</b></div>';
    $("coachHints").innerHTML=action("remaining","还剩哪些")+(first?action("plan","定制计划"):action("review","本周复盘"))+action("short","调整计划");
  }
  function renderReceipts(){
    const {pendingChoice,lastPlanEdit}=R.planReceipts();
    const ref=R.reference(),s=R.state();
    for(const el of log.querySelectorAll("[data-coach-receipt]")){
      if(pendingChoice&&el.dataset.coachReceipt===pendingChoice.id){
        el.innerHTML='<div class="cp-actions">'+pendingChoice.options.map((a,i)=>
          '<button class="btn-outline" type="button" data-plan-choice="'+i+'">'+esc(a.displayName)+'</button>').join("")+action("cancel-choice","取消")+'</div>';
        continue;
      }
      if(lastPlanEdit&&el.dataset.coachReceipt===lastPlanEdit.id){
        el.innerHTML=action("undo-plan","撤销这次计划修改");
        continue;
      }
      const entry=ref&&s.logs[ref.date]?.exerciseEntries?.find(e=>e.id===el.dataset.coachReceipt&&e.id===ref.id);
      if(!ref||el!==[...log.querySelectorAll("[data-coach-receipt]")].at(-1)||Date.now()-Date.parse(ref.at)>1800000)continue;
      if(ref.kind==="aggregate"&&ref.id===el.dataset.coachReceipt){
        el.innerHTML=action("undo","撤销本条记录");continue;
      }
      if(!entry)continue;
      el.innerHTML=`<div class="cp-set-row">${C.activeSets(entry).map((t,i)=>`<button data-coach-set="${i+1}" aria-label="修改第 ${i+1} 组" type="button">${t.phase==="warmup"?"热身":i+1+"组"}${t.reps==null?"":" · "+fmt(t.reps)}</button>`).join("")}${action("undo","撤销")}</div>`;
    }
  }
  function trend(a){
    const values=a.history.filter(p=>p.reps!=null).slice().reverse(),max=Math.max(1,...values.map(p=>p.reps));
    if(values.length<2)return "";
    return `<div class="cp-trend" aria-label="近 ${values.length} 次训练总次数">${values.map(v=>`<span title="${v.date} · ${v.reps} 次" style="height:${Math.max(5,100*v.reps/max)}%"></span>`).join("")}</div>`;
  }
  function detail(a){
    const c=a.comparison,latest=a.history[0];
    return `<article class="cp-box"><div class="cp-row"><strong>${esc(a.name)}</strong><span>${esc(latest.date)}</span></div>
      ${trend(a)}
      ${row("最高单组",a.best?fmt(a.best.reps," 次")+" · "+a.best.date:"没有逐组次数")}
      ${c?row(fmt(c.load," kg")+" · 单组最佳",c.points.slice().reverse().map(p=>p.reps).join(" → ")+" 次"):""}
      ${c?.plateau?"<p>同一负重最近三次单组最佳未提升，已跨两周。</p>":""}
      ${latest.left!=null&&latest.right!=null?row("左右侧",latest.left+" / "+latest.right+" 次"):""}
      <div class="cp-table">${a.history.map(p=>`<div><span>${esc(p.date.slice(5))}</span><b>${fmt(p.groups," 组")}</b><span>${p.seconds!=null?fmt(p.seconds," 秒"):fmt(p.reps," 次")}</span><span>${fmt(p.maxLoad," kg")}</span></div>`).join("")}</div>
    </article>`;
  }
  function analytics(){
    const data=R.analysis(),a=data.current,b=data.previous;
    const difference=a.groups-b.groups;
    const groups=a.muscles.slice().sort((x,y)=>y.primary-x.primary||y.secondary-x.secondary);
    const max=Math.max(1,...groups.map(m=>m.primary+m.secondary));
    const records=data.actions.filter(x=>x.best?.date>=a.from);
    const signals=data.actions.filter(x=>x.comparison?.plateau);
    const body=data.body[0];
    view.innerHTML=`<div class="cp-stack">
      <article class="cp-box cp-overview">
        <div class="cp-row"><strong>本周至今</strong><span>${a.from.slice(5)} 至 ${a.to.slice(5)}</span></div>
        <div class="cp-metrics">${metric("训练天数",a.days)}${metric("正式组",a.groups)}${metric("已记次数",a.reps)}</div>
        <small>上周全周 ${b.groups} 组 · ${difference===0?"持平":(difference>0?"多 ":"少 ")+Math.abs(difference)+" 组"}</small>
        ${row("有记录的计划项",a.completed+" / "+a.planned)}
        ${a.volume?row("已记训练容量",fmt(a.volume," kg")):""}
        ${a.conflicts?"<p>有逐组冲突待核对，统计暂未包括这些组。</p>":""}
      </article>
      <div class="cp-actions">${action("review","深度复盘","btn")}${action("history","反馈历史")}</div>
      ${records.length?`<article class="cp-box"><h3>本周单组最佳</h3>${records.map(x=>row(x.name,x.best.reps+" 次 · "+x.best.date.slice(5))).join("")}</article>`:""}
      ${signals.length?`<article class="cp-box"><h3>值得复盘</h3>${signals.map(x=>row(x.name,"连续三次未提升")).join("")}</article>`:""}
      ${groups.length?`<article class="cp-box"><h3>本周肌群</h3>${groups.map(m=>`${row(m.name,"主 "+m.primary+" · 辅 "+m.secondary)}<div class="cp-track"><i style="width:${100*m.primary/max}%"></i><i style="width:${100*m.secondary/max}%"></i></div>`).join("")}</article>`:""}
      ${data.actions.length?`<label>动作历史<select id="coachExercise">${data.actions.map((x,i)=>`<option value="${i}">${esc(x.name)}</option>`).join("")}</select></label><div id="coachDetail">${detail(data.actions[0])}</div>`:'<div class="cp-empty">还没有逐组记录。记下第一组后，这里会显示动作历史。</div>'}
      ${body?`<article class="cp-box"><h3>近期身体记录</h3>${data.body.slice(0,7).map(x=>row(x.date.slice(5),fmt(x.weight," kg")+" · 睡眠 "+fmt(x.sleep," h"))).join("")}
        ${Object.entries(data.links).map(([k,x])=>row((k==="sleep"?"睡眠":"体重")+"与训练次数","r = "+x.r+" · "+x.n+" 天")).join("")}
        <small>相关系数只描述同步变化。至少 7 天成对数据才计算。</small></article>`:""}
</div>`;
    if($("coachExercise"))$("coachExercise").onchange=e=>$("coachDetail").innerHTML=detail(data.actions[Number(e.target.value)]);
  }
  function memories(){
    const prefs=R.prefs(),usage=R.usage(),memory=R.memory(),current=memory.find(m=>m.id===editing);
    const options=["目标","器材","习惯","身体反馈","偏好"];
    view.innerHTML=`<div class="cp-stack">
      <article class="cp-box"><h3>教练记忆</h3><small>保存在本机，按角色分开。最近 12 条会随教练请求发送给 DeepSeek。</small>
        <div id="coachMemos">${memory.map(m=>`<div class="cp-memo"><small>${esc(m.category)} · ${esc(m.at)}</small><p>${esc(m.value)}</p><div class="cp-actions"><button type="button" data-edit-memo="${esc(m.id)}">编辑</button><button type="button" data-delete-memo="${esc(m.id)}">删除</button></div></div>`).join("")}</div>
        <form id="coachMemoryForm">
          <select id="coachCategory" aria-label="记忆类别">${options.map(o=>`<option ${o===current?.category?"selected":""}>${o}</option>`).join("")}</select>
          <textarea id="coachMemo" aria-label="记忆内容" maxlength="240" placeholder="例如，家里只有哑铃和弹力绳" rows="2" required>${esc(current?.value||"")}</textarea>
          <div class="cp-actions"><button class="btn" type="submit">${current?"保存修改":"添加记忆"}</button>${current?action("cancelEdit","取消"):""}</div>
        </form>
      </article>
      <article class="cp-box"><h3>DeepSeek · 今日用量</h3>
        ${row("请求 / 复用",usage.calls+" / "+usage.cacheHits)}
        ${row("输入 / 输出",usage.input+" / "+usage.output+" tokens")}
        ${row("预估费用","¥ "+usage.cost.toFixed(4))}
        <small>费用为估算值。</small>
        <form id="coachPrefs">
          <label>本机每日预算（元）<input id="coachLimit" type="number" min="0" max="1000" step="0.01" required value="${prefs.limit}"></label>
          <label>模型调度<select id="coachAuto"><option value="auto">自动选择 Flash / Pro</option><option value="fixed">沿用 AI 设置中的模型</option></select></label>
          <label>主动提醒<select id="coachAlerts"><option value="off">关闭</option><option value="daily">每天至多一次</option><option value="weekly">每周至多一次</option></select></label>

          <button type="submit" class="btn full">保存设置</button><div role="status" id="coachSaved"></div>
        </form>
      </article>
    </div>`;
    $("coachAuto").value=prefs.auto?"auto":"fixed";$("coachAlerts").value=prefs.reminders;
    $("coachMemoryForm").onsubmit=e=>{
      e.preventDefault();
      try{R.saveMemory($("coachMemo").value,editing||undefined,$("coachCategory").value);editing="";memories();}
      catch(error){alert(error.message);}
    };
    $("coachPrefs").onsubmit=e=>{
      e.preventDefault();
      R.setPrefs({auto:$("coachAuto").value==="auto",limit:+$("coachLimit").value,reminders:$("coachAlerts").value});
      $("coachSaved").textContent="已保存";scheduleReminders();
    };
  }


  const nav=sheet.querySelector(".cp-nav");
  const dock=createLiquidDock(nav,".view-tab",button=>{
    editing="";
    show(button.dataset.mode,true);
  });

  function show(next,animate=false){
    if(mode==="planner"&&next!=="planner")planner.leave();
    mode=next;
    const chatting=mode==="chat",history=mode==="history";
    sheet.classList.toggle("chat-mode",chatting);
    sheet.classList.toggle("history-mode",!chatting);
    $("coachTitle").textContent=getActiveCharacterCard()?.name||"AI 教练";
    $("coachSubtitle").textContent=mode==="planner"?"定制训练计划":history?"反馈历史":mode==="memory"?"本机偏好与用量":mode==="analytics"?"训练分析":isOpenTrainingSession(getTrainingSession())?"训练中":"训练助手";
    for(const b of nav.querySelectorAll("[data-mode]")){
      const selected=b.dataset.mode===(history?"analytics":mode==="planner"?"chat":mode);
      b.classList.toggle("active",selected);
      b.setAttribute("aria-pressed",String(selected));
    }
    dock.sync({animate});
    for(const el of [chat,$("coachFocus"),$("coachHints"),$("aiCoachChatComposer")])el.hidden=!chatting;
    chat.style.display=chatting?"flex":"none";
    $("aiCoachChatComposer").style.display=chatting?"block":"none";
    view.hidden=chatting;
    if(chatting){
      daySummary();renderCharacterChat();input.placeholder="记录训练、修改计划或提问";
    }else if(mode==="planner")planner.render();
    else if(mode==="analytics")analytics();
    else if(mode==="memory")memories();
    else if(history)view.insertAdjacentHTML("afterbegin",action("back","‹ 返回分析"));
    view.scrollTop=0;
    clearInterval(updateTimer);
    if(chatting&&isOpenTrainingSession(getTrainingSession()))updateTimer=setInterval(daySummary,60000);
  }
  const E=window.CoachEngine;
  const weekLabel=day=>day.moduleName||day.focus||day.items[0]||"休息";
  function weekState(s){
    const range=getCurrentWeekRange();
    const slots=Array(7);
    s.days.forEach((day,index)=>{
      const slot=inferPlanWeekday(day,index)-1,date=range.dates[slot],log=s.logs[date]||{};
      const active=s.session&&(s.session.date===date||!s.session.date&&s.session.dayIndex===index);
      const locked=!!(active||day.items.some((_,i)=>s.checks["d"+index+"_i"+i])||window.CoachPlanner.hasTraining(log,C.activeSets));
      slots[slot]={index,date,day,locked};
    });
    if(s.days.length!==7||slots.includes(undefined))return null;
    const version=JSON.stringify([range.start,s.today,slots.map(({index,day,locked,date})=>[
      index,day.moduleId,day.moduleName,day.moduleType,day.focus,day.items,day.protein,locked,s.logs[date]?.updatedAtIso
    ]),s.checks,s.session?.id]);
    return {slots,version,locked:slots.map(x=>x.locked),range};
  }
  async function adjustWeek(text,s,request){
    if(preview){preview=null;renderCharacterChat();}
    if(request.error)return {reply:request.error};
    const week=weekState(s);
    if(!week)return {reply:"请先补齐从周一到周日的七天计划。"};
    let {order,reason}=request;
    if(!order){
      const profiles=E.weekProfile(week.slots.map(x=>x.day),s.library);
      if(request.rest!=null){
        if(profiles[request.rest].rest)return {reply:E.weekdayNames[request.rest]+"已经是休息日。"};
        const rest=profiles.findIndex((p,i)=>p.rest&&!week.locked[i]);
        if(rest<0)return {reply:"本周没有可用的完整休息日，请指定要对调的两天。"};
        order=week.slots.map((_,i)=>i);
        [order[rest],order[request.rest]]=[request.rest,rest];
        reason="把原有休息日换到"+E.weekdayNames[request.rest]+"，其他训练内容不变。";
      }else{
        const locked=week.locked.map((flag,i)=>flag||week.slots[i].date<s.today);
        if(locked.filter(flag=>!flag).length<2)return {reply:"本周还未开始的日期不足两天，无法重排。"};
        const days=week.slots.map(({day,date},i)=>({
          id:i+1,date,locked:locked[i],name:weekLabel(day),focus:day.focus,
          ...profiles[i],items:day.items.map(t=>t.slice(0,100))
        }));
        const response=await callAiCoach("week_order",{request:text,today:s.today,days},{force:true,timeoutMs:45000});
        if(weekState(R.state())?.version!==week.version)return {reply:"计划或训练进度发生变化，请重新生成预览。"};
        if(response.ok){
          const ids=response.data?.order;
          order=Array.isArray(ids)?ids.map(id=>Number.isInteger(id)?id-1:-1):null;
          reason="DeepSeek 建议 · "+String(response.data?.reason||"按本周安排重新排序").slice(0,120);
        }else{
          if(request.days.length||/器材|加班|出差|休息|受伤|不练|没空|有事|分钟/.test(text)){
            return {reply:"暂时无法核实这些排期条件。可直接指定换日，或按周一到周日列出七天顺序。"};
          }
          order=E.localWeekOrder(profiles,locked);
          reason="本地建议 · 尽量错开主要肌群相同的训练日。";
        }
        const invalid=E.checkWeekOrder(order,locked);
        if(invalid)return {reply:invalid};
      }
    }
    const error=E.checkWeekOrder(order,week.locked);
    if(error)return {reply:error};
    preview={kind:"week",...week,order,reason};
    return {reply:"已生成本周调整预览，确认后才会应用。"};
  }
  function chooseAdjustment(){
    if(coachBusy)return;
    if(log.querySelector(".cp-adjust-picker")){renderCharacterChat();return;}
    if(preview){scrollCharacterChatToLatest();return;}
    const state=weekState(R.state());
    if(!state){
      log.insertAdjacentHTML("beforeend",'<article class="cp-box cp-adjust-picker cp-actions">'+action("daily-plan","调整单日")+action("plan","定制整周计划")+'</article>');
      scrollCharacterChatToLatest();return;
    }
    const options=selected=>state.slots.map(({locked},i)=>
      `<option value="${i}"${locked?" disabled":""}${i===selected?" selected":""}>${E.weekdayNames[i]}</option>`).join("");
    const free=state.slots.flatMap((slot,i)=>slot.locked?[]:[i]);
    const [first,second]=free;
    const swap=free.length<2?'<small>可换日的训练不足两天</small>':`<div class="cp-swap-pair">
      <select id="cpSwapFrom" aria-label="第一个训练日">${options(first)}</select>
      <span aria-hidden="true">⇄</span>
      <select id="cpSwapTo" aria-label="第二个训练日">${options(second)}</select>
      </div>${action("swap-days","预览换日","btn")}`;
    log.insertAdjacentHTML("beforeend",`<article class="cp-box cp-preview cp-adjust-picker">
      <div class="cp-row"><strong>调整计划</strong><button type="button" class="btn-outline" data-cp="dismiss-picker" aria-label="收起调整计划">×</button></div>
      ${swap}
      <div class="cp-plan-choices">${action("daily-plan","调整单日")}${action("reorder-week","整周重排")}</div>
      ${action("plan","定制整周计划","btn-outline full")}
    </article>`);
    scrollCharacterChatToLatest();
  }
  function renderWeekPreview(){
    const {slots,order,range,reason}=preview;
    const rows=slots.map(({day,locked,date},i)=>{
      const source=order[i],changed=i!==source;
      const before=esc(weekLabel(day)),after=esc(weekLabel(slots[source].day));
      return `<div class="cp-week-row${changed?" changed":""}">
        <div><b>${E.weekdayNames[i]}</b><small>${date.slice(5)}</small></div>
        <div>${changed?`<s>${before}</s><strong>${after}</strong>`:before}</div>
        <small>${changed?"原"+E.weekdayNames[source]:locked?"已保留":"不变"}</small>
      </div>`;
    }).join("");
    log.insertAdjacentHTML("beforeend",`<article class="cp-box cp-preview cp-week-preview" aria-label="本周训练顺序预览">
      <h3>本周训练顺序 · ${range.start.slice(5)} – ${range.end.slice(5)}</h3>
      <small>${esc(reason)}</small>${rows}
      <div class="cp-actions">${action("cancel","取消")}${action("apply-week","应用到本周","btn")}</div>
    </article>`);
  }
  function applyWeekPreview(){
    if(preview?.kind!=="week")return;
    const current=weekState(R.state());
    if(!current||current.version!==preview.version||E.checkWeekOrder(preview.order,current.locked)){
      preview=null;message("本周计划或训练进度已变动，请重新生成预览。");return;
    }
    const order=[];
    current.slots.forEach((slot,i)=>{order[slot.index]=current.slots[preview.order[i]].index;});
    window.PlanEditor.applyWeekOrder(order);
    preview=null;
    message("已调整本周训练顺序。长期模板和历史记录保持不变。");
  }

  function renderPreview(){
    if(!preview||!log)return;
    if(preview.kind==="week")return renderWeekPreview();
    const list=(label,items)=>items.length?`<h4>${label}</h4>${items.map(t=>`<p>${esc(t)}</p>`).join("")}`:"";
    const {keep,remove,add,why,index}=preview;
    const today=index===getTodayPlanDayIndex();
    log.insertAdjacentHTML("beforeend",`<article class="cp-box cp-preview"><h3>${esc(preview.day.day)} · 调整预览</h3>
      <small>${esc(why)}</small>${list("保留",keep)}${list("移除",remove)}${list("新增或替换",add)}
      <div class="cp-actions">${action("apply",today?"仅今天":"仅本周该日","btn")}${action("permanent","更新模板")}${action("cancel","取消")}</div></article>`);
  }
  async function adjust(text,s){
    if(preview){preview=null;renderCharacterChat();}
    const when=text.match(/20\d\d-\d\d-\d\d|今天|今日|明天|后天|昨天|前天|(?:星期|周|礼拜)[一二三四五六日天1-7]/)?.[0];
    const target=when?E.planDate(when,s.today):s.session?.date||s.today;
    const index=s.days.findIndex((d,i)=>getDateForPlanDayInCurrentWeek(d.day,i)===target);
    if(index<0||target<s.today||/上周|下周/.test(text))return {reply:"请指定今天至本周日的训练日。"};
    const day=s.days[index],version=R.stamp(index);
    const date=getDateForPlanDayInCurrentWeek(day.day,index);
    const started=(t,i)=>s.checks[`d${index}_i${i}`]||s.logs[date]?.planProgressItems?.some(p=>p.sourcePlanItemIndex===i&&p.completedAmount>0);
    const fixed=day.items.filter(started),items=day.items.filter((t,i)=>!started(t,i));
    if(!items.length)return {reply:"今天的计划都已开始或完成，已保留原记录。"};
    const minutes=Number(text.match(/(\d+)\s*分钟/)?.[1]||0);
    const gear=/弹力[带绳]/.test(text)?"只有弹力绳":/哑铃/.test(text)?"只有哑铃":/无器|徒手|没有器/.test(text)?"无器械":"完整";
    const state={gear,time:minutes?minutes+"分钟":"",energy:/疲劳|累/.test(text)?"累":"",notes:text};
    const payload={dayIndex:index,dayName:day.day,focus:day.focus,items,state,alreadyStarted:fixed};
    const response=await callAiCoach("daily_adjust",payload,{force:true,timeoutMs:45000});
    if(version!==R.stamp(index))return {reply:"训练记录或计划刚有变化，请重新生成预览。"};
    const result=response.ok?normalizeDailyAdjustResponse(response.data,payload):buildLocalDailyAdjustment({...day,items},state);
    const adjusted=normalizePlanItemsList(result.adjustedItems).filter(t=>!fixed.includes(t));
    const blocked=gear==="只有弹力绳"?/杠铃|哑铃|单杠|引体|barbell|dumbbell|pull.up/i:gear==="只有哑铃"?/杠铃|弹力|阻力带|单杠|引体|barbell|band|pull.up/i:gear==="无器械"?/杠铃|哑铃|弹力|阻力带|单杠|引体|barbell|dumbbell|band|pull.up/i:null;
    let remaining=minutes*60;
    const accepted=[];
    for(const t of adjusted){
      if(blocked?.test(t)||t.length>240||accepted.includes(t))continue;
      const seconds=(Number(t.match(/(\d+)\s*分钟/)?.[1]||0)*60)||Math.max(1,Number(t.match(/(\d+)\s*组/)?.[1]||1))*100;
      if(minutes&&seconds>remaining)continue;
      remaining-=seconds;accepted.push(t);
    }
    if(!accepted.length)return {reply:"没有符合时长和器材限制的可用调整，原计划未修改。"};
    const keep=day.items.filter((t,i)=>started(t,i)||accepted.includes(t)),remove=day.items.filter(t=>!keep.includes(t));
    const add=accepted.filter(t=>!day.items.includes(t));
    if(!add.length&&!remove.length)return {reply:"没有需要更改的动作，保留原计划。"};
    if(/直接(?:帮我|给我)?(?:调整|修改|重排|应用)/.test(text)&&!/别|不要|不用|如果|假设|能否|是否|吗|[？?]|模板/.test(text)){
      const raw=response.ok&&extractJsonFromText(response.raw);
      const library=R.catalog();
      const valid=Array.isArray(raw?.adjustedItems)&&JSON.stringify(accepted)===JSON.stringify(raw.adjustedItems)&&
        accepted.every(t=>{
          if(items.includes(t))return true;
          const cmd=E.planCommand("添加"+t,s.today);
          const action=cmd?.name&&library.match(cmd.name).find(a=>a.displayName.replace(/\s+/g,"")===cmd.name);
          return !!action&&(!cmd.dose||(action.recordingMode==="time")===/秒|分钟/.test(cmd.dose));
        });
      if(!valid)return {reply:"未能核对完整的调整方案，计划未修改。请指定要增删或替换的动作。"};
      const next=[...fixed,...accepted];
      return R.writeDay(index,day,next,next.map(t=>day.items.indexOf(t)),"已调整计划，待完成的项目为\n"+accepted.join("\n"));
    }
    const why=[response.ok?"DeepSeek 建议":"本地建议",state.time,gear==="完整"?"":gear,result.message].filter(Boolean).join(" · ");
    preview={index,day,version,keep,remove,add,why,items:[...fixed,...accepted]};
    return {reply:"已生成预览，已开始的动作会保留。确认后才会更改计划。"};
  }
  function applyPreview(permanent){
    if(!preview||preview.kind==="week")return;
    const {index,day,version,items}=preview;
    if(version!==R.stamp(index)){preview=null;message("计划或训练进度已变动，旧预览已失效。");return;}
    if(!confirm(permanent?"确认修改本周及之后的训练模板？同一模块也会更新。":"仅修改本周的这一天，保留已开始的动作？"))return;
    const origins=items.map(t=>day.items.indexOf(t));
    persistVisualPlanDay(index,{...day,items},permanent?"template":"week",origins,day);
    preview=null;renderPlan();updateSummary();daySummary();
    message(permanent?"已更新训练模板。":"已应用本周单日调整，长期模板不变。");
  }
  function scheduleReminders(){
    clearInterval(reminderTimer);
    if(R.prefs().reminders==="off")return;
    reminderTimer=setInterval(remind,60000);
  }
  function remind(){
    const when=R.prefs().reminders,settings=getAiSettings();
    if(when==="off"||document.hidden||settings.quietMode||!settings.enabled||!settings.bubbleEnabled||!settings.deskPetEnabled||panel.style.display!=="none")return;
    const now=new Date(),key="coach-alert-"+(getActiveCharacterCard()?.id||"default");
    const interval=when==="daily"?C.dayKey(now):C.range("week",now).from;
    if(localStorage.getItem(key)===interval)return;
    const s=R.state(),i=getTodayPlanDayIndex(),analysis=R.analysis(s),week=analysis.current,prev=analysis.previous;
    const pb=analysis.actions.find(a=>a.best?.date===s.today&&a.history.length>1);
    const pending=R.progress(s,i,s.today)?.pending||[];
    let line=pb?`${pb.name}刷新个人最佳，单组 ${pb.best.reps} 次。`:"";
    if(!line&&now.getDay()===0&&now.getHours()>=18)line=`本周练了 ${week.days} 天，共 ${week.groups} 个正式组。打开分析查看周报。`;
    if(!line&&week.groups>1.3*prev.groups&&prev.groups>0)line="本周已比上周多练 "+(week.groups-prev.groups)+" 组，记得关注恢复。";
    if(!line&&pending.length&&now.getHours()>=18){
      const repeated=pending.find(t=>[7,14].every(n=>s.logs[window.CoachEngine.shift(s.today,-n)]?.planProgressItems?.some(p=>p.snapshotItemText===t&&p.status!=="completed")));
      line=repeated?"连续两周尚未完成这项动作，是否调整 "+getPlanItemExerciseName(repeated)+"？":"今天还有 "+pending.length+" 项未勾选。";
    }
    if(!line)return;
    localStorage.setItem(key,interval);showCoachBubble(line,"normal",5000);
  }
  function redraw(){
    if(!sheet||mode!=="chat"||view.hidden===false)return;
    renderReceipts();renderPreview();daySummary();
  }
  function send(text){sendCharacterChat(text);}
  const planner=window.createCoachPlanner({view,show,weekState,active:()=>mode==="planner",clearPreview:()=>{preview=null;}});
  log.addEventListener("change",event=>{
    const pair=event.target.closest(".cp-swap-pair");
    if(!pair)return;
    const same=$("cpSwapFrom").value===$("cpSwapTo").value;
    const button=pair.closest(".cp-adjust-picker").querySelector('[data-cp="swap-days"]');
    button.disabled=same;
    button.textContent=same?"请选择不同日期":"预览换日";
  });
  sheet.addEventListener("click",ev=>{
    const b=ev.target.closest("button");if(!b)return;
    const {cp,editMemo,deleteMemo,coachSet}=b.dataset;
    try{
      if(b.dataset.planChoice!=null){
        const selected=R.planReceipts().pendingChoice?.options[Number(b.dataset.planChoice)];
        if(selected)send(selected.displayName);
        return;
      }
      if(editMemo){editing=editMemo;memories();$("coachMemo").focus();return;}
      if(deleteMemo&&confirm("删除这条教练记忆？")){R.clearMemory(deleteMemo);editing="";memories();return;}
      if(coachSet){input.value="第"+coachSet+"组改成";input.focus();return;}
      switch(cp){
        case "remaining":{
          const s=R.state(),date=s.session?.date;
          send(date&&date!==s.today?date+" 还剩哪些动作没做？":"我今天还剩哪些动作没做？");
          break;
        }
        case "short":chooseAdjustment();break;
        case "plan":show("planner");break;
        case "dismiss-picker":renderCharacterChat();break;
        case "daily-plan":
          renderCharacterChat();
          if(!input.value.trim())input.value="今天只有 25 分钟，只有弹力绳，帮我调整计划";
          input.focus();break;
        case "swap-days":{
          const a=E.weekdayNames[Number($("cpSwapFrom").value)],b=E.weekdayNames[Number($("cpSwapTo").value)];
          if(a===b){$("cpSwapTo").focus();break;}
          send("把本周"+a+"和"+b+"的训练对调");break;
        }
        case "reorder-week":send("帮我重排本周训练顺序，尽量错开主要肌群相同的训练日");break;
        case "review":show("chat");send("帮我复盘这周的训练趋势，结合实际数据给出下一步建议。");break;
        case "undo":send("刚才那个取消");break;
        case "undo-plan":send("撤销上次计划修改");break;
        case "cancel-choice":send("取消");break;
        case "history":openAiCoachPanel(true);break;
        case "back":show("analytics");break;
        case "cancelEdit":editing="";memories();break;
        case "apply-week":applyWeekPreview();break;
        case "apply":applyPreview(false);break;
        case "permanent":applyPreview(true);break;
        case "cancel":preview=null;message("已取消，原计划未变。");break;
      }
    }catch(e){alert(e.message);}
  });
  document.addEventListener("keydown",event=>{
    if(event.key==="Escape"&&panel.style.display!=="none")closeAiCoachPanel();
  });
  scheduleReminders();
  return {show,planner,clearPreview(){preview=null;},adjust,adjustWeek,redraw,remind,close(){
    if(mode==="planner"){planner.leave();mode="chat";view.innerHTML="";}
    dock.cancel();clearInterval(updateTimer);
  }};
})(window.CoachRuntime,window.TrainingCore);

