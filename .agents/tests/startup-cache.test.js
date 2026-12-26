"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const { read } = require("./webapp-sources");

const base = "https://training.test/-/";
const href = key => new URL(typeof key === "string" ? key : key.url,base).href;
const prior = "gain-tracker-pwa-v108-glass-frames";

test("both entries start without waiting for glass and preload the installed catalogue",()=>{
  const {assets}=worker();
  const catalogue=read("training-plan-view.js").match(/const EXERCISE_LIBRARY_FILE = "([^"]+)"/)[1];
  assert.ok(assets.includes("./"+catalogue));
  for(const file of ["index.html","index-liquid-glass-functional.html"]){
    const html=read(file);
    const glass=html.match(/<script[^>]*src="\.\/training-glass\.js[^>]+>/)[0];
    assert.match(glass,/\basync\b/);
    assert.ok(html.indexOf(glass)>html.indexOf("<body"));
    assert.ok(html.includes('href="./'+catalogue+'" as="fetch"'));
    const manifest=JSON.parse(html.match(/id="trainingRuntimeAssets"[^>]*>([\s\S]+?)<\/script>/)[1]);
    for(const url of [...manifest.scripts,...manifest.styles])assert.ok(assets.includes(url),url);
  }
});

test("guide and cloud check use the same shared CSS URLs as the offline shell",()=>{
  const {assets}=worker();
  for(const file of ["apple-health.html","cloud-check.html"]){
    const links=[...read(file).matchAll(/<link\b[^>]*href="(\.\/training-(?:plan|app)\.css[^"]*)"/g)].map(m=>m[1]);
    assert.deepEqual(links.map(url=>url.split("?")[0]).sort(),["./training-app.css","./training-plan.css"],file);
    for(const url of links)assert.ok(assets.includes(url),file+" references uncached "+url);
  }
});

function worker(){
  const handlers = {}, stores = new Map(), network = [];
  const state = { offline:false, switched:false };
  const store = name => {
    if(!stores.has(name))stores.set(name,new Map());
    return stores.get(name);
  };
  function seed(name,path,extras={}){
    store(name).set(href(path),{ url:href(path), status:200, source:name, ...extras });
  }
  async function fetch(request){
    const url = href(request);
    network.push(url);
    if(state.offline)throw Error("offline");
    return { ok:true, url, status:200, source:"network", clone(){return this;} };
  }
  const caches = {
    keys:async () => [...stores.keys()],
    delete:async name => stores.delete(name),
    match:async (key,{cacheName}) => store(cacheName).get(href(key)),
    open:async name => {
      const entries = store(name);
      return {
        keys:async () => [...entries.keys()].map(url => ({url})),
        put:async (key,value) => entries.set(href(key),value),
        addAll:async paths => {
          const values = await Promise.all(paths.map(fetch));
          for(const item of values)entries.set(item.url,item);
        }
      };
    }
  };
  const self = {
    location:new URL("sw.js",base),
    addEventListener:(type,fn) => {handlers[type]=fn;},
    skipWaiting:async () => {state.switched=true;},
    clients:{claim:async () => {}}
  };
  const {current,assets} = vm.runInNewContext(read("sw.js") +
    "\n({current:CACHE_NAME,assets:CORE_ASSETS})",{self,caches,URL,Response,fetch});
  async function run(type,options={}){
    const tasks = [];
    let result;
    handlers[type]({...options, waitUntil:p => tasks.push(p), respondWith:p => {result=p;}});
    const response = await result;
    await Promise.all(tasks);
    return response;
  }
  const request = (path,extra={}) => run("fetch",{request:{url:href(path),method:"GET",...extra}});
  return {current,assets,run,request,seed,store,stores,network,state};
}

test("upgrades copy exact versioned assets from this app and refresh all documents and unversioned imports",async () => {
  const w = worker();
  const pick = prefix => w.assets.find(path => path.startsWith("./"+prefix));
  const changed = pick("training-app.js?"), redirected = pick("training-core.js?");
  const unrelated = pick("training-ui.js?"), failedCopy = pick("training-vault.js?");
  for(const path of w.assets){
    if(path===changed)w.seed(prior,"training-app.js?v=old");
    else if(path===redirected)w.seed(prior,path,{url:href("index.html"),redirected:true});
    else if(path===unrelated){
      w.seed(prior,"../other/"+path);
      w.seed("some-other-application",path);
    }else if(path===failedCopy)w.seed(prior,path,{status:206});
    else w.seed(prior,path);
  }
  await w.run("install");
  assert.equal(w.state.switched,true);
  assert.equal(w.store(w.current).size,w.assets.length);
  for(const path of w.assets){
    const reuse = /\.(?:js|css|json)\?v=/.test(path) && ![changed,redirected,unrelated,failedCopy].includes(path);
    assert.equal(w.network.includes(href(path)),!reuse,path);
    assert.equal(w.store(w.current).get(href(path)).source,reuse ? prior : "network",path);
  }
  await w.run("activate");
  assert.ok(w.stores.has("some-other-application"));
  assert.ok(w.store(prior).has(href("../other/"+unrelated)));
});

test("a failed upgrade keeps the installed release available",async () => {
  const w = worker();
  w.seed(prior,"index.html");
  w.state.offline=true;
  await assert.rejects(w.run("install"),/offline/);
  assert.equal(w.state.switched,false);
  assert.ok(w.store(prior).has(href("index.html")));
});

test("warm startup uses the installed catalogue, scripts, styles and glass imports without network access",async () => {
  const w = worker();
  await w.run("install");
  assert.equal(w.network.filter(url=>url.includes("/actions.json")).length,1);
  w.network.length=0;
  const catalogue = w.assets.find(path=>path.includes("/actions.json?v="));
  assert.ok(catalogue);
  for(const path of w.assets){
    if(path.includes("?v=") || path.startsWith("./glass-") || path.startsWith("./vendor/moerat-")){
      assert.equal((await w.request(path)).status,200,path);
    }
  }
  assert.deepEqual(w.network,[]);
  for(const path of ["index.html","training-app.js?v=other","glass-fields.js?different=1","训练动作库/actions.json"]){
    await w.request(path);
    assert.equal(w.network.at(-1),href(path));
  }
  await w.request(catalogue,{cache:"reload"});
  assert.equal(w.network.at(-1),href(catalogue));
});

test("legacy catalogue readers work offline and the worker ignores OAuth, diagnostics and other sites",async () => {
  const w = worker();
  await w.run("install");
  w.state.offline=true;
  w.network.length=0;
  for(const path of ["?code=fixture","?error_code=fixture","cloud-check.html","mcp.html?readonly=1",
    "../other/","https://outside.test/-/index.html"]){
    assert.equal(await w.request(path,{mode:"navigate"}),undefined,path);
  }
  assert.deepEqual(w.network,[]);
  assert.equal((await w.request("",{mode:"navigate"})).url,href("index.html"));
  assert.match((await w.request("训练动作库/actions.json")).url,/\/actions\.json\?v=/);
});
