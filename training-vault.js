// The classic scripts share these lexical Storage views. Keep the browser's
// Window.localStorage intact for Supabase and for other sites on this origin.
window.TrainingVault = (() => {
  'use strict';
  const disk=window.localStorage, tab=window.sessionStorage;
  const prefix='training-vault-v1:', currentKey=prefix+'active', handoff=prefix+'carry';
  const project='bzzbdchqrvwdaenydoqm', tokenKey='sb-'+project+'-auth-token';
  const mismatch='存档或登录已变化，请重新载入训练页面。';
  const makeID=()=>window.crypto.randomUUID();
  const parse=s=>{try{return JSON.parse(s);}catch{return null;}};
  const accountKey=uid=>prefix+'account:'+encodeURIComponent(uid);
  const guestKey=uid=>prefix+'guests:'+encodeURIComponent(uid);
  const linkedTo=id=>prefix+'guest-link:'+id;
  const guestId=id=>typeof id==='string'&&/^g-[\da-f-]+$/i.test(id);
  const copyKey=key=>/^gain-(daily-logs|training-session|exercise-library-custom|personal-equipment-v1|tracker-form|tracker-history|plan-template|plan-checks|temp-daily-plan-overrides)$/.test(key);
  function guestIds(uid){
    const entry=parse(disk.getItem(guestKey(uid)));
    return entry?.uid===uid&&Array.isArray(entry.ids)?
      entry.ids.filter(id=>guestId(id)&&disk.getItem(linkedTo(id))===uid):[];
  }
  function hasContent(keys,get){
    return keys.some(key=>{
      if(key.startsWith('gain-quick-draft-v1:'))return true;
      if(!copyKey(key))return false;
      const raw=get(key);
      if(!raw||['{}','[]','null'].includes(raw)||raw.startsWith(indexed+'empty:'))return false;
      if(key!=='gain-tracker-form')return true;
      const form=parse(raw);
      return !form||Object.entries(form).some(([k,v])=>k!=='weekLabel'&&String(v??'').trim());
    });
  }
  function hasGuestContent(id){
    const own=keyPrefix(id);
    return hasContent(names(disk,own),key=>disk.getItem(own+key));
  }
  function rememberSources(uid,ids){
    // Explicitly reopening A's former guest copy does not make it eligible
    // for a subsequent B login. The guest data itself is never reassigned.
    const eligible=ids.filter(guestId).filter(hasGuestContent).filter(id=>{
      const target=disk.getItem(linkedTo(id));
      if(!target)disk.setItem(linkedTo(id),uid);
      return !target||target===uid;
    });
    const list=[...new Set([...eligible,...guestIds(uid)])];
    if(list.length)disk.setItem(guestKey(uid),JSON.stringify({uid,ids:list}));
  }
  const keyPrefix=id=>prefix+'data:'+id+':';
  const account=(uid,raw=disk.getItem(accountKey(uid)))=>{
    if(raw===null)return null;
    const record=parse(raw);
    if(record?.uid!==uid||!/^a-[\da-f-]+$/i.test(record.id))throw Error('本机存档归属无法验证，未载入数据。');
    return record;
  };
  const activeRecord=()=>parse(disk.getItem(currentKey));
  const initial=disk.getItem(currentKey);
  // The SDK may refresh or reject a session before the first mount. A late
  // reply from a different login must not clear a newer tab's credential.
  let bootstrapOwner=credential()?.user.id;
  let current,stamp,locked=false,client=null,user=null,readOnly=false,temporary=false,cache=null;
  const guestCopies=new Map();
  // Still compare storage on every read. Only repeat JSON validation when
  // the account mapping or the credential actually changed in another tab.
  let checkedAccount,checkedToken;
  function sameOwner(uid){
    const mapping=disk.getItem(accountKey(uid)),token=disk.getItem(tokenKey);
    if(mapping!==checkedAccount){
      if(account(uid,mapping)?.id!==current.id)return false;
      checkedAccount=mapping;
    }
    if(token!==checkedToken){
      const session=parse(token);
      if(!session?.access_token||session.user?.id!==uid)return false;
      checkedToken=token;
    }
    return true;
  }
  function active(uid=current?.uid){
    return !!current&&!locked&&uid===current.uid&&stamp===disk.getItem(currentKey)&&
      (!uid||sameOwner(uid));
  }
  function requireActive(){
    if(!active())throw Error(mismatch);
  }
  // Last resort when archiving recovery copies frees too little. Keep the
  // synchronous storage contract and a single atomic value for the daily log.
  // Callers (including exports, guest imports and MCP) always see plain JSON.
  const logsKey='gain-daily-logs',packedPrefix='daily-z1:',maxLogBytes=32*1024*1024;
  let decoded;
  function unpackLogs(raw){
    if(!raw?.startsWith('daily-z'))return raw;
    if(decoded?.raw===raw)return decoded.text;
    try{
      if(!raw.startsWith(packedPrefix))throw Error();
      const sep=raw.indexOf(':',packedPrefix.length),length=Number(raw.slice(packedPrefix.length,sep));
      if(sep<0||!Number.isSafeInteger(length)||length<2||length>maxLogBytes)throw Error();
      const codec=window.fflate,compressed=codec.strToU8(atob(raw.slice(sep+1)),true);
      const bytes=codec.unzlibSync(compressed,{out:new Uint8Array(length)});
      // Verify the zlib Adler-32 trailer as well as the size before exposing
      // anything to callers that treat malformed JSON as an empty collection.
      let a=1,b=0;
      for(const byte of bytes){a=(a+byte)%65521;b=(b+a)%65521;}
      const sum=new DataView(compressed.buffer,compressed.byteOffset,compressed.byteLength).getUint32(compressed.length-4);
      if(bytes.length!==length||sum!==b*65536+a)throw Error();
      const text=codec.strFromU8(bytes);
      JSON.parse(text);
      decoded={raw,text};
      return text;
    }catch{
      throw Error('本机训练日志解压校验失败，请联网重新加载最新版，保留本站数据。');
    }
  }
  function packLogs(text){
    const codec=window.fflate,bytes=codec.strToU8(text);
    if(bytes.length>maxLogBytes)throw Error('训练日志过大，请先导出记录。');
    const data=codec.zlibSync(bytes,{level:1});
    const raw=packedPrefix+bytes.length+':'+btoa(codec.strFromU8(data,true));
    if(unpackLogs(raw)!==text)throw Error('训练日志压缩校验失败，原记录已保留。');
    return raw;
  }
  function compactDailyLogs(){
    requireActive();
    if(cache)return false;
    if(readOnly)throw Error('只读连接不能修改存档。');
    const key=keyPrefix(current.id)+logsKey,prior=disk.getItem(key);
    if(!prior||prior.startsWith(packedPrefix)||!window.fflate)return false;
    const raw=packLogs(prior);
    if(raw.length>=prior.length)return false;
    requireActive();
    if(disk.getItem(key)!==prior)throw Error(mismatch);
    // Retire already open tabs that may still use a JSON-only reader.
    const next=JSON.stringify({...activeRecord(),epoch:makeID()});
    disk.setItem(currentKey,next);
    stamp=next;
    disk.setItem(key,raw);
    return true;
  }
  function hideOldPage(){
    if(locked)return;
    locked=true;
    cache?.close();
    const doc=window.document;
    if(!doc?.body)return;
    // A hidden tab can restore a live modal from the back/forward cache.
    // Hide its entire old DOM, including dialogs in the browser's top layer.
    doc.querySelectorAll('dialog[open]').forEach(dialog=>dialog.close());
    const info=doc.createElement('p'),retry=doc.createElement('button');
    info.textContent=mismatch;
    retry.textContent='重新载入';
    retry.onclick=()=>window.location.reload();
    const gate=doc.createElement('main');
    gate.style.cssText='max-width:34rem;margin:25vh auto;padding:24px;text-align:center';
    gate.append(info,retry);
    doc.body.removeAttribute('data-training-starting');
    doc.body.replaceChildren(gate);
  }
  function check(){
    if(!current||locked)return;
    const auth=parse(disk.getItem(tokenKey))?.user?.id;
    if(!active()||(!temporary&&auth&&auth!==current.uid))hideOldPage();
  }
  window.addEventListener('pageshow',check,true);
  window.document?.addEventListener('visibilitychange',check,true);
  window.addEventListener('storage',event=>{
    if(!current||locked)return;
    if(!event.key||event.key===currentKey||event.key===tokenKey){
      check();
      if(event.key===tokenKey&&!event.newValue&&current.uid)hideOldPage();
      return;
    }
    // Preserve existing same-profile draft and wake preference listeners.
    const own=keyPrefix(current.id);
    if(event.key.startsWith(own)&&active()){
      if(event.key===own+logsKey&&event.newValue?.startsWith(indexed)){
        if(!cache)return;
        cache.refresh(Number(event.newValue.split(':').at(-1))).then(keys=>{
          if(!active()||!keys.length)return;
          for(const key of keys)window.dispatchEvent(new StorageEvent('storage',{key,newValue:storage.getItem(key),url:event.url}));
          window.dispatchEvent(new Event("training-cache-updated"));
        }).catch(warnStorage);
        return;
      }
      window.dispatchEvent(new StorageEvent('storage',{key:event.key.slice(own.length),
        oldValue:event.oldValue,newValue:event.newValue,url:event.url}));
    }
  },true);
  function names(storage,prefix){
    const keys=[];
    for(let i=0;i<storage.length;i++){
      const k=storage.key(i);
      if(k?.startsWith(prefix))keys.push(k.slice(prefix.length));
    }
    return keys;
  }
  // The SDK's session is outside the training namespace. A temporary guest
  // can work offline without revoking, using, or publishing an existing login.
  const temporaryAuth=prefix+'offline-auth:';
  const authKey=key=>key===tokenKey||key===tokenKey+'-user'||key===tokenKey+'-code-verifier';
  function checkAuth(key){
    boundary();
    if(!authKey(key))throw Error(mismatch);
    const session=credential();
    if(!current&&!temporary&&bootstrapOwner!==session?.user.id)throw Error(mismatch);
    if(current?.uid&&session&&session.user.id!==current.uid)throw Error(mismatch);
  }
  const authStorage={
    getItem(key){
      if(locked||!authKey(key))return null;
      if(current?.uid&&!active())return null;
      return temporary?tab.getItem(temporaryAuth+key):disk.getItem(key);
    },
    setItem(key,value){
      checkAuth(key);
      if(temporary)tab.setItem(temporaryAuth+key,value);
      else{
        disk.setItem(key,value);
        if(key===tokenKey&&!current)bootstrapOwner=credential()?.user.id;
      }
    },
    removeItem(key){
      checkAuth(key);
      if(temporary)tab.removeItem(temporaryAuth+key);
      else{
        disk.removeItem(key);
        if(key===tokenKey&&!current)bootstrapOwner=undefined;
      }
    }
  };
  function view(storage){
    const db=()=>storage===disk&&cache;
    const uses=key=>db()&&window.TrainingCache.managed(key);
    const keys=()=>active()?[...new Set([...names(storage,keyPrefix(current.id)).filter(k=>!uses(k)),...(db()?cache.keys():[])])]:[];
    function scoped(key){
      if(key.startsWith('training-local-v1:')){
        if(!current.uid||key!=='training-local-v1:'+current.uid)throw Error(mismatch);
        return key; // Pairings already contain a UID, and must never enter backups.
      }
      return keyPrefix(current.id)+key;
    }
    const target={
      get records(){return db()||null;},
      getItem(key){
        if(!active())return null;
        if(key===tokenKey)return authStorage.getItem(key);
        if(uses(key))return cache.getItem(key);
        const value=storage.getItem(scoped(String(key)));
        return storage===disk&&key===logsKey?unpackLogs(value):value;
      },
      setItem(key,value){
        requireActive();
        if(readOnly||key===tokenKey)throw Error('只读连接不能修改存档。');
        const name=scoped(String(key)),text=String(value);
        if(uses(key)){cache.commit(new Map([[key,text]]));return;}
        if(storage===disk&&key===logsKey){
          const prior=storage.getItem(name);
          if(prior?.startsWith('daily-z')){
            unpackLogs(prior);
            storage.setItem(name,packLogs(text));
            return;
          }
        }
        storage.setItem(name,text);
      },
      removeItem(key){
        requireActive();
        if(readOnly||key===tokenKey)throw Error('只读连接不能修改存档。');
        if(uses(key)){cache.commit(new Map([[key,null]]));return;}
        storage.removeItem(scoped(String(key)));
      },
      clear(){for(const k of keys())target.removeItem(k);},
      key(index){return keys()[index]??null;},
      get length(){return keys().length;}
    };
    // Existing backup routines enumerate Object.keys(localStorage).
    return new Proxy(target,{
      ownKeys:keys,
      getOwnPropertyDescriptor(object,key){
        if(typeof key==='string'&&active()&&(uses(key)?cache.keys().includes(key):storage.getItem(keyPrefix(current.id)+key)!==null))
          return {configurable:true,enumerable:true};
        return Object.getOwnPropertyDescriptor(object,key);
      }
    });
  }
  const storage=view(disk),session=view(tab);
  const indexed='daily-z2:idb:';
  function warnStorage(error){
    if(!active()||!window.document?.body||document.getElementById('trainingStorageWarning'))return;
    const panel=document.createElement('div'),text=document.createElement('p'),save=document.createElement('button');
    panel.id='trainingStorageWarning';
    panel.setAttribute('role','alert');
    panel.style.cssText='position:fixed;z-index:2147483647;inset:auto 8px 12px;padding:16px;background:white;color:#991b1b;border-radius:16px';
    text.textContent='最新改动尚未写入本机，已暂停同步。'+(error?.message||'请先导出本页数据。');
    save.type='button';save.className='btn';save.textContent='导出本页数据';
    save.onclick=()=>window.exportStoredData?.(undefined,true);
    panel.append(text,save);
    document.body.append(panel);
  }
  async function openCache(){
    requireActive();
    if(cache)return cache;
    const {id,uid}=current,own=keyPrefix(id),pointer=own+logsKey;
    const prior=disk.getItem(pointer),installed=!!prior?.startsWith(indexed);
    if(!window.TrainingCache)throw Error('训练存储组件未能加载，请刷新网页。');
    if(!window.indexedDB?.open){
      if(installed)throw Error('无法访问本机训练数据库，请恢复浏览器存储权限。');
      return null; // Unmigrated browsers retain their original offline store.
    }
    if(readOnly&&!installed)return null;
    const legacy=new Map();
    const source=()=>new Map(names(disk,own).filter(window.TrainingCache.managed).map(k=>[k,disk.getItem(own+k)]));
    const original=installed?null:source();
    if(original)for(const [key,raw] of original)legacy.set(key,key===logsKey?unpackLogs(raw):raw);
    const signal=rev=>{
      const content=uid||(cache?hasContent(cache.keys(),k=>k===logsKey?(cache.hasDays?'1':''):cache.getItem(k)):
        hasContent([...legacy.keys()],k=>legacy.get(k)));
      return indexed+(content?'':'empty:')+String(rev).padStart(12,'0');
    };
    const guard=()=>{requireActive();if(current.id!==id||current.uid!==uid)throw Error(mismatch);};
    const activate=()=>{
      guard();
      const before=source();
      if(before.size!==original.size||[...original].some(([k,v])=>before.get(k)!==v))throw Error(mismatch);
      // The fence retires older open tabs. An old z1 reader fails closed on
      // this small pointer instead of treating missing local data as empty.
      const next=JSON.stringify({...activeRecord(),epoch:makeID()});
      disk.setItem(currentKey,next);
      stamp=next;
      disk.setItem(pointer,signal(1));
      if(disk.getItem(pointer)!==signal(1))throw Error(mismatch);
      for(const [k,v] of original)if(k!==logsKey&&disk.getItem(own+k)===v)disk.removeItem(own+k);
    };
    const migratedAccount=uid&&parse(legacy.get('gain-cloud-marker-v2'))?.owner===uid;
    cache=await window.TrainingCache.open({id,uid,readOnly,guard,installed,legacy,activate,
      inFlight:()=>uid&&disk.getItem(own+'gain-cloud-v2-pending:'+uid),
      notify:rev=>{guard();disk.setItem(pointer,signal(rev));},onFailure:warnStorage});
    guard();
    if(!readOnly&&(migratedAccount||uid&&installed&&parse(cache.getItem('gain-cloud-marker-v2'))?.owner===uid))
      disk.setItem(own+'gain-account-loaded-v2','ready');
    if(!readOnly){
      window.addEventListener('beforeunload',e=>{
        if(cache.busy||cache.error){e.preventDefault();e.returnValue='';}
      });
      window.addEventListener('pagehide',()=>{if(cache.busy)cache.flush().catch(warnStorage);});
    }
    return cache;
  }
  async function prepareGuests(){
    requireActive();
    if(!current.uid||!window.TrainingCache)return;
    for(const id of guestIds(current.uid)){
      if(!disk.getItem(keyPrefix(id)+logsKey)?.startsWith(indexed))continue;
      const values=await window.TrainingCache.guest(id,k=>copyKey(k)||k.startsWith('gain-quick-draft-v1:'),requireActive);
      requireActive();
      if(!guestIds(current.uid).includes(id))throw Error(mismatch);
      guestCopies.set(id,values);
    }
  }
  function activate(record){
    if(current||initial!==disk.getItem(currentKey))throw Error(mismatch);
    const next=JSON.stringify({...record,epoch:makeID()});
    disk.setItem(currentKey,next);
    return next;
  }
  function mount(uid='',options={}){
    if(current){requireActive();if(uid!==current.uid)throw Error(mismatch);return;}
    if(disk.getItem(currentKey)!==initial)throw Error(mismatch);
    readOnly=!!options.readOnly;
    if((readOnly&&!options.attach)||(uid&&credential()?.user.id!==uid))throw Error(mismatch);
    if(uid&&!options.attach&&user?.id!==uid)throw Error(mismatch);
    const prior=activeRecord();
    let record=uid?account(uid):null;
    if(options.attach){
      // Connection pages may only attach to an already selected account.
      // They cannot activate one, migrate local data or create a new profile.
      if(!uid||!record||record.id!==prior?.id||prior.uid!==uid)throw Error(mismatch);
      stamp=initial;
    }else{
      if(uid&&!record){
        record={uid,id:'a-'+makeID()};
        disk.setItem(accountKey(uid),JSON.stringify(record));
      }
      if(!uid)record={uid:'',id:!prior?.uid&&guestId(prior?.id)?prior.id:'g-'+makeID()};
      const carry=parse(tab.getItem(handoff));
      if(uid&&carry&&carry.id===prior?.id&&!prior.uid&&carry.at>Date.now()-30*60*1000&&
        (!carry.target||carry.target===uid)){
        rememberSources(uid,[carry.id,...(Array.isArray(carry.older)?carry.older:[])]);
      }
      tab.removeItem(handoff);
      stamp=prior?.uid===uid&&prior.id===record.id&&!!prior.temporary===temporary
        ?initial:activate({...record,temporary});
    }
    current=record;
    requireActive();
  }
  function journalKey(key){
    requireActive();
    return keyPrefix(current.id)+String(key);
  }
  function rememberGuest(){
    requireActive();
    if(readOnly)throw Error(mismatch);
    if(current.uid){tab.removeItem(handoff);return;}
    tab.setItem(handoff,JSON.stringify({id:current.id,at:Date.now()}));
  }
  function forgetGuest(id){
    requireActive();
    if(readOnly)throw Error(mismatch);
    tab.removeItem(handoff);
    if(!current.uid)return;
    const ids=guestIds(current.uid);
    disk.setItem(guestKey(current.uid),JSON.stringify({uid:current.uid,ids:ids.filter(x=>x!==(id||ids[0]))}));
  }
  function source(id,keys,get){
    return Object.freeze({id,get length(){requireActive();return keys.length;},
      key(i){requireActive();return keys[i]??null;},
      getItem(key){requireActive();return keys.includes(key)?get(key):null;}});
  }
  function guests(){
    requireActive();
    if(!current.uid)return [];
    return guestIds(current.uid).flatMap(id=>{
      const saved=guestCopies.get(id);
      if(saved)return saved.size?[source(id,[...saved.keys()],key=>saved.get(key))]:[];
      const prefix=keyPrefix(id),keys=names(disk,prefix).filter(k=>copyKey(k)||k.startsWith('gain-quick-draft-v1:'));
      if(disk.getItem(prefix+logsKey)?.startsWith(indexed))return [source(id,[],()=>null)];
      return keys.length?[source(id,keys,key=>{
        const value=disk.getItem(prefix+key);
        return key===logsKey?unpackLogs(value):value;
      })]:[];
    });
  }
  function guest(id){
    return guests().find(view=>!id||view.id===id)||null;
  }
  function legacy(){
    requireActive();
    if(!current.uid)return null;
    const raw=disk.getItem('gain-cloud-marker-v2');
    const marker=parse(raw);
    if(raw&&(!marker||typeof marker!=='object'||Array.isArray(marker)))return null;
    if(marker?.owner&&marker.owner!==current.uid)return null;
    // Never enumerate chat, AI settings or historical backup bundles as
    // candidate imports, even if the old marker names this account.
    const keys=names(disk,'').filter(k=>copyKey(k)||k.startsWith('gain-quick-draft-v1:'+encodeURIComponent(current.uid)+':'));
    return keys.length?source('legacy',keys,key=>{
      if(raw!==disk.getItem('gain-cloud-marker-v2'))throw Error(mismatch);
      return disk.getItem(key);
    }):null;
  }

  function boundary(){
    if(readOnly||locked||disk.getItem(currentKey)!==(current?stamp:initial))throw Error(mismatch);
  }
  function reload(){
    hideOldPage();
    window.location.reload();
  }
  function switchTo(uid=''){
    if(locked)return;
    boundary();
    if(!uid){
      tab.removeItem(handoff);
      disk.setItem(currentKey,JSON.stringify({uid:'',id:'g-'+makeID(),epoch:makeID()}));
    }else if(uid!==current?.uid){
      // Only bootstrap can open an account after validating the stored session.
      // Change the epoch immediately, leaving the previous guest pointer intact
      // just long enough for a pending, explicit handoff to survive the reload.
      disk.setItem(currentKey,JSON.stringify({...activeRecord(),epoch:makeID()}));
    }
    reload();
  }
  function continueGuest(id){
    const prior=guest(id);
    if(!prior||readOnly)throw Error(mismatch);
    openGuest(prior.id);
  }
  function newGuest(){openGuest('g-'+makeID());}
  function openGuest(id){
    boundary();
    if(readOnly)throw Error(mismatch);
    tab.removeItem(handoff);
    for(const k of names(tab,temporaryAuth))tab.removeItem(temporaryAuth+k);
    const prior=activeRecord();
    const older=prior?.temporary?[prior.id,...(Array.isArray(prior.older)?prior.older:[])].filter(guestId):[];
    const next={uid:'',id,epoch:makeID(),temporary:true,older};
    disk.setItem(currentKey,JSON.stringify(next));
    const url=new URL(window.location.href);
    url.hash='';
    for(const k of ['code','error','error_code','error_description'])url.searchParams.delete(k);
    try{window.history.replaceState(window.history.state,'',url.href);}
    catch{hideOldPage();window.location.replace(url.href);return;}
    reload();
  }
  function resume(){
    requireActive();
    if(temporary){
      const target=credential()?.user.id;
      const older=activeRecord()?.older||[];
      if(target)tab.setItem(handoff,JSON.stringify({id:current.id,at:Date.now(),target,older}));
      disk.setItem(currentKey,JSON.stringify({...current,epoch:makeID()}));
    }
    reload();
  }
  async function removeLocal(uid){
    requireActive();
    if(readOnly||!uid||current.uid!==uid)throw Error(mismatch);
    const own=keyPrefix(current.id);
    if(cache)await cache.flush();
    requireActive();
    // Rotate the ID first so a late transaction cannot populate a replacement.
    const next={uid,id:'a-'+makeID()};
    disk.setItem(accountKey(uid),JSON.stringify(next));
    // The session can be resumed explicitly, but reloading this page must not
    // immediately re-download the very profile the user just removed.
    disk.setItem(currentKey,JSON.stringify({uid:'',id:'g-'+makeID(),epoch:makeID(),temporary:true}));
    tab.removeItem(handoff);
    hideOldPage();
    for(const store of [disk,tab])for(const k of names(store,own))store.removeItem(own+k);
    if(!window.indexedDB)return;
    if(cache)await window.TrainingCache.remove(current.id);
    return new Promise((resolve,reject)=>{
      const open=window.indexedDB.open('gain-cloud-sync');
      open.onupgradeneeded=()=>open.transaction.abort();
      open.onerror=()=>open.error?.name==='AbortError'?resolve():reject(open.error);
      open.onblocked=()=>reject(Error('本机版本库被占用，请关闭其他训练页面。'));
      open.onsuccess=()=>{
        const db=open.result;
        try{
          if(!db.objectStoreNames.contains('snapshots'))return resolve();
          const tx=db.transaction('snapshots','readwrite');
          tx.onabort=()=>reject(tx.error);
          tx.oncomplete=()=>resolve();
          tx.objectStore('snapshots').delete(IDBKeyRange.bound(own,own+'\uffff'));
        }catch(err){reject(err);}
        finally{db.close();}
      };
    });
  }
  function bounded(task,ms,message){
    let timer;
    const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error(message)),ms);});
    return Promise.race([task,timeout]).finally(()=>clearTimeout(timer));
  }
  async function sdk(){
    if(window.supabase?.createClient)return;
    await bounded(new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src='./vendor/supabase-js/supabase-2.120.1.js';
      script.onload=resolve;
      script.onerror=()=>reject(Error('登录组件加载失败，请刷新后重试。'));
      document.head.appendChild(script);
    }),8000,'登录组件加载超时。');
  }
  function credential(){
    const session=parse(disk.getItem(tokenKey));
    return session?.access_token&&session.user?.id?session:null;
  }
  function reopenLocalAccount(){
    const uid=credential()?.user.id,prior=activeRecord();
    if(!uid||prior?.uid!==uid||prior.temporary||!prior.epoch||account(uid)?.id!==prior.id)return false;
    // Only reopen the last selected, previously initialized profile. An account
    // mapping alone can also exist after an interrupted first download.
    const key=keyPrefix(prior.id);
    const marker=parse(disk.getItem(key+'gain-cloud-marker-v2'));
    if(marker?.owner&&marker.owner!==uid)return false;
    const loaded=marker?.vault&&marker.owner===uid&&marker.version;
    if(!loaded&&disk.getItem(key+'gain-account-loaded-v2')!=='empty'&&
       !(disk.getItem(key+logsKey)?.startsWith(indexed)&&disk.getItem(key+'gain-account-loaded-v2')==='ready'))return false;
    mount(uid,{attach:true});
    return true;
  }
  async function bootstrap({preferLocal=false}={}){
    const {hash='',search=''}=window.location;
    const callback=/[#&]access_token=/.test(hash)||/[?&]code=/.test(search);
    temporary=!!activeRecord()?.temporary&&!callback;
    if(!callback&&!authStorage.getItem(tokenKey)){
      mount();
      return {client:null,user:null};
    }
    if(preferLocal&&!callback&&!temporary&&!/[?#&](error|error_code|error_description)=/.test(hash+search)&&reopenLocalAccount()){
      return {client:null,user:null,local:true};
    }
    await sdk();
    boundary();
    const transport=async(...args)=>{
      if(window.cloudTransport)return window.cloudTransport(...args);
      const controller=new AbortController();
      const timer=setTimeout(()=>controller.abort(),12000);
      try{
        const response=await fetch(args[0],{...args[1],cache:'no-store',signal:controller.signal});
        return response.body?new Response(await response.arrayBuffer(),{
          status:response.status,statusText:response.statusText,headers:response.headers
        }):response;
      }finally{clearTimeout(timer);}
    };
    client=window.supabase.createClient('https://'+project+'.supabase.co','sb_publishable_NshT086od8vjfXFIhGvrkw_DgqzzXAL',
      {auth:{storage:authStorage},global:{fetch:transport},db:{retry:false}});
    const {data,error}=await bounded(client.auth.getUser(),14500,'验证登录超时，请重试或暂用游客模式。');
    boundary();
    if(error||!data?.user?.id){
      if(error?.name==='AuthSessionMissingError'||error?.status===401||
         ['bad_jwt','invalid_jwt','jwt_expired','session_expired','session_not_found','refresh_token_not_found',
           'refresh_token_already_used','user_not_found'].includes(error?.code)){
        // An expired session cannot open its former local profile as a guest.
        authStorage.removeItem(tokenKey);
        mount();
        return {client,user:null};
      }
      throw Error('暂时无法验证账号，请重试或暂用游客模式。');
    }
    if(data.user.id!==credential()?.user.id)throw Error(mismatch);
    user=data.user;
    mount(user.id);
    return {client,user:data.user};
  }
  return Object.freeze({
    openCache,prepareGuests,get cache(){return cache;},flush:()=>cache?.flush(),
    storage,session,authStorage,mount,active,journalKey,bootstrap,switchTo,newGuest,resume,removeLocal,compactDailyLogs,
    guest,guests,legacy,rememberGuest,forgetGuest,continueGuest,credential,
    get user(){return user;},
    get localStartup(){return !!current?.uid&&!user&&!readOnly;},
    get client(){return client;},get uid(){return current?.uid??'';},get id(){return current?.id;},
    get temporary(){return temporary;}
  });
})();
const localStorage=window.TrainingVault.storage;
const sessionStorage=window.TrainingVault.session;
