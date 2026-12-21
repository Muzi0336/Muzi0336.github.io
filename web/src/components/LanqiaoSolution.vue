<script setup lang="ts">
import { computed, nextTick, ref } from 'vue';
import type { Question } from '../data/question';
import {
  loadLanqiaoSolutions,
  renderMath,
  solutionMarkdown,
  type SolutionItem,
} from '../data/lanqiao-unit';

const props = defineProps<{ q: Question }>();
const emit = defineEmits<{ ask: [] }>();

interface SolConfig {
  tag: string;
  loadText: string;
  hint: string;
  listUrl: (q: Question) => string;
  listText: string;
  empty: string;
  emptyListText: string;
  foot: string;
  origin: (a: SolutionItem) => string;
  meta: (a: SolutionItem) => string[];
}

const SOL_CFG: Record<string, SolConfig> = {
  dotcpp: {
    tag: 'Dotcpp 博客',
    loadText: '加载题解',
    hint: '题解通常带完整代码，先自己写一版；卡住了再加载，别让题解替你思考。',
    listUrl: (q) => `https://blog.dotcpp.com/tijie/p${encodeURIComponent(q.id)}/`,
    listText: '去 Dotcpp 看看 ↗',
    empty: 'Dotcpp 题解区里这道题还没有题解，或都被隐藏了。',
    emptyListText: '去题解页看看 ↗',
    foot: '内容来自 Dotcpp 博客，版权归原作者',
    origin: (a) => `https://blog.dotcpp.com/a/${encodeURIComponent(a.aid)}`,
    meta: (a) => [a.date || '', a.likes ? `${a.likes} 赞` : '', a.views ? `${a.views} 浏览` : ''],
  },
  lanqiao: {
    tag: '蓝桥云课',
    loadText: '加载云课题解',
    hint: '云课题解来自蓝桥云课用户分享，通常带完整代码；先自己写一版，卡住了再加载。',
    listUrl: (q) => q.url || '#',
    listText: '去蓝桥云课看题 ↗',
    empty: '蓝桥云课题解区里这道题还没有收录题解。',
    emptyListText: '去蓝桥云课看题 ↗',
    foot: '内容来自蓝桥云课用户题解，版权归原作者',
    origin: (a) => a.url || `https://www.lanqiao.cn/questions/${encodeURIComponent(a.aid)}/`,
    meta: (a) => [
      a.date || '',
      a.author || '',
      a.lang || '',
      a.likes ? `${a.likes} 赞` : '',
      a.views ? `${a.views} 浏览` : '',
    ],
  },
};

const cfg = computed<SolConfig | undefined>(() => SOL_CFG[props.q.src || '']);
const phase = ref<'idle' | 'loading' | 'ready'>('idle');
const list = ref<SolutionItem[]>([]);
const open = ref<number[]>([]);
const root = ref<HTMLElement>();

const headingNote = computed(() => {
  if (props.q.src === 'luogu') return '洛谷题 · 未收录';
  if (!cfg.value) return '未收录';
  if (phase.value === 'idle') return '按需加载';
  if (phase.value === 'loading') return '加载中…';
  return list.value.length ? `${list.value.length} 篇 · 来自${cfg.value.tag}` : '本题暂无收录题解';
});

function metaTexts(item: SolutionItem) {
  return (cfg.value?.meta(item) || []).filter(Boolean);
}

async function load() {
  if (!cfg.value || phase.value !== 'idle') return;
  phase.value = 'loading';
  const pack = await loadLanqiaoSolutions(String(props.q.year || ''));
  list.value = pack[props.q.id] || [];
  open.value = [];
  phase.value = 'ready';
}

function toggle(index: number) {
  open.value = open.value.includes(index)
    ? open.value.filter((item) => item !== index)
    : [...open.value, index];
  if (open.value.includes(index)) {
    void nextTick(() => {
      renderMath(root.value?.querySelectorAll<HTMLElement>('.sol-body')[index] || null);
    });
  }
}

function origin(item: SolutionItem) {
  return cfg.value?.origin(item) || '#';
}

function shouldLoad(event: MouseEvent) {
  if ((event.target as Element | null)?.closest('[data-load-sol]')) void load();
}
</script>

<template>
  <div ref="root" class="pd-solution" @click="shouldLoad">
    <div class="sec-title" id="sec-sol">
      <span>Solution</span><b>题解</b><span class="sp"></span><em>{{ headingNote }}</em>
    </div>

    <template v-if="q.src === 'luogu'">
      <div class="sol-empty" style="margin-top: 14px">
        <span>本题来自洛谷题单，本站只收录 Dotcpp 题解区的题解。</span>
        <button type="button" class="sol-ai" @click="emit('ask')">让 AI 讲这题</button>
        <a :href="q.url || '#'" target="_blank" rel="noopener">看洛谷讨论 ↗</a>
      </div>
    </template>

    <template v-else-if="!cfg">
      <div class="sol-empty" style="margin-top: 14px">
        <span>该来源的题解暂未收录。</span>
        <button type="button" class="sol-ai" @click="emit('ask')">让 AI 讲这题</button>
      </div>
    </template>

    <template v-else-if="phase === 'idle'">
      <div class="sol-empty" style="margin-top: 14px">
        <span>{{ cfg.hint }}</span>
        <button type="button" class="sol-ai" data-load-sol>{{ cfg.loadText }}</button>
        <a :href="cfg.listUrl(q)" target="_blank" rel="noopener">{{ cfg.listText }}</a>
      </div>
    </template>

    <div v-else class="sol-wrap" id="solWrap">
      <div v-if="phase === 'loading'" class="sol-empty"><span>正在加载题解…</span></div>
      <div v-else-if="!list.length" class="sol-empty">
        <span>{{ cfg.empty }}</span>
        <button type="button" class="sol-ai" @click="emit('ask')">让 AI 讲这题</button>
        <a :href="cfg.listUrl(q)" target="_blank" rel="noopener">{{ cfg.emptyListText }}</a>
      </div>
      <template v-else>
        <article v-for="(item, index) in list" :key="item.aid || index" class="sol-item" :class="{ on: open.includes(index) }">
          <header class="sol-head" @click="toggle(index)">
            <h4>{{ item.title || '未命名题解' }}</h4>
            <div class="sol-meta">
              <span v-for="text in metaTexts(item)" :key="text">{{ text }}</span>
            </div>
            <span class="sol-arrow">{{ open.includes(index) ? '收起 ↑' : '展开 ↓' }}</span>
          </header>
          <div class="sol-body" :hidden="!open.includes(index)" v-html="solutionMarkdown(item.md)"></div>
          <div class="sol-foot">
            <span>{{ cfg.foot }}</span>
            <a :href="origin(item)" target="_blank" rel="noopener">原文 ↗</a>
          </div>
        </article>
      </template>
    </div>
  </div>
</template>
