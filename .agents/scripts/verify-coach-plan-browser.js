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
    const prompt=messages.at(-1).content;
    const content=prompt.includes("plan_select")?JSON.stringify({exerciseKeys:["invalid","db-fly"]}):
      prompt.includes("daily_adjust")?JSON.stringify({adjustedItems:[prompt.includes("测试无效")?"不存在的动作 2组 × 10次":"侧平举 2组 × 10次"]}):"收到。";
    return r.fulfill({json:{choices:[{message:{content}}]}});
  });
  await page.addInitScript(()=>{
    localStorage.setItem("supabase-auto-sync-enabled","0");
    localStorage.setItem("gain-ai-settings",JSON.stringify({apiKey:"test-only"}));
  });
  await page.clock.setFixedTime(new Date(2026,11,15,12));
  const open=async()=>{
    await page.waitForSelector("body:not([data-training-starting]) .tabs.ready");
    await page.locator("#aiCoachAvatar").click();
  };
  const ask=async t=>{
    await page.fill("#characterChatInput",t);
    await page.locator("#sendCharacterChatBtn").click();
    await page.waitForFunction(()=>!document.getElementById("sendCharacterChatBtn").disabled);
    return page.evaluate(()=>getCharacterChatHistory().at(-1).content);
  };
  const state=()=>page.evaluate(()=>({items:getPlanDays().map(d=>d.items),logs:getDailyLogs(),checks:getPlanChecks(),template:getPlanTemplate()}));
  await page.goto(base);
  await open();
  const original=await state();
  const choice=page.locator("[data-plan-choice]");
  assert.match(await ask("今天追加两组飞鸟，一组15"),/2组 × 15次/);
  assert.deepEqual(await state(),original);
  assert.deepEqual((await choice.allTextContents()).sort(),["俯身反向飞鸟","哑铃飞鸟"].sort());
  await choice.filter({hasText:"哑铃飞鸟"}).click();
  const added=await state();
  assert.equal(added.items[1].at(-1),"哑铃飞鸟 2组 × 15次");
  assert.equal(added.items[1].length,original.items[1].length+1);
  assert.deepEqual(added.logs["2026-12-15"].exerciseEntries,original.logs["2026-12-15"].exerciseEntries);
  assert.equal(added.logs["2026-12-15"].planProgressItems.at(-1).completedAmount,0);
  assert.deepEqual(added.checks,original.checks);
  assert.deepEqual(added.template,original.template);
  assert.match(await page.locator("#coachFocus").textContent(),new RegExp("/ "+added.items[1].length+" 项"));
  assert.match(await ask("把今天的哑铃飞鸟改成3组，每组12次"),/已将/);
  assert.equal((await state()).items[1].at(-1),"哑铃飞鸟 3组 × 12次");
  await page.locator('[data-cp="undo-plan"]').click();
  assert.deepEqual((await state()).items,added.items);
  assert.match(await ask("把今天的哑铃飞鸟换成锤式弯举"),/已将/);
  assert.equal((await state()).items[1].at(-1),"锤式弯举 2组 × 15次");
  assert.match(await ask("删除今天的锤式弯举"),/已移除/);
  assert.deepEqual((await state()).items,original.items);
  assert.match(await ask("明天新增平板支撑2组，每组30秒"),/已添加/);
  assert.equal((await state()).items[2].at(-1),"平板支撑 2组 × 30秒");
  await page.evaluate(()=>setCustomExerciseLibraryActions([{exerciseKey:"local-test",displayName:"自建划船",aliases:["自建拉背"],primaryMuscles:["back"],equipment:["band"]}]));
  assert.match(await ask("今天追加自建拉背3组，每组10次"),/自建划船/);
  assert.equal(requests.length,0);
  await ask("你知道动作库里的哪些拉背动作？");
  const keys=await page.evaluate(()=>getExerciseLibrary().map(a=>a.exerciseKey));
  assert.ok(keys.includes("local-test")&&keys.length>100);
  const system=requests.at(-1)[0].content;
  assert.ok(keys.every(key=>system.includes('"'+key+'"')));
  assert.ok(system.includes("自建拉背"));
  const before=await state();
  await ask("给今天的计划加一个练胸的动作，3组，每组12次");
  assert.deepEqual(await choice.allTextContents(),["哑铃飞鸟"]);
  assert.deepEqual(await state(),before);
  await choice.click();
  assert.equal((await state()).items[1].at(-1),"哑铃飞鸟 3组 × 12次");
  await page.reload();await open();
  assert.equal((await state()).items[1].at(-1),"哑铃飞鸟 3组 × 12次");
  await ask("今天做了三组哑铃飞鸟，12、12、12");
  const completed=await state();
  const last=completed.items[1].length-1;
  assert.equal(completed.checks["d1_i"+last],true);
  assert.match(await ask("删除今天的哑铃飞鸟"),/已完成/);
  assert.deepEqual(await state(),completed);
  await ask("今天添加哑铃弯举2组，每组10次");
  const final=await state();
  assert.deepEqual(final.logs["2026-12-15"].exerciseEntries,completed.logs["2026-12-15"].exerciseEntries);
  assert.equal(final.checks["d1_i"+last],true);
  assert.ok(!final.checks["d1_i"+(last+1)]);
  assert.deepEqual(final.template,original.template);
  assert.match(await ask("直接调整今天的训练计划，测试无效动作"),/未修改/);
  assert.deepEqual(await state(),final);
  assert.match(await ask("直接调整今天的训练计划，今天只有15分钟"),/已调整计划/);
  const adjusted=await state();
  assert.deepEqual(adjusted.items[1],["哑铃飞鸟 3组 × 12次","侧平举 2组 × 10次"]);
  assert.equal(adjusted.checks.d1_i0,true);
  assert.deepEqual(adjusted.logs["2026-12-15"].exerciseEntries[0].sets,completed.logs["2026-12-15"].exerciseEntries[0].sets);
  await ask("撤销上次计划修改");
  assert.deepEqual((await state()).items,final.items);
  assert.deepEqual(errors,[]);
  console.log("PASS",keys.length,"actions, choose, edit, undo, replace, remove, dates, live custom library, AI selection, reload, real sets and prior progress");
}
(async()=>{
  for(const engine of [chromium,webkit]){
    const browser=await engine.launch(engine===chromium?{executablePath:"C:/Program Files/Google/Chrome/Application/chrome.exe"}:{});
    try{await verify(browser);}finally{await browser.close();}
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
