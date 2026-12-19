"use strict";
// Run only against an isolated localhost profile with synthetic records.
const {chromium,webkit,devices}=require("playwright");
const assert=require("node:assert/strict");
const base="http://127.0.0.1:8765/";
const output=process.argv[2];

async function verify(browser,width){
  const page=await browser.newPage({...devices["iPhone 13"],viewport:{width,height:width===320?670:844},deviceScaleFactor:1,serviceWorkers:"block"});
  const errors=[],alerts=[];
  page.on("pageerror",err=>errors.push(err.message));
  page.on("dialog",async d=>{alerts.push(d.message());await d.accept();});
  page.setDefaultTimeout(6500);
  await page.route("**/*",r=>new URL(r.request().url()).origin===new URL(base).origin?r.continue():r.abort());
  await page.addInitScript(()=>localStorage.setItem("supabase-auto-sync-enabled","0"));
  await page.clock.setFixedTime(new Date(2026,11,16,12));
  const click=sel=>page.locator(sel).click();
  const shot=async name=>{
    if(!output)return;
    await page.evaluate(()=>Promise.all(document.querySelector('.tabs').getAnimations({subtree:true}).map(a=>a.finished.catch(()=>{}))));
    await page.screenshot({path:output+"/"+browser.browserType().name()+"-"+width+"-"+name+".png"});
  };
  const ready=()=>page.waitForSelector("body:not([data-training-starting]) .tabs.ready");
  const dialog=async id=>{
    const box=page.locator("dialog[open]");
    assert.equal(await box.count(),1);
    assert.equal(await box.getAttribute("id"),id);
    const result=await box.evaluate(el=>{
      const btn=el.querySelector("[data-record-close]"),scroll=el.querySelector(".record-scroll");
      const a=btn.getBoundingClientRect(),b=btn.querySelector("path").getBoundingClientRect();
      const r=el.getBoundingClientRect();
      return {dx:Math.abs(a.x+a.width/2-b.x-b.width/2),dy:Math.abs(a.y+a.height/2-b.y-b.height/2),
        overflow:scroll.scrollWidth-scroll.clientWidth,within:r.top>=0&&r.left>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1};
    });
    assert.ok(result.dx<1&&result.dy<1&&result.overflow<=1&&result.within,JSON.stringify(result));
  };
  const logs=()=>page.evaluate(()=>getDailyLogs());
  try{
    await page.goto(base);await ready();
    assert.deepEqual(await page.locator('.tabs .tab-label').allTextContents(),['计划','动作库','记录','工具']);
    await click('[data-tab="library"]');
    await page.fill('#exerciseLibrarySearch','俯卧撑');
    assert.ok(await page.locator('#library .exercise-library-entry').count()>0);
    await shot('library');
    await click('[data-tab="history"]');
    assert.equal(await page.locator('#record,#te-session-card,#te-saved-entries,#aiNaturalLogInput,#aiWeeklySummaryDraftCard').count(),0);
    assert.equal(await page.locator('#historyList').isVisible(),false);
    assert.equal(await page.locator('#calendarGrid + #calendarDetail').count(),0);
    await page.waitForFunction(()=>{
      const lens=document.querySelector('.tabs [data-lens]').getBoundingClientRect();
      const tab=document.querySelector('.tabs .tab.active').getBoundingClientRect();
      return Math.abs(lens.x+lens.width/2-tab.x-tab.width/2)<1;
    });
    await shot('record');
    const before=await logs();
    await click('[data-calendar-date="2026-12-14"]');
    await dialog('calendarDayModal');
    assert.ok(await page.locator("#calendarDetail .calendar-progress-list").isVisible());
    await shot("day");
    await click('#closeCalendarDayBtn');
    assert.deepEqual(await logs(),before);
    await click('[data-calendar-date="2026-12-14"]');
    await page.fill('#calendarNoteInput','周一备注');
    await page.evaluate(()=>renderHistory());
    assert.equal(await page.inputValue('#calendarNoteInput'),'周一备注');
    await click('#saveCalendarDetailBtn');
    assert.equal((await logs())['2026-12-14'].note,'周一备注');
    await click('[data-calendar-date="2026-12-15"]');
    assert.equal(await page.inputValue('#calendarNoteInput'),'');
    await page.keyboard.press('Escape');
    await page.waitForSelector('dialog[open]',{state:'hidden'});
    await click('[data-calendar-date="2026-12-14"]');
    assert.equal(await page.inputValue('#calendarNoteInput'),'周一备注');
    await click('#closeCalendarDayBtn');
    await click('#openWeeklyFeedbackBtn');
    await dialog('weeklyFeedbackModal');
    await shot("feedback");
    await page.fill('#weekLabel','反馈测试周');
    await page.fill('#weight1','51.2');
    await page.fill('#weight2','53.4');
    assert.match(await page.innerText('#autoAvg'),/52\.3/);
    await page.fill('#notes','测试周记录 <b>保留原文</b>');
    await click('#closeWeeklyFeedbackBtn');
    await click('#openWeeklyFeedbackBtn');
    assert.equal(await page.inputValue('#weekLabel'),'反馈测试周');
    await click('#saveBtn');
    await page.waitForSelector('dialog[open]',{state:'hidden'});
    assert.ok(alerts.some(t=>t.includes("已保存本周")));
    await page.reload();await ready();
    await click('[data-tab="history"]');
    await click('#weeklyHistoryCollapseBtn');
    await click('#historyList [data-load]');
    await dialog('historyRecordModal');
    const text=await page.innerText('#historyRecordModalContent');
    assert.ok(text.includes('反馈测试周')&&text.includes('<b>保留原文</b>')&&!text.includes('周总结草稿'));
    await shot('week');
    await click('#loadHistoryToFormBtn');
    await dialog('weeklyFeedbackModal');
    assert.equal(await page.inputValue('#weight2'),'53.4');
    await click('#closeWeeklyFeedbackBtn');
    await click('#weeklyHistoryCollapseBtn');
    assert.equal(await page.locator('#historyList').isVisible(),false);
    await click('#historyNav [data-value="stats"]');
    assert.ok(await page.locator('#te-statistics').isVisible());
    assert.deepEqual(errors,[]);
    console.log("PASS",browser.browserType().name(),width,"navigation, calendar preview and save, feedback, saved week, reopen and load");
  }finally{await page.close();}
}
(async()=>{
  for(const engine of [chromium,webkit]){
    const browser=await engine.launch();
    try{for(const width of [390,320,800])await verify(browser,width);}finally{await browser.close();}
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
