import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { marked } from 'marked';

export type UpstreamSource = {
  id: string;
  name: string;
  home: string;
  license: string;
  licenseUrl: string;
  attribution: string;
  scope: string;
  copyrightUrl: string;
};

export type UpstreamChapter = {
  slug: string;
  title: string;
  file: string;
  order: number;
  lang: string;
  href: string;
  source: { name: string; url: string; revision: string; license: string; attribution: string; modified: boolean; fetchedAt: string };
};

export type UpstreamCourse = {
  id: string;
  name: string;
  topic: string;
  summary: string;
  mode: 'full-text' | 'external-link';
  language: string;
  href: string;
  upstream: UpstreamSource;
  chapterCount: number;
  chapters: UpstreamChapter[];
  note?: string;
};

export type LessonMeta = {
  title: string;
  track: string;
  order: number;
  lang: string;
  source: UpstreamChapter['source'];
};

const root = resolve('..', 'articles', 'upstream');
const catalogPath = resolve(root, 'catalog.json');
const catalog = JSON.parse(readFileSync(catalogPath, 'utf8')) as { generatedAt: string; notice: string; courses: UpstreamCourse[] };

// 每门课允许的原文域名；写错域名（例如又指回 w3ccoo）会让构建直接失败。
const hosts: Record<string, string> = {
  html: 'developer.mozilla.org',
  css: 'developer.mozilla.org',
  javascript: 'developer.mozilla.org',
  python: 'docs.python.org',
  c: 'en.cppreference.com',
  cpp: 'en.cppreference.com',
  csharp: 'learn.microsoft.com',
  java: 'dev.java',
};

for (const course of catalog.courses) {
  const upstream = course.upstream;
  if (!upstream?.license || !upstream.licenseUrl || !upstream.attribution) {
    throw new Error(`课程 ${course.id} 缺少许可证或署名信息`);
  }
  if (course.mode === 'full-text' && course.chapterCount !== course.chapters.length) {
    throw new Error(`课程 ${course.id} 章节数与目录不一致`);
  }
  const host = hosts[course.id];
  if (!host) throw new Error(`课程 ${course.id} 未登记来源域名`);
  for (const chapter of course.chapters) {
    const url = new URL(chapter.source.url);
    if (url.hostname !== host) throw new Error(`课程 ${course.id} 的章节来源域名不符：${chapter.source.url}`);
    if (chapter.source.license !== upstream.license) throw new Error(`章节 ${chapter.slug} 的许可证与课程不一致`);
  }
}

export const upstreamCatalogGeneratedAt = catalog.generatedAt;
export const upstreamNotice = catalog.notice;
export const upstreamCourses = catalog.courses.filter((course) => course.mode === 'full-text');
export const upstreamExternal = catalog.courses.filter((course) => course.mode === 'external-link');
export const upstreamCourseCount = upstreamCourses.length;
export const upstreamChapterCount = upstreamCourses.reduce((sum, course) => sum + course.chapterCount, 0);
export const upstreamLanguages = [...new Set(upstreamCourses.flatMap((course) => course.chapters.map((chapter) => chapter.lang)))];

const languageNames: Record<string, string> = {
  'zh-CN': '中文',
  en: '英文',
  'en-US': '英文',
  'en-us': '英文',
};
export const languageName = (code: string) => languageNames[code] ?? code;

/** 极简 frontmatter 解析：只处理导入器写出的 key / 两空格嵌套 / 引号字符串。 */
export function splitFrontmatter(raw: string) {
  const match = raw.match(/^---\n([\s\S]*?)\n---\n?/);
  if (!match) throw new Error('文章缺少 frontmatter');
  const data: Record<string, unknown> = {};
  let current = data;
  for (const line of match[1].split('\n')) {
    const nested = line.match(/^  ([a-zA-Z]+):\s*(.*)$/);
    if (nested) {
      const [, key, value] = nested;
      current[key] = parseValue(value);
      continue;
    }
    const top = line.match(/^([a-zA-Z]+):\s*(.*)$/);
    if (!top) continue;
    const [, key, value] = top;
    if (value === '') {
      current = {};
      data[key] = current;
    } else {
      data[key] = parseValue(value);
    }
  }
  return { data: data as unknown as LessonMeta, body: raw.slice(match[0].length) };
}

function parseValue(value: string): unknown {
  const text = value.trim();
  if (text === 'true') return true;
  if (text === 'false') return false;
  if (/^\d+$/.test(text)) return Number(text);
  if (text.startsWith('"') && text.endsWith('"')) return text.slice(1, -1).replace(/\\"/g, '"');
  return text;
}

export function courseById(id: string) {
  const course = catalog.courses.find((item) => item.id === id);
  if (!course) throw new Error(`未知课程：${id}`);
  return course;
}

/** 读取并渲染一篇章节；正文用 marked 转成 HTML，站点样式复用 .course-body。 */
export function loadLesson(courseId: string, slug: string) {
  const course = courseById(courseId);
  const index = course.chapters.findIndex((chapter) => chapter.slug === slug);
  if (index < 0) throw new Error(`未知章节：${courseId}/${slug}`);
  const chapter = course.chapters[index];
  const { data, body } = splitFrontmatter(readFileSync(resolve(root, courseId, chapter.file), 'utf8'));
  if (data.track !== courseId) throw new Error(`${chapter.file} 的 track 与目录不一致`);
  if (data.source?.license !== course.upstream.license) throw new Error(`${chapter.file} 的许可证与课程不一致`);
  const html = (marked.parse(body, { async: false, gfm: true, breaks: false }) as string)
    // 上游文档的语法表在窄屏会挤成逐字折行，包一层横向滚动容器，保留可读列宽。
    .replaceAll('<table>', '<div class="table-scroll"><table>')
    .replaceAll('</table>', '</table></div>');
  return {
    course,
    chapter,
    meta: data as LessonMeta,
    html,
    previous: index > 0 ? course.chapters[index - 1] : null,
    next: index + 1 < course.chapters.length ? course.chapters[index + 1] : null,
  };
}

export function lessons(course: UpstreamCourse) {
  return course.chapters.map((chapter) => ({ params: { course: course.id, slug: chapter.slug }, props: { chapter } }));
}
