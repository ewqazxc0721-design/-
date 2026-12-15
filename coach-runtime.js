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
  function analysis(s=state()){return E.analyses(s.logs,s.library,s.today,parseTrendSleepHours);}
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
  async function request(url,options,task){
    const body=JSON.parse(options.body),proxy=!!body.settings,target=body.settings||body;
    const settings=getAiSettings(),policy=E.policy(task,{...settings,autoModel:prefs().auto});
    if(proxy&&!prefs().auto)policy.model=target.model;
    Object.assign(target,policy);
    const thinking=policy.thinking.type==="enabled";
    if(thinking)delete target.temperature;
    const tokenKey=proxy?"maxTokens":"max_tokens";
    const cap=task==="next_week_plan"?8000:thinking?4096:task==="ordinary"?1100:0;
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
      const entries=C.list(s.logs[yesterday]?.exerciseEntries).filter(e=>C.activeSets(e).length);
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
      const result=cmd.kind==="query"?E.query(text,s,analysis(s)):null;
      if(result?.answer)return {reply:result.answer};
      const training=/训练|健身|锻炼|动作|肌|重量|体重|睡眠|练|组数|复盘|计划|恢复|饮食|负重|力量|减脂/.test(text)||E.identify(text,s.library).length;
      return {readOnly:true,context:training?(result?.context||insights()):null};
    }
    return null;
  }
  function clearMemory(id){
    write(memoryKey(),memory().filter(x=>x.id!==id));cache.clear();
  }
  return {state,analysis,insights,memory,saveMemory,clearMemory,facts,request,usage,prefs,route,
    setPrefs:p=>write("coach-prefs-v1",{...prefs(),...p}),reference:()=>read(refKey(),null)};
})(window.CoachEngine,window.TrainingCore);

