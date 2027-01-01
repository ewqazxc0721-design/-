import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { commands, createDispatch } from './commands.mjs';
export { link, main, origin, weeklyHealth, liveAction } from './commands.mjs';

export function createTrainingServer(call) {
  const server = new McpServer({ name: 'training-local', version: '2.4.0' });
  const dispatch = createDispatch(call);
  for (const [name, definition] of Object.entries(commands)) {
    server.registerTool('training_' + name, definition, async args => {
      try {
        const value = await dispatch(name, args);
        return { content: [{ type: 'text', text: JSON.stringify(value) }] };
      } catch (error) {
        return { isError: true, content: [{ type: 'text', text: error.message }] };
      }
    });
  }
  return server;
}
