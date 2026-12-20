const PAGE_BG_KEY = "gain-page-bg-data";
const PLAN_TEMPLATE_KEY = "gain-plan-template";
const EXERCISE_LIBRARY_FILE = "训练动作库/actions.json";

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
  const seen = new Set();
  return list
    .map((item) => normalizePlanItemText(item))
    .filter(Boolean)
    .filter((item) => {
      if(seen.has(item)) return false;
      seen.add(item);
      return true;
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
        ?{previousItems:normalizePlanItemsList(value.previousItems),rowOrigins:value.rowOrigins.slice()}:{}),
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

function applyPlanDayOverride(day,override){
  return {
    ...day,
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
    const progress = progressItems.find(entry => entry?.planCheckKey === key)
      || progressItems.find(entry => entry?.snapshotItemText === item);
    const chip = done ? "" : renderPlanProgressChip(card && !card.simple ? {targetAmount:card.goal,completedAmount:card.actual,unit:"组"} : progress);
    const target = escapeHtml(item).replace(/(\d+\s*(?:组|轮)\s*(?:[,，]?\s*目标|[xX×*])?\s*(?:每侧|每组|每边)?\s*\d+(?:\.\d+)?(?:\s*[-–—~～至/]\s*\d+)*(?:次|个|下|秒|分钟)?)/g,'<strong>$1</strong>');
    return `
      <div class="day-row guide-clickable ${done ? "done" : ""} ${hit ? "search-hit" : ""} ${guideActive ? "guide-active" : ""}" data-guide-open="${dayIndex}" data-guide-item="${escapeHtml(item)}" data-guide-day="${escapeHtml(d.day)}">
        <div class="day-item${chip ? ' has-progress' : ''}">${target}</div>
        ${chip}
        <button class="btn-outline te-record-open" type="button" data-te="open-plan" data-day="${dayIndex}" data-text="${escapeHtml(item)}" data-item="${key}"${index}>记录组数</button>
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
      <h2>${escapeHtml(d.day)}${showName?` <span class="day-template-name">· ${escapeHtml(templateName)}</span>`:""}</h2>
      <div class="badge">${escapeHtml(d.focus)}</div>
      ${tempNotice}
      <div style="margin-top:12px">${itemsHtml}</div>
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
  let pendingAction;

  tabs.innerHTML = renderPlanTabs(days, activeDay);
  function showDay(){
    const day = days[activeDay];
    container.innerHTML = renderPlanDay(day, activeDay, {
      activeDay, checks, openSession,
      progressItems:getPlanDayProgressItems(day, activeDay, week, logs)
    });
    for(const button of tabs.querySelectorAll("[data-plan-tab]")){
      const selected = Number(button.dataset.planTab) === activeDay;
      button.classList.toggle("active", selected);
      button.tabIndex = selected ? 0 : -1;
      if(selected) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    }
  }
  showDay();
  const handleClick = event => {
    const tab = event.target.closest("[data-plan-tab]");
    if(tab && tabs.contains(tab)){
      activeDay = Number(tab.dataset.planTab);
      const strip = tabs.querySelector(".day-strip");
      const first = Number(strip.style.getPropertyValue("--day-start"));
      strip.style.setProperty("--day-start", dayWindowStart(first, 4, activeDay, days.length));
      localStorage.setItem(ACTIVE_PLAN_DAY_KEY, String(activeDay));
      pendingAction = null;
      $("trainingStartupStatus").hidden = true;
      showDay();
      return;
    }
    const button = event.target.closest("button");
    const row = event.target.closest("[data-guide-open]");
    if(!row && !button) return;
    const target = button || row;
    const dataKeys = ["check", "item", "tab", "dayComplete",
      "startTrainingSession", "continueTrainingSession", "finishTrainingSession",
      "discardTrainingSession", "clearTempPlan"];
    // Match data attributes without relying on a DOM node that the app will replace.
    const dataKey = dataKeys.find(key => target.dataset[key] !== undefined);
    let selector;
    if(dataKey){
      const attr = dataKey.replace(/[A-Z]/g, letter => "-" + letter.toLowerCase());
      selector = `[data-${attr}="${CSS.escape(target.dataset[dataKey])}"]`;
    }else if(target.id){
      selector = "#" + CSS.escape(target.id);
    }else if(row){
      const item = row.querySelector("[data-check]").dataset.check;
      selector = `[data-check="${CSS.escape(item)}"]`;
    }
    if(!selector) return;
    pendingAction = { selector, guideItem:row?.dataset.guideItem, openGuide:target === row };
    event.preventDefault();
    event.stopImmediatePropagation();
    $("trainingStartupStatus").hidden = false;
  };
  document.addEventListener("click", handleClick, true);
  window.TrainingPlanPreview = {
    getActiveDay:() => activeDay,
    finish(){
      document.removeEventListener("click", handleClick, true);
      delete window.TrainingPlanPreview;
      $("trainingStartupStatus").hidden = true;
      document.body.removeAttribute("data-training-starting");
      if(!pendingAction) return;
      const { selector, guideItem, openGuide } = pendingAction;
      const target = document.querySelector(selector);
      const row = target?.closest("[data-guide-open]");
      if(guideItem !== undefined && row?.dataset.guideItem !== guideItem) return;
      (openGuide ? row : target)?.click();
    }
  };
}

// Keep the first visit independent of the runtime bundle and the cloud login.
// A timeout only removes the cover. It never marks data as loaded.
function startTrainingBoot(){
  const cover=$("trainingBoot"),label=$("trainingBootStep");
  const key="gain-training-first-load-v1";
  if(!cover || !label)return;
  try{if(localStorage.getItem(key)==="1")return;}catch{}
  const start=Date.now(),reduce=window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
  let done=false;
  cover.hidden=false;
  const dismiss=()=>{cover.hidden=true;};
  const watchdog=setTimeout(dismiss,6500);
  return {
    step(text){if(!done && !cover.hidden)label.textContent=text;},
    finish(success=true){
      if(done)return;
      done=true;
      clearTimeout(watchdog);
      if(!success){dismiss();return;}
      try{localStorage.setItem(key,"1");}catch{}
      if(cover.hidden || reduce){dismiss();return;}
      setTimeout(()=>{
        cover.classList.add("leaving");
        setTimeout(dismiss,230);
      },Math.max(0,950-(Date.now()-start)));
    }
  };
}

async function loadTrainingRuntime(){
  const { scripts, styles } = JSON.parse($("trainingRuntimeAssets").textContent);
  window.TrainingBoot?.step("加载训练动作库");
  const libraryRequest = fetch(EXERCISE_LIBRARY_FILE, { cache:"no-cache" }).catch(() => null);
  function load(element, url){
    return new Promise((resolve, reject) => {
      element.onload = resolve;
      element.onerror = () => reject(new Error(`加载失败 ${url}`));
      document.head.appendChild(element);
    });
  }
  const stylesReady = styles.map(url => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = url;
    return load(link,url);
  });
  const scriptsReady = scripts.map(url => {
    const script = document.createElement("script");
    script.async = false;
    script.src = url;
    return load(script, url);
  });
  await Promise.all([...scriptsReady,...stylesReady]);
  await startTrainingApp(libraryRequest);
}

if(typeof window === "object" && document.body?.dataset?.trainingStarting !== undefined){
  window.TrainingBoot=startTrainingBoot();
  try{startTrainingPlanPreview();}catch(error){
    console.warn("训练预览暂不可用",error);
  }
  const start = () => {
    loadTrainingRuntime().catch(error => {
      window.TrainingBoot?.finish(false);
      console.error("训练应用加载失败", error);
      const status = $("trainingStartupStatus");
      status.textContent = "训练操作加载失败，请重新打开网页。";
      status.hidden = false;
    });
  };
  if(document.readyState === "loading"){
    document.addEventListener("DOMContentLoaded", start, { once:true });
  }else{
    start();
  }
}

