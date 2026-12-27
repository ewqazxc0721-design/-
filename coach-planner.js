// Pure planner. Only a confirmed template enters training storage.
(function(root,build){
  const api=build();
  if(typeof module==="object"&&module.exports)module.exports=api;
  else root.CoachPlanner=api;
})(typeof window==="object"?window:globalThis,function(){
  "use strict";
  const week=["周一","周二","周三","周四","周五","周六","周日"];
  const targets=["全身","胸部","背部","肩部","手臂","臀部","腿部","核心"];
  const goals=["均衡健身","增肌","提升力量","减脂"];
  const levels=["刚开始","有些基础","规律训练"];
  const minutes=[20,30,45,60];
  const equipment={"徒手":[],"哑铃":["dumbbell"],"弹力带":["band"],"单杠":["pull-up-bar"],
    "壶铃":["kettlebell"],"杠铃":["barbell"],"固定器械":["machine"],"拉力器":["cable"],
    "负重背心":["vest"],"负重腰带":["belt"],"双杠":["parallel-bars"],"指力板":["fingerboard"],
    "稳固支撑":["support"],"对握单杠":["parallel-pull-up-bar"],"训练凳":["bench"],"健身房":["bench","dumbbell","barbell","parallel-bars","pull-up-bar","parallel-pull-up-bar","support"]};
  const gear=Object.keys(equipment);
  const bodyFields=[["age","年龄","岁",1,120],["height","身高","cm",50,260],["weight","体重","kg",10,500]];
  const schedules=[[],[1],[1,4],[1,3,5],[1,2,4,6],[1,2,4,5,6],[1,2,3,4,5,6],[1,2,3,4,5,6,7]];
  function schedule(count){
    if(!Number.isInteger(count)||count<1||count>7)throw Error("请选择每周训练天数。");
    return schedules[count].slice();
  }
  function normalize(raw={}){
    const one=(values,value)=>values.includes(value)?value:values[0];
    const many=(values,input)=>{
      const selected=values.slice(1).filter(v=>Array.isArray(input)&&input.includes(v));
      return selected.length?selected:[values[0]];
    };
    const weekdays=raw.weekdays??schedule(raw.days??3);
    if(!Array.isArray(weekdays)||!weekdays.length||new Set(weekdays).size!==weekdays.length||
      weekdays.some(d=>!Number.isInteger(d)||d<1||d>7))throw Error("请至少选一个训练日。");
    const profile={goal:one(goals,raw.goal),level:one(levels,raw.level),targets:many(targets,raw.targets),
      gear:many(gear,raw.gear),minutes:minutes.includes(raw.minutes)?raw.minutes:30,
      weekdays:[...weekdays].sort((a,b)=>a-b)};
    for(const [key,label,unit,min,max] of bodyFields){
      if(raw[key]==null||!String(raw[key]).trim())continue;
      const n=Number(raw[key]);
      if(!Number.isFinite(n)||n<min||n>max||key==="age"&&!Number.isInteger(n))throw Error("请检查"+label+"（"+unit+"），也可以留空。");
      profile[key]=n;
    }
    return profile;
  }

  // A plan request must not divert a check-in, a single-day edit, or a week swap.
  function fromChat(text){
    const t=String(text).replace(/\s+/g,"");
    if(/(?:不要|不用|无需|不想|先不|别).{0,4}(?:定制|制定|生成|设计|规划|做计划|训练计划|健身计划)|取消|撤销|复盘|总结|调换|对调|互换|重排|顺序|打卡|已(?:经)?完成|做了|练了|记录一下|查看|看看|今天的?训练计划|明天的?训练计划/.test(t))return null;
    const frequency=/(?:每周|一周|每星期|一个星期|周练)(?:只|能|可以|想|安排|锻炼|运动|训练|练习|练|做|大概|约|有){0,5}([1-7一二两三四五六七])(?:天|次|练)/.exec(t);
    const explicit=/(?:定制|制定|制订|生成|设计|做一|规划|拟一|出一|给我|安排|创建|重做|想要|重新做|新建|换一).{0,24}(?:训练|健身|锻炼|整周|一周|周)计划|(?:^|帮我)(?:新手|定制)?(?:训练|健身|锻炼)计划$/.test(t);
    if(!explicit&&!(frequency&&/想练|希望练|重点|主要|新手|身高|体重|想锻炼|健身计划|训练计划|怎么练|帮我安排/.test(t)))return null;
    if(!frequency&&/(?:今天|明天|后天|这次|某天|单日)/.test(t))return null;
    const result={};
    const days=frequency?.[1]?.replace("两","二");
    if(days)result.weekdays=schedule(Number(days)||" 一二三四五六七".indexOf(days));
    const listed=[...t.matchAll(/(?:周|星期)([一二三四五六日天](?![天次])(?:[、和,，]?(?:周|星期)?[一二三四五六日天](?![天次]))*)/g)];
    const named=new Set(listed.flatMap(m=>m[1].replaceAll("天","日").match(/[一二三四五六日]/g)||[]));
    if(!frequency&&named.size===1&&!/每周|每星期|一周|整周/.test(t))return null;
    if(named.size&&(!days||named.size===result.weekdays.length)&&!/不练|休息|没空|除外/.test(t))
      result.weekdays=week.flatMap((label,i)=>named.has(label[1])?[i+1]:[]);
    const fields={age:/(\d{1,3})岁/,height:/(?:身高[为是：:]?)?(\d{2,3}(?:\.\d+)?)(?:cm|厘米|公分)|身高[为是：:]?(\d{2,3}(?:\.\d+)?)/i,
      weight:/(?:体重[为是：:]?)?(\d{2,3}(?:\.\d+)?)(?:kg|公斤|千克)|体重[为是：:]?(\d{2,3}(?:\.\d+)?)(?![\d.斤])/i};
    for(const [key,re] of Object.entries(fields)){
      const m=t.match(re);
      if(m)result[key]=Number(m[1]||m[2]);
    }
    const jin=t.match(/(?:体重|我|^)(\d{2,3}(?:\.\d+)?)斤/);
    if(jin)result.weight=Number(jin[1])/2;
    if(!/体重/.test(t)&&/哑铃|杠铃|负重/.test(t))delete result.weight;
    const length=t.match(/(20|30|45|60)分钟/);
    if(length)result.minutes=Number(length[1]);
    const groups=[/胸/,/背/,/肩/,/手臂|二头|三头|胳膊/,/臀/,/腿|下肢/,/核心|腹/];
    const positive=t.replace(/(?:没有|不去|不练|不想练|不要|不用|避开|避免|不能用)[^，。,；;]{1,12}/g,"");
    const restrictions=t.match(/(?:不要|不练|不想练|不做|不用|不能|不安排|避开|避免|不方便|不适合|不希望|杜绝)[^，。,；;！？]{1,80}/g);
    if(restrictions)result.constraints=restrictions.join("，").slice(0,400);
    result.targets=targets.slice(1).filter((s,i)=>groups[i].test(positive));
    result.gear=gear.slice(1).filter(g=>(g==="单杠"?positive.replaceAll("对握单杠",""):positive).replaceAll("弹力绳","弹力带").includes(g));
    result.goal=goals.find(g=>t.includes(g))||(/力量/.test(t)?"提升力量":goals[0]);
    result.level=/新手|零基础|没有.*基础/.test(t)?levels[0]:/规律训练|进阶/.test(t)?levels[2]:/有.*基础/.test(t)?levels[1]:levels[0];
    return result;
  }

  function hasTraining(log,activeSets){
    const rows=x=>Array.isArray(x)?x:[];
    return !!(log?.completedCount>0||rows(log?.completedItems).length||
      rows(log?.planProgressItems).some(p=>p.completedAmount>0||p.status==="completed")||
      rows(log?.exerciseEntries).some(e=>activeSets(e).length)||
      rows(log?.aiCaptureRecords).some(r=>!r.revoked&&r.recordType==="training_fact")||
      rows(log?.records).some(r=>!r.revoked&&["plan_progress","extra_training","training_fact"].includes(r.type))||
      rows(log?.extraTrainingEvents).some(e=>!e.revoked));
  }
  function catalog(profile,library){
    const equipmentSet=new Set(["bodyweight",...profile.gear.flatMap(g=>equipment[g])]);
    const keySet=new Set();
    return library.flatMap(a=>{
      // Skill progressions are chosen explicitly in the template editor, outside general fitness plans.
      if(a.normalizationTags?.includes("street-skill"))return [];
      const {exerciseKey,displayName,recordingMode,laterality,exerciseType}=a;
      if(!exerciseKey||!displayName||keySet.has(exerciseKey)||/[+＋;；或<>]/.test(displayName)||
        !["reps","time"].includes(recordingMode)||!["strength","mobility","cardio"].includes(exerciseType)||
        !Array.isArray(a.equipment)||!a.equipment.length||!a.equipment.every(v=>equipmentSet.has(v)))return [];
      // Some older catalogue entries list just bodyweight for supported variants.
      if(["decline-pushup","decline-deep-pushup","deep-pushup","bulgarian-split-squat","horizontal-pullup",
        "assisted-single-leg-half-squat","assisted-single-leg-squat-box"].includes(exerciseKey)&&!equipmentSet.has("support")&&!equipmentSet.has("bench"))return [];
      if(profile.level===levels[0]&&["crow-stand","mechanical-drop-pushup","opengym-3294","decline-deep-pushup",
        "opengym-5649","opengym-1246","pike-pushup","opengym-3593","opengym-0032","opengym-0025"].includes(exerciseKey))return [];
      keySet.add(exerciseKey);
      const unit=recordingMode==="time"?(exerciseType==="cardio"?"分钟":"秒"):"次";
      return [{exerciseKey,displayName,unit,perSide:laterality==="unilateral",type:exerciseType,
        muscles:a.primaryMuscles||[],supporting:a.secondaryMuscles||[],equipment:a.equipment}];
    });
  }
  const regions={"胸部":["chest"],"背部":["upper-back","lower-back","lats"],"肩部":["deltoids","serratus"],
    "手臂":["biceps","triceps","forearms"],"臀部":["gluteal"],"腿部":["quadriceps","hamstring","calves","adductors"],
    "核心":["abs","obliques","hip-flexors"]};
  function area(action){
    if(action.type==="cardio")return "有氧";
    if(action.type==="mobility")return "活动度";
    for(const muscle of action.muscles){
      const region=Object.keys(regions).find(g=>regions[g].includes(muscle));
      if(region)return region;
    }
    return "全身";
  }
  function dayName(actions,targets){
    const selected=targets.filter(g=>regions[g]);
    const first=selected.filter(g=>actions.some(a=>a.type==="strength"&&a.muscles.some(k=>regions[g].includes(k))));
    const assist=selected.filter(g=>!first.includes(g)&&actions.some(a=>a.type==="strength"&&a.supporting.some(k=>regions[g].includes(k))));
    return [...new Set([...first,...assist.map(g=>g+"辅助"),...actions.map(area)])].slice(0,2).join(" · ");
  }
  const maxAmount=a=>a.unit==="次"?50:a.unit==="秒"?180:60;
  const maxItems=p=>({20:4,30:5,45:7,60:8})[p.minutes];
  const interval=profile=>profile.goal==="提升力量"?90:60;
  function amountFor(profile,action){
    const i=levels.indexOf(profile.level);
    const amount=action.unit==="秒"?[15,25,35][i]:action.unit==="分钟"?Math.min(15,profile.minutes/2):
      /pullup|scapular-pull/.test(action.exerciseKey)?[2,4,6][i]:
      profile.goal==="提升力量"?[5,6,8][i]:[8,10,12][i];
    return {exerciseKey:action.exerciseKey,sets:action.type==="strength"?(i&&profile.minutes>=30?3:2):1,amount};
  }
  function itemText(action,item){
    return action.displayName+" "+item.sets+"组 × "+(action.perSide?"每侧":"")+item.amount+action.unit;
  }

  // Limit the model's authority to selections and doses. Rest dates, exercise
  // names, sides, units and template metadata are derived by the app.
  function validate(profile,pool,value){
    if(!Array.isArray(value?.days))throw Error("没有收到完整的一周计划，请重新生成。");
    const available=new Map(pool.map(a=>[a.exerciseKey,a])),byDay=new Map();
    for(const day of value.days){
      const n=day?.weekday;
      if(!Number.isInteger(n)||n<1||n>7||byDay.has(n)||!Array.isArray(day.items))throw Error("日期重复或无效，请重新生成。");
      const selected=profile.weekdays.includes(n),label=week[n-1];
      if(!selected&&day.items.length)throw Error(label+"是休息日，请检查训练日期。");
      if(selected&&(!day.items.length||day.items.length>maxItems(profile)))throw Error(label+"的动作数量不合适，请调整。");
      const used=new Set();
      let total=0,seconds=0;
      const items=day.items.map(row=>{
        const action=available.get(row?.exerciseKey);
        if(!action)throw Error(label+"有动作不在当前可用动作库，请更换。");
        if(used.has(action.exerciseKey))throw Error(label+"有重复动作，请更换或合并组数。");
        used.add(action.exerciseKey);
        const {sets,amount}=row;
        if(!Number.isInteger(sets)||sets<1||sets>6||!Number.isInteger(amount)||amount<1||amount>maxAmount(action)){
          throw Error(label+action.displayName+"需要 1–6 组，每组 1–"+maxAmount(action)+action.unit+"。");
        }
        total+=sets;
        seconds+=sets*(action.perSide?2:1)*amount*(action.unit==="分钟"?60:action.unit==="秒"?1:2);
        return {exerciseKey:action.exerciseKey,sets,amount};
      });
      if(total>Math.min(25,profile.minutes)||seconds+Math.max(0,total-1)*interval(profile)>profile.minutes*60)
        throw Error(label+"的训练量超过可用时间，请减少组数或每组数量。");
      byDay.set(n,{weekday:n,items});
    }
    const days=week.map((label,i)=>{
      if(!byDay.has(i+1)&&profile.weekdays.includes(i+1))throw Error("缺少"+label+"的训练，请补齐后再试。");
      return byDay.get(i+1)||{weekday:i+1,items:[]};
    });
    return {days};
  }

  // A separate, explicitly offline starting point for browsers without an AI
  // connection. Each slot picks a real movement supported by the user's gear.
  const choices={
    胸部:["db-floor-press","opengym-4075","opengym-3211","standard-pushup","wide-pushup"],
    背部:["band-row","bent-over-db-row","single-arm-db-row","scapular-pull","pullup","bird-dog","scapular-pushup"],
    肩部:["lateral-raise","band-lateral-raise","opengym-0426","opengym-1017","scapular-pushup","shoulder-circles"],
    手臂:["db-curl","hammer-curl","triceps-overhead","opengym-1326","band-row","opengym-3211","close-grip-pushup"],
    腿部:["goblet-squat","opengym-1004","bodyweight-squat","opengym-1581","close-squat"],
    臀部:["rdl","opengym-4031","short-bridge","opengym-1581","opengym-3928"],
    核心:["dead-bug","opengym-0979","short-plank","crunch","bird-dog","opengym-0133","plank","reverse-crunch"],
    有氧:["brisk-walk","walk"],活动度:["shoulder-circles","hip-circles","full-body-stretch"]
  };
  function localPlan(profile,pool){
    const byKey=new Map(pool.map(a=>[a.exerciseKey,a]));
    const count={20:3,30:4,45:5,60:6}[profile.minutes];
    const main=profile.targets[0]==="全身"?[]:profile.targets;
    const rotation=[["胸部","腿部","背部","核心","肩部","臀部"],["背部","臀部","核心","胸部","腿部","手臂"],
      ["腿部","肩部","手臂","核心","臀部","胸部"],["臀部","背部","胸部","核心","肩部","腿部"]];
    const recent=new Map(),worked=new Map();
    const days=profile.weekdays.map((weekday,i)=>{
      const light=profile.weekdays.length>=5&&(i===2||i===5);
      const focus=main.length?main.map((_,k)=>main[(k+i)%main.length]):[];
      const preferred=[...new Set([...focus,...rotation[i%rotation.length],...Object.keys(choices)])];
      // Prefer a different emphasis when the user picked consecutive days.
      const priority=area=>Number(worked.get(area)===weekday-1)*2+Number(area==="活动度"||area==="有氧");
      preferred.sort((a,b)=>priority(a)-priority(b));
      const areas=light?["有氧","活动度","核心"]:[...(profile.goal==="减脂"?["有氧"]:[]),...preferred];
      const items=[],used=new Set();
      for(const muscle of new Set(areas)){
        const options=choices[muscle].map(k=>byKey.get(k)).filter(Boolean).filter(a=>!used.has(a.exerciseKey));
        if(profile.level!==levels[0])options.sort((a,b)=>Number(a.exerciseKey==="opengym-3211")-Number(b.exerciseKey==="opengym-3211"));
        const score=a=>Number(recent.get(a.exerciseKey)===i-1)+
          Number(main.includes(muscle)&&![...a.muscles,...a.supporting].some(k=>regions[muscle].includes(k)))*2;
        options.sort((a,b)=>score(a)-score(b));
        const a=options[0];
        if(!a)continue;
        const item=amountFor(profile,a);
        if(a.unit==="分钟")item.amount=light?Math.min(profile.minutes-5,25):Math.min(10,Math.floor(profile.minutes/3));
        if(!light&&a.unit==="次"&&a.perSide&&profile.minutes===20)item.amount=Math.min(8,item.amount);
        if(light)item.sets=1;
        used.add(a.exerciseKey);recent.set(a.exerciseKey,i);worked.set(muscle,weekday);items.push(item);
        if(items.length===count)break;
      }
      if(items.length<2)throw Error("可用动作不足，请重新加载动作库或调整器材。");
      return {weekday,items};
    });
    return validate(profile,pool,{days});
  }
  function buildTemplate(profile,pool,draft){
    const {days}=validate(profile,pool,draft),byKey=new Map(pool.map(a=>[a.exerciseKey,a]));
    const modules=days.map(({weekday,items})=>{
      const id="personal-day-"+weekday;
      if(!items.length)return {id,name:"休息日",focus:"休息日 · 今天不安排正式训练",type:"rest",items:[],protein:""};
      const name=dayName(items.map(row=>byKey.get(row.exerciseKey)),profile.targets);
      const focus=name+"｜先热身，组间间隔 "+interval(profile)+" 秒，按状态调整";
      return {id,name,focus,type:"training",items:items.map(row=>itemText(byKey.get(row.exerciseKey),row)),protein:""};
    });
    const {goal,targets,gear,level,minutes,weekdays}=profile;
    return {version:4,meta:{goal:goal+" · "+targets.join("、"),coachSetup:{goal,targets,gear,level,minutes,weekdays}},modules,
      schedule:{moduleOrder:modules.map(m=>m.id)}};
  }
  function request(profile,pool,draft,change="",requirements=""){
    return {profile,exerciseCatalog:pool,limits:{maxExercisesPerDay:maxItems(profile),maxSets:6,maxReps:50,maxSeconds:180,restSeconds:interval(profile)},
      ...(draft?{currentDraft:validate(profile,pool,draft)}:{}),
      ...(draft&&requirements?{initialRequirements:requirements.slice(0,400)}:{}),
      ...(change.trim()?{request:change.trim().slice(0,400)}:{})};
  }
  return {week,targets,goals,levels,minutes,gear,bodyFields,schedule,normalize,fromChat,hasTraining,catalog,area,
    interval,maxAmount,maxItems,amountFor,itemText,validate,localPlan,buildTemplate,request};
});
