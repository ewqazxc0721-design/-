const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'../..');
const read=name=>JSON.parse(fs.readFileSync(path.join(root,name),'utf8'));
const reviewPath='media-review/2026-12-19-ai/release-review.json';
const streetReview='media-review/2026-12-27-anatomy/release-review.json';

function audit(){
 const data=read('训练动作库/actions.json');
 const regions=read('训练动作库/muscle-regions.json').regions;
 const raw=read('训练动作库/upstream-opengym.json');
 const {assets}=read('训练动作库/media-manifest.json');
 const review=read(reviewPath);
 const samples=['media-review/2026-11-10/approval-receipt.json','media-review/2026-11-10-batch-2/approval-receipt.json',reviewPath,streetReview]
   .flatMap(receiptPath=>read(receiptPath).samples.map(s=>({...s,receiptPath})));
 const keys=new Set(),errors=[],aliases=new Map(),used=new Set();
 function checkMedia(key,media,role){
  const source=media?.path;
  const entry=assets[source];
  const approval=samples.find(s=>s.sampleId===media?.reviewSampleId&&s.exerciseKey===key&&s.path===source&&s.receiptPath===media?.approvalReceipt);
  if(!entry||!approval||approval.decision!=='approve'||approval.kind!=='ai-generated'||media.approvalStatus!=='approved'||(approval.role&&approval.role!==role)){
   errors.push('媒体未关联到对应 AI 审核记录 '+key);return;
  }
  if(used.has(source))errors.push('动作重复使用同一演示 '+source);
  used.add(source);
  const delivered=[reviewPath,streetReview].includes(approval.receiptPath)?approval:review.previousRenditions.find(r=>r.path===source);
  if(!delivered||entry.sourceSha256!==approval.sourceSha256){errors.push('媒体摘要缺失或不匹配 '+key);return;}
  const files=[
   [source,approval.sourceSha256,entry.sourceBytes],
   [entry.animation,delivered.animationSha256,entry.animationBytes],
   [entry.avif,delivered.avifSha256,entry.avifBytes],
   [entry.poster,delivered.posterSha256,entry.posterBytes],
   [entry.fallback,delivered.fallbackSha256||approval.sourceSha256,entry.fallbackBytes||entry.sourceBytes]
  ];
  for(const [file,hash,size] of files){
   if(!/^gifs\/(?:optimized\/)?ai_[\w-]+\.(gif|webp|avif)$/.test(file)||!fs.existsSync(path.join(root,file))){errors.push('媒体路径无效 '+file);continue;}
   const content=fs.readFileSync(path.join(root,file));
   if(content.length!==size||crypto.createHash('sha256').update(content).digest('hex')!==hash)errors.push('审核后媒体被修改 '+file);
  }
 }
 for(const a of data.actions){
  if(keys.has(a.exerciseKey))errors.push('重复键 '+a.exerciseKey);keys.add(a.exerciseKey);
  if(!a.displayName||!a.instructions?.length||!a.guide?.diagram)errors.push('缺少说明 '+a.exerciseKey);
  if(!['reps','time'].includes(a.recordingMode))errors.push('未知计量 '+a.exerciseKey);
  for(const k of [...a.primaryMuscles,...a.secondaryMuscles])if(!regions[k])errors.push('未知肌群 '+a.exerciseKey+':'+k);
  checkMedia(a.exerciseKey,a.media,'primary');
  for(const variant of a.media?.variants||[])checkMedia(a.exerciseKey,variant,'variant');
  if(a.exerciseKey.startsWith('opengym-')){
   const id=a.provenance.upstreamId,source=raw.exercises[id];
   if(!source||source.name!==a.englishName||a.provenance.commit!==raw.commit)errors.push('上游身份不匹配 '+a.exerciseKey);
  }
  for(const alias of a.aliases||[]){const l=aliases.get(alias)||[];l.push(a.exerciseKey);aliases.set(alias,l);}
  if(JSON.stringify(a).includes('\uFFFD'))errors.push('无效编码 '+a.exerciseKey);
 }
 // The original in-app fallback map also covers a legacy band curl, outside the active catalogue.
 const app=fs.readFileSync(path.join(root,'training-app.js'),'utf8');
 const map=app.split('const EXERCISE_GIF_MAP = {')[1].split('    };')[0];
 const entries=Array.from(map.matchAll(/"([^"]+)": \{ gif:"([^"]+)"/g));
 for(const s of review.samples.filter(s=>s.role==='legacy-alias')){
  const gif=entries.find(([,name])=>name===s.name)?.[2];
  checkMedia(s.exerciseKey,{path:'gifs/'+gif,approvalReceipt:reviewPath,reviewSampleId:s.sampleId,approvalStatus:'approved'},s.role);
 }
 for(const [,name,gif] of entries)if(!used.has('gifs/'+gif))errors.push('旧计划映射缺少已验证动图 '+name);
 for(const name of Object.keys(assets))if(!used.has(name))errors.push('清单中存在未关联媒体 '+name);
 if(errors.length)throw new Error(errors.join('\n'));
 const ambiguities=Array.from(aliases).filter(([,keys])=>new Set(keys).size>1);
 console.log(`动作库检查通过，共 ${keys.size} 条动作，${used.size} 个 AI 动图，${ambiguities.length} 个精确别名需保留歧义处理。`);
 return {data,ambiguities};
}
if(require.main===module){try{audit();}catch(e){console.error(e.message);process.exitCode=1;}}
module.exports={audit};
