"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");

// Synthetic browser with a fake OAuth callback and no network or live storage.
const demo={id:"a",email:"synthetic@example.invalid",user_metadata:{user_name:"demo-athlete",full_name:"Demo"}};
const settle=()=>new Promise(resolve=>setTimeout(resolve,10));
async function fixture(hash=""){
  const {setup}=await import("../../training-mcp/test/fixture.mjs");
  const {run}=setup();
  const c=run("globalThis");
  const location=new URL("https://training.example.invalid/-/"+hash);
  c.window.location=c.location=location;
  c.window.history=c.history={state:null,replaceState(state,_,url){location.href=new URL(url,location).href;}};
  const called={init:0,reads:0,sync:0};
  let listener=()=>{};
  const answer=user=>({data:{user},error:null});
  const auth={
    getUser:async()=>{called.reads++;return answer(demo);},
    getSession:async()=>({data:{session:{user:demo}}}),
    onAuthStateChange(fn){listener=fn;return {data:{subscription:{unsubscribe(){}}}};}
  };
  c.window.supabase.createClient=()=>{called.init++;return {auth,from(){called.sync++;throw Error("no training sync");}};};
  c.document.head={appendChild(script){queueMicrotask(()=>script.onload());}};
  c.window.TrainingEnhancements=undefined;
  run('cloudAccount="";cloudJournal=async()=>null;syncCloudAccount=async()=>{throw Error("模拟同步暂停")}');
  const $=id=>c.document.getElementById(id);
  $("cloudStatusText").textContent="云端状态：尚未检查";
  const status=()=>["cloudAccountText","cloudStatusText","cloudSyncHint"].map(id=>$(id).textContent).join(" ");
  return {run,c,auth,called,answer,$,status,emit:(event,user)=>listener(event,user?{user}:null)};
}

test("GitHub OAuth return establishes account when automatic sync is off, with no training reads",async()=>{
  const f=await fixture("#access_token=synthetic&refresh_token=synthetic&token_type=bearer&expires_in=3600");
  await f.run("checkCloudAtStartup()");
  await settle();
  assert.ok(f.called.init,"OAuth callback must initialize Supabase");
  assert.equal(f.c.location.hash,"");
  assert.equal(f.run("cloudAccount"),demo.id);
  f.emit("SIGNED_IN",demo);
  await settle();
  assert.equal(f.run("cloudAccount"),demo.id);
  assert.match(f.status(),/demo-athlete/);
  assert.doesNotMatch(f.status(),/未登录|synthetic@example/);
  assert.equal(f.called.sync,0);
});

test("GitHub handle wins over email and display name, including identity-only profiles",async()=>{
  const f=await fixture();
  const label=f.run("getCloudUserLabel");
  for(const user of [demo,
    {...demo,user_metadata:{preferred_username:"demo-athlete"}},
    {...demo,user_metadata:{},identities:[{provider:"github",identity_data:{user_name:"demo-athlete"}}]}
  ])assert.match(label(user),/^@?demo-athlete$/);
});

test("an auth network error does not label an existing session as logged out",async()=>{
  const f=await fixture();
  await f.run("getSupabaseClient()");
  f.emit("SIGNED_IN",demo);
  await settle();
  f.auth.getUser=async()=>({data:{user:null},error:{name:"AuthRetryableFetchError",message:"Failed to fetch",status:0}});
  await f.run("refreshCloudUi()");
  assert.equal(f.run("cloudAccount"),demo.id);
  assert.doesNotMatch(f.status(),/未登录/);
  assert.match(f.status(),/网络|未能确认|重试|暂时|待核实/);
  assert.equal(f.$("cloudAuthRetryBtn").hidden,false);
  assert.equal(f.$("cloudLoginBtn").hidden,true);
  assert.equal(f.$("cloudLogoutBtn").hidden,true);
  f.auth.getUser=async()=>f.answer(demo);
  await f.run("refreshCloudUi()");
  assert.match(f.status(),/demo-athlete/);
  assert.equal(f.$("cloudLogoutBtn").hidden,false);
  assert.equal(f.$("cloudAuthRetryBtn").hidden,true);
  assert.equal(f.called.sync,0);
});

test("a delayed GitHub identity lookup cannot bring back the old account after logout",async()=>{
  const f=await fixture();
  await f.run("getSupabaseClient()");
  f.emit("SIGNED_IN",demo);
  await settle();
  let resolve;
  f.auth.getUser=()=>new Promise(done=>{resolve=done;});
  const response=f.run("refreshCloudUi()");
  await settle();
  f.auth.getUser=async()=>f.answer(null);
  f.auth.getSession=async()=>({data:{session:null}});
  f.emit("SIGNED_OUT");
  await settle();
  resolve?.(f.answer(demo));
  await response;
  assert.equal(f.run("cloudAccount"),"");
  assert.doesNotMatch(f.status(),/demo-athlete|synthetic@example|已登录/);
  assert.equal(f.called.sync,0);
});

test("a rejected GitHub return removes sensitive callback details without starting an enabled sync",async()=>{
  for(const suffix of ["#error=access_denied&error_description=synthetic-private","?error_code=invalid&error_description=synthetic-private"]){
    const f=await fixture(suffix);
    f.run("setAutoSyncEnabled(true)");
    await f.run("checkCloudAtStartup()");
    assert.match(f.status(),/授权未完成/);
    assert.doesNotMatch(f.status()+f.c.location.href,/synthetic-private/);
    assert.equal(f.$("cloudLoginBtn").hidden,false);
    assert.equal(f.called.init,0);
    assert.equal(f.called.sync,0);
  }
});

test("only the paired control switch survives GitHub redirect construction",async()=>{
  for(const query of ["?mcp=1&code=private&state=private#x","?mcp=2&user=private#x","?next=private#x"]){
    const f=await fixture(query);
    let redirect;
    f.auth.signInWithOAuth=async data=>{redirect=data.options.redirectTo;return {error:null};};
    await f.run("signInWithGitHub()");
    assert.equal(redirect,"https://training.example.invalid/-/"+(query.includes("mcp=1")?"?mcp=1":""));
  }
});

test("a stored session can be rechecked without automatic sync and an expired session prompts login",async()=>{
  const f=await fixture();
  f.run('localStorage.setItem("sb-"+new URL(SUPABASE_URL).hostname.split(".")[0]+"-auth-token","mock")');
  await f.run("checkCloudAtStartup()");
  assert.match(f.status(),/demo-athlete/);
  f.auth.getUser=async()=>({data:{user:null},error:{status:401,code:"jwt_expired"}});
  await f.run("refreshCloudUi()");
  assert.equal(f.run("cloudAccount"),"");
  assert.match(f.status(),/过期/);
  assert.equal(f.$("cloudLoginBtn").hidden,false);
  assert.equal(f.$("cloudLogoutBtn").hidden,true);
  assert.equal(f.called.sync,0);
});

test("a fresh auth session followed by a stalled network check is retryable and keeps sync details",async()=>{
  const f=await fixture();
  let release;
  f.auth.getUser=()=>new Promise(resolve=>{release=resolve;});
  f.c.setTimeout=(fn,ms)=>setTimeout(fn,ms===14000?18:ms);
  const request=f.run("refreshCloudUi()");
  assert.match(f.status(),/正在验证/);
  await new Promise(resolve=>setImmediate(resolve));
  f.emit("INITIAL_SESSION",demo);
  f.$("cloudSyncHint").textContent="存在不同计划，需要核对";
  await request;
  assert.equal(f.run("cloudAccount"),demo.id);
  assert.match(f.status(),/超时/);
  assert.equal(f.$("cloudAuthRetryBtn").hidden,false);
  release(f.answer({...demo,id:"stale"}));
  await settle();
  assert.equal(f.run("cloudAccount"),demo.id);
  f.auth.getUser=async()=>f.answer(demo);
  await f.run("refreshCloudUi()");
  assert.match(f.status(),/需要核对/);
  assert.equal(f.$("cloudAuthRetryBtn").hidden,true);
});

test("automatic sync remains active at startup and its errors do not replace the GitHub account",async()=>{
  const f=await fixture();
  f.run('setAutoSyncEnabled(true)');
  assert.equal(await f.run("checkCloudAtStartup()"),false);
  assert.match(f.status(),/模拟同步暂停/);
  assert.match(f.status(),/demo-athlete/);
  assert.equal(f.called.sync,0);
});

test("the app, service worker and MCP bundle the same working login SDK without jsDelivr",async()=>{
  const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
  const read=file=>fs.readFileSync(path.resolve(__dirname,"../..",file),"utf8");
  const app=read("training-app.js"),page=read("mcp.html"),worker=read("sw.js");
  const url=app.match(/const SUPABASE_SCRIPT_URL = "([^"]+)"/)[1];
  assert.match(url,/^\.\/vendor\/supabase-js\/supabase-[0-9.]+\.js$/);
  assert.ok(page.includes('src="'+url+'"')&&worker.includes('"'+url+'"'));
  for(const text of [app,page])assert.doesNotMatch(text,/jsdelivr\.net\/npm\/@supabase/);
  const isolated={URL,URLSearchParams,setTimeout,setInterval,clearTimeout,clearInterval,Headers,AbortController,WebSocket,
    Response,Request,TextEncoder,TextDecoder,fetch:async()=>{throw Error("no live network");}};
  vm.runInNewContext(read(url),isolated);
  const client=isolated.supabase.createClient("https://mock.example.invalid","local-only",{
    auth:{detectSessionInUrl:false,persistSession:false,autoRefreshToken:false}});
  const {data,error}=await client.auth.signInWithOAuth({provider:"github",options:{
    skipBrowserRedirect:true,redirectTo:"https://training.example.invalid/-/"}});
  assert.ifError(error);
  const target=new URL(data.url);
  assert.equal(target.host,"mock.example.invalid");
  assert.equal(target.searchParams.get("provider"),"github");
  assert.equal(target.searchParams.get("redirect_to"),"https://training.example.invalid/-/");
});
