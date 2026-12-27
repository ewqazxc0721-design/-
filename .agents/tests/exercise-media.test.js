const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const M=require('../../exercise-media.js'),root=path.resolve(__dirname,'../..');
const manifest=JSON.parse(fs.readFileSync(path.join(root,'训练动作库/media-manifest.json'),'utf8'));
const batchReceiptPath=path.join(root,'media-review/2026-11-10-batch-2/approval-receipt.json');
const batchApproved=fs.existsSync(batchReceiptPath)?JSON.parse(fs.readFileSync(batchReceiptPath,'utf8')).samples:[];
test('media rendering stages the poster without eagerly fetching animations',()=>{
 const html=M.render({path:'gifs/a.gif',label:'<img onerror=bad>'});
 assert.match(html,/data-exercise-media="gifs\/a.gif"/);assert.doesNotMatch(html,/src="gifs\/a.gif"/);assert.doesNotMatch(html,/<img onerror/);assert.match(html,/&lt;img/);
});
test('reduced motion and data saving require deliberate animation playback',()=>{
 assert.equal(M.shouldAutoPlay({saveData:true}),false);assert.equal(M.shouldAutoPlay({reducedMotion:true}),false);assert.equal(M.shouldAutoPlay({}),true);
});
const catalogue=JSON.parse(fs.readFileSync(path.join(root,'训练动作库/actions.json'),'utf8')).actions;
const rollout=JSON.parse(fs.readFileSync(path.join(root,'media-review/2026-12-19-ai/release-review.json'),'utf8'));
test('the entire library uses individually identified AI animations with smaller delivery formats',()=>{
 assert.equal(catalogue.length,204);assert.equal(batchApproved.length,40);
 assert.equal(rollout.samples.length,72);assert.equal(rollout.userIndividuallyReviewed,false);
 assert.equal(rollout.samples.filter(s=>s.role==='primary').length,69);
 assert.equal(rollout.samples.filter(s=>s.role==='variant').length,2);
 const active=catalogue.flatMap(a=>[a.media,...(a.media.variants||[])]).map(m=>m.path);
 assert.equal(active.length,206);
 const legacy=rollout.samples.filter(s=>s.role==='legacy-alias');
 assert.deepEqual(legacy.map(s=>s.exerciseKey),['band-curl']);
 assert.deepEqual([...active,...legacy.map(s=>s.path)].sort(),Object.keys(manifest.assets).sort());
 let gif=0,webp=0,avif=0;
 for(const [key,a] of Object.entries(manifest.assets)){
  assert.match(key,/^gifs\/ai_.*\.gif$/);
  assert.deepEqual([a.width,a.height,a.loop],[360,360,0]);
  assert.ok(a.frames>1&&a.durationMs>0);
  for(const [file,bytes] of [[key,a.sourceBytes],[a.fallback,a.fallbackBytes||a.sourceBytes],[a.avif,a.avifBytes],[a.animation,a.animationBytes],[a.poster,a.posterBytes]]){
   assert.equal(fs.statSync(path.join(root,file)).size,bytes);
  }
  assert.equal(M.assetFor('./'+key,manifest),a);
  assert.ok(a.avifBytes<a.animationBytes,key);
  assert.ok(a.animationBytes<=(a.fallbackBytes||a.sourceBytes),key);assert.ok(a.sourceSha256.length===64);
  gif+=a.fallbackBytes||a.sourceBytes;webp+=a.animationBytes;avif+=a.avifBytes;
 }
 assert.ok(webp<gif*.6);assert.ok(avif<webp*.5);
});
test('street diagrams cover 94 separate movements with reviewed poses and matching playback timing',()=>{
 const dir=path.join(root,'media-review/2026-12-27-anatomy');
 const review=JSON.parse(fs.readFileSync(path.join(dir,'release-review.json'),'utf8'));
 const generation=JSON.parse(fs.readFileSync(path.join(dir,'generation.json'),'utf8'));
 const actions=catalogue.filter(a=>a.normalizationTags.includes('street-skill'));
 assert.equal(actions.length,94);
 assert.equal(review.userIndividuallyReviewed,false);
 assert.deepEqual(review.samples.map(s=>s.exerciseKey),actions.map(a=>a.exerciseKey));
 assert.equal(new Set(review.samples.map(s=>s.sourceSha256)).size,94);
 assert.equal(generation.sequences.length,94);
 for(const [i,a] of actions.entries()){
  const seq=generation.sequences[i],s=review.samples[i],entry=manifest.assets[s.path];
  assert.equal(s.exerciseKey,a.exerciseKey);
  assert.equal(seq.sampleId,s.sampleId);
  assert.equal(entry.sourceSha256,s.sourceSha256);
  assert.deepEqual(s.primaryMuscles,a.primaryMuscles);
  assert.deepEqual(s.secondaryMuscles,a.secondaryMuscles);
  assert.ok(s.visualCheck.length>10);
  const sheet=generation.sheets[seq.sheet];
  assert.match(sheet.sheetSha256,/^[0-9a-f]{64}$/);
  assert.ok(sheet.prompt.length>100);
  assert.equal(seq.cells.length,entry.frames);
  assert.ok(seq.cells.every(id=>Number.isInteger(id)&&id>=0&&id<sheet.columns*sheet.rows*2));
  assert.ok(seq.posterFrame>=0&&seq.posterFrame<entry.frames);
  if(a.recordingMode==='time')assert.ok(seq.durationMs[seq.posterFrame]>=1500);
  assert.equal(s.name,a.displayName);
  assert.equal(a.media.reviewSampleId,seq.sampleId);
  assert.equal(a.media.path,s.path);
  assert.equal(a.mediaMatch,'exact');
  assert.equal(a.instructions.length,4);
  assert.equal(a.guide.diagram,a.instructions.join('\n'));
  assert.ok(a.guide.cautions.length>=2&&a.description&&a.englishName);
  assert.equal(new URL(a.provenance.url).protocol,'https:');
  assert.equal(seq.frames,entry.frames);
  assert.equal(seq.order.length,entry.frames);
  assert.equal(seq.durationMs.length,entry.frames);
  assert.ok(seq.durationMs.every(t=>t>0&&t%10===0));
  assert.equal(seq.durationMs.reduce((x,y)=>x+y,0),entry.durationMs);
  const negative=a.exerciseKey.endsWith('-negative');
  assert.equal(seq.motion,negative?'eccentric':a.recordingMode==='time'?'hold':'dynamic');
  assert.equal(seq.order[0],0);
  assert.equal(seq.order.at(-1),negative?seq.frames-1:1);
  assert.ok(seq.order.slice(1).every((v,j)=>Math.abs(v-seq.order[j])===1));
  if(a.exerciseKey==='oap-typewriter'){
   // Pull to centre, travel to both sides with a centre stop, then lower.
   assert.deepEqual(seq.cells,[0,1,2,3,5,6,7,6,5,3,13,14,15,14,13,3,2,1]);
  }else if(a.exerciseKey.endsWith('-switches')){
   // Each leg extends and returns to tuck once per loop.
   assert.deepEqual(seq.order,[0,1,2,3,2,1,0,1,2,3,2,1]);
   assert.deepEqual(seq.cells,a.exerciseKey==='fl-switches'
    ?[0,1,2,3,2,1,4,5,6,7,6,5]:[3,2,1,0,1,2,4,5,6,7,6,5]);
  }else{
   const poses=seq.cells.slice(0,Math.max(...seq.order)+1);
   assert.deepEqual(seq.cells,seq.order.map(i=>poses[i]));
   if(negative)assert.equal(new Set(seq.cells).size,entry.frames);
  }
 }
});
test('each generated sequence maps to the recorded keyframes, playback durations and source files',()=>{
 const generation=JSON.parse(fs.readFileSync(path.join(root,'media-review/2026-12-19-ai/generation.json'),'utf8'));
 const sequences=new Map(generation.sequences.map(item=>[item.sampleId,item]));
 assert.equal(sequences.size,rollout.samples.length);
 for(const sample of rollout.samples){
  const sequence=sequences.get(sample.sampleId),asset=manifest.assets[sample.path];
  assert.equal(sequence.frames,asset.frames);
  assert.equal(sequence.durationMs.length,asset.frames);
  assert.equal(sequence.durationMs.reduce((x,y)=>x+y,0),asset.durationMs);
  assert.ok(sequence.durationMs.every(t=>t>0&&t%10===0));
  assert.equal(sequence.keyframes.length,sequence.sheets.length);
  assert.equal(sequence.keyframes.flatMap(k=>k.order).length,asset.frames);
  sequence.keyframes.forEach((k,i)=>{
   const sheet=generation.sheets[sequence.sheets[i]];
   assert.match(sheet.sheetSha256,/^[a-f0-9]{64}$/);
   assert.ok(sheet.prompt.length>0&&k.order.every(n=>n>=0&&n<k.cells.length+k.mirroredCells.length));
  });
 }
 const expected=new Set(Object.entries(manifest.assets).flatMap(([name,a])=>[name,a.avif,a.animation,a.poster,a.fallback]));
 const actual=['gifs','gifs/optimized'].flatMap(folder=>fs.readdirSync(path.join(root,folder))
  .filter(f=>/\.(?:gif|avif|webp)$/i.test(f)).map(f=>folder+'/'+f));
 assert.deepEqual(new Set(actual),expected);
});
test('every production path and derivative matches a signed-off sample or the explicit batch release review',()=>{
 require('../scripts/audit-exercise-library.js').audit();
 const first=JSON.parse(fs.readFileSync(path.join(root,'media-review/2026-11-10/review.json'),'utf8'));
 assert.equal(first.approved,true);assert.equal(first.samples.find(s=>s.id==='ai-knee').status,'rejected');
 const receipt=JSON.parse(fs.readFileSync(path.join(root,'media-review/2026-11-10/approval-receipt.json'),'utf8'));
 assert.deepEqual(receipt.samples.map(s=>s.sampleId).sort(),['ai-knee-v2','existing-bench','existing-knee']);
 for(const a of catalogue)for(const media of [a.media,...(a.media.variants||[])]){
  assert.equal(media.approvalStatus,'approved');assert.ok(!media.sourceUrl);
  assert.doesNotMatch(media.path,/media-review|ai-draft/);assert.match(media.path,/^gifs\/ai_/);
  assert.ok(!['existing-knee','existing-bench','ai-knee'].includes(media.reviewSampleId));
 }
});
test('alternate views load one selected image and exclude pending candidates',()=>{
 const knee=catalogue.find(a=>a.exerciseKey==='opengym-3211');
 const html=M.render(knee.media);assert.match(html,/AI 肌群高亮/);assert.match(html,/AI 侧面/);
 assert.equal((html.match(/data-exercise-media="/g)||[]).length,1);assert.equal((html.match(/data-exercise-media-choice=/g)||[]).length,2);assert.doesNotMatch(html,/src="gifs\//);
 const blocked=M.render({...knee.media,variants:[{path:'gifs/unreviewed.gif',approvalStatus:'pending'}]});assert.doesNotMatch(blocked,/unreviewed/);
 const bridge=catalogue.find(a=>a.exerciseKey==='table-bridge');
 assert.match(M.render(bridge.media),/桌桥预备/);assert.notEqual(bridge.media.path,bridge.media.variants[0].path);
});
test('AVIF playback requires an actual second frame and releases the decoder',async()=>{
 let decoded=[],closed=0,framesClosed=0;
 const win={atob,setTimeout,clearTimeout,ImageDecoder:class{
  constructor({type,data,preferAnimation}){
   assert.equal(type,'image/avif');assert.ok(data.length>500&&preferAnimation);
   this.tracks={ready:Promise.resolve(),selectedTrack:{animated:true,frameCount:2}};
  }
  async decode({frameIndex}){decoded.push(frameIndex);return {image:{close(){framesClosed++;}}};}
  close(){closed++;}
 }};
 assert.equal(await M.canAnimateAVIF(win),true);assert.deepEqual(decoded,[1]);assert.deepEqual([closed,framesClosed],[1,1]);
 const Decoder=win.ImageDecoder;
 win.ImageDecoder=class extends Decoder{constructor(args){super(args);this.tracks.selectedTrack.frameCount=1;}};
 assert.equal(await M.canAnimateAVIF(win),false);assert.deepEqual(decoded,[1]);
 win.ImageDecoder=class extends Decoder{async decode(){throw Error('unsupported');}};
 assert.equal(await M.canAnimateAVIF(win),false);
 win.ImageDecoder=class extends Decoder{async decode(){return new Promise(()=>{});}};
 assert.equal(await M.canAnimateAVIF(win),false);assert.equal(closed,4);
 assert.equal(await M.canAnimateAVIF({}),false);
});
test('delivery sources prefer AVIF when available, then WebP, then the compressed GIF',()=>{
 const asset={avif:'a.avif',animation:'a.webp',fallback:'a.gif'};
 assert.deepEqual(M.sourcesFor(asset,true,'a.gif'),['a.avif','a.webp','a.gif']);
 assert.deepEqual(M.sourcesFor(asset,false,'old.gif'),['a.webp','a.gif','old.gif']);
 assert.deepEqual(M.sourcesFor({animation:'a.gif',fallback:'a.gif'},false),['a.gif']);
});
function worker(initial={},failWrites=false,{offline=false}={}){
 const stores=new Map(Object.entries(initial).map(([name,map])=>[name,new Map(Object.entries(map))])),handlers={},counts={network:0,claimed:0};
 const k=request=>typeof request==='string'?request:request.url;
 const caches={keys:async()=>Array.from(stores.keys()),delete:async name=>stores.delete(name),match:async (request,options={})=>{for(const [name,map] of stores){if(options.cacheName&&options.cacheName!==name)continue;const response=map.get(k(request));if(response)return response.clone();}},open:async name=>{if(!stores.has(name))stores.set(name,new Map());const map=stores.get(name);return {keys:async()=>Array.from(map.keys()).map(url=>({url})),match:async request=>map.get(k(request)),put:async(request,response)=>{if(failWrites)throw new Error('quota');map.set(k(request),response);},addAll:async()=>{}};}};
 const self={location:{origin:'https://fitness.test',href:'https://fitness.test/-/sw.js'},clients:{claim:async()=>{counts.claimed++;}},addEventListener:(name,fn)=>handlers[name]=fn};
 vm.runInNewContext(fs.readFileSync(path.join(root,'sw.js'),'utf8'),{self,caches,URL,Response,fetch:async()=>{counts.network++;if(offline)throw new Error('offline');return new Response('new animation',{status:200});}});
 return {handlers,stores,counts};
}
test('upgrades leave unrelated caches intact and prefer current HTML after failed media migration',async()=>{
 const current=fs.readFileSync(path.join(root,'sw.js'),'utf8').match(/const CACHE_NAME = "([^"]+)"/)[1];
 const page='https://fitness.test/-/index.html',media='https://fitness.test/-/gifs/a.gif';
 const w=worker({
   'unrelated-app':{'https://fitness.test/other/':new Response('other')},
   'gain-tracker-pwa-v78-independent-checks':{[page]:new Response('old'),[media]:new Response('animation')},
   [current]:{[page]:new Response('current')}
 },true,{offline:true});
 let activation,result;
 w.handlers.activate({waitUntil:value=>{activation=value;}});await activation;
 assert.equal(w.stores.has('unrelated-app'),true);
 w.handlers.fetch({request:{url:page,method:'GET',mode:'navigate',destination:'document'},respondWith:value=>{result=value;}});
 assert.equal(await (await result).text(),'current');
 w.handlers.fetch({request:{url:media,method:'GET',destination:'image'},respondWith:value=>{result=value;}});
 assert.equal(await (await result).text(),'animation');
});
test('a failed cache write or navigation preload still delivers the network response',async()=>{
 const w=worker({},true);
 for(const [path,destination] of [['icons/app-icon.svg','image'],['training-app.js?v=test','script'],['','document']]){
   const waits=[];let result;
   w.handlers.fetch({
     request:{url:'https://fitness.test/-/'+path,method:'GET',destination,mode:path?'cors':'navigate'},
     preloadResponse:path?undefined:Promise.reject(Error('preload offline')),
     respondWith:value=>{result=value;},waitUntil:value=>waits.push(value)
   });
   assert.equal(await (await result).text(),'new animation');
   await Promise.all(waits);
 }
 assert.equal(w.counts.network,3);
});
test('cached animations are reused without a background network request',async()=>{
 const url='https://fitness.test/-/gifs/optimized/test.webp',w=worker({'gain-exercise-media-v1':{[url]:new Response('cached animation')}});let result;
 w.handlers.fetch({request:{url,method:'GET',destination:'image'},respondWith:value=>{result=value;}});
 assert.equal(await (await result).text(),'cached animation');assert.equal(w.counts.network,0);
});
test('core cache upgrades migrate and retain previously downloaded exercise media',async()=>{
 const url='https://fitness.test/-/gifs/0662.gif',w=worker({'gain-tracker-pwa-v78-independent-checks':{[url]:new Response('existing media')}});let done;
 w.handlers.activate({waitUntil:value=>{done=value;}});await done;
 assert.equal(w.stores.has('gain-tracker-pwa-v78-independent-checks'),false);assert.equal(await w.stores.get('gain-exercise-media-v1').get(url).text(),'existing media');
});
test('cache quota failure still displays the successfully downloaded animation',async()=>{
 const url='https://fitness.test/-/gifs/optimized/new.webp',w=worker({},true);let result;
 w.handlers.fetch({request:{url,method:'GET',destination:'image'},respondWith:value=>{result=value;}});
 assert.equal(await (await result).text(),'new animation');assert.equal(w.counts.network,1);
});

test('cache quota during upgrade retains original media and still activates',async()=>{
 const url='https://fitness.test/-/gifs/existing.gif',w=worker({'gain-tracker-pwa-v78-independent-checks':{[url]:new Response('original')}},true);let done;
 w.handlers.activate({waitUntil:value=>{done=value;}});await done;
 assert.equal(w.counts.claimed,1);assert.equal(w.stores.has('gain-tracker-pwa-v78-independent-checks'),true);assert.equal(await w.stores.get('gain-tracker-pwa-v78-independent-checks').get(url).text(),'original');
});

test('media retained after a failed cache migration remains available offline',async()=>{
 const url='https://fitness.test/-/gifs/existing.gif',w=worker({'gain-tracker-pwa-v78-independent-checks':{[url]:new Response('original')}},true,{offline:true});let done,result;
 w.handlers.activate({waitUntil:value=>{done=value;}});await done;
 w.handlers.fetch({request:{url,method:'GET',destination:'image'},respondWith:value=>{result=value;}});
 assert.equal(await (await result).text(),'original');assert.equal(w.counts.network,0);assert.equal(w.counts.claimed,1);
});

test('tab resume only restarts visible animations and hidden observer events cannot play',async()=>{
 let intersect;const listeners={},boxes=[0,1].map(i=>{
  const element=()=>({hidden:false,style:{},setAttribute(){},removeAttribute(name){delete this[name];}});
  const children={'.exercise-media-poster':element(),'.exercise-media-animation':element(),'.exercise-media-toggle':element(),'.exercise-media-placeholder':element(),'.exercise-media-stage':element()};
  return {dataset:{exerciseMedia:`gifs/${i}.gif`},isConnected:true,querySelector:selector=>children[selector],getClientRects:()=>[{}],getBoundingClientRect:()=>({width:360,height:360,top:i?2000:0,bottom:i?2360:360,left:0,right:360})};
 });
 const doc={readyState:'complete',hidden:false,body:{},querySelectorAll:()=>boxes,addEventListener:(name,callback)=>{listeners[name]=callback;}};
 const win={document:doc,navigator:{},innerWidth:500,innerHeight:800,matchMedia:()=>({matches:false}),fetch:async()=>({ok:true,json:async()=>({assets:{}})}),MutationObserver:class{observe(){}},IntersectionObserver:class{constructor(callback){intersect=callback;}observe(){}unobserve(){}}};
 M.mount(win);await new Promise(resolve=>setImmediate(resolve));
 intersect([{target:boxes[0],isIntersecting:true},{target:boxes[1],isIntersecting:false}]);
 assert.equal(boxes[0].querySelector('.exercise-media-animation').src,'gifs/0.gif');
 doc.hidden=true;listeners.visibilitychange();assert.equal(boxes[0].querySelector('.exercise-media-animation').src,undefined);
 intersect([{target:boxes[0],isIntersecting:true}]);assert.equal(boxes[0].querySelector('.exercise-media-animation').src,undefined);
 doc.hidden=false;listeners.visibilitychange();assert.equal(boxes[0].querySelector('.exercise-media-animation').src,'gifs/0.gif');assert.equal(boxes[1].querySelector('.exercise-media-animation').src,undefined);
});

function mediaFixture({reduced=false,saveData=false,unavailable=false,decoder}={}){
 let intersect,removed;
 const image=()=>({style:{},hidden:false,attrs:{},setAttribute(k,v){this.attrs[k]=v;},removeAttribute(k){delete this[k];}});
 const poster=image(),animation=image(),button=image(),stage=image(),placeholder=image();
 const children={'.exercise-media-poster':poster,'.exercise-media-animation':animation,'.exercise-media-toggle':button,'.exercise-media-placeholder':placeholder,'.exercise-media-stage':stage};
 const path='gifs/source.gif';
 const box={nodeType:1,matches:()=>true,querySelectorAll:()=>[],dataset:{exerciseMedia:path},isConnected:true,querySelector:q=>children[q]};
 const doc={readyState:'complete',hidden:false,body:{},querySelectorAll:()=>[box],addEventListener(){}};
 const sources={avif:'light.avif',animation:'light.webp',fallback:'fallback.gif',poster:'poster.webp',frames:14};
 const win={document:doc,atob,setTimeout,clearTimeout,ImageDecoder:decoder,navigator:{connection:{saveData}},matchMedia:()=>({matches:reduced}),
  fetch:async()=>({ok:!unavailable,json:async()=>({assets:{[path]:sources}})}),
  MutationObserver:class{constructor(cb){removed=cb;}observe(){}},
  IntersectionObserver:class{constructor(cb){intersect=cb;}observe(){}unobserve(){}}};
 M.mount(win);
 return {animation,poster,button,placeholder,show:()=>intersect([{target:box,isIntersecting:true}]),click:()=>button.onclick({preventDefault(){},stopPropagation(){}}),
  remove:()=>{box.isConnected=false;removed([{removedNodes:[box],addedNodes:[]}]);}};
}
const settled=()=>new Promise(resolve=>setImmediate(resolve));
test('entering the library warms only the manifest once and data saver skips prefetch',async()=>{
 for(const saveData of [false,true]){
  const requests=[];
  const doc={readyState:'complete',body:{},querySelectorAll:()=>[],addEventListener(){}};
  const win={document:doc,navigator:{connection:{saveData}},MutationObserver:class{observe(){}},
   fetch:async(path,options)=>{requests.push({path,options});return {ok:true,json:async()=>({assets:{}})};}};
  const controller=M.mount(win);assert.equal(requests.length,0);
  await Promise.all([controller.prepare(),controller.prepare()]);await controller.prepare();
  assert.equal(requests.length,saveData?0:1);
  if(!saveData){
   const {path,options}=requests[0];assert.match(path,/media-manifest\.json\?v=/);assert.equal(options.cache,'force-cache');
   assert.ok(fs.readFileSync(require('node:path').join(root,'sw.js'),'utf8').includes(path));
  }
 }
});
test('an unavailable preload retries the manifest on the first real card',async()=>{
 let calls=0,onChanges;
 const doc={readyState:'complete',body:{},querySelectorAll:()=>[],addEventListener(){}};
 const win={document:doc,navigator:{connection:{saveData:false}},MutationObserver:class{constructor(cb){onChanges=cb;}observe(){}},
  fetch:async()=>{calls++;if(calls===1)throw Error('offline');return {ok:true,json:async()=>({assets:{'a.gif':{poster:'cover.webp',animation:'light.webp',frames:3}}})};}};
 const controller=M.mount(win);await controller.prepare();assert.equal(calls,1);
 const poster={},box={nodeType:1,matches:()=>true,querySelectorAll:()=>[],isConnected:true,dataset:{exerciseMedia:'a.gif'},
  querySelector:selector=>selector==='.exercise-media-poster'?poster:{style:{}},
  getBoundingClientRect:()=>({width:0,height:0})};
 onChanges([{removedNodes:[],addedNodes:[box]}]);await settled();
 assert.equal(calls,2);assert.equal(poster.src,'cover.webp');
});
test('a missing manifest cannot make an animated GIF play as a reduced-motion poster',async()=>{
 for(const config of [{saveData:true},{reduced:true}]){
  const f=mediaFixture({...config,unavailable:true});await settled();f.show();await settled();
  assert.ok(!f.poster.src&&!f.animation.src);f.click();assert.equal(f.animation.src,'gifs/source.gif');
  f.animation.onload();f.click();assert.ok(!f.animation.src);
  assert.ok(f.poster.hidden&&!f.placeholder.hidden);
 }
});
test('a missing poster never leaves a broken image after pausing or retrying',async()=>{
 const f=mediaFixture({reduced:true});await settled();f.show();
 f.poster.onerror();assert.ok(f.poster.hidden&&!f.placeholder.hidden);
 f.click();await settled();f.animation.onload();assert.ok(f.placeholder.hidden);
 f.click();assert.ok(f.poster.hidden&&!f.placeholder.hidden);
 f.click();await settled();for(let n=0;n<3;n++)f.animation.onerror();
 assert.ok(f.poster.hidden&&!f.placeholder.hidden);assert.equal(f.button.textContent,'重试动图');
});
test('animation failures try each available format once, then allow manual retry',async()=>{
 let probeCount=0;
 class Animated{
  constructor(){probeCount++;this.tracks={ready:Promise.resolve(),selectedTrack:{animated:true,frameCount:2}};}
  async decode(){return {image:{close(){}}};}close(){}
 }
 const f=mediaFixture({decoder:Animated});await settled();f.show();await settled();
 assert.equal(f.poster.src,'poster.webp');assert.equal(f.animation.src,'light.avif');
 for(const src of ['light.webp','fallback.gif','gifs/source.gif']){f.animation.onerror();assert.equal(f.animation.src,src);}
 f.animation.onerror();assert.ok(!f.animation.src);assert.equal(f.button.textContent,'重试动图');
 f.click();await settled();assert.equal(f.animation.src,'light.avif');assert.equal(probeCount,1);
 f.animation.onload();assert.equal(f.poster.hidden,true);f.remove();assert.ok(!f.animation.src);
});
test('a stale asynchronous codec check cannot restart a removed exercise',async()=>{
 let ready;const deferred=new Promise(resolve=>{ready=resolve;});
 const f=mediaFixture({decoder:class{
  constructor(){this.tracks={ready:deferred,selectedTrack:{animated:false,frameCount:1}};}
  close(){}
 }});
 await settled();f.show();f.remove();ready();await settled();assert.ok(!f.animation.src);
});
