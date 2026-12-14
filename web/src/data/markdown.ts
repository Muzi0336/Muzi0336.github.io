import DOMPurify from 'dompurify';
import { marked } from 'marked';

export function renderMarkdown(source: string) {
  const parsed = marked.parse(source, {
    async: false,
    breaks: true,
    gfm: true,
  });
  if (typeof parsed !== 'string') return '';
  return DOMPurify.sanitize(parsed, {
    ALLOWED_TAGS: [
      'a',
      'blockquote',
      'br',
      'code',
      'del',
      'em',
      'h1',
      'h2',
      'h3',
      'h4',
      'hr',
      'li',
      'ol',
      'p',
      'pre',
      'strong',
      'sub',
      'sup',
      'table',
      'tbody',
      'td',
      'th',
      'thead',
      'tr',
      'ul',
    ],
    ALLOWED_ATTR: ['align', 'colspan', 'href', 'rowspan', 'start', 'title'],
    ALLOW_DATA_ATTR: false,
  });
}

export function markdownToText(source: string) {
  if (typeof DOMParser === 'undefined') return source;
  const parsed = new DOMParser().parseFromString(renderMarkdown(source), 'text/html');
  return parsed.body.textContent?.replace(/\s+/g, ' ').trim() || source;
}
