"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const vm=require("node:vm");
const fs=require("node:fs");
const crypto=require("node:crypto").webcrypto;
const code=name=>fs.readFileSync(require("node:path").join(__dirname,"..","..",name),"utf8");
const uid="mock-only-user",authKey="sb-bzzbdchqrvwdaenydoqm-auth-token";
const user={id:uid,app_metadata:{provider:"github"}};
const fixture={user,access_token:"test-only-session",refresh_token:"test-only-refresh",expires_in:3600,token_type:"bearer"};
const root="https://example.test/-/cloud-check.html";
const pending="training-cloud-check-pending-v1";
async function page({session=fixture,tab=new Map(),url=root,respond=null,shortTimeout=false}={}){
  const calls=[],nodes={},writes=[];
  const get=id=>nodes[id]??={textContent:""};
  const location=new URL(url);
  let dest;
  location.assign=s=>{dest=s;};
  const probes=new Set(); // The bundled SDK checks localStorage by setting and removing a random lswt-* key.
  const localStorage={
    getItem:k=>{if(k==="supabase.gotrue-js.locks.debug")return null;assert.equal(k,authKey);return JSON.stringify(session);},
    setItem:k=>k.startsWith("lswt-")?probes.add(k):writes.push(k),
    removeItem:k=>probes.delete(k)||writes.push(k)
  };
  const sessionStorage={getItem:k=>tab.get(k)??null,setItem:(k,v)=>tab.set(k,String(v)),removeItem:k=>tab.delete(k)};
  const ctx=vm.createContext({
    location,sessionStorage,localStorage,history:{replaceState:(_,__,path)=>location.href=new URL(path,location).href},
    document:{getElementById:get,visibilityState:"hidden",addEventListener(){}},
    URL,URLSearchParams,crypto,console,AbortController,Response,
    setTimeout:(f,ms)=>setTimeout(f,shortTimeout&&ms===55000?10:ms),clearTimeout,TextEncoder,TextDecoder,
    Headers,Request,AbortSignal,atob,btoa,clearInterval,setInterval,navigator:{},
    addEventListener(){},removeEventListener(){},WebSocket,
    fetch:async(input,options)=>{
      const u=new URL(input.url||input),body=options.body&&JSON.parse(options.body);
      calls.push([u.pathname,body]);
      if(u.pathname==="/auth/v1/token"){
        assert.equal(u.searchParams.get("grant_type"),"pkce");
        assert.equal(body.auth_code,"short-lived");assert.ok(body.code_verifier);
        return Response.json(fixture);
      }
      assert.equal(new Headers(options.headers).get("authorization"),"Bearer test-only-session");
      if(u.pathname==="/auth/v1/user")return Response.json(user);
      assert.equal(u.pathname,"/rest/v1/rpc/training_cloud_read_v2");
      assert.equal(body.p_user,uid);
      assert.equal(body.p_query.kind,"pull");
      if(respond)return respond(body.p_query);
      const head={version:12,epoch:"one"};
      return Response.json(body.p_query.base?
        {userId:uid,kind:"delta",head,from:12,changes:[],updatedAt:"2026-12-23T00:00:00Z"}:
        {userId:uid,kind:"full",row:{user_id:uid,cloud_v2:head,updated_at:"2026-12-23T00:00:00Z",
          form_json:{privateField:"DO_NOT_RENDER"},history_json:[],daily_logs_json:{},plan_checks_json:{},plan_template_json:{}}});
    }
  });
  ctx.self=ctx.top=ctx.window=ctx;
  for(const src of ["vendor/supabase-js/supabase-2.120.1.js","training-cloud-transport.js","cloud-check.js"])
    await vm.runInContext(code(src),ctx,{filename:src});
  return {calls,get,tab,get writes(){return [...writes,...probes];},location,ctx,dest:()=>dest,output:()=>Object.values(nodes).map(n=>n.textContent).join(" ")};
}
test("cloud check verifies the existing GitHub identity before full and incremental reads with zero app writes",async()=>{
  const p=await page();
  assert.equal(p.calls.length,0);
  await p.get("check").onclick();
  assert.match(p.output(),/云端版本一致/);
  assert.equal(p.calls.length,3);
  assert.equal(p.calls[1][1].p_query.base,null);
  assert.equal(p.calls[2][1].p_query.base.version,12);
  assert.deepEqual(p.writes,[]);
  assert.doesNotMatch(p.output(),/DO_NOT_RENDER|mock-only-user|test-only/);
});
test("cloud check OAuth exchanges a tab-bound proof and never persists or replaces the app session",async()=>{
  const p=await page({session:null});
  await p.get("login").onclick();
  assert.ok(p.dest(),p.output());
  const dest=new URL(p.dest());
  assert.equal(dest.searchParams.get("provider"),"github");
  assert.equal(dest.searchParams.get("redirect_to"),root);
  assert.ok(dest.searchParams.get("code_challenge"));
  assert.ok(p.tab.get(pending));
  assert.equal(p.calls.length,0);
  const q=await page({session:null,url:root+"?code=short-lived#_=_",tab:p.tab});
  assert.match(q.output(),/临时登录已验证/);
  assert.match(q.output(),/版本一致/);
  assert.equal(q.location.href,root);
  assert.equal(q.calls.length,4);
  assert.equal(q.tab.size,0);
  assert.deepEqual([...p.writes,...q.writes],[]);
  assert.doesNotMatch(q.output(),/test-only|mock-only-user|short-lived/);
  const replay=await page({session:null,url:root+"?code=short-lived",tab:p.tab});
  assert.equal(replay.calls.length,0);
  assert.match(replay.output(),/过期/);
});
test("cloud check stops before cloud reads on mismatched identity and exposes no raw errors",async()=>{
  const p=await page({session:{...fixture,user:{id:"someone-else"}}});
  await p.get("check").onclick();
  assert.match(p.output(),/无法核验/);
  assert.equal(p.calls.length,1);
  const q=await page({respond:()=>Response.json({message:"DO_NOT_RENDER",code:"42501"},{status:403})});
  await q.get("check").onclick();
  assert.match(q.output(),/读取失败/);
  assert.doesNotMatch(q.output(),/DO_NOT_RENDER/);
  assert.equal(q.calls.length,2);
});
test("cloud check bounds stalled reads and rejects an unexpected write at the HTTP boundary",async()=>{
  const p=await page({shortTimeout:true,respond:()=>new Promise(()=>{})});
  await p.get("check").onclick();
  assert.match(p.output(),/超时/);
  assert.equal(p.calls.length,2);
  const q=await page();
  q.ctx.TrainingCloudTransport={pull:({client})=>client.rpc("training_cloud_commit_v2",{})};
  await q.get("check").onclick();
  assert.equal(q.calls.length,1);
  assert.match(q.output(),/失败/);
  assert.equal(q.writes.length,0);
});

function checkStartup(file){
  const html=code(file);
  const redirect=html.split("<script data-training-check-redirect>")[1].split("</script>")[0];
  const entry=html.split("<script data-training-plan-view>")[1].split("</script>")[0];
  for(const [active,query,divert] of [[false,"",false],[true,"",false],[false,"?code=fixture",false],
      [false,"#access_token=fixture",false],[true,"?code=fixture",true],[true,"?error=fixture",true],
      [true,"?error_code=fixture",true],[true,"#error=fixture",true]]){
    const target=[],listeners=[],nodes=new Map();
    let mounts=0;
    // A browser exposes elements with IDs through named access on Window.
    for(const [,id] of html.matchAll(/\sid="([^"]+)"/g))nodes.set(id,{id,hidden:true});
    const ctx=vm.createContext({
      trainingCheckRedirect:{tagName:"SCRIPT"},...Object.fromEntries(nodes),URL,
      sessionStorage:{getItem:k=>active&&k===pending?"1":null},
      location:{href:"https://example.test/-/"+query,replace:url=>target.push(url)},
      document:{body:{dataset:{trainingStarting:""}},readyState:"loading",
        querySelector:()=>null,getElementById:id=>nodes.get(id),
        addEventListener:(name,fn)=>{if(name==="DOMContentLoaded")listeners.push(fn);}},
      TrainingVault:{bootstrap(){mounts++;return new Promise(()=>{});}},
      setTimeout(){},clearTimeout(){}
    });
    ctx.window=ctx;
    vm.runInContext(redirect,ctx);
    vm.runInContext(entry,ctx);
    assert.deepEqual(target,divert?[root+query]:[]);
    assert.equal(listeners.length,divert?0:1,"startup listener for "+(query||"normal visit"));
    for(const start of listeners)start();
    assert.equal(mounts,divert?0:1);
    if(!divert)assert.equal(nodes.get("trainingBootStep").textContent,"确认本机存档");
  }
}

test("OAuth callback fallback routes only check-page logins away from normal startup",()=>checkStartup("index.html"));
test("functional homepage starts with browser named properties and honors isolated OAuth redirects",()=>checkStartup("index-liquid-glass-functional.html"));
