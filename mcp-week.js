// Shared by the Pages companion and the offline tests.
(function(root){
  const metrics=['weight_kg','sleep_min','deep_min','rest_bpm','hrv_ms','steps','active_kcal','rest_kcal','workout_min','workout_kcal','workout_bpm'];
  const list=x=>Array.isArray(x)?x:[];
  function calendar(now){
    const today=new Date(+now+28800000).toISOString().slice(0,10);
    const base=Date.parse(today), offset=(new Date(base).getUTCDay()+6)%7;
    const dates=Array.from({length:7},(_,i)=>new Date(base+(i-offset)*86400000).toISOString().slice(0,10));
    return {today,start:dates[0],end:dates[6],dates};
  }
  async function week(row,health,library,now=new Date()){
    const {today,start,end,dates}=calendar(now), f=row.form_json||{};
    const logs=row.daily_logs_json??f.__dailyLogs??{},checks=row.plan_checks_json??f.__planChecks??{};
    const template=normalizePlanTemplate(row.plan_template_json?.days||row.plan_template_json?.modules?row.plan_template_json:f.__planTemplate);
    const overrides=normalizeTempDailyPlanOverrides(f.__tempDailyPlanOverrides);
    const bytes=new TextEncoder().encode(JSON.stringify([start,row.user_id,row.updated_at,f.__updatedAt,template.days,overrides,checks,dates.map(d=>logs[d])]));
    const revision=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
    if(template.days.length!==7||new Set(template.days.map(d=>d.weekday)).size!==7)throw Error('云端计划缺少日期或星期重复');
    const days=dates.map((date,i)=>{
      const index=template.days.findIndex(d=>d.weekday===i+1), base=template.days[index];
      const o=overrides[index],active=o&&!o.deletedAt&&o.weekStart===start;
      const day=active?{...base,...o}:base;
      const log=logs[date]||{};
      const actual=TrainingCore.observations({[date]:log},library).map(r=>({
        name:r.name,phase:r.phase,source:r.source,groups:r.source==='sets'?1:r.groups,
        reps:r.reps,seconds:r.seconds,kg:r.load,leftReps:r.leftReps,rightReps:r.rightReps,
        leftSeconds:r.leftSeconds,rightSeconds:r.rightSeconds
      }));
      const checked=day.items.filter((_,n)=>checks['d'+index+'_i'+n]);
      const locked=date<today||!!logs[date]||Object.keys(checks).some(k=>k.startsWith('d'+index+'_i')&&checks[k])||
        ['active','closing'].includes(f.__trainingSession?.status);
      return {date,index,focus:day.focus,items:day.items,temporary:!!active,checked,actual,
        completedItems:list(log.completedItems).filter(s=>typeof s==='string'),editable:!locked};
    });
    const appleHealth=health===null?null:health.filter(r=>dates.includes(r.day)&&r.day<=today).map(r=>({
      date:r.day,uploadedAt:r.updated_at,metrics:Object.fromEntries(metrics.filter(m=>Number.isFinite(r.metrics?.[m])).map(m=>[m,r.metrics[m]]))
    })).filter(r=>Object.keys(r.metrics).length);
    return {start,end,today,revision,cloudUpdatedAt:f.__updatedAt||row.updated_at,days,appleHealth,
      healthMissing:dates.filter(d=>d<=today&&!appleHealth?.some(r=>r.date===d)),
      note:'actual 每行是一个有效组或一条历史汇总。空值未记录，checked 和 completedItems 不重复累加。健康数据为独立来源，不叠加训练时长。'};
  }
  function change(row,w,args,now=new Date()){
    const {date,revision,items,focus,preview}=args;
    if(w.revision!==revision||calendar(now).start!==w.start)throw Error('版本已变化，请重新读取本周');
    const target=w.days.find(d=>d.date===date);
    if(!target||!target.editable||date<calendar(now).today)throw Error('只修改本周尚未产生记录的今天或未来日期');
    const ok=s=>typeof s==='string'&&s===s.trim()&&s.length>0&&s.length<=240&&!/[<>\u0000-\u001f]/.test(s);
    if(!ok(focus)||!Array.isArray(items)||items.length>24||!items.every(ok)||normalizePlanItemsList(items).length!==items.length||typeof preview!=='boolean')throw Error('请检查动作内容、重复项或长度');
    const f=row.form_json, old=f.__tempDailyPlanOverrides||{},index=target.index;
    const template=normalizePlanTemplate(row.plan_template_json?.days||row.plan_template_json?.modules?row.plan_template_json:f.__planTemplate);
    const base=template.days[index],previous=old[index],stamp=now.toISOString();
    const source=target.temporary?{...base,...previous}:base;
    const patch={day:base.day,weekday:base.weekday,focus,items:[...items],protein:source.protein||'',
      moduleId:source.moduleId||'',moduleName:source.moduleName||'',moduleType:source.moduleType||'',
      source:'local_mcp',message:'本机 MCP 修改',weekStart:w.start,createdAt:target.temporary&&previous.createdAt||stamp,updatedAt:stamp};
    const updated={form_json:{...f,__updatedAt:stamp,__lastCloudSyncAt:stamp,__tempDailyPlanOverrides:{...old,[index]:patch}}};
    if('updated_at' in row)updated.updated_at=stamp;
    return {updated,result:{date,preview,before:{items:target.items,focus:target.focus},after:{items,focus}}};
  }
  root.TrainingWeek={calendar,week,change};
})(globalThis);
