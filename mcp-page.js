(async()=>{
  'use strict';
  if(window.top!==window.self)return;
  const $=id=>document.getElementById(id);
  const live=!!window.TrainingLiveAdapter;
  const readOnly=!live&&new URLSearchParams(location.search).get('readonly')==='1';
  if(readOnly){
    $('inspectionMode').hidden=false;
    document.title='只读诊断 · 一周训练记录';
    document.querySelector('main > a').hidden=true;
    document.querySelectorAll('main > small, section > p:not([id])').forEach(el=>el.hidden=true);
  }
  const status=s=>{if(!live)$('status').textContent=s;else document.title='一周训练记录 · MCP '+s};
  const fail=msg=>{throw Error(msg)};
  const {week,change}=window.TrainingWeek||{};
  const vault=window.TrainingVault;
  if(!vault)return status('存档组件未就绪，请刷新页面。');
  // A connection page must never refresh a user's session, create a local
  // profile or silently switch to a different one. Validate the current
  // access token once and lock this page to it until the next refresh.
  const credential=vault.credential();
  if(!credential)return status('请返回训练网页，用 GitHub 登录后再打开此页');
  const client=live?await getSupabaseClient():supabase.createClient("https://bzzbdchqrvwdaenydoqm.supabase.co","sb_publishable_NshT086od8vjfXFIhGvrkw_DgqzzXAL",{
    auth:{detectSessionInUrl:false,autoRefreshToken:false,persistSession:false},
    global:{headers:{Authorization:'Bearer '+credential.access_token}},db:{retry:false}});
  const {bounded}=window.TrainingInspection;
  const verified=await bounded(()=>client.auth.getUser(credential.access_token),9000,'登录状态核验超时，请检查网络并刷新连接页。');
  const uid=verified.data?.user?.id;
  if(verified.error||!uid||uid!==credential.user.id)return status('请返回训练网页重新验证 GitHub 登录。');
  if(!live)vault.mount(uid,{attach:true,readOnly});
  if(!live&&window.TrainingCache)await vault.openCache();
  const signedIn=()=>{
    const session=vault.credential();
    return vault.active(uid)&&session?.user?.id===uid&&(live||session.access_token===credential.access_token)&&
      (!session.expires_at||Date.now()<session.expires_at*1000);
  };
  const owner=async()=>signedIn()?uid:null;
  if(!signedIn())return status('账号已切换，请刷新页面。');
  const bucket='training-local-v1:'+uid;
  const get=()=>JSON.parse(localStorage.getItem(bucket)||'null');
  const subtle=crypto.subtle,ec={name:'ECDH',namedCurve:'P-256'};
  const hex=bytes=>Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
  const decode=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
  function encode(bytes){
    let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.slice(i,i+8192));
    return btoa(s);
  }
  let saved=get(), privateKey,pub,stopped=false;
  if((live||readOnly)&&!saved)return status('未配对');
  if(readOnly&&saved.version!==2)return status('请在普通连接页核对新版授权');
  if(saved){
    privateKey=await subtle.importKey('jwk',saved.privateKey,ec,true,['deriveBits']);pub=saved.pub;
  }else{
    const keys=await subtle.generateKey(ec,true,['deriveBits']);
    privateKey=keys.privateKey;pub=encode(new Uint8Array(await subtle.exportKey('raw',keys.publicKey)));
  }
  if(!live&&!readOnly){
    $('off').hidden=!saved;
    $('off').onclick=()=>{stopped=true;localStorage.removeItem(bucket);location.reload()};
    $('upgrade').hidden=!saved||saved.version===2;
    $('upgrade').onclick=async()=>{
      if(!saved||!await authorised(saved.device))return status('配对或登录状态已变化，请刷新');
      saved={...saved,version:2};
      localStorage.setItem(bucket,JSON.stringify(saved));
      $('upgrade').hidden=true;
      status('已授权新版训练功能');
    };
  }
  const post=async data=>{
    return bounded(async signal=>{
      const r=await fetch('http://127.0.0.1:18379/'+(live?'training-live-v1':'training-v2'),{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify(data),cache:'no-store',credentials:'omit',signal});
      return r.json();
    },5000,'本机连接超时。');
  };
  const paired=device=>!stopped&&signedIn()&&get()?.device===device&&get()?.pub===pub;
  const authorised=async(device,ms)=>paired(device)&&(await owner(ms))===uid&&paired(device);
  async function read(signal,prior){
    if(typeof window!=='undefined'&&window.TrainingVault){
      if(!signedIn())fail('登录已变化，请重新打开连接页。');
      if(!window.TrainingCloudTransport)fail('云端组件尚未就绪，请刷新页面。');
      const result=await window.TrainingCloudTransport.pull({client,userId:uid,signal});
      if(!signedIn())fail('登录已变化，请重新打开连接页。');
      if(result.supported){
        if(result.row?.user_id!==uid)fail('未找到当前账号的云端存档。');
        return result.row;
      }
      if(prior?.cloud_v2)fail('核对期间云端服务已变化，请重试。');
    }
    // Only the version and owner are needed on the final inspection read.
    // Legacy rows may not have an id or updated_at column.
    const fields=prior?['user_id',...['id','updated_at'].filter(k=>Object.hasOwn(prior,k)),
      'form_stamp:form_json->>__updatedAt','sync_revision:form_json->>__syncRevision'].join(','):'*';
    let query=client.from('app_state').select(fields).eq('user_id',uid).limit(2);
    if(signal&&query.abortSignal)query=query.abortSignal(signal);
    const {data,error}=await query;
    if(error)fail('读取云端存档失败，请检查网络和登录状态。');
    if(data?.length!==1||data[0]?.user_id!==uid)fail('需要唯一一份当前账号已同步的云端存档');
    const row=data[0];
    if(!prior)return row;
    if(!Object.hasOwn(row,'form_stamp')||!Object.hasOwn(row,'sync_revision'))fail('无法核验云端版本，请重新读取。');
    return {user_id:row.user_id,id:row.id,updated_at:row.updated_at,
      form_json:{__updatedAt:row.form_stamp,__syncRevision:row.sync_revision}};
  }
  let library;
  async function run(job,device,signal,check=()=>{}){
    const permittedDevice=async()=>{
      check();
      const ok=await authorised(device);
      check();
      return ok;
    };
    if(!await permittedDevice())fail('请重新配对或登录');
    if(!live&&['sync_status','integrity','inspect'].includes(job.action)){
      const permitted=async()=>await permittedDevice()&&get()?.version===2;
      if(!await permitted())fail('请在本机连接页授权新版训练功能');
      const report=await window.TrainingInspection.query({uid,read,authorised:permitted,signal},job.action,job.args);
      check();
      $('summary').textContent=job.action==='sync_status'?
        (!report.complete?'未能完成全部核对，请检查本机共同版本。':report.reviewRequired?
          '已完成只读核对，有变更需本人核对。':'已完成只读核对，发现 '+report.conflicts.length+' 个冲突字段。'):
        '已完成只读查询，未提交任何修改。';
      return report;
    }
    if(typeof readOnly!=='undefined'&&readOnly&&job.action!=='week')fail('只读诊断页不接受修改请求');
    if(live){
      const basic=['day','health','timer','record'].includes(job.action)&&
        !['check','complete_day'].includes(job.args?.operation)&&!(job.action==='timer'&&job.args?.row);
      const canWrite=async()=>await permittedDevice()&&(basic||get()?.version===2);
      if(!await canWrite())fail('请在本机 MCP 连接页授权已配对电脑使用新版训练功能');
      const result=await window.TrainingLive.run(job,{client,uid,signal,check,read:()=>{check();return read(signal);},
        saveRevision:window.TrainingVault?saveRevision:undefined,canWrite});
      check();
      if(result.localDiffers&&get()?.version===2&&window.TrainingInspection&&
         (job.action==='day'||['templates','schedule'].includes(job.action)&&['list','get'].includes(job.args?.operation))){
        const {date,id,operation,scope}=job.args||{};
        const comparison=await window.TrainingInspection.query({uid,read,authorised:canWrite,signal},'inspect',
          {source:'compare',tool:job.action,date,id,operation,scope});
        return {...result,comparison};
      }
      return result;
    }
    const row=await read(signal);
    check();
    if(!library)library=(await (await fetch('训练动作库/actions.json',{signal})).json()).actions;
    check();
    const custom=safeJsonParse(localStorage.getItem('gain-exercise-library-custom'),[]);
    const w=await week(row,library);
    if(!await permittedDevice())fail('登录状态已变化');
    const meta=JSON.parse(localStorage.getItem('gain-local-state-meta')||'{}');
    // Calendar navigation and UI changes also advance the app-wide timestamp.
    // Compare the training content before recommending an upload.
    const newer=Date.parse(meta.updated_at)>Date.parse(w.cloudUpdatedAt);
    const local=await week({form_json:{__tempDailyPlanOverrides:getTempDailyPlanOverrides(),__trainingSession:getTrainingSession(),
      __customExerciseLibrary:custom,__planCheckMeta:safeJsonParse(localStorage.getItem(PLAN_CHECK_META_KEY),{})},
      plan_template_json:getPlanTemplate(),daily_logs_json:getDailyLogs(),plan_checks_json:getPlanChecks()},library);
    check();
    w.localDifferences=w.days.filter((d,i)=>JSON.stringify(d)!==JSON.stringify(local.days[i])).map(d=>d.date);
    w.localNewer=newer&&w.localDifferences.length>0;
    const dirty=!!JSON.parse(localStorage.getItem('gain-cloud-marker-v2')||'{}').dirty;
    const hasDraft=date=>{
      const prefix='gain-quick-draft-v1:'+encodeURIComponent(uid)+':'+date+':';
      for(let i=0;i<localStorage.length;i++)if(localStorage.key(i)?.startsWith(prefix))return true;
      return false;
    };
    for(const [i,d] of w.days.entries()){
      if(!d.editable)continue;
      const reason=local.days[i].lockReason||(hasDraft(d.date)?'有未保存的逐组草稿':'');
      if(reason||((newer||dirty)&&w.localDifferences.includes(d.date))){
        d.editable=false;
        d.lockReason=reason?'本机'+reason:'本机该日有未同步变更，请先核对同步';
      }
    }
    $('summary').textContent=w.start+' 至 '+w.end+'\n有实际训练记录 '+w.days.filter(d=>d.actual.length).length+' 天'+
      (w.localNewer?'\n本机训练数据有差异，请先核对同步。':w.localDifferences.length?'\n训练页和云端有差异，请检查同步。':'\n本机与云端的本周训练数据一致。');
    if(job.action==='week'){
      w.source='cloud';
      if(w.localDifferences.length)w.local={days:local.days,stats:local.stats};
      return w;
    }
    if(job.action!=='edit')fail('工具不可用');
    const {updated,result}=change(row,w,job.args,new Date(),library);
    if(result.preview)return result;
    if(!row.form_json.__updatedAt||!Number.isFinite(Date.parse(w.cloudUpdatedAt))||Date.parse(w.cloudUpdatedAt)>=Date.now())fail('无法确认云端版本，请先同步');
    if(!await permittedDevice()||hasDraft(result.date))fail('授权或本机草稿已变化，请重新读取');
    if(typeof window!=='undefined'&&window.TrainingVault){
      if(!row.cloud_v2)fail('云端尚未完成升级，暂时只允许读取。');
      await saveRevision(client,uid,row,updated,signal);
    }else{
      let query=client.from('app_state').update(updated).eq('user_id',uid).eq('form_json->>__updatedAt',row.form_json.__updatedAt);
      if(row.updated_at)query=query.eq('updated_at',row.updated_at);
      if(row.form_json.__syncRevision)query=query.eq('form_json->>__syncRevision',row.form_json.__syncRevision);
      if(row.id!=null)query=query.eq('id',row.id);
      check();
      if(signal&&query.abortSignal)query=query.abortSignal(signal);
      const {data,error}=await query.select('user_id');
      check();
      if(error||data?.length!==1)fail('版本冲突或未确认写入，请重新读取');
    }
    check();
    const again=await read(signal);
    check();
    const day=w.days.find(d=>d.date===result.date);
    const actual=again.form_json.__tempDailyPlanOverrides?.[day.index];
    const expected=updated.form_json.__tempDailyPlanOverrides[day.index];
    const ordered=value=>Array.isArray(value)?value.map(ordered):value&&typeof value==='object'?
      Object.fromEntries(Object.keys(value).sort().map(k=>[k,ordered(value[k])])):value;
    if(again.form_json.__syncRevision!==updated.form_json.__syncRevision||
        JSON.stringify(ordered(actual))!==JSON.stringify(ordered(expected)))fail('云端回读不匹配，请重新读取');
    if(result.calendarUpdated){
      const expected=updated.form_json.__dailyLogs[result.date];
      for(const logs of [again.form_json.__dailyLogs,...('daily_logs_json' in updated?[again.daily_logs_json]:[])]){
        const log=logs?.[result.date];
        if(log?.planEditedAt!==expected.planEditedAt||log.focus!==expected.focus||
          JSON.stringify(log.allItems)!==JSON.stringify(expected.allItems)||
          JSON.stringify(log.planProgressItems?.map(p=>p.itemId))!==JSON.stringify(expected.planProgressItems.map(p=>p.itemId)))fail('云端日历回读不匹配，请重新读取，勿重复提交');
      }
    }
    $('summary').textContent=result.date+' 的计划已保存到云端。返回训练页同步后查看。';
    return {...result,verified:true};
  }
  async function saveRevision(client,userId,previous,patch,signal){
    await window.TrainingVault?.flush?.();
    if(readOnly||!signedIn()||uid!==userId)fail('登录或授权已变化，未提交。');
    // A fresh cloud read alone cannot authorize a stale local profile after
    // the user has replaced or recovered a different generation of the file.
    const marker=JSON.parse(localStorage.getItem('gain-cloud-marker-v2')||'{}');
    if(marker?.owner!==uid||!marker.version||!marker.epoch||marker.epoch!==previous.cloud_v2?.epoch)
      fail('云端存档代次已变化或尚未载入，请先在训练页核对同步。');
    const row={user_id:userId};
    for(const key of ['form_json','history_json','daily_logs_json','plan_checks_json','plan_template_json','updated_at']){
      row[key]=Object.hasOwn(patch,key)?patch[key]:previous[key];
    }
    const operationId=row.form_json.__syncRevision;
    const result=await window.TrainingCloudTransport.push({client,userId,row,previous,signal,operationId});
    if(!signedIn()||!result.ok||result.receipt?.operationId!==operationId)
      fail('云端结果未确认，请重新读取，勿重复提交');
  }
  status(saved?'已配对，等待本机请求':'请在本机启动配对');
  async function poll(){
    const nonce=hex(crypto.getRandomValues(new Uint8Array(16)));
    const started=Date.now();
    let msg;
    try{msg=await post({pub,nonce})}catch{return}
    if(msg.unpaired)return status('本机未识别此浏览器，请重新配对');
    // Only renew a held request. An immediate empty reply must not spin.
    if(!msg.request)return saved&&msg.wait===true&&Date.now()-started>=2000?'wait':undefined;
    const {device}=msg;
    if(saved&&saved.device!==device)return status('电脑指纹已变化，已拒绝连接');
    const publicKey=await subtle.importKey('raw',decode(device),ec,false,[]);
    const bits=await subtle.deriveBits({name:'ECDH',public:publicKey},privateKey,256);
    const key=await subtle.importKey('raw',await subtle.digest('SHA-256',bits),'AES-GCM',false,['encrypt','decrypt']);
    const bytes=decode(msg.request);
    const job=JSON.parse(new TextDecoder().decode(await subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12)},key,bytes.slice(12))));
    if(job.kind!=='request'||job.nonce!==nonce)return;
    // Background tabs can resume after the local listener has timed out.
    // Never treat a timed-out request as permission to start a later write.
    const maxAge=job.pair?180000:job.action==='timer'?10000:45000;
    const expires=Math.min(job.expiresAt??Infinity,Date.now()+maxAge);
    if(!Number.isFinite(expires)||Date.now()>=expires)return status('本机请求已过期，请重新读取。');
    if(!saved){
      if(!job.pair||job.action!=='week')return status('请先运行本机配对');
      $('fp').textContent=hex(await subtle.digest('SHA-256',decode(device))).slice(0,16);
      status('请核对设备指纹');$('pair').hidden=false;
      try{
        await bounded(()=>new Promise(resolve=>{$('allow').onclick=resolve}),expires-Date.now()-3000,'配对请求已过期。');
      }finally{$('allow').onclick=null;$('pair').hidden=true;}
      const exported=await subtle.exportKey('jwk',privateKey);
      if(await owner()!==uid||Date.now()>=expires||get())return status('登录或配对状态已变化，未保存授权。');
      saved={version:2,pub,device,privateKey:exported};
      localStorage.setItem(bucket,JSON.stringify(saved));$('pair').hidden=true;$('off').hidden=false;
    }
    status('正在核对云端记录…');
    const response={id:job.id,kind:'result'};
    const uncertain=job.args?.preview===false||job.action==='timer'&&job.args?.operation!=='status';
    const timeout=uncertain?'云端操作超时，结果未确认，请先重新读取，勿重复提交。':'读取训练数据超时，请检查网络并重新读取。';
    try{
      response.value=await bounded((signal,check)=>run(job,device,signal,check),
        Math.min(39000,expires-Date.now()-3000),timeout);
      if(!await authorised(device,Math.min(8000,expires-Date.now()-900)))fail('连接已取消，未返回任何数据。');
    }catch(e){
      delete response.value;
      response.error=/^[\u4e00-\u9fff]/.test(e.message)?e.message:'云端读取或校验失败，请检查网络和登录';
      if(uncertain&&!response.error.includes('勿重复提交'))response.error+=' 请先重新读取，勿重复提交。';
    }
    if(!paired(device)||Date.now()>=expires)return status(response.error||'连接已取消或请求已过期。');
    const iv=crypto.getRandomValues(new Uint8Array(12));
    const payload=await subtle.encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode(JSON.stringify(response)));
    const body=new Uint8Array(12+payload.byteLength);body.set(iv);body.set(new Uint8Array(payload),12);
    if(!paired(device)||Date.now()>=expires)return status(response.error||'连接已取消或请求已过期。');
    const ack=await post({pub,nonce,answer:encode(body)});
    status(response.error||(ack.received?'已连接 · '+new Date().toLocaleTimeString('zh-CN'):'请求过期，请重新读取'));
    if(ack.received&&ack.wait===true)return 'wait';
    if(ack.received&&ack.quick===true)return 'quick';
  }
  let followUps=0;
  async function loop(){
    if(stopped)return;
    if(!signedIn())return status('登录已变化，请刷新页面。');
    if(live&&get()?.pub!==pub)return status('已断开');
    let next;
    try{next=await poll()}catch{status('连接未确认，请检查本机服务与浏览器权限')}
    // An open CLI session holds the next poll until a command arrives. A
    // one-shot CLI only gets two early foreground checks, then normal idle.
    if(next==='quick')followUps=2;
    if(document.hidden||next==='wait')followUps=0;
    if(next==='wait')return setTimeout(loop,0);
    if(followUps>0){
      followUps--;
      return setTimeout(loop,200);
    }
    setTimeout(loop,live?(document.hidden?1000:500):document.hidden?3500:1500);
  }
  loop();
})().catch(error=>{
  const message=/^登录状态核验超时|^暂时无法验证登录状态|^存档或登录已变化/.test(error.message)?error.message:'加载失败，请检查网络后刷新';
  if(window.TrainingLiveAdapter)document.title='MCP 未连接 · '+message;
  else document.getElementById('status').textContent=message;
});
