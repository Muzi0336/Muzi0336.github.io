<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from "vue";
import { Check, RotateCcw, ChevronLeft, ChevronRight } from "lucide-vue-next";
import { reviewRows, advanceReview, type ReviewRow } from "../records/review";

const rows = ref<ReviewRow[]>([]);
const loaded = ref(false);
const message = ref("");
const saving = ref(false);
const query = ref("");
const filter = ref("all");
const category = ref("all");
const page = ref(0);

const labels = { due: "今天复习", later: "稍后复习", mastered: "已掌握" };
const categories = computed(() => [...new Set(rows.value.map((row) => row.category))]);
const filtered = computed(() =>
  rows.value.filter(
    (row) =>
      (filter.value === "all" || row.state === filter.value) &&
      (category.value === "all" || row.category === category.value) &&
      row.label.toLowerCase().includes(query.value.toLowerCase()),
  ),
);
const pageCount = computed(() => Math.max(1, Math.ceil(filtered.value.length / 30)));
const visible = computed(() => filtered.value.slice(page.value * 30, (page.value + 1) * 30));
const dueCount = computed(() => rows.value.filter((row) => row.state === "due").length);
const masteredCount = computed(() => rows.value.filter((row) => row.state === "mastered").length);
const categoryStats = computed(() =>
  categories.value.map((name) => {
    const items = rows.value.filter((row) => row.category === name);
    return {
      name,
      total: items.length,
      due: items.filter((row) => row.state === "due").length,
      mastered: items.filter((row) => row.state === "mastered").length,
    };
  }),
);

let reading = false;
let disposed = false;
let timer: ReturnType<typeof setInterval>;

async function load() {
  if (reading || disposed) return;
  reading = true;
  try {
    rows.value = reviewRows(await window.StudyRecords.snapshot());
    loaded.value = true;
    page.value = Math.min(page.value, pageCount.value - 1);
  } catch {
    message.value = "无法读取本机记录，原记录仍保留。可在设置中导出备份后重试。";
  } finally {
    reading = false;
  }
}

function resetPage() {
  page.value = 0;
}

function pickCategory(name: string) {
  category.value = name;
  query.value = "";
  filter.value = "all";
  resetPage();
}

async function update(row: ReviewRow, action: "master" | "again") {
  saving.value = true;
  try {
    await window.StudyRecords.merge((entries) => {
      const progress = JSON.parse(entries["mistakes.review.v1"] ?? "{}");
      if (!progress || typeof progress !== "object" || Array.isArray(progress)) throw Error("复习进度格式无效");
      progress[row.key] = advanceReview(progress[row.key], action, Date.now());
      return { entries: { ...entries, "mistakes.review.v1": JSON.stringify(progress) }, result: true };
    });
    message.value = action === "master" ? `${row.label}：已更新复习安排。` : `${row.label}：已放回今天的复习清单。`;
    await load();
  } catch {
    message.value = "保存未完成，请重试。";
  } finally {
    saving.value = false;
  }
}

function due(row: ReviewRow) {
  return row.state === "later"
    ? new Intl.DateTimeFormat("zh-CN", { timeZone: "Asia/Shanghai", month: "numeric", day: "numeric" }).format(new Date(row.progress.due))
    : labels[row.state];
}

onMounted(() => {
  void load();
  window.addEventListener("study-records-change", load);
  window.addEventListener("pageshow", load);
  window.addEventListener("focus", load);
  timer = setInterval(() => {
    if (!document.hidden) void load();
  }, 60000);
});

onUnmounted(() => {
  disposed = true;
  clearInterval(timer);
  window.removeEventListener("study-records-change", load);
  window.removeEventListener("pageshow", load);
  window.removeEventListener("focus", load);
});
</script>

<template>
  <section class="hero review-hero">
    <div class="hero-left">
      <div class="eyebrow">本机记录 / REVIEW</div>
      <h1>错题本</h1>
      <p class="lede">复习间隔：1 天、3 天、7 天。</p>
      <p class="summary-line" aria-live="polite">
        {{ loaded ? `${rows.length} 道错题，${dueCount} 道今天需要复习。` : message || "正在读取本地复习记录…" }}
      </p>
      <a v-if="dueCount" class="ink-action" href="#review" @click="query = ''; pickCategory('all'); filter = 'due'; resetPage()">只看今天到期的 {{ dueCount }} 题 ↓</a>
      <a v-else-if="rows.length" class="paper-action" href="/contests.html#papers">继续练习 ↗</a>
    </div>
    <div class="hero-stats" aria-label="错题统计">
      <div class="hero-stat"><div class="n">{{ loaded ? rows.length : "—" }}</div><div class="l">错题总数</div></div>
      <div class="hero-stat"><div class="n">{{ loaded ? dueCount : "—" }}</div><div class="l">今天复习</div></div>
      <div class="hero-stat"><div class="n">{{ loaded ? masteredCount : "—" }}</div><div class="l">已掌握</div></div>
    </div>
  </section>

  <section v-if="rows.length" class="cat-grid" aria-label="错题分类">
    <button class="cat-card" :aria-pressed="category === 'all'" :class="{ active: category === 'all' }" type="button" @click="pickCategory('all')">
      <span class="cat-top">
        <span><span class="cat-kicker">ALL RECORDS</span><span class="cat-name">全部错题</span></span>
        <span class="cat-total">{{ rows.length }} 道</span>
      </span>
      <span class="cat-count"><b>{{ dueCount }}</b><span>今天复习</span></span>
      <span class="cat-bar"><i :style="{ width: rows.length ? `${Math.round((masteredCount / rows.length) * 100)}%` : '0%' }"></i></span>
      <span class="cat-open">打开复习队列 <span>按 1 / 3 / 7 天安排</span></span>
    </button>
    <button v-for="item in categoryStats" :key="item.name" class="cat-card" :aria-pressed="category === item.name" :class="{ active: category === item.name }" type="button" @click="pickCategory(item.name)">
      <span class="cat-top">
        <span><span class="cat-kicker">WRONG ANSWERS</span><span class="cat-name">{{ item.name }}</span></span>
        <span class="cat-total">{{ item.total }} 道</span>
      </span>
      <span class="cat-count"><b>{{ item.due }}</b><span>今天复习</span></span>
      <span class="cat-split"><span>已掌握 <b>{{ item.mastered }}</b></span><span>总计 <b>{{ item.total }}</b></span></span>
      <span class="cat-bar"><i :style="{ width: item.total ? `${Math.round((item.mastered / item.total) * 100)}%` : '0%' }"></i></span>
      <span class="cat-open">查看这一类 <span>{{ item.name }}</span></span>
    </button>
  </section>

  <section class="detail review-detail">
    <div v-if="rows.length" class="detail-head">
      <div>
        <div class="k">REVIEW QUEUE</div>
        <h2>{{ category === "all" ? "全部错题" : category }}</h2>
        <div class="detail-counts">
          <span><b>{{ filtered.length }}</b> 道记录</span>
          <span><b>{{ dueCount }}</b> 道今天复习</span>
        </div>
      </div>
      <div class="detail-actions review-controls controls">
        <input v-model="query" type="search" aria-label="搜索错题" placeholder="搜索错题" @input="resetPage" />
        <select v-model="filter" aria-label="复习状态" @change="resetPage">
          <option value="all">全部状态</option>
          <option value="due">今天复习</option>
          <option value="later">稍后复习</option>
          <option value="mastered">已掌握</option>
        </select>
        <select v-model="category" aria-label="题目分类" @change="resetPage">
          <option value="all">全部分类</option>
          <option v-for="name in categories" :key="name" :value="name">{{ name }}</option>
        </select>
      </div>
    </div>

    <p class="review-status" role="status">{{ message }}</p>
    <div id="review" class="wlist" :aria-busy="saving">
      <article v-for="row in visible" :key="row.key" class="wrow review-row" :data-review-key="row.key">
        <div class="wrow-main">
          <div class="wrow-meta">
            <span>{{ row.category }}</span>
            <span class="dot"></span>
            <span class="review-stage">{{ due(row) }}</span>
            <span class="review-stage">复习 {{ row.progress.stage }}/3</span>
          </div>
          <a class="wrow-title" :href="row.href">{{ row.label }}</a>
          <div class="wrow-tags">
            <span class="wtag">{{ row.progress.mastered ? "已掌握" : "待复习" }}</span>
          </div>
        </div>
        <div class="wrow-actions review-actions">
          <button class="wbtn primary" :disabled="saving || row.progress.mastered" title="记住了" :aria-label="`记住了：${row.label}`" @click="update(row, 'master')">
            <Check :size="16" /> 记住了
          </button>
          <button class="wbtn" :disabled="saving" title="再练一次" :aria-label="`再练一次：${row.label}`" @click="update(row, 'again')">
            <RotateCcw :size="16" /> 再练一次
          </button>
        </div>
      </article>
      <div v-if="loaded && !filtered.length" class="empty">
        <template v-if="rows.length">
          没有符合条件的错题。
          <button type="button" class="reset-search" @click="query = ''; filter = 'all'; pickCategory('all')">查看全部错题</button>
        </template>
        <template v-else>
          <h2>还没有错题</h2>
          <p>做题时选择“加入错题本”，这里就会出现复习任务。</p>
          <a class="ink-action" href="/contests.html#papers">去练竞赛真题 →</a>
        </template>
      </div>
    </div>

    <nav v-if="pageCount > 1" class="review-pager" aria-label="错题分页">
      <button class="wbtn" title="上一页" aria-label="上一页" :disabled="page === 0" @click="page--"><ChevronLeft :size="16" /></button>
      <span>{{ page + 1 }} / {{ pageCount }}</span>
      <button class="wbtn" title="下一页" aria-label="下一页" :disabled="page >= pageCount - 1" @click="page++"><ChevronRight :size="16" /></button>
    </nav>
  </section>
</template>

<style scoped>
.review-hero {
  padding-top: 44px;
}

.review-controls {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  justify-content: flex-end;
}

.review-controls input,
.review-controls select {
  min-height: 38px;
  padding: 8px 10px;
  border: 1px solid var(--line-2);
  border-radius: 0;
  background: var(--paper-2);
  color: var(--ink);
  font: inherit;
}

.review-controls input {
  width: min(230px, 100%);
}

.review-status {
  min-height: 1.8em;
  margin: 12px 0 0;
  color: var(--muted);
  font-size: 12px;
}

.review-detail {
  display: block;
}

.review-row {
  align-items: center;
}

.review-actions {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  justify-content: flex-end;
  min-width: 240px;
}

.review-actions .wbtn,
.review-pager .wbtn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
}

.review-pager {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 22px;
  color: var(--muted);
  font-family: var(--mono);
  font-size: 11px;
}

@media (max-width: 820px) {
  .review-hero {
    padding-top: 42px;
  }

  .review-controls {
    width: 100%;
    justify-content: stretch;
  }

  .review-controls input,
  .review-controls select {
    flex: 1 1 100%;
    width: 100%;
  }

  .review-actions {
    justify-content: flex-start;
    min-width: 0;
  }
}
</style>
