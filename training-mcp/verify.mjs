import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const client = new Client({ name: 'read-and-preview', version: '1.0.0' });
await client.connect(
  new StdioClientTransport({
    command: process.execPath,
    args: [fileURLToPath(new URL('./server.mjs', import.meta.url))],
  }),
);
try {
  const version=client.getServerVersion();
  assert.equal(version.name,'training-local');
  console.log(version.name,version.version);
  const tools = await client.listTools();
  console.log(tools.tools.map((t) => t.name));
  assert.deepEqual(tools.tools.map((t) => t.name).sort(), [
    'training_day',
    'training_edit_day',
    'training_draft',
    'training_equipment',
    'training_health',
    'training_integrity',
    'training_library',
    'training_personal_records',
    'training_planner',
    'training_record',
    'training_schedule',
    'training_sync_status',
    'training_templates',
    'training_timer',
    'training_week',
    'training_workout',
  ].sort());
  for (const name of ['health','integrity','sync_status']) {
    assert.equal(tools.tools.find((t) => t.name === 'training_' + name).annotations.readOnlyHint, true);
  }
  for (const name of ['week','day','templates','schedule']) {
    assert.deepEqual(tools.tools.find(t => t.name === 'training_' + name).inputSchema.properties.source.enum,
      ['local','cloud','compare']);
  }
  if (!process.argv.includes('--list')) {
    async function call(name, args) {
      const r = await client.callTool({ name, arguments: args });
      if (r.isError) throw Error(r.content[0].text);
      return JSON.parse(r.content[0].text);
    }
    if (process.argv.includes('--diagnostics')) {
      const status=await call('training_sync_status', {});
      assert.ok(Array.isArray(status.conflicts));
      const integrity=await call('training_integrity', {});
      assert.ok(integrity && typeof integrity === 'object');
      console.log('已验证两个只读诊断工具。未提交同步、修复或健康查询。');
    } else if (process.argv.includes('--control')) {
      const equipment=await call('training_equipment', {});
      const library=await call('training_library', {limit:1});
      const templates=await call('training_templates', {});
      const schedule=await call('training_schedule', {});
      const status=await call('training_workout', {});
      assert.ok(Array.isArray(equipment.inventory) && Array.isArray(equipment.catalogue));
      assert.ok(library.total>0 && templates.templates.length>0 && schedule.days.length===7);
      const day=await call('training_day', {date:status.date});
      assert.ok(Array.isArray(day.movements) && day.revision);
      const first=day.movements[0];
      if(first){
        const [where]=first.rows;
        const draft=await call('training_draft',{date:status.date,...where});
        assert.equal(draft.exerciseKey,first.exerciseKey);
        assert.ok(Array.isArray((await call('training_personal_records',{exerciseKey:first.exerciseKey})).records));
      }
      console.log('训练控制页已连接，器材、动作库、模板、排期和训练状态读取正常。未写入记录或读取健康数据。');
    } else {
      const w = await call('training_week', {});
      assert.equal(w.days.length, 7);
      assert.ok(!('appleHealth' in w));
      console.log('已读取一周训练数据。');
      const d = w.days.find((d) => d.editable);
      if (d) {
        const preview = await call('training_edit_day', {
          preview: true,
          date: d.date,
          revision: w.revision,
          focus: '连接测试（只预览）',
          items: ['预览动作'],
        });
        assert.equal(preview.preview, true);
        assert.equal(preview.after.items[0], '预览动作');
        const again = await call('training_week', {});
        assert.equal(again.revision, w.revision);
        console.log('计划预览成功，云端版本未变。');
      } else console.log('本周没有可编辑日期，已跳过计划预览。');
    }
  }
} finally {
  await client.close();
}
