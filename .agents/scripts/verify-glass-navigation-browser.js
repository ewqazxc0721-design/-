// Run against an isolated localhost copy, with no access to user storage or cloud services.
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("../skills/gstack/node_modules/playwright");
const base = "http://127.0.0.1:8765/";
const output = process.argv[2];

// Run in the document containing the sheet. A clickable X can still have
// its focus ring and shadow cut off by the next white scrolling surface.
function inspectCloseButton(button) {
  const doc = button.ownerDocument;
  const head = button.closest(".te-sheet-head");
  const body = head.parentElement.querySelector(".te-sheet-body");
  const box = button.getBoundingClientRect();
  const x = box.left + box.width/2, y = box.top + box.height/2;
  const icon = button.querySelector("svg path");
  const ink = getComputedStyle(icon);
  const gap = body.getBoundingClientRect().top - box.bottom;
  const errors = [];
  if (box.width < 44 || box.height < 44) errors.push("small target");
  if (gap < 5 || !head.contains(doc.elementFromPoint(x,box.bottom+3))) errors.push("clipped ring");
  if (!icon.getClientRects().length || ink.visibility !== "visible" ||
      ["none","transparent","rgba(0, 0, 0, 0)","rgb(255, 255, 255)"].includes(ink.stroke)) errors.push("missing X");
  for (const [dx,dy] of [[0,0],[-19,0],[19,0],[0,-19],[0,19],[-13,-13],[13,-13],[-13,13],[13,13]]) {
    if (!button.contains(doc.elementFromPoint(x+dx,y+dy))) errors.push("miss at " + dx + "," + dy);
  }
  return { errors, x, y, gap };
}

async function run(browser){
  const context = await browser.newContext({
    viewport:{width:390,height:844}, isMobile:true, hasTouch:true, serviceWorkers:"block"
  });
  await context.route(/^https:/, route => route.abort());
  await context.addInitScript(() => {
    localStorage.setItem("supabase-auto-sync-enabled", "0");
    if(!localStorage.getItem("active-plan-day")) localStorage.setItem("active-plan-day", "1");
  });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  // Thursday check below must be on or before today in the week-to-date stats.
  const midday = new Date(2026,11,13,12);
  await page.clock.setFixedTime(midday);
  const ready = () => page.waitForSelector("body:not([data-training-starting]) .tabs.ready");
  const shot = async name => {
    if(!output) return;
    fs.mkdirSync(output, { recursive:true });
    await page.screenshot({path:path.join(output, name + ".png")});
  };
  const tab = name => page.locator('[data-tab="' + name + '"]');
  const day = i => page.locator('[data-plan-tab="' + i + '"]');
  const center = async loc => {
    const box = await loc.boundingBox();
    return {x:box.x + box.width/2, y:box.y + box.height/2};
  };
  const layout = async () => {
    await page.waitForFunction(() => Array.from(document.querySelectorAll("nav")).every(root => {
      if(!root.clientWidth) return true;
      const item = root.querySelector('[aria-current="page"]');
      const selected = root.querySelectorAll(".active");
      if(selected.length !== 1 || selected[0] !== item || root.classList.contains("tracking")) return false;
      const a = item.getBoundingClientRect(), b = root.querySelector("[data-lens]").getBoundingClientRect();
      const strip = root.querySelector(".day-strip");
      if(strip && strip.getAnimations().some(a=>a.playState==="running")) return false;
      const outer = root.getBoundingClientRect();
      return Math.abs(a.left-b.left)<1 && Math.abs(a.right-b.right)<1 &&
        b.left >= outer.left && b.right <= outer.right && Math.abs(a.top-b.top)<1;
    }));
    assert.ok(await page.evaluate(() => {
      const tabs = document.querySelector(".tabs").getBoundingClientRect();
      const coach = document.querySelector("#aiCoachAvatar").getBoundingClientRect();
      return tabs.left>0 && tabs.right<coach.left && coach.right<=innerWidth &&
        tabs.bottom<=innerHeight && Math.abs(tabs.bottom-coach.bottom)<1 &&
        document.documentElement.scrollWidth <= innerWidth;
    }));
  };
  const cdp = await context.newCDPSession(page);
  const touch = (type, point) => cdp.send("Input.dispatchTouchEvent", {
    type:"touch" + type, touchPoints:point ? [point] : []
  });
  await page.goto(base + "?smoke=1");
  await ready();
  await page.waitForFunction(() => !!window.TrainingTrackerTestEntry);
  await layout();
  const checks = await page.evaluate(() => TrainingTrackerTestEntry.runLiquidDockModuleChecks());
  assert.ok(Object.values(checks).every(Boolean), JSON.stringify(checks));
  await shot("plan");
  assert.deepEqual(await page.locator(".tabs .tab-label").allTextContents(),["计划","动作库","记录","工具"]);
  assert.equal(await page.locator("#record, #te-session-card, #te-saved-entries, #plan #exerciseLibraryBody").count(),0);
  for(const name of ["library", "history", "tools", "plan"]){
    await tab(name).tap();
    assert.equal(await page.locator(".section.active").getAttribute("id"), name);
    await layout();
    for(const top of [0,80,0]){
      await page.evaluate(y=>window.scrollTo({top:y,behavior:"instant"}),top);
      await page.waitForFunction(y=>{
        const edge=getComputedStyle(document.querySelector(".wrap"),"::after");
        const scrolled=window.scrollY>0;
        if(y&&document.documentElement.scrollHeight<=innerHeight)return !scrolled;
        return scrolled===!!y&&edge.content==="none"&&edge.backdropFilter==="none";
      },top);
    }
    await shot(name);
  }

  await touch("Start", await center(tab("plan")));
  await touch("Move", await center(tab("history")));
  await page.waitForSelector(".tabs.dragging [data-tab=history].preview");
  await touch("Cancel");
  await layout();
  assert.equal(await page.locator(".section.active").getAttribute("id"), "plan");
  const scroll = await page.evaluate(() => scrollY);
  await touch("Start", await center(tab("plan")));
  await touch("Move", await center(tab("tools")));
  await touch("End");
  await layout();
  assert.equal(await page.evaluate(() => scrollY),scroll);
  assert.equal(await page.locator(".section.active").getAttribute("id"), "tools");

  for(const opener of ['#tools [data-te="workout-settings"]', '#aiSettingsCollapseBtn',
    '#cloudSyncCollapseBtn', '#storageSettingsBtn', '#healthCollapseBtn']){
    const trigger = page.locator(opener);
    await trigger.evaluate(el => el.scrollIntoView({block:"center",behavior:"instant"}));
    await trigger.tap();
    const panel = page.locator("#te-overlay:not([hidden])");
    const close = panel.locator('.te-sheet-head [data-te="close"]');
    const start = await close.evaluate(inspectCloseButton);
    assert.deepEqual(start.errors, [], opener + " on open");
    await panel.locator(".te-sheet-body").evaluate(async el => {
      el.scrollTop = el.scrollHeight;
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    });
    const end = await close.evaluate(inspectCloseButton);
    assert.deepEqual(end,start,opener + " after scrolling");
    await close.tap();
    await panel.waitFor({state:"hidden"});
  }
  await page.evaluate(() => window.scrollTo({top:0,behavior:"instant"}));
  await page.locator("#counterAddBtn").tap();
  await page.locator("#counterAddBtn").tap();
  assert.equal(await page.locator("#counterValue").textContent(),"2");
  await page.locator("#timerPlus10Btn").tap();
  assert.equal(await page.locator("#timerDisplay").textContent(),"01:10");
  await page.locator("#timerMinus10Btn").tap();
  for(const [action, running] of [["Start",true],["Pause",false],["Start",true],["Reset",false]]){
    await page.locator("#timer" + action + "Btn").click();
    assert.equal(await page.evaluate(() => timerRunning), running);
  }
  await page.locator("#aiCoachAvatar").tap();
  await page.waitForSelector("#aiCoachPanelModal");
  await shot("coach");
  await page.locator("#closeAiCoachPanelBtn").click();
  await page.waitForSelector("#aiCoachPanelModal", {state:"hidden"});
  await tab("tools").press("Home");
  await layout();
  assert.equal(await page.locator(".section.active").getAttribute("id"),"plan");
  await page.evaluate(() => window.scrollTo(0,0));

  // Leaving vertically keeps the preview. Once captured, a drag can still
  // reverse, cross other targets and finish entirely outside the bar.
  const dragOutside = async (root, from, to, target, dy, {cancel=false, reenter, outside}={}) => {
    const start = await center(from), end = await center(to);
    const y = end.y + dy;
    await touch("Start", start);
    await touch("Move", end);
    assert.ok(await target.evaluate(b=>b.classList.contains("preview")));
    await touch("Move",{x:end.x,y});
    assert.ok(await target.evaluate(b=>b.classList.contains("preview")));
    for(const fraction of [.35,.8,0,1]){
      const x = start.x + (end.x-start.x)*fraction;
      await touch("Move",{x,y});
      const lens = await center(page.locator(root+" [data-lens]"));
      assert.ok(Math.abs(lens.x-x)<1.1, JSON.stringify({root,x,y,lens}));
    }
    if(outside) await touch("Move",{x:(await center(outside)).x,y});
    assert.ok(await (outside || target).evaluate(b=>b.classList.contains("preview")));
    if(reenter) await touch("Move",await center(reenter));
    await touch(cancel?"Cancel":"End");
    await layout();
    const selected = cancel ? from : reenter || outside || target;
    assert.equal(await selected.getAttribute("aria-current"),"page");
    assert.equal(await page.locator(root+" .preview").count(),0);
  };
  await dragOutside(".tabs",tab("plan"),tab("tools"),tab("tools"),-150,{outside:tab("history")});
  assert.equal(await page.locator(".section.active").getAttribute("id"),"history");
  const historyView = mode => page.locator('[data-te="history-mode"][data-value="'+mode+'"]');
  const logs=historyView("logs"), statistics=historyView("stats");
  const calendar=page.locator("#calendarGrid");
  const closeDay=async()=>{
    await page.waitForSelector("#calendarDayModal[open]");
    await page.locator("#closeCalendarDayBtn").click();
    await page.waitForSelector("#calendarDayModal",{state:"hidden"});
  };
  await page.locator("[data-calendar-date]").first().tap();
  await closeDay();
  const picked=await calendar.locator(".selected").getAttribute("data-calendar-date");
  await dragOutside("#history nav",logs,statistics,statistics,106);
  assert.ok(await page.locator("#te-statistics").isVisible());
  assert.ok(await calendar.isHidden());
  assert.equal(await page.locator("#te-saved-entries").count(),0);
  await page.locator("#te-range").selectOption("month");
  await shot("statistics");
  await dragOutside("#history nav",statistics,logs,logs,-90,{cancel:true});
  assert.equal(await statistics.getAttribute("aria-pressed"),"true");
  await dragOutside("#history nav",statistics,logs,logs,-90);
  assert.ok(await calendar.isVisible());
  assert.equal(await calendar.locator(".selected").getAttribute("data-calendar-date"),picked);
  await logs.press("ArrowRight");
  await layout();
  assert.equal(await page.locator("#te-range").inputValue(),"month");
  await page.locator("#te-range").selectOption("custom");
  // WebKit commits the start date when focus moves to the end field.
  const endDate=await page.locator("#te-to").elementHandle();
  await page.locator("#te-from").fill("2026-12-01");
  assert.ok(await endDate.evaluate(el=>el.isConnected),"Changing the first date must keep the second field mounted");
  await page.locator("#te-to").fill("2026-12-13");
  await logs.tap();
  await statistics.tap();
  assert.equal(await page.locator("#te-from").inputValue(),"2026-12-01");
  assert.equal(await page.locator("#te-to").inputValue(),"2026-12-13");
  assert.equal(await page.locator('#te-statistics [data-te="day"]').count(),13);
  await page.locator("#te-range").selectOption("week");
  await statistics.press("Home");
  await layout();
  assert.ok(await calendar.isVisible());
  await dragOutside(".tabs",tab("history"),tab("plan"),tab("plan"),39);
  await dragOutside(".tabs",tab("plan"),tab("tools"),tab("tools"),-135,{reenter:tab("library")});
  assert.equal(await page.locator(".section.active").getAttribute("id"),"library");
  await tab("plan").tap();
  await layout();
  await page.evaluate(()=>window.scrollTo(0,0));

  const rail = await page.locator("#dayTabs").boundingBox();
  const dayPositions = () => page.locator(".day-tab").evaluateAll(days=>days.map(d=>d.getBoundingClientRect().x));
  const visibleDays = () => page.locator(".day-tab").evaluateAll(days=>days.flatMap((b,i)=>{
    const r=b.getBoundingClientRect(), v=b.closest("nav").getBoundingClientRect();
    return r.left>=v.left-.1 && r.right<=v.right+.1 ? [i] : [];
  }));
  const start = await dayPositions();
  assert.deepEqual(await visibleDays(),[0,1,2,3]);
  const slot = start[1]-start[0];
  assert.ok(slot>80 && slot<85);
  const monday = await center(day(0)), right = await center(day(3));
  await day(0).tap();
  await layout();
  assert.deepEqual(await dayPositions(),start);
  await touch("Start", monday);
  await touch("Move", right);
  await page.waitForSelector('[data-plan-tab="6"].preview');
  await touch("End");
  await layout();
  assert.equal(await page.evaluate(() => activePlanDay),6);
  assert.deepEqual(await visibleDays(),[3,4,5,6]);
  await shot("sunday");
  // A single stroke crosses the week. Retracing the same stroke reverses
  // both moving parts and cancellation restores the original four days.
  const original = await dayPositions();
  const sunday = await center(day(6)), distance = sunday.x-monday.x;
  for(const offset of [0,-12,12]){
    await touch("Start",{x:sunday.x+offset,y:sunday.y});
    await page.waitForTimeout(310);
    for(const dx of [distance, distance*.35, distance*.9, distance]){
      await touch("Move",{x:sunday.x+offset-dx,y:sunday.y});
      const pos = await center(page.locator("#dayTabs [data-lens]"));
      assert.ok(Math.abs(pos.x - (sunday.x-dx)) < 1.1, JSON.stringify({offset,dx,pos}));
      const positions=await dayPositions();
      assert.ok(Math.abs(positions[0]-original[0]-dx)<1.1,"strip should track in reverse");
    }
    assert.equal(await day(0).evaluate(el=>el.classList.contains("preview")),true);
    assert.equal(await page.evaluate(()=>activePlanDay),6);
    await touch(offset===12?"End":"Cancel");
    await layout();
    assert.equal(await page.evaluate(()=>activePlanDay),offset===12?0:6);
    assert.deepEqual(await dayPositions(),offset===12?start:original);
  }
  await shot("monday");
  await dragOutside("#dayTabs",day(0),day(3),day(6),-150);
  assert.equal(await page.evaluate(()=>activePlanDay),6);
  assert.deepEqual(await visibleDays(),[3,4,5,6]);
  await dragOutside("#dayTabs",day(6),day(3),day(0),148,{cancel:true});
  assert.equal(await page.evaluate(()=>activePlanDay),6);
  assert.deepEqual(await visibleDays(),[3,4,5,6]);
  await dragOutside("#dayTabs",day(6),day(3),day(0),148);
  assert.equal(await page.evaluate(()=>activePlanDay),0);
  assert.deepEqual(await dayPositions(),start);
  // A vertical gesture that starts before horizontal activation is still a scroll.
  const passive = await center(day(2));
  await touch("Start",passive);
  await touch("Move",{x:passive.x,y:passive.y-58});
  await touch("Move",{x:passive.x,y:passive.y-115});
  await page.waitForFunction(()=>window.scrollY>0);
  await touch("End");
  await layout();
  assert.equal(await page.evaluate(()=>activePlanDay),0);
  await page.evaluate(()=>window.scrollTo(0,0));
  await layout();

  // A horizontal swipe on a non-selected label pans the strip, one slot
  // per button width. A tap on either middle slot leaves it in place.
  await day(2).tap();
  await layout();
  const panStart=await center(day(3));
  await touch("Start", panStart);
  await touch("Move",{x:panStart.x-slot*.35,y:panStart.y});
  await touch("Move",{x:panStart.x-slot*1.15,y:panStart.y-130});
  await touch("End");
  await layout();
  assert.deepEqual(await visibleDays(),[1,2,3,4]);
  assert.equal(await page.evaluate(()=>activePlanDay),2);
  const middle=await dayPositions();
  for(const i of [3,2,3,2]){
    await day(i).tap();
    assert.deepEqual(await dayPositions(),middle);
    assert.equal(await page.evaluate(()=>activePlanDay),i);
  }
  await day(4).tap();
  await layout();
  assert.deepEqual(await visibleDays(),[2,3,4,5]);
  await day(4).press("ArrowRight");
  await layout();
  assert.deepEqual(await visibleDays(),[3,4,5,6]);
  await day(5).press("End");
  await layout();
  assert.equal(await page.evaluate(()=>activePlanDay),6);

  // Thursday must reveal Wednesday from the right-hand window and
  // Friday from the left-hand window, moving exactly one slot each time.
  await day(3).tap();
  await layout();
  assert.deepEqual(await visibleDays(),[2,3,4,5]);
  assert.equal(await page.evaluate(()=>activePlanDay),3);
  await shot("thursday-from-sunday");
  await day(3).press("Home");
  await layout();
  assert.equal(await page.evaluate(() => document.querySelector("#dayTabs").scrollLeft),0);
  await day(3).tap();
  await layout();
  assert.deepEqual(await visibleDays(),[1,2,3,4]);
  assert.equal(await page.evaluate(()=>activePlanDay),3);
  await shot("thursday-from-monday");
  const still = await dayPositions();
  await page.locator(".day-panel.active .check-btn").first().tap();
  await layout();
  assert.deepEqual(await dayPositions(),still);
  assert.equal(await page.locator(".day-panel.active .check-btn").first().getAttribute("aria-pressed"),"true");
  await page.locator(".day-panel.active .te-record-open").first().click();
  await page.waitForSelector(".te-sheet");
  await shot("sets");
  await page.locator(".te-close").click();
  await page.reload();
  await ready();
  await layout();
  assert.equal(await page.evaluate(() => activePlanDay),3);

  const map = page.locator("#te-plan-map");
  await page.evaluate(()=>setActivePlanDay(2));
  await map.locator(".te-map-layout").evaluate(e=>e.scrollIntoView({block:"center",behavior:"instant"}));
  await shot("muscles-front");
  const diagramKeys = () => map.locator(".te-body [data-muscle]").evaluateAll(items=>items.map(e=>e.dataset.muscle));
  const front = await diagramKeys();
  await map.locator('[data-te="flip"]').tap();
  const rear = await diagramKeys();
  await shot("muscles-back");
  const buttons = map.locator(".te-muscle-list button");
  const keys = await buttons.evaluateAll(items=>items.map(e=>e.dataset.muscle));
  assert.deepEqual(keys.slice().sort(),["abs","deltoids","gluteal","lower-back","obliques","trapezius"]);
  assert.equal(await map.locator('[data-muscle="chest"]').count(),0);
  assert.ok(!(await map.textContent()).includes("未涉及"));
  assert.deepEqual([...new Set([...front,...rear])].sort(),keys.slice().sort());
  for(const key of keys){
    const item = map.locator('.te-muscle-list [data-muscle="'+key+'"]');
    await item.evaluate(e=>e.click());
    assert.equal(await item.getAttribute("aria-pressed"),"true");
    assert.equal(await map.locator('.te-body [aria-pressed="true"]').getAttribute("data-muscle"),key);
    assert.equal(await map.locator(".te-trace b").textContent(),await item.locator("span").first().textContent());
  }
  await map.locator('.te-muscle-list [data-muscle="obliques"]').evaluate(e=>e.click());
  await map.locator('.te-body [data-muscle="abs"] path').first().tap();
  assert.equal(await map.locator('.te-trace b').textContent(),"腹直肌");
  assert.ok(await map.locator('.te-trace button').count()>0);
  await map.locator('.te-body [data-muscle="obliques"]').press("Enter");
  assert.equal(await map.locator('.te-trace b').textContent(),"腹斜肌");
  await page.evaluate(()=>setActivePlanDay(0));
  assert.equal(await map.locator(".te-trace b").count(),0);
  await page.evaluate(()=>setActivePlanDay(6)); // weekly review reminders are not exercises
  assert.equal(await map.locator("[data-muscle]").count(),0);
  assert.ok(await map.locator(".te-empty").isVisible());
  await page.evaluate(()=>setActivePlanDay(2));
  const planMode=map.locator('[data-value="plan"]'),actualMode=map.locator('[data-value="actual"]');
  await page.locator('#planMapNav').evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));
  await dragOutside('#planMapNav',planMode,actualMode,actualMode,70,{cancel:true});
  await dragOutside('#planMapNav',planMode,actualMode,actualMode,70);
  assert.ok(await map.locator(".te-empty").isVisible());
  await actualMode.press("ArrowLeft");
  await layout();
  assert.equal(await planMode.getAttribute("aria-pressed"),"true");
  await map.locator('[data-te="plan-mode"][data-value="actual"]').tap();
  assert.ok(await map.locator(".te-empty").isVisible());
  assert.equal(await map.locator("[data-muscle]").count(),0);

  // Exercise all 18 regions in the isolated page without writing any logs.
  // Then narrow the same map to a single exercise and a legacy record.
  const fixture = async kind => page.evaluate(kind=>{
    const library=getExerciseLibrary, logs=getDailyLogs;
    const date=getDateForPlanDayInCurrentWeek(getPlanDays()[activePlanDay].day,activePlanDay);
    const action={exerciseKey:"test-only",displayName:"测试动作",
      primaryMuscles:kind==="all"?Object.keys(TrainingCore.REGIONS):["chest"],secondaryMuscles:kind==="all"?[]:["triceps"]};
    const sets=[{id:"test-set",status:"completed",phase:"work"}];
    const log=kind==="legacy"?{planProgressItems:[{itemId:"one",exerciseKey:action.exerciseKey,completedAmount:1}]}:
      {exerciseEntries:[{id:"entry",exerciseKey:action.exerciseKey,sets}]};
    try{
      getExerciseLibrary=()=>[action];
      getDailyLogs=()=>({[date]:log});
      TrainingEnhancements.refreshPlan();
    }finally{
      getExerciseLibrary=library;
      getDailyLogs=logs;
    }
  },kind);
  await fixture("all");
  assert.equal(await buttons.count(),18);
  const allFront=await diagramKeys();
  await map.locator('[data-te="flip"]').evaluate(b=>b.click());
  assert.equal(new Set([...allFront,...await diagramKeys()]).size,18);
  await map.locator('.te-muscle-list [data-muscle="gluteal"]').evaluate(b=>b.click());
  await fixture("subset");
  assert.deepEqual(await buttons.evaluateAll(items=>items.map(b=>b.dataset.muscle)),["chest","triceps"]);
  assert.equal(await map.locator(".te-trace b").count(),0);
  assert.deepEqual(await buttons.evaluateAll(bs=>bs.map(b=>b.lastElementChild.textContent)),["1主","1辅"]);
  await fixture("legacy");
  assert.equal(await buttons.count(),2);
  assert.equal(await buttons.first().locator("span").last().textContent(),"组数未详");
  await map.locator('[data-te="plan-mode"][data-value="plan"]').evaluate(b=>b.click());


  // The list must fit whole rows, including their outline and focus ring.
  const planState=()=>page.evaluate(()=>({activePlanDay,checks:getPlanChecks(),items:getPlanDays()[activePlanDay].items}));
  const beforeLibrary=await planState();
  await tab("library").tap();
  const library=page.locator("#library.active #exerciseLibraryList");
  const count=await page.evaluate(()=>getExerciseLibrary().length);
  assert.ok(count>=100);
  const checkRows=async expected=>{
    const result=await library.evaluate(list=>{
      const bounds=list.getBoundingClientRect();
      const items=[...list.querySelectorAll(".exercise-library-entry")];
      const rows=items.map(b=>b.getBoundingClientRect()).filter(r=>r.bottom>bounds.top && r.top<bounds.bottom);
      return {
        count:items.length, visible:rows.length,
        edges:rows.every(r=>r.left>=bounds.left+3 && r.right<=bounds.right-3 &&
          r.top>=bounds.top+3 && r.bottom<=bounds.bottom-3),
        text:items.every(b=>b.scrollWidth<=b.clientWidth+1 && b.scrollHeight<=b.clientHeight+1)
      };
    });
    assert.deepEqual(result,{count,visible:expected,edges:true,text:true});
  };
  for(const width of [320,390,430,600,1100]){
    await page.setViewportSize({width,height:844});
    assert.ok(await page.evaluate(()=>{
      const centered=(button,selector)=>{
        const a=button.getBoundingClientRect(),b=button.querySelector(selector).getBoundingClientRect();
        return Math.abs(a.x+a.width/2-b.x-b.width/2)<.6 && Math.abs(a.y+a.height/2-b.y-b.height/2)<.6;
      };
      return centered(document.querySelector("#reloadExerciseLibraryBtn"),"svg") &&
        [...document.querySelectorAll(".tabs .tab")].every(t=>centered(t,".tab-content")&&t.scrollWidth<=t.clientWidth+1);
    }),"centered library controls at "+width);
    await library.evaluate(list=>list.scrollTop=0);
    await checkRows(width<600?6:7);
    await library.evaluate(list=>list.scrollTop=list.scrollHeight);
    await checkRows(width<600?6:7);
  }
  await page.setViewportSize({width:390,height:844});
  await library.evaluate(list=>{list.closest(".card").scrollIntoView({block:"start",behavior:"instant"});list.scrollTop=0;});
  const originalButton=await library.locator("button").first().elementHandle();
  await originalButton.tap();
  await page.locator("#closePlanGuideModalBtn").click();
  assert.equal(await originalButton.getAttribute("aria-pressed"),"true");
  assert.ok(await originalButton.evaluate(b=>b.isConnected));
  await shot("library");
  await library.evaluate(list=>list.scrollTop=list.scrollHeight);
  const savedTop=await library.evaluate(list=>list.scrollTop);
  await library.locator("button").last().click();
  await page.locator("#closePlanGuideModalBtn").click();
  assert.equal(await library.evaluate(list=>list.scrollTop),savedTop);
  await page.locator("#exerciseLibrarySearch").fill("俯卧撑");
  const matches=await library.locator("button").count();
  assert.ok(matches>0 && matches<count);
  await page.locator("#exerciseLibrarySearch").fill("");
  await page.locator("#te-library-muscle").selectOption("chest");
  assert.ok(await library.locator("button").count()<count);
  await page.locator("#te-library-muscle").selectOption("");
  assert.equal(await library.locator("button").count(),count);
  await tab("plan").tap();
  assert.deepEqual(await planState(),beforeLibrary);
  await page.evaluate(()=>window.scrollTo(0,0));

  for(const width of [320,360,390,430,599,600,768,1100]){
    await page.setViewportSize({width,height:844});
    for(const i of [0,3,6,1]){
      await page.evaluate(i => setActivePlanDay(i),i);
      await layout();
      const days=await visibleDays();
      assert.equal(days.length,width<600?4:7,JSON.stringify({width,days}));
      assert.ok(days.includes(i));
      assert.ok(days.includes(Math.max(0,i-1)) && days.includes(Math.min(6,i+1)));
    }
    assert.ok(await page.evaluate(()=>{
      const diagram=document.querySelector("#te-plan-map .te-body");
      const list=document.querySelector("#te-plan-map .te-muscle-list");
      const rail=document.querySelector("#dayTabs");
      return rail.scrollWidth===rail.clientWidth && diagram.clientWidth>list.clientWidth &&
        [...list.children,...rail.querySelectorAll("button")].every(b=>b.scrollWidth<=b.clientWidth+1) &&
        [...document.querySelectorAll("nav, [data-lens], .ai-coach-avatar, button")].every(b=>!getComputedStyle(b).backgroundImage.includes("gradient"));
    }), "muscle and day layout at "+width);
    if(width===1100){
      await page.evaluate(() => scrollTo(0,0));
      await shot("desktop");
    }
  }
  await day(6).click();
  await layout();
  await page.setViewportSize({width:320,height:844});
  await layout();
  assert.equal(await page.evaluate(() => activePlanDay),6);
  await page.emulateMedia({reducedMotion:"reduce"});
  await tab("history").click();
  await layout();
  assert.equal(await page.locator(".tab-indicator").evaluate(el=>getComputedStyle(el).transitionDuration),"0s");
  await page.locator("[data-calendar-date]").first().click();
  await closeDay();
  assert.equal(await page.locator(".calendar-cell.selected").getAttribute("aria-pressed"),"true");
  await page.locator('[data-te="history-mode"][data-value="stats"]').click();
  assert.ok(await page.locator("#te-statistics").isVisible());
  const stats = page.locator("#te-statistics");
  const statsKeys = await page.evaluate(()=>{
    const s=TrainingCore.stats(getDailyLogs(),getExerciseLibrary(),TrainingCore.range("week"));
    return Object.keys(s.muscles).filter(k=>s.muscles[k].rows.length).sort();
  });
  const statsButtons=stats.locator(".te-muscle-list button");
  assert.deepEqual(await statsButtons.evaluateAll(bs=>bs.map(b=>b.dataset.muscle).sort()),statsKeys);
  assert.ok(statsKeys.length>0 && statsKeys.length<18);
  await statsButtons.first().evaluate(b=>b.click());
  assert.equal(await stats.locator('.te-body [aria-pressed="true"]').getAttribute("data-muscle"),await statsButtons.first().getAttribute("data-muscle"));
  assert.equal(await stats.locator('.te-trace b').textContent(),await statsButtons.first().locator("span").first().textContent());
  await page.locator("#te-range").selectOption("lastWeek");
  assert.equal(await stats.locator("[data-muscle],.te-trace b").count(),0);
  await page.locator("#te-range").selectOption("week");
  assert.equal(await statsButtons.count(),statsKeys.length);
  for(const name of ["plan","library","history","tools"]){
    await tab(name).click();
    const missed = await page.evaluate(() => Array.from(document.querySelectorAll("button:not(.tab,.day-tab)"))
      .filter(b => b.getClientRects().length && (parseFloat(getComputedStyle(b).borderRadius)<8 ||
        getComputedStyle(b).backgroundImage !== "none"))
      .map(b=>b.outerHTML.slice(0,100)));
    assert.deepEqual(missed,[]);
  }
  // Exercise the iOS-only initial day selection in the same mobile context.
  await page.setViewportSize({width:390,height:844});
  await page.emulateMedia({reducedMotion:"no-preference"});
  await page.addInitScript(()=>{
    Object.defineProperty(navigator,"userAgent",{get:()=>"Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)"});
    const supports=CSS.supports.bind(CSS);
    CSS.supports=(...args)=>args[0].includes("-webkit-touch-callout") || supports(...args);
  });
  await page.goto(base + "?smoke=1&ios-test=1");
  await ready();
  await tab("plan").tap();
  await page.evaluate(()=>window.scrollTo(0,0));
  await layout();
  assert.equal(await page.evaluate(()=>isIosDayDockMode()),true);
  for(const first of [0,3]){
    await page.evaluate(first=>setActivePlanDay(first?6:0),first);
    await layout();
    const initial = await dayPositions();
    assert.deepEqual(await visibleDays(),[first,first+1,first+2,first+3]);
    for(const i of [2,1,2,1,2,1,2,1,2,1,2,1]){
      const {x,y}=await center(day(first+i));
      await page.touchscreen.tap(x,y);
      assert.equal(await page.evaluate(()=>activePlanDay),first+i);
      assert.deepEqual(await dayPositions(),initial);
    }
  }

  for(const i of [3,2,1,0,1,2,3,4,5,6,5,4,3]){
    await day(i).tap();
    await layout();
    const visible=await visibleDays();
    assert.ok(visible.includes(Math.max(0,i-1)) && visible.includes(Math.min(6,i+1)));
    assert.equal(await page.evaluate(()=>activePlanDay),i);
  }
  assert.deepEqual(errors,[]);
  await context.close();
  console.log("Passed history dock touch, cancellation, filter and calendar state, adjacent weekdays, full exercise rows, filtered muscle views, empty ranges, 18 supported regions, stats, front/back selection, touch, rapid taps in simulated iOS mode, Sunday to Monday drag, off-bar tracking, reversal, release, re-entry, vertical scrolling, cancellation, keyboard, reload, 8 widths, reduced motion, buttons, timer, coach, calendar and set editor.");
}

(async () => {
  const chrome = "C:/Program Files/Google/Chrome/Application/chrome.exe";
  const browser = await chromium.launch({headless:true, ...(fs.existsSync(chrome) ? {executablePath:chrome} : {})});
  try{ await run(browser); }finally{ await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
