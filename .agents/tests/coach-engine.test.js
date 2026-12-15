"use strict";
const assert=require("node:assert/strict"),test=require("node:test");
const C=require("../../training-core"),E=require("../../coach-engine");
const library=require("../../训练动作库/actions.json").actions;
const date="2026-12-14",now=date+"T12:00:00",parse=text=>E.parse(text,library);
const exercises=["引体向上","标准深蹲","侧平举","弹力绳划船","锤式弯举","俯卧撑","仰卧举腿","哑铃地板卧推","反向卷腹","鸟狗"];
const all=library.filter(a=>a.recordingMode==="reps"&&a.laterality!=="unilateral"&&a.exerciseType!=="choice");
const examples=all.filter(a=>exercises.includes(a.displayName)).concat(all.filter(a=>!exercises.includes(a.displayName))).slice(0,20);

test("the coach can resolve every catalog entry, alias and English name using the same index",()=>{
  const catalog=E.exerciseCatalog(library);
  assert.deepEqual(catalog.data().rows.map(r=>r[0]),library.map(a=>a.exerciseKey));
  for(const action of library){
    const target=action.recordingMode==="time"?"30秒":"15次";
    for(const name of new Set([action.displayName,...(action.aliases||[]),action.englishName].filter(Boolean))){
      const cmd=E.planCommand("今天添加 "+name+" 2组 × "+target,date);
      assert.equal(cmd?.kind,"add",name);
      assert.equal(cmd.sets,2,name);
      assert.equal(cmd.dose,target,name);
      assert.ok(catalog.match(cmd.name).some(a=>a.exerciseKey===action.exerciseKey),name+" -> "+cmd.name);
    }
  }
});

test("plan edits keep planned doses separate from completed sets, questions and other weeks",()=>{
  for(const s of ["今天做了2组俯卧撑，15、15","今天追加了两组飞鸟","我不要添加深蹲2组","如果添加深蹲2组会怎样？","最后一组改成5个","记住我喜欢添加2组深蹲"]){
    assert.equal(E.planCommand(s,date),null,s);
  }
  assert.equal(E.planCommand("本周三加两组深蹲",date).date,"2026-12-16");
  assert.equal(E.planCommand("明天新增平板支撑2组，每组30秒",date).dose,"30秒");
  assert.ok(E.planCommand("明天追加俯卧撑2组","2026-12-20").error);
  assert.ok(E.planCommand("今天追加俯卧撑0组",date).error);
  assert.ok(E.planCommand("明天追加俯卧撑2组，每组0次",date).error);
});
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
  for(const task of ["ordinary","test_connection","review","weekly_analysis","next_week_plan","trend_analysis","correction","daily_adjust","week_order"]){
    assert.equal(E.policy(task,{}).model,"deepseek-flash");
  }
  assert.equal(E.policy("ordinary",{model:"deepseek-v4-pro",autoModel:false}).model,"deepseek-v4-pro");
  assert.equal(E.policy("review",{autoModel:true}).model,"deepseek-v4-pro");
  assert.equal(E.policy("next_week_plan",{}).reasoning_effort,"max");
  assert.equal(E.policy("ordinary",{}).thinking.type,"disabled");
  assert.equal(E.cost("deepseek-flash",{prompt_tokens:1000,completion_tokens:500}),0.006);
});


test("require the user's evidence, activity, amount and date to agree",()=>{
  const item=library.find(a=>a.displayName==="引体向上");
  const text="我昨天完成了三组引体向上";
  const candidate={candidateType:"plan_progress",evidenceText:"完成了三组引体向上",targetDateText:"昨天",
    amount:3,unit:"set",exerciseRef:{displayName:item.displayName,exerciseKey:item.exerciseKey}};
  const check=delta=>E.supported({...candidate,...delta},text,library,date);
  assert.ok(check({}));
  for(const delta of [{amount:8},{unit:"rep"},{targetDateText:"今天"},{targetDateIso:"2026-12-01"},
      {evidenceText:"我今天做了8组"},{exerciseRef:{displayName:"标准深蹲"}},{evidenceSource:"model_guess"}]){
    assert.equal(check(delta),false);
  }
});
test("handle last night and weekdays including Sundays without writing in the future",()=>{
  for(const [label,expected] of [["昨晚","2026-12-13"],["上星期天","2026-12-13"],["星期一",date],["上周二","2026-12-08"],["2026-13-30",null]]){
    assert.ok(E.explicitDate(label));assert.equal(E.dateFrom(label,date),expected);
  }
});
test("never apply a speculative statement or a stale set edit",()=>{
  for(const msg of ["我还没练引体向上三组，8、7、6","不要帮我记引体向上三组，8、7、6","只是讨论做了三组引体向上，8、7、6"]){
    assert.equal(parse(msg).kind,"discussion");
  }
  const a=run({},"引体向上三组，8、7、6","stale");
  for(const at of ["","invalid","2026-12-14T11:01:00","2026-12-14T12:05:00"]){
    assert.throws(()=>run({...a,ref:{...a.ref,at}},"最后一组其实是5个"),/请先指定/);
  }
});
test("memory content cannot be mistaken for a set correction",()=>{
  assert.equal(parse("记住我喜欢在晚上训练").kind,"memory");
  assert.equal(E.memoryText("帮我记住：我家只有哑铃"),"我家只有哑铃");
  assert.equal(E.memoryText("刚才无法记住"),"");
});
test("weekly chat distinguishes swaps, moves, rest and explicit weekday order",()=>{
  const read=text=>E.weekRequest(text,1);
  const swap=[0,4,2,3,1,5,6];
  for(const s of ["周二和周五对调一下","把星期二的训练换到星期五","换一下今天和周五","把周二和周五换一下顺序","本周顺序改成 1 5 3 4 2 6 7","本周重新排为一、五、三、四、二、六、日"]){
    assert.deepEqual(read(s)?.order,swap,s);
  }
  assert.deepEqual(read("把周二挪到周五")?.order,[0,2,3,4,1,5,6]);
  assert.deepEqual(read("周五提前到周二")?.order,[0,4,1,2,3,5,6]);
  assert.equal(read("明天想休息")?.rest,2);
  assert.equal(read("帮我重新编排本周未完成的训练")?.suggest,true);
  assert.equal(read("帮我重排这周训练顺序，周五不要安排腿")?.suggest,true);
  assert.match(E.weekRequest("今天和明天互换",6).error,/本周/);
});
test("weekly intent leaves single-day edits, exercise records and schedule questions alone",()=>{
  for(const s of ["帮我调整本周三的训练，只有25分钟","本周我练了7组引体，7、6、5、4、3、2、1","本周的训练顺序是什么","周三休息了","本周做完了，周五和周日的完成顺序是什么","今天休息90秒","我本周想调整今天的动作顺序","记住我周三想休息","本周三做了3组深蹲"]){
    assert.equal(E.weekRequest(s,0),null,s);
  }
  for(const s of ["下周二和周五对调","别调整本周训练顺序","把周二和周二互换","本周顺序改成1、2、3、4、5、6、7、1","本周顺序改成3、4、5"]){
    assert.ok(E.weekRequest(s,0)?.error,s);
  }
});
test("weekly permutation never drops training days or moves a protected session",()=>{
  const locked=[true,false,false,false,false,false,true];
  const profiles=["a","a","b","b","c","c",""].map(m=>({muscles:m?[m]:[]}));
  const order=E.localWeekOrder(profiles,locked);
  assert.equal(E.checkWeekOrder(order,locked),"");
  assert.equal(order[0],0);
  assert.equal(order[6],6);
  assert.equal(order.some((i,k)=>k&&profiles[i].muscles.includes(profiles[order[k-1]].muscles[0])),false);
  for(const invalid of [null,[],[1,0,2,3,4,5,6],[0,0,1,2,3,4,6],[0,2,1,3,4,5,7],[0,1,2,3,4,5,6],[0,1,2,3,"5",4,6]])assert.ok(E.checkWeekOrder(invalid,locked));
});
