import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { load } from 'cheerio';
import { courses } from './articles';

// Short topic labels replace the introductions on the two chapter shelves.
const topics: Record<string, string[]> = {
  'algorithm-competition': [
    '复杂度、枚举、贪心与分治',
    '深度优先、广度优先与剪枝',
    '比较排序、计数排序与稳定性',
    '模式匹配、字典树与自动机',
    '数论、组合数学与博弈',
    '线性、区间与树形 DP',
    '并查集、树状数组与线段树',
    '最短路、生成树与网络流',
    '向量、凸包与旋转卡壳',
    '分块、莫队与 CDQ 分治',
  ],
  'data-structures': [
    '复杂度、逻辑结构与抽象数据类型',
    '单链表、双向链表与循环链表',
    '括号匹配、表达式求值与递归',
    '先进先出与循环队列',
    'vector、list、set 与 map',
    '模式匹配与矩阵压缩',
    '二叉树遍历与哈夫曼编码',
    '邻接表、图遍历与最短路径',
    '二分查找、平衡树与哈希表',
    '排序过程、复杂度与稳定性',
    '哈希、动态规划与贪心',
    '参考资料与相关链接',
  ],
};

// The original table of contents defines the pedagogical order, not file names.
export const guides = courses.map(({ id, name, href }) => {
  const dir = resolve('../articles', id);
  const $ = load(readFileSync(resolve(dir, 'index.html'), 'utf8'));
  let number = 0;
  const groups = $('.idx-list, .container > .section')
    .toArray()
    .map((section) => ({
      name: $(section).find('.section-title').clone().children().remove().end().text().trim() || '章节目录',
      items: $(section)
        .find('a.idx-row, a.file-card, a.card')
        .toArray()
        .map((a) => {
          const file = $(a).attr('href')!;
          const title = $(a)
            .find('h3, .file-name, .card-title')
            .text()
            .trim()
            .replace(/^第\d+章\s*/, '')
            .replace(/^\d+(?:\.\d+)+\s*/, '')
            .replace(/[（(]\d+(?:\.\d+)+(?:-\d+(?:\.\d+)+)?[)）]/g, '')
            .trim();
          const count = $(a).find('.idx-side .tag').text().split(' · ')[0];
          const summary =
            topics[id]?.[number] ?? $(a).find('.file-desc, .card-desc').text().trim().split('。')[0];
          return { file, href: `/articles/${id}/${file}`, title, summary, count, number: ++number };
        }),
    }));
  const chapters = groups.flatMap((group) => group.items);
  const resources = $('.side-decor a[href^="https:"]')
    .toArray()
    .map((a) => ({
      name: $(a).text().trim(),
      href: $(a).attr('href')!,
    }));
  const source = $('.sf-brand p').length
    ? '整理自 dotcpp 教程（C 语言中文网）'
    : `zyyc-0336 · ${$('.ai-credit')
        .text()
        .trim()
        .replace(/\s{2,}/g, ' · ')}`;
  return { id, name, href, chapters, groups, resources, source };
});
