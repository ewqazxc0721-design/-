const {chromium}=require('../skills/gstack/node_modules/playwright');
const assert=require('node:assert/strict'),fs=require('node:fs');
const base=process.argv[2]||'http://127.0.0.1:8765/';
(async()=>{const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});const checks=[];try{
 const context=await browser.newContext({serviceWorkers:'block',viewport:{width:390,height:844}}),page=await context.newPage(),requests=[];
 page.on('request',r=>{if(r.url().includes('/gifs/'))requests.push(r.url());});
 await page.goto(base,{waitUntil:'networkidle'});assert.equal(requests.length,0);
 const data=await page.evaluate(async()=>fetch('./训练动作库/actions.json',{cache:'no-store'}).then(r=>r.json()));assert.equal(data.actions.length,110);assert.equal(data.actions.filter(a=>!a.media?.path).length,0);
 const approved=data.actions.filter(a=>a.media?.approvalStatus==='approved');assert.equal(approved.length,110);
 for(const action of approved){
  await page.evaluate(key=>openExerciseLibraryGuideModal(key),action.exerciseKey);
  await page.waitForFunction(path=>{const box=document.querySelector('[data-exercise-media]'),img=box?.querySelector('.exercise-media-animation');return box?.dataset.exerciseMedia===path&&img?.naturalWidth>0&&!img.hidden;},action.media.path);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));checks.push({exerciseKey:action.exerciseKey,media:action.media.path,decoded:true});
  for(const variant of action.media.variants||[]){
   await page.locator('[data-exercise-media-choice="'+variant.path+'"]').click();
   await page.waitForFunction(path=>{const box=document.querySelector('[data-exercise-media]'),img=box?.querySelector('.exercise-media-animation');return box?.dataset.exerciseMedia===path&&img?.naturalWidth>0&&!img.hidden;},variant.path);
   checks.push({exerciseKey:action.exerciseKey,media:variant.path,decoded:true});
  }
 }
 assert.equal(checks.length,112);
 const legacy=JSON.parse(fs.readFileSync('media-review/2026-12-19-ai/release-review.json','utf8')).samples.find(s=>s.role==='legacy-alias');
 await page.evaluate(name=>openExerciseLibraryGuideModal(name),legacy.name);
 await page.waitForFunction(path=>{const box=document.querySelector('[data-exercise-media]'),img=box?.querySelector('.exercise-media-animation');return box?.dataset.exerciseMedia===path&&img?.naturalWidth===360&&!img.hidden;},legacy.path);
 checks.push({exerciseKey:legacy.exerciseKey,media:legacy.path,decoded:true});
 assert.equal(new Set(checks.map(c=>c.media)).size,113);
 for(const [width,height] of [[1103,965],[390,844],[844,390]]){
  await page.setViewportSize({width,height});
  await page.evaluate(()=>{
   const panel=document.getElementById('planGuideModalContent').parentElement;
   panel.scrollTop=panel.scrollHeight;
   document.getElementById('closePlanGuideModalBtn').click();
   openExerciseLibraryGuideModal('opengym-1246');
  });
  const scope='#planGuideModalContent [data-exercise-media]';
  for(const state of ['animation','poster']){
   if(state==='poster')await page.locator(scope+' .exercise-media-toggle').evaluate(btn=>btn.click());
   const selector=scope+' .exercise-media-'+state;
   await page.waitForFunction(s=>{
    const img=document.querySelector(s);
    return img?.naturalWidth>0&&!img.hidden&&img.getBoundingClientRect().width>0;
   },selector);
   const placement=await page.locator(selector).evaluate(img=>{
    const card=img.closest('[data-exercise-media]'),panel=document.getElementById('planGuideModalContent').parentElement;
    const center=node=>{const r=node.getBoundingClientRect();return r.left+r.width/2;};
    return {card:Math.abs(center(img)-center(card)),dialog:Math.abs(center(img)-center(panel)),scrollTop:panel.scrollTop};
   });
   assert.ok(placement.card<=0.5&&placement.dialog<=0.5&&placement.scrollTop===0,
    JSON.stringify({width,height,state,placement}));
  }
 }
 assert.ok(requests.every(u=>!u.includes('media-review/')&&!u.includes('ai-draft')));
 const out={base,actions:110,missing:0,catalogueAnimations:checks.length,checks,initialAnimationRequests:0,requests:requests.length,mutatedUserData:false};
 fs.writeFileSync(base.startsWith('http://127.0.0.1')?'docs/all-approved-media-browser-report.json':'docs/production-media-browser-report.json',JSON.stringify(out,null,2)+'\n');console.log(JSON.stringify({base,actions:110,missing:0,catalogueAnimations:checks.length,decoded:checks.length,mutatedUserData:false}));await context.close();
}finally{await browser.close();}})().catch(error=>{console.error(error);process.exitCode=1;});
