import test from 'node:test';
import assert from 'node:assert/strict';
import { parseWandbox, pickCompiler, prepareSource } from '../src/data/wandbox.ts';

const list = [
  { name: 'gcc-head', version: '17.0.0 20261208 (experimental)', language: 'C++' },
  { name: 'gcc-13.2.0', version: '13.2.0', language: 'C++' },
  { name: 'gcc-12.3.0', version: '12.3.0', language: 'C++' },
  { name: 'gcc-head-c', version: '17.0.0 20261208 (experimental)', language: 'C' },
  { name: 'gcc-13.2.0-c', version: '13.2.0', language: 'C' },
  { name: 'openjdk-jdk-22+36', version: 'jdk-22+36', language: 'Java' },
  { name: 'openjdk-jdk-21+35', version: 'jdk-21+35', language: 'Java' },
  { name: 'mono-6.12.0.199', version: '6.12.0.199', language: 'C#' },
  { name: 'mono-5.20.1.34', version: '5.20.1.34', language: 'C#' },
  { name: 'dotnetcore-8.0.402', version: '8.0.402', language: 'C#' },
];

test('Wandbox picks the newest stable compiler for each supported language', () => {
  assert.equal(pickCompiler(list, 'cpp'), 'gcc-13.2.0');
  assert.equal(pickCompiler(list, 'c'), 'gcc-13.2.0-c');
  assert.equal(pickCompiler(list, 'java'), 'openjdk-jdk-22+36');
  assert.equal(pickCompiler(list, 'csharp'), 'mono-6.12.0.199');
  assert.equal(pickCompiler(list.filter((c) => c.language !== 'Java'), 'java'), undefined);
});

test('Java source is adapted to Wandbox prog.java without touching other languages', () => {
  assert.equal(
    prepareSource('java', 'public class Main { public static void main(String[] a) {} }'),
    'class Main { public static void main(String[] a) {} }',
  );
  assert.equal(prepareSource('java', 'class Main { }'), 'class Main { }');
  assert.equal(prepareSource('java', 'public class Helper { }'), 'public class Helper { }');
  assert.equal(prepareSource('cpp', 'public class Main {}'), 'public class Main {}');
});

test('Wandbox results map to output, compile errors, runtime errors and truncation', () => {
  assert.deepEqual(parseWandbox({ status: '0', program_output: 'ok\n', compiler_error: 'warning: unused' }), {
    output: 'ok\n',
    error: '',
  });
  assert.match(parseWandbox({ status: '1', compiler_error: 'prog.cc:1: error: bad' }).error, /prog.cc:1/);
  assert.match(parseWandbox({ status: '1', program_error: 'Exception in thread "main"' }).error, /Exception/);
  assert.match(parseWandbox({ status: '139' }).error, /状态码 139/);
  const cut = parseWandbox({ status: '0', program_output: 'x'.repeat(70000) });
  assert.equal(cut.output.length, 65536);
  assert.match(cut.error, /64 KiB/);
});
