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
  // browser-practice.mjs 为练习台综合 E2E：桌面/移动交互、旧单链路回退（Python/Wandbox）、
  // AI 诊断、备份 v3 导入导出、题解懒加载与 native 页；逐测试点分点评测细节由 browser-judge.mjs
  // 与 judge/Wandbox 单测覆盖。已完成新架构适配并纳回串行编排。
  for (const script of ['browser.mjs', 'browser-records.mjs', 'browser-cache.mjs', 'browser-judge.mjs', 'browser-practice.mjs', 'browser-learning-ai.mjs']) {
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
