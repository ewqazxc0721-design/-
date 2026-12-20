// Runs both in the app's cloud sheet and on the paired read-only page.
// No boot, sync, recovery or storage migration is needed to inspect an account.
(() => {
  'use strict';
  const markerKey='gain-cloud-marker-v2';
  const changed='核对期间存档或登录发生变化，请重新检查。';
  const requireState=(valid,message)=>{if(!valid)throw Error(message);};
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
  async function readBase(uid,marker){
    if(!marker.version&&!marker.dirty)return null;
    const key=marker.version?'base:'+uid+':'+(marker.slot||0):'before-first-edit';
    const db=await new Promise((resolve,reject)=>{
      const open=indexedDB.open('gain-cloud-sync');
      open.onupgradeneeded=()=>open.transaction.abort();
      open.onerror=()=>open.error?.name==='AbortError'?resolve(null):reject(open.error);
      open.onblocked=()=>reject(Error('本机版本库忙，请稍后检查。'));
      open.onsuccess=()=>resolve(open.result);
    });
    if(!db)return null;
    try{
      if(!db.objectStoreNames.contains('snapshots'))return null;
      const found=await new Promise((resolve,reject)=>{
        const tx=db.transaction('snapshots','readonly');
        const store=tx.objectStore('snapshots');
        const request=store.get(key),pending=store.get('review-pending:'+uid);
        tx.oncomplete=()=>{
          if(pending.result?.id)marker.pendingReview=true;
          resolve(request.result);
        };
        tx.onabort=()=>reject(tx.error);
      });
      return marker.version?(found?.version===marker.version?found.base:null):found||null;
    }finally{db.close();}
  }

  const version=row=>JSON.stringify([row.id,row.updated_at,row.form_json?.__updatedAt,row.form_json?.__syncRevision]);
  async function query({uid,authorised,read},action,args={}){
    requireState(['sync_status','integrity','inspect'].includes(action),'无此只读操作。');
    if(action==='inspect'){
      requireState(['local','cloud','compare'].includes(args.source)&&['templates','day','schedule','week'].includes(args.tool)&&
        (!args.operation||['list','get'].includes(args.operation)),'只支持查看训练数据。');
    }
    requireState(uid&&await authorised(),'请先登录并核对本机授权。');
    const first=localStorage.getItem(markerKey),marker=parseMarker(first,uid);
    const automatic=localStorage.getItem('supabase-auto-sync-enabled')==='1';
    const [raw,base,library]=await Promise.all([
      read(),action==='sync_status'?readBase(uid,marker):null,
      fetch('./训练动作库/actions.json',{cache:'no-cache'}).then(r=>r.json()).then(d=>d.actions)
    ]);
    requireState(raw?.user_id===uid&&Array.isArray(library)&&library.length,'无法验证当前账号或训练动作库。');
    requireState(first===localStorage.getItem(markerKey)&&await authorised(),changed);
    const worker=new Worker('./training-inspection-worker.js?v=5');
    let timer;
    try{
      const value=await new Promise((resolve,reject)=>{
        timer=setTimeout(()=>reject(Error('本机诊断超时，未写入数据。')),15000);
        worker.onerror=()=>reject(Error('诊断组件未能加载，请联网刷新页面。'));
        worker.onmessage=({data})=>{
          try{
            if(data.error)throw Error(data.error);
            if(data.keys){
              const values=Object.fromEntries(data.keys.map(k=>[k,localStorage.getItem(k)]));
              worker.postMessage({values,marker,base,automatic,raw,library,action,args});
            }else resolve(data.value);
          }catch(e){reject(e);}
        };
      });
      // Discard stale answers instead of mixing accounts or concurrent updates.
      const after=await read();
      requireState(after?.user_id===uid&&version(raw)===version(after)&&await authorised()&&
        localStorage.getItem(markerKey)===first,changed);
      return value;
    }finally{clearTimeout(timer);worker.terminate();}
  }
  window.TrainingInspection=Object.freeze({query});
})();
