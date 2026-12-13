import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { load } from 'cheerio';

// Keep examples, whitespace in code blocks and inline scripts byte-for-byte. Some
// lessons omit <body>, so use the first content node rather than splitting on tags.
export function standalone(path: string) {
  const html = readFileSync(resolve('..', path), 'utf8');
  const $ = load(html, { sourceCodeLocationInfo: true });
  const body = $('body');
  const footer = body.children('footer.site-foot, footer.portal-footer');
  const first = body.children().not('.topbar').first()[0].sourceCodeLocation!;
  const end = body[0].sourceCodeLocation?.endTag?.startOffset ?? html.lastIndexOf('</body>');
  // A few teaching examples have implicit closing tags. Close those wrappers
  // before inserting the chapter switcher so they cannot swallow the footer.
  const closing = $('script[src$="/js/site.js"]')
    .parentsUntil('body')
    .toArray()
    .filter((node) => !node.sourceCodeLocation?.endTag)
    .map((node) => `</${node.tagName}>`)
    .join('');
  const foot = footer[0]?.sourceCodeLocation;
  const summary = footer.find('.sf-bottom span, .portal-footer-bottom span').last();
  const credit = footer.length
    ? {
        description: footer.find('p').text().trim(),
        links: footer
          .find('nav a')
          .toArray()
          .map((a) => [$(a).text().trim(), $(a).attr('href')!]),
        bottom: summary.text().trim(),
        id: summary.attr('id'),
      }
    : undefined;
  const head = $('head')
    .children()
    .not(
      'title, meta[charset], meta[name="viewport"], meta[name="theme-color"], link[href*="/css/fonts.css"], link[href$="/css/site.css"], link[href$="/css/portal.css"]',
    );
  return {
    $,
    credit,
    head,
    title: $('title')
      .first()
      .text()
      .split(/[｜·]\s*朝云暮辞/)[0]
      .trim(),
    contentWithout(selector: string) {
      let start = first.startOffset;
      let result = '';
      for (const node of $(selector).toArray()) {
        const range = node.sourceCodeLocation!;
        if (range.startOffset < start) continue;
        result += html.slice(start, range.startOffset);
        start = range.endOffset;
      }
      return result + html.slice(start, foot?.startOffset ?? (end < 0 ? html.length : end)) + closing;
    },
    after: foot ? html.slice(foot.endOffset, end) : '',
  };
}
