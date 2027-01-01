// Backwards-compatible command name for scripts that already pipe JSON here.
import { main } from './cli.mjs';
await main(process.argv.slice(2));
