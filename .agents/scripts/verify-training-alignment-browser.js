// Isolated browser profile. No external providers, user account, or real data.
const assert=require("node:assert/strict");
const {chromium,webkit,devices}=require("../skills/gstack/node_modules/playwright");
const url=process.argv[2]||"http://127.0.0.1:8765/";
const engine=process.argv[3]||"chrome";
async function verify(browser,width){
  const context=await browser.newContext({...devices["iPhone 13"],viewport:{width,height:width===320?640:844},deviceScaleFactor:1,serviceWorkers:"block"});
  try{
    const page=await context.newPage(),errors=[];
    await context.route("**/*",r=>new URL(r.request().url()).origin===new URL(url).origin?r.continue():r.abort());
    await page.addInitScript(()=>localStorage.setItem("supabase-auto-sync-enabled","0"));
    await page.clock.setFixedTime(new Date(2026,11,14,12));
    page.on("pageerror",e=>errors.push(e.message));
    page.on("dialog",d=>d.accept());
    page.setDefaultTimeout(12000);
    const ready=()=>page.waitForSelector("body:not([data-training-starting]) .tabs.ready",{timeout:45000});
    const click=sel=>page.locator(sel).first().click();
    const openTab=async key=>{
      await click('[data-tab="'+key+'"]');
      await page.waitForSelector("#"+key+".active");
    };
    const check=async(selector,a,b)=>{
      const rows=await page.locator(selector).evaluateAll((rows,[a,b])=>rows.filter(r=>r.offsetWidth>0).map(row=>{
        const boxes=[a,b].map(s=>row.querySelector(s).getBoundingClientRect());
        return Math.abs(boxes[0].y+boxes[0].height/2-boxes[1].y-boxes[1].height/2);
      }),[a,b]);
      assert.ok(rows.length&&Math.max(...rows)<1,selector+" at width "+width+" Δ "+rows);
    };
    const inspectReps=async expected=>{
      const reps=await page.evaluate(()=>TrainingCore.observations(getDailyLogs(),getExerciseLibrary())
        .filter(r=>r.exerciseKey==="pullup"&&r.phase==="work").map(r=>r.reps));
      assert.deepEqual(reps,[expected]);
    };
    const enterReps=async count=>{
      await page.locator('.te-set [data-field="reps"]').fill(String(count));
      await click('[data-te="complete-set"]');
      await page.waitForSelector('.te-set[data-completed="true"]');
    };
    await page.goto(url,{waitUntil:"domcontentloaded",timeout:45000});
    await ready();
    await check("#plan .collapsible-card-head","h2","button");
    await check(".day-panel.active .day-row",".te-record-open",".check-btn");
    await click(".day-panel.active .check-btn");
    assert.equal(await page.locator(".day-panel.active .day-row").first().locator(".plan-progress-chip").count(),0);
    const centers=await page.evaluate(()=>{
      const items=["不进行俯卧撑、引体向上或力竭训练","可轻松散步15-25分钟","胸、背、肩、髋轻度拉伸5-8分钟","未打卡","部分完成"];
      const progressItems=[[1,1,"项"],[25,25,"分钟"],[8,8,"分钟"],[0,3,"组"],[100,120,"分钟"]]
        .map(([completedAmount,targetAmount,unit],i)=>({planCheckKey:"d0_i"+i,completedAmount,targetAmount,unit}));
      const fixture=document.createElement("div");
      fixture.innerHTML=renderPlanDay({day:"周一",items},0,{activeDay:0,checks:{d0_i0:true,d0_i1:true,d0_i2:true},progressItems});
      document.getElementById("planContainer").append(fixture);
      const positions=[...fixture.querySelectorAll(".day-row")].map(row=>{
        const box=sel=>row.querySelector(sel)?.getBoundingClientRect();
        const check=box(".check-btn"),chip=box(".plan-progress-chip"),text=box(".day-item");
        const x=check.x+check.width/2;
        const right=row.getBoundingClientRect().right-parseFloat(getComputedStyle(row).borderRightWidth)-12;
        if(Math.abs(check.right-right)>0.1)throw Error("Misplaced check button");
        if(chip&&(Math.abs(chip.right-right)>0.1||chip.bottom>check.top||chip.left<text.right))throw Error("Misplaced progress label");
        return x;
      });
      fixture.remove();
      return positions;
    });
    assert.ok(centers.length===5&&Math.max(...centers)-Math.min(...centers)<0.1,"check centers at "+width+": "+centers);
    await click(".day-panel.active .check-btn");
    await click(".day-panel.active .te-record-open");
    await check(".te-sheet .te-head","h2",".wo-round");
    const offsets=await page.locator("#te-overlay .step-icon").evaluateAll(icons=>icons.map(icon=>{
      const a=icon.querySelector("path").getBoundingClientRect(),b=icon.closest("button").getBoundingClientRect();
      return Math.max(Math.abs(a.x+a.width/2-b.x-b.width/2),Math.abs(a.y+a.height/2-b.y-b.height/2));
    }));
    assert.ok(offsets.length>=4&&Math.max(...offsets)<0.1,"step icon offsets "+offsets);
    await click(".wo-head [data-te=close]");
    await click("#planTemplateCollapseBtn");
    await click('[data-edit-template="pullup_back"]');
    await check(".pe-row",".pe-edit",".pe-grip");
    await check(".pe-dose",".pe-reps input",".pe-gear");
    await check(".pe-row",".pe-sets span",".pe-reps span");
    await check(".pe-row",".pe-sets input",".pe-reps input");
    await click("#pe-back");
    await click("#pe-close");
    await openTab("tools");
    await check("#tools > .card > .collapsible-card-head","h2","button");
    for(const name of ["aiSettings","cloudSync","health"]){
      const entry=page.locator("#tools .collapsible-card-head #"+name+"CollapseBtn");
      assert.equal(await entry.innerText(),"设置");
      assert.equal(await entry.getAttribute("aria-haspopup"),"dialog");
      assert.equal(await entry.getAttribute("aria-controls"),"te-overlay");
      assert.equal(await entry.getAttribute("aria-expanded"),null);
      await entry.click();
      await page.waitForSelector("#te-overlay .te-sheet-body #"+name+"Body");
      await check("#te-overlay .te-sheet-head","h2",'[data-te="close"]');
      if(name==="aiSettings"){
        assert.equal(await page.locator("#recordProtocolDebugBtn").isVisible(),false);
        await click("#recordAdvanced summary");
        for(const id of ["aiAutoTrainingCaptureBtn","recordProtocolDebugBtn"]){
          const [w,row,overflow]=await page.locator("#"+id).evaluate(el=>[el.offsetWidth,el.parentElement.clientWidth,el.scrollWidth-el.clientWidth]);
          assert.ok(w>=row-2&&overflow<=1,id+" width "+width+" "+[w,row,overflow]);
        }
        await click("#aiAutoTrainingCaptureBtn");
        assert.equal(await page.evaluate(()=>getAiSettings().autoTrainingCapture),false);
      }
      await click('#te-overlay [data-te="close"]');
      await page.waitForSelector("#tools .card #"+name+"Body[hidden]",{state:"attached"});
      assert.equal(await entry.evaluate(el=>el===document.activeElement),true);
    }
    const openDate=async()=>{
      await openTab("history");
      await click('#historyNav [data-value="stats"]');
      await click('[data-te="day"][data-date="2026-12-14"]');
    };
    await openDate();
    await click('[data-te="day-add"]');
    await page.locator("#te-picker-action").selectOption("pullup");
    await click('[data-te="picker-add"]');
    assert.equal(await page.locator(".te-block-actions").count(),0);
    await click('[data-te="add-set"]');
    await check(".te-set-head","strong","div");
    await check(".te-sheet .te-head","h2",".te-close");
    await enterReps(7);
    await click('.te-sheet-foot [data-te="finish"]');
    await page.waitForSelector("#te-overlay",{state:"hidden"});
    await inspectReps(7);
    await page.reload({waitUntil:"domcontentloaded"});await ready();
    await openDate();
    await click('#te-overlay [data-te="edit-entry"]');
    await check(".te-set-head","strong","div");
    await enterReps(6);
    await click('[data-te="save-edit"]');
    await page.waitForSelector("#te-overlay",{state:"hidden"});
    await inspectReps(6);
    await page.reload({waitUntil:"domcontentloaded"});await ready();
    await inspectReps(6);
    assert.deepEqual(errors,[]);
    console.log("PASS",engine,width,await page.evaluate(()=>APP_VERSION),"alignment and manual entry 7 → 6");
  }finally{await context.close();}
}
(async()=>{
  const browser=engine==="webkit"?await webkit.launch():await chromium.launch({executablePath:"C:/Program Files/Google/Chrome/Application/chrome.exe"});
  try{for(const width of [320,390,600,1024])await verify(browser,width);}
  finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
