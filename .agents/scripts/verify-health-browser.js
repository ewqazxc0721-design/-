"use strict";
// Local, synthetic accounts only. All external services are intercepted.
const {chromium,webkit,devices}=require("playwright");
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const base="http://127.0.0.1:8765/";
async function checkDownloads(page){
  for(const extension of ["zip","shortcut"]){
    const filename="TrainingHealth."+extension;
    const link=page.locator('a[download="'+filename+'"]');
    assert.equal(await link.getAttribute("href"),"./"+filename+"?v=7");
    const [download]=await Promise.all([page.waitForEvent("download"),link.click()]);
    assert.equal(download.suggestedFilename(),filename);
    const bytes=await fs.readFile(await download.path());
    assert.ok(bytes.equals(await fs.readFile(filename)),filename+" bytes differ");
    assert.equal(bytes.subarray(0,4).toString(),extension==="zip"?"PK\x03\x04":"AEA1");
  }
}
async function verify(browser){
  const page=await browser.newPage({...devices["iPhone 13"],deviceScaleFactor:1,serviceWorkers:"block"});
  page.setDefaultTimeout(6000);
  const errors=[],requests=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("dialog",d=>d.accept());
  await page.route("**/*",r=>{
    const req=r.request(),url=new URL(req.url());
    if(url.origin===new URL(base).origin)return r.continue();
    if(url.host==="cdn.jsdelivr.net"&&url.pathname.includes("supabase"))return r.fulfill({
      contentType:"text/javascript",body:"window.supabase={createClient:()=>window.fakeClient}"});
    if(url.host!=="api.deepseek.com")return r.abort();
    requests.push(req.postData());
    return r.fulfill({json:{choices:[{message:{content:"收到。"}}]}});
  });
  await page.addInitScript(()=>{
    localStorage.setItem("supabase-auto-sync-enabled","0");
    localStorage.setItem("gain-ai-settings",JSON.stringify({apiKey:"test-only"}));
    window.uid="account-a";
    let paired=false;
    window.fakeClient={
      auth:{
        onAuthStateChange(cb){window.authCb=cb},
        async getUser(){return {data:{user:window.uid?{id:window.uid}:null}}},
        async getSession(){return {data:{session:window.uid?{user:{id:window.uid}}:null}}}
      },
      async rpc(name,{op}){
        if(name!=="health_pair")throw Error(name);
        if(op==="rotate"){paired=true;return {data:{paired,token:"0123456789abcdef".repeat(4)}}}
        if(op==="revoke")paired=false;
        return {data:{paired}};
      },
      from(name){
        if(name!=="health_daily")throw Error(name);
        const q={select(){return q},eq(k,id){q.owner=id;return q},gte(){return q},order(){return q},
          async limit(){return {data:q.owner==="account-a"?[
            {day:"2026-12-16",metrics:{steps:600},updated_at:"2026-12-16T03:00Z"},
            {day:"2026-12-15",metrics:{steps:8756,weight_kg:55.28,body_fat_pct:18.37,exercise_min:47,workout_min:32,sleep_min:450,unknown:"ignore"},updated_at:"2026-12-15T13:00Z"},
            {day:"2026-11-30",metrics:{weight_kg:54.2},updated_at:"2026-11-30T13:00Z"}]:[]}}
        };return q;
      }
    };
    Object.defineProperty(navigator,"clipboard",{value:{writeText:async t=>{window.copied=t}}});
  });
  await page.clock.setFixedTime(new Date(2026,11,16,12));
  await page.goto(base);
  await page.waitForSelector("body:not([data-training-starting]) .tabs.ready");
  const logs=()=>page.evaluate(()=>JSON.stringify(getDailyLogs()));
  const before=await logs();
  const tab=name=>page.click('.tab[data-tab="'+name+'"]');
  const openSettings=async name=>{
    const entry=page.locator("#"+name+"CollapseBtn");
    assert.equal(await entry.innerText(),"设置");
    assert.equal(await entry.getAttribute("aria-haspopup"),"dialog");
    assert.equal(await entry.getAttribute("aria-controls"),"te-overlay");
    assert.equal(await entry.getAttribute("aria-expanded"),null);
    const title=await page.innerText(".collapsible-card-head:has(#"+name+"CollapseBtn) h2");
    await entry.click();
    await page.waitForSelector("#te-overlay .te-sheet-body #"+name+"Body:not([hidden])");
    assert.equal(await page.innerText("#te-overlay .te-sheet-head h2"),title);
  };
  const closeSettings=async name=>{
    await page.click('#te-overlay [data-te="close"]');
    await page.waitForSelector("#te-overlay",{state:"hidden"});
    await page.waitForSelector("#tools .card #"+name+"Body[hidden]",{state:"attached"});
  };
  await tab("tools");
  const appearance=selector=>page.locator(selector).evaluate(async el=>{
    await Promise.allSettled(el.getAnimations().map(a=>a.finished));
    const s=getComputedStyle(el);
    return ["fontFamily","fontSize","fontWeight","lineHeight","color","backgroundColor","borderRadius","boxShadow","padding","minHeight"].map(k=>s[k]);
  });
  assert.equal(await page.locator("#healthBody").isVisible(),false);
  assert.deepEqual(await appearance("#healthSettings h2"),await appearance(".collapsible-card-head:has(#cloudSyncCollapseBtn) h2"));
  assert.deepEqual(await appearance("#healthCollapseBtn"),await appearance("#cloudSyncCollapseBtn"));
  const geometry=selector=>page.locator(selector).evaluate(el=>{
    const {x,width,height}=el.getBoundingClientRect();
    return [x,width,height,getComputedStyle(el.parentElement).marginTop];
  });
  // Compare visible controls above the breakpoint for compact button padding.
  const standardViewport={width:430,height:844};
  await page.setViewportSize(standardViewport);
  await openSettings("cloudSync");
  const primary=await appearance("#cloudLoginBtn"),secondary=await appearance("#cloudLogoutBtn");
  const loginBox=await geometry("#cloudLoginBtn"),restoreBox=await geometry("#cloudRestoreBtn");
  await closeSettings("cloudSync");
  const healthToggle=page.locator("#healthAI");
  const verifyToggle=async active=>{
    assert.equal(await healthToggle.getAttribute("aria-pressed"),String(active));
    assert.match(await healthToggle.textContent(),active?/开启$/:/关闭$/);
    assert.deepEqual(await appearance("#healthAI"),active?primary:secondary);
  };
  await openSettings("health");
  await page.waitForSelector("#healthPair:enabled");
  await verifyToggle(false);
  assert.deepEqual(await appearance("#healthBody a.btn[download]"),primary);
  assert.deepEqual(await appearance("#healthBody a.btn-outline[download]"),secondary);
  assert.deepEqual(await appearance("#healthBody a[target]"),secondary);
  assert.deepEqual(await geometry("#healthBody a.btn[download]"),loginBox);
  assert.deepEqual(await geometry("#healthPull"),restoreBox);
  await closeSettings("health");
  assert.equal(await page.locator("#healthBody").isVisible(),false);
  await openSettings("health");
  await page.click("#healthPair");
  await page.click("#healthConfig");
  const copiedToken=await page.evaluate(()=>window.copied);
  assert.equal(copiedToken,"0123456789abcdef".repeat(4));
  assert.equal(await page.textContent("#healthConfig"),"复制上传令牌");
  await checkDownloads(page);
  await page.click("#healthManualBtn");
  assert.equal(await page.getAttribute("#healthManualBtn","aria-expanded"),"true");
  for(const width of [320,375,390,430,768]){
    await page.setViewportSize({width,height:844});
    const layout=await page.locator("#te-overlay .te-sheet-body #healthBody").evaluate(card=>{
      const controls=[...card.querySelectorAll("button,a")].filter(b=>b.offsetWidth);
      return controls.filter(b=>b.scrollWidth>b.clientWidth+1||b.offsetHeight<44||
        b.getBoundingClientRect().right>card.getBoundingClientRect().right).map(b=>b.textContent);
    });
    assert.deepEqual(layout,[],String(width));
  }
  await page.setViewportSize(standardViewport);
  for(const [btn,re] of [["Url",/^https:\/\/bzzbdchqrvwdaenydoqm\.supabase\.co\/rest\/v1\/rpc\/health_ingest$/],["Api",/^sb_publishable_/],["Token",/^[0-9a-f]{64}$/]]){
    await page.click("#health"+btn);
    assert.match(await page.evaluate(()=>window.copied),re);
  }
  assert.equal(await page.evaluate(()=>window.copied),copiedToken);
  assert.equal(await page.evaluate(token=>JSON.stringify(localStorage).includes(token),copiedToken),false);
  await page.click("#healthHide");
  assert.equal(await page.locator("#healthConfig").isVisible(),false);
  assert.match(await page.innerText("#healthLatestWeight"),/55\.28 kg.*2026-12-15/);
  await closeSettings("health");
  await tab("history");
  await page.click("#openWeeklyFeedbackBtn");
  assert.match(await page.innerText("#recordHealthWeight"),/本周 1 天体重/);
  assert.equal(await page.inputValue("#weight1"),"");
  assert.equal(await page.inputValue("#weight2"),"55.28");
  assert.equal(await page.inputValue("#avgSleep"),"7小时30分");
  assert.equal(await page.inputValue("#latestSleep"),"");
  assert.equal(await page.textContent("#autoAvg"),"55.28");
  assert.doesNotMatch(await page.evaluate(()=>JSON.stringify(buildCoachJsonPayload())),/55\.28|7小时30分/);
  await page.fill("#weight2","54.9");
  await page.evaluate(()=>AppleHealth.refresh(true));
  assert.equal(await page.inputValue("#weight2"),"54.9");
  await page.fill("#avgSleep","8小时");
  await page.click("#closeWeeklyFeedbackBtn");
  await page.click("#openWeeklyFeedbackBtn");
  assert.equal(await page.inputValue("#avgSleep"),"8小时");
  assert.equal(await page.inputValue("#weight2"),"54.9");
  await page.click("#weeklyFeedbackRestore");
  assert.equal(await page.inputValue("#weight2"),"55.28");
  assert.equal(await page.inputValue("#avgSleep"),"7小时30分");
  await page.click("#closeWeeklyFeedbackBtn");
  await page.click('.has-health[data-calendar-date="2026-12-16"]');
  assert.doesNotMatch(await page.innerText("#healthDay"),/体重|55\.28/);
  await page.click("#closeCalendarDayBtn");
  await page.click('.has-health[data-calendar-date="2026-12-15"]');
  const dayText=await page.locator("#healthDay").innerText();
  assert.match(dayText,/训练时长\s*32\s*分钟/);
  assert.doesNotMatch(dayText,/锻炼时间|47\s*分钟|体脂|18\.37/);
  assert.match(dayText,/55\.28 kg/);assert.match(dayText,/7小时30分/);assert.match(dayText,/8756/);assert.doesNotMatch(dayText,/ignore/);
  assert.equal(await logs(),before);
  await page.click("#closeCalendarDayBtn");
  await page.click("#calendarPrevBtn");await page.click('.has-health[data-calendar-date="2026-11-30"]');
  assert.match(await page.locator("#healthDay").innerText(),/54.2/);
  await page.click("#closeCalendarDayBtn");
  const ask=async()=>{
    await page.evaluate(()=>CoachRuntime.request("https://api.deepseek.com/chat/completions",{method:"POST",body:JSON.stringify({messages:[{role:"system",content:"测试"}]})},"ordinary"));
    return requests.at(-1);
  };
  assert.doesNotMatch(await ask(),/8756/);
  await tab("tools");
  await openSettings("health");
  await healthToggle.click();
  await verifyToggle(true);
  const context=await ask();
  assert.match(context,/训练时长/);
  assert.doesNotMatch(context,/锻炼时间|exercise_min|体脂率\/%|body_fat_pct|18\.37/);
  assert.match(context,/55\.28/);
  assert.match(context,/8756/);assert.doesNotMatch(context,/54\.2|account-a/);
  assert.ok(!context.includes(copiedToken));
  await closeSettings("health");
  await page.click("#aiCoachAvatar");
  await page.fill("#characterChatInput","请结合我最近一周的睡眠和训练分析恢复情况");
  await page.click("#sendCharacterChatBtn");
  await page.waitForFunction(()=>!document.getElementById("sendCharacterChatBtn").disabled);
  assert.match(requests.at(-1),/睡眠\/分钟/);
  assert.match(requests.at(-1),/分析恢复情况/);
  await page.click("#closeAiCoachPanelBtn");
  const trend=await page.evaluate(()=>AppleHealth.forCoach("trend_analysis"));
  assert.equal(trend.mean90Days["体重/kg"].days,2);
  assert.doesNotMatch(JSON.stringify(trend),/锻炼时间|exercise_min|体脂|body_fat_pct|18\.37/);
  await openSettings("health");
  await healthToggle.click();
  await verifyToggle(false);
  assert.doesNotMatch(await ask(),/8756/);
  await page.click("#healthRevoke");
  await page.waitForSelector("#healthKeys",{state:"hidden"});
  await healthToggle.click();
  await page.evaluate(()=>{window.uid="account-b";window.authCb("SIGNED_IN",{user:{id:window.uid}})});
  if(!await page.isVisible("#te-overlay"))await openSettings("health");
  await verifyToggle(false);
  await closeSettings("health");
  assert.equal(await page.locator(".has-health").count(),0);
  assert.equal(await page.textContent("#recordHealthWeight"),"");
  assert.equal(await page.textContent("#healthLatestWeight"),"");
  assert.doesNotMatch(await ask(),/8756/);
  await page.evaluate(()=>{window.uid=null;window.authCb("SIGNED_OUT",null)});
  assert.equal(await page.locator("#healthDay").isVisible(),false);
  assert.equal(await logs(),before);
  assert.deepEqual(errors,[]);
  await page.goto(base+"apple-health.html");
  assert.match(await page.textContent("main"),/No health values.*保留原令牌/);
  assert.deepEqual(await appearance("a.btn[download]"),primary);
  await checkDownloads(page);
  assert.deepEqual(await appearance("#setupBtn"),await appearance("#manualBtn"));
  await page.click("#setupBtn");
  await page.click("#copy");
  assert.match(await page.evaluate(()=>window.copied),/create or replace function public.health_ingest/);
  await page.click("#sqlTextBtn");
  assert.equal(await page.locator("#sqlPreview").isVisible(),true);
  await page.setViewportSize({width:320,height:700});
  assert.deepEqual(errors,[]);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  console.log("PASS",browser.browserType().name(),"pair, copy, calendar, AI opt-in & opt-out, trend, revoke, account change, logout, guide");
}
(async()=>{
  for(const engine of [chromium,webkit]){
    const browser=await engine.launch(engine===chromium?{executablePath:"C:/Program Files/Google/Chrome/Application/chrome.exe"}:{});
    try{await verify(browser)}finally{await browser.close()}
  }
})().catch(e=>{console.error(e);process.exitCode=1});
