import { readdirSync, readFileSync } from "node:fs";
import { resolve, relative, sep } from "node:path";
import { load } from "cheerio";
const groups = [
  ["algorithm-competition", "算法竞赛教程", "算法基础"],
  ["data-structures", "数据结构", "算法基础"],
  ["frontend", "前端开发", "Web 开发"],
  ["fullstack", "全栈开发", "Web 开发"],
];
const root = resolve("../articles");
export const courses = groups.map(([id, name, topic]) => {
  const dir = resolve(root, id);
  const chapters = readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter(
      (e) =>
        e.isFile() &&
        e.name.endsWith(".html") &&
        !["index.html", "book.html"].includes(e.name),
    )
    .map((e) => {
      const file = resolve(e.parentPath, e.name),
        $ = load(readFileSync(file, "utf8"));
      const title =
        $("h1").first().text().trim() || $("title").text().split("·")[0].trim();
      return {
        title,
        href:
          "/articles/" +
          relative(root, file).split(sep).map(encodeURIComponent).join("/"),
      };
    })
    .sort((a, b) => a.href.localeCompare(b.href, "zh-CN", { numeric: true }));
  return {
    id,
    name,
    topic,
    type: "教程",
    href: `/articles/${id}/index.html`,
    chapters,
  };
});
export const practice = [
  { name: "算法训练场", href: "/problems/algorithm/index.html" },
  { name: "蓝桥杯历年真题", href: "/problems/lanqiao/index.html" },
  { name: "计算机挑战赛题库", href: "/problems/contest/index.html" },
];
