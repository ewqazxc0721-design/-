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

  const rail = await page.locator("#dayTabs").boundingBox();
  await touch("Start", await center(day(1)));
  await touch("Move", {x:rail.x + rail.width - 2, y:rail.y + rail.height/2});
  await page.waitForSelector('[data-plan-tab="6"].preview');
  await touch("End");
  await layout();
  assert.equal(await page.evaluate(() => activePlanDay),6);
  await day(6).press("Home");
  await layout();
  assert.equal(await page.evaluate(() => document.querySelector("#dayTabs").scrollLeft),0);
  await day(3).tap();
  await layout();
  const left = await page.locator("#dayTabs").evaluate(node => node.scrollLeft);
  await page.locator(".day-panel.active .check-btn").first().tap();
  await layout();
  assert.equal(await page.locator("#dayTabs").evaluate(node => node.scrollLeft), left);
  assert.equal(await page.locator(".day-panel.active .check-btn").first().getAttribute("aria-pressed"),"true");
  await page.locator(".day-panel.active .te-record-open").first().click();
  await page.waitForSelector(".te-sheet");
  await shot("sets");
  await page.locator(".te-close").click();
  await page.reload();
  await ready();
  await layout();
  assert.equal(await page.evaluate(() => activePlanDay),3);

  for(const width of [320,360,390,430,600,768,1100]){
    await page.setViewportSize({width,height:844});
    for(const i of [0,3,6,1]){
      await page.evaluate(i => setActivePlanDay(i),i);
      await layout();
    }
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
  for(const name of ["plan","record","history","tools"]){
    await tab(name).click();
    const missed = await page.evaluate(() => Array.from(document.querySelectorAll("button:not(.tab,.day-tab)"))
      .filter(b => b.getClientRects().length && (parseFloat(getComputedStyle(b).borderRadius)<8 ||
        !getComputedStyle(b).backgroundImage.includes("gradient")))
      .map(b=>b.outerHTML.slice(0,100)));
    assert.deepEqual(missed,[]);
  }
  assert.deepEqual(errors,[]);
  await context.close();
  console.log("Passed navigation touch, edge drag, cancellation, keyboard, reload, 7 widths, reduced motion, buttons, timer, coach, calendar and set editor.");
}

(async () => {
  const chrome = "C:/Program Files/Google/Chrome/Application/chrome.exe";
  const browser = await chromium.launch({headless:true, ...(fs.existsSync(chrome) ? {executablePath:chrome} : {})});
  try{ await run(browser); }finally{ await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
