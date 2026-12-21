import test from 'node:test';
import assert from 'node:assert/strict';
import { runJudge } from '../src/data/judge/engine.ts';

const config = () => ({
  problemId: '1882',
  kind: 'program',
  languages: ['cpp', 'c', 'java', 'python'],
  totalScore: 100,
  scoring: 'sum',
  timeLimitMs: 1000,
  memLimitMb: 128,
  checker: 'whitespace',
  version: 1,
  testCases: [
    { id: 'c1', input: 'in1', expected: '6', score: 20, visible: true, kind: 'sample', source: 'sample' },
    { id: 'c2', input: 'in2', expected: '1', score: 30, visible: false, kind: 'boundary', source: 'generated' },
    { id: 'c3', input: 'in3', expected: '6', score: 30, visible: false, kind: 'normal', source: 'generated' },
    { id: 'c4', input: 'in4', expected: '4', score: 20, visible: false, kind: 'normal', source: 'generated' },
  ],
});

const ok = (output, extra = {}) => ({ status: 'OK', output, error: '', timeMs: 5, ...extra });
const expectedFor = (input) => ({ in1: '6', in2: '1', in3: '6', in4: '4' })[input];

function mockRunner(handler) {
  const calls = [];
  const runner = async (req) => {
    calls.push(req);
    return handler(req);
  };
  return { runner, calls };
}

test('全 AC：满分 100、4 点 AC、engine=wandbox、元数据正确', async () => {
  const { runner, calls } = mockRunner((req) => ok(expectedFor(req.input)));
  const result = await runJudge(config(), 'int main(){}', 'cpp', {
    runner,
    idFactory: () => 'sub-fixed',
    now: () => 1000,
  });
  assert.equal(result.totalScore, 100);
  assert.equal(result.maxScore, 100);
  assert.equal(result.status, 'AC');
  assert.equal(result.cases.length, 4);
  assert.ok(result.cases.every((c) => c.status === 'AC' && c.score > 0));
  assert.equal(result.engine, 'wandbox');
  assert.equal(result.id, 'sub-fixed');
  assert.equal(result.submittedAt, 1000);
  assert.equal(result.configVersion, 1);
  assert.equal(calls.length, 4);
  assert.ok(calls.every((c) => c.timeLimitMs === 1000 && c.lang === 'cpp'));
});

test('部分 AC：过 c1/c3 得 50 分，onProgress 累计正确', async () => {
  const { runner } = mockRunner((req) => {
    const good = req.input === 'in1' || req.input === 'in3';
    return ok(good ? expectedFor(req.input) : '999');
  });
  const progress = [];
  const result = await runJudge(config(), 'code', 'cpp', {
    runner,
    onProgress: (e) => progress.push(e),
  });
  assert.equal(result.totalScore, 50);
  assert.equal(result.status, 'WA');
  assert.deepEqual(result.cases.map((c) => c.status), ['AC', 'WA', 'AC', 'WA']);
  assert.deepEqual(progress.map((e) => e.totalEarned), [20, 20, 50, 50]);
  assert.equal(progress[0].index, 0);
  assert.equal(progress[3].caseId, 'c4');
});

test('运行成功但输出不符判 WA 且该点 0 分', async () => {
  const { runner } = mockRunner(() => ok('wrong'));
  const result = await runJudge(config(), 'code', 'java', { runner });
  assert.equal(result.cases[0].status, 'WA');
  assert.equal(result.cases[0].score, 0);
  assert.equal(result.status, 'WA');
});

test('TLE 该点 0 分且不短路，后续用例继续执行', async () => {
  const { runner, calls } = mockRunner((req) =>
    req.input === 'in1'
      ? { status: 'TLE', output: '', error: 'timeout', timedOut: true }
      : ok(expectedFor(req.input)),
  );
  const result = await runJudge(config(), 'code', 'cpp', { runner });
  assert.equal(calls.length, 4);
  assert.equal(result.cases[0].status, 'TLE');
  assert.equal(result.cases[0].score, 0);
  assert.equal(result.totalScore, 80); // c2+c3+c4 = 30+30+20
  assert.equal(result.status, 'TLE');
});

test('RE 运行时错误分类且继续后续点', async () => {
  const { runner, calls } = mockRunner((req) =>
    req.input === 'in2' ? { status: 'RE', output: '', error: 'Segmentation fault' } : ok(expectedFor(req.input)),
  );
  const result = await runJudge(config(), 'code', 'c', { runner });
  assert.equal(calls.length, 4);
  assert.equal(result.cases[1].status, 'RE');
  assert.equal(result.cases[1].score, 0);
});

test('CE 编译错误：首个用例即短路，后续不执行，全部 CE 且 0 分，错误原文保留', async () => {
  const { runner, calls } = mockRunner(() => ({
    status: 'CE',
    output: '',
    error: 'prog.cpp:1: error: expected ;',
    compilerError: 'prog.cpp:1: error: expected ;',
  }));
  const result = await runJudge(config(), 'bad code', 'cpp', { runner });
  assert.equal(calls.length, 1);
  assert.equal(result.cases.length, 4);
  assert.ok(result.cases.every((c) => c.status === 'CE' && c.score === 0));
  assert.equal(result.totalScore, 0);
  assert.equal(result.status, 'CE');
  assert.match(result.compilerError ?? '', /error:/);
});

test('SE 引擎异常不短路（区别于 CE），后续点继续', async () => {
  const { runner, calls } = mockRunner((req) =>
    req.input === 'in1' ? { status: 'SE', output: '', error: 'network down' } : ok(expectedFor(req.input)),
  );
  const result = await runJudge(config(), 'code', 'python', { runner });
  assert.equal(calls.length, 4);
  assert.equal(result.cases[0].status, 'SE');
  assert.equal(result.engine, 'pyodide');
});

test('配置无效抛错', async () => {
  const { runner } = mockRunner(() => ok('6'));
  await assert.rejects(
    runJudge({ ...config(), testCases: [] }, 'code', 'cpp', { runner }),
    /配置无效/,
  );
});

test('语言不在题目允许列表抛错', async () => {
  const { runner } = mockRunner(() => ok('6'));
  const cfg = { ...config(), languages: ['python'] };
  await assert.rejects(runJudge(cfg, 'code', 'cpp', { runner }), /不支持语言/);
});

test('外部 signal 已中止：不调用 runner，未执行点标记 SE', async () => {
  const { runner, calls } = mockRunner(() => ok('6'));
  const ctrl = new AbortController();
  ctrl.abort();
  const result = await runJudge(config(), 'code', 'cpp', { runner, signal: ctrl.signal });
  assert.equal(calls.length, 0);
  assert.equal(result.cases.length, 4);
  assert.ok(result.cases.every((c) => c.status === 'SE'));
  assert.equal(result.status, 'SE');
});

test('用例级 timeLimitMs 覆盖默认值并透传给 runner', async () => {
  const cfg = config();
  cfg.testCases[0].timeLimitMs = 500;
  const { runner, calls } = mockRunner((req) => ok(expectedFor(req.input)));
  await runJudge(cfg, 'code', 'cpp', { runner });
  assert.equal(calls[0].timeLimitMs, 500);
  assert.equal(calls[1].timeLimitMs, 1000);
});
