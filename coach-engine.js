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
  // The model and local commands use the same current library, including user entries.
  const norm=value=>String(value||"").normalize("NFKC").toLowerCase().replace(/\s+/g,"");
  function exerciseCatalog(library){
    const entries=library.map(a=>{
      const aliases=[...new Set([...list(a.aliases),a.englishName].filter(n=>n&&n!==a.displayName))];
      return {action:a,names:[a.displayName,...aliases].map(norm),aliases};
    });
    function match(query){
      const key=norm(query);
      if(!key)return [];
      // Prefer a canonical name over an alias and an alias over a partial name.
      for(const test of [n=>n[0]===key,n=>n.includes(key),n=>key.length>=2&&n.some(v=>v.includes(key))]){
        const hits=entries.filter(e=>test(e.names));
        if(hits.length)return hits.map(e=>e.action);
      }
      return [];
    }
    function data(){
      return {columns:["exerciseKey","名称","别名及英文名","主要肌群","次要肌群","器材","记录方式","侧别"],
        rows:entries.map(({action:a,aliases})=>[a.exerciseKey,a.displayName,aliases,
          list(a.primaryMuscles).length?a.primaryMuscles:list(a.muscleGroups),list(a.secondaryMuscles),
          list(a.equipment),a.recordingMode||"reps",a.laterality||"bilateral"])};
    }
    return {match,data};
  }

  function planDate(when,today){
    const token=when.replace(/星期|礼拜/,"周").replace(/^周([1-7])$/,(_,n)=>"周"+"一二三四五六日"[n-1]);
    return /明天|后天/.test(token)?shift(today,token==="明天"?1:2):dateFrom(token,today);
  }
  // Parse only the edit operation, date and dose here. Resolve names against the live catalog.
  function planCommand(text,today){
    const raw=String(text||"").normalize("NFKC").trim().replace(/\s+/g,(space,i,s)=>/\d/.test(s[i-1])&&/\d/.test(s[i+space.length])?" ":"").replace(/[。!]+$/,"");
    if(/^(?:请|帮我)?撤销(?:刚才的?|上一次的?|上次的?)?(?:计划修改|计划调整|改计划)$/.test(raw))return {kind:"undoPlan"};
    if(memoryText(raw)||/做了|已经|已做|做完|练了|完成了?|记录|打卡|补了|追加了|做过|刚才|上一条|实际|热身组|最后一组|第[一二两三四五六七八九十\d]+组|撤销|训练会话/.test(raw))return null;
    if(/不要|不用|不想|别帮|别加|别删|如果|假如|假设|举例|比如|建议|想问|好吗|行吗|要不要|能否|是否|怎么|如何|吗|[?？]|打算|考虑|想试|有人说|教练说|不适|疼|痛/.test(raw))return null;
    const dates=raw.match(/20\d\d-\d\d-\d\d|今天|今日|明天|后天|昨天|前天|(?:星期|周|礼拜)[一二三四五六日天1-7]/g)||[];
    if(dates.length>1||/训练顺序|交换|对调|互换|换日|改成休息|换成休息/.test(raw))return null;
    const when=dates[0]||"今天";
    const date=planDate(when,today);
    const t=raw.replace("本"+when,when).replace("这"+when,when).replace(when,"").replace(/(?:本周|这周)?(?:的)?(?:训练计划|计划|训练项目|训练安排|训练中|训练里)(?:中|里)?/g,"")
      .replace(/^(?:请|麻烦|帮我|帮忙|给我|给|直接|在|往|向|为我|把|将|从|里|中|的|再|额外|训练|,|:)+/,"");
    const add=t.match(/^(?:追加|新增|添加|加上|加入|增加|加个|加)(?!了|练|油|班|餐)(.+)$/)||t.match(/^(.+?)(?:加入|加到|添加到|追加到)$/);
    const remove=t.match(/^(?:删除|删掉|移除|去掉)(.+)$/)||t.match(/^(.+?)(?:删除|删掉|移除|去掉)$/);
    const change=t.match(/^(?:替换|修改|调整)?(.+?)(?:替换成|替换为|换成|换为|改成|改为|调整为|改)(.+)$/);
    if(!add&&!remove&&!change)return null;
    if(/下个?周|上个?周|每周|长期|永久|模板|以后|今后/.test(raw))return {error:"请在训练计划管理中选择更新模板，本周计划未修改。"};
    if(!date||date<today||date>dateFrom("周日",today))return {error:"请指定今天至本周日的训练计划，原安排未修改。"};
    const clean=s=>s.trim().replace(/^(?:一个|动作|的|里|中|:|,)+/,"").replace(/(?:这个动作|这项|吧)$/,"");
    const target=remove?clean(remove[1]):add?"":clean(change[1]);
    const ordinal=target.match(/^第([一二两三四五六七八九十\d]+)项$/);
    const selector=target?{name:target,row:ordinal?integer(ordinal[1])-1:null}:null;
    if(!add&&!selector)return {error:"请指定要修改的动作名或项目序号。"};
    if(remove)return {kind:"remove",date,selector};
    let spec=clean(add?add[1]:change[2]);
    const count=spec.match(/([一二两三四五六七八九十\d]+)组/);
    const sets=count?integer(count[1]):null;
    if(count)spec=spec.replace(count[0],"").trim();
    const reps=spec.match(/(?:,|×|x|\*|每组|一组|每次)(?:每组|一组|每次)?(\d+(?:[-–~]\d+)?|[一二两三四五六七八九十]+)(分钟|秒|次|下|个)?$/i)||
      spec.match(/(\d+(?:[-–~]\d+)?|[一二两三四五六七八九十]+)(分钟|秒|次|下|个)$/i)||
      spec.match(/^(?:×|x|\*)?(\d+(?:[-–~]\d+)?|[一二两三四五六七八九十]+)(分钟|秒|次|下|个)/i);
    let dose="";
    if(reps){
      const values=reps[1].split(/[-–~]/).map(integer);
      if(values.some(n=>!Number.isInteger(n)||n<1||n>3600)||values[0]>values.at(-1))return {error:"请核对每组的目标次数或时长。"};
      dose=values.join("–")+(/^(分钟|秒)$/.test(reps[2])?reps[2]:"次");
      spec=spec.slice(0,reps.index)+spec.slice(reps.index+reps[0].length);
    }
    const name=clean(spec.replace(/[,:]+$/,""));
    if(add&&!name||!sets&&!dose&&!name||sets!==null&&(!Number.isInteger(sets)||sets<1||sets>100)){
      return {error:"计划未修改。请一次指定一个动作和目标组数。"};
    }
    if(add&&!sets&&!dose)return {error:"请补充目标组数或时长，例如“今天添加动作名 2组，每组15次”。"};
    return {kind:add?"add":name?"replace":"dose",date,selector,name,sets,dose};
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
    if(/(?:只有|还有|只剩|改为|改成|调整).*(分钟|器材|弹力|哑铃|徒手|杠铃)|(?:调整|修改|重排|缩短).*(训练|计划)|(?:训练|计划).*(怎么调|调整)/.test(t)&&!/做了|练了|完成了/.test(t))return {kind:"adjust"};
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
        const patch=cmd.kind==="warmup"?{phase:"warmup"}:{countOnly:false,quantitySource:"entered",reps:validSet({reps:cmd.reps},now).reps};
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
  // Preserve the order within each entry. Aggregate-only records cannot supply a sequence.
  function exerciseDetails(rows){
    const entries=new Map(),seen=new Set();
    for(const r of rows){
      const identity=r.id?JSON.stringify([r.date,r.id]):r;
      if(seen.has(identity))continue;
      seen.add(identity);
      const key=JSON.stringify([r.date,r.exerciseKey,r.entryId||r.id]);
      if(!entries.has(key))entries.set(key,[]);
      entries.get(key).push(r);
    }
    return Array.from(entries.values(),items=>{
      const {date,name,exerciseKey,source,mode,repsPerSet}=items[0];
      const {groups,reps,seconds}=aggregate(items);
      const result={date,name,exerciseKey,groups,reps,seconds};
      if(items[0].link)result.link=items[0].link;
      if(source!=="sets")return {...result,source,repsPerSet};
      const timed=mode==="time";
      result[timed?"setSeconds":"setReps"]=items.map(r=>(timed?r.seconds:r.reps)??null);
      result.sources=items.map(r=>r.reps==null&&r.seconds==null?null:r.quantitySource||"recorded");
      const sides=items.map(r=>timed?[r.leftSeconds,r.rightSeconds]:[r.leftReps,r.rightReps]);
      if(sides.some(pair=>pair.some(Number.isFinite)))result.leftRight=sides;
      if(items.some(r=>r.load!=null)){
        result.setLoadsKg=items.map(r=>r.load??null);
        result.setEquipment=items.map(r=>r.gear?{kind:r.gear.kind,kg:r.gear.kg,count:r.gear.count}:null);
      }
      return result;
    });
  }
  function describeSets(period,key){
    return list(period.byExercise).filter(r=>r.exerciseKey===key).map(r=>{
      const timed=!!r.setSeconds||r.seconds!=null,values=r.setSeconds||r.setReps;
      const unit=timed?"秒":"次",total=timed?r.seconds:r.reps;
      return r.date+" "+(values?values.map(n=>n??"—").join("/") +unit+"，":"")+
        (total==null?"数量未记":"已记 "+total+" "+unit);
    }).join("\n");
  }
  function analyses(logs,library,today=dayKey(new Date()),parseSleep=Number,summaries){
    const now=new Date(today+"T12:00:00"), week=range("week",now),last=range("lastWeek",now);
    const cards=new Map(),evidence={};
    if(typeof datedMovementRows==='function'){
      for(const [date,log] of Object.entries(logs)){
        if(date<last.from||date>week.to)continue;
        const projected=datedMovementRows(log);
        evidence[date]=C.planEvidence(log,projected);
        cards.set(date,C.dayGroups(projected));
      }
    }
    const rows=C.observations(logs,library,evidence,summaries).filter(r=>r.date<=today&&r.phase!=="warmup").map(r=>({...r,setReps:r.source==="sets"?r.reps:null}));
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
      const effective={...period,to:period.to<today?period.to:today};
      const stats=C.stats(logs,library,effective);
      const byExercise=exerciseDetails(rows.filter(r=>r.date>=effective.from&&r.date<=effective.to));
      const plans=Object.entries(logs).filter(([date])=>date>=period.from&&date<=period.to).flatMap(([date,log])=>{
        if(!cards.has(date))return list(log.planProgressItems).map(p=>({date,done:p.status==='completed'}));
        return cards.get(date).map(card=>({date,text:card.text,done:card.done,
          targetGroups:card.goal,recordedGroups:card.actual,
          ...(card.items.some(x=>x.spec.recordedAs)?{needsReview:true}:{})}));
      });
      return {...period,days:stats.trainingDays,groups:stats.groups,reps:stats.reps,seconds:stats.seconds,byExercise,volume:stats.volume,conflicts:stats.conflicts,
        completed:plans.filter(p=>p.done).length,planned:plans.length,plans,
        muscles:Object.entries(stats.muscles).filter(([,m])=>m.rows.length).map(([key,m])=>({name:C.REGIONS[key],primary:m.primary,secondary:m.secondary,unknown:m.unknown}))};
    };
    const body=Object.entries({...summaries,...logs}).filter(([d])=>d<=today&&d>=shift(today,-89)).map(([date,l])=>{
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
  function query(text,{library,logs,days,checks,today,session},data,progress,summary){
    const cmd=parse(text,library);
    if(cmd.kind!=="query")return null;
    const names=identify(text,library);
    if(!names.length&&/卧推/.test(text)){
      const matching=library.filter(a=>/卧推/.test(a.displayName)&&data.actions.some(x=>x.key===a.exerciseKey));
      if(matching.length===1)names.push(...matching);
    }
    const date=dateFrom(text,today);
    if(!date)return {answer:"请确认日期。"};
    const rowsFor=day=>{
      const log=logs[day],saved=!log&&summary?.(day);
      return C.observations(log?{[day]:log}:{},library,null,saved?{[day]:saved}:{});
    };
    const dayIndex=(new Date(date+"T12:00:00").getDay()+6)%7;
    if(/剩|未完成|还要|还没|今天.*(练什么|计划|进度)/.test(text)){
      const day=days[dayIndex],view=progress?.(dayIndex,date);
      const items=view?.pending??(date===today?list(day?.items).filter((t,i)=>!checks[`d${dayIndex}_i${i}`]):list(logs[date]?.planProgressItems).filter(p=>p.status!=="completed").map(p=>p.snapshotItemText));
      const answer=items.length?date+" 待完成\n"+items.map((s,i)=>`${i+1}. ${s}`).join("\n"):date===today&&day?.items?.length?"今天的计划都已勾选。":view?.total?date+" 的计划都已完成。":"没有可核对的当日计划。";
      return {answer,items};
    }
    if(names.length>1)return {answer:"你指的是"+names.map(a=>a.displayName).join("还是")+"？"};
    if(names.length&&/上周|这周|本周|两周|纪录|最佳|最多|上次|多重|多少|几次|几组|多久|重量|昨天|前天|^20\d\d|最近|查询|查一下/.test(text)&&!/怎么|如何|建议|提高|进步|调整/.test(text)){
      const a=data.actions.find(a=>a.key===names[0].exerciseKey);
      if(!a)return {answer:"还没有 "+names[0].displayName+" 的可核实记录。"};
      if(/上周|这周|本周|两周/.test(text)){
        const diff=a.previous.groups!=null&&a.current.groups!=null?a.previous.groups-a.current.groups:null;
        const details=[data.previous,data.current].map(period=>describeSets(period,a.key)).filter(Boolean).join("\n");
        return {answer:`${a.name} · 上周 ${show(a.previous.groups)} 组，本周至今 ${show(a.current.groups)} 组。`+(diff==null?"暂时无法算差值。":diff===0?"两周相同。":`上周比本周${diff>0?"多":"少"} ${Math.abs(diff)} 组。`)+(details?"\n"+details:""),action:a};
      }
      if(/最佳|纪录|最多/.test(text))return {answer:a.best?`${a.name} 最高单组 ${a.best.reps} 次，${a.best.date}。`:"没有逐组次数记录。",action:a};
      if(/上次|多重|多少|几次|几组|多久|重量|昨天|前天|^20\d\d|最近|查询|查一下/.test(text)){
        const target=/上次|最近/.test(text)||!/今天|昨天|前天|20\d\d|星期|周[一二三四五六日]/.test(text)?a.history[0].date:date;
        const items=rowsFor(target).filter(r=>r.exerciseKey===a.key&&r.phase!=="warmup");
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
      const rows=rowsFor(date).filter(r=>r.phase!=="warmup");
      return {answer:date+" · "+([...new Set(rows.map(r=>r.name))].join("、")||"没有可核实记录")};
    }
    if(/上次|卧推|多重|练了几组/.test(text))return {answer:"找不到唯一匹配的历史记录，请补充动作全名。"};
    return {context:{today,current:data.current,previous:data.previous,actions:data.actions.filter(a=>!names.length||a.key===names[0].exerciseKey).slice(0,8),
      body:data.body.slice(0,14),links:data.links,session:session?{day:session.dayIndex,startedAt:session.startedAt}:null}};
  }
  // Each destination points to one original weekday (Monday = 0).
  const weekdayNames=["周一","周二","周三","周四","周五","周六","周日"];
  function weekRequest(text,today){
    if(memoryText(text))return null;
    const raw=String(text||"").normalize("NFKC").replace(/(?:星期|礼拜)/g,"周").replace(/周天/g,"周日");
    const t=raw.replace(/\s+/g,"");
    const weekly=/(?:本|这|这个|下个?|上个?|下一|上一|整|全|一)周(?![一二三四五六日1-7])|七天|7天/.test(t);
    if(/完成顺序|顺序(?:是什么|是怎样|如何查看|查询|不变)|动作顺序|假设|举例/.test(t))return null;
    const names=t.match(/周[一二三四五六日1-7]|今天|明天|后天/g)||[];
    const index=x=>(Number(x)||"一二三四五六日".indexOf(x)+1)-1;
    const days=names.map(token=>token[0]==="周"?index(token[1]):today+["今天","明天","后天"].indexOf(token));
    const swap=/对调|调换|互换|互调|交换|换一下|换一换|换个位置|换到|换成|调一下顺序|换个顺序/.test(t);
    const move=/挪到|挪至|移到|移至|移动到|提前到|推迟到|延后到|顺延到|调到|改到|放到/.test(t);
    const arrange=/重排|重新(?:排|安排|编排|规划)|排序|排一下|编排|顺序|调整|换一下|调一下|排布|安排一下/.test(t);
    if(!weekly&&!swap&&!move&&days.length>1&&new Set(days).size===1)return null;
    const rest=days.length===1&&/(?:周[一二三四五六日1-7]|今天|明天|后天)(?:我|要|想|希望|安排|改成|改为|换成|只能|临时)*(?:休息|没空|没时间|出差|有事|不能练|不训练)/.test(t)&&!/休息了|休息吗|休息多久|休息几|休息[0-9]|休息多长|休息时间/.test(t);
    if(!(days.length>=2&&(swap||move||arrange))&&!(weekly&&arrange)&&!rest)return null;
    if(/(?:下|上)(?:一|个)?周/.test(t)||days.some(x=>x<0||x>6))return {error:"只能调整本周一至周日，请选择本周的日期。"};
    if(/(?:不要|不用|别|不想|取消)(?:再|帮我|给我)?(?:改|调|换|动|重排|交换|对调|本周|这周)|取消.*(?:调换|互换|重排|调整)/.test(t))
      return {error:"已保留原安排，本周计划未变。"};
    // Only read a sequence in a scheduling request. A list of reps is a training record.
    const sequence=raw.match(/(?:周?[一二三四五六日1-7]\s*(?:[、,\/→>\-]\s*|\s+)){2,}周?[一二三四五六日1-7]/);
    if(sequence&&arrange){
      const order=sequence[0].match(/[一二三四五六日1-7]/g).map(index);
      if(order.length!==7)return {error:"请按周一至周日给出完整的七天顺序，每天一次。"};
      return {order,reason:"按指定的周一至周日顺序排列。"};
    }
    const order=weekdayNames.map((_,i)=>i);
    if(days.length===2&&(swap||move)){
      const [a,b]=days;
      if(a===b)return {error:"请选择两个不同的训练日。"};
      if(move&&!swap)order.splice(b,0,...order.splice(a,1));
      else [order[a],order[b]]=[b,a];
      return {order,reason:move&&!swap?"移动训练日，其间的安排依次顺移。":"两天互换，其余日期保持原样。"};
    }
    if(days.length>=7)return {order:days,reason:"按指定的周一至周日顺序排列。"};
    if(rest)return {rest:days[0]};
    if(days.length>=3&&/顺序|按|依次/.test(t))return {error:"请按周一至周日给出完整的七天顺序，每天一次。"};
    if(swap&&days.length<2)return {error:"请说明要交换哪两天，例如“周三和周五对调”。"};
    return {suggest:true,days};
  }
  function checkWeekOrder(order,locked){
    if(!Array.isArray(order)||order.length!==7||new Set(order).size!==7||!order.every(i=>Number.isInteger(i)&&i>=0&&i<7))
      return "需要完整的七天顺序，每天只能出现一次。原计划未变。";
    const blocked=order.findIndex((source,i)=>locked[i]&&source!==i);
    if(blocked>=0)return weekdayNames[blocked]+"已有训练进度或会话，已保留原安排。请只调整尚未开始的日期。";
    if(order.every((source,i)=>source===i))return "本周已经是这个顺序，无需更改。";
    return "";
  }

  function weekProfile(days,library){
    return days.map(day=>{
      const label=[day.moduleName,day.focus].filter(Boolean).join(" ");
      const rest=day.moduleType==="rest"||/完全休息|休息日|^休息$/.test(label);
      const muscles=new Set();
      if(!rest)for(const text of day.items){
        if(/^(?:热身|放松|记录|拉伸|休息)/.test(text))continue;
        for(const a of identify(text,library))for(const key of list(a.primaryMuscles))muscles.add(key);
      }
      return {rest,muscles:[...muscles]};
    });
  }

  // At most 7! arrangements. Minimize adjacent muscle overlap, then prefer
  // the smallest change in weekday positions. Previously started days are fixed.
  function localWeekOrder(profiles,locked){
    const slots=profiles.map((_,i)=>i),order=[],used=new Set();
    const overlap=profiles.map(x=>profiles.map(y=>x.muscles.filter(m=>y.muscles.includes(m)).length));
    let best=null,cost=Infinity;
    function search(i,score){
      if(score>=cost)return;
      if(i===slots.length){
        if(order.some((x,k)=>k!==x)){best=order.slice();cost=score;}
        return;
      }
      for(const source of slots){
        if(used.has(source)||source!==i&&(locked[i]||locked[source]))continue;
        order[i]=source;used.add(source);
        search(i+1,score+(i?overlap[order[i-1]][source]*100:0)+Math.abs(source-i));
        used.delete(source);
      }
    }
    search(0,0);
    return best;
  }

  function policy(task,settings){
    const analysis=["weekly_analysis","next_week_plan","trend_analysis","review"].includes(task);
    const think=analysis||task==="correction"||task==="daily_adjust"||task==="week_order";
    const usePro=settings.autoModel===true?analysis:settings.model==="deepseek-v4-pro";
    const model=usePro?"deepseek-v4-pro":"deepseek-flash";
    return {model,thinking:{type:think?"enabled":"disabled"},...(think?{reasoning_effort:task==="next_week_plan"?"max":analysis?"high":"low"}:{})};
  }
  function cost(model,usage,at=new Date()){
    // Conservative peak tariff by default. Billing uses the provider's actual cache hits.
    const pro=model==="deepseek-v4-pro";
    const input=Math.max(0,Number(usage.prompt_tokens)||0),out=Math.max(0,Number(usage.completion_tokens)||0);
    const cached=Math.min(input,Math.max(0,Number(usage.prompt_cache_hit_tokens)||0));
    return ((input-cached)*(pro?9:2)+cached*(pro ? .30 : .04)+out*(pro?27:8))/1e6;
  }
  return {exerciseCatalog,planCommand,planDate,weekRequest,weekProfile,localWeekOrder,checkWeekOrder,weekdayNames,shift,dateFrom,explicitDate,memoryText,supported,attach,countFact,signature,parse,transact,analyses,query,policy,cost,identify,recalc};
});

