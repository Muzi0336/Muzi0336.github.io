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
        }}<small>{{ date(a.at) }} · {{ a.seconds }} 秒 · {{ a.method }} {{ a.aids.join(' / ') }}</small>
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
      <div v-if="a.diagnosis" class="pd-history-ai">
        <b>AI 推测</b>
        <MarkdownAnswer :source="a.diagnosis" />
      </div>
    </details>
  </div>
</template>
