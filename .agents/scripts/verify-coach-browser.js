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
 await page.goto(base,{waitUntil:"domcontentloaded"});
 await page.waitForSelector("body:not([data-training-starting]) .tabs.ready");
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
 await page.reload({waitUntil:"domcontentloaded"});
 await page.waitForSelector("body:not([data-training-starting]) .tabs.ready");
 await page.evaluate(()=>openAiCoachPanel());
 assert.deepEqual(await rows(),[8,7,5,4]);
 assert.equal(await page.evaluate(()=>CoachRuntime.memory()[0]?.value),"我只有弹力绳");
 assert.equal(calls.length,0);
 assert.match(await send("准备做三组深蹲，8、7、6"),/训练反馈/);
 assert.deepEqual(await rows(),[8,7,5,4]);
 assert.ok(JSON.stringify(calls[0].messages).includes("只有弹力绳"));
 assert.equal(calls[0].model,"deepseek-flash");assert.equal(calls[0].thinking.type,"disabled");
 assert.equal(await send("帮我复盘这周的训练趋势"),"缩短训练。");
 assert.equal(calls.at(-1).model,"deepseek-v4-pro");
 const count=calls.length;
 const usage=await page.evaluate(async()=>{
   for(let i=0;i<2;i++)await callAiCoach("weekly_analysis",{label:"test"},{force:true});
   return CoachRuntime.usage();
 });
 assert.equal(calls.length,count+1);
 assert.equal(usage.cacheHits,1);assert.ok(usage.cost>0);
 await page.evaluate(()=>CoachRuntime.setPrefs({limit:0}));
 assert.match(await send("你好"),/预算/);
 assert.equal(calls.length,count+1);
 assert.deepEqual(errors,[]);
 console.log("PASS",useWebkit?"WebKit":"Chromium",await page.evaluate(()=>APP_VERSION),usage.calls);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

