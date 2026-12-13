<script setup lang="ts">
import { computed, reactive, ref, onMounted, watch, nextTick } from 'vue';
import { filters, match, type Entry } from '../data/bank';
import { reviewRows } from '../records/review';
const catalog = (window as unknown as { LQ_CATALOG: { problems: Entry[]; years: string[] } }).LQ_CATALOG;
const params = new URLSearchParams(location.search);
const f = reactive<Record<string, string>>(
  Object.fromEntries(['q', 'y', ...Object.keys(filters)].map((k) => [k, params.get(k) || ''])),
);
const progress = ref<Record<string, string>>({});
const sorted = [...catalog.problems].sort(
  (a, b) => Number(a.id.replace(/\D/g, '')) - Number(b.id.replace(/\D/g, '')),
);
const rows = computed(() => sorted.filter((p) => match(p, f, progress.value[p.id])));
const token = crypto.randomUUID();
const query = computed(() => new URLSearchParams(Object.entries(f).filter(([, v]) => v)).toString());
const href = (id: string) => `problem.html?id=${encodeURIComponent(id)}&list=${token}`;
function remember() {
  try {
    sessionStorage.setItem(
      'practice.list.' + token,
      JSON.stringify({ query: query.value, ids: rows.value.map((p) => p.id) }),
    );
    sessionStorage.setItem('practice.scroll.' + query.value, String(window.scrollY));
  } catch {
    /* links still work without session storage */
  }
}
function reset() {
  for (const key in f) f[key] = '';
}
watch(query, (q) => history.replaceState(null, '', location.pathname + (q ? '?' + q : '')));
onMounted(async () => {
  try {
    for (const row of reviewRows(await window.StudyRecords.snapshot(), Date.now(), true))
      if (row.key.startsWith('lq::')) progress.value[row.key.slice(4)] = row.practice?.status || '未解决';
    await nextTick();
    const y = sessionStorage.getItem('practice.scroll.' + query.value);
    if (y) window.scrollTo({ top: Number(y), behavior: 'instant' });
  } catch {
    /* keep the catalog available */
  }
});
</script>
<template>
  <section class="portal-main bank-work" aria-label="蓝桥杯分类">
    <div class="bank-bar">
      <input
        id="q"
        v-model="f.q"
        type="search"
        placeholder="搜索题号、标题或赛道"
        aria-label="搜索题目"
      /><select id="yearSel" v-model="f.y" aria-label="年份">
        <option value="">全部年份</option>
        <option v-for="y in [...catalog.years].reverse()" :key="y">{{ y }}</option></select
      ><button @click="reset">重置</button>
    </div>
    <div v-for="(choices, k) in filters" :key="k" class="bank-filter" role="group" :aria-label="choices[0]">
      <b>{{ choices[0] }}</b
      ><button
        v-for="option in ['', ...choices.slice(1)]"
        :key="option"
        :aria-pressed="f[k] === option"
        @click="f[k] = option"
      >
        {{ option || '全部' }}
      </button>
    </div>
    <p class="bank-hits" aria-live="polite">{{ rows.length }} / {{ sorted.length }} 题　·　按题号排列</p>
    <section
      id="list"
      class="qlist2"
      @click.capture="remember"
      @auxclick.capture="remember"
      @pointerdown.capture="remember"
    >
      <a v-for="(p, i) in rows" :key="p.id" class="bank-row" :href="href(p.id)"
        ><small>{{ i + 1 }} / {{ p.id }}</small>
        <div>
          <b>{{ p.title }}</b
          ><small
            >{{ p.year }} · {{ p.tracks.join('、') }} · {{ p.stages.join(' / ') }} ·
            {{ p.src === 'luogu' ? '洛谷' : 'Dotcpp' }} · {{ p.diff }} · 通过率
            {{ p.pct == null ? '—' : p.pct + '%' }}</small
          >
        </div>
        <span>{{ progress[p.id] || '未开始' }} →</span></a
      >
      <p v-if="!rows.length">没有匹配的题目。<button @click="reset">清除筛选</button></p>
    </section>
  </section>
</template>
<style>
.bank-work {
  margin-bottom: 64px;
}
.bank-work :is(input, select, button) {
  background: transparent;
  color: inherit;
  font: inherit;
  border: 0;
  padding: 7px 13px;
  border-radius: 6px;
}
.bank-work :is(select, button) {
  cursor: pointer;
}
.bank-filter,
.bank-bar {
  display: flex;
  gap: 6px;
  align-items: center;
  flex-wrap: wrap;
  font-size: 14px;
  padding: 6px 0;
}
.bank-filter b {
  width: 60px;
}
.bank-filter button:hover,
.bank-work .bank-row:hover,
.bank-work .bank-row:focus-visible {
  background: #e9e6d9;
}
.bank-filter button[aria-pressed='true'] {
  background: #203e81;
  color: #fff;
}
.bank-bar {
  margin-bottom: 12px;
}
.bank-bar :is(input, select) {
  border: 1px solid #ccc8b9;
  padding: 10px 14px;
  border-radius: 6px;
}
.bank-bar input {
  flex: 1;
  min-width: 165px;
}
.bank-hits {
  margin: 20px 0;
  color: #675e51;
  font-size: 13px;
}
.bank-work .bank-row {
  display: grid;
  align-items: center;
  grid-template-columns: 100px 1fr auto;
  gap: 12px;
  border-top: 1px solid #dcd6c7;
  padding: 17px 10px;
  transition: background 0.18s;
}
.bank-row small {
  display: block;
  color: #686357;
  font-size: 12px;
  line-height: 1.8;
}
.bank-row span {
  font-size: 13px;
  color: #214385;
}
@media (max-width: 700px) {
  .bank-work .bank-row {
    grid-template-columns: 1fr auto;
  }
  .bank-row > small {
    grid-column: 1/-1;
  }
  .bank-filter b {
    width: 100%;
  }
  .bank-work button {
    padding: 6px 9px;
  }
}
</style>
