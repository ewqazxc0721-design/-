#!/usr/bin/env node
import { createInterface } from 'node:readline';
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { commands, createDispatch, link, main as controlPage } from './commands.mjs';
import { createBridge, pairBrowser } from './bridge.mjs';

const normalize = name => name.replace(/^training_/, '').replaceAll('-', '_');
const names = Object.keys(commands);
const schemaFor = name => z.toJSONSchema(commands[name].inputSchema, { io: 'input' });
const usage = [
  '一周训练记录 · 本机 CLI',
  'node cli.mjs <命令> [操作] [--参数 值 ...]   也可用 JSON 对象或 UTF-8 管道输入',
  'node cli.mjs <命令> --help | --schema    查看说明或 JSON Schema',
  'node cli.mjs --list                     列出全部训练命令',
  'node cli.mjs pair                       首次配对并核对网页指纹',
  'node cli.mjs session                    连续控制，每行一条 JSON，输入结束即退出',
  '', names.join('  '), '',
  '本周计划和临时调课  ' + link,
  '只读对照和同步诊断  ' + link + '?readonly=1',
  '动作库、记录和计时  ' + controlPage,
  'node cli.mjs week --source compare',
  'node cli.mjs library --search 深蹲 --limit 5',
  'node cli.mjs timer status',
  '写入前先核对 revision。record 和 edit_day 默认提交，预览请传 --preview true。计时器即时生效。',
].join('\n');

function help(name) {
  const { properties, required = [] } = schemaFor(name);
  const rows = Object.entries(properties).map(([key, spec]) => {
    const type = spec.enum?.join('|') ?? spec.type;
    const suffix = 'default' in spec ? ' 默认 ' + spec.default : '';
    return '  --' + key + ' <' + type + '>' + (required.includes(key) ? ' 必填' : '') + suffix;
  });
  return [name, commands[name].description, ...rows].join('\n');
}

function json(text) {
  try { return JSON.parse(text.trim()); }
  catch { throw Error('JSON 格式错误，请检查引号或通过 UTF-8 管道输入'); }
}

// Preserve numeric-looking names and IDs. Only decode JSON for non-string flags.
function inputFor(name, args) {
  if (!args.length) return {};
  if (args[0].trimStart().startsWith('{')) return json(args.join(' '));
  const { properties } = schemaFor(name);
  const data = Object.create(null);
  let index = 0;
  if (properties.operation && !args[0].startsWith('--')) data.operation = args[index++];
  while (index < args.length) {
    const flag = args[index++];
    const key = flag.slice(2);
    if (!flag.startsWith('--') || !Object.hasOwn(properties, key) || Object.hasOwn(data, key))
      throw Error('参数未知或重复，请查看 ' + name + ' --help');
    const value = args[index++];
    if (value === undefined || value.startsWith('--')) throw Error(flag + ' 缺少参数值');
    data[key] = properties[key].type === 'string' ? value : json(value);
  }
  return data;
}

function message(error) {
  if (!(error instanceof z.ZodError)) return error.message;
  const field = error.issues[0].path.join('.');
  return (field ? '参数 ' + field : '输入参数') + ' 不符合要求，请查看命令的 --help 或 --schema';
}

export async function execute([command, ...args], call) {
  const name = normalize(command);
  if (!commands[name]) throw Error('未知训练命令，请运行 --help');
  return createDispatch(call)(name, inputFor(name, args));
}

const request = z.strictObject({ command: z.string(), args: z.record(z.string(), z.unknown()).optional() });

export async function runSession(lines, call, write) {
  const dispatch = createDispatch(call);
  let output = Promise.resolve();
  for await (const line of lines) {
    if (!line.trim()) continue;
    let reply;
    try {
      const { command, args } = request.parse(json(line));
      // Enqueue on arrival so waiting behind another command counts against
      // the original deadline. Print even invalid requests in input order.
      reply = dispatch(normalize(command), args).then(
        result => ({ ok: true, result }),
        error => ({ ok: false, error: message(error) }),
      );
    } catch (error) {
      reply = { ok: false, error: message(error) };
    }
    output = output.then(() => reply).then(write);
  }
  await output;
}

export async function main(argv) {
  const [command, ...args] = argv;
  const output = value => console.log(JSON.stringify(value));
  try {
    if (!command || command === '--help' || command === '-h') return console.log(usage);
    if (command === '--list' && !args.length) return output(names);
    if (command === 'pair' && !args.length) return output(await pairBrowser());
    if (command === 'session' && !args.length) {
      const bridge = createBridge({session:true});
      const lines = createInterface({ input: process.stdin, crlfDelay: Infinity, terminal: false });
      try { await runSession(lines, bridge.call, output); }
      finally { lines.close(); bridge.close(); }
      return;
    }
    const name = normalize(command);
    if (!commands[name]) throw Error('未知命令或多余参数，请运行 --help');
    if (args.length === 1 && args[0] === '--help') return console.log(help(name));
    if (args.length === 1 && args[0] === '--schema') return output(schemaFor(name));
    if (!args.length && !process.stdin.isTTY) {
      const input = (await new Response(process.stdin).text()).trim();
      if (input) args.push(input);
    }
    output(await execute([name, ...args], createBridge({quick:true}).call));
  } catch (error) {
    console.error(message(error));
    process.exitCode = 1;
  }
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main(process.argv.slice(2));
}
