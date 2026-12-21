#!/usr/bin/env node
/**
 * 把课件里的 docx / ppt / pptx 交给 LibreOffice（不是本站自己写的渲染器）转成 PDF 预览。
 * 站内用浏览器原生 PDF 阅读器展示，版式由 Office 引擎负责，前端不再重画。
 *
 * 用法：node make_previews.mjs [--force]
 * 产物：articles/bluebridge-course/previews/<大类>/<知识点>/<分类>/<同名>.pdf
 */
import { execFile } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, renameSync, rmSync, statSync } from 'node:fs';
import { basename, dirname, extname, join, relative, resolve } from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);
const ROOT = resolve(import.meta.dirname, '..');
const SRC = join(ROOT, 'docs');
const OUT = join(ROOT, 'previews');
const PROFILE = resolve(ROOT, '..', '..', '.cache', 'lo-profile');
const force = process.argv.includes('--force');
const CONVERT = new Set(['.docx', '.pptx', '.ppt']);
const FILTER = { '.docx': 'writer_pdf_Export', '.pptx': 'impress_pdf_Export', '.ppt': 'impress_pdf_Export' };

const soffice = [
  'C:/Program Files/LibreOffice/program/soffice.exe',
  'C:/Program Files (x86)/LibreOffice/program/soffice.exe',
].find((p) => existsSync(p));
if (!soffice) throw new Error('找不到 LibreOffice soffice.exe');

function walk(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const abs = join(dir, entry.name);
    if (entry.isDirectory()) walk(abs, out);
    else out.push(abs);
  }
  return out;
}

const all = walk(SRC);
let done = 0;
let skipped = 0;
let bytes = 0;

for (const file of all) {
  const ext = extname(file).toLowerCase();
  if (!CONVERT.has(ext)) continue;
  const rel = relative(SRC, file);
  const target = join(OUT, rel.replace(/\.[^.]+$/, '.pdf'));
  if (!force && existsSync(target) && statSync(target).mtimeMs >= statSync(file).mtimeMs) {
    skipped++;
    bytes += statSync(target).size;
    continue;
  }
  const outdir = dirname(target);
  mkdirSync(outdir, { recursive: true });
  await run(
    soffice,
    [
      '--headless',
      '--norestore',
      '--nolockcheck',
      `-env:UserInstallation=file:///${PROFILE.replaceAll('\\', '/')}`,
      '--convert-to',
      `pdf:${FILTER[ext]}`,
      '--outdir',
      outdir,
      file,
    ],
    { timeout: 300000, windowsHide: true },
  );
  const produced = join(outdir, basename(file).replace(/\.[^.]+$/, '.pdf'));
  if (!existsSync(produced)) throw new Error('转换失败：' + rel);
  if (produced !== target) {
    renameSync(produced, target);
  }
  bytes += statSync(target).size;
  done++;
  console.log(`✓ ${rel}`);
}

// 源文件本来就是 PDF 的不用复制：catalog 里 pdf 条目直接用 docs 下的原件。

const leftovers = existsSync(PROFILE) ? PROFILE : null;
if (leftovers) rmSync(leftovers, { recursive: true, force: true });
console.log(`转换 ${done} 份，跳过 ${skipped} 份，previews 合计 ${(bytes / 1048576).toFixed(1)} MB`);
