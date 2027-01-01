import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, rmdirSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { setup } from './fixture.mjs';
import { execute, runSession } from '../cli.mjs';

test('offline CLI help, schemas and invalid parameters need no device or MCP', t => {
  const home = mkdtempSync(join(tmpdir(), 'training-offline-'));
  t.after(() => rmdirSync(home));
  const cli = (...args) => spawnSync(process.execPath, ['cli.mjs', ...args], {
    cwd: new URL('../', import.meta.url), encoding: 'utf8', input: '', timeout: 5000,
    env: { ...process.env, HOME: home, USERPROFILE: home },
  });
  const list = JSON.parse(cli('--list').stdout);
  assert.equal(list.length, 16);
  assert.match(cli('--help').stdout, /session/);
  assert.match(cli('timer', '--help').stdout, /adjust/);
  assert.deepEqual(JSON.parse(cli('week', '--schema').stdout).properties.source.enum, ['local','cloud','compare']);
  for (const args of [['toString'],['day','--date','bad'],['timer','start','--seconds','0x10'],
      ['library','--limit','1','--limit','2'],['sync_status','{"force":true}'],
      ['templates','delete','--source','local'],['planner','{"private":"secret"'],['pair','--oops']]) {
    const result = cli(...args);
    assert.equal(result.status, 1, args.join(' '));
    assert.equal(result.stdout, '');
    assert.doesNotMatch(result.stderr, /secret|at file:|ENOENT/);
  }
  assert.deepEqual(readdirSync(home), []);
});

test('CLI maps typed flags and old JSON to the same validated web requests', async () => {
  const seen = [];
  const call = async (action,args,pair,expiresAt) => {
    seen.push({action,args});
    assert.equal(pair, false);
    assert.ok(expiresAt > Date.now() && expiresAt <= Date.now() + (action==='timer'?10000:45000));
    if (action === 'inspect') return {source:'compare',local:{},cloud:{}};
    return {};
  };
  await execute(['timer','adjust','--seconds','-10'], call);
  await execute(['training_schedule','{"source":"compare"}'], call);
  await execute(['library','--search','俯卧撑','--limit','3'], call);
  const edit = {date:'2026-12-19',focus:'恢复',items:[],revision:'a'.repeat(64),preview:true};
  await execute(['edit-day',JSON.stringify(edit)], call);
  assert.deepEqual(seen, [
    {action:'timer',args:{operation:'adjust',seconds:-10}},
    {action:'inspect',args:{tool:'schedule',source:'compare',scope:'week',operation:'get'}},
    {action:'library',args:{search:'俯卧撑',limit:3}},
    {action:'edit',args:edit},
  ]);
  await assert.rejects(execute(['week','--source','local'],async()=>({source:'local',local:{apiKey:'secret'}})), /隐私校验/);
});

test('CLI queries, previews and confirms against the isolated training app, with no auto-retry', async () => {
  const home = setup({items:['深蹲 2组 x 10次']});
  const date='2026-12-18';
  const get = () => execute(['day','--date',date], home.call);
  const day = await get();
  const args = ['record','check','--date',date,'--row',day.plan[0].row,'--revision',day.revision];
  assert.equal((await execute([...args,'--preview','true'],home.call)).preview,true);
  assert.equal((await get()).revision,day.revision);
  assert.equal((await execute([...args,'--preview','false'],home.call)).remainingGroups,0);
  await assert.rejects(execute([...args,'--preview','false'],home.call));
  assert.equal((await get()).stats.groups,2);
});

test('session preserves input order and returns one JSON response per line, including rejected commands', async () => {
  const lines=['{"command":"timer","args":{"operation":"status"}}','not JSON',
    '{"command":"health","args":{"readAll":true}}','{"command":"sync_status"}',
    '{"command":"library","args":{"limit":1}}'];
  const calls=[], output=[];
  let active=false;
  await runSession(lines, async (name) => {
    assert.equal(active,false);
    active=true;
    calls.push(name);
    await Promise.resolve();
    active=false;
    if(name==='sync_status') throw Error('结果未确认');
    return {name};
  }, item=>output.push(item));
  assert.deepEqual(calls,['timer','sync_status','library']);
  assert.deepEqual(output.map(item=>item.ok),[true,false,false,false,true]);
  assert.equal(output[3].error,'结果未确认');
  assert.deepEqual(output[4].result,{name:'library'});
});

test('time spent queued in a CLI session counts towards the timer deadline', async t => {
  let now=Date.now(), release;
  t.mock.method(Date,'now',()=>now);
  const gate=new Promise(resolve=>{release=resolve;});
  async function* lines(){
    yield '{"command":"week"}';
    yield '{"command":"timer","args":{"operation":"start","seconds":60}}';
    now+=11000;
    release();
  }
  const calls=[], replies=[];
  await runSession(lines(), async name=>{
    calls.push(name);
    await gate;
    return {days:[]};
  }, item=>replies.push(item));
  assert.deepEqual(calls,['week']);
  assert.equal(replies[0].ok,true);
  assert.match(replies[1].error,/排队超时/);
});
