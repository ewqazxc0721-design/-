'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const uiSource=fs.readFileSync(path.join(__dirname,'..','..','training-workout-ui.js'),'utf8');

// Exercise the actual event handlers with an isolated dialog surface. No real
// Supabase, user data, external packages, or training storage are involved.
const plan={id:'p',date:'2026-11-20',kind:'plan',title:'训练计划',reason:'影响已完成的深蹲',
  local:'深蹲 2 组',cloud:'臀桥 2 组',actual:'深蹲 16 次',options:[
    {value:'local',label:'保留本机',effect:'两端保留深蹲'},
    {value:'cloud',label:'保留云端',effect:'深蹲 16 次保留，臀桥 0 / 2'}
  ]};
const history={...plan,id:'h',kind:'history',title:'核对实际动作',reason:'计划和实练不一致',actual:'平板支撑 180 秒',
  options:[{value:'keep',label:'保留原记录',effect:'计入原有实练'},{value:'correct',label:'确认更正',effect:'确认是侧平板'}]};
function fixture(overrides={},api={}){
  const calls=[],report={status:'needs_review',token:'read-only-token',message:'有影响，暂缓同步',items:[plan],changes:['补填 1 组','改值 1 组'],...overrides};
  const core={
    async inspect(){calls.push(['inspect']);return structuredClone(report);},
    async preview(token,choices){calls.push(['preview',token,structuredClone(choices)]);return {token:'review-preview',changes:['本机 · 深蹲 → 臀桥']};},
    async undoPreview(id){calls.push(['undoPreview',id]);return {token:'undo-preview',changes:['云端 · 恢复到提交前']};},
    async commit(token){calls.push(['commit',token]);return {id:'receipt-01',canUndo:token==='review-preview',changes:['已核对实练，总组数未变']};},
    ...api
  };
  const listeners={addEventListener(){}};
  const window={...listeners,TrainingReview:core,TrainingWorkout:{wakeManager:()=>({}),draftStore:()=>({})}};
  const document={...listeners,querySelectorAll:()=>[]};
  const app={window,document,navigator:{},cloudAccount:'demo',localStorage:{},clearInterval,clearTimeout};
  vm.runInNewContext(uiSource,app);
  const node={focus(){},setAttribute(){},scrollTop:0};
  const button={};
  const overlay={dataset:{},querySelector:q=>q.includes('wo-cloud-commit')?button:node};
  const html={};
  const workout=window.createWorkoutUI({
    $:()=>overlay,esc:text=>String(text??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;'),
    openSheet(head,body,foot){Object.assign(html,{head,body,foot});button.disabled=foot.includes('disabled');}
  });
  return {calls,app,html,button,close:workout.closing,page:()=>overlay.dataset.workout,
    fire:(cmd,index=0)=>workout.click('wo-cloud-'+cmd,{...node,dataset:{index:String(index)}})};
}

test('directory groups dates, separates equipment, escapes labels and keeps handles out of markup',async()=>{
  const gear={...plan,id:'gear',kind:'equipment',date:'',title:'器材规格'};
  const earlier={...plan,id:'p2',date:'2026-11-19',title:'<img src=x>'};
  const a=fixture({items:[gear,plan,history,earlier]});
  await a.fire('inspect');
  assert.match(a.html.head,/同步冲突详情/);
  assert.match(a.html.body,/11-19.*&lt;img.*11-20.*训练计划.*实际动作.*我的器材.*规格/s);
  assert.equal(a.html.body.split('2026-11-20').length,2);
  assert.doesNotMatch(a.html.body,/<img|read-only-token/);
  assert.match(a.html.foot,/wo-cloud-preview[^>]*disabled/);
  a.fire('item',1);
  assert.match(a.html.body,/本机.*深蹲 2 组.*云端.*臀桥 2 组.*实际记录.*16 次/s);
  assert.doesNotMatch(a.html.body,/aria-pressed="true"/);
  assert.deepEqual(a.calls,[['inspect']]);
});

test('every item including history requires a decision and closing leaves no selection behind',async()=>{
  const a=fixture({items:[plan,history]});
  await a.fire('inspect');
  a.fire('item');a.fire('pick',1);a.fire('preview');
  assert.equal(a.page(),'cloud-detail');
  assert.match(a.html.body,/臀桥 0 \/ 2/);
  a.fire('next');
  assert.match(a.html.head,/核对历史实练/);
  assert.match(a.html.body,/实练来源.*训练目标/s);
  assert.match(a.html.body,/平板支撑 180 秒/);
  a.fire('pick');a.fire('pick');
  a.fire('list');
  assert.match(a.html.body,/已选 1 \/ 2/);
  assert.match(a.html.foot,/disabled/);
  a.fire('item',1);a.fire('pick',0);
  await a.fire('preview');
  assert.deepEqual(a.calls,[['inspect'],['preview','read-only-token',{p:'cloud',h:'keep'}]]);
  assert.match(a.html.body,/保留云端.*保留原记录.*深蹲 → 臀桥/s);
  assert.match(a.html.foot,/disabled/);
  assert.equal(a.close(),true);
  a.fire('commit');
  await a.fire('inspect');
  assert.match(a.html.body,/已选 0 \/ 2/);
  assert.equal(a.calls.filter(c=>c[0]==='commit').length,0);
});

test('preview must be acknowledged once, double taps do not submit twice and undo uses a separate token',async()=>{
  const a=fixture();
  await a.fire('inspect');a.fire('item');a.fire('pick',1);await a.fire('preview');
  assert.equal(a.page(),'cloud-preview');
  await a.fire('commit');
  assert.equal(a.calls.length,2);
  a.fire('ack');assert.equal(a.button.disabled,false);
  a.fire('ack');assert.equal(a.button.disabled,true);
  a.fire('ack');
  await Promise.all([a.fire('commit'),a.fire('commit')]);
  assert.equal(a.page(),'cloud-receipt');
  assert.match(a.html.body,/receipt-01/);
  assert.match(a.html.body,/wo-cloud-inspect.*重新核对/s);
  assert.doesNotMatch(a.html.body,/review-preview/);
  await a.fire('undo');
  assert.match(a.html.head,/撤销前预览/);
  assert.match(a.html.foot,/disabled/);
  a.fire('ack');await a.fire('commit');
  assert.deepEqual(a.calls.slice(2),[['commit','review-preview'],['undoPreview','receipt-01'],['commit','undo-preview']]);
  assert.doesNotMatch(a.html.foot,/预览撤销/);
});

test('missing baseline, incomplete decision sets or duplicate IDs do not offer a writable preview',async()=>{
  for(const patch of [{status:'missing_baseline'},{status:'blocked'},{status:'safe'},{status:'idle'}, {token:''},
    {items:[plan,{...history,options:[]}]},{items:[plan,plan]}]){
    const a=fixture(patch);
    await a.fire('inspect');
    assert.doesNotMatch(a.html.foot,/wo-cloud-preview/);
    a.fire('item');
    assert.doesNotMatch(a.html.body,/wo-cloud-pick/);
    a.fire('pick');await a.fire('preview');a.fire('commit');
    assert.deepEqual(a.calls,[['inspect']]);
  }
});

test('stale or indeterminate commit drops the preview and only permits a fresh inspection',async()=>{
  for(const error of [Object.assign(Error('版本已变更'),{code:'STALE'}),Error('untrusted-network-debug-data')]){
    let writes=0;
    const a=fixture({}, {async commit(){writes++;throw error;}});
    await a.fire('inspect');a.fire('item');a.fire('pick');await a.fire('preview');
    a.fire('ack');await a.fire('commit');
    assert.equal(a.page(),'cloud-error');
    assert.match(a.html.foot,/重新核对/);
    assert.doesNotMatch(a.html.body,/untrusted-network-debug-data/);
    assert.doesNotMatch(a.html.foot,/wo-cloud-commit/);
    a.fire('commit');a.fire('list');
    assert.equal(writes,1);
    await a.fire('inspect');
    assert.match(a.html.body,/已选 0 \/ 1/);
  }
});

test('late inspection after close or account switch cannot populate a new sheet',async()=>{
  let finish;
  const a=fixture({}, {inspect:()=>new Promise(resolve=>{finish=resolve;})});
  const first=a.fire('inspect'),resolveFirst=finish;
  a.close();
  const second=a.fire('inspect');
  resolveFirst({items:[plan],message:'old account'});
  await first;
  assert.equal(a.page(),'cloud-wait');
  a.app.cloudAccount='other';
  finish({items:[history],message:'old account'});
  await second;
  assert.equal(a.page(),'cloud-error');
  assert.doesNotMatch(a.html.body,/old account|核对实际动作/);
});

test('a previous receipt may be previewed after reopening, but a later edit must stop undo',async()=>{
  const receipt={id:'receipt-02',canUndo:true,at:'2026-11-20T12:00:00Z',changes:['上次保留了本机计划']};
  const a=fixture({items:[],status:'idle',receipt},{async undoPreview(){throw Error('撤销已暂停，该项目有新修改。');}});
  await a.fire('inspect');
  assert.match(a.html.body,/最近回执.*上次保留了本机计划.*预览撤销/s);
  await a.fire('undo');
  assert.match(a.html.body,/撤销已暂停/);
  assert.equal(a.page(),'cloud-error');
  assert.deepEqual(a.calls,[['inspect']]);
});

test('cancelling an undo from a new receipt restores the receipt without another write',async()=>{
  const a=fixture();
  await a.fire('inspect');a.fire('item');a.fire('pick');await a.fire('preview');
  a.fire('ack');await a.fire('commit');await a.fire('undo');
  a.fire('ack');a.fire('list');
  assert.equal(a.page(),'cloud-receipt');
  assert.match(a.html.body,/receipt-01/);
  assert.match(a.html.foot,/预览撤销/);
  a.fire('commit');
  assert.equal(a.calls.filter(c=>c[0]==='commit').length,1);
});

test('releasing an unconfirmed submission only acknowledges the review, with no undo action',async()=>{
  const item={...plan,id:'finish',kind:'other',title:'重新核对原版本',date:'',actual:'保留两端原状',
    options:[{value:'finish',label:'返回核对',effect:'取消未确认的提交'}]};
  const a=fixture({items:[item]},{async commit(){return {id:'pending',canUndo:false,changes:['不写入两端记录']};}});
  await a.fire('inspect');a.fire('item');a.fire('pick');await a.fire('preview');
  assert.deepEqual(a.calls.at(-1),['preview','read-only-token',{finish:'finish'}]);
  a.fire('ack');await a.fire('commit');
  assert.match(a.html.head,/已完成核对/);
  assert.match(a.html.body,/不写入两端记录.*重新核对/s);
  assert.doesNotMatch(a.html.foot,/预览撤销/);
});

test('direction shortcut selects only contested items and still requires the preview confirmation',async()=>{
  for(const [cmd,choice] of [['local','local'],['remote','cloud']]){
    const a=fixture({bulk:true});
    await a.fire('inspect');assert.match(a.html.body,/以本机为准.*以云端为准/s);
    await a.fire(cmd);
    assert.deepEqual(a.calls.at(-1),['preview','read-only-token',{p:choice}]);
    assert.equal(a.page(),'cloud-preview');assert.equal(a.button.disabled,true);
    await a.fire('commit');assert.equal(a.calls.length,2);
    a.fire('ack');await a.fire('commit');assert.equal(a.calls.filter(r=>r[0]==='commit').length,1);
  }
});
test('an unavailable baseline offers a download, not a silent upload or auto-selection',async()=>{
  const a=fixture({status:'missing_baseline',items:[],changes:[]},{
    replacementPreview:async mode=>({token:'replace-token',changes:['目标为当前测试账号',mode]})
  });
  await a.fire('inspect');assert.match(a.html.body,/下载云端副本/);
  assert.doesNotMatch(a.html.body,/以本机为准|以云端为准/);
  await a.fire('download');assert.match(a.html.body,/download/);assert.equal(a.button.disabled,true);
  a.app.confirm=()=>false;a.fire('ack');await a.fire('commit');
  assert.equal(a.calls.length,1);
  a.app.confirm=()=>true;await a.fire('commit');assert.equal(a.calls.length,2);
});

test('same-day guest training requires an explicit choice and the same session never appends',async()=>{
  const a=fixture(),committed=[];
  a.app.window.TrainingCopies={
    async list(){return {guests:[],kind:'guest',account:'演示账号',token:'demo',items:[
      {type:'date',title:'同日训练',overlap:true,comparison:'当前账号 · 10次\n来源 · 12次'}
    ]};},
    async commit(token,selected){committed.push([token,...selected]);return selected.length;}
  };
  a.app.confirm=()=>true;
  a.app.isAutoSyncEnabled=()=>false;
  await a.fire('guest');
  assert.match(a.html.body,/当前账号 · 10次.*来源 · 12次.*同一次.*两次都做了/s);
  assert.match(a.html.foot,/复制所选（0）/);
  a.fire('select');assert.match(a.html.foot,/复制所选（1）/);
  a.fire('same');assert.match(a.html.body,/保留账号原记录/);
  await a.fire('copy');assert.deepEqual(committed,[]);
  a.fire('select');await a.fire('copy');
  assert.deepEqual(committed,[['demo',0]]);
});
