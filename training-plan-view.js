const PAGE_BG_KEY = "gain-page-bg-data";
const PLAN_TEMPLATE_KEY = "gain-plan-template";
const EXERCISE_LIBRARY_FILE = "训练动作库/actions.json?v=20261227-anatomy";

const TEMP_DAILY_PLAN_OVERRIDES_KEY = "gain-temp-daily-plan-overrides";

const DAILY_LOGS_KEY = "gain-daily-logs";

const PLAN_CHECKS_KEY = "gain-plan-checks";

const ACTIVE_PLAN_DAY_KEY = "active-plan-day";

const TRAINING_SESSION_KEY = "gain-training-session";

// The weekly order uses distinct modules when a day's edited exercises differ
// from a reusable preset. Week dates are resolved when the template is loaded.
const DEFAULT_PLAN_TEMPLATE = {
  "version": 4,
  "meta": {
    "goal": "58kg居家增肌进阶：胸背肩优先，改善肩部前倾，兼顾腿部，并采用每日低剂量腹部训练"
  },
  "modules": [
    {
      "id": "full_rest",
      "name": "完全休息",
      "type": "rest",
      "focus": "降低累积疲劳，恢复肌肉、关节和训练表现",
      "items": [
        "不进行俯卧撑、引体向上或力竭训练",
        "可轻松散步15-25分钟",
        "胸、背、肩、髋轻度拉伸5-8分钟"
      ],
      "protein": "不强制蛋白粉，正常三餐和固定加餐不要省。"
    },
    {
      "id": "pullup_back",
      "name": "练背",
      "type": "training",
      "focus": "练背",
      "items": [
        "热身：肩胛引体 2组 × 10次",
        "引体向上 6组 × 10次",
        "弹力绳坐姿划船 4组 × 20次",
        "弹力绳面拉 3组 × 20次",
        "主动悬垂 2组 × 30次",
        "卷腹 3组 × 8–12次",
        "哑铃飞鸟 2组 × 15次"
      ],
      "protein": "训练后补充1份蛋白粉，晚饭保证肉类、鸡蛋或牛奶。"
    },
    {
      "id": "legs_core",
      "name": "腿部 + 核心",
      "type": "training",
      "focus": "下肢肌肉、髋部后链、单腿稳定和腹部控制",
      "items": [
        "热身：徒手深蹲2组 x 15次 + 髋踝活动2分钟",
        "双哑铃杯式深蹲4组 x 15次｜总负重10kg｜休息90-120秒",
        "保加利亚分腿蹲3组 x 每侧10次｜先徒手，稳定后持哑铃",
        "双哑铃罗马尼亚硬拉4组 x 15次｜5kg/手，髋部向后移动",
        "单腿臀桥3组 x 15次｜顶端停2秒",
        "腹部主训练：悬垂屈膝举腿3组 x 10次 + 侧平板支撑3组 x 每侧60秒"
      ],
      "protein": "腿部训练后补充1份蛋白粉，并保证足量米饭、面食或其他碳水。"
    },
    {
      "id": "chest_strength",
      "name": "胸部主练 + 三头",
      "type": "training",
      "focus": "胸部厚度、上胸刺激、肱三头力量和俯卧撑动作质量",
      "items": [
        "热身：肩胛俯卧撑 1组 × 15次 + 标准俯卧撑 1组 × 15次",
        "宽距俯卧撑 3组 × 15次",
        "下斜俯卧撑 3组 × 10次",
        "窄距俯卧撑 2组 × 20次",
        "双杠臂屈伸 3组 × 15次",
        "哑铃侧平举2.5kg 3组 × 15次"
      ],
      "protein": "训练后补充1份蛋白粉，并在正餐中保证主食和肉蛋奶。"
    },
    {
      "id": "shoulders_core",
      "name": "练肩",
      "type": "training",
      "focus": "练肩",
      "items": [
        "热身：肩绕环1分钟 + 弹力绳肩外旋2组 x 每侧12次",
        "折刀俯卧撑3组 x 15次",
        "哑铃肩推3组 x 15次",
        "哑铃侧平举4组 x 15次",
        "弹力绳面拉3组 x 20次",
        "腹部补充：平板支撑2组 x 120秒"
      ],
      "protein": "训练后正常补充蛋白质，避免空腹训练。"
    },
    {
      "id": "recovery_core",
      "name": "休息 + 轻核心恢复",
      "type": "rest",
      "focus": "降低累积疲劳，恢复肌肉、关节和训练表现",
      "items": [
        "不进行俯卧撑、引体向上或力竭训练",
        "可轻松散步15-25分钟",
        "胸、背、肩、髋轻度拉伸5-8分钟",
        "记录肩、肘、腕和膝关节是否出现疼痛",
        "保证充足睡眠；前一晚睡眠不足6小时，下一训练日总组数减少约三分之一",
        "轻核心恢复：腹式呼吸配合腹部收紧2组 x 5次深呼吸｜不做到疲劳"
      ],
      "protein": "不强制蛋白粉，正常三餐和固定加餐不要省。"
    },
    {
      "id": "posture_recovery",
      "name": "恢复 + 肩胛姿态修正",
      "type": "training",
      "focus": "缓解含胸和肩部前倾，恢复肩袖、肩胛与核心控制",
      "items": [
        "轻松散步15-25分钟",
        "墙面滑手3组 x 10-12次｜腰背贴墙，肋骨不要外翻",
        "弹力绳肩外旋3组 x 每侧15次｜使用轻阻力",
        "肩胛俯卧撑3组 x 12-15次｜手肘保持伸直",
        "死虫式3组 x 每侧10-12次｜腰部贴紧瑜伽垫",
        "胸小肌拉伸2组 x 每侧30-40秒",
        "背阔肌拉伸2组 x 每侧30-40秒",
        "腹部补充：鸟狗2组 x 每侧10次｜保持骨盆稳定"
      ],
      "protein": "低强度恢复日不强制蛋白粉，保证正常三餐和充足饮水。"
    }
  ],
  "schedule": {
    "moduleOrder": [
      "full_rest",
      "pullup_back",
      "legs_core",
      "chest_strength",
      "shoulders_core",
      "recovery_core",
      "posture_recovery"
    ]
  }
};
DEFAULT_PLAN_TEMPLATE.days = materializeModuleDays(DEFAULT_PLAN_TEMPLATE);

function $(id){
  return document.getElementById(id);
}

function escapeHtml(text){
  return String(text ?? "")
    .replace(/&/g,"&amp;")
    .replace(/</g,"&lt;")
    .replace(/>/g,"&gt;")
    .replace(/"/g,"&quot;")
    .replace(/'/g,"&#39;");
}

function safeJsonParse(text, fallback){
  try{
    return JSON.parse(text);
  }catch(e){
    return fallback;
  }
}

function getTrainingSession(){
  const session = safeJsonParse((window.TrainingRecordStorage || localStorage).getItem(TRAINING_SESSION_KEY) || "null", null);
  return session && typeof session === "object" ? session : null;
}

function isOpenTrainingSession(session){
  return !!session && ["active","closing"].includes(session.status);
}

function materializeModuleDays(template){
  const modules=Array.isArray(template?.modules)?template.modules:[];
  const order=Array.isArray(template?.schedule?.moduleOrder)?template.schedule.moduleOrder:modules.map(m=>m.id);
  const names=['周一','周二','周三','周四','周五','周六','周日'];
  return order.slice(0,7).map((id,i)=>{
    const module=modules.find(m=>m.id===id)||modules[0]||{};
    return {day:names[i],weekday:i+1,moduleId:module.id,moduleName:module.name,moduleType:module.type,focus:module.focus||module.name||'',items:module.items||[],protein:module.protein||'',
      ...(Array.isArray(module.exerciseKeys)?{exerciseKeys:module.exerciseKeys.slice()}:{}),
      ...planRowFields(module),
      ...planLineageFields(module),
      ...(Array.isArray(module.equipmentPresets)?{equipmentPresets:module.equipmentPresets}:{})};
  });
}

function normalizePlanTemplate(raw){
  const source = raw && Array.isArray(raw.days) ? raw : raw && Array.isArray(raw.modules) ? {...raw,days:materializeModuleDays(raw)} : DEFAULT_PLAN_TEMPLATE;
  const days = source.days.map((day, index) => ({
    ...day,
    day: String(day?.day || `周${index + 1}`),
    weekday: inferPlanWeekday(day, index),
    focus: String(day?.focus || ""),
    items: Array.isArray(day?.items) ? day.items.map(normalizePlanItemText).filter(Boolean) : [],
    protein: String(day?.protein || "")
  }));
  const range = getCurrentWeekRange();
  return {
    ...source,
    ...(Array.isArray(source.modules) ? {modules:source.modules.map(m=>({...m,items:Array.isArray(m?.items)?m.items.slice():m?.items}))} : {}),
    ...(Array.isArray(source.schedule?.moduleOrder) ? {schedule:{...source.schedule,moduleOrder:source.schedule.moduleOrder.slice()}} : {}),
    version: Number(source.version) || 1,
    meta: {
      ...(source.meta || {}),
      weekLabel: source.meta?.weekLabel || "",
      weekStart: source.meta?.weekStart || range.start,
      weekEnd: source.meta?.weekEnd || range.end,
      goal: source.meta?.goal || "增肌增重"
    },
    days
  };
}

function getPlanTemplate(){
  try{
    const raw = JSON.parse((window.TrainingRecordStorage || localStorage).getItem(PLAN_TEMPLATE_KEY) || "null");
    return normalizePlanTemplate(raw || DEFAULT_PLAN_TEMPLATE);
  }catch(e){
    return normalizePlanTemplate(DEFAULT_PLAN_TEMPLATE);
  }
}

function normalizePlanItemText(item){
  if(item == null) return "";
  if(typeof item === "string" || typeof item === "number") return String(item).trim();
  if(typeof item !== "object") return String(item || "").trim();
  const name = String(item.name || item.title || item.exercise || item.item || item.text || "").trim();
  const detailKeys = ["sets", "reps", "duration", "weight", "intensity", "note"];
  const details = detailKeys
    .map((key) => { const v=String(item[key] ?? "").trim(); return v && /^\d+(?:\.\d+)?$/.test(v) ? v + ({sets:"组",reps:"次",duration:"秒",weight:"kg"}[key] || "") : v; })
    .filter(Boolean);
  if(name) return [name, details.join(" · ")].filter(Boolean).join(" ");
  return Object.values(item).map((value) => String(value || "").trim()).filter(Boolean).join(" ").trim();
}

function normalizePlanItemsList(items){
  const list = Array.isArray(items) ? items : String(items || "").split(/\n|；|;/);
  // Two identical prescriptions can be separate rounds with distinct loads.
  return list.map(normalizePlanItemText).filter(Boolean);
}

// Missing or ambiguous identities are legacy data. Reading a day never mints
// an ID, and a one-day override must not borrow IDs from the default schedule.
function planRowFields(day,count=day?.items?.length){
  const ids=day?.rowIds;
  return Array.isArray(ids)&&ids.length===count&&new Set(ids).size===ids.length&&
    ids.every(id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,120}$/.test(id))
    ?{rowIds:ids.slice()}:{};
}

function planLineageFields(day){
  if(!Array.isArray(day?.previousItems)||!Array.isArray(day.rowOrigins)||day.rowOrigins.length!==day.items?.length)return {};
  return {previousItems:day.previousItems.slice(),rowOrigins:day.rowOrigins.slice(),
    ...(Array.isArray(day.rowParts)&&day.rowParts.length===day.items.length?{rowParts:day.rowParts.slice()}:{})};
}

// Called only by explicit editors. Each old row can be consumed at most once.
function editedPlanRowIds(before,origins){
  const previous=planRowFields(before).rowIds||[],reserved=new Set(previous),used=new Set();
  return origins.map(origin=>{
    const id=previous[origin];
    if(id&&!used.has(id)){used.add(id);return id;}
    const fresh='r_'+crypto.randomUUID();
    let value=fresh,n=1;
    while(reserved.has(value))value=fresh+'_'+(++n);
    reserved.add(value);
    return value;
  });
}

function planOverrideWeek(value){
  if(value.weekStart)return value.weekStart;
  for(const stamp of [value.updatedAt,value.createdAt]){
    if(stamp && Number.isFinite(Date.parse(stamp)))return getCurrentWeekRange(new Date(stamp)).start;
  }
  // Never reapply an undated old permutation to each successive week.
  return isWeeklyOrderSource(value.source) ? "" : getCurrentWeekRange().start;
}

function isActivePlanOverride(value){
  return !!value && !value.deletedAt && planOverrideWeek(value)===getCurrentWeekRange().start;
}

function normalizeTempDailyPlanOverrides(raw = {}){
  const source = raw && typeof raw === "object" ? raw : {};
  const normalized = {};
  Object.entries(source).forEach(([key, value]) => {
    const dayIndex = Number(key);
    if(!Number.isInteger(dayIndex) || dayIndex < 0 || dayIndex > 6 || !value || typeof value !== "object") return;
    const weekStart=planOverrideWeek(value);
    if(!weekStart && !value.deletedAt)return;
    const items = normalizePlanItemsList(value.items || value.adjustedItems);
    if(!Array.isArray(value.items) && !Array.isArray(value.adjustedItems) && !value.deletedAt) return;
    normalized[String(dayIndex)] = {
      moduleId:String(value.moduleId||""),moduleName:String(value.moduleName||""),moduleType:String(value.moduleType||""),
      day: String(value.day || value.dayName || "").trim(),
      weekday: Number(value.weekday) || dayIndex + 1,
      focus: String(value.focus || "").trim(),
      items,
      ...planRowFields(value,items.length),
      ...(Array.isArray(value.exerciseKeys)&&value.exerciseKeys.length===items.length?{exerciseKeys:value.exerciseKeys.slice()}:{}),
      ...(Array.isArray(value.equipmentPresets)?{equipmentPresets:value.equipmentPresets}:{}),
      protein: String(value.protein || "").trim(),
      ...(value.pinned===true?{pinned:true}:{}),
      ...(value.customized===true?{customized:true}:{}),
      source: String(value.source || "ai_daily_adjust"),
      message: String(value.message || "").trim(),
      createdAt: value.createdAt || new Date().toISOString(),
      updatedAt: value.updatedAt || value.createdAt || "",
      ...(Array.isArray(value.previousItems)&&Array.isArray(value.rowOrigins)&&value.rowOrigins.length===items.length
        ?{previousItems:normalizePlanItemsList(value.previousItems),rowOrigins:value.rowOrigins.slice(),
          ...(Array.isArray(value.rowParts)&&value.rowParts.length===items.length?{rowParts:value.rowParts.slice()}:{})}:{}),
      weekStart,
      deletedAt: value.deletedAt || ""
    };
  });
  return normalized;
}

function getTempDailyPlanOverrides(){
  return normalizeTempDailyPlanOverrides(safeJsonParse((window.TrainingRecordStorage || localStorage).getItem(TEMP_DAILY_PLAN_OVERRIDES_KEY) || "{}", {}));
}

function isWeeklyOrderSource(source){
  return source==="week_order" || source==="coach_week_order";
}

// A legacy one-day override may have lost its source id. Resolve its display
// reference only when exactly one saved prescription matches. Editing and
// reordering still use the original slot and the explicitly saved reference.
function visibleTemplateBinding(day,defaultId,modules){
  const ref=day.baseItems?day.moduleId:defaultId;
  if(ref)return modules.has(ref)?{id:ref,kind:day.baseItems?'explicit':'default'}:{id:null,kind:'missing'};
  if(!day.baseItems||!day.items?.length)return {id:null,kind:'independent'};
  const clean=v=>String(v??'').trim();
  const stable=v=>Array.isArray(v)?v.map(stable):v&&typeof v==='object'
    ?Object.fromEntries(Object.keys(v).sort().map(k=>[k,stable(v[k])])):v;
  const matches=[...modules.values()].filter(m=>{
    if(clean(m.focus)!==clean(day.focus)||m.items?.length!==day.items.length)return false;
    if(!day.items.every((text,j)=>clean(m.items[j])===clean(text)&&
      (!day.exerciseKeys?.[j]||!m.exerciseKeys?.[j]||day.exerciseKeys[j]===m.exerciseKeys[j])))return false;
    return JSON.stringify(stable(day.equipmentPresets||[]))===JSON.stringify(stable(m.equipmentPresets||[]));
  });
  return matches.length===1?{id:matches[0].id,kind:'matched'}:
    {id:null,kind:matches.length?'ambiguous':'independent'};
}

function applyPlanDayOverride(day,override){
  const {rowIds,rowOrigins,rowParts,previousItems,...base}=day;
  return {
    ...base,
    ...(day.equipmentPresets?{equipmentPresets:[]}:{}),
    ...(day.exerciseKeys?{exerciseKeys:[]}:{}),
    ...override,
    day: override.day || day.day,
    weekday: override.weekday || day.weekday,
    focus: override.pinned||isWeeklyOrderSource(override.source) ? override.focus : override.focus || day.focus,
    protein: override.pinned||isWeeklyOrderSource(override.source)||override.source==='local_mcp' ? override.protein : override.protein || day.protein,
    // A week permutation is the scheduled plan. Resetting one side as an
    // individual adjustment would duplicate the opposite side of the swap.
    isTemporary: !isWeeklyOrderSource(override.source),
    baseItems: day.items || [],
    baseFocus: day.focus || "",
    temporaryMessage: isWeeklyOrderSource(override.source) ? "" : override.message || ""
  };
}

function getPlanDays(){
  const template = getPlanTemplate();
  const overrides = getTempDailyPlanOverrides();
  return template.days.map((day, index) => {
    const override = overrides[String(index)];
    return isActivePlanOverride(override)?applyPlanDayOverride(day,override):day;
  });
}

const PLAN_CHECK_META_KEY = "gain-plan-check-meta";

// A d0_i0 key is reused every Monday. Leave undated legacy checks alone and
// only filter the current view, never the saved checks or dated training logs.
function planChecksForWeek(checks, meta, range = getCurrentWeekRange(), dateKey = formatDateKey){
  const current = {...checks};
  for(const key of Object.keys(current)){
    const info = meta?.[key];
    const stamp = info?.weekStart || info?.updatedAt || info?.createdAt;
    if(typeof stamp !== "string" || !/^\d{4}-\d{2}-\d{2}(?:T|$)/.test(stamp)) continue;
    const date = new Date(stamp);
    if(!Number.isFinite(date.getTime())) continue;
    const day = stamp.length === 10 ? stamp : dateKey(date);
    if(day < range.start || day > range.end) delete current[key];
  }
  return current;
}

function getPlanChecks(){
  const storage = window.TrainingRecordStorage || localStorage;
  return planChecksForWeek(
    safeJsonParse(storage.getItem(PLAN_CHECKS_KEY), {}),
    safeJsonParse(storage.getItem(PLAN_CHECK_META_KEY), {})
  );
}

function isIosDevice(){
  return /iPad|iPhone|iPod/.test(navigator.userAgent || "") ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

function isIosDayDockMode(){
  const tabsEl = $("dayTabs");
  if(!tabsEl) return false;
  const smallScreen = window.matchMedia ? window.matchMedia("(max-width: 480px)").matches : window.innerWidth <= 480;
  const supportsTouchCallout = !!(window.CSS && CSS.supports && (CSS.supports("-webkit-touch-callout: none") || CSS.supports("-webkit-touch-callout", "none")));
  return !!(smallScreen && isIosDevice() && supportsTouchCallout);
}

function getTodayPlanDayIndex(days = getPlanDays()){
  if(!days.length) return 0;
  const todayWeekday = ((new Date().getDay() + 6) % 7) + 1;
  const matchedIndex = days.findIndex((day, index) => inferPlanWeekday(day, index) === todayWeekday);
  return matchedIndex >= 0 ? matchedIndex : Math.min(todayWeekday - 1, days.length - 1);
}

function renderPlanProgressChip(progress){
  if(!progress || !Number(progress.targetAmount)) return "";
  const completed = Math.round(Number(progress.completedAmount || 0)*10)/10;
  const target = Number(progress.targetAmount || 0);
  if(!completed && progress.status !== "completed") return "";
  return `<div class="plan-progress-chip">${escapeHtml(`${completed}/${target}${progress.unit || "项"}`)}</div>`;
}

function formatDateKey(date){
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function addDays(date, count){
  const next = new Date(date);
  next.setDate(next.getDate() + count);
  return next;
}

function getCurrentWeekRange(date = new Date()){
  const base = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const weekday = (base.getDay() + 6) % 7;
  const startDate = addDays(base, -weekday);
  const dates = Array.from({ length:7 }, (_, i) => formatDateKey(addDays(startDate, i)));
  return { start:dates[0], end:dates[6], dates };
}

const PLAN_DAY_TO_WEEKDAY = { "周一":1, "周二":2, "周三":3, "周四":4, "周五":5, "周六":6, "周日":7 };

function inferPlanWeekday(day, index = 0){
  const weekday = Number(day?.weekday);
  if(weekday >= 1 && weekday <= 7) return weekday;
  const name = String(day?.day || "").trim();
  if(PLAN_DAY_TO_WEEKDAY[name]) return PLAN_DAY_TO_WEEKDAY[name];
  const match = name.match(/周([一二三四五六日天])/);
  if(match){
    return { 一:1, 二:2, 三:3, 四:4, 五:5, 六:6, 日:7, 天:7 }[match[1]] || Math.min(index + 1, 7);
  }

  return Math.min(Math.max(index + 1, 1), 7);
}

function getDailyLogs(){
  if(window.TrainingRecordStorage?.getLogs){
    const days=window.TrainingRecordStorage.getLogs(window.TrainingCore?.normalizePlanLog);
    if(days)return days;
  }
  const logs=safeJsonParse((window.TrainingRecordStorage || localStorage).getItem(DAILY_LOGS_KEY), {}) || {};
  if(window.TrainingCore?.normalizePlanLog){
    for(const date of Object.keys(logs))logs[date]=window.TrainingCore.normalizePlanLog(logs[date]);
  }
  return logs;
}

function getPlanDayProgressItems(day, index, week, logs){
  const log = logs[week.dates[inferPlanWeekday(day, index) - 1]];
  const items = log?.planProgressItems;
  return Array.isArray(items) ? items : [];
}

// Keep an adjacent day on each side where possible. The two middle
// slots share the same window, so tapping between them never recenters it.
function dayWindowStart(first, visible, index, count, revealNeighbors = true){
  const margin = revealNeighbors && visible >= 3 ? 1 : 0;
  const start = Math.min(index - margin, Math.max(first, index + margin + 1 - visible));
  return Math.max(0, Math.min(count - visible, start));
}


function renderPlanTabs(days, activeDay){
  const first = dayWindowStart(0, 4, activeDay, days.length);
  return `
        <div class="day-tab-indicator" data-lens aria-hidden="true"></div>
        <div class="day-window"><div class="day-strip" style="--day-start:${first}">${days.map((d, i) => {
          return `<button class="day-tab ${i === activeDay ? "active" : ""}" data-plan-tab="${i}" tabindex="${i === activeDay ? 0 : -1}" type="button" aria-label="${escapeHtml(d.day)}" ${i === activeDay ? 'aria-current="page"' : ""}><span class="day-tab-content"><span class="day-tab-label">${escapeHtml(d.day)}</span></span></button>`;
        }).join("")}</div></div>
      `;
}

function renderPlanDay(d, dayIndex, model){
  const {activeDay, checks, openSession, progressItems, guideQuery, guideItem, guideDay} = model;
  const sessionOnThisDay = isOpenTrainingSession(openSession) && Number(openSession.dayIndex) === dayIndex;
  const sessionOnAnotherDay = isOpenTrainingSession(openSession) && Number(openSession.dayIndex) !== dayIndex;
  const restOnly=d.moduleType==="rest"&&!d.items.length;
  const templateName=String(d.moduleName||'').trim();
  const showName=templateName&&templateName!==d.day&&templateName!==d.focus;
  const itemsHtml = (model.cards || d.items).map((row, itemIndex) => {
    const card = model.cards ? row : null;
    const item = card ? card.text : row;
    const key = card?.key || `d${dayIndex}_i${itemIndex}`;
    const done = card ? card.done : !!checks[key];
    const index = card ? ` data-workout-card="${itemIndex}"` : "";
    const hit = guideQuery && doesGuideMatchQuery(item, guideQuery);
    const guideActive = guideItem && item === guideItem && d.day === guideDay;
    const reminder=card?.items?.length===0;
    const progress = progressItems.find(entry => entry?.planCheckKey === key)
      || progressItems.find(entry => entry?.snapshotItemText === item);
    const chip = done||reminder ? "" : renderPlanProgressChip(card && !card.simple ? {targetAmount:card.goal,completedAmount:card.actual,unit:"组"} : progress);
    const target = escapeHtml(item).replace(/(\d+\s*(?:组|轮)\s*(?:[,，]?\s*目标|[xX×*])?\s*(?:每侧|每组|每边)?\s*\d+(?:\.\d+)?(?:\s*[-–—~～至/]\s*\d+)*(?:次|个|下|秒|分钟)?)/g,'<strong>$1</strong>');
    return `
      <div class="day-row ${reminder?'day-reminder':'guide-clickable'} ${done ? "done" : ""} ${hit ? "search-hit" : ""} ${guideActive ? "guide-active" : ""}" ${reminder?'':`data-guide-open="${dayIndex}"`} data-guide-item="${escapeHtml(item)}" data-guide-day="${escapeHtml(d.day)}">
        <div class="day-item${chip ? ' has-progress' : ''}">${target}</div>
        ${chip}
        ${reminder?'':`<button class="btn-outline te-record-open" type="button" data-te="open-plan" data-day="${dayIndex}" data-text="${escapeHtml(item)}" data-item="${key}"${index}>记录组数</button>`}
        ${card?.detail || ""}
        <button class="check-btn ${done ? "done" : ""}" data-check="${key}"${index} aria-label="${done ? '取消打卡' : '完成打卡'}" aria-pressed="${done}">${done ? "✓" : ""}</button>
      </div>
    `;
  }).join("");
  const tempNotice = d.isTemporary && d.source !== "visual_plan_editor" && d.temporaryMessage !== "网页内编辑" ? `
    <div class="softbox" style="margin-top:12px;">
      正在使用 AI 临时调整计划：${escapeHtml(d.temporaryMessage || "本次调整会参与今天打卡、日历日志和本周记录，不覆盖周计划模板。")}
    </div>
  ` : "";
  const restoreTempButton = d.isTemporary
    ? `<button class="btn-outline" data-clear-temp-plan="${dayIndex}">恢复原计划</button>`
    : "";
  const trainingSessionButtons = sessionOnThisDay
    ? `
        <button class="btn" data-continue-training-session="${dayIndex}">继续训练</button>
        <button class="btn-outline" data-finish-training-session="${dayIndex}">结束并保存</button>
        <button class="btn-danger" data-discard-training-session="${dayIndex}">放弃训练</button>
      `
    : sessionOnAnotherDay
      ? `<button class="btn-outline" data-continue-training-session="${dayIndex}">继续未结束训练</button>`
      : `<button class="btn" data-start-training-session="${dayIndex}">开始训练</button>`;

  return `
    <div class="day-panel ${dayIndex === activeDay ? "active" : ""}">
      <div class="plan-day-heading">
        <h2>${escapeHtml(d.day)}${showName?` <span class="day-template-name">· ${escapeHtml(templateName)}</span>`:""}</h2>
        ${d.focus?`<div class="badge">${escapeHtml(d.focus)}</div>`:""}
      </div>
      ${tempNotice}
      <div class="plan-day-items">${itemsHtml}</div>
      ${d.protein?.trim()?`<div class="greenbox plan-note"><b>备注</b>${escapeHtml(d.protein)}</div>`:""}
      <div class="plan-actions">
        ${sessionOnThisDay?`<div class="workout-eta" data-day-eta="${dayIndex}" hidden></div>`:""}
        ${!restOnly||sessionOnThisDay||sessionOnAnotherDay?trainingSessionButtons:""}
        ${restOnly?"":`<button class="btn-outline" data-day-complete="${dayIndex}">一键完成今天</button>`}
        ${restoreTempButton}
      </div>
    </div>
  `;
}

// Browsing the local plan needs no catalogue, cloud connection, or editor.
function paintPageBackground(value){
  const layer = $("pageBgLayer");
  if(layer) layer.style.backgroundImage = value ? `url("${value}")` : "none";
  document.body.classList.toggle("has-custom-bg",!!value);
}

function startTrainingPlanPreview(){
  if(window.matchMedia?.("(display-mode: standalone)").matches || navigator.standalone === true){
    document.body.classList.add("standalone");
    if(navigator.standalone === true || isIosDevice()) document.body.classList.add("ios-standalone");
  }
  paintPageBackground(localStorage.getItem(PAGE_BG_KEY));
  const tabs = $("dayTabs");
  const container = $("planContainer");
  if(!tabs || !container) return;

  const days = getPlanDays();
  if(!days.length) return;
  const checks = getPlanChecks();
  const logs = getDailyLogs();
  const openSession = getTrainingSession();
  const week = getCurrentWeekRange();
  const savedDay = Number(localStorage.getItem(ACTIVE_PLAN_DAY_KEY));
  let activeDay = isIosDayDockMode() ? getTodayPlanDayIndex(days) : savedDay;
  if(!Number.isInteger(activeDay) || !days[activeDay]) activeDay = 0;
  // The preview reserves the final layout under the cover. Never queue taps
  // against a plan that might change once records or cloud data are applied.
  tabs.innerHTML = renderPlanTabs(days, activeDay);
  const day = days[activeDay];
  container.innerHTML = renderPlanDay(day, activeDay, {
    activeDay, checks, openSession,
    progressItems:getPlanDayProgressItems(day, activeDay, week, logs)
  });
  return activeDay;
}

// Only the initial runtime can unlock this document. Background sync and
// navigation never control the cover.
function startTrainingBoot(){
  const cover = $("trainingBoot"), title = $("trainingBootTitle");
  const label = $("trainingBootStep"), retry = $("trainingBootRetry");
  const progress = $("trainingBootProgress"), percent = $("trainingBootPercent");
  const wrap = document.querySelector(".wrap");
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
  let done = false, slowTimer;
  cover.hidden = false;
  function offerReload(){
    retry.textContent = "重新加载";
    retry.onclick = () => window.location.reload();
    retry.hidden = false;
  }
  function showProgress(value){
    progress.value = value;
    percent.textContent = value + "%";
  }
  function dismiss(){
    cover.hidden = true;
    wrap.removeAttribute("inert");
    document.body.removeAttribute("data-training-starting");
  }
  function step(text, value){
    if(done) return;
    if(text) label.textContent = text;
    if(value !== undefined) showProgress(value);
    // A slow request can still succeed. Offer a way to retry without
    // treating elapsed time as progress or allowing a partially loaded app.
    clearTimeout(slowTimer);
    retry.hidden = true;
    slowTimer = setTimeout(offerReload, 12000);
  }
  step("读取本机计划和训练记录", 0);
  return {
    step,
    waitForCloud(check){
      // Only available after all local controls are bound. A stalled auth
      // request or another tab's sync lock must not make local training unusable.
      clearTimeout(slowTimer);
      const local = new Promise(resolve => {
        slowTimer = setTimeout(() => {
          retry.textContent = "先用本机记录";
          retry.onclick = () => resolve(false);
          retry.hidden = false;
        }, 12000);
      });
      return Promise.race([check, local]);
    },
    fail(){
      if(done) return;
      done = true;
      clearTimeout(slowTimer);
      cover.classList.add("failed");
      title.textContent = "训练操作加载失败";
      label.textContent = "请检查网络连接后重试";
      offerReload();
    },
    finish(cloudChecked){
      if(done) return;
      done = true;
      clearTimeout(slowTimer);
      retry.hidden = true;
      showProgress(100);
      title.textContent = "训练数据已就绪";
      label.textContent = cloudChecked === false ? "云端核对未完成，使用本机记录" : "正在打开训练计划";
      if(reduce){ dismiss(); return; }
      cover.classList.add("leaving");
      setTimeout(dismiss, 150);
    }
  };
}

async function loadTrainingRuntime(boot, previewDay){
  const { scripts, styles } = JSON.parse($("trainingRuntimeAssets").textContent);
  // Count each loaded asset, the catalogue, plan/records, controls and
  // startup sync decision. Only a fully initialized app can report 100%.
  const total = scripts.length + styles.length + 4;
  let completed = 0;
  const advance = nextStep => boot.step(nextStep, Math.floor(++completed * 100 / total));
  boot.step("加载训练操作");
  const libraryRequest = fetch(EXERCISE_LIBRARY_FILE).catch(() => null);
  function load(element, url){
    return new Promise((resolve, reject) => {
      // A script throwing during evaluation can still dispatch 'load'.
      const fail = () => reject(new Error(`加载失败 ${url}`));
      const onError = event => { if(event.filename === element.src) fail(); };
      if(element.src) window.addEventListener("error", onError);
      element.onload = () => {
        window.removeEventListener("error", onError);
        resolve();
      };
      element.onerror = () => {
        window.removeEventListener("error", onError);
        fail();
      };
      document.head.appendChild(element);
    }).then(() => advance());
  }
  const stylesReady = styles.map(url => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = url;
    return load(link, url);
  });
  const scriptsReady = scripts.map(url => {
    const script = document.createElement("script");
    script.async = false;
    script.src = url;
    return load(script, url);
  });
  await Promise.all([...scriptsReady, ...stylesReady]);
  boot.step("读取训练动作库");
  await startTrainingApp(libraryRequest, previewDay, advance);
  advance(isAutoSyncEnabled() ? "核对云端训练记录" : "准备训练页面");
  const first=typeof needsFirstCloudRead==="function"&&needsFirstCloudRead();
  if(first)boot.step("首次载入当前账号的云端记录");
  const cloudChecked = first?await checkCloudAtStartup():await boot.waitForCloud(checkCloudAtStartup());
  boot.finish(cloudChecked);
}

// Window also exposes DOM elements by id. Only an explicit redirect may skip boot.
if(typeof window === "object" && window.trainingCheckRedirect !== true && document.body?.dataset?.trainingStarting !== undefined){
  const boot = startTrainingBoot();
  const start = async () => {
    try{
      // Preview only after the vault has selected the correct local profile.
      if(!window.TrainingVault)throw Error("本机存档组件未能加载，请刷新。");
      boot.step("确认本机存档");
      await window.TrainingVault.bootstrap({preferLocal:true});
      await window.TrainingVault.openCache();
      let previewDay;
      try{previewDay=startTrainingPlanPreview();}catch{ /* The full view retries after loading the catalogue. */ }
      await loadTrainingRuntime(boot,previewDay);
    }catch(error){
      boot.fail();
      if(window.TrainingVault){
        $("trainingBootTitle").textContent="尚未载入训练数据";
        $("trainingBootStep").textContent=/^[\u4e00-\u9fff]/.test(error?.message)?error.message:"请检查网络后重试";
        const guest=$("trainingGuestStart");
        if(typeof isStorageQuotaError==="function"&&isStorageQuotaError(error)&&window.TrainingVault.active()){
          $("trainingBootStep").textContent="本机存储空间不足。请先导出已保存的记录，保留本站数据。";
          const backup=$("trainingBootExport");
          backup.hidden=false;
          backup.onclick=()=>{try{exportStoredData();}catch(e){$("trainingBootStep").textContent=e.message;}};
          return;
        }
        if(guest){guest.hidden=false;guest.onclick=()=>window.TrainingVault.newGuest();}
      }
    }
  };
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start,{once:true});
  else start();
}
