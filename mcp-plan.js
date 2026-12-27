// Generated from training-app.js by .agents/scripts/generate-mcp-plan.js.
globalThis.buildMcpTemplateCatalog = function(template, visible){
    "use strict";
    function getPlanItemExerciseName(itemText){
      // Bracketed progression labels can contain numbers unrelated to the dose.
      const text = String(itemText || "").trim().replace(/^\[[^\]]*\]\s*/, "")
        .replace(/^(?:可选|选做|热身|放松)\s*[:：]\s*/, "")
        .replace(/^如果[^：]+：[^，]+，只/, "");
      const doseIndex = text.search(/\s*\d+(?:[.\d–—-]*)\s*(?:组|轮|秒|分钟|次|个|下|min|reps?)/i);
      return (doseIndex >= 0 ? text.slice(0, doseIndex) : text).replace(/[：:\s]+$/, "");
    }
    function getPlanDayType(day = {}){
      const text = `${day.day || ""} ${day.focus || ""}`.trim();
      return /恢复|休息/.test(text) ? "note_only" : "training";
    }
    function matchesWeeklyModule(day,module){
      return module.focus===day.focus && module.protein===day.protein && JSON.stringify(module.items)===JSON.stringify(day.items) &&
        JSON.stringify(module.equipmentPresets||[])===JSON.stringify(day.equipmentPresets||[]);
    }
    function trainingTemplateCatalog(template=getPlanTemplate(),visible=getPlanDays()){
      const library=new Map([...(DEFAULT_PLAN_TEMPLATE.modules||[]),...(template.modules||[])].map(m=>[m.id,m]));
      const modules=new Map(),order=[];
      template.days.forEach((day,i)=>{
        const assigned=day.moduleId||template.schedule?.moduleOrder?.[i]||
          (template.libraryIds?.includes('template-'+(i+1))?'template-'+(i+1):null);
        const matching=[...library.values()].find(m=>matchesWeeklyModule(day,m)&&
          (!template.libraryIds||template.libraryIds.includes(m.id)));
        const original=library.get(assigned);
        const source=original&&template.libraryIds?.includes(assigned)?original:
          matching&&(!original||!matchesWeeklyModule(day,original))?matching:original;
        let id=String(source?.id||assigned||`template-${i+1}`);
        // Some old JSON plans reused an id for different days. Keep these
        // variants independent, but share a genuinely repeated module.
        if(modules.has(id)&&!matchesWeeklyModule(day,modules.get(id))){
          id=matching?.id&&!modules.has(matching.id)?matching.id:id+'-'+(i+1);
          while(modules.has(id))id+='-edit';
        }
        if(!modules.has(id)){
          const label=day.focus||getPlanItemExerciseName(day.items[0]||'');
          const name=String(source?.name||day.moduleName||String(label||'').replace(/^周[一二三四五六日天](?:\s*[·：:]\s*|$)/,'')).trim()||'训练模板 '+(i+1);
          modules.set(id,{id,name,type:day.moduleType||source?.type||(getPlanDayType(day)==='note_only'?'rest':'training'),
            focus:day.focus,items:day.items.slice(),protein:day.protein,
            ...planRowFields(day),...planLineageFields(day),
            exerciseKeys:Array.isArray(day.exerciseKeys)?day.exerciseKeys.slice():[],
            equipmentPresets:Array.isArray(day.equipmentPresets)?day.equipmentPresets:[]});
        }
        order.push(id);
      });
      if(Array.isArray(template.libraryIds)){
        const defaults=new Map(modules);
        modules.clear();
        for(const id of template.libraryIds){
          const source=defaults.get(id)||library.get(id);
          if(!source||!Array.isArray(source.items))continue;
          modules.set(id,{id,name:source.name,type:source.type,focus:source.focus||'',items:source.items.slice(),protein:source.protein||'',
            ...planRowFields(source),...planLineageFields(source),
            exerciseKeys:source.exerciseKeys?.slice()||[],equipmentPresets:source.equipmentPresets||[]});
        }
        for(const [id,m] of defaults)if(!modules.has(id))modules.set(id,m);
      }
      const week=visible.map((day,i)=>{
        if(!day.baseItems)return order[i];
        const ref=String(day.moduleId||'');
        // An inferred match is a display hint only. Editing or deleting the
        // similarly named module cannot modify this independent occurrence.
        if(!ref)return 'day:'+i;
        if(!template.libraryIds&&!day.isTemporary&&!day.customized){
          // Legacy exports sometimes reused one ID for two different default
          // prescriptions. Keep the catalog's explicit alias disambiguation.
          const matches=[...modules.values()].filter(m=>matchesWeeklyModule(day,m));
          if(matches.length===1)return matches[0].id;
        }
        return modules.has(ref)?ref:'day:'+i;
      });
      // Repeated uses of one template can have different one-day prescriptions.
      // Keep their sortable identities distinct from their library references.
      const weekSlots=visible.map((d,i)=>d.isTemporary||d.customized?'day:'+i:week[i]);
      const available=Array.isArray(template.libraryIds)
        ?new Map(template.libraryIds.filter(id=>modules.has(id)).map(id=>[id,modules.get(id)])):modules;
      const bindings=visible.map((day,i)=>visibleTemplateBinding(day,order[i],available));
      return {modules,order,week,weekSlots,bindings};
    }
    return trainingTemplateCatalog(template,visible);
};
globalThis.buildMcpPlanSnapshot = function(day, dayIndex, library, custom, describe, date){
    "use strict";
    const window=globalThis;
    const OFFICIAL_EXERCISE_LIBRARY_KEYS = new Set([
      "decline-pushup",
      "wide-pushup",
      "deep-pushup",
      "decline-deep-pushup",
      "standard-pushup",
      "close-grip-pushup",
      "mechanical-drop-pushup",
      "pike-pushup",
      "crow-stand",
      "db-floor-press",
      "db-fly",
      "db-shoulder-press",
      "lateral-raise",
      "single-arm-lateral-raise",
      "band-lateral-raise",
      "front-raise",
      "pullup",
      "horizontal-pullup",
      "eccentric-pullup",
      "pull-up-hold",
      "scapular-pull",
      "pullup-or-band-pulldown",
      "single-arm-db-row",
      "bent-over-db-row",
      "band-row",
      "lat-pulldown-band",
      "band-straight-arm-pulldown",
      "band-face-pull",
      "reverse-fly",
      "db-curl",
      "hammer-curl",
      "triceps-overhead",
      "goblet-squat",
      "rdl",
      "bulgarian-split-squat",
      "db-calf-raise",
      "leg-raise",
      "reverse-crunch",
      "short-plank",
      "plank",
      "side-plank",
      "dead-bug",
      "crunch",
      "russian-twist",
      "bird-dog",
      "brisk-walk",
      "walk",
      "upper-body-stretch",
      "full-body-stretch",
      "general-stretch",
      "adductor-stretch",
      "scapular-pushup",
      "shoulder-circles",
      "bodyweight-squat",
      "close-squat",
      "offset-squat",
      "assisted-single-leg-half-squat",
      "assisted-single-leg-squat-box",
      "short-bridge",
      "table-bridge",
      "high-low-bridge",
      "hanging-knee-raise",
      "dead-hang-grip",
      "hip-circles",
      "ankle-mobility",
      "chest-stretch",
      "lat-stretch",
      "hip-flexor-stretch"
    ]);
    const PERSONAL_EQUIPMENT_KEY = "gain-personal-equipment-v1";
    const EXERCISE_GUIDES = [
      {
        id:"decline-pushup",
        title:"下斜俯卧撑",
        keywords:["下斜俯卧撑","脚抬高俯卧撑"],
        focus:["上胸","前三角","肱三头"],
        diagram:"起始：双手撑地，脚放高处，身体成一直线\n下降：屈肘下放，胸口朝两手中间\n底部：胸接近地面，核心收紧\n推起：掌根发力，推回起始位",
        cautions:["腰不要塌，臀不要翘","肘别完全外张，约30–45°更稳","脚抬太高会让肩前侧压力变大"]
      },
      {
        id:"wide-pushup",
        title:"宽距俯卧撑",
        keywords:["宽距俯卧撑","宽距","宽距标准俯卧撑"],
        focus:["胸大肌外侧感受","前三角","肱三头辅助"],
        diagram:"起始：手距比标准俯卧撑宽，本周控制在肩宽1.3-1.5倍\n支撑：身体仍保持一条线\n下放：底部让胸部主动发力，不耸肩\n推起：顶端不要完全放松休息，保持胸部张力",
        cautions:["不要做极宽版本","手距过宽容易增加肩前侧压力","这是胸部补充刺激，不是主要进阶动作"]
      },
      {
        id:"deep-pushup",
        title:"标准深幅俯卧撑",
        keywords:["标准深幅俯卧撑","深幅俯卧撑","拉伸俯卧撑","标准俯卧撑深幅版"],
        focus:["胸","前三角","肱三头","底部控制"],
        diagram:"起始：双手垫高，让胸部能比普通地面俯卧撑下降更深\n下放：肩胛保持稳定，底部胸部有拉伸感\n底部：停0.5-1秒，不借反弹\n推起：维持身体一条线，受控回到顶端",
        cautions:["肩前侧不适时立即缩小幅度或改标准俯卧撑","不要在底部松垮肩胛","这是低量胸部补强，不做到力竭"]
      },
      {
        id:"decline-deep-pushup",
        title:"下斜深幅俯卧撑",
        keywords:["下斜深幅俯卧撑","下斜深幅","脚抬高深幅俯卧撑","下斜俯卧撑深幅版"],
        focus:["上胸","胸","前三角","肱三头"],
        diagram:"起始：双脚抬高20-40cm，双手放在俯卧撑架、稳定书本或其他稳固支撑上\n下放：肘部约45度，身体保持一条线，胸部下到明显拉伸\n底部：停0.5-1秒，确认肩前侧没有顶痛\n推起：胸部和手臂发力回到顶端",
        cautions:["支撑物必须稳固，不要使用会滑动或边缘不安全的物体","肩前侧不适时优先改标准深幅俯卧撑或普通标准俯卧撑","它是胸部主刺激变式，不是六艺正式升级路线"]
      },
      {
        id:"standard-pushup",
        title:"俯卧撑",
        keywords:["俯卧撑","标准俯卧撑","徒手俯卧撑"],
        focus:["胸","三头","核心稳定"],
        diagram:"起始：手在肩下或略宽，身体从头到脚保持一条线\n下降：胸口主动靠近地面，肩胛自然回收\n推起：掌根发力推回起始位，核心保持收紧",
        cautions:["全程身体一条线","不要耸肩或塌腰","胸和髋一起移动，不要只点头"]
      },
      {
        id:"close-grip-pushup",
        title:"窄距俯卧撑",
        keywords:["窄距俯卧撑","窄距"],
        focus:["肱三头","胸","核心稳定"],
        diagram:"起始：双手比标准俯卧撑更靠近\n下降：肘更贴近身体两侧，胸口向双手之间下放\n推起：三头和胸共同发力，保持身体一线",
        cautions:["手腕不适先减量或略放宽手距","肘不要外张过多","不要为了次数牺牲躯干稳定"]
      },
      {
        id:"mechanical-drop-pushup",
        title:"机械递减俯卧撑",
        keywords:["机械递减俯卧撑","跪姿俯卧撑递减"],
        focus:["胸","三头","容量补足"],
        diagram:"先做较难版本到接近力竭，再切到更容易的俯卧撑版本继续完成训练量\n常见顺序：标准俯卧撑 -> 跪姿俯卧撑，或下斜/标准 -> 标准/跪姿",
        cautions:["递减后仍要保持动作形态","不要用塌腰或耸肩换次数","肩肘不适时提前停止"]
      },
      {
        id:"pike-pushup",
        title:"下犬式俯卧撑 / Pike Push-up",
        keywords:["下犬式俯卧撑","Pike Push-up","Pike Pushup","派克俯卧撑"],
        focus:["肩前束","肩中束","肱三头","核心稳定"],
        diagram:"起始：双手撑地，髋部抬高，身体呈倒 V\n下降：屈肘让头部朝两手之间下放\n底部：肩部保持主动，不塌肩\n推起：手掌推地回到倒 V 姿势",
        cautions:["动作慢，不要用头去点地","肩不舒服就缩短幅度","核心收紧，避免腰椎塌下去"]
      },
      {
        id:"crow-stand",
        title:"乌鸦式",
        keywords:["乌鸦式","Crow Stand","倒立撑第二式乌鸦式","乌鸦式平衡"],
        focus:["手腕","肩部","肱三头","核心平衡"],
        diagram:"起始：蹲姿，双手撑在身体前方，约肩宽\n前倾：双臂略弯，身体向前倾，双膝贴靠或夹在两肘外侧\n离地：逐步把重心转移到手掌，让双脚离地\n保持：稳定呼吸，用手指压力微调平衡，再控制回落",
        cautions:["不追疲劳，只练平衡和手腕适应","手腕不适时取消","先找平衡点，不要直接向前栽"]
      },
      {
        id:"db-floor-press",
        title:"哑铃地板卧推",
        keywords:["哑铃地板卧推","地板卧推","卧推"],
        focus:["胸","前三角","肱三头"],
        diagram:"起始：仰卧屈膝，哑铃在胸两侧\n推起：向上推到手臂接近伸直\n下降：控制下放，直到大臂轻触地面再推起",
        cautions:["下背自然即可，不要硬拱桥","手腕保持中立","触地后别弹起借力"]
      },
      {
        id:"db-fly",
        title:"哑铃飞鸟",
        keywords:["哑铃飞鸟","飞鸟"],
        focus:["胸部拉伸位感受","胸部夹紧收缩"],
        diagram:"起始：双手在胸上方，肘微屈\n展开：像抱大树一样向两侧打开\n合拢：沿弧线回到胸前上方",
        cautions:["肘角度固定，不要做成卧推","下放不用太深，肩前侧不舒服就收一点","重量宁轻勿重"]
      },
      {
        id:"db-shoulder-press",
        title:"哑铃肩推",
        keywords:["哑铃肩推","肩推"],
        focus:["肩前束","肩中束","肱三头"],
        diagram:"起始：哑铃在耳朵两侧\n推起：向上略向内推\n顶端：不过度耸肩\n下放：控制回到耳侧",
        cautions:["腰不要过度后仰","下巴微收，避免头前伸","肩痛时缩短活动范围"]
      },
      {
        id:"lateral-raise",
        title:"侧平举",
        keywords:["侧平举"],
        focus:["肩中束"],
        diagram:"起始：双手在身体两侧，肘微屈\n抬起：向身体两侧抬到接近肩高\n下放：慢慢回到起始位",
        cautions:["不要借摆动甩上去","手肘略高于手腕更容易找肩","不必刻意抬太高，肩高附近即可"]
      },
      {
        id:"single-arm-lateral-raise",
        title:"单臂侧平举",
        keywords:["单臂侧平举","单侧侧平举"],
        focus:["肩中束","左右侧控制"],
        diagram:"起始：单手持铃或拉力器手柄，身体保持稳定\n抬起：手臂向身体侧方抬到接近肩高\n下放：控制回到起始位，避免身体侧摆借力",
        cautions:["不要用躯干晃动带起重量","保持肩胛稳定，不要耸肩","两侧分别完成，弱侧优先控制动作质量"]
      },
      {
        id:"band-lateral-raise",
        title:"弹力绳侧平举",
        keywords:["弹力绳侧平举","弹力带侧平举","阻力带侧平举"],
        focus:["肩中束","弹力绳持续张力"],
        diagram:"起始：踩住弹力绳，手握绳端在身体侧方\n抬起：沿侧方抬到接近肩高，保持肘微屈\n下放：慢慢回位，不要让弹力绳突然回弹",
        cautions:["确认弹力绳固定稳","不要借身体摆动","张力太大时缩短幅度或换轻阻力"]
      },
      {
        id:"front-raise",
        title:"前平举",
        keywords:["前平举"],
        focus:["肩前束"],
        diagram:"起始：哑铃在大腿前\n抬起：沿身体前方举到肩高附近\n下放：控制回位",
        cautions:["避免惯性甩重","肩前侧紧张时减重量","不要抬到头顶"]
      },
      {
        id:"leg-raise",
        title:"仰卧举腿",
        keywords:["仰卧举腿"],
        focus:["下腹控制","髋屈控制"],
        diagram:"起始：仰卧，双腿伸直或微屈\n上抬：腹部收紧，把双腿抬到接近垂直\n下放：慢慢下放到腰仍能贴住地面的范围",
        cautions:["腰离地太多就缩短下放幅度","不要甩腿借力","下放越慢越能练到控制"]
      },
      {
        id:"reverse-crunch",
        title:"反向卷腹",
        keywords:["反向卷腹"],
        focus:["下腹卷动","骨盆后倾"],
        diagram:"起始：仰卧屈膝，骨盆保持可控\n卷起：膝向胸口方向收，小幅度卷起骨盆\n回位：慢慢放回，不要让腰猛地砸回地面",
        cautions:["重点是骨盆卷动，不是大幅甩腿","动作范围小也有效","腰不适时先减少次数和幅度"]
      },
      {
        id:"short-plank",
        title:"短平板支撑",
        keywords:["短平板支撑"],
        focus:["核心稳定","抗伸展"],
        diagram:"起始：前臂撑地，身体成一条线\n保持：收紧腹部和臀部，短时间高质量维持\n结束：保持控制，不要突然塌腰落地",
        cautions:["短时间也要保持标准姿势","腰酸明显时立刻停下调整","不要屏气硬撑"]
      },
      {
        id:"plank",
        title:"平板支撑",
        keywords:["平板支撑"],
        focus:["核心稳定","抗伸展"],
        diagram:"起始：前臂撑地，肩在肘上方，身体从头到脚一线\n保持：腹部、臀部同时收紧，稳定呼吸\n结束：膝盖先落地，再放松身体",
        cautions:["不要塌腰或撅臀","肩膀不要耸到耳朵旁","宁可缩短时间，也不要靠变形硬撑"]
      },
      {
        id:"side-plank",
        title:"侧桥",
        keywords:["侧桥","侧平板","侧向平板支撑"],
        focus:["侧腹","抗侧屈","肩胛稳定"],
        diagram:"起始：侧身前臂撑地，双脚叠放或前后错开\n撑起：让肩、髋、脚形成一条线\n保持：侧腹发力，骨盆不要向下掉",
        cautions:["支撑肩不舒服时缩短时间","骨盆不要前后转动","先做短组数，保证左右侧质量一致"]
      },
      {
        id:"dead-bug",
        title:"死虫",
        keywords:["死虫","Dead Bug"],
        focus:["核心稳定","抗伸展","上下肢协调"],
        diagram:"起始：仰卧，手臂朝上，髋膝约 90 度\n伸展：对侧手脚慢慢向远处伸直\n回位：腰背保持贴地，回到起始位后换边",
        cautions:["腰离地就缩短伸展幅度","动作越慢越有效","不要为了伸得远而失去骨盆控制"]
      },
      {
        id:"crunch",
        title:"卷腹",
        keywords:["卷腹","Crunch"],
        focus:["腹直肌","上腹卷动"],
        diagram:"起始：仰卧屈膝，手轻放头侧或胸前\n卷起：上背离地，肋骨向骨盆靠近\n回位：控制下放，不要用脖子猛拉",
        cautions:["不要拉脖子","下背保持自然贴近地面","顶端短暂停顿再下放"]
      },
      {
        id:"russian-twist",
        title:"俄罗斯转体",
        keywords:["俄罗斯转体"],
        focus:["腹斜肌","抗旋转控制"],
        diagram:"起始：坐姿，躯干微后仰，核心收紧\n转体：胸口带动躯干左右旋转\n回正：每次转动都保持腰背稳定，不要只甩手",
        cautions:["腰不舒服时缩小幅度或双脚落地","不要靠手臂快速甩动","保持呼吸，不要憋气"]
      },
      {
        id:"pullup",
        title:"引体向上",
        keywords:["引体向上","标准引体向上","引体","正手引体"],
        focus:["背阔肌","圆肌","肱二头"],
        diagram:"起始：正握横杆，手距约肩宽或略宽，双脚离地\n准备：身体绷紧，肩部收紧，从几乎伸直但不完全放松的手臂开始\n拉起：拉到下巴过杆，顶部短暂停顿\n下放：平稳下降，不摆动，不用惯性",
        cautions:["不要用摆动或惯性补次数","训练组优先动作质量，不按最大次数硬冲","升级仍以严格标准引体次数为准"]
      },
      {
        id:"horizontal-pullup",
        title:"水平引体向上",
        keywords:["水平引体向上","水平引体","高低桌水平引体","高低桌水平引体或水平引体向上"],
        focus:["上背","背阔肌","肱二头","肩胛控制"],
        diagram:"起始：找到稳固桌沿、低杠或类似可抓握物，身体在下方绷紧，脚跟触地\n拉起：让身体整体上移，胸部靠近支撑物\n顶部：停顿并夹背\n下放：有控制地回到起始位",
        cautions:["支撑物必须稳，不要抓会移动的桌沿","不要塌腰或耸肩拉","本周用于补背部训练量，不做到力竭"]
      },
      {
        id:"eccentric-pullup",
        title:"离心引体向上",
        keywords:["离心引体向上","引体离心"],
        focus:["背阔肌","肱二头","离心控制"],
        diagram:"起始：借助跳起或垫脚到引体顶端\n下降：用 3–5 秒慢慢下放到手臂接近伸直\n重置：脚落地后重新进入顶端，不要连续乱摆",
        cautions:["不要从顶端直接掉下去","肩肘不适时减少离心时间","每次重置后再开始下一次"]
      },
      {
        id:"pull-up-hold",
        title:"引体向上顶峰停留",
        keywords:["引体向上顶峰停留","顶峰停留引体","引体顶峰停留"],
        focus:["背阔肌","肩胛下沉","顶端控制"],
        diagram:"起始：拉到引体向上顶端或借助踏台到顶端\n保持：下巴接近或超过杠，肩胛下沉，胸口靠近杠\n结束：受控下放或脚落地重置",
        cautions:["不要耸肩硬卡在顶端","保持下巴微收，不要仰头凑杠","无法稳定停留时先缩短秒数"]
      },
      {
        id:"pullup-or-band-pulldown",
        displayName:"引体向上或弹力绳高位下拉",
        title:"引体向上/弹力绳高位下拉",
        keywords:["引体向上/弹力绳高位下拉","引体向上/弹力绳下拉"],
        focus:["背阔肌","肩胛下沉"],
        diagram:"组合项：能做引体时优先做引体向上；需要降阶时改做弹力绳高位下拉\n两者都先完成肩胛下沉，再让肘向下向后带",
        cautions:["不要把两个动作都算成同一组额外加量","当天疲劳高时选择弹力绳版本","腰不要后仰借力"]
      },
      {
        id:"scapular-pull",
        title:"肩胛引体 / 沉肩悬垂",
        keywords:["肩胛引体/沉肩悬垂","肩胛引体","沉肩悬垂"],
        focus:["肩胛下沉","背阔肌启动","下斜方肌"],
        diagram:"起始：双手悬垂，手臂保持伸直\n下沉：不弯肘，把肩膀从耳朵旁拉远\n顶端：胸口微微抬起，背部有发力感\n回位：控制肩胛上提回到悬垂",
        cautions:["不要做成半个引体向上","全程手臂尽量伸直","先小幅度找背阔发力"]
      },
      {
        id:"single-arm-db-row",
        title:"单臂哑铃划船",
        keywords:["单臂哑铃划船","单臂划船"],
        focus:["背阔肌","中下斜方肌","菱形肌"],
        diagram:"起始：一侧手膝或手扶稳定支撑，另一手持哑铃\n拉起：肘向后向髋方向带，背部夹紧\n下放：肩胛前伸，受控回到底部",
        cautions:["不要耸肩拉","不要把动作做成手臂弯举","躯干不要跟着大幅扭转"]
      },
      {
        id:"bent-over-db-row",
        title:"俯身双哑铃划船",
        keywords:["俯身双哑铃划船","双哑铃划船"],
        focus:["背阔肌","中下斜方肌","下背等长稳定"],
        diagram:"起始：髋折叠俯身，双手持哑铃，脊柱中立\n拉起：双肘向后向髋方向带\n下放：保持背部稳定，控制哑铃回到起始位",
        cautions:["下背不稳时先减重量","不要用躯干猛甩哑铃","胸口保持打开，脖子放松"]
      },
      {
        id:"band-row",
        title:"弹力绳划船",
        keywords:["弹力绳划船","弹力带划船","阻力带划船"],
        focus:["背阔肌","菱形肌","肩胛后缩"],
        diagram:"起始：弹力绳固定在身前，双手握住绳端\n拉起：肩胛后缩，肘向后贴近身体带动\n回位：控制弹力绳回弹，保持胸口打开",
        cautions:["确认弹力绳固定稳","不要耸肩拉","回位不要完全松掉张力"]
      },
      {
        id:"lat-pulldown-band",
        title:"弹力绳高位下拉",
        keywords:["弹力绳高位下拉","弹力绳下拉","高位下拉"],
        focus:["背阔肌","肩胛下沉"],
        diagram:"起始：绳固定高处，双手抓绳\n下拉：肘向下向后带，拉向锁骨或上胸\n回位：慢慢放回",
        cautions:["别用腰猛后仰借力","先想肩胛下沉再拉肘","回位别松掉张力"]
      },
      {
        id:"band-straight-arm-pulldown",
        title:"弹力绳直臂下拉",
        keywords:["弹力绳直臂下拉","直臂下拉"],
        focus:["背阔肌","肩胛下沉","核心稳定"],
        diagram:"起始：弹力绳固定高处，双臂伸直或微屈\n下拉：手臂沿弧线向大腿方向压下\n底部：背阔收紧，胸口保持打开\n回位：控制弹力绳回到高处",
        cautions:["不要弯肘做成下压","别用腰后仰借力","重量宁轻，先找背阔收缩"]
      },
      {
        id:"band-face-pull",
        title:"弹力绳面拉",
        keywords:["弹力绳面拉","面拉","弹力带面拉"],
        focus:["后束","中下斜方肌","肩胛稳定"],
        diagram:"起始：弹力绳固定在脸部高度附近，双手握绳\n拉起：手向脸两侧拉开，肘外展，肩胛后缩\n回位：受控放回，保持张力",
        cautions:["不要耸肩","不要用下背后仰代偿","重量过大容易变成摆动"]
      },
      {
        id:"reverse-fly",
        title:"俯身反向飞鸟",
        keywords:["俯身反向飞鸟","反向飞鸟","后束飞鸟"],
        focus:["后束","菱形肌","肩胛稳定"],
        diagram:"起始：髋折叠俯身，双臂自然下垂，肘微屈\n打开：双臂向身体两侧抬起，像展开翅膀\n下放：控制回到起始位",
        cautions:["不要耸肩","重量宁轻勿重","保持躯干稳定，不要靠摆动甩起"]
      },
      {
        id:"db-curl",
        title:"哑铃弯举",
        keywords:["哑铃弯举"],
        focus:["肱二头"],
        diagram:"起始：双手持哑铃，掌心向前或自然旋转\n弯举：上臂尽量固定，前臂向上卷起\n下放：控制回到底部，不要完全放松张力",
        cautions:["不要摆腰借力","手腕别后折","顶端停顿一下会更容易找到发力"]
      },
      {
        id:"hammer-curl",
        title:"锤式弯举",
        keywords:["锤式弯举"],
        focus:["肱肌","肱桡肌","肱二头辅助"],
        diagram:"起始：双手持哑铃，掌心相对\n弯举：保持锤式握法向上卷起\n下放：控制回到底部，保持肘部位置稳定",
        cautions:["不要摆腰借力","肘不要向前飘太多","重量过大时容易变成甩动"]
      },
      {
        id:"band-curl",
        title:"弹力绳弯举",
        keywords:["弹力绳弯举","弹力带弯举","阻力带弯举"],
        focus:["肱二头","弹力绳持续张力"],
        diagram:"起始：双脚踩住弹力绳，双手握住绳端，肘贴近身体两侧\n弯举：上臂尽量固定，前臂向上卷起\n下放：受控回到底部，保持弹力绳仍有张力",
        cautions:["确认脚下固定稳","不要摆腰借力","张力太大时换轻阻力或缩短站距"]
      },
      {
        id:"triceps-overhead",
        title:"过顶哑铃臂屈伸",
        keywords:["过顶哑铃臂屈伸","臂屈伸"],
        focus:["肱三头长头"],
        diagram:"起始：哑铃举过头顶，肘朝前\n下放：前臂向后折叠\n推起：伸肘回到头顶",
        cautions:["肘尽量别外张太开","核心收紧避免下背代偿","肩不舒服时先减重"]
      },
      {
        id:"goblet-squat",
        title:"哑铃杯式深蹲",
        keywords:["哑铃杯式深蹲","杯式深蹲"],
        focus:["股四头","臀","核心"],
        diagram:"起始：哑铃抱胸前，脚略宽于肩\n下蹲：臀向后下坐，膝盖跟脚尖同向\n站起：全脚掌发力站回",
        cautions:["不要塌腰含胸","膝盖不要内扣","蹲不深先保证稳定和中立位"]
      },
      {
        id:"bulgarian-split-squat",
        title:"保加利亚分腿蹲",
        keywords:["保加利亚分腿蹲","分腿蹲"],
        focus:["股四头","臀","单腿稳定"],
        diagram:"起始：后脚搭在凳子或固定支撑上，前脚站稳\n下降：前腿屈膝下蹲，躯干略前倾\n底部：前脚全脚掌踩稳，膝盖跟脚尖同向\n站起：前腿发力站回",
        cautions:["前脚别站太近，膝盖压力会变大","先徒手找平衡再加哑铃","不要用后腿猛蹬"]
      },
      {
        id:"rdl",
        title:"哑铃罗马尼亚硬拉",
        keywords:["哑铃罗马尼亚硬拉","罗马尼亚硬拉","硬拉"],
        focus:["腘绳肌","臀","下背等长稳定"],
        diagram:"起始：双手持铃站立\n下放：髋向后折叠，哑铃贴近大腿向下\n底部：感到大腿后侧拉伸\n起身：夹臀伸髋站起",
        cautions:["重点是髋折叠，不是弯腰找地","背部保持中立","下放到拉伸明显即可，不必强求更低"]
      },
      {
        id:"db-calf-raise",
        title:"哑铃提踵",
        keywords:["哑铃提踵","提踵"],
        focus:["腓肠肌","比目鱼肌","脚踝稳定"],
        diagram:"起始：手持哑铃站稳，脚掌踩实\n上抬：脚跟向上抬到最高点\n顶端：小腿收紧，停 1 秒\n下放：控制脚跟回落，保持平衡",
        cautions:["不要快速弹跳","顶峰停顿比追重量更重要","需要时扶墙保持稳定"]
      },
      {
        id:"scapular-pushup",
        title:"肩胛俯卧撑",
        keywords:["肩胛俯卧撑","肩胛撑","肩胛支撑"],
        focus:["肩胛稳定","前锯肌","胸肩热身"],
        diagram:"起始：直臂俯卧撑支撑，身体保持一条线\n下沉：手臂不弯，让肩胛自然靠近\n推远：把地面推远，肩胛前伸，背上方微微拱起\n回位：保持核心稳定，节奏慢而可控",
        cautions:["全程不要屈肘做成小俯卧撑","腰不要塌，臀不要翘","只做肩胛活动，幅度宁小勿乱"]
      },
      {
        id:"shoulder-circles",
        title:"肩绕环",
        keywords:["肩绕环","肩部绕环","肩关节绕环"],
        focus:["肩关节活动度","肩胛热身"],
        diagram:"站姿或跪姿保持躯干稳定\n肩膀带动手臂做小到中等幅度绕环\n先向前绕，再向后绕，保持呼吸自然",
        cautions:["不要用腰背大幅摆动代偿","肩前侧夹痛时缩小幅度","热身动作不追求速度"]
      },
      {
        id:"bodyweight-squat",
        title:"标准深蹲",
        keywords:["标准深蹲","徒手深蹲","深蹲","全深蹲","squat"],
        focus:["股四头","臀","髋膝踝协调"],
        diagram:"起始：双脚约肩宽或略宽，脚尖略微外转\n下蹲：背部保持挺直，髋和膝同时弯曲\n底部：有控制地下到足够深，大腿后侧接近小腿\n站起：只靠腿部力量站起，不用摇晃反弹",
        cautions:["膝盖不要内扣","脚跟不要抬起","窄距深蹲不稳时用它作为安全回退"]
      },
      {
        id:"close-squat",
        title:"窄距深蹲",
        keywords:["窄距深蹲","窄站距深蹲","窄距深蹲测试"],
        focus:["股四头","臀","踝关节活动度"],
        diagram:"起始：双脚脚跟相碰或非常接近，脚尖微微外转，双臂前伸帮助平衡\n下蹲：胸部逐渐接近大腿，脚跟保持贴地\n底部：膝盖不内扣，身体不后倒\n站起：从底部稳定站回",
        cautions:["脚跟抬起、膝盖内扣或身体后倒时退回标准深蹲","先用慢速和小幅度建立控制","不要为了到底而牺牲膝踝稳定"]
      },
      {
        id:"offset-squat",
        title:"偏重深蹲",
        keywords:["偏重深蹲","偏重深蹲预备","第七式偏重深蹲"],
        focus:["股四头","臀","单腿稳定","平衡协调"],
        diagram:"起始：一只脚踩地，另一只脚的脚跟放在前方支撑物上\n下蹲：主力腿承担大部分负荷，辅助腿只帮助平衡\n底部：短暂停顿，保持脚跟贴地和身体控制\n站起：主力腿发力回到起始位",
        cautions:["支撑物从稳定低物开始，不必一开始就用球","前方支撑腿不能承担主要发力","本周只做预备探索，平衡明显差时取消"]
      },
      {
        id:"assisted-single-leg-half-squat",
        title:"辅助单腿半深蹲",
        keywords:["辅助单腿半深蹲","单腿半深蹲","扶墙单腿半深蹲"],
        focus:["股四头","臀","单腿稳定"],
        diagram:"起始：单脚站稳，手扶墙或门框保持平衡\n下降：慢慢屈膝屈髋，下到能控制的半程深度\n站起：前脚全脚掌发力，膝盖保持稳定\n换边：左右侧分别完成，不抢速度",
        cautions:["不要追求极限深度","膝盖不要左右晃或内扣","扶手只辅助平衡，不要把自己拉起来"]
      },
      {
        id:"assisted-single-leg-squat-box",
        title:"辅助单腿深蹲到箱/椅",
        keywords:["辅助单腿深蹲到箱/椅","辅助单腿深蹲到箱","辅助单腿深蹲到椅","单腿深蹲到箱","箱式单腿深蹲"],
        focus:["股四头","臀","单腿稳定"],
        diagram:"起始：站在箱或椅前，单脚站稳，另一腿向前轻伸\n下降：慢慢坐向箱面，只轻触不放松\n站起：站立腿发力推回，保持膝盖跟脚尖同向\n辅助：需要时扶墙或门框控制平衡",
        cautions:["箱子要稳，不要滑动","触箱后不要整个人塌坐","膝盖疼或晃动明显时升高箱面"]
      },
      {
        id:"short-bridge",
        title:"臀桥 / 短桥",
        keywords:["臀桥","短桥","臀桥或短桥"],
        focus:["臀","腘绳肌","脊柱后侧链"],
        diagram:"起始：仰卧屈膝，脚掌踩地，手臂放身体两侧\n抬起：收紧臀部，把髋部抬到肩、髋、膝接近一线\n顶端：停顿一瞬间，感受臀部发力\n下放：慢慢回到地面，不要砸下去",
        cautions:["不要用腰猛拱代替伸髋","膝盖保持稳定不要外翻内扣","顶端肋骨不要过度外翻"]
      },
      {
        id:"table-bridge",
        title:"直桥",
        keywords:["直桥预备/桌桥","直桥预备","桌桥","直桥"],
        focus:["脊柱后侧链","肩伸展","臀","手臂支撑"],
        diagram:"起始：坐姿，双腿伸直，双手撑在髋部两侧\n抬起：手掌下压，手臂绷紧，把髋部向上推到双腿和躯干成一条线\n顶部：看向上方，身体由手掌和脚跟支撑\n下放：受控回到起始位",
        cautions:["肩腕无不适再增加次数","标准版本困难时先缩短力臂或弯腿","腰部不适时退回短桥"]
      },
      {
        id:"high-low-bridge",
        title:"高低桥",
        keywords:["高低桥","桥第三式高低桥"],
        focus:["脊柱后侧链","肩胸活动度","手腕支撑","桥进阶"],
        diagram:"起始：找一个约膝盖高度或略高的稳固支撑物，身体向后躺在支撑物上，双脚踩地\n手位：双手放在头部两侧，手指朝脚\n推起：用手和腿推起髋部，让背部形成弧形\n完成：不要求手臂完全伸直，先以控制和舒适为主",
        cautions:["支撑物越高越容易，先从更容易的高度开始","腰部不适时退回直桥","不要强行压到手腕或肩部疼痛位置"]
      },
      {
        id:"hanging-knee-raise",
        title:"悬垂屈膝举腿",
        keywords:["悬垂屈膝举腿","悬垂举膝","屈膝举腿","悬垂屈膝"],
        focus:["下腹控制","髋屈控制","握力"],
        diagram:"起始：双手抓住高过头顶的横杆，身体自然悬垂，肩部保持收紧\n上举：平稳抬膝到骨盆高度，大腿约与地面平行\n顶部：腹部收紧并短暂停顿\n下放：控制下降到身体伸展",
        cautions:["不要完全挂在关节上","不摆动，不甩腿","握力不足或动作变形时改仰卧举腿"]
      },
      {
        id:"dead-hang-grip",
        title:"悬垂抓握",
        keywords:["悬垂抓握","悬垂","死悬垂","抓握悬垂"],
        focus:["握力","肩胛稳定","前臂"],
        diagram:"起始：双手握杠，脚离地或轻触地面减重\n保持：肩膀远离耳朵，身体稳定，呼吸自然\n结束：脚先落地，再松手退出",
        cautions:["不要耸肩挂死","手掌疼痛或肘肩不适时缩短时间","不要从杠上突然跳落"]
      },
      {
        id:"hip-circles",
        title:"髋部环绕",
        keywords:["髋部环绕","髋关节环绕","髋绕环"],
        focus:["髋关节活动度","热身"],
        diagram:"站姿双脚踩稳，双手可扶髋\n骨盆带动髋部做小幅环绕\n左右方向都做，逐渐找到顺畅范围",
        cautions:["不要用腰椎大幅扭转代偿","动作保持慢而均匀","有髋部夹痛时缩小幅度"]
      },
      {
        id:"ankle-mobility",
        title:"踝关节活动",
        keywords:["踝关节活动","踝活动","踝关节活动度"],
        focus:["踝关节活动度","小腿","深蹲准备"],
        diagram:"进入半跪或弓步位，前脚全脚掌踩稳\n膝盖沿脚尖方向缓慢向前移动\n回到起始位，重复几次后换边",
        cautions:["脚跟不要离地","膝盖不要向内扣","只做活动度，不要压到疼痛"]
      },
      {
        id:"chest-stretch",
        title:"胸小肌/胸大肌拉伸",
        keywords:["胸小肌/胸大肌拉伸","胸小肌拉伸","胸大肌拉伸","胸部拉伸"],
        focus:["胸大肌","胸小肌","肩前侧放松"],
        diagram:"前臂或手掌扶在墙边，肩膀放松\n身体慢慢向外转开，找到胸前侧拉伸感\n保持稳定呼吸，再缓慢退出换边",
        cautions:["不要把肩顶到疼痛位置","只要拉伸感，不追求越痛越好","肩前侧不适时降低手臂高度"]
      },
      {
        id:"lat-stretch",
        title:"背阔肌拉伸",
        keywords:["背阔肌拉伸","背阔拉伸"],
        focus:["背阔肌","肩背活动度"],
        diagram:"双手扶墙、桌沿或固定支撑\n髋部向后坐，胸口慢慢向下沉\n在腋下到背侧找到拉伸感，保持呼吸",
        cautions:["不要压到肩关节刺痛","腰不要塌得太夸张","两侧分别做时注意左右差异"]
      },
      {
        id:"hip-flexor-stretch",
        title:"髋屈肌拉伸",
        keywords:["髋屈肌拉伸","髋屈肌放松","髂腰肌拉伸"],
        focus:["髋屈肌","髂腰肌","股直肌"],
        diagram:"半跪姿，前脚踩稳，后膝垫软物\n骨盆轻微后倾，身体整体向前移动一点\n在后侧髋前方找到拉伸感，保持呼吸后换边",
        cautions:["不要用塌腰换幅度","膝盖不舒服时垫厚一点","只保持拉伸感，不要弹震"]
      },
      {
        id:"bird-dog",
        title:"鸟狗",
        keywords:["鸟狗","Bird Dog"],
        focus:["核心稳定","臀","肩胛稳定"],
        diagram:"起始：四点跪姿，双手在肩下，双膝在髋下\n伸展：对侧手脚同时向远处伸直\n停顿：骨盆保持水平，腰不塌\n回位：慢慢收回，再换另一侧",
        cautions:["不要为了抬高腿而塌腰","动作越慢越能练核心稳定","骨盆左右晃动明显就缩短幅度"]
      },
      {
        id:"adductor-stretch",
        title:"大腿内侧拉伸 / 放松",
        keywords:["大腿内侧放松拉伸","大腿内侧拉伸","大腿内侧轻度放松","大腿内侧"],
        focus:["内收肌","髋部活动度","恢复"],
        diagram:"起始：进入侧向或侧卧大腿内侧拉伸位\n拉伸：慢慢打开髋部，找到大腿内侧拉伸感\n保持：稳定呼吸 30–40 秒\n回位：缓慢退出，不要弹震",
        cautions:["只要拉伸感，不追求疼痛","酸痛明显时减小幅度","两侧都做，注意左右差异"]
      },
      {
        id:"brisk-walk",
        title:"快走",
        keywords:["快走"],
        focus:["恢复","循环","低强度有氧"],
        diagram:"保持轻微气喘但能说话的节奏，步幅自然，手臂轻微摆动\n结束前逐渐放慢，不要突然停下",
        cautions:["恢复日不要做成高强度冲刺","膝踝不适时降低速度","保持能稳定呼吸的强度"]
      },
      {
        id:"walk",
        title:"散步",
        keywords:["散步"],
        focus:["恢复","循环","放松"],
        diagram:"保持轻松步速，呼吸自然，身体放松\n适合休息日或训练后作为低压力活动",
        cautions:["不要为了补量走到疲劳明显","脚底或膝盖不适时减少时长","天气或路面差时优先安全"]
      },
      {
        id:"upper-body-stretch",
        title:"胸、背、肩拉伸",
        keywords:["胸、背、肩拉伸","胸、背、髋部拉伸","肩背拉伸","肩部轻拉伸"],
        focus:["胸背肩活动度","恢复"],
        diagram:"围绕胸、背、肩做轻柔拉伸，每个方向保持稳定呼吸\n需要髋部放松时另加髋屈肌或内收肌拉伸",
        cautions:["拉伸不要弹震","只要拉伸感，不追求疼痛","肩前侧不适时缩小幅度"]
      },
      {
        id:"full-body-stretch",
        title:"全身拉伸",
        keywords:["全身拉伸","全身轻拉伸"],
        focus:["全身恢复","活动度"],
        diagram:"按肩背、髋、腿后侧、内侧等部位依次轻柔拉伸\n每个动作保持稳定呼吸，整体以恢复为主",
        cautions:["不要把恢复拉伸做成高强度训练","酸痛明显的部位缩短时间","出现刺痛或麻木立即停止"]
      },
      {
        id:"general-stretch",
        title:"拉伸",
        keywords:["拉伸","通用拉伸"],
        focus:["恢复","活动度"],
        diagram:"缓慢进入拉伸位，保持稳定呼吸，再缓慢退出\n具体部位按当天计划文字执行",
        cautions:["不要弹震","有疼痛而不是拉伸感时立即停","训练后拉伸以放松为主"]
      }
    ];

    const EXERCISE_GIF_MAP = {
      "肩胛引体/沉肩悬垂": { gif:"ai_scapular_pull_20261219.gif", label:"肩胛引体", note:"AI 生成示意。保持手臂接近伸直，观察肩胛带动身体的小幅升降。" },
      "肩胛引体": { gif:"ai_scapular_pull_20261219.gif", label:"肩胛引体", note:"AI 生成示意。保持手臂接近伸直，观察肩胛带动身体的小幅升降。" },
      "沉肩悬垂": { gif:"ai_scapular_pull_20261219.gif", label:"肩胛引体", note:"AI 生成示意。保持手臂接近伸直，观察肩胛带动身体的小幅升降。" },
      "弹力绳直臂下拉": { gif:"ai_band_straight_arm_pulldown_20261219.gif", label:"弹力绳直臂下拉", note:"AI 生成示意。深红标示主要肌群，浅红标示辅助肌群。动作要点和节奏以文字说明为准。" },
      "弹力绳下拉": { gif:"ai_lat_pulldown_band_20261219.gif", label:"弹力绳高位下拉", note:"AI 生成示意。深红标示主要肌群，浅红标示辅助肌群。动作要点和节奏以文字说明为准。" },
      "保加利亚分腿蹲": { gif:"ai_bulgarian_split_squat_20261219.gif", label:"保加利亚分腿蹲", note:"AI 生成示意。深红标示主要肌群，浅红标示辅助肌群。图中示范一侧，按计划换边。" },
      "哑铃提踵": { gif:"ai_db_calf_raise_20261219.gif", label:"哑铃提踵", note:"AI 生成示意。红色标示目标肌群。动作要点和节奏以文字说明为准。" },
      "鸟狗": { gif:"ai_bird_dog_20261219.gif", label:"鸟狗", note:"AI 生成示意。示范一组对侧手脚的伸展。回到四点跪姿后换边。" },
      "下犬式俯卧撑": { gif:"ai_pike_pushup_20261219.gif", label:"下犬式俯卧撑", note:"AI 生成示意。深红标示主要肌群，浅红标示辅助肌群。动作要点和节奏以文字说明为准。" },
      "Pike Push-up": { gif:"ai_pike_pushup_20261219.gif", label:"下犬式俯卧撑", note:"AI 生成示意。深红标示主要肌群，浅红标示辅助肌群。动作要点和节奏以文字说明为准。" },
      "乌鸦式": { gif:"ai_crow_stand_20261219.gif", label:"乌鸦式", note:"AI 生成示意。从双脚支撑逐步过渡到手掌支撑。停留时间按当天计划执行。" },
      "大腿内侧放松拉伸": { gif:"ai_adductor_stretch_20261219.gif", label:"大腿内侧拉伸", note:"AI 生成示意。示范一侧大腿内侧拉伸。保持时间和换边按计划执行。" },
      "大腿内侧拉伸": { gif:"ai_adductor_stretch_20261219.gif", label:"大腿内侧拉伸", note:"AI 生成示意。示范一侧大腿内侧拉伸。保持时间和换边按计划执行。" },
      "大腿内侧轻度放松": { gif:"ai_adductor_stretch_20261219.gif", label:"大腿内侧拉伸", note:"AI 生成示意。示范一侧大腿内侧拉伸。保持时间和换边按计划执行。" },
      "快走": { gif:"ai_brisk_walk_20261219.gif", label:"快走", note:"AI 生成示意。示范快走时的步态和摆臂。速度和时长按计划调整。" },
      "散步": { gif:"ai_walk_20261219.gif", label:"散步", note:"AI 生成示意。示范自然步行和放松摆臂。步幅和时长按计划调整。" },
      "胸、背、肩拉伸": { gif:"ai_upper_body_stretch_20261219.gif", label:"开臂与环抱", note:"AI 生成示意。以开臂和环抱示范上身伸展。其他部位按当天计划执行。" },
      "胸、背、髋部拉伸": { gif:"ai_upper_body_stretch_20261219.gif", label:"开臂与环抱", note:"AI 生成示意。以开臂和环抱示范上身伸展。其他部位按当天计划执行。" },
      "肩背拉伸": { gif:"ai_upper_body_stretch_20261219.gif", label:"开臂与环抱", note:"AI 生成示意。以开臂和环抱示范上身伸展。其他部位按当天计划执行。" },
      "肩部轻拉伸": { gif:"ai_upper_body_stretch_20261219.gif", label:"开臂与环抱", note:"AI 生成示意。以开臂和环抱示范上身伸展。其他部位按当天计划执行。" },
      "全身轻拉伸": { gif:"ai_full_body_stretch_20261219.gif", label:"全身拉伸 · 四个部位", note:"AI 生成示意。依次演示肩背、髋部、大腿后侧和内侧的拉伸。换边和停留时间以计划为准。" },
      "全身拉伸": { gif:"ai_full_body_stretch_20261219.gif", label:"全身拉伸 · 四个部位", note:"AI 生成示意。依次演示肩背、髋部、大腿后侧和内侧的拉伸。换边和停留时间以计划为准。" },
      "拉伸": { gif:"ai_general_stretch_20261219.gif", label:"肩部横向拉伸", note:"AI 生成示意。以肩部横向拉伸为例。具体部位与保持时间以计划为准。" },
      "肩胛俯卧撑": { gif:"ai_scapular_pushup_20261219.gif", label:"肩胛俯卧撑", note:"AI 生成示意。手臂保持伸直，观察肩胛附近的小幅度变化。" },
      "肩绕环": { gif:"ai_shoulder_circles_20261219.gif", label:"肩绕环", note:"AI 生成示意。示范一圈肩部绕环。方向和圈数按计划调整。" },
      "肩部绕环": { gif:"ai_shoulder_circles_20261219.gif", label:"肩绕环", note:"AI 生成示意。示范一圈肩部绕环。方向和圈数按计划调整。" },
      "标准深幅俯卧撑": { gif:"ai_deep_pushup_20261219.gif", label:"标准深幅俯卧撑", note:"AI 生成示意。深红标示主要肌群，浅红标示辅助肌群。动作要点和节奏以文字说明为准。" },
      "下斜深幅俯卧撑": { gif:"ai_decline_deep_pushup_20261219.gif", label:"下斜深幅俯卧撑", note:"AI 生成示意。深红标示主要肌群，浅红标示辅助肌群。动作要点和节奏以文字说明为准。" },
      "徒手深蹲": { gif:"ai_bodyweight_squat_20261219.gif", label:"标准深蹲", note:"AI 生成示意。深红标示主要肌群，浅红标示辅助肌群。动作要点和节奏以文字说明为准。" },
      "标准深蹲": { gif:"ai_bodyweight_squat_20261219.gif", label:"标准深蹲", note:"AI 生成示意。深红标示主要肌群，浅红标示辅助肌群。动作要点和节奏以文字说明为准。" },
      "窄距深蹲": { gif:"ai_close_squat_20261219.gif", label:"窄距深蹲", note:"AI 生成示意。深红标示主要肌群，浅红标示辅助肌群。动作要点和节奏以文字说明为准。" },
      "偏重深蹲": { gif:"ai_offset_squat_20261219.gif", label:"偏重深蹲", note:"AI 生成示意。深红标示主要肌群，浅红标示辅助肌群。图中示范一侧，按计划换边。" },
      "辅助单腿半深蹲": { gif:"ai_assisted_single_leg_half_squat_20261219.gif", label:"辅助单腿半深蹲", note:"AI 生成示意。深红标示主要肌群，浅红标示辅助肌群。图中示范一侧，按计划换边。" },
      "辅助单腿深蹲到箱/椅": { gif:"ai_assisted_single_leg_squat_box_20261219.gif", label:"辅助单腿深蹲到箱/椅", note:"AI 生成示意。深红标示主要肌群，浅红标示辅助肌群。图中示范一侧，按计划换边。" },
      "辅助单腿深蹲到箱": { gif:"ai_assisted_single_leg_squat_box_20261219.gif", label:"辅助单腿深蹲到箱/椅", note:"AI 生成示意。深红标示主要肌群，浅红标示辅助肌群。图中示范一侧，按计划换边。" },
      "辅助单腿深蹲到椅": { gif:"ai_assisted_single_leg_squat_box_20261219.gif", label:"辅助单腿深蹲到箱/椅", note:"AI 生成示意。深红标示主要肌群，浅红标示辅助肌群。图中示范一侧，按计划换边。" },
      "臀桥": { gif:"ai_short_bridge_20261219.gif", label:"臀桥 / 短桥", note:"AI 生成示意。深红标示主要肌群，浅红标示辅助肌群。动作要点和节奏以文字说明为准。" },
      "短桥": { gif:"ai_short_bridge_20261219.gif", label:"臀桥 / 短桥", note:"AI 生成示意。深红标示主要肌群，浅红标示辅助肌群。动作要点和节奏以文字说明为准。" },
      "直桥预备/桌桥": { gif:"ai_tabletop_bridge_20261219.gif", label:"桌桥（屈膝）", note:"AI 生成示意。桌桥是屈膝预备动作。双脚踩地，抬髋至躯干和大腿接近一线。" },
      "直桥预备": { gif:"ai_tabletop_bridge_20261219.gif", label:"桌桥（屈膝）", note:"AI 生成示意。桌桥是屈膝预备动作。双脚踩地，抬髋至躯干和大腿接近一线。" },
      "桌桥": { gif:"ai_tabletop_bridge_20261219.gif", label:"桌桥（屈膝）", note:"AI 生成示意。桌桥是屈膝预备动作。双脚踩地，抬髋至躯干和大腿接近一线。" },
      "直桥": { gif:"ai_table_bridge_20261219.gif", label:"直桥", note:"AI 生成示意。直桥用双手和脚跟支撑。可切换查看屈膝的桌桥预备动作。" },
      "高低桥": { gif:"ai_high_low_bridge_20261219.gif", label:"高低桥", note:"AI 生成示意。双手撑在约膝高的平台上，双脚踩地。图中演示屈肘推起和回落。" },
      "水平引体向上": { gif:"ai_horizontal_pullup_20261219.gif", label:"水平引体向上", note:"AI 生成示意。深红标示主要肌群，浅红标示辅助肌群。动作要点和节奏以文字说明为准。" },
      "悬垂屈膝举腿": { gif:"ai_hanging_knee_raise_20261219.gif", label:"悬垂屈膝举腿", note:"AI 生成示意。深红标示主要肌群，浅红标示辅助肌群。动作要点和节奏以文字说明为准。" },
      "悬垂举膝": { gif:"ai_hanging_knee_raise_20261219.gif", label:"悬垂屈膝举腿", note:"AI 生成示意。深红标示主要肌群，浅红标示辅助肌群。动作要点和节奏以文字说明为准。" },
      "悬垂抓握": { gif:"ai_dead_hang_grip_20261219.gif", label:"悬垂抓握", note:"AI 生成示意。演示悬垂抓握的保持姿势。保持时间以计划为准。" },
      "髋部环绕": { gif:"ai_hip_circles_20261219.gif", label:"髋部环绕", note:"AI 生成示意。示范一圈小幅髋部环绕。方向和圈数按计划调整。" },
      "踝关节活动": { gif:"ai_ankle_mobility_20261219.gif", label:"踝关节活动", note:"AI 生成示意。图中示范一侧的踝关节活动。按计划换边。" },
      "胸小肌/胸大肌拉伸": { gif:"ai_chest_stretch_20261219.gif", label:"胸小肌/胸大肌拉伸", note:"AI 生成示意。红色标示目标肌群。图中示范一侧，按计划换边。" },
      "胸小肌拉伸": { gif:"ai_chest_stretch_20261219.gif", label:"胸小肌/胸大肌拉伸", note:"AI 生成示意。红色标示目标肌群。图中示范一侧，按计划换边。" },
      "胸大肌拉伸": { gif:"ai_chest_stretch_20261219.gif", label:"胸小肌/胸大肌拉伸", note:"AI 生成示意。红色标示目标肌群。图中示范一侧，按计划换边。" },
      "背阔肌拉伸": { gif:"ai_lat_stretch_20261219.gif", label:"背阔肌拉伸", note:"AI 生成示意。红色标示目标肌群。动作要点和节奏以文字说明为准。" },
      "髋屈肌拉伸": { gif:"ai_hip_flexor_stretch_20261219.gif", label:"髋屈肌拉伸", note:"AI 生成示意。深红标示主要肌群，浅红标示辅助肌群。图中示范一侧，按计划换边。" },
      "下斜俯卧撑": { gif:"ai_decline_pushup_20261219.gif", label:"下斜俯卧撑", note:"AI 生成示意。深红标示主要肌群，浅红标示辅助肌群。动作要点和节奏以文字说明为准。" },
      "宽距俯卧撑": { gif:"ai_wide_pushup_20261219.gif", label:"宽距俯卧撑", note:"AI 生成示意。深红标示主要肌群，浅红标示辅助肌群。动作要点和节奏以文字说明为准。" },
      "俯卧撑": { gif:"ai_standard_pushup_20261219.gif", label:"标准俯卧撑", note:"AI 生成示意。深红标示主要肌群，浅红标示辅助肌群。动作要点和节奏以文字说明为准。" },
      "标准俯卧撑": { gif:"ai_standard_pushup_20261219.gif", label:"标准俯卧撑", note:"AI 生成示意。深红标示主要肌群，浅红标示辅助肌群。动作要点和节奏以文字说明为准。" },
      "窄距俯卧撑": { gif:"ai_close_grip_pushup_20261219.gif", label:"窄距俯卧撑", note:"AI 生成示意。深红标示主要肌群，浅红标示辅助肌群。动作要点和节奏以文字说明为准。" },
      "机械递减俯卧撑": { gif:"ai_mechanical_drop_pushup_20261219.gif", label:"机械递减俯卧撑", note:"AI 生成示意。依次示范标准俯卧撑和跪姿俯卧撑，展示如何切换到较轻松的版本。" },
      "哑铃地板卧推": { gif:"ai_db_floor_press_20261219.gif", label:"哑铃地板卧推", note:"AI 生成示意。深红标示主要肌群，浅红标示辅助肌群。动作要点和节奏以文字说明为准。" },
      "哑铃飞鸟": { gif:"ai_db_fly_20261219.gif", label:"哑铃飞鸟", note:"AI 生成示意。深红标示主要肌群，浅红标示辅助肌群。动作要点和节奏以文字说明为准。" },
      "哑铃肩推": { gif:"ai_db_shoulder_press_20261219.gif", label:"坐姿哑铃肩推", note:"AI 生成示意。深红标示主要肌群，浅红标示辅助肌群。动作要点和节奏以文字说明为准。" },
      "侧平举": { gif:"ai_lateral_raise_20261219.gif", label:"侧平举", note:"AI 生成示意。深红标示主要肌群，浅红标示辅助肌群。动作要点和节奏以文字说明为准。" },
      "单臂侧平举": { gif:"ai_single_arm_lateral_raise_20261219.gif", label:"单臂侧平举", note:"AI 生成示意。深红标示主要肌群，浅红标示辅助肌群。图中示范一侧，按计划换边。" },
      "弹力绳侧平举": { gif:"ai_band_lateral_raise_20261219.gif", label:"弹力绳侧平举", note:"AI 生成示意。深红标示主要肌群，浅红标示辅助肌群。动作要点和节奏以文字说明为准。" },
      "前平举": { gif:"ai_front_raise_20261219.gif", label:"前平举", note:"AI 生成示意。红色标示目标肌群。动作要点和节奏以文字说明为准。" },
      "仰卧举腿": { gif:"ai_leg_raise_20261219.gif", label:"仰卧举腿", note:"AI 生成示意。深红标示主要肌群，浅红标示辅助肌群。动作要点和节奏以文字说明为准。" },
      "反向卷腹": { gif:"ai_reverse_crunch_20261219.gif", label:"反向卷腹", note:"AI 生成示意。深红标示主要肌群，浅红标示辅助肌群。动作要点和节奏以文字说明为准。" },
      "短平板支撑": { gif:"ai_short_plank_20261219.gif", label:"短平板支撑", note:"AI 生成示意。演示短时间的前臂支撑。保持时间以计划为准。" },
      "平板支撑": { gif:"ai_plank_20261219.gif", label:"平板支撑", note:"AI 生成示意。保持支撑，身体稳定。保持时间以计划为准。" },
      "侧桥": { gif:"ai_side_plank_20261219.gif", label:"侧桥", note:"AI 生成示意。图中示范一侧支撑。按计划换边，保持时间以计划为准。" },
      "死虫": { gif:"ai_dead_bug_20261219.gif", label:"死虫", note:"AI 生成示意。示范一侧手臂和对侧腿的伸展。回到起始位后换边。" },
      "卷腹": { gif:"ai_crunch_20261219.gif", label:"卷腹", note:"AI 生成示意。深红标示主要肌群，浅红标示辅助肌群。动作要点和节奏以文字说明为准。" },
      "俄罗斯转体": { gif:"ai_russian_twist_20261219.gif", label:"俄罗斯转体", note:"AI 生成示意。深红标示主要肌群，浅红标示辅助肌群。动作要点和节奏以文字说明为准。" },
      "引体向上": { gif:"ai_pullup_20261219.gif", label:"引体向上", note:"AI 生成示意。深红标示主要肌群，浅红标示辅助肌群。动作要点和节奏以文字说明为准。" },
      "离心引体向上": { gif:"ai_eccentric_pullup_20261219.gif", label:"离心引体向上", note:"AI 生成示意。只演示从杠上缓慢下放的阶段。每轮结束后从顶端重新开始。" },
      "引体向上顶峰停留": { gif:"ai_pull_up_hold_20261219.gif", label:"引体向上顶峰停留", note:"AI 生成示意。演示顶峰停留的姿势。保持时间以计划为准。" },
      "引体向上/弹力绳高位下拉": { gif:"ai_pullup_or_band_pulldown_20261219.gif", label:"引体向上或弹力绳高位下拉", note:"AI 生成示意。依次演示引体向上和弹力绳高位下拉。按计划选择其中一项。" },
      "单臂哑铃划船": { gif:"ai_single_arm_db_row_20261219.gif", label:"单臂哑铃划船", note:"AI 生成示意。深红标示主要肌群，浅红标示辅助肌群。图中示范一侧，按计划换边。" },
      "俯身双哑铃划船": { gif:"ai_bent_over_db_row_20261219.gif", label:"俯身双哑铃划船", note:"AI 生成示意。深红标示主要肌群，浅红标示辅助肌群。动作要点和节奏以文字说明为准。" },
      "弹力绳划船": { gif:"ai_band_row_20261219.gif", label:"弹力绳划船", note:"AI 生成示意。深红标示主要肌群，浅红标示辅助肌群。动作要点和节奏以文字说明为准。" },
      "弹力绳高位下拉": { gif:"ai_lat_pulldown_band_20261219.gif", label:"弹力绳高位下拉", note:"AI 生成示意。深红标示主要肌群，浅红标示辅助肌群。动作要点和节奏以文字说明为准。" },
      "弹力绳面拉": { gif:"ai_band_face_pull_20261219.gif", label:"弹力绳面拉", note:"AI 生成示意。深红标示主要肌群，浅红标示辅助肌群。动作要点和节奏以文字说明为准。" },
      "俯身反向飞鸟": { gif:"ai_reverse_fly_20261219.gif", label:"俯身反向飞鸟", note:"AI 生成示意。深红标示主要肌群，浅红标示辅助肌群。动作要点和节奏以文字说明为准。" },
      "哑铃弯举": { gif:"ai_db_curl_20261219.gif", label:"哑铃弯举", note:"AI 生成示意。深红标示主要肌群，浅红标示辅助肌群。动作要点和节奏以文字说明为准。" },
      "弹力绳弯举": { gif:"ai_band_curl_20261219.gif", label:"弹力绳弯举", note:"AI 生成示意。深红标示主要肌群，浅红标示辅助肌群。动作要点和节奏以文字说明为准。" },
      "锤式弯举": { gif:"ai_hammer_curl_20261219.gif", label:"锤式弯举", note:"AI 生成示意。红色标示目标肌群。动作要点和节奏以文字说明为准。" },
      "过顶哑铃臂屈伸": { gif:"ai_triceps_overhead_20261219.gif", label:"过顶哑铃臂屈伸", note:"AI 生成示意。红色标示目标肌群。动作要点和节奏以文字说明为准。" },
      "哑铃杯式深蹲": { gif:"ai_goblet_squat_20261219.gif", label:"哑铃杯式深蹲", note:"AI 生成示意。深红标示主要肌群，浅红标示辅助肌群。动作要点和节奏以文字说明为准。" },
      "哑铃罗马尼亚硬拉": { gif:"ai_rdl_20261219.gif", label:"哑铃罗马尼亚硬拉", note:"AI 生成示意。深红标示主要肌群，浅红标示辅助肌群。动作要点和节奏以文字说明为准。" }
    };
    const TRAINING_CAPTURE_ACTION_ALIASES = [
      { canonical:"引体向上", aliases:["引体向上","引体","pull up","pull-up","pullup","pull ups","pull-ups"] },
      { canonical:"离心引体向上", aliases:["离心引体向上","引体离心","eccentric pull up","eccentric pull-up"] },
      { canonical:"引体向上顶峰停留", aliases:["引体向上顶峰停留","顶峰停留引体","引体顶峰停留","pull up hold","pull-up hold"] },
      { canonical:"俯卧撑", aliases:["俯卧撑","push up","push-up","pushups","push ups"] },
      { canonical:"窄距俯卧撑", aliases:["窄距俯卧撑","close grip push up","close-grip push-up"] },
      { canonical:"机械递减俯卧撑", aliases:["机械递减俯卧撑","mechanical drop pushup","mechanical drop push-up"] },
      { canonical:"侧平举", aliases:["侧平举","侧平","lateral raise","side raise"] },
      { canonical:"单臂侧平举", aliases:["单臂侧平举","单侧侧平举","single arm lateral raise","single-arm lateral raise"] },
      { canonical:"弹力绳侧平举", aliases:["弹力绳侧平举","弹力带侧平举","band lateral raise"] },
      { canonical:"哑铃飞鸟", aliases:["哑铃飞鸟","dumbbell fly","db fly"] },
      { canonical:"俯身反向飞鸟", aliases:["俯身反向飞鸟","反向飞鸟","reverse fly","rear delt fly"] },
      { canonical:"哑铃肩推", aliases:["哑铃肩推","肩推","shoulder press"] },
      { canonical:"哑铃地板卧推", aliases:["哑铃地板卧推","地板卧推","卧推","bench press","floor press"] },
      { canonical:"哑铃杯式深蹲", aliases:["哑铃杯式深蹲","杯式深蹲","goblet squat"] },
      { canonical:"哑铃罗马尼亚硬拉", aliases:["哑铃罗马尼亚硬拉","罗马尼亚硬拉","硬拉","rdl","deadlift"] },
      { canonical:"单臂哑铃划船", aliases:["单臂哑铃划船","单臂划船","single arm dumbbell row","single-arm dumbbell row"] },
      { canonical:"俯身双哑铃划船", aliases:["俯身双哑铃划船","双哑铃划船","bent over dumbbell row","bent-over dumbbell row"] },
      { canonical:"弹力绳划船", aliases:["弹力绳划船","弹力带划船","阻力带划船","band row"] },
      { canonical:"弹力绳面拉", aliases:["弹力绳面拉","面拉","face pull"] },
      { canonical:"哑铃弯举", aliases:["哑铃弯举","dumbbell curl","db curl"] },
      { canonical:"锤式弯举", aliases:["锤式弯举","hammer curl"] },
      { canonical:"平板支撑", aliases:["平板支撑","plank"] },
      { canonical:"短平板支撑", aliases:["短平板支撑","short plank"] },
      { canonical:"侧桥", aliases:["侧桥","侧平板","侧向平板支撑","side plank","side plank hold"] },
      { canonical:"死虫", aliases:["死虫","dead bug","deadbug"] },
      { canonical:"卷腹", aliases:["卷腹","crunch","crunches"] },
      { canonical:"反向卷腹", aliases:["反向卷腹","reverse crunch"] },
      { canonical:"仰卧举腿", aliases:["仰卧举腿","leg raise"] },
      { canonical:"俄罗斯转体", aliases:["俄罗斯转体","russian twist"] },
      { canonical:"跑步", aliases:["跑步","跑了","慢跑","run","running"] },
      { canonical:"快走", aliases:["快走","walk","walking"] },
      { canonical:"散步", aliases:["散步","stroll"] },
      { canonical:"腿部训练", aliases:["练腿","腿练","练完腿","腿部训练"] }
    ];
    function stableTextHash(text){
      const raw = String(text || "");
      let hash = 2166136261;
      for(let i = 0; i < raw.length; i += 1){
        hash ^= raw.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
      }
      return (hash >>> 0).toString(36);
    }

    function makeExerciseKey(prefix, text){
      return `${prefix}_${stableTextHash(text)}`;
    }

    function uniqueCleanList(values){
      const seen = new Set();
      return (Array.isArray(values) ? values : [values])
        .flatMap((value) => Array.isArray(value) ? value : [value])
        .map((value) => String(value || "").trim())
        .filter((value) => {
          if(!value || seen.has(value)) return false;
          seen.add(value);
          return true;
        });
    }

    function inferExerciseCategory(name, focus = []){
      const text = `${name || ""} ${uniqueCleanList(focus).join(" ")}`;
      if(/拉伸|散步|快走|恢复|放松/.test(text)) return "recovery";
      if(/胸|俯卧撑|卧推|飞鸟/.test(text)) return "push";
      if(/背|划船|引体|下拉|面拉/.test(text)) return "pull";
      if(/肩|平举|肩推/.test(text)) return "shoulder";
      if(/腿|蹲|硬拉|提踵|臀|腘/.test(text)) return "legs";
      if(/腹|核心|平板|侧桥|死虫|卷腹|转体/.test(text)) return "core";
      return "general";
    }

    function normalizeExerciseLibraryAction(action, fallback = {}){
      const displayName = String(action?.displayName || action?.title || action?.name || fallback.displayName || "").trim();
      const aliases = uniqueCleanList([
        displayName,
        action?.aliases,
        action?.keywords,
        action?.replaceAliases ? [] : fallback.aliases
      ]);
      const sourceName = displayName || aliases[0] || fallback.displayName || fallback.exerciseKey || "自定义动作";
      const exerciseKey = String(action?.exerciseKey || action?.id || fallback.exerciseKey || makeExerciseKey("ex", sourceName)).trim();
      const mediaPath = action?.media?.path || action?.mediaPath || action?.gifPath || (action?.gif ? `gifs/${action.gif}` : fallback.media?.path || "");
      const sourceUrl = action?.sourceUrl || action?.media?.sourceUrl || fallback.sourceUrl || "";
      const sourceLabel = action?.sourceLabel || action?.media?.sourceLabel || fallback.sourceLabel || "";
      const focus = uniqueCleanList([action?.muscleGroups, action?.focus, fallback.muscleGroups]);
      const normalized = {
        exerciseKey,
        replaceAliases:!!action?.replaceAliases,
        englishName:action?.englishName || fallback.englishName || "",
        primaryMuscles:uniqueCleanList(action?.primaryMuscles || fallback.primaryMuscles || []),
        secondaryMuscles:uniqueCleanList(action?.secondaryMuscles || fallback.secondaryMuscles || []),
        movementTags:uniqueCleanList(action?.movementTags || fallback.movementTags || []),
        equipment:uniqueCleanList(action?.equipment || fallback.equipment || []),
        ...(typeof action?.supportsLoad === "boolean" ? {supportsLoad:action.supportsLoad} : {}),
        ...([1,2].includes(action?.equipmentCount) ? {equipmentCount:action.equipmentCount} : {}),
        exerciseType:action?.exerciseType || fallback.exerciseType || "strength",
        recordingMode:action?.recordingMode || fallback.recordingMode || "reps",
        laterality:action?.laterality || fallback.laterality || "bilateral",
        description:action?.description || fallback.description || "",
        provenance:action?.provenance || fallback.provenance || null,
        instructions:uniqueCleanList(action?.instructions || fallback.instructions || []),
        mediaMatch:action?.mediaMatch || fallback.mediaMatch || "reference",
        displayName: sourceName,
        aliases,
        category: action?.category || fallback.category || inferExerciseCategory(sourceName, focus),
        muscleGroups: focus,
        normalizationTags: uniqueCleanList([action?.normalizationTags, fallback.normalizationTags, action?.category]),
        userCreated: !!(action?.userCreated || fallback.userCreated),
        status: action?.status || fallback.status || "confirmed",
        auditLog: Array.isArray(action?.auditLog) ? action.auditLog : (fallback.auditLog || []),
        guide: {
          diagram: action?.guide?.diagram || action?.diagram || fallback.guide?.diagram || "",
          cautions: uniqueCleanList([action?.guide?.cautions, action?.cautions, fallback.guide?.cautions])
        },
        media: mediaPath ? {
          path: mediaPath,
          label: action?.media?.label || action?.label || fallback.media?.label || sourceName,
          note: action?.media?.note || action?.note || fallback.media?.note || "",
          sourceUrl,
          sourceLabel,
          variantLabel:action?.media?.variantLabel || fallback.media?.variantLabel || "",
          reviewSampleId:action?.media?.reviewSampleId || fallback.media?.reviewSampleId || "",
          approvalStatus:action?.media?.approvalStatus || fallback.media?.approvalStatus || "",
          approvalReceipt:action?.media?.approvalReceipt || fallback.media?.approvalReceipt || "",
          variants:(Array.isArray(action?.media?.variants)?action.media.variants:(fallback.media?.variants||[])).filter(v=>v?.path&&v.approvalStatus==="approved").map(v=>({...v}))
        } : null
      };
      if(sourceUrl || sourceLabel){
        normalized.auditLog = [
          ...normalized.auditLog,
          {
            type:"source",
            sourceUrl,
            sourceLabel,
            status:normalized.status,
            at: action?.sourceCheckedAt || fallback.sourceCheckedAt || ""
          }
        ].filter((item) => item.sourceUrl || item.sourceLabel || item.type !== "source");
      }
      return normalized;
    }

    function mergeExerciseLibraryAction(base, patch){
      const next = normalizeExerciseLibraryAction({
        ...base,
        ...patch,
        aliases: patch?.replaceAliases ? uniqueCleanList([patch.displayName, patch.aliases]) : uniqueCleanList([base?.aliases, patch?.aliases]),
        muscleGroups: uniqueCleanList([base?.muscleGroups, patch?.muscleGroups]),
        normalizationTags: uniqueCleanList([base?.normalizationTags, patch?.normalizationTags]),
        auditLog: [...(Array.isArray(base?.auditLog) ? base.auditLog : []), ...(Array.isArray(patch?.auditLog) ? patch.auditLog : [])],
        guide: {
          diagram: patch?.guide?.diagram || base?.guide?.diagram || "",
          cautions: uniqueCleanList([base?.guide?.cautions, patch?.guide?.cautions])
        },
        media: patch?.media || base?.media || null
      }, base);
      return next;
    }

    function findExerciseGuideForName(name){
      const raw = String(name || "").trim();
      if(!raw) return null;
      const candidates = (EXERCISE_GUIDES || []).map((guide) => {
        const titleParts = guide.id === "pullup-or-band-pulldown"
          ? []
          : String(guide.title || "").split(/[\/／]/).map((part) => part.trim()).filter(Boolean);
        return { guide, keywords:uniqueCleanList([guide.keywords, titleParts, guide.displayName, guide.title]) };
      });
      const exact = candidates.find((entry) => entry.keywords.some((keyword) => keyword === raw));
      if(exact) return exact.guide;
      const containsRaw = candidates.find((entry) => entry.keywords.some((keyword) => keyword.includes(raw)));
      if(containsRaw) return containsRaw.guide;
      const rawContainsKeyword = candidates.find((entry) => entry.keywords.some((keyword) => raw.includes(keyword)));
      return rawContainsKeyword?.guide || null;
    }

    function getExerciseGuideDisplayName(guide){
      const raw = String(guide?.displayName || guide?.title || "").trim();
      if(!raw) return "";
      return raw.split(/[\/／]/).map((part) => part.trim()).filter(Boolean)[0] || raw;
    }

    function addExerciseLibraryAction(map, action, fallback = {}){
      const normalized = normalizeExerciseLibraryAction(action, fallback);
      const existing = map.get(normalized.exerciseKey);
      map.set(normalized.exerciseKey, existing ? mergeExerciseLibraryAction(existing, normalized) : normalized);
      return map.get(normalized.exerciseKey);
    }
    function getExerciseLibraryAliasPatches(){
      return {
        pullup:["引体","正手引体"],
        "eccentric-pullup":["引体离心"],
        "standard-pushup":["标准俯卧撑","徒手俯卧撑"],
        "pike-pushup":["折刀俯卧撑"],
        "close-grip-pushup":["窄距"],
        "lat-pulldown-band":["弹力带高位下拉","阻力带高位下拉"],
        "band-row":["弹力带划船","阻力带划船","弹力绳坐姿划船"],
        "single-arm-db-row":["单臂划船"],
        "band-face-pull":["面拉","弹力带面拉"],
        "reverse-fly":["反向飞鸟","后束飞鸟"],
        "side-plank":["侧平板","侧向平板支撑","侧平板支撑"],
        walk:["轻松散步","可轻松散步"],
        "general-stretch":["胸、背、髋、肩轻拉伸","轻拉伸","胸、背、肩、髋轻度拉伸"],
        "opengym-1430":["双杠辅助臂屈伸"],
        "db-calf-raise":["小腿提踵","提踵"],
        "short-bridge":["臀桥","臀桥热身"],
        "assisted-single-leg-squat-box":["辅助单腿深蹲到底箱/椅"]
      };
    }

    function getDefaultExerciseLibrary(){
      const map = new Map();
      (EXERCISE_GUIDES || []).forEach((guide) => {
        const displayName = getExerciseGuideDisplayName(guide) || guide.title;
        addExerciseLibraryAction(map, {
          exerciseKey: guide.id || makeExerciseKey("guide", displayName),
          displayName,
          aliases: uniqueCleanList([guide.title, guide.keywords]),
          muscleGroups: guide.focus || [],
          normalizationTags: [guide.id || "", inferExerciseCategory(displayName, guide.focus)],
          guide:{
            diagram:guide.diagram || "",
            cautions:guide.cautions || []
          },
          status:"confirmed"
        });
      });
      Object.entries(EXERCISE_GIF_MAP || {}).forEach(([name, media]) => {
        const guide = findExerciseGuideForName(name) || findExerciseGuideForName(media?.label);
        const exerciseKey = guide?.id || makeExerciseKey("gif", media?.label || name);
        const displayName = guide ? getExerciseGuideDisplayName(guide) : (media?.label || name);
        const mediaPath = media?.path || (media?.gif ? `gifs/${media.gif}` : "");
        addExerciseLibraryAction(map, {
          exerciseKey,
          displayName,
          aliases: uniqueCleanList([name, media?.label, guide?.keywords, guide?.title]),
          muscleGroups: guide?.focus || [],
          normalizationTags: [guide?.id || "", "gif_media"].filter(Boolean),
          guide:{
            diagram:guide?.diagram || "",
            cautions:guide?.cautions || []
          },
          media: mediaPath ? {
            path:mediaPath,
            label:media.label || displayName,
            note:media.note || "",
            sourceUrl:media.sourceUrl || "",
            sourceLabel:media.sourceLabel || ""
          } : null,
          sourceUrl:media.sourceUrl || "",
          sourceLabel:media.sourceLabel || "",
          status:"confirmed"
        });
      });
      (TRAINING_CAPTURE_ACTION_ALIASES || []).forEach((entry) => {
        const guide = findExerciseGuideForName(entry.canonical);
        addExerciseLibraryAction(map, {
          exerciseKey: guide?.id || makeExerciseKey("alias", entry.canonical),
          displayName: entry.canonical,
          aliases: entry.aliases || [],
          muscleGroups: guide?.focus || [],
          normalizationTags:["capture_alias"]
        });
      });
      [...externalExerciseLibraryActions, ...getCustomExerciseLibraryActions()].forEach((action) => {
        addExerciseLibraryAction(map, action);
      });
      const patches = getExerciseLibraryAliasPatches();
      Object.entries(patches).forEach(([exerciseKey, aliases]) => {
        const existing = map.get(exerciseKey);
        if(existing){
          map.set(exerciseKey, mergeExerciseLibraryAction(existing, { exerciseKey, aliases }));
        }
      });
      return Array.from(map.values())
        .filter((action) => OFFICIAL_EXERCISE_LIBRARY_KEYS.has(action.exerciseKey) || action.userCreated)
        .sort((a, b) => a.displayName.localeCompare(b.displayName, "zh-CN"));
    }

    function getExerciseLibrary(options = {}){
      if(!exerciseLibraryCache || options.refresh){
        exerciseLibraryCache = getDefaultExerciseLibrary();
      }
      return exerciseLibraryCache.map((entry) => ({ ...entry, aliases:[...(entry.aliases || [])] }));
    }

    function getExerciseLibraryMediaKeys(){
      return Object.keys(EXERCISE_GIF_MAP || {});
    }

    function isExerciseLibraryMatch(entry, query, allowPartialName = true){
      const raw = String(query || "").trim();
      if(!raw || !entry) return false;
      const normalizedRaw = normalizeTrainingSearchText(raw);
      const names = uniqueCleanList([entry.displayName, entry.aliases]);
      return names.some((name) => {
        const normalizedName = normalizeTrainingSearchText(name);
        if(name === raw || normalizedName === normalizedRaw) return true;
        if(name.includes(raw) || normalizedName.includes(normalizedRaw)) return allowPartialName && raw.length >= 2;
        const isSpecificAlias = raw.length <= String(name || "").length || String(name || "").length >= 3 || /^[a-z0-9 ]+$/i.test(name);
        return isSpecificAlias && (raw.includes(name) || normalizedRaw.includes(normalizedName));
      });
    }

    // Preserve lookup for old plan names without presenting reference images as approved exercises.
    function findLegacyMediaAction(name, library){
      const media = Object.hasOwn(EXERCISE_GIF_MAP, name) && EXERCISE_GIF_MAP[name];
      if(!media) return null;
      const guide = findExerciseGuideForName(name);
      if(!guide) return null;
      return library.find(a => a.exerciseKey === guide.id) || normalizeExerciseLibraryAction({
        exerciseKey:guide.id, displayName:getExerciseGuideDisplayName(guide),
        aliases:guide.keywords, muscleGroups:guide.focus, guide, status:"reference",
        media:{ ...media, path:media.path || "gifs/" + media.gif }
      });
    }

    function findExactExerciseName(library, raw){
      const literal = library.find(entry => entry.displayName === raw || entry.aliases.includes(raw));
      if(literal || !/[a-z]/i.test(raw)) return literal;
      // "Tuck Planche" and "tuck planche" must both win over the shorter "Planche".
      const normalized = normalizeTrainingSearchText(raw);
      return library.find(entry => entry.aliases.some(name => normalizeTrainingSearchText(name) === normalized));
    }

    function readExerciseLibraryAction(query){
      const raw = String(query || "").trim();
      if(!raw) return null;
      const library = getExerciseLibrary();
      const exact = findExactExerciseName(library, raw);
      if(exact) return exact;
      // A fragment such as 反手引体 must not resolve to a one-arm drill in old plans.
      return findLegacyMediaAction(raw, library) || library.find(entry =>
        isExerciseLibraryMatch(entry, raw, !entry.normalizationTags.includes("street-skill"))) || null;
    }
    function getExerciseActionForPlanItem(itemText){
      const name = getPlanItemExerciseName(itemText);
      return readExerciseLibraryAction(name) || readExerciseLibraryAction(itemText) || normalizeExerciseLibraryAction({
        exerciseKey: makeExerciseKey("custom", name || itemText),
        displayName: name || itemText,
        aliases:[name, itemText],
        userCreated:true,
        status:"draft"
      });
    }
    function normalizeTrainingSearchText(text){
      return String(text || "")
        .toLowerCase()
        .replace(/[-_]/g, " ")
        .replace(/[，。！？、；：,.!?;:()[\]{}]/g, " ")
        .replace(/\s+/g, " ")
        .trim();
    }
    function formatPlannedRepsText(prefix, repsText, unit){
      const cleanPrefix = String(prefix || "").replace(/\s+/g, "");
      const cleanReps = String(repsText || "").replace(/\s+/g, "");
      const cleanUnit = String(unit || "次").trim() || "次";
      return cleanReps ? `${cleanPrefix}${cleanReps}${cleanUnit}` : "";
    }
    function parsePlanItemTrainingDose(itemText){
      const text = String(itemText || "");
      const dose = {};
      const plannedSets = text.match(/(\d+)\s*组/);
      const sequence = text.split(/[;；]/)[0].match(/(?:每侧|每边|每组|目标|[xX×*])\s*(\d+(?:\s*\/\s*\d+)+)\s*(次|个|下|秒|分钟)?/);
      if(plannedSets&&sequence&&sequence[1].split('/').length===Number(plannedSets[1])){
        const unit=sequence[2]||'次';
        const field=/秒|分钟/.test(unit)?'plannedDurationText':'plannedRepsText';
        return {plannedSets:Number(plannedSets[1]),[field]:sequence[1].replace(/\s/g,'')+unit};
      }
      const repsMatch = text.match(/(每侧|每边|每组)?\s*(\d+(?:\s*[–—-]\s*\d+)?)\s*(次|个|下|reps?)/i);
      const durationMatch = text.match(/(\d+(?:\.\d+)?(?:\s*[–—-]\s*\d+)?)\s*(分钟|min|秒|s)/i);
      if(plannedSets) dose.plannedSets = Number(plannedSets[1]);
      if(repsMatch){
        dose.plannedRepsText = formatPlannedRepsText(repsMatch[1] || "", repsMatch[2], repsMatch[3]);
        if(/^\d+$/.test(String(repsMatch[2] || "").trim())) dose.plannedRepsPerSet = Number(repsMatch[2]);
      }
      if(durationMatch){
        dose.plannedDurationText = `${String(durationMatch[1]).replace(/\s+/g, "")}${durationMatch[2]}`;
      }
      return dose;
    }
    function getPlanItemExerciseName(itemText){
      // Bracketed progression labels can contain numbers unrelated to the dose.
      const text = String(itemText || "").trim().replace(/^\[[^\]]*\]\s*/, "")
        .replace(/^(?:可选|选做|热身|放松)\s*[:：]\s*/, "")
        .replace(/^如果[^：]+：[^，]+，只/, "");
      const doseIndex = text.search(/\s*\d+(?:[.\d–—-]*)\s*(?:组|轮|秒|分钟|次|个|下|min|reps?)/i);
      return (doseIndex >= 0 ? text.slice(0, doseIndex) : text).replace(/[：:\s]+$/, "");
    }
    function getPlanDayType(day = {}){
      const text = `${day.day || ""} ${day.focus || ""}`.trim();
      return /恢复|休息/.test(text) ? "note_only" : "training";
    }
    function getPlanItemTargetDose(itemText){
      const text = String(itemText || "");
      const dose = parsePlanItemTrainingDose(text);
      if(dose.plannedSets) return { targetAmount:dose.plannedSets, unit:"组", plannedRepsText:dose.plannedRepsText || "", plannedDurationText:dose.plannedDurationText || "" };
      const rounds = text.match(/(\d+)\s*轮/);
      if(rounds) return { targetAmount:Number(rounds[1]), unit:"轮", plannedRepsText:"", plannedDurationText:"" };
      const duration = text.match(/(\d+(?:\.\d+)?)\s*(分钟|min|秒|s)/i);
      if(duration) return { targetAmount:Number(duration[1]), unit:/秒|s/i.test(duration[2]) ? "秒" : "分钟", plannedRepsText:"", plannedDurationText:dose.plannedDurationText || `${duration[1]}${duration[2]}` };
      const reps = text.match(/(\d+)\s*(次|个|下|reps?)/i);
      if(reps) return { targetAmount:Number(reps[1]), unit:reps[2] || "次", plannedRepsText:dose.plannedRepsText || `${reps[1]}${reps[2] || "次"}`, plannedDurationText:"" };
      return { targetAmount:1, unit:"项", plannedRepsText:dose.plannedRepsText || "", plannedDurationText:dose.plannedDurationText || "" };
    }
    function getPlanGroupCount(part,text,dose=window.TrainingCore.planDose(part)){
      const parsed=parsePlanItemTrainingDose(part);
      return dose.groups||Number(parsed.plannedSets)||
        (dose.amount||parsed.plannedDurationText||parsed.plannedRepsText?1:Number(parsePlanItemTrainingDose(text).plannedSets)||1);
    }
    function getPlanGroupSpecs(text,log,p,exerciseKey=p?.exerciseRef){
      const C=window.TrainingCore;
      // A plus block contains multiple exercises; "or" names an alternative, not extra work.
      const alternatives=/或/.test(text),parts=C.planGroupParts(text),specs=[];
      for(const part of parts){
        // Match the specific movement before short aliases such as 臂屈伸 or 俯卧撑.
        const original=alternatives?part.split('或')[0]:part;
        const segment=original.replace(/双杠辅助臂屈伸/g,'双杠臂屈伸').replace(/折刀俯卧撑/g,'下犬式俯卧撑');
        const library=getExerciseLibrary(),available=library.filter(a=>a.exerciseType!=='choice');
        const pinned=parts.length===1&&exerciseKey&&library.find(a=>a.exerciseKey===exerciseKey);
        const match=pinned||findExactExerciseName(available,getPlanItemExerciseName(segment))||
          available.flatMap(a=>a.aliases.filter(name=>segment.includes(name)).map(name=>({a,name})))
            .sort((a,b)=>b.name.length-a.name.length)[0]?.a;
        const action={...(match||getExerciseActionForPlanItem(segment))},dose=C.planDose(part);
        // An explicit plan unit takes priority over the library default for new records.
        // Previously saved entries keep their original unit and side below.
        if(dose.amount&&dose.unit!=='次')action.recordingMode='time';
        else if(dose.amount&&/^\s*(?:次|个|下|reps?)/i.test(part.slice(dose.to)))action.recordingMode='reps';
        if(/双哑铃|两只哑铃|双手各持(?:一只)?哑铃/.test(segment))action.equipmentCount=2;
        if(/单只哑铃|单手持(?:一只)?哑铃/.test(segment))action.equipmentCount=1;
        if(dose.perSide)action.laterality='unilateral';
        const groups=getPlanGroupCount(part,text,dose);
        // Keep an existing linked entry addressable when aliases evolve.
        const prior=C.list(p?.simpleSetTargets)[specs.length];
        const linked=prior&&C.list(log?.exerciseEntries).find(e=>e.planItemId===p.itemId&&e.exerciseKey===prior.exerciseKey&&C.activeSets(e).length);
        if(linked&&linked.exerciseKey!==action.exerciseKey){
          const originalAction=getExerciseLibrary().find(a=>a.exerciseKey===linked.exerciseKey);
          if(originalAction)Object.assign(action,originalAction);
          action.exerciseKey=linked.exerciseKey;
          action.displayName=linked.displayNameSnapshot;
        }
        const occurrence=specs.filter(s=>s.action.exerciseKey===action.exerciseKey).length;
        const entries=C.list(log?.exerciseEntries).filter(e=>p?.itemId&&e.planItemId===p.itemId&&e.exerciseKey===action.exerciseKey&&(e.occurrence||0)===occurrence);
        const recorded=entries.reduce((n,e)=>n+C.projection(e).groups,0);
        // Keep the measurement type of historical entries when the library changes.
        if(entries[0]?.mode)action.recordingMode=entries[0].mode;
        if(entries[0]?.laterality)action.laterality=entries[0].laterality;
        const accepted=C.workSets(entries.filter(e=>e.reconciliationState==='accepted')).length;
        specs.push({action,occurrence,plannedGroups:groups,count:recorded,recorded,accepted,dose,sets:C.workSets(entries)});
      }
      return {specs,alternatives};
    }
    function makePlanProgressItemId(dayIndex, itemIndex, itemText, action){
      const exerciseKey = action?.exerciseKey || makeExerciseKey("item", getPlanItemExerciseName(itemText) || itemText);
      return `d${dayIndex}_i${itemIndex}_${exerciseKey}`;
    }
    function buildPlanProgressItem(dayIndex, itemIndex, itemText, previousItems = [], checks = getPlanChecks(),mappedItem=null,exerciseRef=null,rowId=null,date=null){
      const selected=exerciseRef&&getExerciseLibrary().find(a=>a.exerciseKey===exerciseRef);
      const checkKey = `d${dayIndex}_i${itemIndex}`;
      // A new alias can improve future prescriptions. Reopening an unchanged
      // dated row must not give its already-linked measurements a new id.
      const saved=!mappedItem&&previousItems.find(p=>p?.itemId&&(rowId?p.rowId===rowId:
        p.planCheckKey===checkKey&&p.snapshotItemText===itemText));
      const action=selected||(saved&&getExerciseLibrary().find(a=>a.exerciseKey===saved.exerciseKey))||getExerciseActionForPlanItem(itemText);
      const dose = getPlanItemTargetDose(itemText);
      // Keep an existing dated ID on a verified move, including old positional
      // ones. New instances use the actual date even if two days share a template.
      const itemId = mappedItem?.itemId || saved?.itemId || (rowId&&date ? date+'_'+rowId :
        makePlanProgressItemId(dayIndex,itemIndex,itemText,action));
      const previous = mappedItem || saved || (!rowId&&previousItems.find(item=>item?.itemId===itemId&&!item.rowId)) || null;
      const checked = !!checks[checkKey];
      const completedAmount = previous?.setRecordManaged || previous?.recordRevision ? Number(previous.completedAmount || 0) : checked
        ? dose.targetAmount
        : Math.min(Number(previous?.completedAmount || 0), dose.targetAmount);
      return {
        ...(previous || {}),
        itemId,
        ...(rowId?{rowId}:{}),
        planCheckKey:checkKey,
        sourcePlanItemIndex:itemIndex,
        ...(selected?{exerciseRef:selected.exerciseKey}:{}),
        exerciseKey:action.exerciseKey,
        snapshotDisplayName:action.displayName,
        snapshotItemText:itemText,
        snapshotAliases:uniqueCleanList(action.aliases),
        snapshotTags:uniqueCleanList([action.category, action.normalizationTags]),
        targetAmount:dose.targetAmount,
        unit:dose.unit,
        completedAmount,
        plannedRepsText:dose.plannedRepsText || "",
        plannedDurationText:dose.plannedDurationText || "",
        status:completedAmount >= dose.targetAmount ? "completed" : "active",
        updatedAt:previous?.updatedAt || ""
      };
    }
    function isTrackablePlanProgressItemText(itemText){
      const text = String(itemText || "").trim();
      if(window.TrainingCore?.isReminderText(text))return false;
      if(!text || !/\d/.test(text)) return false;
      if(/^(?:\[[^\]]*\]\s*)?(?:记录|拍照|拍同角度|体重|睡眠|多吃|多睡|喝水|热量|蛋白)/.test(text)) return false;
      const name = getPlanItemExerciseName(text).replace(/^(?:可选|选做|轻度|轻)\s*[:：]?\s*/, "").trim();
      // Recovery plans can prescribe sets for an exercise outside the library.
      return !!(readExerciseLibraryAction(name) || readExerciseLibraryAction(text) || /\d+\s*组\s*[×xX*]\s*(?:每侧|每边|每组|左右各)?\s*\d+/.test(text));
    }
    let exerciseLibraryCache;
    const externalExerciseLibraryActions=library;
    const getCustomExerciseLibraryActions=()=>custom.filter(a=>a?.exerciseKey&&a.displayName).map(a=>({...a,userCreated:true}));
    for(const a of library)if(a.exerciseKey)OFFICIAL_EXERCISE_LIBRARY_KEYS.add(a.exerciseKey);
    const dayType=getPlanDayType(day),planProgressItems=[],ids=planRowFields(day).rowIds;
    day.items.forEach((text,i)=>{
      if(dayType!=='note_only'||isTrackablePlanProgressItemText(text)){
        planProgressItems.push(buildPlanProgressItem(dayIndex,i,text,[],{},null,day.exerciseKeys?.[i],ids?.[i],date));
      }
    });
    if(!describe)return {dayType,planProgressItems};
    const C=window.TrainingCore;
    return day.items.map((text,index)=>{
      const row='d'+dayIndex+'_i'+index;
      const reminder=C.isRestInstruction({},text)||(dayType==='note_only'&&!isTrackablePlanProgressItemText(text));
      const {specs}=reminder?{specs:[]}:getPlanGroupSpecs(text,{},null,day.exerciseKeys?.[index]);
      return {row,text,parts:specs.map((spec,part)=>({
        part,exerciseKey:spec.action.exerciseKey,name:spec.action.displayName,
        mode:spec.action.recordingMode,side:spec.action.laterality,
        groups:spec.plannedGroups,quantity:spec.dose.amount||null,unit:spec.dose.amount?spec.dose.unit:null,
        perSide:!!spec.dose.perSide,
        targets:Array.from({length:Math.min(200,spec.plannedGroups)},(_,i)=>C.prescribedValue(spec,i))
      }))};
    });
};
