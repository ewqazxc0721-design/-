// Run against an isolated localhost copy, with no access to user storage or cloud services.
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("../skills/gstack/node_modules/playwright");
const base = "http://127.0.0.1:8765/";
const output = process.argv[2];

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
  const midday = new Date();
  midday.setHours(12,0,0,0);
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
  for(const name of ["record", "history", "tools", "plan"]){
    await tab(name).tap();
    assert.equal(await page.locator(".section.active").getAttribute("id"), name);
    await layout();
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

  // A captured drag keeps the last in-bar target even if the finger drifts
  // sideways after leaving the bar. Re-entry resumes normal tracking.
  const dragOutside = async (root, from, to, target, dy, {cancel=false, reenter}={}) => {
    const start = await center(from), end = await center(to);
    await touch("Start", start);
    await touch("Move", end);
    assert.ok(await target.evaluate(b=>b.classList.contains("preview")));
    await touch("Move",{x:end.x,y:end.y+dy});
    await touch("Move",{x:start.x,y:end.y+dy});
    assert.ok(await target.evaluate(b=>b.classList.contains("preview")));
    if(reenter) await touch("Move",await center(reenter));
    await touch(cancel?"Cancel":"End");
    await layout();
    const selected = cancel ? from : reenter || target;
    assert.equal(await selected.getAttribute("aria-current"),"page");
    assert.equal(await page.locator(root+" .preview").count(),0);
  };
  await dragOutside(".tabs",tab("plan"),tab("history"),tab("history"),-150);
  assert.equal(await page.locator(".section.active").getAttribute("id"),"history");
  await dragOutside(".tabs",tab("history"),tab("plan"),tab("plan"),39);
  await dragOutside(".tabs",tab("plan"),tab("tools"),tab("tools"),-135,{reenter:tab("record")});
  assert.equal(await page.locator(".section.active").getAttribute("id"),"record");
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
  // per button width. A tap on the new first/last day leaves it in place.
  await day(2).tap();
  await layout();
  const panStart=await center(day(3));
  await touch("Start", panStart);
  await touch("Move",{x:panStart.x-slot*1.15,y:panStart.y});
  await touch("End");
  await layout();
  assert.deepEqual(await visibleDays(),[1,2,3,4]);
  assert.equal(await page.evaluate(()=>activePlanDay),2);
  const middle=await dayPositions();
  for(const i of [4,1,2,3,4]){
    await day(i).tap();
    assert.deepEqual(await dayPositions(),middle);
    assert.equal(await page.evaluate(()=>activePlanDay),i);
  }
  await day(4).press("ArrowRight");
  await layout();
  assert.deepEqual(await visibleDays(),[2,3,4,5]);
  await day(5).press("End");
  await layout();
  assert.equal(await page.evaluate(()=>activePlanDay),6);

  await day(6).press("Home");
  await layout();
  assert.equal(await page.evaluate(() => document.querySelector("#dayTabs").scrollLeft),0);
  await day(3).tap();
  await layout();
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
  assert.equal(keys.length,18);
  assert.deepEqual([...new Set([...front,...rear])].sort(),keys.slice().sort());
  for(const key of keys){
    const item = map.locator('.te-muscle-list [data-muscle="'+key+'"]');
    await item.evaluate(e=>e.click());
    assert.equal(await item.getAttribute("aria-pressed"),"true");
    assert.equal(await map.locator('.te-body [aria-pressed="true"]').getAttribute("data-muscle"),key);
    assert.equal(await map.locator(".te-trace b").textContent(),await item.locator("span").first().textContent());
  }
  await map.locator('.te-muscle-list [data-muscle="chest"]').evaluate(e=>e.click());
  await map.locator('.te-body [data-muscle="abs"] path').first().tap();
  assert.equal(await map.locator('.te-trace b').textContent(),"腹直肌");
  assert.ok(await map.locator('.te-trace button').count()>0);
  await map.locator('.te-body [data-muscle="chest"]').press("Enter");
  assert.equal(await map.locator('.te-trace b').textContent(),"胸部");
  await map.locator('[data-te="plan-mode"][data-value="actual"]').tap();
  assert.ok(await buttons.first().innerText().then(text=>text.includes("主 / ")));

  for(const width of [320,360,390,430,599,600,768,1100]){
    await page.setViewportSize({width,height:844});
    for(const i of [0,3,6,1]){
      await page.evaluate(i => setActivePlanDay(i),i);
      await layout();
      const days=await visibleDays();
      assert.equal(days.length,width<600?4:7,JSON.stringify({width,days}));
      assert.ok(days.includes(i));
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
  assert.equal(await page.locator(".calendar-cell.selected").getAttribute("aria-pressed"),"true");
  await page.locator('[data-te="history-mode"][data-value="stats"]').click();
  assert.ok(await page.locator("#te-statistics").isVisible());
  const stats = page.locator("#te-statistics");
  await stats.locator('.te-muscle-list [data-muscle="gluteal"]').evaluate(b=>b.click());
  assert.equal(await stats.locator('.te-body [aria-pressed="true"]').getAttribute("data-muscle"),"gluteal");
  assert.equal(await stats.locator('.te-trace b').textContent(),"臀部");
  for(const name of ["plan","record","history","tools"]){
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
    for(const i of [3,0,2,0,3,1,2,3,0,3,0,3,0,2,1,0,3]){
      const {x,y}=await center(day(first+i));
      await page.touchscreen.tap(x,y);
      assert.equal(await page.evaluate(()=>activePlanDay),first+i);
      assert.deepEqual(await dayPositions(),initial);
    }
  }

  await layout();
  assert.deepEqual(errors,[]);
  await context.close();
  console.log("Passed 18 muscle groups, stats, front/back selection, touch, rapid taps in simulated iOS mode, Sunday to Monday drag, off-bar release, re-entry, vertical scrolling, cancellation, keyboard, reload, 8 widths, reduced motion, buttons, timer, coach, calendar and set editor.");
}

(async () => {
  const chrome = "C:/Program Files/Google/Chrome/Application/chrome.exe";
  const browser = await chromium.launch({headless:true, ...(fs.existsSync(chrome) ? {executablePath:chrome} : {})});
  try{ await run(browser); }finally{ await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
