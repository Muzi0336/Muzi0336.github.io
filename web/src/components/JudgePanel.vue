<script setup lang="ts">
import { computed } from 'vue';
import type { JudgeConfig, SubmissionResult, JudgeStatus, CaseKind } from '../data/judge/types';
import type { ProgressEvent } from '../data/judge/engine';

const props = defineProps<{
  config: JudgeConfig | null;
  result: SubmissionResult | null;
  progress: ProgressEvent | null;
  running: boolean;
}>();
const emit = defineEmits<{ (e: 'replay'): void }>();

const STATUS_LABEL: Record<JudgeStatus, string> = {
  AC: '通过',
  WA: '答案错误',
  TLE: '超时',
  MLE: '超内存',
  RE: '运行错误',
  CE: '编译错误',
  SE: '引擎异常',
};
const STATUS_TONE: Record<JudgeStatus, string> = {
  AC: 'ok',
  WA: 'bad',
  TLE: 'warn',
  MLE: 'warn',
  RE: 'bad',
  CE: 'bad',
  SE: 'muted',
};
const KIND_LABEL: Record<CaseKind, string> = {
  sample: '样例',
  normal: '普通',
  boundary: '边界',
  stress: '压力',
};

const cases = computed(() => props.result?.cases ?? []);
const testCases = computed(() => props.config?.testCases ?? []);
const earned = computed(() => props.result?.totalScore ?? 0);
const maxScore = computed(() => props.result?.maxScore ?? props.config?.totalScore ?? 100);
const percent = computed(() => (maxScore.value > 0 ? Math.round((earned.value / maxScore.value) * 100) : 0));
const passedCount = computed(() => cases.value.filter((c) => c.status === 'AC').length);
const totalCount = computed(() => cases.value.length || props.config?.testCases.length || 0);
const progressPercent = computed(() =>
  props.progress && props.progress.total > 0
    ? Math.round(((props.progress.index + 1) / props.progress.total) * 100)
    : 0,
);

const statusLabel = (s: JudgeStatus) => STATUS_LABEL[s] || s;
const kindLabel = (k: CaseKind | undefined) => (k ? KIND_LABEL[k] || k : '普通');
const tcAt = (i: number) => testCases.value[i];
const fmtMs = (ms?: number) => (ms == null ? '—' : ms >= 1000 ? (ms / 1000).toFixed(2) + ' s' : ms + ' ms');
</script>

<template>
  <section class="jp" aria-label="分点评测结果">
    <div v-if="config && !result && !running" class="jp-ready">
      <span class="jp-ready-tag">分点练习</span>
      <span>本题已接入逐测试点评分：共 {{ config.testCases.length }} 个测试点，满分 {{ config.totalScore }} 分；点击「运行」逐点执行，通过即得该点分数。</span>
    </div>
    <header v-if="result || running" class="jp-head">
      <div class="jp-score">
        <span class="jp-num" :class="percent === 100 ? 'ok' : earned > 0 ? 'warn' : 'bad'">{{ earned }}</span>
        <span class="jp-total">/ {{ maxScore }} 分</span>
      </div>
      <div class="jp-meta">
        <span v-if="result" class="jp-badge" :class="STATUS_TONE[result.status]">{{ statusLabel(result.status) }}</span>
        <span v-else-if="running" class="jp-badge warn">评测中…</span>
        <span class="jp-count">{{ passedCount }}/{{ totalCount }} 点通过</span>
        <span v-if="result" class="jp-engine">{{ result.engine }} · 配置 v{{ result.configVersion }}</span>
      </div>
      <button type="button" class="jp-replay" :disabled="running" @click="emit('replay')">重新评测</button>
    </header>

    <div
      v-if="running"
      class="jp-progress"
      role="progressbar"
      :aria-valuenow="progressPercent"
      aria-valuemin="0"
      aria-valuemax="100"
    >
      <div class="jp-progress-bar" :style="{ width: progressPercent + '%' }"></div>
      <span>{{ progress ? `第 ${progress.index + 1}/${progress.total} 点 · ${statusLabel(progress.status)}` : '正在提交…' }}</span>
    </div>

    <div v-if="result?.compilerError" class="jp-ce">
      <div class="jp-ce-title">编译错误（CE）· 后续测试点未执行</div>
      <pre>{{ result.compilerError }}</pre>
    </div>

    <table v-if="cases.length" class="jp-table">
      <thead>
        <tr>
          <th>#</th>
          <th>类型</th>
          <th>状态</th>
          <th>得分</th>
          <th>用时</th>
          <th>详情</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(c, i) in cases" :key="c.caseId" :class="STATUS_TONE[c.status]">
          <td class="jp-idx">{{ i + 1 }}</td>
          <td>{{ kindLabel(tcAt(i)?.kind) }}</td>
          <td><span class="jp-badge" :class="STATUS_TONE[c.status]">{{ statusLabel(c.status) }}</span></td>
          <td class="jp-score-cell">{{ c.score }}</td>
          <td>{{ fmtMs(c.timeMs) }}</td>
          <td>
            <details v-if="tcAt(i)?.visible">
              <summary>查看输入 / 输出</summary>
              <div class="jp-io">
                <label>输入<pre>{{ tcAt(i)?.input }}</pre></label>
                <label>期望输出<pre>{{ tcAt(i)?.expected }}</pre></label>
                <label>实际输出<pre>{{ c.output || c.error || '无输出' }}</pre></label>
              </div>
            </details>
            <span v-else class="jp-hidden">隐藏测试点 · 仅显示状态与得分</span>
          </td>
        </tr>
      </tbody>
    </table>

    <p class="jp-note">
      本站练习用例来自公开样例与自造边界数据，<b>非蓝桥官方隐藏评测数据</b>；得分仅用于本机练习，不代表正式赛成绩。
    </p>
  </section>
</template>

<style scoped>
.jp {
  border: 1px solid var(--line, rgba(128, 128, 128, 0.35));
  border-radius: 10px;
  padding: 12px 14px;
  margin: 8px 0 12px;
}
.jp-ready {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  font-size: 13px;
  color: var(--muted, #888);
  padding: 4px 2px 10px;
}
.jp-ready-tag {
  font-size: 12px;
  font-weight: 700;
  padding: 2px 10px;
  border-radius: 999px;
  color: #1a7f37;
  border: 1px solid #1a7f37;
  white-space: nowrap;
}
.jp-head {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}
.jp-score {
  display: flex;
  align-items: baseline;
  gap: 4px;
}
.jp-num {
  font-size: 28px;
  font-weight: 800;
  font-family: var(--mono, ui-monospace, monospace);
  line-height: 1;
}
.jp-num.ok {
  color: #1a7f37;
}
.jp-num.warn {
  color: #b26a00;
}
.jp-num.bad {
  color: #cf222e;
}
.jp-total {
  color: var(--muted, #888);
  font-size: 13px;
}
.jp-meta {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  flex: 1;
}
.jp-badge {
  font-size: 12px;
  padding: 2px 8px;
  border-radius: 999px;
  border: 1px solid var(--line, rgba(128, 128, 128, 0.35));
  white-space: nowrap;
}
.jp-badge.ok {
  color: #1a7f37;
  border-color: #1a7f37;
}
.jp-badge.bad {
  color: #cf222e;
  border-color: #cf222e;
}
.jp-badge.warn {
  color: #b26a00;
  border-color: #b26a00;
}
.jp-badge.muted {
  color: var(--muted, #888);
}
.jp-count {
  font-size: 12.5px;
  color: var(--muted, #888);
}
.jp-engine {
  font-size: 11.5px;
  color: var(--muted, #888);
  font-family: var(--mono, ui-monospace, monospace);
}
.jp-replay {
  margin-left: auto;
  font-size: 12.5px;
  padding: 5px 12px;
  border-radius: 8px;
  border: 1px solid var(--line, rgba(128, 128, 128, 0.35));
  background: transparent;
  color: inherit;
  cursor: pointer;
}
.jp-replay:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.jp-progress {
  position: relative;
  height: 22px;
  border-radius: 6px;
  overflow: hidden;
  margin: 10px 0;
  background: rgba(128, 128, 128, 0.12);
}
.jp-progress-bar {
  position: absolute;
  inset: 0 auto 0 0;
  background: rgba(26, 127, 55, 0.22);
  transition: width 0.2s ease;
}
.jp-progress span {
  position: relative;
  z-index: 1;
  font-size: 12px;
  line-height: 22px;
  padding-left: 10px;
}
.jp-ce {
  margin: 10px 0;
  border: 1px solid #cf222e;
  border-radius: 8px;
  padding: 8px 10px;
}
.jp-ce-title {
  color: #cf222e;
  font-weight: 700;
  font-size: 13px;
  margin-bottom: 4px;
}
.jp-ce pre {
  white-space: pre-wrap;
  word-break: break-word;
  font-size: 12px;
  margin: 0;
  max-height: 240px;
  overflow: auto;
}
.jp-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12.5px;
  margin-top: 8px;
}
.jp-table th,
.jp-table td {
  border-bottom: 1px solid var(--line, rgba(128, 128, 128, 0.25));
  padding: 6px 8px;
  text-align: left;
  vertical-align: top;
}
.jp-table th {
  color: var(--muted, #888);
  font-weight: 600;
}
.jp-idx {
  color: var(--muted, #888);
  width: 32px;
}
.jp-score-cell {
  font-family: var(--mono, ui-monospace, monospace);
  font-weight: 700;
}
.jp-table tr.bad .jp-score-cell {
  color: #cf222e;
}
.jp-table tr.ok .jp-score-cell {
  color: #1a7f37;
}
.jp-io {
  display: grid;
  gap: 6px;
  margin-top: 6px;
}
.jp-io label {
  display: block;
  font-size: 11.5px;
  color: var(--muted, #888);
}
.jp-io pre {
  margin: 2px 0 0;
  padding: 6px 8px;
  background: rgba(128, 128, 128, 0.12);
  border-radius: 6px;
  white-space: pre-wrap;
  word-break: break-word;
  max-height: 180px;
  overflow: auto;
}
.jp-hidden {
  color: var(--muted, #888);
  font-size: 11.5px;
}
.jp-note {
  font-size: 11.5px;
  color: var(--muted, #888);
  margin: 10px 0 0;
  line-height: 1.6;
}
</style>
