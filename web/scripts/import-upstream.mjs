#!/usr/bin/env node
// 上游教程导入入口。用法：
//   node scripts/import-upstream.mjs            全部课程
//   node scripts/import-upstream.mjs html css   只跑指定课程
//   node scripts/import-upstream.mjs --force    忽略 .cache 快照重新抓取
// 生成 articles/upstream/<课程>/*.md、各课 index.json、_licenses/*.txt 与 catalog.json。
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { load } from 'cheerio';
import {
  OUT,
  extract,
  licenseFile,
  snapshot,
  writeJson,
  writeLesson,
} from './upstream/lib.mjs';
import mdn from './upstream/mdn.mjs';
import python from './upstream/python.mjs';
import cppreference from './upstream/cppreference.mjs';
import dotnet from './upstream/dotnet.mjs';
import { localizeImages } from './upstream/media.mjs';

// Java 官方教程未发现开放转载许可，只保留外链，不进入全文导入链路。
const externalOnly = [
  {
    id: 'java',
    name: 'Java 语言',
    topic: '后端与脚本',
    summary: '暂时只外链官方教程，等选定明确许可的开源教材后再全文导入。',
    mode: 'external-link',
    language: 'en',
    href: 'https://dev.java/learn/',
    upstream: {
      id: 'dev-java',
      name: 'dev.java（Oracle）',
      home: 'https://dev.java/learn/',
      license: '未发现开放转载许可',
      licenseUrl: 'https://dev.java/learn/',
      attribution: 'Oracle 版权，页面未标注可再分发许可',
      scope: '仅外链，不复制正文',
      copyrightUrl: 'https://dev.java/learn/',
    },
    chapters: [],
    note: '该上游未提供开放许可，按规则只做外链索引，仓库不保存其正文。',
  },
];

const courses = [...mdn, ...python, ...cppreference, ...dotnet];
const args = process.argv.slice(2);
const force = args.includes('--force');
const selected = args.filter((arg) => !arg.startsWith('--'));

const date = (value) => (value ? new Date(value).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10));
// 图片清单跨课程汇总，最后写入 _media/manifest.json。
const mediaImages = [];
const stamp = (value) => (value ? new Date(value).toISOString() : new Date().toISOString());
// licenseText 只是抓取配置，不进站点数据。
const publicUpstream = ({ licenseText, ...rest }) => rest;

async function licenseText(source) {
  const spec = source.licenseText;
  if (!spec) return '';
  try {
    const page = await snapshot(spec.url, { key: `license-${source.id}`, force });
    if (spec.kind === 'text') return page.html;
    const $ = load(page.html);
    $(spec.selector || 'body')
      .find('script, style, nav, header, footer')
      .remove();
    return $(spec.selector || 'body')
      .text()
      .replace(/\r\n?/g, '\n')
      .replace(/[ \t]+/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  } catch (error) {
    console.warn(`  许可全文抓取失败：${spec.url} · ${error.message}`);
    return '';
  }
}

async function importCourse(course) {
  const { upstream } = course;
  console.log(`\n▶ ${course.id} · ${course.name}（${upstream.name}）`);
  licenseFile(upstream).write(await licenseText(upstream));

  const chapters = [];
  for (const [index, chapter] of course.chapters.entries()) {
    const order = index + 1;
    const file = `${String(order).padStart(2, '0')}-${chapter.slug}.md`;
    let picked;
    let extracted;
    for (const candidate of chapter.urls) {
      try {
        const page = await snapshot(candidate.url, { key: `${course.id}-${chapter.slug}-${candidate.lang}`, force });
        const result = extract(page.html, {
          content: course.content,
          strip: course.strip,
          baseUrl: page.finalUrl,
          headingShift: course.headingShift ?? 1,
        });
        // 选择器失效时会抽到空壳页面，这类结果宁可失败也不写进仓库。
        if (result.markdown.length < 200) {
          throw new Error(`正文过短（${result.markdown.length} 字符），正文选择器可能已失效`);
        }
        picked = { ...candidate, page };
        extracted = result;
        break;
      } catch (error) {
        console.warn(`  ${chapter.slug} · ${candidate.lang} 抓取失败：${error.message}`);
      }
    }
    if (!picked || !extracted) {
      console.error(`  ✗ ${chapter.title} 没有可用的上游页面，跳过（不覆盖已有文件）`);
      continue;
    }
    const { markdown, title } = extracted;
    // 图片落盘到 articles/upstream/_media/，正文只留站内路径。
    const media = await localizeImages({
      markdown,
      root: OUT,
      courseId: course.id,
      slug: chapter.slug,
      allowHosts: course.assetHosts || [],
      license: upstream.license,
      attribution: upstream.attribution,
    });
    mediaImages.push(...media.images);
    const meta = {
      title: chapter.title || title,
      track: course.id,
      order,
      lang: picked.lang,
      source: {
        name: upstream.name,
        url: picked.page.finalUrl,
        revision: `page@${date(picked.page.lastModified)}`,
        license: upstream.license,
        attribution: upstream.attribution,
        modified: true,
        fetchedAt: stamp(picked.page.fetchedAt),
      },
    };
    writeLesson(course.id, { file, meta }, media.markdown);
    const words = media.markdown.length;
    const pictures = media.images.length ? ` · ${media.images.length} 张图片` : '';
    console.log(`  ✓ ${file} · ${picked.lang} · ${words} 字符${pictures}`);
    chapters.push({
      slug: chapter.slug,
      title: meta.title,
      file,
      order,
      lang: picked.lang,
      // 章节页路由由 Astro 的 [slug] 参数决定，和文件名前缀无关。
      href: `/tutorials/${course.id}/${chapter.slug}.html`,
      summary: media.markdown.replace(/[#>*`[\]()!]/g, '').replace(/\s+/g, ' ').trim().slice(0, 96),
      source: meta.source,
    });
  }

  const index = {
    id: course.id,
    name: course.name,
    topic: course.topic,
    summary: course.summary,
    mode: course.mode,
    language: course.language,
    href: `/tutorials/${course.id}/index.html`,
    upstream: publicUpstream(upstream),
    chapters,
  };
  writeJson(resolve(OUT, course.id, 'index.json'), index);
  console.log(`  目录：${chapters.length} 篇`);
  return index;
}

const built = [];
for (const course of courses) {
  if (selected.length && !selected.includes(course.id)) continue;
  built.push(await importCourse(course));
}

// 只跑部分课程时，保留 catalog 里其他课程的既有条目，避免局部运行把目录删空。
const catalogPath = resolve(OUT, 'catalog.json');
const previous = selected.length && existsSync(catalogPath) ? JSON.parse(readFileSync(catalogPath, 'utf8')) : null;
const compact = (course) => ({
  id: course.id,
  name: course.name,
  topic: course.topic,
  summary: course.summary,
  mode: course.mode,
  language: course.language,
  href: course.href,
  upstream: publicUpstream(course.upstream),
  chapterCount: course.chapters.length,
  chapters: course.chapters.map(({ slug, title, file, order, lang, href, source }) => ({
    slug,
    title,
    file,
    order,
    lang,
    href,
    source,
  })),
  ...(course.note ? { note: course.note } : {}),
});
const merged = new Map((previous?.courses ?? []).map((course) => [course.id, course]));
for (const course of [...built, ...externalOnly]) merged.set(course.id, compact(course));

// 图片清单：局部运行时保留其它课程既有条目，避免把别课的图片记录删掉。
const manifestPath = resolve(OUT, '_media', 'manifest.json');
const previousImages = selected.length && existsSync(manifestPath)
  ? JSON.parse(readFileSync(manifestPath, 'utf8')).images ?? []
  : [];
const keptImages = previousImages.filter((image) => !selected.includes(image.course));
writeJson(manifestPath, {
  generatedAt: new Date().toISOString().slice(0, 10),
  notice: '图片版权随上游文档，按各来源许可证分发；本仓库 MIT License 不覆盖这些图片。',
  images: [...keptImages, ...mediaImages],
});

const catalog = {
  generatedAt: new Date().toISOString().slice(0, 10),
  notice: '正文来自上游公开文档，按各自许可证分发；本仓库 MIT License 不覆盖这些内容。',
  courses: [...merged.values()],
};
writeJson(resolve(OUT, 'catalog.json'), catalog);
console.log(
  `\n完成：${catalog.courses.length} 门课，${catalog.courses.reduce((sum, course) => sum + course.chapterCount, 0)} 篇正文`,
);
