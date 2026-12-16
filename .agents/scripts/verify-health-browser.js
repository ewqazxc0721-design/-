"use strict";
// Local, synthetic accounts only. All external services are intercepted.
const {chromium,webkit,devices}=require("playwright");
const assert=require("node:assert/strict");
const base="http://127.0.0.1:8765/";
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
        if(op==="rotate"){paired=true;return {data:{paired,token:"synthetic-private-token"}}}
        if(op==="revoke")paired=false;
        return {data:{paired}};
      },
      from(name){
        if(name!=="health_daily")throw Error(name);
        const q={select(){return q},eq(k,id){q.owner=id;return q},gte(){return q},order(){return q},
          async limit(){return {data:q.owner==="account-a"?[
            {day:"2026-12-15",metrics:{steps:8756,weight_kg:55.28,sleep_min:450,unknown:"ignore"},updated_at:"2026-12-15T13:00Z"},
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
  await tab("tools");
  await page.click("#healthSettings summary");
  await page.waitForSelector("#healthPair:enabled");
  await page.click("#healthPair");
  await page.click("#healthConfig");
  const config=JSON.parse(await page.evaluate(()=>window.copied));
  assert.equal(config.token,"synthetic-private-token");
  assert.match(config.url,/^https:\/\/bzzbdchqrvwdaenydoqm\.supabase\.co\/rest\/v1\/rpc\/health_ingest$/);
  assert.match(config.apikey,/^sb_publishable_/);
  const download=await page.locator("#healthSettings a[download]").getAttribute("href");
  assert.equal((await (await page.request.get(new URL(download,base).href)).body()).subarray(0,4).toString(),"AEA1");
  await page.click("#healthKeys summary");
  for(const [btn,re] of [["Url",/rest\/v1\/rpc\/health_ingest$/],["Api",/^sb_publishable_/],["Token",/^synthetic-private-token$/]]){
    await page.click("#health"+btn);
    assert.match(await page.evaluate(()=>window.copied),re);
  }
  assert.equal(await page.evaluate(()=>JSON.stringify(localStorage).includes("synthetic-private-token")),false);
  await page.click("#healthHide");
  assert.equal(await page.locator("#healthConfig").isVisible(),false);
  await tab("history");
  await page.click('.has-health[data-calendar-date="2026-12-15"]');
  const dayText=await page.locator("#healthDay").innerText();
  assert.match(dayText,/7小时30分/);assert.match(dayText,/8756/);assert.doesNotMatch(dayText,/ignore/);
  assert.equal(await logs(),before);
  await page.click("#calendarPrevBtn");await page.click('.has-health[data-calendar-date="2026-11-30"]');
  assert.match(await page.locator("#healthDay").innerText(),/54.2/);
  const ask=async()=>{
    await page.evaluate(()=>CoachRuntime.request("https://api.deepseek.com/chat/completions",{method:"POST",body:JSON.stringify({messages:[{role:"system",content:"测试"}]})},"ordinary"));
    return requests.at(-1);
  };
  assert.doesNotMatch(await ask(),/8756/);
  await tab("tools");await page.check("#healthAI");
  const context=await ask();
  assert.match(context,/8756/);assert.doesNotMatch(context,/synthetic-private-token|54\.2|account-a/);
  await page.click("#aiCoachAvatar");
  await page.fill("#characterChatInput","请结合我最近一周的睡眠和训练分析恢复情况");
  await page.click("#sendCharacterChatBtn");
  await page.waitForFunction(()=>!document.getElementById("sendCharacterChatBtn").disabled);
  assert.match(requests.at(-1),/睡眠\/分钟/);
  assert.match(requests.at(-1),/分析恢复情况/);
  await page.click("#closeAiCoachPanelBtn");
  assert.equal((await page.evaluate(()=>AppleHealth.forCoach("trend_analysis"))).mean90Days["体重/kg"].days,2);
  await page.uncheck("#healthAI");
  assert.doesNotMatch(await ask(),/8756/);
  await page.click("#healthRevoke");
  await page.waitForSelector("#healthKeys",{state:"hidden"});
  await page.check("#healthAI");
  await page.evaluate(()=>{window.uid="account-b";window.authCb("SIGNED_IN",{user:{id:window.uid}})});
  assert.equal(await page.isChecked("#healthAI"),false);
  assert.equal(await page.locator(".has-health").count(),0);
  assert.doesNotMatch(await ask(),/8756/);
  await page.evaluate(()=>{window.uid=null;window.authCb("SIGNED_OUT",null)});
  assert.equal(await page.locator("#healthDay").isVisible(),false);
  assert.equal(await logs(),before);
  assert.deepEqual(errors,[]);
  await page.goto(base+"apple-health.html");
  await page.click("#setup summary");
  await page.click("#copy");
  assert.match(await page.evaluate(()=>window.copied),/create or replace function public.health_ingest/);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  console.log("PASS",browser.browserType().name(),"pair, copy, calendar, AI opt-in & opt-out, trend, revoke, account change, logout, guide");
}
(async()=>{
  for(const engine of [chromium,webkit]){
    const browser=await engine.launch(engine===chromium?{executablePath:"C:/Program Files/Google/Chrome/Application/chrome.exe"}:{});
    try{await verify(browser)}finally{await browser.close()}
  }
})().catch(e=>{console.error(e);process.exitCode=1});
