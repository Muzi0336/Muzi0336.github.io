// 上游教程导入流水线的公共工具：抓取快照、正文清洗、Markdown 输出、目录与许可清单。
// 只做转换，不做增量判断；重复运行会覆盖同名文件，内容变化通过 git diff 审阅。
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { load } from 'cheerio';

export const ROOT = resolve(import.meta.dirname, '../../..');
export const CACHE = resolve(ROOT, '.cache/tutorial-import');
export const OUT = resolve(ROOT, 'articles/upstream');
export const LICENSES = resolve(OUT, '_licenses');
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
const BLOCKED = /^(script|style|noscript|iframe|form|button|svg|input|select|textarea|liquid|math)$/i;
const INLINE =
  /^(a|abbr|b|bdi|bdo|cite|code|data|dfn|em|font|i|img|kbd|label|mark|q|s|samp|small|span|strong|sub|sup|time|u|var|wbr|big)$/i;

export function sha(text, length = 8) {
  return createHash('sha1').update(text).digest('hex').slice(0, length);
}

function writeIfChanged(file, text) {
  mkdirSync(dirname(file), { recursive: true });
  if (existsSync(file) && readFileSync(file, 'utf8') === text) return false;
  writeFileSync(file, text, 'utf8');
  return true;
}

async function request(url) {
  let lastError;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const response = await fetch(url, {
        headers: { 'user-agent': UA, accept: 'text/html,application/xhtml+xml' },
        redirect: 'follow',
        signal: AbortSignal.timeout(45_000),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status} ${url}`);
      return response;
    } catch (error) {
      lastError = error;
      await new Promise((done) => setTimeout(done, 1500 * (attempt + 1)));
    }
  }
  throw lastError;
}

/**
 * 拉取一页并缓存在 .cache/tutorial-import（不提交）。缓存键由 URL + 上游版本组成，
 * 换版本或加 force 会重新下载，避免把旧快照当成新内容转换。
 */
export async function snapshot(url, { key, force = false } = {}) {
  const slug = key || sha(url);
  const file = resolve(CACHE, `${slug}.html`);
  const meta = resolve(CACHE, `${slug}.json`);
  if (!force && existsSync(file) && existsSync(meta)) {
    const info = JSON.parse(readFileSync(meta, 'utf8'));
    return { html: readFileSync(file, 'utf8'), ...info, cached: true };
  }
  const response = await request(url);
  const html = await response.text();
  const info = {
    url,
    finalUrl: response.url,
    status: response.status,
    fetchedAt: new Date().toISOString(),
    lastModified: response.headers.get('last-modified'),
    bytes: Buffer.byteLength(html),
  };
  mkdirSync(CACHE, { recursive: true });
  writeFileSync(file, html, 'utf8');
  writeFileSync(meta, JSON.stringify(info, null, 2) + '\n', 'utf8');
  return { html, ...info, cached: false };
}

/* ------------------------------------------------------------------ 正文清洗 */

function absolute(href, base) {
  try {
    return new URL(href, base).href;
  } catch {
    return href;
  }
}

function inline(context, node) {
  return (node.children || []).map((child) => text(context, child)).join('');
}

function text(context, node) {
  // 文本节点里的裸 "<" 会被 Markdown 当成 HTML 标签吞掉，这里统一转义。
  if (node.type === 'text') return node.data.replace(/\s+/g, ' ').replace(/</g, '&lt;');
  if (node.type === 'comment') return '';
  const tag = (node.tagName || '').toLowerCase();
  if (!tag) return inline(context, node);
  const inner = inline(context, node);
  if (BLOCKED.test(tag)) return '';
  switch (tag) {
    case 'br':
      return ' ';
    case 'code':
    case 'kbd':
    case 'samp': {
      // 行内代码取原始文本，避免把 `<a>` 之类转义成实体后原样显示。
      const raw = context.$(node).text().replace(/\s+/g, ' ').trim();
      return raw ? `\`${raw.replace(/`/g, "'")}\`` : '';
    }
    case 'strong':
    case 'b':
      return inner.trim() ? `**${inner.trim()}**` : '';
    case 'em':
    case 'i':
      return inner.trim() ? `*${inner.trim()}*` : '';
    case 'del':
    case 's':
      return inner.trim() ? `~~${inner.trim()}~~` : '';
    case 'sup':
      return inner.trim() ? `^${inner.trim()}` : '';
    case 'sub':
      return inner.trim() ? `~${inner.trim()}` : '';
    case 'a': {
      const href = node.attribs?.href;
      const label = inner.trim() || (href ? href : '');
      // 页内锚点（标题锚链、脚注跳转）在站内没有对应目标，只保留文字。
      if (!href || href.startsWith('#') || href.startsWith('javascript:')) return label;
      return `[${label.replace(/[[\]]/g, '')}](${absolute(href, context.base)})`;
    }
    case 'img': {
      const src = node.attribs?.src;
      if (!src) return '';
      return `![${(node.attribs?.alt || '').replace(/[[\]]/g, '')}](${absolute(src, context.base)})`;
    }
    default:
      return inner;
  }
}

function table(context, node) {
  const rows = context.$(node)
    .find('tr')
    .toArray()
    .map((tr) =>
      context
        .$(tr)
        .children('th,td')
        .toArray()
        .map((cell) => inline(context, cell).replace(/\|/g, '\\|').trim()),
    )
    .filter((cells) => cells.length);
  if (!rows.length) return '';
  const width = Math.max(...rows.map((cells) => cells.length));
  const line = (cells) => `| ${Array.from({ length: width }, (_, i) => cells[i] ?? '').join(' | ')} |`;
  const head = rows[0];
  const body = rows.slice(1);
  return [line(head), `| ${Array.from({ length: width }, () => '---').join(' | ')} |`, ...body.map(line)].join('\n');
}

const BLOCK_TAGS =
  /^(p|ul|ol|dl|pre|table|blockquote|div|section|article|figure|details|h1|h2|h3|h4|h5|h6|hr|address|fieldset|main|header|footer|aside|nav)$/i;

function list(context, node, depth = 0) {
  const ordered = (node.tagName || '').toLowerCase() === 'ol';
  const items = context
    .$(node)
    .children('li')
    .toArray()
    .map((li, index) => {
      const marker = ordered ? `${index + 1}. ` : '- ';
      const pad = ' '.repeat(marker.length);
      const chunks = [];
      let buffer = '';
      for (const child of context.$(li).contents().toArray()) {
        const tag = (child.tagName || '').toLowerCase();
        if (tag && BLOCK_TAGS.test(tag)) {
          if (buffer.trim()) chunks.push(buffer.replace(/\s+/g, ' ').trim());
          buffer = '';
          const rendered = tag === 'ul' || tag === 'ol' ? list(context, child, depth + 1) : block(context, child).trim();
          if (rendered) chunks.push(rendered);
        } else {
          buffer += block(context, child);
        }
      }
      if (buffer.trim()) chunks.push(buffer.replace(/\s+/g, ' ').trim());
      return (marker + chunks.join('\n\n'))
        .replace(/\n{3,}/g, '\n\n')
        .replace(/\n/g, '\n' + pad)
        .replace(/\s+$/, '');
    });
  return items.join('\n');
}

function block(context, node) {
  if (node.type === 'text') return node.data.replace(/\s+/g, ' ');
  if (node.type === 'comment') return '';
  const tag = (node.tagName || '').toLowerCase();
  if (BLOCKED.test(tag)) return '';
  switch (tag) {
    case 'h1':
    case 'h2':
    case 'h3':
    case 'h4':
    case 'h5':
    case 'h6': {
      const level = Math.min(Number(tag[1]) + context.headingShift, 6);
      const label = inline(context, node).replace(/\s+/g, ' ').trim();
      return label ? `\n\n${'#'.repeat(level)} ${label}\n\n` : '';
    }
    case 'p':
      return `\n\n${inline(context, node).replace(/\s+/g, ' ').trim()}\n\n`;
    case 'pre': {
      const code = context.$(node).text().replace(/\n+$/, '');
      if (!code.trim()) return '';
      const language = (node.attribs?.class || '').match(/(?:language|lang)-([\w+#-]+)/)?.[1] || '';
      return `\n\n\`\`\`${language}\n${code}\n\`\`\`\n\n`;
    }
    case 'blockquote':
      return `\n\n${context
        .$(node)
        .children()
        .toArray()
        .map((child) => block(context, child).trim())
        .filter(Boolean)
        .join('\n\n')
        .split('\n')
        .map((line) => (line ? `> ${line}` : '>'))
        .join('\n')}\n\n`;
    case 'ul':
    case 'ol':
      return `\n\n${list(context, node)}\n\n`;
    case 'table':
      return `\n\n${table(context, node)}\n\n`;
    case 'hr':
      return '\n\n---\n\n';
    case 'dl':
      return `\n\n${context
        .$(node)
        .children()
        .toArray()
        .map((child) => {
          const name = (child.tagName || '').toLowerCase();
          if (name === 'dt') {
            const label = inline(context, child).replace(/\s+/g, ' ').trim();
            return label ? `\n**${label}**\n` : '';
          }
          if (name !== 'dd') return '';
          // dd 里常有段落、嵌套列表和代码块，按块处理，避免压成一行。
          const body = context
            .$(child)
            .contents()
            .toArray()
            .map((part) => block(context, part))
            .join('')
            .trim();
          return body ? `\n${body}\n` : '';
        })
        .join('\n')}\n\n`;
    case 'details': {
      const summary = context.$(node).children('summary').first();
      const label = summary.text().replace(/\s+/g, ' ').trim();
      const rest = context
        .$(node)
        .children()
        .not('summary')
        .toArray()
        .map((child) => block(context, child).trim())
        .filter(Boolean)
        .join('\n\n');
      return `\n\n**${label || '展开'}**\n\n${rest}\n\n`;
    }
    case 'figcaption':
      return `\n\n*${inline(context, node).replace(/\s+/g, ' ').trim()}*\n\n`;
    default:
      // 行内元素（code、span、strong…）在块级遍历里也要保留标记，不能被压成纯文本。
      if (INLINE.test(tag)) return text(context, node);
      return (
        '\n' +
        context
          .$(node)
          .contents()
          .toArray()
          .map((child) => block(context, child))
          .join('') +
        '\n'
      );
  }
}

const dropEmptyHeadings = (text) => {
  // 去掉被清空的小节标题（例如只剩空壳的「浏览器兼容性」），避免目录里出现空条目。
  const lines = text.split('\n');
  const kept = [];
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (/^#{2,6} /.test(line)) {
      let next = i + 1;
      while (next < lines.length && lines[next].trim() === '') next += 1;
      if (next >= lines.length || /^#{2,6} /.test(lines[next])) continue;
    }
    kept.push(line);
  }
  return kept.join('\n');
};

const tidy = (markdown) =>
  dropEmptyHeadings(markdown)
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+$/gm, '')
    .replace(/\[([^\]]*)\]\(\)/g, '$1')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/^(?:\s*---\s*\n)+/, '')
    .replace(/(?:\n\s*---\s*)+$/, '')
    .replace(/\n+$/, '')
    .replace(/^\s*[-*]\s*$/gm, '')
    .replace(/\n{2,}(?=```)/g, '\n\n')
    .trim();

/**
 * 上游页面的标题起点各不相同（有的从 h2 起、有的从 h3 起）。
 * 页面自身已经有 h1，正文最浅的标题统一提到 ## ，避免层级跳级。
 */
function normalizeHeadings(markdown) {
  const lines = markdown.split('\n');
  const levels = [];
  let fenced = false;
  for (const line of lines) {
    if (line.startsWith('```')) { fenced = !fenced; continue; }
    if (fenced) continue;
    const match = /^(#{1,6}) /.exec(line);
    if (match) levels.push(match[1].length);
  }
  if (!levels.length) return markdown;
  const shallowest = Math.min(...levels);
  if (shallowest <= 2) return markdown;
  const shift = 2 - shallowest;
  fenced = false;
  return lines.map((line) => {
    if (line.startsWith('```')) { fenced = !fenced; return line; }
    if (fenced) return line;
    const match = /^(#{1,6}) /.exec(line);
    if (!match) return line;
    const level = Math.min(6, Math.max(1, match[1].length + shift));
    return '#'.repeat(level) + line.slice(match[1].length);
  }).join('\n');
}

/**
 * 把上游页面正文转成 Markdown。content 为主正文选择器，strip 为站内导航/脚注等噪声。
 * headingShift 用来把页面 h1 降级，章节标题统一由 frontmatter 提供。
 */
export function extract(html, { content, strip = [], baseUrl, headingShift = 1 }) {
  const $ = load(html);
  $(strip.join(',')).remove();
  const scope = $(content).first();
  if (!scope.length) throw new Error(`找不到正文容器：${content}`);
  const context = { $, base: baseUrl, headingShift };
  const markdown = normalizeHeadings(tidy(block(context, scope.get(0))));
  return { markdown, title: scope.find('h1').first().text().replace(/\s+/g, ' ').trim() };
}

/* ------------------------------------------------------------------ 输出文件 */

const yamlValue = (value) =>
  typeof value === 'number' || typeof value === 'boolean' ? String(value) : `"${String(value).replace(/"/g, '\\"')}"`;

export function frontmatter(meta) {
  const lines = ['---'];
  const walk = (object, indent) => {
    for (const [key, value] of Object.entries(object)) {
      if (value === undefined || value === null) continue;
      if (typeof value === 'object' && !Array.isArray(value)) {
        lines.push(`${indent}${key}:`);
        walk(value, indent + '  ');
      } else if (Array.isArray(value)) {
        lines.push(`${indent}${key}:`);
        for (const item of value) lines.push(`${indent}  - ${yamlValue(item)}`);
      } else {
        lines.push(`${indent}${key}: ${yamlValue(value)}`);
      }
    }
  };
  walk(meta, '');
  lines.push('---', '');
  return lines.join('\n');
}

export function writeLesson(courseId, chapter, markdown) {
  const file = resolve(OUT, courseId, chapter.file);
  const changed = writeIfChanged(file, frontmatter(chapter.meta) + markdown + '\n');
  return { file, changed };
}

export function writeJson(file, data) {
  return writeIfChanged(file, JSON.stringify(data, null, 2) + '\n');
}

export function licenseFile(source) {
  const file = resolve(LICENSES, `${source.id}.txt`);
  return {
    file,
    write(fullText) {
      const header = [
        `# ${source.license} · ${source.name}`,
        '',
        `上游：${source.name}`,
        `主页：${source.home}`,
        `许可证：${source.license}`,
        `许可说明：${source.licenseUrl}`,
        ...(source.licenseText?.url ? [`条款全文：${source.licenseText.url}`] : []),
        `署名要求：${source.attribution}`,
        `适用内容：${source.scope}`,
        `导入时间：${new Date().toISOString().slice(0, 10)}`,
        '',
        '本文件随导入正文一起保存，仓库根目录的 MIT License 不覆盖这些内容。',
        '',
        '---',
        '',
      ].join('\n');
      // 条款原文里的行尾空格对阅读无意义，落盘时统一去掉，避免 diff 噪声。
      const body = fullText ? fullText.trim().replace(/[ \t]+$/gm, '') + '\n' : '许可证全文未能自动抓取，请访问上方链接查看。\n';
      writeIfChanged(file, header + body);
    },
  };
}

export function listCourses() {
  if (!existsSync(OUT)) return [];
  return readdirSync(OUT, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith('_') && !entry.name.startsWith('.'))
    .map((entry) => entry.name)
    .sort();
}
