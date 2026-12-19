// Browser-only fixtures. No personal state or third-party requests.
"use strict";
const assert=require("node:assert/strict");
const {chromium,webkit,devices}=require("../skills/gstack/node_modules/playwright");
const base=process.argv[2]||"http://127.0.0.1:8765/",engine=process.argv[3]||"chrome";
async function run(){
  const b=engine==="webkit"?await webkit.launch():await chromium.launch({executablePath:"C:/Program Files/Google/Chrome/Application/chrome.exe"});
  const c=await b.newContext({...devices["iPhone 13"],deviceScaleFactor:1,serviceWorkers:"block"});
  const page=await c.newPage(),errors=[];
  page.setDefaultTimeout(9000);
  page.on("pageerror",err=>errors.push(err.message));
  page.on("dialog",d=>d.accept());
  await page.clock.setFixedTime(new Date(2026,11,14,12));
  await c.route("**/*",r=>new URL(r.request().url()).origin===new URL(base).origin?r.continue():r.abort());
  await c.addInitScript(()=>localStorage.setItem("supabase-auto-sync-enabled","0"));
  const ready=()=>page.waitForSelector("body:not([data-training-starting]) .tabs.ready",{timeout:45000});
  const mode=name=>page.locator('[data-mode="'+name+'"]');
  const center=async name=>{const {x,y,width,height}=await mode(name).boundingBox();return {x:x+width/2,y:y+height/2};};
  const open=async()=>{await page.locator("#aiCoachAvatar").click();await mode("chat").waitFor();};
  async function aligned(name){
    await page.waitForFunction(name=>{
      const nav=document.querySelector(".cp-nav"),buttons=nav.querySelectorAll('[aria-pressed="true"]');
      const lens=nav.querySelector("[data-lens]")?.getBoundingClientRect();
      const rect=buttons[0]?.getBoundingClientRect();
      return buttons.length===1&&buttons[0].dataset.mode===name&&rect?.height>=44&&lens&&["width","height","x","y"].every(k=>Math.abs(rect[k]-lens[k])<1);
    },name);
  }
  try{
    await page.goto(base,{waitUntil:"domcontentloaded",timeout:50000});await ready();
    await page.locator('.tabs [data-tab="history"]').tap();
    await page.locator('.tabs [data-tab="plan"]').tap();
    await open();
    const a=await center("chat"),z=await center("memory"),mid=await center("analytics");
    await page.mouse.move(a.x,a.y);await page.mouse.down();
    await page.mouse.move(z.x,z.y,{steps:6});
    await page.mouse.move(z.x,z.y+115);
    await page.mouse.move(mid.x,mid.y+115,{steps:4});
    assert.equal(await mode("chat").getAttribute("aria-pressed"),"true");
    await page.mouse.up();
    assert.equal(await mode("analytics").getAttribute("aria-pressed"),"true","dragging beyond the coach dock must commit the final mode");
    await aligned("analytics");
    const lensStyle=nav=>page.locator(nav+" > [data-lens]").evaluate(el=>{
      const s=getComputedStyle(el);
      return [s.backgroundColor,s.backgroundImage,s.borderRadius,s.boxShadow,s.transitionDuration];
    });
    await mode("memory").tap();await aligned("memory");
    assert.deepEqual(await lensStyle(".cp-nav"),await lensStyle(".tabs"));
    await mode("memory").press("Home");await aligned("chat");
    await mode("chat").press("ArrowRight");await aligned("analytics");
    await page.locator('[data-cp="history"]').click();await aligned("analytics");
    await page.locator('[data-cp="back"]').click();
    for(const width of [320,390,600,1024]){
      await page.setViewportSize({width,height:width===320?640:844});
      await aligned("analytics");
      await mode("memory").click();await aligned("memory");
      await mode("analytics").click();await aligned("analytics");
    }
    await page.mouse.move((await center("analytics")).x,(await center("analytics")).y);
    await page.mouse.down();await page.mouse.move((await center("chat")).x,(await center("chat")).y);
    await page.keyboard.press("Escape");await page.mouse.up();
    await page.setViewportSize({width:390,height:844});await open();await aligned("chat");
    assert.equal(await page.locator(".tabs .active").getAttribute("data-tab"),"plan");
    await page.emulateMedia({reducedMotion:"reduce"});
    await mode("memory").click();await aligned("memory");
    assert.equal((await lensStyle(".cp-nav")).at(-1),"0s");
    await mode("chat").click();
    console.log("PASS",engine,"coach dock matches main lens, off-bar reversal, tap, keyboard, resize, history, reopen, reduced motion");
    async function ask(text){
      await page.locator("#characterChatInput").fill(text);
      await page.locator("#sendCharacterChatBtn").click();
      await page.waitForFunction(()=>!document.getElementById("sendCharacterChatBtn").disabled);
      return page.evaluate(()=>getCharacterChatHistory().at(-1).content);
    }
    const snapshot=()=>page.evaluate(()=>({
      template:localStorage.getItem(PLAN_TEMPLATE_KEY),overrides:localStorage.getItem(TEMP_DAILY_PLAN_OVERRIDES_KEY),
      days:getPlanDays().map(d=>[d.focus,d.items]),checks:getPlanChecks(),logs:getDailyLogs()
    }));
    const orig=await snapshot();
    const weekly=page.locator(".cp-week-preview"),apply=weekly.locator('[data-cp="apply-week"]');
    const swap="把本周周三和周五的训练对调";
    const reply=await ask(swap);
    assert.equal(await weekly.count(),1,reply);
    assert.equal(await weekly.locator(".cp-week-row").count(),7);
    assert.equal(await weekly.locator("button").count(),2);
    assert.deepEqual(await snapshot(),orig);
    await weekly.locator('[data-cp="cancel"]').click();
    assert.deepEqual(await snapshot(),orig);
    await ask("周三想休息");
    assert.equal(await weekly.count(),1,"A rest day can move without changing the template");
    assert.deepEqual(await weekly.locator(".changed b").allTextContents(),["周三","周日"]);
    await weekly.locator('[data-cp="cancel"]').click();
    await ask(swap);
    await apply.click();
    const after=await snapshot();
    assert.deepEqual(after.days,[0,1,4,3,2,5,6].map(i=>orig.days[i]));
    assert.equal(after.template,orig.template);
    assert.deepEqual(after.checks,orig.checks);
    assert.equal(await weekly.count(),0);
    await page.reload({waitUntil:"domcontentloaded"});await ready();await open();
    assert.deepEqual((await snapshot()).days,after.days);
    console.log("PASS",engine,"swap preview, cancel, confirm, unchanged template, reload");
    // Weekday indices in the chat and DeepSeek response refer to the current visible week.
    const getDays=async()=> (await snapshot()).days;
    const permutation=[1,0,3,4,5,6,2];
    await ask("本周顺序改成周二、周一、周四、周五、周六、周日、周三");
    assert.equal(await weekly.count(),1);
    await apply.click();
    const ordered=permutation.map(i=>after.days[i]);
    assert.deepEqual(await getDays(),ordered);
    assert.match(await ask("把本周训练顺序改成 2、1、4、5、6、7、2"),/重复|一次/);
    assert.equal(await weekly.count(),0);
    await ask("本周训练顺序改成 3、2、1、4、5、6、7");
    assert.equal(await weekly.count(),1);
    await page.evaluate(()=>window.TrainingEnhancements.togglePlanCheck("d0_i1"));
    const started=await snapshot();
    await apply.click();
    assert.deepEqual(await snapshot(),started);
    assert.equal(await weekly.count(),0);
    assert.match(await ask("把周一和周三互换一下"),/进度|已经开始|已开始/);
    assert.deepEqual(await snapshot(),started);
    await ask("帮我重新安排这周的训练顺序");
    assert.equal(await weekly.count(),1,"Offline full week reorder should still offer a preview");
    await apply.click();
    const shuffled=await snapshot();
    assert.deepEqual(shuffled.days[0],started.days[0]);
    assert.deepEqual(shuffled.logs["2026-12-14"],started.logs["2026-12-14"]);
    assert.deepEqual(shuffled.checks,started.checks);
    assert.deepEqual(shuffled.days.map(x=>JSON.stringify(x)).sort(),ordered.map(x=>JSON.stringify(x)).sort());
    assert.notDeepEqual(shuffled.days,ordered);
    assert.equal(shuffled.template,orig.template);
    console.log("PASS",engine,"whole week, stale preview, locked workout, local scheduling");
    const choose=()=>page.locator('#coachHints [data-cp="short"]').click();
    await choose();
    assert.equal(await page.locator("#cpSwapFrom").count(),1,"The plan shortcut offers a weekday picker");
    for(const width of [320,390,600,1024]){
      await page.setViewportSize({width,height:width===320?640:844});
      assert.ok(await page.evaluate(()=>{
        const card=document.querySelector(".cp-adjust-picker");
        return card.scrollWidth<=card.clientWidth+1&&[...card.querySelectorAll("button,select")].every(el=>el.getBoundingClientRect().height>=44&&el.getBoundingClientRect().right<=card.getBoundingClientRect().right);
      }),"Picker fits at "+width);
    }
    await page.setViewportSize({width:390,height:844});
    await page.locator("#cpSwapFrom").selectOption("2");
    await page.locator("#cpSwapTo").selectOption("2");
    assert.ok(await page.locator('[data-cp="swap-days"]').isDisabled(),"Swapping a day with itself must be disabled");
    await page.locator("#cpSwapTo").selectOption("4");
    await page.locator("#characterChatInput").fill("未发送的草稿");
    await page.locator('[data-cp="swap-days"]').click();
    await weekly.waitFor();
    assert.deepEqual(await snapshot(),shuffled);
    await weekly.locator('[data-cp="cancel"]').click();
    assert.equal(await page.locator("#characterChatInput").inputValue(),"未发送的草稿");
    await page.locator("#characterChatInput").fill("");
    await choose();await page.locator('[data-cp="daily-plan"]').click();
    assert.match(await page.locator("#characterChatInput").inputValue(),/今天/);
    await page.locator("#characterChatInput").fill("");
    console.log("PASS",engine,"adjustment picker and daily shortcut");
    await page.evaluate(()=>saveAiSettings({...getAiSettings(),apiKey:"test-only",autoTrainingCapture:false}));
    let modelOrder=[1,3,2,4,6,5,7],calls=0;
    await page.route("https://api.deepseek.com/**",async r=>{
      const request=r.request().postDataJSON();
      assert.ok(request.messages.at(-1).content.includes("week_order"));
      calls++;
      await r.fulfill({json:{choices:[{message:{content:JSON.stringify({order:modelOrder,reason:"交换部分训练日",adjustedItems:["禁止新增的动作"]})}}]}});
    });
    await choose();await page.locator('[data-cp="reorder-week"]').click();
    await weekly.waitFor();
    assert.equal(calls,1);assert.deepEqual(await snapshot(),shuffled);
    await apply.click();
    const fromModel=await snapshot();
    assert.deepEqual(fromModel.days,modelOrder.map(x=>shuffled.days[x-1]));
    assert.equal(fromModel.template,orig.template);
    modelOrder=[1,1,2,3,4,5,6];
    assert.match(await ask("请重新编排本周未完成的训练顺序"),/一次/);
    assert.equal(await weekly.count(),0);
    modelOrder=[7,2,3,4,5,6,1];
    assert.match(await ask("请帮我重排本周所有训练"),/进度|已保留/);
    assert.deepEqual(await snapshot(),fromModel);
    console.log("PASS",engine,"DeepSeek proposed permutation, invalid response and active day rejection");
    await page.evaluate(()=>startTrainingSession(3));
    const session=await page.evaluate(()=>getTrainingSession());
    assert.match(await ask("把周三和周四对调"),/进度|会话/);
    assert.deepEqual(await page.evaluate(()=>getTrainingSession()),session);
    assert.equal(await weekly.count(),0);
    await page.evaluate(()=>finishTrainingSession({save:false}));
    await ask("把周二和周五交换");
    assert.equal(await weekly.count(),1);
    await page.clock.setFixedTime(new Date(2026,11,21,12));
    await apply.click();
    assert.equal(await weekly.count(),0);
    assert.deepEqual(await getDays(),orig.days);
    assert.equal((await snapshot()).overrides,fromModel.overrides);
    await page.reload({waitUntil:"domcontentloaded"});await ready();
    assert.deepEqual(await getDays(),orig.days);
    console.log("PASS",engine,"weekly overrides expire before next Monday");
    assert.deepEqual(errors,[]);
  }finally{await b.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
