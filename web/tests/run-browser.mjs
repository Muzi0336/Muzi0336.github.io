import { preview } from 'astro';
import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';

const cache = resolve('../.cache/playwright');
mkdirSync(cache, { recursive: true });
process.env.TMPDIR = process.env.TMP = process.env.TEMP = cache;
const server = await preview({ server: { host: '127.0.0.1', port: 0 } });
try {
  // browser-practice.mjs（阶段3 前的综合 E2E）暂不纳入自动编排：其旧单样例运行链路已由
  // browser-judge.mjs 与 judge/Wandbox 单测覆盖，通用交互由 browser/records/cache/learning-ai 覆盖；
  // 脚本内 Python 停止时序与新 JudgePanel 架构的适配留待阶段7 拆分重写。需要时可手动
  // `node tests/browser-practice.mjs`（需先 npm run build 并提供 PREVIEW_URL/BROWSER_PATH）。
  for (const script of ['browser.mjs', 'browser-records.mjs', 'browser-cache.mjs', 'browser-judge.mjs', 'browser-learning-ai.mjs']) {
    await new Promise((done, fail) => {
      const child = spawn(process.execPath, [resolve('tests', script)], {
        stdio: 'inherit', windowsHide: true,
        env: { ...process.env, PREVIEW_URL: `http://127.0.0.1:${server.port}`, BROWSER_PATH: process.env.BROWSER_PATH || chromium.executablePath() },
      });
      child.on('error', fail);
      child.on('exit', (code) => code === 0 ? done() : fail(Error(`${script} exited ${code}`)));
    });
  }
} finally { await server.stop(); }
