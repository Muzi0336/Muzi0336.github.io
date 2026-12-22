<script setup lang="ts">
import { computed, onMounted, ref, shallowRef, watch } from 'vue';
import {
  AlertTriangle,
  BadgeCheck,
  Check,
  ChevronDown,
  Code,
  Copy,
  ExternalLink,
  ShieldCheck,
} from 'lucide-vue-next';
import { loadAnswer } from '../data/answers/load';
import { confidenceMeta } from '../data/answers/schema';
import type { AnswerShard, AnswerSource, CodeFillGroup, CodeFillSlot } from '../data/answers/types';

const props = defineProps<{ problemId: string }>();

const shard = shallowRef<AnswerShard | undefined>();
const loading = ref(false);
// 结果填空进入即展开参考答案，方便直接对答案；用户可折叠。
const open = ref(true);
const copiedKey = ref('');

const meta = computed(() => (shard.value ? confidenceMeta(shard.value.confidence) : null));
const sourceCount = computed(() => shard.value?.source?.length ?? 0);
// 来源标签：优先显示核验方式（本地运行 / 题解正文 / 网页 / 自算），lang 仅作语言补充。
const METHOD_LABEL: Record<string, string> = {
  run: '本地运行',
  text: '题解正文',
  web: '网页来源',
  solver: '自算核验',
  extract: '片段抽取',
};
function srcTag(s: AnswerSource): string {
  const method = s.method ? (METHOD_LABEL[s.method] ?? s.method) : '';
  const lang = s.lang && !['text', 'md', 'mixed'].includes(s.lang) ? s.lang : '';
  return [method, lang].filter(Boolean).join(' / ');
}
const isCodeFill = computed(
  () =>
    shard.value?.kind === 'code-fill' &&
    Array.isArray(shard.value.fills) &&
    shard.value.fills.length > 0,
);

async function refresh(id: string) {
  if (!id) return;
  loading.value = true;
  try {
    shard.value = await loadAnswer(id);
  } finally {
    loading.value = false;
  }
}

onMounted(() => void refresh(props.problemId));
watch(
  () => props.problemId,
  (id) => {
    open.value = true;
    copiedKey.value = '';
    void refresh(id);
  },
);

async function copyText(text: string, key: string) {
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
    copiedKey.value = key;
    window.setTimeout(() => {
      if (copiedKey.value === key) copiedKey.value = '';
    }, 1500);
  } catch {
    /* 剪贴板不可用时静默，不影响查看 */
  }
}

function copyAnswer() {
  if (shard.value) void copyText(shard.value.answer, 'main');
}

function famLabel(fam: string): string {
  const f = (fam || '').toLowerCase();
  if (f === 'c' || f === 'cpp' || f === 'c++') return 'C / C++';
  if (f === 'java') return 'Java';
  if (f === 'python' || f === 'python3' || f === 'py') return 'Python';
  return fam ? fam.toUpperCase() : '代码';
}

function slotMeta(slot: CodeFillSlot) {
  return confidenceMeta(slot.confidence);
}

function verifyMeta(v: NonNullable<CodeFillGroup['verify']>) {
  switch (v.status) {
    case 'verified':
      return {
        label: '回填编译运行核验通过',
        tone: 'ok',
        title: `候选组合回填后编译运行，输出与参考题解一致；共尝试 ${v.attempts ?? 1} 组`,
      };
    case 'compiled-stdin':
      return {
        label: '编译通过·需标准输入',
        tone: 'info',
        title: v.note || 'starter 读 stdin，未喂测试输入，仅验证候选片段可编译',
      };
    case 'run-ok-no-reference':
      return { label: '运行通过·无参考比对', tone: 'warn', title: '回填组合可运行，但本地无同语言、无输入依赖的参考输出可比对' };
    case 'compiled':
      return { label: '编译通过·输出未匹配', tone: 'warn', title: '候选可编译运行，但未匹配参考输出，未升级为核验通过' };
    case 'compile-failed':
      return { label: '候选编译失败', tone: 'bad', title: '所有候选组合回填后均编译/运行失败，仅保留静态投票供参考' };
    case 'missing-slot':
      return { label: '有空位无候选', tone: 'muted', title: '该组存在未提取到候选片段的空位' };
    default:
      return { label: '未核验', tone: 'muted', title: '' };
  }
}
</script>

<template>
  <section v-if="shard" class="ar" :class="`ar-${meta?.tone}`" aria-label="参考答案">
    <button
      type="button"
      class="ar-head"
      :aria-expanded="open"
      @click="open = !open"
    >
      <span class="ar-icon">
        <ShieldCheck v-if="meta?.tone === 'ok'" />
        <AlertTriangle v-else-if="meta?.tone === 'warn' || meta?.tone === 'bad'" />
        <BadgeCheck v-else />
      </span>
      <span class="ar-title">{{ isCodeFill ? '代码补全参考' : '参考答案' }}</span>
      <span class="ar-badge">{{ meta?.label }}</span>
      <span v-if="sourceCount" class="ar-src-count">{{ sourceCount }} 个来源</span>
      <ChevronDown class="ar-chev" :class="{ open }" />
    </button>
    <div v-show="open" class="ar-body">
      <!-- 代码补全：按语言组 → 空位 → 候选片段展示 -->
      <div v-if="isCodeFill" class="ar-fills">
        <div v-for="(g, gi) in shard.fills" :key="gi" class="ar-fill-group">
          <div class="ar-fill-lang">
            <Code class="ar-fill-lang-ico" />
            {{ famLabel(g.fam) }}
            <span
              v-if="g.verify"
              class="ar-fill-verify"
              :class="`ar-fill-verify-${verifyMeta(g.verify).tone}`"
              :title="verifyMeta(g.verify).title"
            >
              {{ verifyMeta(g.verify).label }}
            </span>
          </div>
          <div v-if="g.verify?.status === 'verified'" class="ar-fill-verify-detail">
            采用组合：<code>{{ (g.verify.combo || []).join(' ／ ') }}</code>
            <span v-if="g.verify.referenceSource?.aid"> · 参考题解 #{{ g.verify.referenceSource.aid }}</span>
          </div>
          <div v-for="(sl, si) in g.slots" :key="si" class="ar-fill-slot">
            <div class="ar-fill-slot-head">
              <span class="ar-fill-slot-name">空 {{ sl.slot + 1 }}</span>
              <span class="ar-fill-slot-badge" :class="`ar-fill-badge-${slotMeta(sl).tone}`">
                {{ slotMeta(sl).label }}
              </span>
            </div>
            <div v-if="sl.top.length" class="ar-fill-cands">
              <div
                v-for="(c, ci) in sl.top"
                :key="ci"
                class="ar-fill-cand"
                :class="{ 'is-top': ci === 0 }"
              >
                <code class="ar-fill-code">{{ c.fill }}</code>
                <span v-if="c.votes > 1" class="ar-fill-votes">×{{ c.votes }}</span>
                <button
                  type="button"
                  class="ar-copy ar-copy-sm"
                  :aria-label="`复制第 ${sl.slot + 1} 空候选 ${ci + 1}`"
                  title="复制该片段"
                  @click="copyText(c.fill, `g${gi}s${si}c${ci}`)"
                >
                  <Check v-if="copiedKey === `g${gi}s${si}c${ci}`" />
                  <Copy v-else />
                </button>
              </div>
            </div>
            <p v-else class="ar-fill-none">未提取到候选，请参考题解或人工补全</p>
          </div>
        </div>
      </div>

      <!-- 结果填空：单一答案文本 -->
      <div v-else class="ar-answer-row">
        <pre class="ar-answer">{{ shard.answer }}</pre>
        <button type="button" class="ar-copy" aria-label="复制参考答案" title="复制答案" @click="copyAnswer">
          <Check v-if="copiedKey === 'main'" />
          <Copy v-else />
        </button>
      </div>

      <p class="ar-hint">
        <template v-if="isCodeFill">
          片段由公开题解与题干 starter 对齐提取并多源投票，<b>非官方答案</b>。组徽章为「核验通过」表示该组合已在本地回填编译/运行并与参考输出比对一致；「编译通过」仅验证语法，其余为静态候选。请结合题面、编译器与官方评测判断，填入后建议本地编译运行验证。
        </template>
        <template v-else>
          答案由公开题解在本地编译 / 运行核验，<b>非官方隐藏答案</b>，仅供练习参考。
        </template>
      </p>
      <ul v-if="shard.source?.length" class="ar-sources">
        <li v-for="(s, i) in shard.source" :key="s.aid || i">
          <a
            v-if="s.url"
            :href="s.url"
            target="_blank"
            rel="noopener noreferrer"
            :title="s.url"
          >
            {{ s.author || '匿名'
            }}<span v-if="srcTag(s)"> · {{ srcTag(s) }}</span
            ><span v-if="s.year"> · {{ s.year }}</span
            ><span v-if="s.aid"> · #{{ s.aid }}</span>
            <ExternalLink class="ar-ext" />
          </a>
          <span v-else>
            {{ s.author || '匿名' }}<span v-if="srcTag(s)"> · {{ srcTag(s) }}</span>
          </span>
        </li>
      </ul>
      <p v-if="shard.note" class="ar-note">{{ shard.note }}</p>
    </div>
  </section>
</template>

<style scoped>
.ar {
  margin: 8px 0 2px;
  border: 1px solid var(--line);
  border-radius: 8px;
  overflow: hidden;
  background: var(--paper, #fff);
  font-size: 12.5px;
}
.ar-ok {
  border-color: rgba(26, 127, 55, 0.35);
  background: rgba(26, 127, 55, 0.05);
}
.ar-warn {
  border-color: rgba(180, 120, 0, 0.4);
  background: rgba(180, 120, 0, 0.06);
}
.ar-bad {
  border-color: rgba(180, 40, 40, 0.4);
  background: rgba(180, 40, 40, 0.06);
}
.ar-head {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 8px 11px;
  background: transparent;
  border: 0;
  cursor: pointer;
  color: var(--ink);
  font: inherit;
  text-align: left;
}
.ar-icon {
  display: inline-flex;
  flex: none;
  color: #1a7f37;
}
.ar-warn .ar-icon {
  color: #b47800;
}
.ar-bad .ar-icon {
  color: #b42828;
}
.ar-title {
  font-weight: 700;
}
.ar-badge {
  flex: none;
  font-size: 11px;
  font-weight: 700;
  padding: 1px 8px;
  border-radius: 999px;
  border: 1px solid currentColor;
  color: #1a7f37;
  white-space: nowrap;
}
.ar-warn .ar-badge {
  color: #b47800;
}
.ar-bad .ar-badge {
  color: #b42828;
}
.ar-src-count {
  color: var(--muted);
  font-size: 11.5px;
}
.ar-chev {
  margin-left: auto;
  flex: none;
  transition: transform 0.18s ease;
}
.ar-chev.open {
  transform: rotate(180deg);
}
.ar-body {
  padding: 2px 11px 10px;
}
.ar-answer-row {
  display: flex;
  align-items: flex-start;
  gap: 8px;
}
.ar-answer {
  flex: 1;
  min-width: 0;
  margin: 0;
  padding: 9px 11px;
  max-height: 220px;
  overflow: auto;
  background: rgba(127, 127, 127, 0.08);
  border: 1px solid var(--line);
  border-radius: 6px;
  font: 13px/1.55 var(--mono, monospace);
  white-space: pre-wrap;
  word-break: break-word;
  color: var(--ink);
}
.ar-copy {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border: 1px solid var(--line);
  border-radius: 6px;
  background: var(--paper, #fff);
  color: var(--muted);
  cursor: pointer;
}
.ar-copy:hover {
  color: var(--blue);
  border-color: var(--blue);
}
.ar-copy-sm {
  width: 26px;
  height: 26px;
}
.ar-hint {
  margin: 7px 0 0;
  color: var(--muted);
  font-size: 11.5px;
  line-height: 1.55;
}
.ar-sources {
  margin: 8px 0 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.ar-sources a {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--blue);
  text-decoration: none;
  font-size: 11.5px;
}
.ar-sources a:hover {
  text-decoration: underline;
}
.ar-ext {
  width: 11px;
  height: 11px;
  flex: none;
}
.ar-note {
  margin: 8px 0 0;
  color: var(--muted);
  font-size: 11px;
  line-height: 1.5;
}

/* 代码补全候选 */
.ar-fills {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.ar-fill-group {
  border: 1px solid var(--line);
  border-radius: 7px;
  padding: 8px 10px;
  background: rgba(127, 127, 127, 0.04);
}
.ar-fill-lang {
  display: flex;
  align-items: center;
  gap: 6px;
  font-weight: 700;
  font-size: 12px;
  margin-bottom: 7px;
  color: var(--ink);
}
.ar-fill-lang-ico {
  width: 13px;
  height: 13px;
  color: var(--blue);
}
.ar-fill-slot + .ar-fill-slot {
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px dashed var(--line);
}
.ar-fill-slot-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 5px;
}
.ar-fill-slot-name {
  font-size: 11.5px;
  font-weight: 700;
  color: var(--muted);
}
.ar-fill-slot-badge {
  font-size: 10.5px;
  font-weight: 700;
  padding: 0 7px;
  border-radius: 999px;
  border: 1px solid currentColor;
  white-space: nowrap;
}
.ar-fill-badge-ok {
  color: #1a7f37;
}
.ar-fill-badge-warn {
  color: #b47800;
}
.ar-fill-badge-bad {
  color: #b42828;
}
.ar-fill-badge-muted {
  color: var(--muted);
}
.ar-fill-cands {
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.ar-fill-cand {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 6px 8px;
  border: 1px solid var(--line);
  border-radius: 6px;
  background: var(--paper, #fff);
}
.ar-fill-cand.is-top {
  border-color: rgba(26, 127, 55, 0.4);
  background: rgba(26, 127, 55, 0.05);
}
.ar-fill-code {
  flex: 1;
  min-width: 0;
  margin: 0;
  font: 12.5px/1.5 var(--mono, monospace);
  white-space: pre-wrap;
  word-break: break-word;
  color: var(--ink);
}
.ar-fill-votes {
  flex: none;
  font-size: 11px;
  color: var(--muted);
  padding-top: 2px;
}
.ar-fill-none {
  margin: 2px 0 0;
  font-size: 11.5px;
  color: #b42828;
}
.ar-fill-verify {
  margin-left: auto;
  flex: none;
  font-size: 10.5px;
  font-weight: 700;
  padding: 0 7px;
  border-radius: 999px;
  border: 1px solid currentColor;
  white-space: nowrap;
}
.ar-fill-verify-ok {
  color: #1a7f37;
}
.ar-fill-verify-info {
  color: #1f6feb;
}
.ar-fill-verify-warn {
  color: #b47800;
}
.ar-fill-verify-bad {
  color: #b42828;
}
.ar-fill-verify-muted {
  color: var(--muted);
}
.ar-fill-verify-detail {
  margin: -2px 0 7px;
  font-size: 11px;
  line-height: 1.5;
  color: var(--muted);
}
.ar-fill-verify-detail code {
  font-family: var(--mono, monospace);
  background: rgba(127, 127, 127, 0.1);
  padding: 0 4px;
  border-radius: 4px;
}
</style>
