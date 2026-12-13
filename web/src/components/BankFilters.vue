<script setup lang="ts">
import { computed, reactive, ref, onMounted, watch, nextTick } from "vue";
import { ChevronDown, RotateCcw, Search } from "lucide-vue-next";
import { filters, match, type Entry } from "../data/bank";
import { reviewRows } from "../records/review";
const catalog = (
  window as unknown as { LQ_CATALOG: { problems: Entry[]; years: string[] } }
).LQ_CATALOG;
const params = new URLSearchParams(location.search);
const f = reactive<Record<string, string>>(
  Object.fromEntries(
    ["q", "y", ...Object.keys(filters)].map((k) => [k, params.get(k) || ""]),
  ),
);
const progress = ref<Record<string, string>>({});
const sorted = [...catalog.problems].sort(
  (a, b) => Number(a.id.replace(/\D/g, "")) - Number(b.id.replace(/\D/g, "")),
);
const rows = computed(() =>
  sorted.filter((p) => match(p, f, progress.value[p.id])),
);
const token = crypto.randomUUID();
const query = computed(() =>
  new URLSearchParams(Object.entries(f).filter(([, v]) => v)).toString(),
);
const href = (id: string) =>
  `problem.html?id=${encodeURIComponent(id)}&list=${token}`;
const emptyLabels: Record<string, string> = {
  track: "全部语言",
  group: "全部组别",
  stage: "全部赛段",
  diff: "全部难度",
  progress: "全部进度",
};
function remember() {
  try {
    sessionStorage.setItem(
      "practice.list." + token,
      JSON.stringify({ query: query.value, ids: rows.value.map((p) => p.id) }),
    );
    sessionStorage.setItem(
      "practice.scroll." + query.value,
      String(window.scrollY),
    );
  } catch {
    /* links still work without session storage */
  }
}
function reset() {
  for (const key in f) f[key] = "";
}
watch(query, (q) =>
  history.replaceState(null, "", location.pathname + (q ? "?" + q : "")),
);
onMounted(async () => {
  try {
    for (const row of reviewRows(
      await window.StudyRecords.snapshot(),
      Date.now(),
      true,
    ))
      if (row.key.startsWith("lq::"))
        progress.value[row.key.slice(4)] = row.practice?.status || "未解决";
    await nextTick();
    const y = sessionStorage.getItem("practice.scroll." + query.value);
    if (y) window.scrollTo({ top: Number(y), behavior: "instant" });
  } catch {
    /* keep the catalog available */
  }
});
</script>
<template>
  <section class="portal-main bank-work" aria-label="蓝桥杯分类">
    <div class="bank-controls">
      <label class="bank-search">
        <Search :size="17" aria-hidden="true" />
        <input
          id="q"
          v-model="f.q"
          type="search"
          placeholder="搜索题号、标题或赛道"
          aria-label="搜索题目"
        />
      </label>
      <label class="bank-select">
        <span class="bank-sr">年份</span>
        <select id="yearSel" v-model="f.y" aria-label="年份">
          <option value="">全部年份</option>
          <option v-for="y in [...catalog.years].reverse()" :key="y">
            {{ y }}
          </option>
        </select>
        <ChevronDown :size="15" aria-hidden="true" />
      </label>
      <label v-for="(choices, k) in filters" :key="k" class="bank-select">
        <span class="bank-sr">{{ choices[0] }}</span>
        <select v-model="f[k]" :aria-label="choices[0]">
          <option value="">{{ emptyLabels[k] }}</option>
          <option
            v-for="option in choices.slice(1)"
            :key="option"
            :value="option"
          >
            {{ option }}
          </option>
        </select>
        <ChevronDown :size="15" aria-hidden="true" />
      </label>
      <button class="bank-reset" type="button" @click="reset">
        <RotateCcw :size="15" aria-hidden="true" />重置
      </button>
    </div>
    <p class="bank-hits" aria-live="polite">
      {{ rows.length }} / {{ sorted.length }} 题　·　按题号排列
    </p>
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
          <b>{{ p.title }}</b><small
            >{{ p.year }} · {{ p.tracks.join("、") }} ·
            {{ p.stages.join(" / ") }} ·
            {{ p.src === "luogu" ? "洛谷" : "Dotcpp" }} · {{ p.diff }} · 通过率
            {{ p.pct == null ? "—" : p.pct + "%" }}</small
          >
        </div>
        <span>{{ progress[p.id] || "未开始" }} →</span></a
      >
      <p v-if="!rows.length">
        没有匹配的题目。<button @click="reset">清除筛选</button>
      </p>
    </section>
  </section>
</template>
<style>
.bank-work {
  margin-bottom: 64px;
}
.bank-work :is(input, select, button) {
  color: inherit;
  font: inherit;
}
.bank-work :is(select, button) {
  cursor: pointer;
}
.bank-controls {
  display: grid;
  grid-template-columns:
    minmax(240px, 1.6fr) minmax(140px, 1fr)
    repeat(5, minmax(102px, 0.9fr)) auto;
  gap: 6px;
  align-items: stretch;
  margin: 12px 0;
}
.bank-search {
  display: flex;
  min-width: 0;
  min-height: 42px;
  align-items: center;
  gap: 9px;
  padding: 0 12px;
  border: 1px solid var(--portal-line-strong);
  border-radius: 6px;
  background: var(--paper);
  transition:
    border-color 0.16s,
    box-shadow 0.16s;
}
.bank-search:focus-within {
  border-color: var(--accent);
  box-shadow: 0 0 0 2px var(--accent-soft);
}
.bank-search svg {
  flex: none;
  color: var(--portal-muted);
}
.bank-search input {
  width: 100%;
  min-width: 0;
  padding: 0;
  border: 0;
  outline: 0;
  background: transparent;
}
.bank-select {
  position: relative;
  min-width: 0;
}
.bank-select select {
  width: 100%;
  min-height: 42px;
  padding: 8px 32px 8px 10px;
  overflow: hidden;
  border: 1px solid var(--portal-line-strong);
  border-radius: 6px;
  appearance: none;
  background: var(--paper);
  color: var(--ink);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.bank-select svg {
  position: absolute;
  top: 50%;
  right: 10px;
  color: var(--portal-muted);
  pointer-events: none;
  transform: translateY(-50%);
}
.bank-reset {
  display: inline-flex;
  min-height: 42px;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 0 10px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--accent);
  white-space: nowrap;
}
.bank-reset:hover {
  background: var(--accent-soft);
}
.bank-work .bank-row:hover,
.bank-work .bank-row:focus-visible {
  background: light-dark(#e9e6d9, var(--paper-3));
}
.bank-sr {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
.bank-hits {
  margin: 20px 0;
  color: light-dark(#675e51, var(--muted));
  font-size: 13px;
}
.bank-work .bank-row {
  display: grid;
  align-items: center;
  grid-template-columns: 100px 1fr auto;
  gap: 12px;
  border-top: 1px solid light-dark(#dcd6c7, var(--line));
  padding: 17px 10px;
  transition: background 0.18s;
}
.bank-row small {
  display: block;
  color: light-dark(#686357, var(--muted));
  font-size: 12px;
  line-height: 1.8;
}
.bank-row span {
  font-size: 13px;
  color: light-dark(#214385, var(--accent));
}
@media (max-width: 1040px) {
  .bank-controls {
    grid-template-columns:
      minmax(190px, 1.35fr) minmax(122px, 1fr)
      repeat(5, minmax(82px, 0.85fr)) auto;
    gap: 5px;
    font-size: 13px;
  }
  .bank-search {
    padding-inline: 10px;
  }
  .bank-select select {
    padding-inline: 8px 27px;
  }
  .bank-select svg {
    right: 8px;
  }
  .bank-reset {
    padding-inline: 7px;
  }
}
@media (max-width: 920px) {
  .bank-controls {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .bank-search {
    grid-column: 1 / -1;
  }
  .bank-reset {
    grid-column: 1 / -1;
    justify-self: start;
    min-height: 34px;
    padding-inline: 8px 12px;
  }
}
@media (max-width: 700px) {
  .bank-work .bank-row {
    grid-template-columns: 1fr auto;
  }
  .bank-row > small {
    grid-column: 1/-1;
  }
  .bank-work button {
    padding: 6px 9px;
  }
}
</style>
