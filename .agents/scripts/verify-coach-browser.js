// Run against localhost or an explicit deployment URL. All remote API traffic is stubbed.
const {chromium,webkit,devices}=require("../skills/gstack/node_modules/playwright");
const assert=require("node:assert/strict");
const base=process.argv[2]||"http://127.0.0.1:8765/";
const useWebkit=process.argv[3]==="webkit";
(async()=>{
 const browser=useWebkit?await webkit.launch({headless:true}):await chromium.launch({headless:true,executablePath:"C:/Program Files/Google/Chrome/Application/chrome.exe"});
 try{
 const c=await browser.newContext({...devices["iPhone 13"],deviceScaleFactor:1,serviceWorkers:"block"});
 const calls=[],errors=[];
 await c.route("**/*",async route=>{
   const u=new URL(route.request().url());
   if(u.origin===new URL(base).origin)return route.continue();
   if(u.origin!=="https://api.deepseek.com")return route.abort();
   const q=route.request().postDataJSON();calls.push(q);
   const usage={prompt_tokens:350,completion_tokens:53,prompt_cache_hit_tokens:280};
   if(q.stream){
     const data=[{choices:[{delta:{reasoning_content:"internal"}}]},{choices:[{delta:{content:"训练"}}]},{choices:[{delta:{content:"反馈。"}}]},{usage,choices:[]}];
     return route.fulfill({contentType:"text/event-stream",body:data.map(d=>"data: "+JSON.stringify(d)+"\n\n").join("")+"data: [DONE]\n\n"});
   }
   return route.fulfill({json:{choices:[{message:{content:JSON.stringify({reply:"已记录",record_candidates:[],summary:"本周回顾",adjustedItems:["弹力绳划船 2组 × 10次"],message:"缩短训练。",reason:"按可用时间安排"})}}],usage}});
 });
 await c.addInitScript(()=>{
   localStorage.setItem("supabase-auto-sync-enabled","0");
   localStorage.setItem("gain-ai-settings",JSON.stringify({apiKey:"integration-test-only",apiMode:"direct",enabled:false}));
 });
 const page=await c.newPage();
 page.on("pageerror",e=>errors.push(e.message));
 page.on("dialog",d=>d.accept());
 await page.clock.setFixedTime(new Date(2026,11,14,12));
 await page.goto(base,{waitUntil:"domcontentloaded"});
 await page.waitForSelector("body:not([data-training-starting]) .tabs.ready");
 const icon="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==";
 await page.evaluate(img=>{applyPageBackground(img);applyAiPetIcon(img);counterAdd();},icon);
 await page.evaluate(()=>openAiCoachPanel());
 const send=async text=>{
   await page.locator("#characterChatInput").fill(text);
   await page.locator("#sendCharacterChatBtn").click();
   await page.waitForFunction(()=>!document.getElementById("sendCharacterChatBtn").disabled);
   const reply=await page.evaluate(()=>getCharacterChatHistory().at(-1)?.content);
   console.log(text,reply?.slice(0,80));return reply;
 };
 const rows=()=>page.evaluate(()=>TrainingCore.observations(getDailyLogs(),getExerciseLibrary()).filter(r=>r.phase==="work").map(x=>x.reps));
 assert.match(await send("今天做了三组引体向上，8、7、6"),/21 次/);
 assert.match(await send("最后一组其实是5个"),/20 次/);
 assert.match(await send("又补了一组4个"),/24 次/);
 await send("第一组是热身，不算正式组");
 assert.deepEqual(await rows(),[7,5,4]);
 await send("刚才那个取消");assert.deepEqual(await rows(),[8,7,5,4]);
 assert.match(await send("上次引体向上做了几次？"),/24/);
 await send("记住我只有弹力绳");
 assert.ok(!await page.evaluate(()=>JSON.stringify(getCharacterChatHistory()).includes("只有弹力绳")));
 await page.reload({waitUntil:"domcontentloaded"});
 await page.waitForSelector("body:not([data-training-starting]) .tabs.ready");
 await page.evaluate(()=>openAiCoachPanel());
 assert.deepEqual(await rows(),[8,7,5,4]);
 assert.equal(await page.evaluate(()=>CoachRuntime.memory()[0]?.value),"我只有弹力绳");
 assert.equal(await page.locator("#aiCoachAvatar img").getAttribute("src"),icon);
 assert.ok(await page.evaluate(img=>document.body.classList.contains("has-custom-bg")&&document.querySelector("#pageBgLayer").style.backgroundImage.includes(img),icon));
 assert.equal(await page.evaluate(()=>buildAiCoachEncouragementContext().counter.value),1);
 const sleep=await page.evaluate(()=>{
   const s=CoachRuntime.state();
   s.logs[s.today].sleep="7小时30分";
   return CoachRuntime.analysis(s).body[0]?.sleep;
 });
 assert.equal(sleep,7.5);
 assert.equal(calls.length,0);
 assert.match(await send("准备做三组深蹲，8、7、6"),/训练反馈/);
 assert.deepEqual(await rows(),[8,7,5,4]);
 assert.ok(JSON.stringify(calls[0].messages).includes("只有弹力绳"));
 assert.equal(calls[0].model,"deepseek-flash");assert.equal(calls[0].thinking.type,"disabled");
 assert.equal(await send("帮我复盘这周的训练趋势"),"缩短训练。");
 assert.equal(calls.at(-1).model,"deepseek-flash");
 assert.equal(calls.at(-1).thinking.type,"enabled");
 const count=calls.length;
 const usage=await page.evaluate(async()=>{
   for(let i=0;i<2;i++)await callAiCoach("weekly_analysis",{label:"test"},{force:true});
   return CoachRuntime.usage();
 });
 assert.equal(calls.length,count+1);
 assert.equal(calls.at(-1).model,"deepseek-flash");
 assert.equal(usage.cacheHits,1);assert.ok(usage.cost>0);
 await page.evaluate(()=>CoachRuntime.setPrefs({limit:0}));
 assert.match(await send("你好"),/预算/);
 assert.equal(calls.length,count+1);
 assert.equal(await page.locator(".cp-nav").count(),1);
 {
   const tab=async key=>page.locator('[data-mode="'+key+'"]').click();
   for(const width of [320,390,430,1024]){
     await page.setViewportSize({width,height:width===320?620:844});
     for(const key of ["analytics","memory","chat"]){
       await tab(key);
       assert.ok(await page.evaluate(()=>{
         const card=document.querySelector(".ai-coach-panel-card"),r=card.getBoundingClientRect();
         const hints=document.querySelector(".character-chat-actions"),input=document.querySelector("#characterChatInput");
         if(!hints.hidden){
           const list=[...hints.querySelectorAll("button")].map(b=>b.getBoundingClientRect());
           if(list.length!==3||list.some(b=>b.height<44||b.bottom>input.getBoundingClientRect().top))return false;
         }
         const content=document.querySelector("#aiCoachPanelContent");
         return r.x>=0&&r.y>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1&&card.scrollWidth<=card.clientWidth+1&&content.scrollWidth<=content.clientWidth+1;
       }),key+" layout "+width);
     }
   }
   await tab("analytics");
   assert.match(await page.locator("#coachDetail").textContent(),/24 次/);
   await page.locator('[data-cp="history"]').click();
   await page.locator('[data-cp="back"]').click();
   await tab("memory");
   await page.locator('[data-edit-memo]').click();await page.fill("#coachMemo","哑铃两只");
   await page.locator("#coachMemoryForm button[type=submit]").click();
   assert.equal(await page.evaluate(()=>CoachRuntime.memory()[0].value),"哑铃两只");
   await page.locator('[data-delete-memo]').click();
   assert.equal(await page.evaluate(()=>CoachRuntime.memory().length),0);
   await page.fill("#coachLimit","1.50");
   await page.selectOption("#coachAlerts","weekly");
   await page.locator("#coachPrefs button").click();
   assert.equal(await page.evaluate(()=>CoachRuntime.prefs().limit),1.5);
   await tab("chat");
   await send("我准备做三组引体向上，8、7、6");
   assert.ok(!JSON.stringify(calls.at(-1).messages).includes("我只有弹力绳"));
   assert.ok(!JSON.stringify(calls.at(-1).messages).includes("哑铃两只"));
   const guard=await page.evaluate(()=>{
     const prior=JSON.stringify(getDailyLogs());
     const forged={candidateType:"plan_progress",confidence:1,evidenceText:"深蹲8组",amount:8,unit:"set",
       exerciseRef:{displayName:"标准深蹲"},evidenceSource:"current_user_message",writeIntent:"auto"};
     const result=runRecordProtocolEngineForCharacterChat("早上好",{record_candidates:[forged]});
     return [JSON.stringify(getDailyLogs())===prior,result.aiCandidateCount];
   });
   assert.deepEqual(guard,[true,0]);
   const readPlan=()=>page.evaluate(()=>JSON.stringify([getPlanTemplate(),getPlanDays(),getPlanChecks()]));
   const plan=await readPlan();
   await send("今天只有25分钟，而且家里只有弹力绳");
   await page.waitForSelector(".cp-preview");
   assert.equal(await readPlan(),plan);
   await page.locator('[data-cp="cancel"]').click();assert.equal(await readPlan(),plan);
   await send("今天只有25分钟，而且家里只有弹力绳");
   await page.locator('[data-cp="apply"]').click();
   assert.notEqual(await readPlan(),plan);
   assert.equal(JSON.parse(await readPlan())[0].days[0].items[0],JSON.parse(plan)[0].days[0].items[0]);
   assert.deepEqual(await rows(),[8,7,5,4]);
   await page.locator("#closeAiCoachPanelBtn").click();
   assert.ok(!await page.locator("#aiCoachPanelModal").isVisible());
 }
 assert.deepEqual(errors,[]);
 console.log("PASS",useWebkit?"WebKit":"Chromium",await page.evaluate(()=>APP_VERSION),usage.calls);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

