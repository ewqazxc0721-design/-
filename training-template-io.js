/* Template files have no local identity, weekly assignments or training history. */
(function(){
  'use strict';

  function text(value,field,required=false){
    if(value==null&&!required)return '';
    if(typeof value!=='string'||required&&!value.trim())throw Error('请核对'+field);
    return value.trim();
  }

  function gearSnapshot(gear){
    if(gear===null)return null;
    const {kind,kg,count,source}=gear||{},W=window.TrainingWorkout;
    const type=W.item(kind);
    const valid=kind==='body'?source==='body'&&kg===0:
      type?.weights?['stock','manual'].includes(source)&&W.validWeight(kg):
      type&&source==='stock'&&kg===null;
    if(!valid||!(count===1||kind==='dumbbell'&&count===2))throw Error('请核对器材规格');
    // Rebuild the snapshot without a stock lookup. A missing size can be reselected later.
    return {kind,kg,count,source,...(kg===null?{name:type.name}:{})};
  }

  function presetsFor(items,presets=[]){
    if(!Array.isArray(presets))throw Error('器材预设必须是数组');
    const seen=new Set();
    return presets.map(p=>{
      const {itemIndex,partIndex,exerciseKey,sets}=p||{},key=itemIndex+'-'+partIndex;
      if(!Number.isInteger(itemIndex)||itemIndex<0||itemIndex>=items.length||
         !Number.isInteger(partIndex)||partIndex<0||partIndex>=window.TrainingCore.planGroupParts(items[itemIndex]).length||
         seen.has(key)||!Array.isArray(sets))throw Error('请核对器材预设对应的动作和组数');
      seen.add(key);
      return {itemIndex,partIndex,exerciseKey:text(exerciseKey,'器材对应的动作标识',true),sets:sets.map(gearSnapshot)};
    }).sort((a,b)=>a.itemIndex-b.itemIndex||a.partIndex-b.partIndex);
  }

  function itemText(item,legacy){
    if(legacy&&item&&typeof item==='object'){
      text(item.name||item.title||item.exercise||item.item||item.text,'动作名称',true);
      item=normalizePlanItemText(item);
    }
    return text(item,'动作内容',true);
  }

  // Both directions pass through the same allowlist, including the nested set data.
  function portable(module,legacy=false,index=0){
    if(!Array.isArray(module?.items))throw Error('模板的 items 必须是动作数组');
    const items=module.items.map(item=>itemText(item,legacy));
    const focus=text(module.focus,'训练重点'),protein=text(module.protein,'备注');
    const title=legacy?module.name||module.moduleName||focus.replace(/^周[一二三四五六日天](?:\s*[·：:]\s*|$)/,'')||
      getPlanItemExerciseName(items[0])||'训练模板 '+(index+1):module.name;
    const name=text(title,'模板名称',true);
    const keys=module.exerciseKeys??[];
    if(!Array.isArray(keys)||keys.length&&keys.length!==items.length)throw Error('动作标识与动作数量不一致');
    const exerciseKeys=keys.map(key=>text(key,'动作标识')||null);
    return {name,focus,protein,items,exerciseKeys:exerciseKeys.some(Boolean)?exerciseKeys:[],
      equipmentPresets:presetsFor(items,module.equipmentPresets)};
  }

  function buildTrainingTemplateExport(ids){
    const {modules}=trainingTemplateCatalog();
    const selected=new Set(typeof ids==='string'?[ids]:ids);
    if(!selected.size)throw Error('请至少选择一个训练模板');
    const templates=Array.from(selected,id=>{
      if(!modules.has(id))throw Error('模板已变化，请重新选择');
      return portable(modules.get(id));
    });
    return {format:'training-templates',version:1,templates};
  }

  function exportTrainingTemplates(ids){
    downloadJson('训练模板.json',buildTrainingTemplateExport(ids));
  }

  function readTemplates(raw){
    let file;
    try{file=JSON.parse(String(raw).replace(/^\uFEFF/,''));}
    catch{throw Error('无法读取 JSON，请检查模板文件');}
    const data=file?.plan&&!file.templates&&!file.days&&!file.modules?file.plan:file;
    const legacy=data?.templates===undefined&&data?.format!=='training-templates';
    if(!legacy&&(data.format!=='training-templates'||data.version!==1))throw Error('不支持此训练模板文件格式或版本');
    // Legacy exports can contain both reusable modules and materialized days.
    // Ignore moduleOrder, dates and foreign IDs even when the schedule is incomplete.
    const rows=legacy?(data?.modules?.length?data.modules:data?.days):data.templates;
    if(!Array.isArray(rows)||!rows.length)throw Error('文件中没有可导入的训练模板');
    return rows.map((row,i)=>{
      try{return portable(row,legacy,i);}
      catch(error){throw Error('第 '+(i+1)+' 个模板有误，'+error.message);}
    });
  }

  function previewOf(templates,modules=trainingTemplateCatalog().modules){
    const local=Array.from(modules.values());
    const account=typeof cloudAccount==='string'?cloudAccount:'';
    const signature=JSON.stringify([account,local.map(trainingTemplateSignature),templates]);
    const byName=new Map(),copies=new Map(),seen=new Set();
    for(const m of local){
      const {name,...content}=portable(m);
      if(!byName.has(name))byName.set(name,[]);
      byName.get(name).push({id:m.id,content:JSON.stringify(content)});
      const original=name.replace(/（(?:[2-9]|[1-9]\d+)）$/,'');
      if(original!==name)copies.set(JSON.stringify({name:original,...content}),m.id);
    }
    const items=templates.map(template=>{
      const {name,...content}=template,key=JSON.stringify(content),serialized=JSON.stringify(template);
      const rest=!template.items.length||getPlanDayType({focus:name+' '+template.focus})==='note_only';
      const module={...template,type:rest?'rest':'training'};
      const matches=byName.get(name)||[];
      // A second import should also recognize a copy saved by the default keep-both policy.
      const identical=matches.find(m=>m.content===key)?.id??(matches.length?copies.get(serialized):null);
      const status=identical||seen.has(serialized)?'duplicate':matches.length?'conflict':'new';
      seen.add(serialized);
      return {module,status,matchId:identical??(matches.length===1?matches[0].id:null)};
    });
    return {items,signature};
  }

  function previewTrainingTemplates(raw){
    return previewOf(readTemplates(raw));
  }

  function importTrainingTemplates(preview,indices,policy='keep'){
    if(!['keep','overwrite','skip'].includes(policy))throw Error('请选择同名模板处理方式');
    // Recheck the selected account and local targets before the single batch write.
    const {modules}=trainingTemplateCatalog();
    const current=previewOf(preview.items.map(item=>portable(item.module)),modules);
    if(current.signature!==preview.signature)throw Error('模板已变化，请重新预览后再导入');
    const selected=new Set(indices);
    if(!selected.size)throw Error('请至少选择一个训练模板');
    const used=new Set(Array.from(modules.values(),m=>m.name.trim()));
    const overwritten=new Set(),changes=[];
    for(const i of selected){
      if(!Number.isInteger(i)||!current.items[i])throw Error('请选择有效的训练模板');
      const {module,status,matchId}=current.items[i];
      if(status==='duplicate'||status==='conflict'&&policy==='skip')continue;
      if(status==='conflict'&&policy==='overwrite'&&!overwritten.has(matchId)){
        if(!matchId)throw Error('本地存在多个同名模板，请选择保留两者或跳过');
        changes.push({...module,id:matchId});
        overwritten.add(matchId);
        continue;
      }
      let name=module.name,n=2;
      while(used.has(name))name=module.name+'（'+(n++)+'）';
      used.add(name);
      changes.push({...module,name,id:null});
    }
    if(changes.length)storeTrainingTemplateBatch(changes);
    return {added:changes.length-overwritten.size,updated:overwritten.size,skipped:selected.size-changes.length};
  }

  Object.assign(globalThis,{buildTrainingTemplateExport,exportTrainingTemplates,previewTrainingTemplates,importTrainingTemplates});
})();
