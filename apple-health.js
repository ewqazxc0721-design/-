// Raw Health rows stay in memory. Only explicitly saved weekly feedback snapshots include derived values.
(() => {
  "use strict";
  const fields = {
    weight_kg:["体重","kg"],sleep_min:["睡眠","分钟"],
    deep_min:["深度睡眠","分钟"],rest_bpm:["静息心率","次/分"],hrv_ms:["HRV","ms"],
    steps:["步数","步"],active_kcal:["活动能量","千卡"],rest_kcal:["静息能量","千卡"],
    workout_min:["训练时长","分钟"],
    workout_kcal:["训练能量","千卡"],workout_bpm:["训练平均心率","次/分"]
  };
  const el=id=>document.getElementById(id);
  const cloudKey="sb-"+new URL(SUPABASE_URL).hostname.split(".")[0]+"-auth-token";
  const consentKey=id=>"apple-health-coach-v1:"+id;
  const allowed=id=>!!id && localStorage.getItem(consentKey(id))==="1";
  const signInHint="请先在「工具 → 云同步 → 设置」中使用 GitHub 登录。";
  const message=t=>{el("healthStatus").textContent=t};
  const rows=new Map();
  let owner=null, revision=0, lastRead=0, pending=null, busy=false, token="", paired=false;
  let day="", visibleMonth="";
  // A paired control tab needs a separate, temporary grant for these three metrics.
  const controlPage=window.top===window.self && new URLSearchParams(location.search).get("mcp")==="1";
  let mcpOwner=null;
  function updateMcpGrant(){
    el("healthMcpAccess").hidden=!controlPage;
    el("healthMcp").disabled=!owner;
    setSettingsToggle("healthMcp","本机 MCP 读取本周体重和睡眠",!!owner && mcpOwner===owner);
  }
  el("healthMcp").onclick=()=>{
    if(!controlPage||!owner)return;
    mcpOwner=mcpOwner===owner?null:owner;
    updateMcpGrant();
  };
  updateMcpGrant();
  function status(ready=false){
    setSettingsToggle("healthAI","AI 教练读取健康数据",allowed(owner));
    el("healthAI").disabled=!owner||(!ready&&!allowed(owner));
    el("healthPair").disabled=!ready||busy;
    el("healthPair").textContent=paired?"重新生成令牌":"生成上传令牌";
    el("healthAdvanced").hidden=!paired;
    if(!paired)setCollapsibleCardState(el("healthManualBtn"),el("healthManualBody"),true);
    el("healthRevoke").disabled=busy;
    el("healthKeys").hidden=!paired;
    el("healthBadge").textContent=paired?"已配对 · ":"";
    el("healthConfig").hidden=el("healthToken").hidden=el("healthHide").hidden=!token;
    el("healthKeyNotice").textContent=token?"离开前复制令牌，粘贴到新版快捷指令的第一项「文本」。请勿分享。":"令牌已隐藏。可沿用已保存的令牌或旧版完整配置。丢失后重新生成会让旧令牌失效。";
  }
  function showDay(key){
    day=key;
    const box=el("healthDay");
    const data=rows.get(day);
    box.hidden=!data;
    box.replaceChildren();
    if(!data)return;
    const heading=document.createElement("strong");
    heading.textContent="苹果健康 · "+day;
    const grid=document.createElement("div");
    grid.className="mini-grid";
    for(const [name,[label,unit]] of Object.entries(fields)){
      const value=data.metrics[name];
      if(!Number.isFinite(value))continue;
      const card=document.createElement("div"),caption=document.createElement("span"),amount=document.createElement("b");
      card.className="mini";caption.className="help";caption.textContent=label;
      const minutes=Math.round(value);
      amount.textContent=unit==="分钟"&&minutes>=60?Math.floor(minutes/60)+"小时"+(minutes%60)+"分":value+" "+unit;
      card.append(caption,amount);grid.append(card);
    }
    const note=document.createElement("div");
    note.className="help";
    note.textContent="更新于 "+new Date(data.updated_at).toLocaleString("zh-CN")+" · 独立于手填日志和打卡";
    box.append(heading,grid,note);
  }
  function paint(){
    const today=dateKey(new Date());
    let latestWeight="";
    for(const [key,row] of rows){
      if(key<=today && key>latestWeight && Number.isFinite(row.metrics.weight_kg))latestWeight=key;
    }
    const summary=latestWeight?"苹果健康最近体重 · "+rows.get(latestWeight).metrics.weight_kg+" kg · "+latestWeight:"";
    const settings=el("healthLatestWeight");
    settings.hidden=!summary&&!(paired&&lastRead);
    settings.textContent=summary||(settings.hidden?"":"未同步到体重。请允许快捷指令读取「体重」，并确认近 30 天内有称重记录。");
    window.WeeklyFeedback?.refresh();
    for(const cell of document.querySelectorAll("[data-calendar-date]")){
      const key=cell.dataset.calendarDate, has=rows.has(key);
      cell.classList.toggle("has-health",has);
      cell.setAttribute("aria-label",has?key+" 有苹果健康数据":key);
    }
    showDay(day);
  }
  function authChanged(id){
    id=id||null;
    if(owner===id)return;
    mcpOwner=null;owner=id;updateMcpGrant();revision++;rows.clear();lastRead=0;pending=null;token="";paired=false;
    status();paint();
    message(id?"正在读取苹果健康…":signInHint);
    if(id)setTimeout(()=>refresh(),0);
  }
  const dateKey=d=>formatDateKey(d);
  const back=n=>{const d=new Date();d.setDate(d.getDate()-n);return dateKey(d)};
  async function load(force){
    try{
      if(!sb&&!localStorage.getItem(cloudKey)&&!force){
        message(signInHint);return;
      }
      const client=await getSupabaseClient();
      const session=await client.auth.getSession();
      if(session.error)throw session.error;
      const id=session.data?.session?.user?.id;
      authChanged(id);
      if(!id){message(signInHint);return}
      const epoch=revision;
      const since=visibleMonth && visibleMonth<back(366)?visibleMonth:back(366);
      const [pair,records]=await Promise.all([
        client.rpc("health_pair",{op:"status"}),
        client.from("health_daily").select("day,metrics,updated_at").eq("user_id",id)
          .gte("day",since).order("day",{ascending:false}).limit(1000)
      ]);
      if(epoch!==revision)return;
      if(pair.error||records.error)throw pair.error||records.error;
      paired=!!pair.data?.paired;
      if(!paired)token="";
      rows.clear();
      let latest=0;
      for(const row of records.data){
        if(!/^\d{4}-\d\d-\d\d$/.test(row.day))continue;
        const metrics=Object.fromEntries(Object.keys(fields).filter(k=>Number.isFinite(row.metrics?.[k])).map(k=>[k,row.metrics[k]]));
        if(!Object.keys(metrics).length)continue;
        const bedtime=row.metrics?.bedtime_min;
        rows.set(row.day,{metrics,updated_at:row.updated_at,
          bedtime:Number.isInteger(bedtime)&&bedtime>=1080&&bedtime<2160?bedtime:null});
        latest=Math.max(latest,Date.parse(row.updated_at));
      }
      lastRead=Date.now();paint();status(true);
      message(latest?"最近上传 "+new Date(latest).toLocaleString("zh-CN")+" · 已载入 "+rows.size+" 天":paired?"等待首次上传。请在 iPhone 上运行快捷指令。":"生成上传令牌后，在 iPhone 上设置快捷指令。");
    }catch(error){
      lastRead=0;status();
      if(!sb&&!localStorage.getItem(cloudKey)){message(signInHint);return;}
      message(["PGRST202","PGRST205","42P01","42883"].includes(error?.code)?
        "云端尚未启用苹果健康。请先在 Supabase 运行 supabase-health.sql，再刷新。":
        "读取失败，请检查登录和网络后刷新。"+(rows.size?"当前显示上次同步的数据。":""));
    }
  }
  function refresh(force=false){
    if(pending)return pending;
    if(!force&&Date.now()-lastRead<15000)return Promise.resolve();
    const task=load(force).finally(()=>{if(pending===task)pending=null});
    pending=task;return task;
  }
  async function change(op){
    if(!owner||busy)return;
    if(paired&&!confirm(op==="rotate"?"重新生成会立即停用旧令牌。继续吗？":"停止手机上传？已同步的记录会保留。"))return;
    const epoch=revision, id=owner;
    busy=true;status(true);
    try{
      const client=await getSupabaseClient();
      if((await client.auth.getSession()).data?.session?.user?.id!==id||epoch!==revision)return;
      const {data,error}=await client.rpc("health_pair",{op});
      if(epoch!==revision)return;
      if(error)throw error;
      paired=data.paired;token=data.token||"";
      message(paired?"等待快捷指令上传数据。":"已撤销上传令牌，已同步的数据仍可查看。");
    }catch{
      if(epoch===revision)message("操作未确认，请刷新后重试。");
    }finally{busy=false;status(!!owner)}
  }
  function month(year,m){
    const next=dateKey(new Date(year,m,1));
    if(next!==visibleMonth){
      visibleMonth=next;
      if(owner&&next<back(366))refresh(true);
    }
    queueMicrotask(paint);
  }
  function weeklyFeedback(now=new Date()){
    const {start:from,dates}=getCurrentWeekRange(now),to=dateKey(now);
    const weights=[],minutes=[],bedtimes=[];
    for(const date of dates){
      if(date>to)break;
      const row=rows.get(date);
      if(!row)continue;
      const {weight_kg,sleep_min}=row.metrics;
      if(weight_kg>0)weights.push({date,kg:weight_kg});
      if(sleep_min>0 && sleep_min<=1440){
        minutes.push(sleep_min);
        if(row.bedtime!=null)bedtimes.push(row.bedtime);
      }
    }
    const latest=Math.max(...bedtimes);
    return {from,to,weights,sleepDays:minutes.length,
      avgSleep:minutes.length?formatSleepMinutes(minutes.reduce((a,b)=>a+b,0)/minutes.length):null,
      latestSleep:bedtimes.length?[Math.floor(latest/60)%24,latest%60].map(n=>String(n).padStart(2,"0")).join(":"):null};
  }
  async function forLocalMcp(uid){
    const granted=()=>controlPage && !!uid && owner===uid && mcpOwner===uid;
    if(!granted())throw Error("请在控制页的工具 → 苹果健康中授权本机 MCP 读取本周体重和睡眠");
    const epoch=revision;
    await refresh(true);
    if(epoch!==revision||!granted()||!lastRead)throw Error("健康数据暂不可用，请检查登录、授权和网络");
    return weeklyFeedback();
  }
  async function forCoach(task){
    if(!["ordinary","record","correction","review","daily_adjust","next_week_plan","week_order","weekly_analysis","trend_analysis"].includes(task))return;
    if(!owner&&localStorage.getItem(cloudKey))await refresh();
    const id=owner;
    if(!allowed(id))return;
    await refresh();
    if(!lastRead||id!==owner||!allowed(id))return;
    const recent={},averages={};
    const today=back(0),week=back(6),quarter=back(89);
    for(const [key,{metrics}] of rows){
      if(key>today||key<quarter)continue;
      for(const [k,v] of Object.entries(metrics)){
        const label=fields[k].join("/");
        if(key>=week)(recent[key]??={})[label]=v;
        if(task==="trend_analysis"){
          const item=averages[label]??={sum:0,days:0};
          item.days++;item.sum+=v;
        }
      }
    }
    if(!Object.keys(recent).length&&!Object.keys(averages).length)return;
    const result={daily:recent};
    if(task==="trend_analysis")result.mean90Days=Object.fromEntries(Object.entries(averages).map(([k,v])=>[k,{mean:+(v.sum/v.days).toFixed(2),days:v.days}]));
    return result;
  }
  el("healthPair").onclick=()=>change("rotate");
  el("healthRevoke").onclick=()=>change("revoke");
  el("healthAI").onclick=()=>{
    if(!owner)return;
    if(allowed(owner))localStorage.removeItem(consentKey(owner));
    else localStorage.setItem(consentKey(owner),"1");
    setSettingsToggle("healthAI","AI 教练读取健康数据",allowed(owner));
  };
  el("healthPull").onclick=()=>refresh(true);
  const uploadUrl=SUPABASE_URL+"/rest/v1/rpc/health_ingest";
  el("healthConfig").onclick=()=>{
    if(token)copyText(token,"已复制 64 位上传令牌，请粘贴到新版快捷指令的导入问题或第一项「文本」。");
  };
  el("healthUrl").onclick=()=>copyText(uploadUrl);
  el("healthApi").onclick=()=>copyText(SUPABASE_PUBLISHABLE_KEY);
  el("healthToken").onclick=()=>{if(token)copyText(token,"上传令牌已复制，请仅粘贴到快捷指令的 x-health-token 请求头。")};
  el("healthHide").onclick=()=>{token="";status(!!owner)};
  const watch=()=>document.visibilityState==="visible"&&(el("history").classList.contains("active")||
    (el("tools").classList.contains("active")&&!el("healthBody").hidden));
  document.addEventListener("visibilitychange",()=>{if(watch())refresh(true)});
  window.addEventListener("pagehide",()=>{token="";mcpOwner=null;updateMcpGrant();status(!!owner)});
  window.addEventListener("pageshow",e=>{if(e.persisted)refresh(true)});
  window.addEventListener("online",()=>{if(watch())refresh(true)});
  setInterval(()=>{if(owner&&watch())refresh()},60000);
  window.AppleHealth={authChanged,showDay,month,refresh,forCoach,weeklyFeedback,forLocalMcp,canShareWithCoach:()=>allowed(owner)};
})();
