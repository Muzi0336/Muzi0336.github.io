<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { diffLines } from 'diff';
import { failed, outcomes, languages, type Attempt } from '../records/practice';
import MarkdownAnswer from './MarkdownAnswer.vue';
const props = defineProps<{ items: Attempt[] }>();
const first = ref(1),
  second = ref(0);
watch(
  () => props.items.length,
  () => {
    const previous = props.items.findIndex(
      (a, i) => i > 0 && failed(a.outcome) && a.code !== props.items[0].code,
    );
    first.value = previous > 0 ? previous : 1;
    second.value = 0;
  },
  { immediate: true },
);
const changes = computed(() =>
  props.items.length > 1
    ? diffLines(props.items[first.value].code, props.items[second.value].code, {
        maxEditLength: 3000,
        timeout: 120,
      })
    : [],
);
const date = (t: number) => new Date(t).toLocaleString('zh-CN', { hour12: false });
const CASE_STATUS_LABEL: Record<string, string> = {
  AC: '通过',
  WA: '答案错误',
  TLE: '超时',
  MLE: '超内存',
  RE: '运行错误',
  CE: '编译错误',
  SE: '引擎异常',
};
const caseStatusLabel = (s: string) => CASE_STATUS_LABEL[s] || s;
const casePassed = (a: Attempt) => (a.caseResults || []).filter((c) => c.status === 'AC').length;
</script>
<template>
  <div class="pd-history">
    <h2>做题记录 · {{ items.length }}</h2>
    <p v-if="!items.length">运行、核对输出或记录结果后，可在这里回看每次尝试。旧草稿仍在编辑器里。</p>
    <template v-if="items.length > 1"
      ><div class="pd-row">
        <select v-model.number="first" aria-label="对比前版本">
          <option v-for="(a, i) in items" :key="a.id" :value="i">
            第 {{ items.length - i }} 次 · {{ outcomes[a.outcome] }}
          </option></select
        >→<select v-model.number="second" aria-label="对比后版本">
          <option v-for="(a, i) in items" :key="a.id" :value="i">
            第 {{ items.length - i }} 次 · {{ outcomes[a.outcome] }}
          </option>
        </select>
      </div>
      <pre
        v-if="changes"
        class="pd-diff"
      ><span v-for="(change,i) in changes" :key="i" :class="{added:change.added,removed:change.removed}">{{change.value}}</span></pre>
      <p v-else>差异过大，请展开下方两次记录对照。</p></template
    >
    <details v-for="(a, i) in items" :key="a.id" class="pd-version">
      <summary>
        第 {{ items.length - i }} 次 · {{ outcomes[a.outcome] }}　{{ languages[a.lang]
        }}<span
          v-if="a.score != null"
          class="pd-history-score"
          :class="{ full: a.score >= (a.maxScore || 100) }"
          >{{ a.score }}/{{ a.maxScore }}</span
        ><small>{{ date(a.at) }} · {{ a.seconds }} 秒 · {{ a.method }} {{ a.aids.join(' / ') }}</small>
        <p v-if="a.tags.length || a.note">{{ a.tags.join(' · ') }} {{ a.note }}</p>
      </summary>
      <p v-if="a.contestTrack">竞赛赛道：{{ a.contestTrack }}</p>
      <pre>{{ a.code || '未填写代码' }}</pre>
      <p v-if="a.input">输入</p>
      <pre v-if="a.input">{{ a.input }}</pre>
      <p v-if="a.expected">预期输出</p>
      <pre v-if="a.expected">{{ a.expected }}</pre>
      <p v-if="a.output || a.error">实际结果</p>
      <pre v-if="a.output || a.error">{{ a.output }} {{ a.error }}</pre>
      <div v-if="a.caseResults?.length" class="pd-history-cases">
        <b>分点结果 · {{ casePassed(a) }}/{{ a.caseResults.length }} 点通过</b>
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>状态</th>
              <th>得分</th>
              <th>用时</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(c, ci) in a.caseResults" :key="c.caseId" :class="c.status === 'AC' ? 'ok' : 'bad'">
              <td>{{ ci + 1 }}</td>
              <td>{{ caseStatusLabel(c.status) }}</td>
              <td>{{ c.score }}</td>
              <td>{{ c.timeMs == null ? '—' : c.timeMs + ' ms' }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-if="a.diagnosis" class="pd-history-ai">
        <b>AI 推测</b>
        <MarkdownAnswer :source="a.diagnosis" />
      </div>
    </details>
  </div>
</template>
<style scoped>
.pd-history-score {
  margin-left: 8px;
  padding: 1px 8px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 700;
  font-family: var(--mono, ui-monospace, monospace);
  color: #b26a00;
  border: 1px solid #b26a00;
}
.pd-history-score.full {
  color: #1a7f37;
  border-color: #1a7f37;
}
.pd-history-cases {
  margin: 8px 0;
}
.pd-history-cases table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12.5px;
  margin-top: 4px;
}
.pd-history-cases th,
.pd-history-cases td {
  border-bottom: 1px solid var(--line, rgba(128, 128, 128, 0.25));
  padding: 4px 8px;
  text-align: left;
}
.pd-history-cases tr.ok td {
  color: #1a7f37;
}
.pd-history-cases tr.bad td {
  color: #cf222e;
}
</style>
