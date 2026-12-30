// Runs both in the app's cloud sheet and on the paired read-only page.
// No boot, sync, recovery or storage migration is needed to inspect an account.
(() => {
  'use strict';
  const markerKey='gain-cloud-marker-v2';
  const changed='核对期间存档或登录发生变化，请重新检查。';
  const requireState=(valid,message)=>{if(!valid)throw Error(message);};
  // A stalled SDK lock or a fetch that ignores abort must not monopolise the
  // page's polling loop. Check wall time too, because background timers pause.
  function bounded(start,ms,message,parent){
    const controller=new AbortController(),signal=controller.signal,expires=Date.now()+ms;
    const expired=()=>Error(typeof message==='function'?message():message);
    const abort=()=>controller.abort(expired());
    const check=()=>{
      if(!signal.aborted&&(parent?.aborted||Date.now()>=expires))abort();
      if(signal.aborted)throw signal.reason||expired();
    };
    let timer;
    const cancelled=new Promise((_,reject)=>{
      signal.addEventListener('abort',()=>reject(signal.reason||expired()),{once:true});
      parent?.addEventListener('abort',abort,{once:true});
      timer=setTimeout(abort,Math.max(0,ms));
    });
    const task=Promise.resolve().then(()=>{check();return start(signal,check);});
    return Promise.race([task,cancelled]).then(value=>{check();return value;}).finally(()=>{
      clearTimeout(timer);
      parent?.removeEventListener('abort',abort);
    });
  }
  function parseMarker(raw,uid){
    let marker;
    try{marker=JSON.parse(raw??'{}');}catch{}
    requireState(marker&&typeof marker==='object'&&!Array.isArray(marker)&&
      ['owner','version','dirty'].every(k=>marker[k]===undefined||typeof marker[k]==='string')&&
      !!marker.owner===!!marker.version&&[undefined,0,1].includes(marker.slot),'本机同步标记无法识别，未读取存档。');
    requireState(!marker.owner||marker.owner===uid,'本机数据属于其他账号，请检查登录状态。');
    return marker;
  }

  // Never create or upgrade a missing store just to inspect a baseline.
  async function readBase(uid,marker,signal){
    if(!marker.version&&!marker.dirty)return null;
    const key=marker.version?'base:'+uid+':'+(marker.slot||0):'before-first-edit';
    const db=await new Promise((resolve,reject)=>{
      const open=indexedDB.open('gain-cloud-sync');
      open.onupgradeneeded=()=>open.transaction.abort();
      open.onerror=()=>open.error?.name==='AbortError'?resolve(null):reject(open.error);
      open.onblocked=()=>reject(Error('本机版本库忙，请稍后检查。'));
      open.onsuccess=()=>{if(signal.aborted){open.result.close();resolve(null);}else resolve(open.result);};
    });
    if(!db)return window.TrainingVault?.cache?.commonSnapshot(marker)?.checkpoint.base||null;
    try{
      if(!db.objectStoreNames.contains('snapshots'))return null;
      const found=await new Promise((resolve,reject)=>{
        const tx=db.transaction('snapshots','readonly');
        const cancel=()=>{try{tx.abort();}catch{}};
        signal.addEventListener('abort',cancel,{once:true});
        const store=tx.objectStore('snapshots');
        const scoped=k=>window.TrainingVault?.journalKey(k)??k;
        const request=store.get(scoped(key)),pending=store.get(scoped('review-pending:'+uid));
        tx.oncomplete=()=>{
          signal.removeEventListener('abort',cancel);
          if(pending.result?.id)marker.pendingReview=true;
          resolve(request.result);
        };
        tx.onabort=()=>{signal.removeEventListener('abort',cancel);reject(tx.error);};
      });
      const active=window.TrainingVault?.cache?.commonSnapshot(marker);
      return active?.checkpoint.base??(marker.version?(found?.version===marker.version?found.base:null):found||null);
    }finally{db.close();}
  }

  const version=row=>JSON.stringify([row.id,row.updated_at,row.form_json?.__updatedAt,row.form_json?.__syncRevision]);
  async function query({uid,authorised,read,signal},action,args={}){
    requireState(['sync_status','integrity','inspect'].includes(action),'无此只读操作。');
    if(action==='inspect'){
      requireState(['local','cloud','compare'].includes(args.source)&&['templates','day','schedule','week'].includes(args.tool)&&
        (!args.operation||['list','get'].includes(args.operation)),'只支持查看训练数据。');
    }
    const auth=()=>bounded(authorised,8000,'核验登录状态超时，请检查网络后重新核对。',signal);
    requireState(uid&&await auth(),'请先登录并核对本机授权。');
    const first=localStorage.getItem(markerKey),marker=parseMarker(first,uid);
    if(window.TrainingVault){requireState(window.TrainingVault.active(uid),changed);marker.vault=true;}
    const automatic=localStorage.getItem('supabase-auto-sync-enabled')==='1';
    const [raw,base,library]=await Promise.all([
      bounded(s=>read(s),23000,'读取云端存档超时，未写入数据。',signal),
      action==='sync_status'?bounded(s=>readBase(uid,marker,s),8000,'读取本机共同版本超时，未写入数据。',signal):null,
      bounded(async s=>{
        const response=await fetch('./训练动作库/actions.json',{cache:'no-cache',signal:s});
        if(response.ok===false)throw Error('动作库加载失败，请检查网络后刷新。');
        return (await response.json()).actions;
      },15000,'训练动作库加载超时，请检查网络后刷新。',signal)
    ]);
    requireState(raw?.user_id===uid&&Array.isArray(library)&&library.length,'无法验证当前账号或训练动作库。');
    requireState(first===localStorage.getItem(markerKey)&&await auth(),changed);
    if(marker.vault&&action==='sync_status')marker.legacyMismatch=!!window.TrainingCloudTransport?.legacyDifferences?.(raw)?.length;
    let worker,value;
    try{
      value=await bounded(s=>new Promise((resolve,reject)=>{
        worker=new Worker('./training-inspection-worker.js?v=20261230-cache30');
        worker.onerror=()=>reject(Error('诊断组件未能加载，请联网刷新页面。'));
        worker.onmessage=({data})=>{
          if(s.aborted)return;
          try{
            if(data.error)throw Error(data.error);
            if(data.keys){
              const values=Object.fromEntries(data.keys.map(k=>[k,localStorage.getItem(k)]));
              if(action==='sync_status'&&window.TrainingVault?.cache){
                const cache=window.TrainingVault.cache;
                const days=JSON.parse(values['gain-daily-logs']||'{}');
                for(const [d,log] of Object.entries(raw.daily_logs_json||{}))if(cache.cold(d)){
                  days[d]??=log;
                  if(base?.dailyLogs)base.dailyLogs[d]??=log;
                }
                values['gain-daily-logs']=JSON.stringify(days);
                for(const k of cache.inventory().media){
                  const bg=k==='__pageBackground',key=bg?'gain-page-bg-data':'gain-ai-pet-icon';
                  const val=raw.form_json[k]||'';
                  values[key]??=val;
                  if(base)base[bg?'pageBackground':'aiPetIcon']=val;
                }
              }
              worker.postMessage({values,marker,base,automatic,raw,library,action,args});
            }else resolve(data.value);
          }catch(e){reject(e);}
        };
      }),15000,'本机诊断超时，未写入数据。',signal);
    }finally{worker?.terminate();}
    // Discard stale answers instead of mixing accounts or concurrent updates.
    const after=await bounded(s=>read(s,raw),12000,'核对云端版本超时，已丢弃未确认的结果。',signal);
    requireState(after?.user_id===uid&&version(raw)===version(after)&&await auth()&&
      localStorage.getItem(markerKey)===first,changed);
    return value;
  }
  window.TrainingInspection=Object.freeze({query,bounded});
})();
