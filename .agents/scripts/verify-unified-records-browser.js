// Isolated data only. Use on the test server or against a published static build.
const assert=require("node:assert/strict");
const {chromium,webkit,devices}=require("../skills/gstack/node_modules/playwright");
const url=process.argv[2]||"http://127.0.0.1:8765/",engine=process.argv[3]||"chrome";
async function verify(browser,seed,test){
  const context=await browser.newContext({...devices["iPhone 13"],deviceScaleFactor:1,serviceWorkers:"block"});
  const page=await context.newPage(),errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("dialog",d=>d.accept());
  page.setDefaultTimeout(10000);
  await page.clock.setFixedTime(new Date(2026,11,14,12));
  await context.route("**/*",r=>new URL(r.request().url()).origin===new URL(url).origin?r.continue():r.abort());
  await context.addInitScript(seed=>{
    localStorage.setItem("supabase-auto-sync-enabled","0");
    if(!localStorage.getItem("seeded")){
      for(const [k,v] of Object.entries(seed))localStorage.setItem(k,typeof v==="string"?v:JSON.stringify(v));
      localStorage.setItem("seeded","1");
    }
  },seed);
  const ready=()=>page.waitForSelector("body:not([data-training-starting]) .tabs.ready",{timeout:45000});
  const send=async text=>page.evaluate(async text=>{
    document.querySelector("#characterChatInput").value=text;
    await sendCharacterChat();
    return getCharacterChatHistory().at(-1)?.content;
  },text);
  const snapshot=()=>page.evaluate(()=>JSON.stringify([getDailyLogs(),getPlanChecks(),getPlanCheckMeta(),getTrainingSession()]));
  try{
    await page.goto(url,{waitUntil:"domcontentloaded",timeout:45000});await ready();
    await test({page,send,snapshot,ready});
    assert.deepEqual(errors,[]);
  }finally{await context.close();}
}
(async()=>{
 const b=engine==="webkit"?await webkit.launch():await chromium.launch({executablePath:"C:/Program Files/Google/Chrome/Application/chrome.exe"});
 try{
  await verify(b,{"gain-active-record-protocol-id":"__disabled__"},async({page,send,snapshot,ready})=>{
    const prior=await snapshot();
    await send("今天做了三组引体向上，8、7、6");
    assert.ok(await snapshot()===prior,"Legacy opt-out must block local set capture");
    assert.equal(await page.evaluate(()=>getAiSettings().autoTrainingCapture),false);
    await page.reload({waitUntil:"domcontentloaded"});await ready();
    assert.equal(await page.evaluate(()=>getAiSettings().autoTrainingCapture),false);
  });
  console.log("PASS",engine,"legacy opt-out");
  await verify(b,{"gain-ai-settings":{trainingIntentTrigger:false}},async({page,send,snapshot,ready})=>{
    const prior=await snapshot();
    await send("开始训练");
    assert.ok(await snapshot()===prior,"Training commands must respect opt-out");
    await page.evaluate(()=>document.getElementById("aiAutoTrainingCaptureBtn").click());
    await page.reload({waitUntil:"domcontentloaded"});await ready();
    assert.equal(await page.evaluate(()=>getAiSettings().autoTrainingCapture),true);
    await send("今天做了三组引体向上，8、7、6");
    assert.ok(await snapshot()!==prior,"Explicit opt-in resumes recording");
  });
  console.log("PASS",engine,"session consent and opt-in");
  await verify(b,{"gain-ai-settings":{apiKey:"stub-only",apiMode:"direct"}},async({page,send,snapshot})=>{
    const prior=await snapshot();
    let unblock;
    const gate=new Promise(resolve=>{unblock=resolve;});
    await page.route("https://api.deepseek.com/**",async r=>{
      await gate;
      await r.fulfill({json:{choices:[{message:{content:JSON.stringify({reply:"已记录。",record_candidates:[]})}}]}});
    });
    const req=page.waitForRequest("https://api.deepseek.com/**");
    const turn=send("我今天先完成两组引体向上，然后休息了一会");
    await req;
    await page.evaluate(()=>{const button=document.getElementById("aiAutoTrainingCaptureBtn");button.click();button.click();});
    unblock();
    assert.doesNotMatch(await turn,/已记录|已保存/);
    assert.ok(await snapshot()===prior,"Old request must stay revoked after off/on");
  });
  console.log("PASS",engine,"in-flight revocation");
  await verify(b,{"gain-ai-settings":{autoTrainingCapture:false}},async({page})=>{
    const result=await page.evaluate(()=>{
      const state=()=>({dailyLogs:getDailyLogs(),planChecks:getPlanChecks(),planCheckMeta:getPlanCheckMeta()});
      const key="d0_i1",date=getDateForPlanDayInCurrentWeek(getPlanDays()[0].day,0);
      window.TrainingEnhancements.togglePlanCheck(key);
      const done=state();
      window.TrainingEnhancements.togglePlanCheck(key);
      const undone=state();
      const merge=(a,b)=>{
        const snap=mergeCloudAppStateSnapshots(a,b);
        const log=snap.dailyLogs[date];
        return [!!snap.planChecks[key],!!snap.planCheckMeta[key],log.completedCount,log.completedItems.length,log.planProgressItems[1].completedAmount];
      };
      return [!!done.planChecks[key],!!undone.planChecks[key],merge(done,undone),merge(undone,done)];
    });
    assert.deepEqual(result,[true,false,[false,false,0,0,0],[false,false,0,0,0]]);
  });
  console.log("PASS",engine,"manual check and undo survive stale cloud merge in both directions");
  await verify(b,{},async({page,send,snapshot})=>{
    const prior=await snapshot();
    await page.evaluate(()=>{
      const real=Storage.prototype.setItem;
      Storage.prototype.setItem=function(k,v){
        if(k==="gain-plan-check-meta"){Storage.prototype.setItem=real;throw new DOMException("quota","QuotaExceededError");}
        return real.call(this,k,v);
      };
    });
    const text="今天做了四组引体向上，8、7、6、5";
    assert.doesNotMatch(await send(text),/已记录|已保存/);
    assert.ok(await snapshot()===prior,"Storage failure restores logs, checks and session");
    await send(text);
    assert.ok(await snapshot()!==prior,"Retry only once after storage recovers");
  });
  console.log("PASS",engine,"quota rollback, manual retry");
  await verify(b,{},async({page})=>{
    const result=await page.evaluate(()=>{
      startTrainingSession(0);
      return [finishTrainingSession({save:true}).status,getTrainingSession()];
    });
    assert.deepEqual(result,["finished",null]);
  });
  console.log("PASS",engine,"finish without detailed draft");
  await verify(b,{"gain-ai-settings":{apiKey:"stub-only",apiMode:"direct"}},async({page,send,snapshot})=>{
    const text="我今天先完成了引体向上 2 组，状态不错";
    let confidence=0.5;
    await page.route("https://api.deepseek.com/**",r=>r.fulfill({json:{choices:[{message:{content:JSON.stringify({
      reply:"已记录。",record_candidates:[{
        candidateType:"plan_progress",intent:"new_fact",evidenceText:"引体向上 2 组",rawText:text,
        targetDate:"today",exerciseRef:{type:"mentioned",displayName:"引体向上"},amount:2,unit:"set",confidence
      }]
    })}}]}}));
    const prior=await snapshot();
    const response=await send(text);
    assert.ok(await snapshot()===prior,"A pending candidate cannot change plan progress");
    assert.doesNotMatch(response,/已记录/);
    confidence=0.98;
    const count=()=>page.evaluate(()=>{
      const log=getDailyLogs()["2026-12-14"];
      const rows=TrainingCore.observations(getDailyLogs(),getExerciseLibrary());
      return [log?.records?.filter(r=>!r.revoked).length||0,log?.planProgressItems?.find(p=>p.snapshotDisplayName==="引体向上")?.completedAmount||0,rows.filter(r=>r.name==="引体向上").length];
    });
    await send(text);
    assert.deepEqual(await count(),[1,2,1]);
    await page.clock.setFixedTime(new Date(2026,11,14,12,0,10));
    await send(text);
    assert.deepEqual(await count(),[1,2,1]);
    await send("撤销上一条");
    assert.deepEqual(await count(),[0,0,0]);
  });
  console.log("PASS",engine,"model confidence, idempotency, undo and stats");
  await verify(b,{"gain-ai-settings":{apiKey:"stub-only",apiMode:"direct"}},async({page,send})=>{
    let calls=0;
    await page.route("https://api.deepseek.com/**",r=>{calls++;return r.abort();});
    const text="今天完成了两组引体向上";
    const read=()=>page.evaluate(()=>{
      const log=getDailyLogs()["2026-12-14"];
      return [log?.exerciseEntries?.filter(e=>TrainingCore.activeSets(e).length).length||0,log?.planProgressItems?.find(p=>p.snapshotDisplayName==="引体向上")?.completedAmount||0,
        collectDailyFacts(log).planProgress.filter(p=>p.displayName==="引体向上").length];
    });
    await send(text);
    assert.equal(calls,0,"Unambiguous counts should not require a model");
    assert.deepEqual(await read(),[1,2,1]);
    await send("又做了两组引体向上");
    assert.deepEqual(await read(),[2,4,1]);
    const stale=await page.evaluate(()=>({dailyLogs:getDailyLogs(),planChecks:getPlanChecks(),planCheckMeta:getPlanCheckMeta()}));
    await send("撤回");
    assert.deepEqual(await read(),[1,2,1]);
    const stats=await page.evaluate(stale=>{
      const fresh={dailyLogs:getDailyLogs(),planChecks:getPlanChecks(),planCheckMeta:getPlanCheckMeta()};
      return [mergeCloudAppStateSnapshots(stale,fresh),mergeCloudAppStateSnapshots(fresh,stale)].map(s=>{
        const log=s.dailyLogs["2026-12-14"],p=log.planProgressItems.find(p=>p.snapshotDisplayName==="引体向上");
        return [p.completedAmount,!!s.planChecks[p.planCheckKey],log.completedCount,log.exerciseEntries.filter(e=>TrainingCore.activeSets(e).length).length];
      });
    },stale);
    assert.deepEqual(stats,[[2,false,0,1],[2,false,0,1]]);
  });
  console.log("PASS",engine,"offline counts, explicit addition and cloud-safe undo");
  await verify(b,{},async({page,send})=>{
    await send("今天做了四组引体向上，8、7、6、5");
    const result=await page.evaluate(()=>{
      const date="2026-12-14",prior="2026-12-07";
      const other=buildDailyLogShell(prior);
      if(other.completedCount!==0)throw Error("Last Monday inherits today's checks");
      saveWeek();
      const old=getLocalSnapshot();
      const id=old.history[0].id;
      removeDailyRecord(date);
      removeWeeklyRecord(id);
      const fresh=getLocalSnapshot();
      const rows=createSupabaseRowsFromAppStateSnapshot("isolated",fresh,new Date().toISOString());
      const row=Array.isArray(rows)?rows[0]:Object.values(rows)[0];
      const decoded=cloudRecordToAppStateSnapshot(normalizeCloudSnapshot(row));
      const merged=[mergeCloudAppStateSnapshots(old,fresh),mergeCloudAppStateSnapshots(fresh,old),mergeCloudAppStateSnapshots(old,decoded)];
      return [old.dailyLogs[date].completedCount,...merged.map(s=>[!!s.dailyLogs[date],s.history.length,Object.keys(s.planChecks).length])];
    });
    assert.deepEqual(result,[1,[false,0,0],[false,0,0],[false,0,0]]);
    await send("今天做了三组引体向上，8、7、6");
    assert.equal(await page.evaluate(()=>getDailyLogs()["2026-12-14"].exerciseEntries.length),1);
  });
  console.log("PASS",engine,"day and week deletion, date isolation and re-entry");
  await verify(b,{},async({page,send})=>{
    const text="今天完成了两组引体向上";
    const read=()=>page.evaluate(()=>{
      const log=getDailyLogs()["2026-12-14"],p=log.planProgressItems.find(p=>p.exerciseKey==="pullup");
      const sets=log.exerciseEntries.flatMap(e=>TrainingCore.activeSets(e));
      return [p.completedAmount,sets.length,sets.map(s=>s.reps),!!getPlanChecks()[p.planCheckKey]];
    });
    await send(text);
    await send(text);
    assert.deepEqual(await read(),[2,2,[null,null],false]);
    await send("今天做了两组引体向上，8、7");
    assert.deepEqual(await read(),[2,2,[8,7],false]);
    await send("又做了两组引体向上");
    assert.deepEqual(await read(),[4,4,[8,7,null,null],true]);
    await send("撤销");
    assert.deepEqual(await read(),[2,2,[8,7],false]);
  });
  console.log("PASS",engine,"replace counts with actual reps, add and undo");
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
