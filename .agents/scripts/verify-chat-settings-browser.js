// Isolated browser only. No cloud account or live AI calls.
"use strict";
const assert = require("node:assert/strict");
const {chromium,webkit} = require("../skills/gstack/node_modules/playwright");

async function verify(browser){
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:"block"});
  page.setDefaultTimeout(8000);
  const authorized=[],models=[];
  const key="local-test-value";
  await page.route("**/*",route=>{
    const request=route.request(),url=new URL(request.url());
    if(url.origin==="http://127.0.0.1:8765")return route.continue();
    if(url.href!=="https://api.deepseek.com/chat/completions")return route.abort();
    const headers={"access-control-allow-origin":"*","access-control-allow-headers":"authorization,content-type","access-control-allow-methods":"POST"};
    if(request.method()==="OPTIONS")return route.fulfill({headers,status:204});
    authorized.push(request.headers().authorization==="Bearer "+key);
    models.push(request.postDataJSON().model);
    const content=authorized.length===1?'{"message":"连接成功"}':"收到了你的消息";
    return route.fulfill({headers,json:{choices:[{message:{content}}]}});
  });
  await page.addInitScript(()=>{
    localStorage.setItem("supabase-auto-sync-enabled","0");
    if(!localStorage.getItem("gain-ai-settings")){
      localStorage.setItem("gain-ai-settings",JSON.stringify({model:"deepseek-v4-pro"}));
      localStorage.setItem("coach-prefs-v1",JSON.stringify({auto:true,limit:3}));
    }
  });
  const openSettings=async()=>{
    await page.locator('[data-tab="tools"]').tap();
    const entry=page.locator('#aiSettingsCollapseBtn[aria-haspopup="dialog"][aria-controls="te-overlay"]');
    assert.equal(await entry.textContent(),"设置");
    assert.equal(await entry.getAttribute("aria-expanded"),null);
    await entry.click();
    await page.waitForSelector("#te-overlay .te-sheet-body #aiSettingsBody");
    assert.equal(await page.innerText("#te-overlay .te-sheet-head h2"),"AI 教练设置");
  };
  const closeSettings=async()=>{
    await page.click('#te-overlay [data-te="close"]');
    await page.waitForSelector("#te-overlay",{state:"hidden"});
    await page.waitForSelector("#tools .card #aiSettingsBody[hidden]",{state:"attached"});
  };
  await page.goto("http://127.0.0.1:8765/");
  await page.waitForSelector(".tabs.ready");
  await openSettings();
  assert.equal(await page.locator("#aiModel").inputValue(),"deepseek-flash");
  assert.deepEqual(await page.evaluate(()=>[CoachRuntime.prefs().auto,CoachRuntime.prefs().limit]),[false,3]);
  await page.locator("#aiApiKey").fill(key);
  await page.locator("#aiTestBtn").click();
  await page.waitForFunction(()=>document.getElementById("aiSettingsStatus").textContent.includes("连接成功"));
  assert.deepEqual(authorized,[true]);
  await page.click("#aiToggleKeyBtn");
  assert.equal(await page.getAttribute("#aiApiKey","type"),"text");
  await closeSettings();
  assert.equal(await page.getAttribute("#aiApiKey","type"),"password");
  assert.equal(await page.textContent("#aiToggleKeyBtn"),"显示");
  const chat=async text=>{
    await page.locator("#aiCoachAvatar").click();
    await page.locator("#characterChatInput").fill(text);
    await page.locator("#sendCharacterChatBtn").click();
    await page.waitForFunction(()=>!document.getElementById("sendCharacterChatBtn").disabled);
    const answer=await page.evaluate(()=>getCharacterChatHistory().at(-1)?.content);
    assert.match(answer,/收到了你的消息/);
    await page.locator("#closeAiCoachPanelBtn").click();
  };
  await chat("你好，请说一句问候");
  await page.evaluate(()=>{
    const snapshot=getLocalSnapshot();
    if(snapshot.aiSettings.apiKey)throw Error("Unexpected key in backup");
    const state=cloudSync.restoreSnapshot(snapshot,{source:"自动云端恢复"});
    applyAppStateToUi(state);
  });
  await chat("你在吗，打个招呼吧");
  await page.reload();
  await page.waitForSelector(".tabs.ready");
  await chat("再说一句问候");
  assert.deepEqual(authorized,[true,true,true,true]);
  assert.deepEqual(models,Array(4).fill("deepseek-flash"));
  await openSettings();
  await page.locator("#aiModel").selectOption("deepseek-v4-pro");
  assert.equal(await page.evaluate(()=>getAiSettings().model),"deepseek-v4-pro");
  await page.locator("#aiModel").selectOption("deepseek-flash");
  await page.locator("#aiClearKeyBtn").click();
  assert.equal(await page.evaluate(()=>!!getAiSettings().apiKey),false);
  await closeSettings();
}

(async()=>{
  for(const engine of [chromium,webkit]){
    const browser=await engine.launch(engine===chromium?{executablePath:"C:/Program Files/Google/Chrome/Application/chrome.exe"}:{});
    try{await verify(browser);console.log("PASS",engine.name(),"test, chat, restore, chat, reload, chat, clear");}
    finally{await browser.close();}
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
