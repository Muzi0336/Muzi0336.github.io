// 正文图片本地化：把上游图片下载到 articles/upstream/_media/，
// 并把 Markdown 里的外链改写为站内路径 /articles/upstream/_media/…
// 只接受课程配置里允许的域名，其它域名保留外链，避免把来源不明的素材搬进仓库。
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const MAX_BYTES = 8 * 1024 * 1024;
export const MEDIA_URL_PREFIX = '/articles/upstream/_media';

const TYPE_EXT = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/gif': '.gif',
  'image/webp': '.webp',
  'image/svg+xml': '.svg',
  'image/avif': '.avif',
  'image/x-icon': '.ico',
};

const safeName = (url) => {
  const { pathname } = new URL(url);
  const raw = decodeURIComponent(pathname.split('/').filter(Boolean).pop() || 'image');
  const cleaned = raw
    .replace(/[^\w.-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(-60);
  return cleaned || 'image';
};

const allowed = (url, hosts) => {
  let host;
  try {
    host = new URL(url).host;
  } catch {
    return false;
  }
  return hosts.some((item) => host === item || host.endsWith(`.${item}`));
};

async function download(url) {
  const res = await fetch(url, { headers: { 'user-agent': UA }, redirect: 'follow' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const type = (res.headers.get('content-type') || '').split(';')[0].trim();
  if (!type.startsWith('image/')) throw new Error(`不是图片（${type || '未知类型'}）`);
  const buffer = Buffer.from(await res.arrayBuffer());
  if (!buffer.length) throw new Error('空文件');
  if (buffer.length > MAX_BYTES) throw new Error(`文件过大（${buffer.length} 字节）`);
  return { buffer, type };
}

/**
 * 下载正文里的图片并按章节归档。
 * 返回改写后的 Markdown 与该章节的图片清单（供 manifest 使用）。
 */
export async function localizeImages({ markdown, root, courseId, slug, allowHosts = [], license, attribution }) {
  const dir = resolve(root, '_media', courseId, slug);
  rmSync(dir, { recursive: true, force: true });

  const tokens = [...markdown.matchAll(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)];
  const images = [];
  const rewrites = new Map();
  let index = 0;

  for (const token of tokens) {
    const [whole, alt, url] = token;
    if (!/^https?:/.test(url)) continue;
    if (!allowed(url, allowHosts)) {
      console.warn(`  图片域名不在允许列表，保留外链：${new URL(url).host}`);
      continue;
    }
    index += 1;
    const label = String(index).padStart(2, '0');
    try {
      const { buffer, type } = await download(url);
      const name = `${label}-${safeName(url)}`;
      const suffix = TYPE_EXT[type] || '';
      const file = suffix && !name.toLowerCase().endsWith(suffix) ? name + suffix : name;
      mkdirSync(dir, { recursive: true });
      writeFileSync(resolve(dir, file), buffer);
      rewrites.set(whole, `![${alt}](${MEDIA_URL_PREFIX}/${courseId}/${slug}/${file})`);
      images.push({
        file: `${MEDIA_URL_PREFIX}/${courseId}/${slug}/${file}`,
        source: url,
        course: courseId,
        chapter: slug,
        bytes: buffer.length,
        contentType: type,
        license,
        attribution,
        fetchedAt: new Date().toISOString(),
      });
    } catch (error) {
      console.warn(`  图片下载失败，保留外链：${url} · ${error.message}`);
    }
  }

  let output = markdown;
  for (const [from, to] of rewrites) output = output.split(from).join(to);
  return { markdown: output, images };
}
