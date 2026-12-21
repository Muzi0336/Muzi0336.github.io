import { resolve } from "node:path";
import { existsSync, cpSync, mkdirSync, renameSync, readFileSync, writeFileSync, readdirSync } from "node:fs";
import ts from "typescript";
import pack from "../../.github/scripts/package-site.cjs";

const source = resolve("../.cache/web-compat");
const out = resolve("../.cache/web-site");
pack.packageSite({ output: source });
// Astro file format emits /course.html for /course. Preserve public /course/index.html URLs.
// New generated directories that do not have a legacy index.html source still opt in here.
// 上游教程的目录页来自 articles/upstream/catalog.json，新增课程时自动纳入，无需手改。
const catalogPath = resolve("../articles/upstream/catalog.json");
const upstreamCourses = existsSync(catalogPath)
  ? JSON.parse(readFileSync(catalogPath, "utf8")).courses.map((course) => course.id)
  : [];
const generatedDirectories = new Set([
  'tutorials',
  ...upstreamCourses.map((id) => `tutorials/${id}`),
  // 学院蓝桥课程（Astro 新页，无旧版 index.html 源文件）与其知识点页。
  'articles/bluebridge-course',
  'articles/bluebridge-course/topic',
]);
for (const path of readdirSync(out, { recursive: true })) {
  if (!path.endsWith(".html")) continue;
  const dir = path.slice(0, -5);
  if (!generatedDirectories.has(dir.replaceAll('\\', '/')) && !existsSync(resolve(source, dir, "index.html"))) continue;
  // A second pass over the same artifact would move the legacy copy on top of the
  // generated page; whatever is already at dir/index.html wins.
  if (existsSync(resolve(out, dir, "index.html"))) continue;
  mkdirSync(resolve(out, dir), { recursive: true });
  renameSync(resolve(out, path), resolve(out, dir, "index.html"));
}
// The generator owns new routes; the public allowlist supplies only missing legacy resources.
cpSync(source, out, { recursive: true, force: false, errorOnExist: false });
// 上游教程的图片不在 git 追踪清单里，单独同步，保证 /articles/upstream/_media/… 可访问。
const upstreamMedia = resolve('../articles/upstream/_media');
if (existsSync(upstreamMedia)) {
  cpSync(upstreamMedia, resolve(out, 'articles/upstream/_media'), { recursive: true, force: true });
}
// 蓝桥单题分片由 build_units.py 生成；提交前同样不在 git 清单里，单独同步。
const lessonUnits = resolve('../problems/lanqiao/data/q');
if (existsSync(lessonUnits)) {
  cpSync(lessonUnits, resolve(out, 'problems/lanqiao/data/q'), { recursive: true, force: true });
}
// 分点评测分片（data/judge/<id>.js + catalog.js），阶段3起供练习台懒加载。
const judgeUnits = resolve('../problems/lanqiao/data/judge');
if (existsSync(judgeUnits)) {
  cpSync(judgeUnits, resolve(out, 'problems/lanqiao/data/judge'), { recursive: true, force: true });
}
// 结果填空参考答案分片（data/answers/<id>.js + catalog.js），阶段5c起供练习台懒加载。
const answerUnits = resolve('../problems/lanqiao/data/answers');
if (existsSync(answerUnits)) {
  cpSync(answerUnits, resolve(out, 'problems/lanqiao/data/answers'), { recursive: true, force: true });
}
const runtimePath = resolve(out, 'assets/records/study-store.js');
mkdirSync(resolve(out, 'assets/records'), { recursive: true });
writeFileSync(runtimePath, ts.transpileModule(readFileSync('src/records/runtime.ts', 'utf8'), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None },
}).outputText);
// Inject before any legacy script without editing the live source or changing
// its script execution order, query parameters, anchors, or public URLs.
function attachRuntime(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = resolve(directory, entry.name);
    if (entry.isDirectory()) attachRuntime(path);
    else if (entry.name.endsWith('.html')) {
      const html = readFileSync(path, 'utf8');
      // Re-running on an existing artifact must not stack a second copy.
      if (html.includes('src="/assets/records/study-store.js"')) continue;
      if (/<head\b[^>]*>/i.test(html)) writeFileSync(path, html.replace(/<head\b[^>]*>/i, '$&<script src="/assets/records/study-store.js"></script>'));
    }
  }
}
attachRuntime(out);
// Only requested by the first Python run. Never install the runtime in the site shell.
const py = resolve(out, 'assets/python-0.27.7');
mkdirSync(py,{recursive:true});
for (const name of ['pyodide.js','pyodide.asm.js','pyodide.asm.wasm','python_stdlib.zip','pyodide-lock.json'])
  cpSync(resolve('node_modules/pyodide',name),resolve(py,name));
