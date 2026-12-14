/* Local training queries and set transactions. The model never owns a write. */
(function(root, factory){
  const engine = factory(root.TrainingCore || require("./training-core.js"));
  if(typeof module === "object" && module.exports) module.exports = engine;
  else root.CoachEngine = engine;
})(globalThis, function(C){
  "use strict";
  const {list,copy,uid,dayKey,range,activeSets,editSet} = C;
  const shift = (date,n) => { const d = new Date(date+"T12:00:00"); d.setDate(d.getDate()+n); return dayKey(d); };
  const units = "零一二三四五六七八九";
  function integer(s){
    const raw = String(s).replace("两","二");
    if(/^\d+$/.test(raw)) return Number(raw);
    if(raw.includes("十")){
      const [a,b]=raw.split("十");
      return (a?units.indexOf(a):1)*10+(b?units.indexOf(b):0);
    }
    return raw?units.indexOf(raw):NaN;
  }
  function dateFrom(text, today){
    const iso=text.match(/20\d\d-\d\d-\d\d/)?.[0];
    if(iso) return shift(iso,0)===iso ? iso : null;
    if(/前天/.test(text))return shift(today,-2);
    if(/昨天|昨晚/.test(text))return shift(today,-1);
    const day=text.match(/(上|本|这)?(?:星期|周)([一二三四五六日天])/);
    if(day) return shift(range("week",new Date(today+"T12:00:00")).from,"一二三四五六日".indexOf(day[2].replace("天","日"))-(day[1]==="上"?7:0));
    return today;
  }
  const question = /[?？]|多少|多重|几组|几次|多久|哪些|什么|怎么|还剩|上次|最佳|纪录|总结|复盘|对比|相比|比上|比这|进步|退步|趋势|分析|差距|是否|可以吗|了吗|如何|建议|查一下|查询|调整|推荐|未完成|还要|帮我看/;
  const future = /准备|打算|计划做|要做|想做|明天|后天|下周|还没|没有做|没做|别记|不要记|假如|假设|如果|比如|例如|举例|假装|他说|她说|朋友|教练说|帮他|帮她|预计|目标是/;
  const safety = /疼|痛|受伤|不舒服|不适|头晕|麻木/;
  function identify(text,library){
    const hits=[];
    for(const a of library) for(const name of [a.displayName,...list(a.aliases)]){
      if(!name||name.length<2) continue;
      const i=text.toLowerCase().indexOf(name.toLowerCase());
      if(i>=0) hits.push({a,name,i,end:i+name.length});
    }
    // Ignore a short alias contained in a more specific name, wherever it starts.
    const distinct=hits.filter(h=>!hits.some(x=>x.i<=h.i&&x.end>=h.end&&x.name.length>h.name.length));
    return [...new Map(distinct.map(h=>[h.a.exerciseKey,h.a])).values()];
  }
  const memoryCommand = /^(?:请|帮我)?(?:记住|记一下我的)[：:,，\s]*(.+)$/s;
  function memoryText(text){return String(text||"").trim().match(memoryCommand)?.[1]?.trim()||"";}
  function explicitDate(text){return /今天|昨天|昨晚|前天|(?:星期|周)[一二三四五六日天]|20\d\d-\d\d-\d\d/.test(text);}
  // An extraction is only a proposal. Match every quoted fact against this turn,
  // before the protocol can persist or reconcile it with a plan row.
  function supported(candidate,raw,library,today){
    const clean=x=>String(x||"").normalize("NFKC").toLowerCase().replace(/[\s,，、。！!]/g,"");
    const quote=clean(candidate.evidenceText||candidate.rawText);
    if(!quote||!clean(raw).includes(quote))return false;
    if(candidate.evidenceSource&&candidate.evidenceSource!=="current_user_message")return false;
    if(!["plan_progress","extra_training"].includes(candidate.candidateType))return true;
    const date=explicitDate(raw)?dateFrom(raw,today):today;
    if(!date||date>today)return false;
    const target=candidate.targetDateIso||candidate.targetDate||candidate.targetDateText;
    if(target){
      const relative={yesterday:"昨天",today:"今天",day_before_yesterday:"前天"}[target]||target;
      if((explicitDate(relative)&&dateFrom(relative,today)!==date)||/明天|后天|tomorrow/.test(relative))return false;
    }
    const ref=candidate.exerciseRef||{};
    const key=ref.exerciseKey||candidate.exerciseKey,name=ref.displayName||candidate.exerciseName;
    const names=identify(quote,library),item=library.find(a=>a.exerciseKey===key);
    if(key&&(!item||!names.some(a=>a.exerciseKey===key)))return false;
    if(name&&!quote.includes(clean(name))&&!names.some(a=>a.displayName===name||list(a.aliases).includes(name)))return false;
    if(!key&&!name&&!candidate.needsConfirmation)return false;
    const unit=String(candidate.unit||"").toLowerCase();
    const category=u=>/^(组|轮|套|sets?)$/.test(u)?"sets":/^(次|个|下|reps?)$/.test(u)?"reps":/^(分|分钟|mins?|minutes?)$/.test(u)?"minutes":/^(秒|s|seconds?)$/.test(u)?"seconds":"";
    const quantities=[...quote.matchAll(/(\d+(?:\.\d+)?|[零一二三四五六七八九十两]+)(组|轮|套|次|个|下|分钟?|秒|sets?|reps?|minutes?|mins?|seconds?|s)/g)]
      .map(m=>[category(m[2]),Number(m[1])||integer(m[1])]);
    for(const [field,value] of [[category(unit),candidate.amount],["sets",candidate.sets],["reps",candidate.reps]]){
      if(value==null||value==="")continue;
      if(!quantities.some(([k,n])=>k===field&&n===Number(value)))return false;
    }
    return true;
  }
  // Recognize only literal, completed counts for exactly one known exercise.
  // A goal, a mixed unit, an approximate count or a pronoun needs more context.
  function countFact(text,library){
    const t=text.trim().replace(/\s+/g,"").replace(/[！。!]+$/,"");
    const body=t.replace(/^(?:我)?(?:今天)?(?:刚才|刚刚)?(?:又|再)?(?:做了|完成了?|练了|做完了?|打卡了?)/,"");
    if(t===body)return null;
    const first=body.match(/^([一二两三四五六七八九十\d]+)组(.+)$/);
    const match=first||body.match(/^(.+?)([一二两三四五六七八九十\d]+)组$/);
    if(!match)return null;
    const count=integer(match[first?1:2]),name=match[first?2:1];
    const actions=library.filter(a=>[a.displayName,...list(a.aliases)].some(v=>v&&v.replace(/\s+/g,"").toLowerCase()===name.toLowerCase()));
    if(actions.length!==1||!(count>0&&count<=30))return null;
    return {action:actions[0],count};
  }
  function parse(text,library){
    const raw=String(text||"").trim(), t=raw.replace(/\s+/g,"").replace(/[！。!]+$/,"");
    if(!t)return {kind:"empty"};
    if(/(不要|别|不许)(?:记录|记下|写入|打卡)|^我没|未做|假设|举例|只是例子/.test(t))return {kind:"discussion"};
    const memo=memoryText(raw);
    if(memo)return {kind:"memory",value:memo.slice(0,240)};
    if(/^(?:刚才|刚刚|上次|上一条|刚才那条|刚才那个|刚才的记录)?(?:取消|撤回|撤销)(?:刚才(?:那个|那条|的记录)?|上一条)?$/.test(t))return {kind:"undo"};
    if(/别帮我记|无需记录|不要帮我记|不需要记录|不打卡|还未完成|没练|没有练|下次再练|不是真的|只是讨论/.test(t))return {kind:"discussion"};
    if(safety.test(t)) return {kind:"safety"};
    if(/(?:只有|还有|只剩|改为|改成|调整).*(分钟|器材|弹力|哑铃|徒手|杠铃)|(?:调整|重排|缩短).*(训练|计划)|(?:训练|计划).*(怎么调|调整)/.test(t)&&!/做了|练了|完成了/.test(t))return {kind:"adjust"};
    if(/^(?:我)?(?:今天)?除了最后一(?:个|项|个动作)(?:之外|以外)?[，,]?(?:其他|其余|剩下的)?都(?:做完|完成|练完)了?$/.test(t))return {kind:"exceptLast"};
    if(/^(?:我)?(?:今天)?(?:练的|做的|训练)?(?:跟|和|照着|按)昨天(?:练的|做的)?(?:一样|相同)(?:记录|打卡)?$/.test(t))return {kind:"repeat"};
    if(/^(?:不是今天[，,]?是|日期改成|改到|应该是)(昨天|前天|上周[一二三四五六日]|20\d\d-\d\d-\d\d)$/.test(t))return {kind:"move",dateText:RegExp.$1};
    if(question.test(t))return {kind:"query"};
    if(future.test(t))return {kind:"discussion"};
    let m=t.match(/^(?:刚才|其实)?(最后一|第[零一二两三四五六七八九十\d]+)组(?:是|算|改为|改成|其实是|应该是)?(?:热身(?:组)?(?:[，,]?不算(?:正式组)?)?|(\d+)(?:个|下|次)?)$/);
    if(m)return {kind:m[2]?"replace":"warmup",index:m[1]==="最后一"?-1:(integer(m[1].slice(1))||-1)-1,reps:Number(m[2])};
    m=t.match(/^(?:我)?(?:又|再|刚刚又|刚才又|刚又)(?:补|做|加练|加)了?(?:一|1)组[，,:：]?(\d+)(?:个|下|次)?$/);
    if(m)return {kind:"append",reps:Number(m[1])};
    const line=t.match(/^(.*?)(?:[，,:：]|分别是|分别为|每组)(\d{1,4}(?:[，,、/]\d{1,4}){1,29})(?:次|下|个)?$/);
    if(!line){
      if(/^(?:第|最后一).*(?:改成|其实|热身)|[、,，/]\d+.*(?:还没|未做|没做)|不算正式/.test(t))return {kind:"clarify",reply:"请说明要修改第几组和实际次数。"};
      return {kind:"pass"};
    }
    const names=identify(line[1],library), amount=line[1].match(/([零一二两三四五六七八九十\d]+)组/);
    if(!/(?:做了|做完|刚做|练了|完成|记录|记下|打卡|组)/.test(line[1]))return {kind:"query"};
    if(/没|未|不计|他|她|示范|计划|测试数据|别人|不是|能做|大概|也许|多做|或者/.test(line[1]))return {kind:"discussion"};
    const reps=line[2].split(/[，,、/]/).map(Number);
    const weights=line[1].match(/\d+(?:\.\d+)?(?:kg|公斤|千克)/ig)||[];
    const load=weights.length?parseFloat(weights[0]):null;
    if(names.length!==1||weights.length>1||/每只|单只|每边|单边|磅|斤/.test(line[1]))return {kind:"clarify",reply:"请确认一个动作和总负重，避免把不同动作或单侧重量混在一起。"};
    if(amount&&integer(amount[1])!==reps.length)return {kind:"clarify",reply:"组数与列出的次数不一致，请按实际完成顺序再发一次。"};
    if(names[0].recordingMode==="time"||names[0].laterality==="unilateral"||reps.some(x=>x<1||x>1000)||load>1000)return {kind:"clarify",reply:"请在逐组记录里确认次数、左右侧或时长。"};
    return {kind:"series",action:names[0],reps,load};
  }

  function recalc(log,now){
    C.rebuildSetProgress(log);
    log.schemaVersion=Math.max(log.schemaVersion||0,3);log.updatedAtIso=now;
  }
  const signature = entry=>JSON.stringify(entry.sets.map(s=>[s.id,s.revisionId,s.deletedAt,s.conflictVersions]));
  function attach(log,e){
    const options=list(log.planProgressItems).filter(p=>p.exerciseKey===e.exerciseKey && p.unit==="组");
    if(options.length!==1) return;
    const p=options[0];
    if(!p.setRecordManaged&&Number(p.completedAmount)>0)throw Error("这个动作已有打卡记录，请用「记录组数」核对后再录入。");
    p.setRecordManaged=true;
    e.planItemId=p.itemId;
    e.reconciliationState="accepted";
  }
  function validSet(fields,now){
    const {ok,set,errors}=C.validateSet({...fields,phase:"work",status:"completed",source:"coach",updatedAt:now,revision:1,revisionId:uid("rev")});
    if(!ok||set.reps>1000)throw Error(errors.join("，")||"请确认实际完成次数");
    return set;
  }
  // Pure, copy-on-write edits. Only the last, unmodified coached entry is eligible.
  function transact(input,cmd,ref,date,now=new Date().toISOString(),id=uid("chat")){
    if(!date || !/^\d{4}-\d{2}-\d{2}$/.test(date))throw Error("需要确认记录日期。");
    const logs={...input},getDay=k=>logs[k]=copy(input[k]||{date:k,exerciseEntries:[],planProgressItems:[]});
    const log=getDay(date);
    log.exerciseEntries ||= [];
    let e,before=null;
    if(cmd.kind==="series"||cmd.kind==="count"){
      if(cmd.kind==="count"&&(!Number.isInteger(cmd.count)||cmd.count<1||cmd.count>30))throw Error("请确认实际完成组数。");
      if(log.exerciseEntries.some(x=>x.id===id))throw Error("这条消息已处理。");
      e={id,exerciseKey:cmd.action.exerciseKey,displayNameSnapshot:cmd.action.displayName,mode:"reps",source:"coach",
        date,createdAt:now,reconciliationState:"extra",sets:cmd.kind==="count"
          ?Array.from({length:cmd.count},()=>({id:uid("set"),revisionId:uid("rev"),revision:1,status:"completed",phase:"work",
            countOnly:true,reps:null,durationSeconds:null,externalLoadKg:null,source:"coach",updatedAt:now}))
          :cmd.reps.map(reps=>validSet({reps,externalLoadKg:cmd.load},now))};
      attach(log,e);log.exerciseEntries.push(e);
    }else{
      const elapsed=Date.parse(now)-Date.parse(ref?.at);
      if(!ref||!Number.isFinite(elapsed)||elapsed<0||elapsed>1800000)throw Error("请先指定最近的逐组记录。");
      e=log.exerciseEntries.find(x=>x.id===ref.id);
      if(!e||signature(e)!==ref.signature||e.sets.some(s=>s.conflictVersions))throw Error("记录有变化，请重新核对。");
      before=copy(e.sets);
      const sets=activeSets(e);
      if(cmd.kind==="fill"){
        if(sets.length!==cmd.reps.length||sets.some(s=>!s.countOnly||s.phase==="warmup"))throw Error("这条训练已有变化，请核对后补充。");
        sets.forEach((s,index)=>{
          const v=validSet({reps:cmd.reps[index],externalLoadKg:cmd.load},now);
          e.sets[e.sets.indexOf(s)]=editSet(s,{countOnly:false,reps:v.reps,externalLoadKg:v.externalLoadKg},now);
        });
      }else if(cmd.kind==="undo"){
        const prior=ref.before||[];
        e.sets=e.sets.map(s=>{
          const old=prior.find(t=>t.id===s.id);
          const patch=old?{...old,deletedAt:old.deletedAt||null}:{deletedAt:now};
          return editSet(s,patch,now);
        });
      }else if(cmd.kind==="append")e.sets.push(validSet({reps:cmd.reps},now));
      else if(cmd.kind==="replace"||cmd.kind==="warmup"){
        const s=cmd.index===-1?sets.at(-1):sets[cmd.index];
        if(!s||cmd.index < -1)throw Error("找不到指定组，请确认组号。");
        const patch=cmd.kind==="warmup"?{phase:"warmup"}:{countOnly:false,reps:validSet({reps:cmd.reps},now).reps};
        e.sets[e.sets.indexOf(s)]=editSet(s,patch,now);
      }else if(cmd.kind==="move"){
        if(!cmd.to||cmd.to===date||cmd.to>dayKey(new Date(now)))throw Error("请确认目标日期。");
        const destination=getDay(cmd.to);
        destination.exerciseEntries ||= [];
        const moved={...e,id,planItemId:null,createdAt:now,updatedAt:now,date:cmd.to,reconciliationState:"extra",
          sets:sets.map(s=>({...s,id:uid("set"),revisionId:uid("rev"),updatedAt:now}))};
        attach(destination,moved);destination.exerciseEntries.push(moved);
        e.sets=e.sets.map(s=>editSet(s,{deletedAt:now},now));
        e.updatedAt=now;recalc(log,now);recalc(destination,now);
        return {logs,ref:null,reply:`已把${e.displayNameSnapshot}从 ${date} 移至 ${cmd.to}。`};
      }else throw Error("无法确认操作。");
    }
    e.updatedAt=now;recalc(log,now);
    const p=C.projection(e),active=activeSets(e),msg=cmd.kind==="undo"?"已撤销上一步":"已保存";
    return {logs,ref:cmd.kind==="undo"?null:{date,id:e.id,signature:signature(e),at:now,before},
      reply:`${msg} · ${date} ${e.displayNameSnapshot}${active.length?"，本条 "+p.groups+" 个正式组"+(active.some(s=>s.countOnly)?"。":"，共 "+p.reps+" 次。"):"。"}`};
  }


  function aggregate(rows){
    const completed=rows.filter(r=>r.phase!=="warmup");
    const values=field=>completed.map(r=>r[field]).filter(Number.isFinite);
    const sum=field=>values(field).length?values(field).reduce((a,b)=>a+b):null;
    const best=field=>values(field).length?Math.max(...values(field)):null;
    const counts=completed.map(r=>r.source==="sets"?1:r.groups).filter(Number.isFinite);
    return {groups:counts.length?counts.reduce((a,b)=>a+b):null,reps:sum("reps"),seconds:sum("seconds"),
      maxLoad:best("load"),left:sum("leftReps"),right:sum("rightReps"),
      maxSet:best("setReps"),partial:counts.length!==completed.length||values("reps").length!==completed.length};
  }
  function analyses(logs,library,today=dayKey(new Date()),parseSleep=Number){
    const now=new Date(today+"T12:00:00"), week=range("week",now),last=range("lastWeek",now);
    const rows=C.observations(logs,library).filter(r=>r.date<=today&&r.phase!=="warmup").map(r=>({...r,setReps:r.source==="sets"?r.reps:null}));
    const grouped=new Map();
    for(const r of rows){
      if(!grouped.has(r.exerciseKey))grouped.set(r.exerciseKey,[]);
      grouped.get(r.exerciseKey).push(r);
    }
    const actions=[];
    for(const [key,items] of grouped){
      const dates=[...new Set(items.map(r=>r.date))].sort().reverse();
      const history=dates.map(date=>({date,...aggregate(items.filter(r=>r.date===date))}));
      const current=aggregate(items.filter(r=>r.date>=week.from)),previous=aggregate(items.filter(r=>r.date>=last.from&&r.date<=last.to));
      const best=items.filter(r=>r.setReps!=null).sort((a,b)=>b.setReps-a.setReps||a.date.localeCompare(b.date))[0];
      const latest=items.filter(r=>r.date===dates[0]&&r.setReps!=null&&r.load!=null).sort((a,b)=>b.load-a.load)[0];
      const comparable=latest?dates.map(date=>({date,reps:aggregate(items.filter(r=>r.date===date&&r.load===latest.load)).maxSet})).filter(v=>v.reps!=null):[];
      const plateau=comparable.length>=3&&comparable[0].date>=shift(comparable[2].date,14)&&comparable[0].reps<=comparable[1].reps&&comparable[1].reps<=comparable[2].reps;
      actions.push({key,name:items[0].name,current,previous,history:history.slice(0,10),best:best?{date:best.date,reps:best.reps,load:best.load}:null,
        comparison:comparable.length>1?{load:latest.load,points:comparable.slice(0,3),plateau}:null});
    }
    actions.sort((a,b)=>b.history[0].date.localeCompare(a.history[0].date));
    const summary=period=>{
      const stats=C.stats(logs,library,period);
      const plans=Object.entries(logs).filter(([date])=>date>=period.from&&date<=period.to).flatMap(([,log])=>list(log.planProgressItems));
      return {...period,days:stats.trainingDays,groups:stats.groups,reps:stats.reps,volume:stats.volume,conflicts:stats.conflicts,
        completed:plans.filter(p=>p.status==="completed").length,planned:plans.length,
        muscles:Object.entries(stats.muscles).filter(([,m])=>m.rows.length).map(([key,m])=>({name:C.REGIONS[key],primary:m.primary,secondary:m.secondary,unknown:m.unknown}))};
    };
    const body=Object.entries(logs).filter(([d])=>d<=today&&d>=shift(today,-89)).map(([date,l])=>{
      const metric=k=>{
        const raw=l.bodyState?.[k]||l[k];
        const n=k==="sleep"?parseSleep(raw):parseFloat(raw);
        return Number.isFinite(n)&&n>0?n:null;
      };
      return {date,sleep:metric("sleep"),weight:metric("weight"),reps:aggregate(rows.filter(r=>r.date===date)).reps};
    }).filter(x=>x.sleep||x.weight).sort((a,b)=>b.date.localeCompare(a.date));
    const links={};
    for(const field of ["sleep","weight"]){
      const pairs=body.filter(b=>b[field]!=null&&b.reps!=null);
      if(pairs.length<7)continue;
      const mean=k=>pairs.reduce((a,b)=>a+b[k],0)/pairs.length;
      const x=mean(field),y=mean("reps");
      const covariance=pairs.reduce((n,r)=>n+(r[field]-x)*(r.reps-y),0);
      const variance=(k,m)=>pairs.reduce((n,r)=>n+(r[k]-m)**2,0);
      const den=Math.sqrt(variance(field,x)*variance("reps",y));
      if(den)links[field]={n:pairs.length,r:+(covariance/den).toFixed(2)};
    }
    return {today,current:summary(week),previous:summary(last),actions,body,links};
  }
  const show=n=>n==null?"未记录":String(n);
  function query(text,{library,logs,days,checks,today,session},data){
    const cmd=parse(text,library);
    if(cmd.kind!=="query")return null;
    const names=identify(text,library);
    if(!names.length&&/卧推/.test(text)){
      const matching=library.filter(a=>/卧推/.test(a.displayName)&&data.actions.some(x=>x.key===a.exerciseKey));
      if(matching.length===1)names.push(...matching);
    }
    const date=dateFrom(text,today);
    if(!date)return {answer:"请确认日期。"};
    const dayIndex=(new Date(date+"T12:00:00").getDay()+6)%7;
    if(/剩|未完成|还要|还没|今天.*(练什么|计划|进度)/.test(text)){
      const day=days[dayIndex],items=date===today?list(day?.items).filter((t,i)=>!checks[`d${dayIndex}_i${i}`]):list(logs[date]?.planProgressItems).filter(p=>p.status!=="completed").map(p=>p.snapshotItemText);
      const answer=items.length?date+" 待完成\n"+items.map((s,i)=>`${i+1}. ${s}`).join("\n"):date===today&&day?.items?.length?"今天的计划都已勾选。":"没有可核对的当日计划。";
      return {answer,items};
    }
    if(names.length>1)return {answer:"你指的是"+names.map(a=>a.displayName).join("还是")+"？"};
    if(names.length&&/上周|这周|本周|两周|纪录|最佳|最多|上次|多重|多少|几次|几组|多久|重量|昨天|前天|^20\d\d|最近|查询|查一下/.test(text)&&!/怎么|如何|建议|提高|进步|调整/.test(text)){
      const a=data.actions.find(a=>a.key===names[0].exerciseKey);
      if(!a)return {answer:"还没有 "+names[0].displayName+" 的可核实记录。"};
      if(/上周|这周|本周|两周/.test(text)){
        const diff=a.previous.groups!=null&&a.current.groups!=null?a.previous.groups-a.current.groups:null;
        return {answer:`${a.name} · 上周 ${show(a.previous.groups)} 组，本周至今 ${show(a.current.groups)} 组。`+(diff==null?"暂时无法算差值。":diff===0?"两周相同。":`上周比本周${diff>0?"多":"少"} ${Math.abs(diff)} 组。`),action:a};
      }
      if(/最佳|纪录|最多/.test(text))return {answer:a.best?`${a.name} 最高单组 ${a.best.reps} 次，${a.best.date}。`:"没有逐组次数记录。",action:a};
      if(/上次|多重|多少|几次|几组|多久|重量|昨天|前天|^20\d\d|最近|查询|查一下/.test(text)){
        const target=/上次|最近/.test(text)||!/今天|昨天|前天|20\d\d|星期|周[一二三四五六日]/.test(text)?a.history[0].date:date;
        const items=C.observations({[target]:logs[target]||{}},library).filter(r=>r.exerciseKey===a.key&&r.phase!=="warmup");
        if(!items.length)return {answer:target+" 没有该动作的实际记录。"};
        const h=aggregate(items);
        return {answer:`${target} · ${a.name}\n正式组 ${show(h.groups)}，次数 ${show(h.reps)}，最大负重 ${h.maxLoad==null?"未记录":h.maxLoad+" kg"}`+(h.seconds?`，计时 ${h.seconds} 秒`:"")+(h.partial?"。仅统计已填写的数据。":""),action:a};
      }
    }
    if(/肌群|肌肉|部位/.test(text)&&!/怎么|建议/.test(text)){
      const muscles=(/上周/.test(text)?data.previous:data.current).muscles;
      return {answer:muscles.length?muscles.map(m=>`${m.name} 主练 ${m.primary} 组，辅助 ${m.secondary} 组`).join("\n"):"该周还没有可统计的肌群记录。"};
    }
    if(/(哪天|当天|训练记录|做了什么|练了什么|20\d\d-\d\d|昨天|前天|星期|周[一二三四五六日])/.test(text)&&!/怎么|建议|比较|趋势|进步/.test(text)){
      const rows=C.observations({[date]:logs[date]||{}},library).filter(r=>r.phase!=="warmup");
      return {answer:date+" · "+([...new Set(rows.map(r=>r.name))].join("、")||"没有可核实记录")};
    }
    if(/上次|卧推|多重|练了几组/.test(text))return {answer:"找不到唯一匹配的历史记录，请补充动作全名。"};
    return {context:{today,current:data.current,previous:data.previous,actions:data.actions.filter(a=>!names.length||a.key===names[0].exerciseKey).slice(0,8),
      body:data.body.slice(0,14),links:data.links,session:session?{day:session.dayIndex,startedAt:session.startedAt}:null}};
  }
  function policy(task,settings){
    const pro=["weekly_analysis","next_week_plan","trend_analysis","review"].includes(task);
    const think=pro||task==="correction"||task==="daily_adjust";
    const model=settings.autoModel===false?settings.model:pro?"deepseek-v4-pro":"deepseek-flash";
    return {model,thinking:{type:think?"enabled":"disabled"},...(think?{reasoning_effort:task==="next_week_plan"?"max":pro?"high":"low"}:{})};
  }
  function cost(model,usage,at=new Date()){
    // Conservative peak tariff by default. Billing uses the provider's actual cache hits.
    const pro=model==="deepseek-v4-pro";
    const input=Math.max(0,Number(usage.prompt_tokens)||0),out=Math.max(0,Number(usage.completion_tokens)||0);
    const cached=Math.min(input,Math.max(0,Number(usage.prompt_cache_hit_tokens)||0));
    return ((input-cached)*(pro?9:2)+cached*(pro ? .30 : .04)+out*(pro?27:8))/1e6;
  }
  return {shift,dateFrom,explicitDate,memoryText,supported,attach,countFact,signature,parse,transact,analyses,query,policy,cost,identify,recalc};
});

