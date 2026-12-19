// Local fallback for an already-running assistant session without refreshed tool discovery.
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { fileURLToPath } from 'node:url';
const client = new Client({ name: 'training-command', version: '1.0.0' });
const [name, ...args] = process.argv.slice(2);
const input = args.length ? args.join(' ') : process.stdin.isTTY ? '{}' : await new Response(process.stdin).text();
const data = JSON.parse(input.trim().replace(/^\uFEFF/, '') || '{}');
try {
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [fileURLToPath(new URL('./server.mjs', import.meta.url))],
    }),
  );
  const result = await client.callTool({ name: name?.startsWith('training_') ? name : 'training_' + name, arguments: data });
  if (result.isError) throw Error(result.content[0].text);
  console.log(result.content[0].text);
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
} finally {
  await client.close();
}
