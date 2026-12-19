let playwright;try{playwright=require('playwright');}catch{playwright=require('../skills/gstack/node_modules/playwright');}
const {chromium}=playwright,fs=require('node:fs');
const assert=require('node:assert/strict');
(async()=>{
 const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe';
 const browser=await chromium.launch({headless:true,...(fs.existsSync(chrome)?{executablePath:chrome}:{})});
 try{
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const page=await context.newPage();await page.goto('http://127.0.0.1:8765/',{waitUntil:'networkidle'});
  await page.evaluate(()=>{window.confirm=()=>true;window.alert=message=>{window.__lastAlert=message;};syncToCloud=async()=>false;localStorage.setItem('supabase-auto-sync-enabled','0');switchTab('plan',false);});
  await page.locator('#weeklyScheduleCollapseBtn').click();
  assert.equal(await page.locator('[data-week-module]').count(),7);
  assert.ok(await page.locator('[data-week-module]').evaluateAll(rows=>rows.every((row,i)=>row.options.length===rows.length&&row.selectedIndex===i)));
  // Wait for the app's existing day-dock scroll animation before testing a gesture.
  await page.waitForTimeout(450);
  const before=await page.evaluate(()=>getPlanDays().map(d=>d.moduleId));
  await page.evaluate(()=>document.getElementById('weeklyScheduleList').scrollIntoView({behavior:'instant',block:'start'}));
  const source=page.locator('[data-week-drag="0"]'),target=page.locator('[data-week-drag="2"]');
  const from=await source.boundingBox(),to=await target.boundingBox(),cdp=await context.newCDPSession(page);
  const checkGrip = async selector => {
    const grips=page.locator(selector);
    assert.ok(await grips.count()>0);
    assert.ok(await grips.evaluateAll(buttons=>buttons.every(b=>{
      const box=b.getBoundingClientRect(),icon=b.querySelector('svg')?.getBoundingClientRect();
      const previous=b.closest('[data-row],[data-week-index]').querySelector('select,.pe-edit').getBoundingClientRect();
      return box.width>=52&&box.height>=44&&box.left>previous.right&&icon&&
        Math.abs(box.x+box.width/2-icon.x-icon.width/2)<1&&Math.abs(box.y+box.height/2-icon.y-icon.height/2)<1;
    })),selector+' has a centered, wide handle on the right');
  };
  await checkGrip('[data-week-drag]');
  assert.equal(await page.locator('[data-week-up],[data-week-down],[data-week-edit]').count(),0);
  const point={x:from.x+from.width/2,y:from.y+from.height/2};
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
  for(let step=1;step<=12;step++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:point.x+(to.x+to.width/2-point.x)*step/12,y:point.y+(to.y+to.height/2-point.y)*step/12}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  const after=await page.evaluate(()=>getPlanDays().map(d=>d.moduleId));assert.equal(after[2],before[0],JSON.stringify({from,to,before,after}));assert.equal(after[0],before[1]);
  await page.reload({waitUntil:'networkidle'});assert.deepEqual(await page.evaluate(()=>getPlanDays().map(d=>d.moduleId)),after);
  const results=[{name:'native touch drag moves the whole module',passed:true},{name:'module order survives a real reload',passed:true}];
  await page.locator('#planTemplateCollapseBtn').click();
  await page.locator('#planModuleSelect').selectOption('pullup_back');
  const baseline=await page.evaluate(()=>getPlanTemplate().days[1].items);
  await page.locator('#pe-rows').evaluate(el=>el.scrollIntoView({behavior:'instant',block:'start'}));
  await checkGrip('[data-item-drag]');
  const items=()=>page.locator('#pe-rows .pe-edit span').allTextContents();
  const initial=await items();
  const center=async selector=>{const r=await page.locator(selector).boundingBox();return {x:r.x+r.width/2,y:r.y+r.height/2};};
  const send=(type,point)=>cdp.send('Input.dispatchTouchEvent',{type:'touch'+type,touchPoints:point?[point]:[]});
  async function drag(start,end,cancel=false){
    await send('Start',start);
    for(let n=1;n<=10;n++)await send('Move',{x:start.x+(end.x-start.x)*n/10,y:start.y+(end.y-start.y)*n/10});
    await send(cancel?'Cancel':'End');
  }
  const first=await center('[data-item-drag="0"]'),third=await center('[data-item-drag="2"]');
  await drag(first,third,true);
  assert.deepEqual(await items(),initial);
  await drag(first,third);
  const sorted=[...initial.slice(1,3),initial[0],...initial.slice(3)];
  assert.deepEqual(await items(),sorted);
  assert.deepEqual(await page.evaluate(()=>getPlanTemplate().days[1].items),baseline);
  results.push({name:'editor drag and cancel preserve draft scope',passed:true});
  const remove=page.locator('#pe-rows [data-remove="0"]');
  assert.equal(await page.locator('#pe-rows [data-move],#pe-rows [data-remove]:visible').count(),0);
  const swipeStart=await center('[data-reps="0"]'),swipeEnd={x:swipeStart.x-85,y:swipeStart.y+3};
  await drag(swipeStart,swipeEnd,true);
  assert.equal(await remove.isVisible(),false);
  await drag(swipeStart,swipeEnd);
  assert.ok(await remove.isVisible(),"Left swipe exposes delete");
  assert.equal(await remove.textContent(),"");
  assert.equal(await remove.locator('svg').count(),1);
  assert.deepEqual(await items(),sorted,"Swiping alone must never delete");
  await drag(swipeEnd,swipeStart);
  assert.equal(await remove.isVisible(),false);
  await drag(swipeStart,swipeEnd);
  await remove.tap();
  assert.deepEqual(await items(),sorted.slice(1));
  assert.deepEqual(await page.evaluate(()=>getPlanTemplate().days[1].items),baseline);
  results.push({name:'swipe reveal, reverse, cancel and explicit deletion',passed:true});
  await page.locator('#pe-discard').click();
  assert.deepEqual(await items(),initial);
  for(const width of [320,360,390,430]){
   await page.setViewportSize({width,height:844});
   await page.evaluate(()=>{switchTab('plan',false);if(document.getElementById('weeklyScheduleBody').hidden)document.getElementById('weeklyScheduleCollapseBtn').click();if(document.getElementById('planTemplateBody').classList.contains('collapsed'))document.getElementById('planTemplateCollapseBtn').click();});
   await checkGrip('[data-week-drag]');
   await checkGrip('[data-item-drag]');
   const failures=await page.evaluate(()=>{
    const controls=[...document.querySelectorAll('#weeklyScheduleCard button,#weeklyScheduleCard select,#visualPlanEditor button,#visualPlanEditor input,#visualPlanEditor textarea,#planModuleSelect,#te-plan-map .te-muscle-list button,#planContainer .day-panel.active .te-record-open')].filter(e=>e.getClientRects().length);
    return controls.filter(e=>{const r=e.getBoundingClientRect();return r.left<-.5||r.right>innerWidth+.5||(e.tagName==='BUTTON'&&e.scrollWidth>e.clientWidth+2);}).map(e=>({html:e.outerHTML.slice(0,170),width:e.clientWidth,scroll:e.scrollWidth}));
   });
   assert.deepEqual(failures,[],`${width}px layout`);results.push({name:`${width}px controls fit viewport`,passed:true});
   for(const tab of ['record','history','tools']){
    await page.evaluate(tab=>switchTab(tab,false),tab);
    const overflow=await page.evaluate(()=>[...document.querySelectorAll('.section.active button,.section.active input,.section.active select,.section.active textarea')].filter(e=>e.getClientRects().length).filter(e=>e.getBoundingClientRect().right>innerWidth+1||e.getBoundingClientRect().left< -1).map(e=>e.outerHTML.slice(0,140)));
    assert.deepEqual(overflow,[],`${width}px ${tab} controls`);
   }
  }
  console.log(JSON.stringify(results));
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
