// 蓝桥题面沿用全站轻量 Markdown 的输出约定（keepHtml/images/directives/tableLoose，
// 不把单个换行变成 <br>）。这里的实现来自 assets/content/markdown.js 的迁移副本，
// 供新版练习台独立渲染题面；旧静态页仍使用原文件，待旧层下线后一并移除。

export interface SiteMarkdownOptions {
  keepHtml?: boolean;
  images?: boolean;
  links?: boolean;
  lineBreaks?: boolean;
  directives?: boolean;
  tableLoose?: boolean;
  headings?: boolean;
  strike?: boolean;
}

const KEEP_RE = /<(\/?)(sup|sub|br|u|em|strong|i|b)\s*\/?>/gi;

export function escapeHtml(value: unknown) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function safeUrl(url: string) {
  return /^(?:https?:)?\/\//i.test(url) || /^[./#]/.test(url);
}

function inline(line: string, opt: SiteMarkdownOptions) {
  const keep: string[] = [];
  let s = String(line == null ? '' : line);
  if (opt.keepHtml) {
    s = s.replace(KEEP_RE, (m) => {
      keep.push(m);
      return '\u0001' + (keep.length - 1) + '\u0001';
    });
  }
  s = escapeHtml(s);

  const stash: string[] = [];
  s = s.replace(/`([^`\n]+)`/g, (_, code: string) => {
    stash.push('<code>' + code + '</code>');
    return '\u0002' + (stash.length - 1) + '\u0002';
  });

  if (opt.images) {
    s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_, alt: string, src: string) => {
      if (!safeUrl(src)) return alt;
      return '<img alt="' + alt + '" src="' + src + '" loading="lazy">';
    });
  }
  if (opt.links !== false) {
    s = s.replace(
      /\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g,
      '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>',
    );
  }
  s = s.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
  if (opt.strike !== false) s = s.replace(/~~([^~\n]+)~~/g, '<del>$1</del>');

  s = s.replace(/\u0001(\d+)\u0001/g, (_, i: string) => keep[Number(i)]);
  s = s.replace(/\u0002(\d+)\u0002/g, (_, i: string) => stash[Number(i)]);
  return s;
}

function splitRow(line: string) {
  let t = line.trim();
  if (t.charAt(0) === '|') t = t.slice(1);
  if (t.charAt(t.length - 1) === '|') t = t.slice(0, -1);
  const cells: string[] = [];
  let cur = '';
  let inCode = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t.charAt(i);
    if (ch === '`') inCode = !inCode;
    if (ch === '|' && !inCode) {
      cells.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  cells.push(cur.trim());
  return cells;
}

function isSeparator(line: string) {
  return /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(line);
}

function table(rows: string[], opt: SiteMarkdownOptions) {
  const head = splitRow(rows[0]);
  const body = rows.slice(1).filter((r) => !isSeparator(r));
  return (
    '<div class="md-table-wrap"><table><thead><tr>' +
    head.map((c) => '<th>' + inline(c, opt) + '</th>').join('') +
    '</tr></thead><tbody>' +
    body
      .map(
        (r) =>
          '<tr>' +
          splitRow(r)
            .map((c) => '<td>' + inline(c, opt) + '</td>')
            .join('') +
          '</tr>',
      )
      .join('') +
    '</tbody></table></div>'
  );
}

export function renderSiteMarkdown(text: string | null | undefined, opt: SiteMarkdownOptions = {}) {
  const lines = String(text == null ? '' : text)
    .replace(/\r\n?/g, '\n')
    .split('\n');
  const out: string[] = [];
  let para: string[] = [];
  let list: 'ul' | 'ol' | null = null;
  let code: string[] | null = null;

  function flushPara() {
    if (!para.length) return;
    const html = opt.lineBreaks
      ? para.map((line) => inline(line, opt)).join('<br>')
      : inline(para.join(' ').replace(/\s+/g, ' ').trim(), opt);
    if (html) out.push('<p>' + html + '</p>');
    para = [];
  }
  function closeList() {
    if (list) {
      out.push('</' + list + '>');
      list = null;
    }
  }
  function flushAll() {
    flushPara();
    closeList();
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    if (code) {
      if (/^\s*```/.test(line)) {
        out.push('<pre class="md-code"><code>' + escapeHtml(code.join('\n')) + '</code></pre>');
        code = null;
      } else {
        code.push(line);
      }
      continue;
    }
    if (/^\s*```/.test(line)) {
      flushAll();
      code = [];
      continue;
    }
    if (!line.trim()) {
      flushAll();
      continue;
    }
    if (opt.directives && /^\s*:::/.test(line)) {
      flushAll();
      continue;
    }

    const isTable = opt.tableLoose
      ? /^\s*\|/.test(line) && i + 1 < lines.length && /\|/.test(lines[i + 1])
      : line.indexOf('|') >= 0 && i + 1 < lines.length && isSeparator(lines[i + 1]);
    if (isTable) {
      flushAll();
      const rows = [line];
      let j = i + 1;
      while (j < lines.length && /\|/.test(lines[j]) && lines[j].trim()) {
        rows.push(lines[j]);
        j++;
      }
      out.push(table(rows, opt));
      i = j - 1;
      continue;
    }

    const heading = opt.headings && /^(#{1,6})\s+(.+)$/.exec(line);
    if (heading) {
      flushAll();
      out.push('<h4>' + inline(heading[2], opt) + '</h4>');
      continue;
    }
    if (/^\s*(?:---+|\*\*\*+)\s*$/.test(line)) {
      flushAll();
      out.push('<hr>');
      continue;
    }

    const ul = /^\s*[-*+]\s+(.+)$/.exec(line);
    if (ul) {
      flushPara();
      if (list && list !== 'ul') closeList();
      if (!list) {
        out.push('<ul>');
        list = 'ul';
      }
      out.push('<li>' + inline(ul[1], opt) + '</li>');
      continue;
    }

    const ol = /^\s*\d+[.)]\s+(.+)$/.exec(line);
    if (ol) {
      flushPara();
      if (list && list !== 'ol') closeList();
      if (!list) {
        out.push('<ol>');
        list = 'ol';
      }
      out.push('<li>' + inline(ol[1], opt) + '</li>');
      continue;
    }

    if (/^\s*>\s?/.test(line)) {
      flushAll();
      out.push('<blockquote>' + inline(line.replace(/^\s*>\s?/, ''), opt) + '</blockquote>');
      continue;
    }

    if (list) closeList();
    para.push(line);
  }

  if (code) out.push('<pre class="md-code"><code>' + escapeHtml(code.join('\n')) + '</code></pre>');
  flushAll();
  return out.join('\n');
}

// 题面/题解共用的轻量渲染选项，对应旧页 exam.js 的 LQ.md。
export function renderQuestionMarkdown(text: string | null | undefined) {
  return renderSiteMarkdown(text, {
    keepHtml: true,
    images: true,
    links: false,
    lineBreaks: false,
    directives: true,
    tableLoose: true,
    headings: false,
    strike: false,
  });
}
