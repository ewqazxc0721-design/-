/* Equipment and training calculations shared by the browser and regression tests. */
(function(root, factory){
  const api = factory();
  if(typeof module === 'object' && module.exports) module.exports = api;
  else root.TrainingWorkout = api;
})(typeof globalThis === 'object' ? globalThis : this, function(){
  'use strict';
  const catalogue = [
    ['dumbbell','哑铃','每只重量',[1,1.5,2,2.5,3,4,5,6,7.5,8,9,10,12,12.5,14,15,16,17.5,18,20,22.5,25,27.5,30,32,35,40,45,50]],
    ['kettlebell','壶铃','单只重量',[4,6,8,10,12,14,16,18,20,22,24,28,32]],
    ['barbell','杠铃','含杆总重',[10,15,20,22.5,25,27.5,30,32.5,35,37.5,40,42.5,45,50,55,60,65,70,75,80,90,100,110,120,140]],
    ['machine','固定器械','配重档位',[5,7.5,10,12.5,15,20,25,30,35,40,45,50,55,60,65,70,75,80,90,100,120]],
    ['cable','拉力器','配重档位',[2.5,5,7.5,10,12.5,15,17.5,20,25,30,35,40,45,50,60,70,80,90,100]],
    ['belt','负重腰带','外加重量',[1.25,2.5,5,7.5,10,12.5,15,17.5,20,25,30,35,40]],
    ['vest','负重背心','外加重量',[1,2,3,4,5,6,8,10,12,15,18,20,25,30]],
    ['bench','训练凳'],['pull-up-bar','单杠'],['parallel-bars','双杠'],['fingerboard','指力板'],
    ['band','弹力带'],['parallel-pull-up-bar','对握单杠'],['support','稳固支撑']
  ].map(([key,name,unit,weights])=>({key,name,unit,weights}));
  const byKey = new Map(catalogue.map(c=>[c.key,c]));
  const item = key=>byKey.get(key);
  const array = x=>Array.isArray(x)?x:[];
  const decimal = n=>Math.round(n*1000)/1000;
  const validWeight = n=>typeof n==='number' && Number.isFinite(n) && n>0 && n<=9999 && decimal(n)===n;
  // One map key per actual specification, so two devices can add different sizes independently.
  function stockKey(kind,kg){
    const type=item(kind);
    if(!type || (type.weights && !validWeight(kg)))throw Error('请核对器材规格');
    return type.weights?kind+':'+kg:kind;
  }
  function normalizeStock(raw){
    const result={};
    for(const [key,count] of Object.entries(raw||{})){
      const [kind,weight]=key.split(':'),type=item(kind);
      if(!type || !(count===1 || (kind==='dumbbell' && count===2)))continue;
      if(type.weights&&!validWeight(Number(weight)))continue;
      if(key===stockKey(kind,Number(weight)))result[key]=count;
    }
    return result;
  }
  function listStock(raw,kind){
    return Object.entries(normalizeStock(raw)).map(([id,count])=>{
      const [key,n]=id.split(':');
      return {id,kind:key,kg:n?Number(n):null,count};
    }).filter(g=>!kind||g.kind===kind).sort((a,b)=>a.kg-b.kg);
  }
  const inferred=[
    ['kettlebell',/壶铃|kettlebell/i],['dumbbell',/哑铃|dumbbell/i],['barbell',/杠铃|barbell/i],
    ['cable',/绳索|龙门架|拉力器|cable/i],['machine',/固定器械|器械|史密斯|machine/i],
    ['belt',/负重腰带/],['vest',/负重背心/]
  ];
  function loadProfile(action={}){
    const types=array(action.equipment),name=action.displayName||'';
    const weights=new Set(types.filter(key=>item(key)?.weights));
    if(!weights.size)for(const [key,re] of inferred)if(re.test(name))weights.add(key);
    const external=types.some(k=>['pull-up-bar','parallel-pull-up-bar','parallel-bars','fingerboard'].includes(k))||/引体|双杠|悬垂|悬挂/.test(name);
    const body=types.includes('bodyweight')||external||!weights.size&&/自重|负重|俯卧撑|深蹲|平板支撑/.test(name);
    const strength=!['choice','stretch','mobility','recovery','cardio'].includes(action.exerciseType)&&action.category!=='recovery';
    const excluded=/热身|拉伸|绕环|放松|休息|散步|快走|睡眠|打卡|喝水/.test(name);
    if(action.supportsLoad===false||!weights.size&&/弹力绳|弹力带|阻力带/.test(name)&&!external||!weights.size&&!action.supportsLoad&&(!strength||excluded||types.includes('band')&&!external))return null;
    if(!weights.size){
      if(body||!types.length||action.userCreated||types.some(k=>k==='support'||k==='bench')){
        if(external)weights.add('belt');
        weights.add('vest');
        if(/深蹲|箭步|弓步|提踵|分腿|硬拉|登阶/.test(name))weights.add('dumbbell');
      }
      if(action.supportsLoad && !weights.size)weights.add('vest');
    }
    if(!weights.size)return null;
    const single=action.laterality==='unilateral'||action.equipmentCount===1||action.equipmentCount!==2&&/单只|单臂|单手|杯式|高脚杯|仰卧上拉|过顶哑铃臂屈伸|goblet|pullover/i.test(name);
    const kinds=[...weights];
    return {kinds,pair:!single&&kinds.includes('dumbbell'),body:!!(body||weights.has('vest')||weights.has('belt'))};
  }
  // Bars, benches and bands can identify the apparatus without implying a load.
  function recordProfile(action={}){
    const load=loadProfile(action);
    const types=new Set(array(action.equipment));
    if(/弹力绳|阻力带/.test(action.displayName))types.add('band');
    for(const key of ['fingerboard','parallel-bars','pull-up-bar','parallel-pull-up-bar','band']){
      if(action.displayName?.includes(item(key).name))types.add(key);
    }
    const supports=[...types].filter(k=>item(k)&&!item(k).weights);
    if(!supports.length)return load;
    return {kinds:[],pair:false,body:false,...load,supports};
  }
  const pieces=(profile,kind)=>profile?.pair&&kind==='dumbbell'?2:1;
  function available(profile,stock){
    if(!profile)return [];
    return listStock(stock).filter(g=>(profile.kinds.includes(g.kind)||profile.supports?.includes(g.kind))&&g.count>=pieces(profile,g.kind))
      .map(g=>({...g,count:pieces(profile,g.kind)}));
  }
  function choice(profile,stock,id,manualKg,manualKind){
    if(id==='none')return null;
    if(!profile)throw Error('该动作不记录外加重量');
    if(id==='body'&&profile.body)return {kind:'body',kg:0,count:1,source:'body'};
    const valid=available(profile,stock);
    if(id==='manual'){
      if(valid.some(g=>g.kg!=null))throw Error('已有可用器材，请直接选择');
      const kind=manualKind||profile.kinds[0];
      if(!profile.kinds.includes(kind)||!validWeight(manualKg))throw Error('请输入 0 到 9999 kg 之间的正数，最多三位小数');
      return {kind,kg:manualKg,count:pieces(profile,kind),source:'manual'};
    }
    const gear=valid.find(g=>g.id===id);
    if(!gear)throw Error('可用器材已变化，请重新选择');
    return {kind:gear.kind,kg:gear.kg,count:gear.count,source:'stock',...(gear.kg==null?{name:item(gear.kind).name}:{})};
  }
  function resolveGear(profile,stock,g){
    if(!g)return null;
    let id=g.source==='stock'?stockKey(g.kind,g.kg):g.source;
    if(id==='manual'&&available(profile,stock).some(v=>v.kind===g.kind&&v.kg===g.kg))id=stockKey(g.kind,g.kg);
    const current=choice(profile,stock,id,g.kg,g.kind);
    if(!current||current.kind!==g.kind||current.kg!==g.kg||current.count!==g.count)throw Error('器材规格已变化，请重新选择');
    return current;
  }
  function presetFor(entries,itemIndex,partIndex,spec){
    if(!Number.isInteger(spec.plannedGroups)||spec.plannedGroups<1||spec.plannedGroups>200)return [];
    const entry=array(entries).find(p=>p&&(itemIndex==null||p.itemIndex===itemIndex)&&p.partIndex===partIndex&&p.exerciseKey===spec.action.exerciseKey);
    return Array.from({length:spec.plannedGroups},(_,i)=>array(entry?.sets)[i]||null);
  }
  function usablePresets(values,profile,stock){
    return values.map(gear=>{
      try{return resolveGear(profile,stock,gear);}catch{return null;}
    });
  }
  function presetSummary(values,profile,stock){
    const usable=usablePresets(values,profile,stock);
    const selected=usable.filter(Boolean);
    if(selected.length<values.filter(Boolean).length)return '器材需重选';
    if(!selected.length)return '未设置';
    if(selected.length!==values.length)return '已设 '+selected.length+' / '+values.length+' 组';
    const labels=selected.map(g=>weightText(g,true));
    if(labels.every(t=>t===labels[0]))return labels[0];
    if(selected.length<=4&&selected.every(g=>g.kind===selected[0].kind&&g.count===selected[0].count)){
      return weightText({...selected[0],kg:selected.map(g=>g.kg).join(' / ')},true);
    }
    return '已逐组设置 · '+selected.length+' 组';
  }
  function weightText(g,showName=false){
    if(!g)return '未记重量';
    if(g.kind==='body')return '自重';
    if(g.kg==null)return item(g.kind)?.name||'未记器材';
    const name=showName&&item(g.kind)?item(g.kind).name+' ':'';
    return name+g.kg+' kg'+(g.kind==='dumbbell'?' × '+g.count+' 只':'');
  }
  function readWeight(s){
    if(s?.equipmentSnapshot)return s.equipmentSnapshot;
    if(s?.externalLoadKg==null)return null;
    const count=s.loadInputMode==='perDumbbell'?2:1;
    return {kind:count===2?'dumbbell':'other',kg:s.externalLoadKg/count,count,source:'legacy'};
  }
  // Evaluate the remaining work, excluding the rest after the final set.
  function estimate(actions,restSeconds=0){
    const groups=actions.filter(a=>a.durations.length);
    const duration=groups.reduce((sec,a)=>sec+a.durations.reduce((sum,t)=>sum+t,0),0);
    const count=groups.reduce((sum,a)=>sum+a.durations.length,0);
    return count?Math.ceil(duration+(count-1)*60+(groups.length-1)*30+Math.max(0,restSeconds)):0;
  }
  function timeText(sec){
    const m=Math.floor(sec/60),s=Math.ceil(sec%60);
    return m?m+' 分'+(s?' '+s+' 秒':'钟'):s+' 秒';
  }
  // Preserve the source row and slot even when multiple plan lines share a card.
  function dayGroups(rows,parts){
    const cards=new Map();
    rows.forEach(({key,text,source,done,specs})=>{
      const names=parts(text);
      if(!specs.length||/^(不进行|不做|避免|禁止|暂停训练)/.test(text)){
        cards.set(key,{key,text,source,done,items:[],simple:true});
        return;
      }
      specs.forEach((spec,slot)=>{
        const a=spec.action;
        const group=JSON.stringify([a.exerciseKey||key,a.recordingMode,a.laterality]);
        if(!cards.has(group))cards.set(group,{key,group,source,text:specs.length===1?text:names[slot]||a.displayName,items:[],done:true,goal:0,actual:0,simple:true});
        const card=cards.get(group);
        card.items.push({key,slot,text,spec,source});
        card.simple=card.items.length===1&&specs.length===1;
        card.goal+=spec.plannedGroups;
        card.actual+=spec.recorded;
        card.done=card.done&&!!(done||(spec.accepted??spec.recorded)>=spec.plannedGroups);
        if(card.items.length>1){
          const doses=card.items.map(({spec:s})=>(s.dose.perSide?'每侧':'')+(s.dose.amount?s.dose.amount+s.dose.unit:''));
          const same=doses.every(d=>d===doses[0]);
          card.text=a.displayName+' '+card.goal+' 组'+(same&&doses[0]?' × '+doses[0]:!same?' · '+card.items.map(({spec:s},j)=>s.plannedGroups+' 组'+(doses[j]?' × '+doses[j]:'')).join('，'):'');
        }
      });
    });
    return Array.from(cards.values());
  }

  function recordBook(observations,key){
    const byType=new Map(),seen=new Set();
    for(const row of observations){
      if(row.source!=='sets'||row.phase!=='work'||row.exerciseKey!==key||row.planOnly)continue;
      const id=JSON.stringify([row.date,row.id]);
      if(seen.has(id))continue;
      seen.add(id);
      const held=row.mode==='time',side=row.leftReps!=null||row.leftSeconds!=null;
      const g=row.gear,unit=held?'秒':'次';
      const type=JSON.stringify([row.mode,side,g?.kind||'',g?.count||0]);
      if(!byType.has(type))byType.set(type,{unit,side,gear:g,days:new Map(),sessions:new Set(),knownSessions:true,metrics:{},recent:''});
      const history=byType.get(type);
      const day=history.days.get(row.date)||{date:row.date,total:null,best:null,load:null};
      const quantity=held?row.seconds:row.reps;
      function best(name,n){
        if(n==null||!Number.isFinite(n)||n<=0)return;
        const prev=history.metrics[name];
        if(!prev||prev.value<n||prev.value===n&&prev.date<row.date)history.metrics[name]={date:row.date,value:n,load:row.load};
      }
      if(quantity!=null){
        day.total=(day.total||0)+quantity;
        day.best=Math.max(day.best||0,quantity);
        best('single',quantity);
        best('daily',day.total);
        if(side){
          best('left',held?row.leftSeconds:row.leftReps);
          best('right',held?row.rightSeconds:row.rightReps);
        }
      }
      if(row.load!=null&&row.load>0){
        day.load=Math.max(day.load||0,row.load);
        best('load',row.load);
      }
      history.days.set(row.date,day);
      history.sessions.add(row.sessionKey||row.date);
      if(!row.sessionKey)history.knownSessions=false;
      if(history.recent<row.date)history.recent=row.date;
    }
    return Array.from(byType.values()).filter(h=>Object.keys(h.metrics).length)
      .sort((a,b)=>b.recent.localeCompare(a.recent));
  }
  // A released lock must never be revived by a slow response from a previous session.
  function wakeManager({request,update}){
    let active='',current=null,pending=null,generation=0;
    const release=lock=>{if(lock)Promise.resolve(lock.release()).catch(()=>{});};
    async function sync(wanted,retry=false){
      if(wanted===active&&!retry)return pending;
      const seq=++generation;
      active=wanted;
      const prior=current;current=null;release(prior);
      if(!wanted){update('idle');return;}
      if(!request){update('unavailable');return;}
      update('pending');
      pending=Promise.resolve().then(request).then(lock=>{
        if(seq!==generation){release(lock);return;}
        if(lock.released){update('released');return;}
        current=lock;
        lock.addEventListener('release',()=>{
          if(current===lock){current=null;update('released');}
        },{once:true});
        update('active');
      },()=>{if(seq===generation)update('blocked');});
      return pending;
    }
    return {sync};
  }
  function draftStore(storage,scope){
    const prefix='gain-quick-draft-v1:';
    const key=(date,action)=>prefix+encodeURIComponent(scope())+':'+date+':'+encodeURIComponent(action);
    function read(id){
      if(!id.startsWith(prefix+encodeURIComponent(scope())+':'))return null;
      const raw=storage.getItem(id);
      if(!raw)return null;
      try{
        const value=JSON.parse(raw);
        return value&&Array.isArray(value.rows)&&value.rows.length<=200?value:null;
      }catch{return null;}
    }
    function write(id,draft){
      if(!id.startsWith(prefix+encodeURIComponent(scope())+':'))throw Error('账号已切换');
      const serialized=JSON.stringify(draft);
      storage.setItem(id,serialized);
      if(storage.getItem(id)!==serialized)throw Error('草稿未保存');
    }
    function clear(id){if(id.startsWith(prefix+encodeURIComponent(scope())+':'))storage.removeItem(id);}
    function clearAll(){Object.keys(storage).filter(k=>k.startsWith(prefix)).forEach(k=>storage.removeItem(k));}
    return {key,read,write,clear,clearAll};
  }
  return {catalogue,item,stockKey,normalizeStock,listStock,validWeight,loadProfile,recordProfile,available,choice,weightText,readWeight,
    resolveGear,presetFor,usablePresets,presetSummary,
    estimate,timeText,dayGroups,recordBook,wakeManager,draftStore};
});
