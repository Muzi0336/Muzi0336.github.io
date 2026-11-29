'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
test('every published content page resolves the shared warm theme after its existing styles', () => {
  const pages = execFileSync('git', ['ls-files', '-z', '*.html'], { cwd: root }).toString().split('\0').filter(Boolean);
  for (const page of pages) {
    const source = fs.readFileSync(path.join(root, page), 'utf8');
    if (/http-equiv=["']refresh/i.test(source)) continue;
    const theme = source.match(/<link[^>]+href="([^"]*warm-theme\.css)"[^>]*>/);
    assert.ok(theme, page + ' must load the warm theme');
    assert.ok(fs.existsSync(path.resolve(root, path.dirname(page), theme[1])), page + ' has a broken theme path');
    const styles = Array.from(source.matchAll(/<link[^>]+rel="stylesheet"[^>]*>/g));
    assert.ok(styles.at(-1)[0].includes('warm-theme.css'), page + ' overrides the shared theme');
  }
});
