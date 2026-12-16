const PAGE_BG_KEY = "gain-page-bg-data";
const PLAN_TEMPLATE_KEY = "gain-plan-template";
const EXERCISE_LIBRARY_FILE = "训练动作库/actions.json";

const TEMP_DAILY_PLAN_OVERRIDES_KEY = "gain-temp-daily-plan-overrides";

const DAILY_LOGS_KEY = "gain-daily-logs";

const PLAN_CHECKS_KEY = "gain-plan-checks";

const ACTIVE_PLAN_DAY_KEY = "active-plan-day";

const TRAINING_SESSION_KEY = "gain-training-session";

const DEFAULT_PLAN_TEMPLATE = {
  version: 2,
  meta: {
    weekLabel: "2026.6.1-2026.6.7",
    weekStart: "2026-06-01",
    weekEnd: "2026-06-07",
    goal: "囚徒健身增肌优化版"
  },
  days: [
    {
      day: "周一",
      focus: "上肢A：俯卧撑主进阶 + 引体向上 + 肩中束",
      items: [
        "热身：肩绕环1分钟 + 肩胛俯卧撑2组 x 12次 + 弹力绳面拉1组 x 20次",
        "俯卧撑主进阶：标准俯卧撑或窄距俯卧撑4组 x 8-15次；选择能全程标准完成的难度",
        "下斜俯卧撑2组 x 8-12次；胸部发力，身体保持一条直线",
        "肩胛引体/沉肩悬垂2组 x 6-8次",
        "引体向上4组，目标6/5/5/4；达不到时不加离心，改用弹力绳下拉补足感觉",
        "弹力绳划船或单臂哑铃划船3组 x 12-18次",
        "侧平举3组 x 18-25次；2.5kg或弹力绳，顶峰停1秒，不耸肩",
        "死虫2组 x 每侧10-12次"
      ],
      protein: "训练后1份蛋白粉。固定加餐：500ml牛奶 + 2-4片面包；晚饭主食至少多半碗。"
    },
    {
      day: "周二",
      focus: "下肢A：深蹲主进阶 + 髋铰链 + 举腿",
      items: [
        "热身：徒手深蹲2组 x 15次 + 髋部环绕1分钟 + 踝关节活动1分钟",
        "深蹲主进阶：标准深蹲或窄距深蹲3组 x 15-25次；动作干净，膝盖跟脚尖方向一致",
        "辅助单腿半深蹲3组 x 每侧5-8次；扶墙/门框，慢下，不追求极限深度",
        "哑铃罗马尼亚硬拉3组 x 12-15次；下放3秒，拉伸腘绳肌",
        "臀桥或短桥3组 x 15-25次",
        "悬垂屈膝举腿3组 x 6-10次；握力不足改仰卧举腿3组 x 10-15次",
        "哑铃提踵3组 x 18-25次"
      ],
      protein: "训练后1份蛋白粉。腿部日主食要吃足，晚饭多半碗到一碗饭。"
    },
    {
      day: "周三",
      focus: "恢复日：肩髋活动度 + 轻核心 + 增重执行",
      items: [
        "散步15-25分钟；不做高强度有氧",
        "胸小肌/胸大肌拉伸2组 x 30秒",
        "背阔肌拉伸2组 x 每侧30秒",
        "髋屈肌拉伸2组 x 每侧30秒",
        "鸟狗3组 x 每侧10次",
        "侧桥2组 x 每侧25-35秒",
        "弹力绳侧平举2组 x 每侧20次；非常轻，只找肩外侧感觉",
        "记录前3天平均体重；若低于55.0kg，晚饭后加250ml牛奶"
      ],
      protein: "恢复日不强制蛋白粉，但固定加餐不能省。今天重点是吃够、睡够。"
    },
    {
      day: "周四",
      focus: "上肢B：引体向上主进阶 + 背阔宽度 + 胸部补强",
      items: [
        "热身：肩胛引体2组 x 6-8次 + 弹力绳面拉1组 x 20次",
        "引体向上主进阶5组，目标6/5/5/4/3；总次数目标23次，每组休息2-3分钟",
        "离心引体向上1-2组 x 2次；每次慢下4-5秒，只在肘肩状态好时做",
        "弹力绳高位下拉3组 x 15-20次；肩先下沉，再拉肘",
        "单臂哑铃划船3组 x 每侧12-18次；顶峰停1秒，下放3秒",
        "下斜俯卧撑或标准俯卧撑3组 x 8-12次；胸部发力，不做到力竭",
        "俯身反向飞鸟2组 x 15-20次",
        "弹力绳面拉2组 x 15-20次",
        "哑铃弯举2组 x 10-15次",
        "悬垂抓握2组 x 20-40秒"
      ],
      protein: "训练后1份蛋白粉。今天背部训练量较大，下午加餐照常，晚饭保证肉蛋奶。"
    },
    {
      day: "周五",
      focus: "下肢B：单腿深蹲进阶 + 桥系列 + 中段",
      items: [
        "热身：徒手深蹲2组 x 15次 + 臀桥1组 x 20次 + 髋部环绕1分钟",
        "单腿深蹲主进阶：辅助单腿深蹲到箱/椅3组 x 每侧5-8次；慢下，保持膝盖稳定",
        "保加利亚分腿蹲2组 x 每侧8-12次；如腿部疲劳高则取消",
        "哑铃罗马尼亚硬拉2-3组 x 12-15次",
        "直桥预备/桌桥3组 x 8-12次；无腰痛才做，有不适改臀桥",
        "悬垂屈膝举腿3组 x 6-10次",
        "反向卷腹2组 x 12-15次",
        "哑铃提踵3组 x 20-25次"
      ],
      protein: "训练后1份蛋白粉。下肢日不要少吃碳水，睡前饿就加250ml牛奶。"
    },
    {
      day: "周六",
      focus: "可选轻泵感：肩中束 + 手臂 + 背部轻量",
      items: [
        "如果身体疲劳、关节不适或学习压力大：今天直接休息，只散步15-20分钟",
        "标准俯卧撑2组 x 10-15次；只做轻泵感，不力竭",
        "弹力绳划船2组 x 18-25次；顶峰夹背1秒",
        "侧平举3组 x 20-30次；2.5kg或弹力绳，动作慢",
        "过顶哑铃臂屈伸2组 x 12-15次",
        "锤式弯举2组 x 12-15次",
        "短平板支撑2组 x 30-45秒",
        "全身拉伸5-8分钟"
      ],
      protein: "如果训练则训练后1份蛋白粉；如果休息则不强制蛋白粉，但固定加餐照常。"
    },
    {
      day: "周日",
      focus: "完全休息 + 周反馈记录",
      items: [
        "散步15-20分钟",
        "胸、背、髋、肩轻拉伸8-10分钟",
        "记录本周7天空腹平均体重",
        "记录俯卧撑主进阶的最佳组次数和总次数",
        "记录引体向上最高一组次数和总次数",
        "记录肩、肘、腰、膝是否有不适",
        "拍同角度正面半身照一张",
        "多吃，多睡"
      ],
      protein: "不强制蛋白粉；固定加餐照常。若7天平均体重低于55.1kg，下周每天额外加250ml牛奶。"
    }
  ]
};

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
    return {day:names[i],weekday:i+1,moduleId:module.id,moduleName:module.name,moduleType:module.type,focus:module.focus||module.name||'',items:module.items||[],protein:module.protein||''};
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

function isActivePlanOverride(value){
  return !!value && !value.deletedAt && (!value.weekStart || value.weekStart===getCurrentWeekRange().start);
}

function normalizeTempDailyPlanOverrides(raw = {}){
  const source = raw && typeof raw === "object" ? raw : {};
  const normalized = {};
  Object.entries(source).forEach(([key, value]) => {
    const dayIndex = Number(key);
    if(!Number.isInteger(dayIndex) || dayIndex < 0 || dayIndex > 6 || !value || typeof value !== "object") return;
    const items = normalizePlanItemsList(value.items || value.adjustedItems);
    if(!Array.isArray(value.items) && !Array.isArray(value.adjustedItems) && !value.deletedAt) return;
    normalized[String(dayIndex)] = {
      moduleId:String(value.moduleId||""),moduleName:String(value.moduleName||""),moduleType:String(value.moduleType||""),
      day: String(value.day || value.dayName || "").trim(),
      weekday: Number(value.weekday) || dayIndex + 1,
      focus: String(value.focus || "").trim(),
      items,
      protein: String(value.protein || "").trim(),
      source: String(value.source || "ai_daily_adjust"),
      message: String(value.message || "").trim(),
      createdAt: value.createdAt || new Date().toISOString(),
      updatedAt: value.updatedAt || value.createdAt || "",
      weekStart: value.weekStart || (value.createdAt ? getCurrentWeekRange(new Date(value.createdAt)).start : getCurrentWeekRange().start),
      deletedAt: value.deletedAt || ""
    };
  });
  return normalized;
}

function getTempDailyPlanOverrides(){
  return normalizeTempDailyPlanOverrides(safeJsonParse((window.TrainingRecordStorage || localStorage).getItem(TEMP_DAILY_PLAN_OVERRIDES_KEY) || "{}", {}));
}

function getPlanDays(){
  const template = getPlanTemplate();
  const overrides = getTempDailyPlanOverrides();
  return template.days.map((day, index) => {
    const override = overrides[String(index)];
    if(!isActivePlanOverride(override)) return day;
    return {
      ...day,
      ...override,
      day: override.day || day.day,
      weekday: override.weekday || day.weekday,
      focus: override.source==="coach_week_order" ? override.focus : override.focus || day.focus,
      protein: override.source==="coach_week_order" ? override.protein : override.protein || day.protein,
      isTemporary: true,
      baseItems: day.items || [],
      baseFocus: day.focus || "",
      temporaryMessage: override.message || ""
    };
  });
}

function getPlanChecks(){
  return safeJsonParse((window.TrainingRecordStorage || localStorage).getItem(PLAN_CHECKS_KEY), {}) || {};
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
  return safeJsonParse((window.TrainingRecordStorage || localStorage).getItem(DAILY_LOGS_KEY), {}) || {};
}

function getPlanDayProgressItems(day, index, week, logs){
  const log = logs[week.dates[inferPlanWeekday(day, index) - 1]];
  const items = log?.planProgressItems;
  return Array.isArray(items) ? items.map(p=>({...p,actualGroups:window.TrainingCore?.planGroups?.(log,p)||[]})) : [];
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
  const itemsHtml = d.items.map((item, itemIndex) => {
    const key = `d${dayIndex}_i${itemIndex}`;
    const done = !!checks[key];
    const hit = guideQuery && doesGuideMatchQuery(item, guideQuery);
    const guideActive = guideItem && item === guideItem && d.day === guideDay;
    const progress = progressItems.find(entry => entry?.planCheckKey === key)
      || progressItems.find(entry => entry?.snapshotItemText === item);
    const chip = renderPlanProgressChip(progress);
    const parts = progress?.actualGroups||[];
    const actual = parts.filter(g=>g.actual).map(g=>`<span class="plan-actual">已做 ${parts.length>1?escapeHtml(g.name)+' ':''}${g.actual}组 · ${escapeHtml(g.detail)}</span>`).join('');
    const target = escapeHtml(item).replace(/(\d+\s*(?:组|轮)\s*(?:[,，]?\s*目标|[xX×*])?\s*(?:每侧|每组|每边)?\s*\d+(?:\.\d+)?(?:\s*[-–—~～至/]\s*\d+)*(?:次|个|下|秒|分钟)?)/g,'<strong>$1</strong>');
    return `
      <div class="day-row guide-clickable ${done ? "done" : ""} ${hit ? "search-hit" : ""} ${guideActive ? "guide-active" : ""}" data-guide-open="${dayIndex}" data-guide-item="${escapeHtml(item)}" data-guide-day="${escapeHtml(d.day)}">
        <div class="day-item${chip ? ' has-progress' : ''}">${target}${actual}</div>
        ${chip}
        <button class="btn-outline te-record-open" type="button" data-te="open-plan" data-day="${dayIndex}" data-text="${escapeHtml(item)}" data-item="${key}">记录组数</button>
        <button class="check-btn ${done ? "done" : ""}" data-check="${key}" aria-label="完成打卡" aria-pressed="${done}">${done ? "✓" : ""}</button>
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
      <h2>${escapeHtml(d.day)}</h2>
      <div class="badge">${escapeHtml(d.focus)}</div>
      ${tempNotice}
      <div style="margin-top:12px">${itemsHtml}</div>
      <div class="greenbox"><b>蛋白粉安排：</b>${escapeHtml(d.protein || "暂无")}</div>
      <div class="plan-actions">
        ${trainingSessionButtons}
        <button class="btn-outline" data-day-complete="${dayIndex}">一键完成今天</button>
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

async function loadTrainingRuntime(){
  const { scripts, styles } = JSON.parse($("trainingRuntimeAssets").textContent);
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
  startTrainingPlanPreview();
  const start = () => {
    loadTrainingRuntime().catch(error => {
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

