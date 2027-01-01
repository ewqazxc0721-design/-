import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { createTrainingServer } from './service.mjs';
import { call, pairBrowser } from './bridge.mjs';

if (process.argv[2]) {
  const command = process.argv[2];
  if (!['pair', 'week'].includes(command)) throw Error('只支持 pair 或 week');
  try {
    console.log(JSON.stringify(command === 'pair' ? await pairBrowser() : await call('week')));
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
} else {
  const server = createTrainingServer(call);
  await server.connect(new StdioServerTransport());
}
