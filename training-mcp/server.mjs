import { createServer } from 'node:http';
import { createECDH, createHash, randomBytes, createCipheriv, createDecipheriv } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { createTrainingServer, link, main, origin, weeklyHealth, liveAction } from './service.mjs';

const dir = join(homedir(), '.training-local'),
  secret = join(dir, 'device.key'),
  peer = join(dir, 'browser.pub');
const digest = (b) => createHash('sha256').update(b).digest();
// Listing tools and running the offline checks must not touch a user's keys.
function deviceIdentity(pair) {
  const ec = createECDH('prime256v1');
  if (pair && !existsSync(secret)) {
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    ec.generateKeys();
    try {
      writeFileSync(secret, ec.getPrivateKey(), { flag: 'wx', mode: 0o600 });
    } catch (e) {
      if (e.code !== 'EEXIST') throw e;
    }
  }
  ec.setPrivateKey(readFileSync(secret));
  return { ec, device: ec.getPublicKey('base64'), fingerprint: digest(ec.getPublicKey()).toString('hex').slice(0, 16) };
}
const b64 = (x) => Buffer.from(x, 'base64');
function seal(key, obj) {
  const iv = randomBytes(12),
    c = createCipheriv('aes-256-gcm', key, iv);
  return Buffer.concat([iv, c.update(JSON.stringify(obj)), c.final(), c.getAuthTag()]).toString('base64');
}
function open(key, body) {
  const b = b64(body),
    d = createDecipheriv('aes-256-gcm', key, b.subarray(0, 12));
  d.setAuthTag(b.subarray(-16));
  return JSON.parse(Buffer.concat([d.update(b.subarray(12, -16)), d.final()]).toString());
}

// Listen only while a request is pending. Never replay an edit on timeout.
function call(action, args = {}, pair = false, deadline = Infinity) {
  const live = liveAction(action);
  const maxAge = pair ? 180000 : action === 'timer' ? 10000 : 45000;
  const expiresAt = Math.min(deadline,Date.now() + maxAge);
  const target = live ? main : ['inspect','sync_status','integrity'].includes(action) ? link + '?readonly=1' : link;
  if (!pair && (!existsSync(peer) || !existsSync(secret))) throw Error('请先运行 node server.mjs pair 并在 ' + link + ' 配对');
  const { ec, device, fingerprint } = deviceIdentity(pair);
  if (pair) console.error('本机指纹', fingerprint, link);
  return new Promise((resolve, reject) => {
    let job, timer;
    const done = (error, data) => {
      clearTimeout(timer);
      server.close();
      server.closeIdleConnections();
      if (error) reject(Error(error));
      else resolve(data);
    };
    const server = createServer(async (req, res) => {
      const send = (value, status = 200) => {
        res.writeHead(status, {
          'content-type': 'application/json',
          'cache-control': 'no-store',
          connection: 'close',
        });
        res.end(JSON.stringify(value));
      };
      if (
        req.headers.host !== '127.0.0.1:18379' ||
        req.headers.origin !== origin ||
        req.url !== (live ? '/training-live-v1' : '/training-v2')
      )
        return send({}, 403);
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Private-Network', 'true');
      res.setHeader('Access-Control-Allow-Methods', 'POST');
      if (req.method === 'OPTIONS') return send({});
      if (req.method !== 'POST' || req.headers['content-type'] !== 'text/plain') return send({}, 403);
      try {
        let raw = '';
        for await (const chunk of req) {
          raw += chunk;
          if (raw.length > 2000000) return send({}, 413);
        }
        const { pub, nonce, answer } = JSON.parse(raw);
        if (!/^[a-f0-9]{32}$/.test(nonce) || b64(pub).length !== 65) return send({}, 400);
        if (!pair && pub !== readFileSync(peer, 'utf8')) return send({ unpaired: true }, 403);
        const key = digest(ec.computeSecret(b64(pub)));
        if (answer) {
          if (!job || job.pub !== pub || job.nonce !== nonce) return send({}, 409);
          const data = open(key, answer);
          if (data.id !== job.id || data.kind !== 'result') return send({}, 403);
          if (!data.error && action === 'week' && (!data.value?.days || 'appleHealth' in data.value)) {
            send({}, 409);
            done('请刷新至新版仅训练连接页');
            return;
          }
          if (!data.error && action === 'health' && !weeklyHealth.safeParse(data.value).success) {
            send({}, 409);
            done('本周体重和睡眠数据格式或日期有误，请刷新训练控制页');
            return;
          }
          if (pair && !data.error) writeFileSync(peer, pub, { mode: 0o600 });
          send({ received: true });
          done(data.error, data.value);
          return;
        }
        if (job) return send({ busy: true });
        const id = randomBytes(24).toString('hex');
        job = { id, pub, nonce };
        send({ device, request: seal(key, { kind: 'request', id, nonce, action, args, pair, expiresAt }) });
      } catch {
        send({}, 400);
      }
    });
    server.requestTimeout = 10000;
    server.on('error', () => done('本机 18379 端口正忙，请在前一次操作完成后重试'));
    timer = setTimeout(
      () =>
        done(
          (job ? '浏览器已接收请求，但没有及时返回结果。请检查云端网络及登录状态。' :
            '未收到已配对网页的连接，请在内置浏览器打开并保持前台 ' + target + ' 。') +
          '如提交过写入，请先重新读取确认结果，勿重复提交。',
        ),
      Math.max(0,expiresAt-Date.now()),
    );
    server.listen(18379, '127.0.0.1');
  });
}
if (process.argv[2]) {
  const pairing = process.argv[2] === 'pair';
  if (!['pair', 'week'].includes(process.argv[2])) throw Error('只支持 pair 或 week');
  try {
    const result = await call('week', {}, pairing);
    console.log(
      JSON.stringify(pairing ? { paired: true, start: result.start, days: result.days.length } : result),
    );
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
} else {
  const server = createTrainingServer(call);
  await server.connect(new StdioServerTransport());
}
