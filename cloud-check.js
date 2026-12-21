// Isolated acceptance check. No app bootstrap, profile selection, repair or sync queue.
(async()=>{
  "use strict";
  if(window.top!==window.self)return;
  const $=id=>document.getElementById(id);
  const project="bzzbdchqrvwdaenydoqm",endpoint="https://"+project+".supabase.co";
  const publishable="sb_publishable_NshT086od8vjfXFIhGvrkw_DgqzzXAL";
  const authKey="sb-"+project+"-auth-token";
  const pending="training-cloud-check-pending-v1",transit="training-cloud-check-verifier-v1";
  const url=new URL(location.href),callback=url.searchParams.get("code");
  const failed=url.searchParams.has("error")||url.searchParams.has("error_code")||
    /[#&](?:error|error_code|error_description|access_token)=/.test(url.hash);
  const status=(text,ok=false)=>{
    $("status").textContent=text;
    $("status").className=ok?"greenbox":"softbox";
  };
  const state=(id,text)=>{$(id).textContent=text;};
  const reset=()=>{for(const id of ["identity","first","second"])state(id,"待核验");};
  const disable=busy=>{$("check").disabled=busy;$("login").disabled=busy;};
  const messages={
    changed:"登录状态发生变化，已停止本次核验。",
    auth:"无法核验 GitHub 登录，请使用临时登录后重试。",
    timed:"本次核验超时，未写入训练数据。请检查网络后重试。",
    upgrade:"云端尚未启用新版读取接口。",
    version:"两次读取的存档版本不同，请重新核对。",
    cloud:"云端读取失败，未写入训练数据。请检查网络或登录状态后重试。",
    callback:"临时授权未完成或已过期，请重新登录。"
  };
  class CheckError extends Error {}
  function fail(key){throw new CheckError(messages[key]);}
  const session=()=>JSON.parse(localStorage.getItem(authKey)||"null");
  const finishFlow=()=>{sessionStorage.removeItem(pending);sessionStorage.removeItem(transit);};
  let temporary=null,busy=false;
  // Permit only PKCE exchange, user verification, and the V2 read RPC.
  // A second guard at the network boundary prevents data commits even if
  // the shared SDK or application transport later changes its defaults.
  function restrictedFetch(signal){
    return (input,options={})=>{
      const target=new URL(input.url||input);
      const method=String(options.method||input.method||"GET").toUpperCase();
      if(signal.aborted||target.origin!==endpoint)fail("cloud");
      const allowed=method==="GET"&&target.pathname==="/auth/v1/user"||
        method==="POST"&&target.pathname==="/auth/v1/token"&&target.searchParams.get("grant_type")==="pkce"||
        method==="POST"&&target.pathname==="/rest/v1/rpc/training_cloud_read_v2"&&
          JSON.parse(options.body).p_query?.kind==="pull";
      if(!allowed)fail("cloud");
      return fetch(input,{...options,signal,cache:"no-store",credentials:"omit",redirect:"error",referrerPolicy:"no-referrer"});
    };
  }
  async function bounded(ms,fn){
    const ctrl=new AbortController();
    let timer;
    try{
      return await Promise.race([fn(ctrl.signal),new Promise((_,reject)=>{
        timer=setTimeout(()=>{reject(new CheckError(messages.timed));ctrl.abort();},ms);
      })]);
    }finally{clearTimeout(timer);ctrl.abort();}
  }
  function client(signal,settings={},token=null){
    return window.supabase.createClient(endpoint,publishable,{
      auth:{storageKey:"training-check-"+crypto.randomUUID(),detectSessionInUrl:false,autoRefreshToken:false,persistSession:false,...settings},
      global:{fetch:restrictedFetch(signal),headers:token?{Authorization:"Bearer "+token}:{}},
      db:{retry:false}
    });
  }
  // Only the short-lived, tab-scoped PKCE proof crosses the GitHub redirect.
  // This client has its own storage key and cannot refresh the main session.
  function oauth(signal,flow){
    const memory=new Map();
    return client(signal,{
      flowType:"pkce",storageKey:flow.name,persistSession:true,
      storage:{
        getItem:k=>memory.get(k)??flow.proofs[k]??null,
        setItem(k,v){
          if(k.startsWith(flow.name+"-")&&k.endsWith("-code-verifier")){
            flow.proofs[k]=v;
            if(!signal.aborted)sessionStorage.setItem(transit,JSON.stringify(flow));
          }else memory.set(k,v);
        },
        removeItem(k){memory.delete(k);delete flow.proofs[k];}
      }
    });
  }
  async function begin(){
    finishFlow();
    const flow={name:"training-check-"+crypto.randomUUID(),proofs:{}};
    const result=await bounded(12000,s=>oauth(s,flow).auth.signInWithOAuth({
      provider:"github",options:{redirectTo:url.origin+url.pathname,skipBrowserRedirect:true}
    }));
    const dest=new URL(result.data.url);
    if(result.error||dest.origin!==endpoint||dest.pathname!=="/auth/v1/authorize"||
      !dest.searchParams.get("code_challenge")||!sessionStorage.getItem(transit))fail("callback");
    sessionStorage.setItem(pending,String(Date.now()));
    location.assign(dest.href);
  }
  async function exchange(){
    const age=Date.now()-Number(sessionStorage.getItem(pending));
    const flow=JSON.parse(sessionStorage.getItem(transit)||"null");
    finishFlow();
    if(failed||!callback||!flow?.name?.startsWith("training-check-")||!Number.isFinite(age)||age<0||age>600000)
      fail("callback");
    const result=await bounded(18000,s=>oauth(s,flow).auth.exchangeCodeForSession(callback));
    if(result.error||!result.data?.session?.access_token)fail("callback");
    temporary=result.data.session;
  }
  async function verify(){
    const before=session(),auth=temporary||before,uid=auth?.user?.id,token=auth?.access_token;
    if(!uid||!token)fail("auth");
    const unchanged=()=>{
      const active=session();
      if(before?.user?.id!==active?.user?.id||(!temporary&&token!==active?.access_token))fail("changed");
    };
    state("identity","核验中…");
    const result=await bounded(15000,s=>client(s).auth.getUser(token));
    const user=result.data?.user;
    if(result.error||user?.id!==uid||user.app_metadata?.provider!=="github")fail("auth");
    unchanged();
    if(before&&before.user?.id!==uid)fail("changed");
    state("identity",temporary?"临时登录已验证":"当前登录已验证");
    status("正在读取云端存档…");
    const transport=window.TrainingCloudTransport;
    // Keep one client for both reads to exercise full and incremental transfer.
    const data=await bounded(55000,async signal=>{
      const api=client(signal,{},token);
      async function read(id){
        if(signal.aborted)fail("timed");
        unchanged();
        state(id,"读取中…");
        const answer=await transport.pull({client:api,userId:uid,signal});
        if(signal.aborted)fail("timed");
        unchanged();
        if(answer.supported===false)fail("upgrade");
        if(!answer.supported)fail("cloud");
        const row=answer.row;
        state(id,row?"版本 "+row.cloud_v2.version:"暂无云端存档");
        return row;
      }
      const a=await read("first"),b=await read("second");
      if(!!a!==!!b||a?.cloud_v2?.epoch!==b?.cloud_v2?.epoch||a?.cloud_v2?.version!==b?.cloud_v2?.version)
        fail("version");
      return !b?"缺少存档":transport.legacyDifferences(b).length?"旧档差异":"一致";
    });
    if(data==="缺少存档")return status("两次读取均确认当前账号暂无存档，未新建存档。");
    if(data==="旧档差异")return status("云端版本一致，但旧版字段与独立列有差异。未合并或覆盖。");
    status("两次读取的云端版本一致，训练数据写入 0 次。",true);
  }
  async function run(action){
    if(busy)return;
    busy=true;disable(true);reset();
    status(action==="login"?"正在跳转 GitHub…":"正在核对登录…");
    try{
      if(action==="login")return await begin();
      if(action==="callback")await exchange();
      await verify();
    }catch(error){
      for(const id of ["identity","first","second"])if($(id).textContent.endsWith("…"))state(id,"未完成");
      const reading=$("first").textContent!=="待核验";
      const fallback=reading?"cloud":action==="check"?"auth":"callback";
      status(error instanceof CheckError?error.message:messages[fallback]);
    }finally{
      busy=false;disable(false);
    }
  }
  try{
    if(url.search||url.hash)history.replaceState(null,"",url.pathname);
    if(!window.supabase?.createClient||!window.TrainingCloudTransport)return status("核验组件加载失败，请联网刷新。");
    $("login").onclick=()=>run("login");
    $("check").onclick=()=>run("check");
    if(callback||failed)return await run("callback");
    finishFlow();
    status("请选择核验当前登录，或通过 GitHub 临时登录。");
    disable(false);
  }catch{status("无法初始化只读核验，请重新打开此页。");}
})();
