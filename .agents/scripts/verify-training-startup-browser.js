const assert = require("node:assert/strict");
const { chromium } = require("../skills/gstack/node_modules/playwright");

const base = "http://127.0.0.1:8765/";

async function verifyLayout(browser){
  for(const width of [320,360,390,430,600,1024]){
    const context = await browser.newContext({viewport:{width,height:844},isMobile:true,hasTouch:true,serviceWorkers:"block"});
    let release;
    const gate = new Promise(resolve => { release = resolve; });
    try {
      await context.addInitScript(()=>{
        localStorage.setItem("supabase-auto-sync-enabled","0");
        localStorage.setItem("active-plan-day","3");
        window.shifts = [];
        new PerformanceObserver(list => list.getEntries().forEach(e=>{
          if(!e.hadRecentInput) window.shifts.push(e.value);
        })).observe({type:"layout-shift",buffered:true});
      });
      await context.route(/\/(?:training-app\.js|[^/]+\.css)\?/,async route=>{await gate;await route.continue();});
      if(width===390)await context.addInitScript(()=>Object.defineProperty(navigator,"standalone",{value:true}));
      const page = await context.newPage();
      await page.goto(base,{waitUntil:"domcontentloaded"});
      const boxes = () => page.evaluate(()=>["#weeklyScheduleCard","#dayTabs",".day-panel.active .day-row",".day-panel.active .check-btn",".day-panel.active .te-record-open",".tabs"].flatMap(sel=>{
        const {x,y,width,height}=document.querySelector(sel).getBoundingClientRect();
        return [x,y,width,height];
      }));
      await page.waitForTimeout(180);
      const titleOffset=()=>page.evaluate(()=>Math.max(...[...document.querySelectorAll("#plan .collapsible-card-head")].map(row=>{
        const middle=el=>{const r=el.getBoundingClientRect();return r.y+r.height/2;};
        return Math.abs(middle(row.querySelector("h2"))-middle(row.querySelector("button")));
      })));
      const before = await boxes();
      assert.ok(await titleOffset()<=1, "Misaligned initial heading at "+width);
      release();
      await page.waitForSelector("body:not([data-training-starting]) .tabs.ready");
      await page.waitForTimeout(200);
      const after = await boxes();
      assert.ok(await titleOffset()<=1, "Misaligned interactive heading at "+width);
      const shift = await page.evaluate(()=>window.shifts.reduce((a,b)=>a+b,0));
      const drift = Math.max(...before.map((v,i)=>Math.abs(after[i]-v)));
      console.log({width,drift,shift});
      assert.ok(drift<=1 && shift<0.01, JSON.stringify({width,before,after,shift}));
      if(width===390){
        for(const tab of ["library","history","tools","plan"]){
          await page.locator('[data-tab="'+tab+'"]').tap();
          for(const y of [0,6,46,0]){
            await page.evaluate(y=>window.scrollTo(0,y),y);
            await page.waitForFunction(({tab,y})=>{
              const panel=document.querySelector(".section.active");
              const first=[...panel.children].find(el=>el.offsetHeight);
              const edge=getComputedStyle(document.querySelector(".wrap"),"::after");
              const target=Math.min(y,Math.max(0,document.documentElement.scrollHeight-innerHeight));
              return panel.id===tab && Math.abs(scrollY-target)<1 &&
                Math.abs(first.getBoundingClientRect().top-(24-scrollY))<0.5 &&
                edge.content==="none" && edge.backdropFilter==="none" &&
                getComputedStyle(first).backdropFilter==="none";
            },{tab,y},{timeout:3000});
          }
        }
      }
    }finally{release();await context.close();}
  }
}

async function verifyPreview(browser){
  const context = await browser.newContext({ serviceWorkers:"block" });
  try{
    await context.addInitScript(() => {
      const days = Array.from({ length:7 }, (_, index) => ({
        day:["周一","周二","周三","周四","周五","周六","周日"][index],
        focus:`保存的计划 ${index}`,
        items:["俯卧撑 3组 x 12次"],
        protein:""
      }));
      localStorage.setItem("gain-plan-template", JSON.stringify({ days }));
      localStorage.setItem("gain-temp-daily-plan-overrides", JSON.stringify({
        3:{ weekday:4, items:["平板支撑 2组 x 45秒"], focus:"本周的周四调整",source:"visual_plan_editor",message:"网页内编辑" }
      }));
      localStorage.setItem("gain-plan-checks", JSON.stringify({ d0_i0:true }));
      localStorage.setItem("active-plan-day","0");
      localStorage.setItem("supabase-auto-sync-enabled","0");
    });
    let releaseRuntime;
    const runtimeGate = new Promise(resolve => { releaseRuntime = resolve; });
    await context.route("**/training-app.js?*", async route => {
      await runtimeGate;
      await route.continue();
    });
    const page = await context.newPage();
    const errors = [];
    const paths = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("request", request => paths.push(decodeURIComponent(new URL(request.url()).pathname)));
    try{
      await page.goto(base, { waitUntil:"domcontentloaded" });
      assert.match(await page.locator(".day-panel.active").textContent(), /保存的计划 0/);
      assert.equal(await page.locator(".day-panel.active .check-btn").textContent(), "✓");
      await page.locator('[data-plan-tab="3"]').click();
      assert.match(await page.locator(".day-panel.active").textContent(), /本周的周四调整/);
      assert.doesNotMatch(await page.locator(".day-panel.active").textContent(),/网页内编辑|正在使用本周单日调整/);
      assert.equal(await page.locator('[data-clear-temp-plan="3"]').count(),1);
      await page.locator(".day-panel.active .check-btn").click();
      assert.equal(await page.locator("#trainingStartupStatus").isVisible(), true);
      assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("gain-plan-checks")).d3_i0), undefined);
    }finally{
      releaseRuntime();
    }
    await page.waitForSelector("body:not([data-training-starting])");
    assert.equal(await page.locator(".day-panel.active .check-btn").textContent(), "✓");
    assert.doesNotMatch(await page.locator(".day-panel.active").textContent(),/网页内编辑|正在使用本周单日调整/);
    assert.equal(await page.evaluate(() => activePlanDay), 3);
    assert.equal(await page.evaluate(() => {
      const date = getDateForPlanDayInCurrentWeek("周四", 3);
      return getDailyLogs()[date].exerciseEntries.flatMap(entry => TrainingCore.activeSets(entry)).length;
    }), 2);
    assert.ok(!paths.some(path => path.includes("media-manifest.json") || path.includes("/gifs/")));
    await page.locator('[data-tab="library"]').click();
    const count=await page.evaluate(()=>getExerciseLibrary().length);
    assert.ok(count>=100);
    assert.equal(await page.locator("#library.active .exercise-library-entry").count(),count);
    await page.locator('[data-exercise-key="opengym-3211"]').click();
    await page.waitForFunction(() => document.querySelector(".exercise-media-animation")?.naturalWidth > 0);
    assert.equal(paths.filter(path => path.includes("media-manifest.json")).length, 1);
    assert.deepEqual(errors, []);
  }finally{
    await context.close();
  }
}

async function verifyQueuedNavigation(browser){
  const context = await browser.newContext({ serviceWorkers:"block", hasTouch:true, isMobile:true, viewport:{width:390,height:844} });
  try{
    await context.addInitScript(() => localStorage.setItem("supabase-auto-sync-enabled","0"));
    let release;
    const gate = new Promise(resolve => { release = resolve; });
    await context.route("**/training-app.js?*", async route => {
      await gate;
      await route.continue();
    });
    const page = await context.newPage();
    try{
      await page.goto(base, {waitUntil:"domcontentloaded"});
      await page.locator('[data-tab="tools"]').tap();
      assert.ok(await page.locator("#trainingStartupStatus").isVisible());
    }finally{
      release();
    }
    await page.waitForSelector("body:not([data-training-starting]) #tools.active");
    assert.equal(await page.locator(".tabs .active").getAttribute("data-tab"), "tools");
    await page.locator("#counterAddBtn").tap();
    assert.equal(await page.locator("#counterValue").textContent(), "1");
  }finally{ await context.close(); }
}

async function verifyOffline(browser){
  const context = await browser.newContext();
  try{
    await context.addInitScript(() => localStorage.setItem("supabase-auto-sync-enabled","0"));
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(base);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await context.setOffline(true);
    for(const entry of ["","index.html","index-liquid-glass-functional.html"]){
      await page.goto(base + entry);
      await page.waitForSelector("body:not([data-training-starting])");
      const count=await page.evaluate(() => getExerciseLibrary().length);
      assert.ok(count>=100);
      assert.ok(await page.locator(".day-panel.active .day-row").count());
      await page.locator('[data-tab="library"]').click();
      assert.equal(await page.locator("#library.active .exercise-library-entry").count(),count);
      assert.equal(await page.locator('#plan #exerciseLibraryBody').count(),0);
      await page.locator('[data-tab="tools"]').click();
      assert.ok(await page.locator("#tools.active").isVisible());
      await page.locator('[data-tab="plan"]').click();
      assert.ok(await page.locator("#dayTabs.ready").isVisible());
    }
    assert.deepEqual(errors, []);
  }finally{
    await context.close();
  }
}

(async () => {
  const browser = await chromium.launch({
    headless:true,
    executablePath:"C:/Program Files/Google/Chrome/Application/chrome.exe"
  });
  try{
    await verifyLayout(browser);
    await verifyPreview(browser);
    await verifyQueuedNavigation(browser);
    await verifyOffline(browser);
    console.log("Passed local plan preview, queued check and navigation, lazy media and offline entry pages.");
  }finally{
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
