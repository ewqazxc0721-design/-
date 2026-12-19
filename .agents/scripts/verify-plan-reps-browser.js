"use strict";
// Run against an isolated local server, with model responses stubbed.
const {chromium,webkit,devices}=require("../skills/gstack/node_modules/playwright");
const assert=require("node:assert/strict");
const base="http://127.0.0.1:8765/";

async function verify(browser){
  const page=await browser.newPage({...devices["iPhone 13"],deviceScaleFactor:1,serviceWorkers:"block"});
  const requests=[],errors=[];
  page.setDefaultTimeout(6000);
  page.on("pageerror",e=>errors.push(e.message));
  await page.route("**/*",r=>{
    const req=r.request(),url=new URL(req.url());
    if(url.origin===new URL(base).origin)return r.continue();
    if(url.host!=="api.deepseek.com")return r.abort();
    const messages=req.postDataJSON().messages;
    requests.push(messages);
    const content='收到。';
    return r.fulfill({json:{choices:[{message:{content}}]}});
  });
  await page.addInitScript(()=>{
    localStorage.setItem("supabase-auto-sync-enabled","0");
    localStorage.setItem("gain-ai-settings",JSON.stringify({apiKey:"test-only"}));
  });
  await page.clock.setFixedTime(new Date(2026,11,15,12));
  page.on('dialog',dialog=>dialog.accept());
  await page.goto(base);
  const ready=()=>page.waitForSelector("body:not([data-training-starting]) .tabs.ready");
  await ready();
  await page.evaluate(()=>{
    const template=getPlanTemplate();delete template.modules;delete template.schedule;
    template.days[0].items=['俯卧撑 2组 × 8-12次；动作放慢','深蹲 2组 × 8-12次 + 平板支撑 2组 × 30秒','引体向上4组，目标6/5/5/4'];
    setPlanTemplate(template);setActivePlanDay(0);switchTab('plan',false);
    if(document.querySelector('#planTemplateCollapseBtn').getAttribute('aria-expanded')!=='true')document.querySelector('#planTemplateCollapseBtn').click();
  });
  const fill=(selector,value)=>page.locator(selector).fill(value);
  const click=selector=>page.locator(selector).first().click();
  await fill('[data-sets="0"]','3');
  await fill('[data-reps="0"]','12');
  await fill('[data-reps="2"]','45');
  assert.equal(await page.inputValue('[data-reps="3"]'),'6/5/5/4');
  await click('#savePlanDayBtn');
  const items=await page.evaluate(()=>getPlanDays()[0].items);
  assert.match(items[0],/3组 × 12次；动作放慢/);
  assert.match(items[1],/8-12次/);
  assert.match(items[2],/2组 × 45秒/);
  await page.reload();await ready();
  await page.evaluate(()=>{setActivePlanDay(0);switchTab('plan',false);});
  const openDetails=()=>click('[data-te="wo-details"]');
  const back=()=>click('[data-te="wo-back"].btn');
  const record=async()=>{await click('[data-item="d0_i0"]');await openDetails();};
  await record();
  const values=()=>page.locator('[data-wo-row]').evaluateAll(inputs=>inputs.map(input=>input.value));
  assert.deepEqual(await values(),['12','12','12']);
  await fill('[data-wo-row="1"][data-wo-field="0"]','10');
  await fill('[data-wo-row="2"][data-wo-field="0"]','8');
  await back();
  for(let i=0;i<3;i++)await click('#te-overlay [data-step="1"]');
  await page.waitForSelector('#te-overlay',{state:'hidden'});
  const checkPlanCard=async()=>{
    const card=page.locator('.day-panel.active .day-row').first();
    assert.equal(await card.locator('.check-btn').getAttribute('aria-pressed'),'true');
    assert.equal(await card.locator('.day-item').textContent(),'俯卧撑 3组 × 12次；动作放慢');
    assert.equal(await card.locator('.plan-progress-chip').count(),0);
    assert.equal(await card.locator('[data-te="wo-log"]').getAttribute('aria-expanded'),'false');
    assert.equal(await page.locator('#planContainer .plan-actual').count(),0);
    assert.doesNotMatch(await page.locator('.day-panel.active').textContent(),/已做|共\d+次/);
  };
  await checkPlanCard();
  await record();
  assert.deepEqual(await values(),['12','10','8']);
  await fill('[data-wo-row="1"][data-wo-field="0"]','9');await back();
  await click('[data-te="save-quick-groups"]');
  await checkPlanCard();
  await click('[data-item="d0_i1"][data-workout-card="1"]');await openDetails();
  assert.deepEqual(await values(),['','']);
  await fill('[data-wo-row="0"][data-wo-field="0"]','11');await back();
  await fill('[data-quick-count="0"]','2');
  await click('[data-te="save-quick-groups"]');
  await click('[data-item="d0_i2"][data-workout-card="2"]');await openDetails();
  assert.deepEqual(await values(),['45','45']);await back();
  await fill('[data-quick-count="0"]','1');
  await click('[data-te="save-quick-groups"]');
  await click('[data-day-complete="0"]');
  await checkPlanCard();
  const summary=()=>page.evaluate(()=>CoachRuntime.insights().week.byExercise);
  const details=await summary();
  assert.deepEqual(details.map(d=>d.setReps||d.setSeconds),[[12,9,8],[11,null],[45,45],[6,5,5,4]]);
  assert.equal(details[0].reps,29);
  assert.equal(details[1].reps,11);
  assert.equal(details[2].seconds,90);
  const daily=await page.evaluate(()=>getDailyLogs()['2026-12-14'].aiDailySummary.text);
  assert.match(daily,/共29次/);
  await click('#aiCoachAvatar');
  await page.locator('#coachHints').getByText('本周复盘').click();
  await page.waitForFunction(()=>!document.getElementById("sendCharacterChatBtn").disabled);
  const sent=JSON.stringify(requests.at(-1)||[]).replace(/\\n|\s|\\"/g,'');
  for(const field of ['setReps:[12,9,8]','reps:29','setReps:[11,null]','setSeconds:[45,45]','setReps:[6,5,5,4]']){
    assert.ok(sent.includes(field),'Missing '+field+' in review request');
  }
  await page.reload();await ready();
  await page.evaluate(()=>{setActivePlanDay(0);switchTab('plan',false);});
  await checkPlanCard();
  await click('[data-check="d0_i0"]');
  assert.equal((await summary()).length,3);
  assert.deepEqual(errors,[]);
  console.log('PASS plan amounts, per-set edit, reload, auto completion, daily log, actual weekly request and undo');
}
(async()=>{
  for(const engine of [chromium,webkit]){
    const browser=await engine.launch(engine===chromium?{executablePath:"C:/Program Files/Google/Chrome/Application/chrome.exe"}:{});
    try{await verify(browser);}finally{await browser.close();}
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
