import test from 'node:test';
import assert from 'node:assert/strict';
import { createECDH } from 'node:crypto';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { request, Server } from 'node:http';
import { homedir, tmpdir } from 'node:os';
import { once } from 'node:events';
import { join } from 'node:path';
import vm from 'node:vm';
import { read } from './fixture.mjs';
import { origin } from '../commands.mjs';

// Use the actual page, Node listener and message format. Only the account,
// training action and device are fixtures. Never bind the user's normal port.
test('a session wakes the paired page, checks every command and releases pending polls', {timeout:10000}, async t => {
  const home = mkdtempSync(join(tmpdir(), 'training-bridge-'));
  const dir = join(home,'.training-local');
  mkdirSync(dir);
  t.after(() => rmSync(home,{recursive:true,force:true}));
  const env = {HOME:process.env.HOME,USERPROFILE:process.env.USERPROFILE};
  let createBridge;
  try {
    process.env.HOME = process.env.USERPROFILE = home;
    assert.equal(homedir(),home);
    ({createBridge} = await import('../bridge.mjs'));
  } finally {
    for (const [key,value] of Object.entries(env)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
  let server;
  const listen = Server.prototype.listen;
  t.mock.method(Server.prototype,'listen',function(port,host) {
    assert.equal(port,18379);
    assert.equal(host,'127.0.0.1');
    server=this;
    return listen.call(this,0,host);
  });
  const ec=createECDH('prime256v1');
  ec.generateKeys();
  const browser=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']);
  const pub=Buffer.from(await crypto.subtle.exportKey('raw',browser.publicKey)).toString('base64');
  const pair={version:2,device:ec.getPublicKey('base64'),pub,privateKey:await crypto.subtle.exportKey('jwk',browser.privateKey)};
  writeFileSync(join(dir,'device.key'),ec.getPrivateKey());
  writeFileSync(join(dir,'browser.pub'),pub);

  const bridge=createBridge({session:true});
  t.after(()=>bridge.close());
  const call=()=>bridge.call('timer',{operation:'status'},false,Date.now()+6000);
  const first=call();
  await once(server,'listening');
  const host='127.0.0.1:18379';
  const post=(path,body,headers={})=>new Promise((resolve,reject)=>{
    const req=request({hostname:'127.0.0.1',port:server.address().port,method:'POST',
      path,headers:{host,origin,'content-type':'text/plain',...headers}},resolve);
    req.on('error',reject);
    req.end(body);
  });
  const path='/training-live-v1';
  const probe=JSON.stringify({pub,nonce:'0'.repeat(32)});
  for (const headers of [{origin:'https://example.invalid'},{host:'localhost:18379'}]) {
    const res=await post(path,probe,headers);
    assert.equal(res.statusCode,403);
    res.resume();
  }
  const user={id:'fixture'};
  const delays=[], received=[];
  let resume;
  const c=vm.createContext({
    crypto,TextEncoder,TextDecoder,URLSearchParams,atob,btoa,AbortController,clearTimeout,
    setTimeout(fn,ms) {
      if (fn.name!=='loop') return setTimeout(fn,ms);
      delays.push(ms);
      resume=fn;
    },
    window:{
      TrainingVault:{credential:()=>({user,access_token:'test'}),active:()=>true},
      TrainingLiveAdapter:{},TrainingLive:{run:async job=>{
        received.push(job.action);
        return {sequence:received.length};
      }},
    },
    getSupabaseClient:async()=>({auth:{getUser:async()=>({data:{user}})}}),
    localStorage:{getItem:key=>key==='training-local-v1:fixture'?JSON.stringify(pair):null},
    document:{hidden:false},location:{search:'?mcp=1'},
    fetch:async(url,options)=>{
      assert.equal(url,'http://'+host+path);
      const res=await post(path,options.body);
      return {json:async()=>{let text='';for await(const chunk of res)text+=chunk;return JSON.parse(text);}};
    },
  });
  vm.runInContext(read('training-inspection.js'),c);
  await vm.runInContext(read('mcp-page.js'),c);
  assert.deepEqual(await first,{sequence:1});
  const tick=()=>new Promise(resolve=>setImmediate(resolve));
  while (!resume) await tick();
  assert.deepEqual(delays,[0]);

  // Let the page send its poll before the next command arrives.
  const pending=resume();
  await once(server,'request');
  await tick();
  assert.deepEqual(await call(),{sequence:2});
  await pending;
  assert.deepEqual(received,['timer','timer']);
  assert.deepEqual(delays,[0,0]);
  const last=resume();
  await once(server,'request');
  await tick();
  const closed=once(server,'close');
  bridge.close();
  await Promise.all([closed,last]);
  assert.deepEqual(delays,[0,0,500]);
  assert.equal(server.listening,false);
  assert.deepEqual(received,['timer','timer']);
});
