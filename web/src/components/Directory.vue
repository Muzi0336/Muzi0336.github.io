<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import type { Row } from "../data/contests";

const props = defineProps<{
  initial: Row[];
  count: number;
  page: number;
  size: number;
  domains: Array<{ key: string; label: string }>;
}>();
const q = ref("");
const category = ref("");
const state = ref("all");
const all = ref<Row[]>();
const error = ref(false);
const loading = ref(false);
const ready = ref(false);
const filtering = computed(() => !!(q.value.trim() || category.value || state.value !== "all"));
const source = computed(() => (filtering.value ? (all.value ?? []) : props.initial));
const result = computed(() => {
  const needle = q.value.trim().toLowerCase();
  return source.value.filter((row) => {
    if (category.value && row.category !== category.value) return false;
    if (state.value === "active" && row.tone !== "open" && row.tone !== "urgent") return false;
    if (state.value === "deadline" && !Number.isFinite(row.deadlineTime)) return false;
    if (state.value === "pending" && row.tone !== "neutral") return false;
    if (state.value === "ended" && row.tone !== "ended") return false;
    if (!needle) return true;
    return [row.name, row.domain, row.summary, row.sourceLabel, ...row.notices.map((notice) => notice.title),
      ...row.tracks.map((track) => `${track.name} ${track.task}`)]
      .join(" ")
      .toLowerCase()
      .includes(needle);
  });
});
const activeCount = computed(() => source.value.filter((row) => row.tone === "open" || row.tone === "urgent").length);
const deadlineCount = computed(() => source.value.filter((row) => Number.isFinite(row.deadlineTime)).length);
const pendingCount = computed(() => source.value.filter((row) => row.tone === "neutral").length);
const endedCount = computed(() => source.value.filter((row) => row.tone === "ended").length);

async function load() {
  if (!filtering.value || all.value || loading.value) return;
  error.value = false;
  loading.value = true;
  try {
    const response = await fetch("/data/contests.json");
    if (!response.ok) throw Error();
    all.value = await response.json();
  } catch {
    error.value = true;
  } finally {
    loading.value = false;
  }
}

function setCategory(value: string) {
  category.value = value;
  void load();
}

function setState(value: string) {
  state.value = value;
  void load();
}

function isOpen(index: number) {
  return filtering.value ? index === 0 : index === 0 && props.page === 1;
}

onMounted(() => {
  ready.value = true;
});
</script>

<template>
  <div v-if="ready" class="contest-directory-toolbar">
    <div class="contest-directory-categories" role="group" aria-label="赛事分类">
      <button type="button" :aria-pressed="category === ''" @click="setCategory('')">
        全部 <b>{{ source.length }}</b>
      </button>
      <button
        v-for="item in domains"
        :key="item.key"
        type="button"
        :aria-pressed="category === item.key"
        @click="setCategory(item.key)"
      >
        {{ item.label }} {{ source.filter((row) => row.category === item.key).length }}
      </button>
    </div>
    <label class="contest-directory-search">
      <span>搜索赛事</span>
      <input
        v-model="q"
        type="search"
        placeholder="赛事、赛道或关键词"
        autocomplete="off"
        aria-label="搜索赛事或赛道"
        @input="load"
      />
    </label>
    <div class="contest-directory-filters" role="group" aria-label="筛选赛事状态">
      <button type="button" :aria-pressed="state === 'all'" @click="setState('all')">全部</button>
      <button type="button" :aria-pressed="state === 'active'" @click="setState('active')">当前 {{ activeCount }}</button>
      <button type="button" :aria-pressed="state === 'deadline'" @click="setState('deadline')">报名截止 {{ deadlineCount }}</button>
      <button type="button" :aria-pressed="state === 'pending'" @click="setState('pending')">待补充 {{ pendingCount }}</button>
      <button type="button" :aria-pressed="state === 'ended'" @click="setState('ended')">已结束 {{ endedCount }}</button>
    </div>
    <span class="contest-directory-summary" aria-live="polite">
      {{ loading ? "正在读取目录…" : error ? "目录未能加载。" : `${result.length} 项赛事` }}
    </span>
    <button v-if="error" class="text-link" type="button" @click="load">重试</button>
  </div>

  <details
    v-for="(row, index) in result"
    :key="row.id"
    class="contest-entry"
    :data-contest-row="row.id"
    :open="isOpen(index)"
  >
    <summary class="contest-entry-summary">
      <span class="contest-entry-name">
        <h3>{{ row.name }}</h3>
        <small>
          {{ row.domain }} · {{ row.tracks.length }} 个赛道 ·
          {{ row.tracks.filter((track) => track.timeline.length).length }}/{{ row.tracks.length }} 有赛程 ·
          {{ row.notices.length }} 条公告
          · {{ row.sourceLabel }}
        </small>
      </span>
      <span class="contest-entry-now"><small>最近节点</small><b>{{ row.nextNode }}</b></span>
      <span class="portal-state" :class="row.tone">{{ row.statusLabel }}</span>
      <span class="contest-entry-updated">{{ row.noticedAt }}</span>
    </summary>
    <div class="contest-entry-body">
      <div class="contest-entry-head">
        <div>
          <p>{{ row.summary }}</p>
          <span class="contest-entry-stats">{{ row.stats.join(" · ") }}</span>
        </div>
        <span class="contest-entry-audit">{{ row.audit }}</span>
      </div>

      <div class="track-list">
        <div v-for="track in row.tracks" :key="track.id" class="track-entry">
          <div :id="track.id" class="track-row">
            <div class="track-main">
              <a v-if="track.href" :href="track.href"><b>{{ track.name }}</b></a>
              <b v-else>{{ track.name }}</b>
              <span>{{ track.task || "该赛道说明待补充。" }}</span>
              <small class="track-node">{{ track.nextNode }}</small>
            </div>
            <span class="portal-state" :class="track.tone">{{ track.statusLabel }}</span>
          </div>
          <details class="track-timeline">
            <summary>查看进度时间线 <span>{{ track.timeline.length }} 个节点</span></summary>
            <ol class="track-timeline-list">
              <li v-for="item in track.timeline" :key="item.href + item.label" class="track-timeline-row">
                <time>{{ item.time }}</time>
                <span class="track-timeline-phase">{{ item.phase }}</span>
                <span class="track-timeline-label">{{ item.label }}</span>
                <span class="portal-state" :class="item.tone">{{ item.status }}</span>
                <a :href="item.href">公告</a>
              </li>
            </ol>
          </details>
        </div>
      </div>

      <section v-if="row.notices.length" class="contest-notices">
        <div class="contest-notices-head"><h4>最近公告</h4><span>显示最近 {{ row.notices.length }} 条</span></div>
        <div class="contest-notice-list">
          <article v-for="notice in row.notices" :key="notice.id" class="contest-notice-row">
            <div><h5><a :href="notice.href">{{ notice.title }}</a></h5><p>{{ row.domain }}</p></div>
            <div class="contest-notice-meta">
              <span class="portal-state" :class="notice.tone">{{ notice.status }}</span>
              <time>{{ notice.time }}</time>
            </div>
          </article>
        </div>
      </section>

      <div class="common-resources">
        <h4>通用备战资料</h4>
        <div class="contest-link-list">
          <a class="contest-link" :href="row.entryHref">
            <b>赛事主通知</b><span>{{ row.entryLabel }}</span><em>打开</em>
          </a>
        </div>
      </div>
      <p class="contest-source">
        赛事来源：<a :href="row.entryHref">{{ row.sourceLabel }}</a> · {{ row.deadlineLabel }} · {{ row.nextNode }} · {{ row.noticedAt }}
      </p>
    </div>
  </details>

  <nav v-if="ready && !filtering" class="pages directory-island-pages" aria-label="目录分页">
    <a
      v-for="n in Math.ceil(count / size)"
      :key="n"
      :aria-current="page === n ? 'page' : undefined"
      :href="n === 1 ? '/contests.html#practice' : `/contests/page/${n}.html#practice`"
      >{{ n }}</a
    >
  </nav>
</template>

<style scoped>
.directory-island-pages {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding-top: 18px;
}

.directory-island-pages a {
  display: inline-grid;
  place-items: center;
  min-width: 36px;
  height: 36px;
  border: 1px solid var(--portal-line-strong);
  color: var(--portal-ink);
  text-decoration: none;
}

.directory-island-pages a[aria-current="page"] {
  background: var(--portal-ink);
  color: var(--portal-paper);
}
</style>
