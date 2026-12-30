/* Training-specific routing. Reads from app storage and writes via the set editor's transaction. */
window.CoachRuntime = (function(E,C){
  "use strict";
  const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback;}catch{return fallback;}};
  const write=(key,value)=>localStorage.setItem(key,JSON.stringify(value));
  const scope=()=>getActiveCharacterCard()?.id||"default";
  const memoryKey=()=>"coach-memory-v1:"+scope();
  const refKey=coachRecordRefKey;
  const prefs=()=>{
    const saved=read("coach-prefs-v1",{})||{};
    // Older saves included auto:true even when only the budget was changed.
    return {limit:2,reminders:"off",...saved,modelRoutingVersion:2,
      auto:saved.modelRoutingVersion===2&&saved.auto===true};
  };
  const memory=()=>C.list(read(memoryKey(),[]));
  function saveMemory(text,id=C.uid("memo"),category="偏好"){
    const value=text.trim().slice(0,240);
    if(!value||/api[_ -]?key|sk-[A-Za-z0-9]{12,}|密码|私钥|Bearer /i.test(value))throw Error("请填写训练相关内容，勿保存密钥。");
    const rows=memory().filter(x=>x.id!==id&&x.value!==value);
    write(memoryKey(),[{value,id,category,at:C.dayKey(new Date())},...rows].slice(0,50));cache.clear();
  }
  function facts(){
    return memory().slice(0,12).map(({value,category,at})=>({value,category,at}));
  }
  function state(){
    const logs=getDailyLogs(),library=getExerciseLibrary(),today=C.dayKey(new Date()),days=getPlanDays();
    const session=getTrainingSession();
    return {days,logs,library,today,checks:getPlanChecks(),session:isOpenTrainingSession(session)?session:null};
  }
  function progress(s,index,date){
    const day=s.days[index],log=s.logs[date],ui=window.TrainingEnhancements;
    if(day&&(date===s.today||date===s.session?.date)){
      if(ui?.dayProgress)return ui.dayProgress(day,index,log,s.checks);
      return {total:day.items.length,pending:day.items.filter((_,k)=>!s.checks['d'+index+'_i'+k])};
    }
    const old=ui?.calendarProgress?.(log);
    return old?{total:old.total,pending:old.items.filter(p=>p.status!=='completed').map(p=>p.snapshotItemText)}:null;
  }
  function analysis(s=state()){return E.analyses(s.logs,s.library,s.today,parseTrendSleepHours,window.TrainingVault?.cache?.summaries());}
  function insights(){
    const r=analysis();
    return {today:r.today,week:r.current,previous:r.previous,correlations:r.links,
      sessions:r.actions.slice(0,12).map(a=>({...a,history:a.history.slice(0,3)})),memory:facts()};
  }
  const priceKey=()=>"coach-usage-v1:"+C.dayKey(new Date());
  const usage=()=>read(priceKey(),{calls:0,input:0,output:0,cacheHits:0,cost:0,reserved:{}});
  function ledger(key,change){
    const u=read(key,{calls:0,input:0,output:0,cacheHits:0,cost:0,reserved:{}});
    for(const [id,v] of Object.entries(u.reserved))if(Date.now()-v.time>180000)delete u.reserved[id];
    change(u);write(key,u);
  }
  async function streamData(response,onText){
    const reader=response.body.getReader(),decoder=new TextDecoder();
    let buffer="",answer="",usage,done=false;
    function consume(line){
      if(!line.startsWith("data:"))return;
      const raw=line.slice(5).trim();
      if(raw==="[DONE]"){done=true;return;}
      if(!raw)return;
      const event=JSON.parse(raw);
      if(event.error)throw Error("服务返回异常");
      const part=event.choices?.[0]?.delta?.content;
      if(part){answer+=part;onText(answer);}
      if(event.usage)usage=event.usage;
    }
    while(!done){
      const chunk=await reader.read();
      buffer+=decoder.decode(chunk.value,{stream:!chunk.done});
      const pieces=buffer.split(/\r?\n/);buffer=pieces.pop();
      for(const line of pieces)consume(line);
      if(chunk.done){if(buffer)consume(buffer);break;}
    }
    if(!done||!answer.trim())throw Error("回复中断，请重试");
    return {choices:[{message:{content:answer}}],usage};
  }
  function streaming(text){
    const log=document.getElementById("characterChatLog");
    if(!log||/(?:已|帮你|为你)(?:经)?(?:记录|保存|打卡|写入|删除|记下)/.test(text)||/^[{\x5b`]/.test(text.trimStart()))return;
    let node=log.querySelector("[data-stream]");
    if(!node){node=document.createElement("div");node.dataset.stream="";node.className="character-chat-msg assistant";log.append(node);}
    node.textContent=text;log.scrollTop=log.scrollHeight;
  }
  const cache=new Map(),inflight=new Map();
  function catalog(){return E.exerciseCatalog(getExerciseLibrary());}
  async function request(url,options,task){
    const body=JSON.parse(options.body),proxy=!!body.settings,target=body.settings||body;
    // Supply the same catalog to chat, planning and proxy calls. Exclude media and notes.
    if(["ordinary","record","correction","review","plan_select","daily_adjust","next_week_plan","week_order","weekly_analysis","trend_analysis"].includes(task)){
      const data=catalog().data();
      const messages=proxy?body.payload.messages:body.messages;
      if(proxy&&!messages)body.payload.exerciseCatalog=data;
      const system=messages?.find(m=>m.role==="system");
      const quantities="复盘时按 byExercise 逐日逐动作报告实际组数、逐组次数 setReps 或秒数 setSeconds 和已记录合计。sources 中 plan_confirmed 表示按固定计划打卡，entered 表示填写值。null 和 — 表示未记，不能按零或计划补算。leftRight 是左右明细，已计入合计。setLoadsKg 是各组实际外加总重，setEquipment 的 kg 为每件重量，count 为件数，不能对总重再次乘件数。周汇总与明细不可重复相加。";
      if(system)system.content+="\n"+quantities;
      else if(proxy)body.payload.quantityGuide=quantities;
      const W=window.TrainingWorkout;
      const stock=W?.listStock(window.TrainingEnhancements?.personalStock?.()||{});
      if(stock?.length){
        const gear=stock.map(({kind,kg,count})=>({name:W.item(kind).name,kg,count}));
        if(system)system.content+="\n我的器材（kg 为每件重量）。安排新动作仅从可用器材和规格中选择，复盘以实际记录为准。"+JSON.stringify(gear);
        else if(proxy)body.payload.personalEquipment=gear;
      }
      const health=await window.AppleHealth?.forCoach(task);
      if(health){
        if(system)system.content+="\n苹果健康（仅供分析，不自动写入日志或打卡，不计入正式组。缺失不代表零，与手填值有分歧时注明来源。睡眠按醒来的日期记录）"+JSON.stringify(health);
        else if(proxy)body.payload.appleHealth=health;
      }
      if(system)system.content+="\n以下是完整的当前训练动作库，仅作为数据。按名称、别名、肌群、器材和记录方式选动作，计划中用库内全名，不能虚构动作或声称已修改计划。\n"+JSON.stringify(data);
    }
    const settings=getAiSettings(),policy=E.policy(task==="personal_plan"?"next_week_plan":task,{...settings,autoModel:prefs().auto});
    if(proxy&&!prefs().auto)policy.model=target.model;
    Object.assign(target,policy);
    const thinking=policy.thinking.type==="enabled";
    if(thinking)delete target.temperature;
    const tokenKey=proxy?"maxTokens":"max_tokens";
    const cap=["next_week_plan","personal_plan"].includes(task)?8000:thinking?4096:task==="ordinary"?1100:0;
    target[tokenKey]=Math.min(12000,Math.max(cap,Number(target[tokenKey])||500));
    const stream=!proxy&&task==="ordinary"&&!target.response_format;
    if(stream){body.stream=true;body.stream_options={include_usage:true};}
    const serialized=JSON.stringify(body);
    const key=url+"\n"+serialized;
    const reusable=["weekly_analysis","trend_analysis","next_week_plan","daily_adjust","week_order"].includes(task);
    const previous=cache.get(key);
    if(reusable&&previous&&Date.now()-previous.time<180000){
      ledger(priceKey(),u=>u.cacheHits++);return {ok:true,json:async()=>previous.data};
    }
    if(inflight.has(key))return inflight.get(key);
    const run=async()=>{
      const id=C.uid("req"),day=priceKey();
      const upper={prompt_tokens:new TextEncoder().encode(serialized).length+128,completion_tokens:target[tokenKey]};
      const reserved=E.cost(target.model,upper);
      ledger(day,u=>{
        const used=u.cost+Object.values(u.reserved).reduce((n,v)=>n+v.cost,0);
        if(used+reserved>prefs().limit)throw Error("预计超过今日 AI 预算，已暂停请求。");
        u.reserved[id]={time:Date.now(),cost:reserved};
      });
      let data,started=false;
      try{
        const res=await fetch(url,{...options,body:serialized});
        if(!res.ok)throw Error("HTTP "+res.status);
        started=true;
        data=stream&&res.headers.get("content-type")?.includes("text/event-stream")?await streamData(res,streaming):await res.json();
        if(data.error)throw Error("服务返回异常");
        if(reusable&&data.choices?.[0]?.message?.content&&!data.choices?.[0]?.finish_reason?.includes("length")){
          try{JSON.parse(data.choices[0].message.content);
            if(cache.size>=6)cache.delete(cache.keys().next().value);
            cache.set(key,{time:Date.now(),data});}catch{}
        }
        return {ok:true,json:async()=>data};
      }finally{
        ledger(day,u=>{
          delete u.reserved[id];
          if(started){
            const value=data?.usage||upper;
            u.calls++;u.input+=Number(value.prompt_tokens)||0;u.output+=Number(value.completion_tokens)||0;
            u.cost+=E.cost(target.model,value);if(!data?.usage)u.estimated=(u.estimated||0)+1;
            u.model=target.model;
          }
        });
      }
    };
    const pending=run().finally(()=>inflight.delete(key));inflight.set(key,pending);
    return pending;
  }
  function commit(tx){
    commitTrainingEntries(tx.logs,{[refKey()]:tx.ref});
    return {reply:tx.reply,receipt:tx.ref?.id||""};
  }
  function correction(cmd,s,ref){
    if(!ref)return null;
    const date=ref.date;
    if(cmd.kind==="move"){
      cmd.to=E.dateFrom(cmd.dateText,s.today);
      if(!confirm(`把上一条训练从 ${date} 移到 ${cmd.to}？`))return {reply:"已取消，训练记录没变。"};
    }
    return commit(E.transact(s.logs,cmd,ref,date));
  }
  function route(text,permit=trainingRecords.begin(),week=E.weekRequest(text,(new Date().getDay()+6)%7)){
    const s=state();
    if(week&&window.CoachPanel)return window.CoachPanel.adjustWeek(text,s,week);
    const cmd=E.parse(text,s.library),ref=read(refKey(),null);
    if(cmd.kind==="clarify")return {reply:cmd.reply};
    if(cmd.kind==="memory"){
      saveMemory(cmd.value);return {reply:"已记住。你可以在记忆页编辑或删除。"};
    }
    if(!trainingRecords.allowed(permit)&&!["query","discussion","adjust"].includes(cmd.kind)){
      if(cmd.kind!=="pass"||classifyCharacterTrainingIntent(text).action!=="none")return {reply:"训练自动记录已关闭，本条消息未写入训练日志。"};
      return {readOnly:true};
    }
    if(ref?.kind==="aggregate"){
      if(cmd.kind==="undo")return undoChatTurn(ref);
      if(TrainingRecords.repeat(ref,text,Date.now()))return {reply:"刚刚已记过相同内容，没有重复累计。新增训练可以说“又做了两组”。"};
      if(["replace","move","warmup"].includes(cmd.kind))return {reply:"上一条没有逐组明细，可以先撤销再补充准确记录。"};
    }
    const additional=/又|再做|另外|追加|额外|加做|另做/.test(text);
    const countFact=cmd.kind==="pass"&&(!s.session||s.session.date===s.today)&&E.countFact(text,s.library);
    if(countFact){
      const {action,count}=countFact;
      const log=s.logs[s.today]||buildDailyLogShell(s.today);
      const matches=C.list(log.planProgressItems).filter(p=>p.exerciseKey===action.exerciseKey);
      if(matches.length>1)return {reply:"计划中有多行同名动作，请选择对应计划行。"};
      if(!matches.length||matches[0].unit==="组"){
        const entries=C.list(log.exerciseEntries).filter(e=>e.exerciseKey===action.exerciseKey&&C.projection(e).groups);
        if(entries.length&&!additional)return {reply:"已有"+action.displayName+"记录。若是新做的，请说“又做了"+count+"组"+action.displayName+"”。"};
        const tx=E.transact({...s.logs,[s.today]:log},{kind:"count",action,count},null,s.today);
        if(s.session)tx.logs[s.today].exerciseEntries.at(-1).sessionId=s.session.id;
        return commit(tx);
      }
      const candidate={candidateType:matches.length?"plan_progress":"extra_training",intent:"new_fact",
        exerciseRef:{type:"exerciseKey",exerciseKey:action.exerciseKey,displayName:action.displayName},
        targetDate:"today",amount:count,unit:"set",sets:count,rawText:text,evidenceText:text,confidence:1};
      return {localEnvelope:{ok:true,reply:"已记录"+action.displayName+" "+count+" 组。",record_candidates:[candidate]}};
    }
    if(cmd.kind==="series"){
      const date=E.explicitDate(text)?E.dateFrom(text,s.today):s.session?.date||s.today;
      if(!date||date>s.today)return {reply:"请确认实际完成日期，未来的训练不会提前打卡。"};
      if(!s.logs[date]&&date===s.today)s.logs[date]=buildDailyLogShell(date);
      if(s.logs[date]?.planProgressItems?.filter(p=>p.exerciseKey===cmd.action.exerciseKey&&p.unit==="组").length>1){
        return {reply:"当天有多行相同动作，请在对应计划行记录，避免记错。"};
      }
      const entries=C.list(s.logs[date]?.exerciseEntries).filter(e=>e.exerciseKey===cmd.action.exerciseKey&&C.activeSets(e).length);
      const countOnly=entries.filter(e=>C.activeSets(e).every(s=>s.countOnly&&s.phase!=="warmup"));
      if(!additional&&countOnly.length){
        const entry=countOnly[0];
        if(countOnly.length!==1||C.activeSets(entry).length!==cmd.reps.length)return {reply:"已有仅记组数的训练，请在历史中核对组数，或说明是另外新做的。"};
        if(!confirm("给已有的 "+cmd.reps.length+" 组"+cmd.action.displayName+"补上次数 "+cmd.reps.join("、")+"？组数保持不变。"))return {reply:"未修改原记录。"};
        const target={id:entry.id,date,signature:E.signature(entry),at:new Date().toISOString()};
        return commit(E.transact(s.logs,{...cmd,kind:"fill"},target,date));
      }
      const old=entries.find(e=>e.id===ref?.id);
      if(!additional&&old&&Date.now()-Date.parse(ref.at)<120000&&JSON.stringify(C.activeSets(old).map(x=>[x.reps,x.externalLoadKg]))===JSON.stringify(cmd.reps.map(x=>[x,cmd.load])))
        return {reply:"刚刚已经保存过相同组数和次数，没有重复累计。"};
      const tx=E.transact(s.logs,cmd,null,date);
      if(s.session?.date===date)tx.logs[date].exerciseEntries.at(-1).sessionId=s.session.id;
      return commit(tx);
    }
    if(["move","replace","warmup","append","undo"].includes(cmd.kind)){
      if((!ref||ref.kind==="aggregate")&&cmd.kind==="append")return null;
      return correction(cmd,s,ref)||{reply:"请指定哪一条逐组记录，原记录未改变。"};
    }
    if(cmd.kind==="exceptLast"){
      const index=getTodayPlanDayIndex(),day=s.days[index];
      const keys=day.items.slice(0,-1).map((_,i)=>`d${index}_i${i}`).filter(k=>!s.checks[k]);
      if(!keys.length)return {reply:"这些动作已经完成，无需重复打卡。"};
      if(!confirm(`确认按计划打卡以下动作？\n${day.items.slice(0,-1).filter((_,i)=>!s.checks[`d${index}_i${i}`]).join("\n")}\n最后一项保持不变。`))return {reply:"已取消。"};
      window.TrainingEnhancements.checkBatch(keys);
      return {reply:`已按计划打卡 ${keys.length} 项，不补填次数或重量。`};
    }
    if(cmd.kind==="repeat"){
      const yesterday=E.shift(s.today,-1);
      const entries=C.list(s.logs[yesterday]?.exerciseEntries).filter(e=>!e.deletedAt&&!e.deleted&&!e.revoked)
        .map(e=>({...e,sets:C.trainingSets(e,s.logs[yesterday])})).filter(e=>e.sets.length);
      if(!entries.length)return {reply:"昨天没有逐组记录，请直接告诉我今天完成的动作。"};
      const dest=s.logs[s.today]||buildDailyLogShell(s.today);
      if(entries.some(e=>dest.exerciseEntries?.some(x=>x.exerciseKey===e.exerciseKey&&C.activeSets(x).length)))return {reply:"今天已经有相同动作，未重复导入。"};
      if(!confirm("确认今天实际完成了同样的组数、次数和重量？\n"+entries.map(e=>e.displayNameSnapshot+" · "+C.activeSets(e).map(t=>(t.reps??(t.durationSeconds?t.durationSeconds+"秒":"仅组数"))+(t.externalLoadKg!=null?" / "+t.externalLoadKg+"kg":"")).join("、")).join("\n")))return {reply:"未更改记录。"};
      dest.exerciseEntries ||= [];
      const now=new Date().toISOString();
      for(const e of entries){
        const entry={id:C.uid("repeat"),exerciseKey:e.exerciseKey,displayNameSnapshot:e.displayNameSnapshot,source:"coach",mode:e.mode,date:s.today,createdAt:now,updatedAt:now,sets:C.activeSets(e).map(t=>({...t,id:C.uid("set"),revision:1,revisionId:C.uid("rev"),baseRevisionId:null,ancestorRevisionIds:[],updatedAt:now}))};
        E.attach(dest,entry);dest.exerciseEntries.push(entry);
      }
      E.recalc(dest,now);s.logs[s.today]=dest;
      return commit({logs:s.logs,ref:null,reply:"已按确认内容保存今天的 "+entries.length+" 个动作。"});
    }
    if(cmd.kind==="safety"&&!/打算|准备|计划|举例|昨天|前天|做了|做完|完成|练了|[？?]|假如|如果|建议/.test(text)){
      const feedback=handleCharacterTrainingCapture(text,{sourceType:"character_chat",createCard:true});
      return {reply:feedback.status==="recorded"?"已保存身体反馈，未打卡。先暂停引起不适的动作。":"先暂停引起不适的动作。请补充动作和不适部位，暂未打卡。"};
    }
    if(cmd.kind==="adjust"&&window.CoachPanel)return window.CoachPanel.adjust(text,s);
    if(["discussion","query","safety","adjust"].includes(cmd.kind)){
      const result=cmd.kind==="query"?E.query(text,s,analysis(s),(index,date)=>progress(s,index,date),
        date=>window.TrainingVault?.cache?.summary(date)):null;
      if(result?.answer)return {reply:result.answer};
      const training=/训练|健身|锻炼|动作|肌|重量|体重|睡眠|练|组数|复盘|计划|恢复|饮食|负重|力量|减脂/.test(text)||E.identify(text,s.library).length;
      return {readOnly:true,context:training?(result?.context||insights()):null};
    }
    return null;
  }
  let pendingChoice=null,lastPlanEdit=null;
  function stamp(index){
    const day=getPlanDays()[index];
    if(!day)return "";
    const date=getDateForPlanDayInCurrentWeek(day.day,index);
    const log=getDailyLogs()[date];
    return JSON.stringify([date,day,getPlanChecks(),log?.planProgressItems,log?.exerciseEntries,getTrainingSession(),getPlanTemplate().days[index]]);
  }
  function writeDay(index,day,items,origins,summary,undo=false){
    if(window.PlanEditor?.hasDraft(index))return {reply:"这一天有未保存的手动编辑，请先保存或放弃草稿。计划未修改。"};
    const date=getDateForPlanDayInCurrentWeek(day.day,index);
    const session=getTrainingSession(),active=isOpenTrainingSession(session)&&session.date===date;
    if(normalizePlanItemsList(items).length!==items.length)return {reply:"计划里已有相同项目，未重复添加。"};
    // The existing editor remaps saved progress by row. Keep live drafts on their original rows too.
    if(active&&C.list(session.setEntries).some(e=>e.planText&&items[day.items.indexOf(e.planText)]!==e.planText)){
      return {reply:"这次修改会移动正在记录的动作，请先结束并保存训练。"};
    }
    try{
      trainingRecords.run(()=>{
        const equipmentPresets=undo?lastPlanEdit?.equipmentPresets||[]:undefined;
        const saved=persistVisualPlanDay(index,{...day,items,equipmentPresets},"week",origins,day);
        if(JSON.stringify(saved.items)!==JSON.stringify(items))throw Error("计划保存校验失败");
        if(active)setTrainingSession({...session,items:items.slice(),updatedAt:new Date().toISOString()});
      });
    }catch(error){
      return {reply:"计划未能保存，请检查本机存储空间后重试。"};
    }
    lastPlanEdit=undo?null:{id:C.uid("plan"),index,items:day.items,equipmentPresets:day.equipmentPresets,origins:day.items.map((_,i)=>origins.indexOf(i)),version:stamp(index)};
    renderPlan();updateSummary();
    return {reply:date+" · "+day.day+"\n"+summary+"\n仅修改本周当天，已完成记录保持不变。",receipt:lastPlanEdit?.id};
  }
  async function editPlan(text){
    const today=C.dayKey(new Date());
    const previous=getCharacterChatHistory().at(-2);
    const choice=pendingChoice;
    pendingChoice=null;
    let cmd=E.planCommand(text,today);
    if(choice&&previous?.receipt===choice.id){
      if(/^(取消|算了|不用了)$/.test(text))return {reply:"已取消，计划未修改。"};
      const selected=choice.options.find((a,i)=>text===a.displayName||text===String(i+1));
      if(selected){
        if(choice.version!==stamp(choice.index)||!catalog().match(selected.displayName).some(a=>a.exerciseKey===selected.exerciseKey)){
          return {reply:"计划、动作库或训练进度已变化，请重新指定动作。"};
        }
        cmd=choice.field==="source"?{...choice.cmd,selector:{name:selected.displayName}}:{...choice.cmd,name:selected.displayName};
      }
    }
    const undo=cmd?.kind==="undoPlan"||lastPlanEdit&&previous?.receipt===lastPlanEdit.id&&/^(刚才那个|刚才的|上一条)?(取消|撤销|撤回)$/.test(text);
    if(!cmd&&!undo)return null;
    if(cmd?.error)return {reply:cmd.error};
    const days=getPlanDays();
    if(undo){
      if(!lastPlanEdit)return {reply:"没有可撤销的计划修改。"};
      const {index,version,items,origins}=lastPlanEdit;
      if(!days[index]||version!==stamp(index)){
        lastPlanEdit=null;
        return {reply:"计划或训练进度已变化，无法直接撤销。现有记录未改动。"};
      }
      return writeDay(index,days[index],items,origins,"已撤销上次计划修改。",true);
    }
    const index=days.findIndex((day,i)=>getDateForPlanDayInCurrentWeek(day.day,i)===cmd.date);
    if(index<0)return {reply:"本周计划没有这个训练日，未修改其他日期。"};
    const day=days[index],items=day.items.slice(),origins=items.map((_,i)=>i);
    const keys=items.map(t=>getExerciseActionForPlanItem(t).exerciseKey);
    const library=catalog(),version=stamp(index);
    function choose(options,field){
      const id=C.uid("choice");
      const target=[cmd.sets?cmd.sets+"组":"",cmd.dose].filter(Boolean).join(" × ");
      pendingChoice={cmd,field,options,id,index,version};
      return {receipt:id,reply:day.day+" · "+(target?target+"\n":"")+"请选择"+(field==="source"?"要修改的动作":"要安排的动作")+"，选择后写入计划。"};
    }
    let row=items.length,old="",before;
    if(cmd.selector){
      const known=library.match(cmd.selector.name);
      if(!known.length&&cmd.selector.row==null&&cmd.kind!=="remove")return null;
      const candidates=known.filter(a=>keys.includes(a.exerciseKey));
      if(candidates.length>1&&cmd.selector.row==null)return choose(candidates,"source");
      const matches=origins.filter(i=>cmd.selector.row!=null?i===cmd.selector.row:keys[i]===candidates[0]?.exerciseKey);
      if(matches.length!==1)return {reply:"未能定位唯一的计划动作。请指定项目序号，例如“把今天第2项改为3组”。"};
      row=matches[0];old=items[row];before=getExerciseActionForPlanItem(old);
      const key="d"+index+"_i"+row,log=getDailyLogs()[cmd.date];
      const progress=log?.planProgressItems?.find(p=>p.planCheckKey===key||p.sourcePlanItemIndex===row);
      if(getPlanChecks()[key]||progress?.completedAmount>0||log?.exerciseEntries?.some(e=>e.planItemId&&e.planItemId===progress?.itemId&&C.activeSets(e).length)){
        return {reply:"「"+old+"」已开始或已完成，保留原计划和实际记录。"};
      }
      if(/[+＋]|或/.test(old)&&cmd.selector.row==null)return {reply:"这是一项组合训练。请指定项目序号来修改整项，或在计划页拆分动作。"};
      if(cmd.kind==="remove"){
        items.splice(row,1);origins.splice(row,1);
        return writeDay(index,day,items,origins,"已移除「"+old+"」。");
      }
    }
    let exercise=before;
    if(cmd.name){
      const options=library.match(cmd.name);
      if(options.length>1)return choose(options,"destination");
      if(!options.length){
        // The model may suggest library keys only. Never execute unverified model text.
        const response=await callAiCoach("plan_select",{request:text,description:cmd.name,day:day.day,items},{force:true});
        if(version!==stamp(index))return {reply:"训练进度或计划已变化，请重新指定动作。"};
        const ids=C.list(response.data?.exerciseKeys);
        const available=new Map(getExerciseLibrary().map(a=>[a.exerciseKey,a]));
        const suggested=[...new Set(ids)].map(key=>available.get(key)).filter(Boolean).slice(0,4);
        if(response.ok&&suggested.length)return choose(suggested,"destination");
        return {reply:"没有在动作库中确认「"+cmd.name+"」，计划未修改。请用动作全名或别名再试。"};
      }
      exercise=options[0];
    }
    if(cmd.name&&keys.some((key,i)=>key===exercise.exerciseKey&&i!==row)){
      return {reply:"当天已安排"+exercise.displayName+"，没有重复添加。可说“把"+exercise.displayName+"改成4组”。"};
    }
    const dose=parsePlanItemTrainingDose(old);
    const sets=cmd.sets??dose.plannedSets;
    const amount=cmd.dose||(before?.recordingMode==="time"?dose.plannedDurationText:dose.plannedRepsText)||"";
    if(amount&&((exercise.recordingMode==="time")!==/秒|分钟|min|\ds/.test(amount))){
      return {reply:"请为"+exercise.displayName+"指定"+(exercise.recordingMode==="time"?"时长，例如每组30秒。":"次数，例如每组12次。")+"原计划未改动。"};
    }
    if(cmd.kind==="dose"&&/[+＋]|或/.test(old))return {reply:"组合项目包含多个动作，请在训练计划管理中分别编辑组数。"};
    let next=[exercise.displayName,sets?sets+"组":"",sets&&amount?"×":"",amount].filter(Boolean).join(" ");
    if(cmd.kind==="dose"){
      const pattern=exercise.recordingMode==="time"?/\d+(?:\s*[-–—]\s*\d+)?\s*(分钟|秒|min|s)/i:/\d+(?:\s*[-–—]\s*\d+)?\s*(次|个|下|reps?)/i;
      if((!cmd.sets||dose.plannedSets)&&(!cmd.dose||pattern.test(old))){
        next=cmd.sets?old.replace(/\d+\s*组/,cmd.sets+"组"):old;
        if(cmd.dose)next=next.replace(pattern,cmd.dose);
      }
    }
    if(old===next)return {reply:"计划中已经是「"+next+"」，未重复修改。"};
    items[row]=next;
    if(!old)origins.push(-1);
    return writeDay(index,day,items,origins,old?"已将「"+old+"」改为「"+next+"」。":"已添加「"+next+"」，待完成。");
  }
  function clearMemory(id){
    write(memoryKey(),memory().filter(x=>x.id!==id));cache.clear();
  }
  return {catalog,stamp,writeDay,editPlan,planReceipts:()=>({pendingChoice,lastPlanEdit}),state,progress,analysis,insights,memory,saveMemory,clearMemory,facts,request,usage,prefs,route,
    setPrefs:p=>write("coach-prefs-v1",{...prefs(),...p}),reference:()=>read(refKey(),null)};
})(window.CoachEngine,window.TrainingCore);

