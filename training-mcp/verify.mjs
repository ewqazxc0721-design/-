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
  const tools = await client.listTools();
  console.log(tools.tools.map((t) => t.name));
  assert.deepEqual(tools.tools.map((t) => t.name).sort(), [
    'training_day',
    'training_edit_day',
    'training_health',
    'training_record',
    'training_timer',
    'training_week',
  ]);
  assert.equal(tools.tools.find((t) => t.name === 'training_health').annotations.readOnlyHint, true);
  if (!process.argv.includes('--list')) {
    async function call(name, args) {
      const r = await client.callTool({ name, arguments: args });
      if (r.isError) throw Error(r.content[0].text);
      return JSON.parse(r.content[0].text);
    }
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
} finally {
  await client.close();
}
