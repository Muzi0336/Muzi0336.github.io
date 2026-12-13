import { resolve } from "node:path";
import { existsSync, cpSync, mkdirSync, renameSync, readFileSync, writeFileSync, readdirSync } from "node:fs";
import ts from "typescript";
import pack from "../../.github/scripts/package-site.cjs";

const source = resolve("../.cache/web-compat");
const out = resolve("../.cache/web-site");
pack.packageSite({ output: source });
// Astro file format emits /course.html for /course. Preserve public /course/index.html URLs.
for (const path of readdirSync(out, { recursive: true })) {
  if (!path.endsWith(".html")) continue;
  const dir = path.slice(0, -5);
  if (!existsSync(resolve(source, dir, "index.html"))) continue;
  mkdirSync(resolve(out, dir), { recursive: true });
  renameSync(resolve(out, path), resolve(out, dir, "index.html"));
}
// The generator owns new routes; the public allowlist supplies only missing legacy resources.
cpSync(source, out, { recursive: true, force: false, errorOnExist: false });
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
