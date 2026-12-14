"use strict";
const assert=require("node:assert/strict"),test=require("node:test");
const C=require("../../training-core"),E=require("../../coach-engine");
const library=require("../../训练动作库/actions.json").actions;
const date="2026-12-14",now=date+"T12:00:00",parse=text=>E.parse(text,library);
const exercises=["引体向上","标准深蹲","侧平举","弹力绳划船","锤式弯举","俯卧撑","仰卧举腿","哑铃地板卧推","反向卷腹","鸟狗"];
const all=library.filter(a=>a.recordingMode==="reps"&&a.laterality!=="unilateral"&&a.exerciseType!=="choice");
const examples=all.filter(a=>exercises.includes(a.displayName)).concat(all.filter(a=>!exercises.includes(a.displayName))).slice(0,20);
const run=(s,text,id)=>E.transact(s.logs||{},parse(text),s.ref,date,now,id);
test("factual lookups preserve missing values and never infer a load",()=>{
  const initial=run({},"今天做了三组引体向上，8、7、6","first");
  const s={logs:initial.logs,today:date,library};
  const data=E.analyses(s.logs,library,date);
  assert.match(E.query("上次引体向上多重？",s,data).answer,/最大负重 未记录/);
  assert.match(E.query("上次卧推我用的多重？",s,data).answer,/没有|找不到/);
  assert.equal(examples.length,20);
});
for(const [i,action] of examples.entries()){
  const n=5+i,name=action.displayName;
  const cases=[
    ["今天做了三组"+name+"，8、7、6",[8,7,6]],
    ["昨天"+name+"做了两组，"+n+"、7次",[n,7]],
    [name+" 3 组："+n+"/5/3",[n,5,3]],
    ["记录"+name+"，10、9、8、7",[10,9,8,7]]
  ];
  for(const [text,values] of cases)test("写入并交叉核对 · "+text,()=>{
    const cmd=parse(text),day=E.dateFrom(text,date);
    assert.equal(day,text.startsWith("昨天")?"2026-12-13":date);
    assert.equal(cmd.kind,"series");assert.equal(cmd.action.exerciseKey,action.exerciseKey);
    const {logs}=E.transact({},cmd,null,day,now,"once");
    const rows=C.observations(logs,library);
    assert.deepEqual(rows.map(r=>r.reps),values);
    assert.equal(new Set(rows.map(r=>r.id)).size,values.length);
    assert.throws(()=>E.transact(logs,cmd,null,day,now,"once"),/已处理/);
  });
  for(const [text,expected] of [["最后一组其实是5个",[8,7,5]],["第一组是热身，不算正式组",[7,6]],["又补了一组4个",[8,7,6,4]],["第二组改成"+n+"次",[8,n,6]]]){
    test(name+" · "+text+" · 撤销并合并",()=>{
      const a=run({},cases[0][0],"once"),b=run(a,text);
      const rows=log=>C.observations(log,library).filter(x=>x.phase==="work").map(x=>x.reps);
      assert.deepEqual(rows(b.logs),expected);
      assert.throws(()=>E.transact(b.logs,parse(text),a.ref,date,now),/变化/);
      const undo=run(b,"刚才那个取消");
      assert.deepEqual(rows(undo.logs),[8,7,6]);assert.deepEqual(rows(a.logs),[8,7,6]);
      const merged=C.mergeEntries(b.logs[date].exerciseEntries,undo.logs[date].exerciseEntries);
      assert.deepEqual(rows({[date]:{exerciseEntries:merged}}),[8,7,6]);
    });
  }
  for(const [text,kind] of [["准备做三组"+name+"，9、8、7","discussion"],[name+"做了3组，8、6","clarify"],[name+"膝盖痛","safety"],["上次"+name+"做了几次？","query"]]){
    test("禁止自动打卡 · "+text,()=>assert.equal(parse(text).kind,kind));
  }
}
test("week boundary, latest date and totals come from active sets",()=>{
  const first=run({},"引体向上两组，10、9","w");
  const next=E.transact(first.logs,parse("引体向上三组，9、8、7"),null,"2026-12-13",now,"old");
  const info=E.analyses(next.logs,library,date);
  assert.match(E.query("上周引体向上比本周多几组？",{logs:next.logs,library,today:date},info).answer,/上周比本周多 1 组/);
  assert.equal(info.actions[0].history[0].reps,19);
});
test("budget and reasoning modes follow request type",()=>{
  assert.equal(E.policy("next_week_plan",{}).reasoning_effort,"max");
  assert.equal(E.policy("ordinary",{}).thinking.type,"disabled");
  assert.equal(E.cost("deepseek-flash",{prompt_tokens:1000,completion_tokens:500}),0.006);
});

