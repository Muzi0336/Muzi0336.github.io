<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from "vue";
import type { Reminder } from "../data/contests";
const props = defineProps<{
  initial: Reminder[];
  next: number;
  limit: number;
  deferInitial?: boolean;
}>();
const rows = ref(props.deferInitial ? [] : props.initial),
  cursor = ref(0),
  enabled = ref(true),
  ready = ref(false);
const visible = computed(() =>
  rows.value.slice(cursor.value, cursor.value + props.limit),
);
const suffixes = [
  "报名24小时内截止",
  "报名即将截止",
  "报名截止",
  "即将开始",
  "比赛中",
  "报名中",
  "备赛中",
];
function meta(row: Reminder) {
  const suffix = suffixes.find((value) => row.title.endsWith(value)) ?? "";
  const track = suffix ? row.title.slice(0, -suffix.length) : row.title;
  const urgent = /截止|即将|备赛/.test(suffix);
  return {
    date: row.when.replace(/-/g, "."),
    track,
    label: suffix || "待确认",
    tone: urgent ? "urgent" : "open",
  };
}
let frames: { from: number; items: Reminder[] }[] | undefined,
  busy = false,
  timer: ReturnType<typeof setInterval>;
let lastMove = 0,
  retryAt = 0;
function advance() {
  cursor.value =
    cursor.value + props.limit >= rows.value.length
      ? 0
      : cursor.value + props.limit;
  lastMove = Date.now();
}
function toggle() {
  enabled.value = !enabled.value;
  try {
    localStorage.setItem("zyyc.rotate.events", String(enabled.value));
  } catch {}
}
function preference() {
  try { enabled.value = localStorage.getItem('zyyc.rotate.events') !== 'false'; } catch {}
}
async function tick() {
  const now = Date.now();
  if (
    (props.deferInitial || (now >= props.next && props.next > 0)) &&
    !frames &&
    !busy &&
    now >= retryAt
  ) {
    busy = true;
    retryAt = now + 60000;
    try {
      const r = await fetch("/data/timeline.json");
      if (r.ok) frames = await r.json();
    } catch {
    } finally {
      busy = false;
    }
  }
  const current =
    frames?.findLast((f) => f.from <= now)?.items ?? props.initial;
  rows.value = current.filter((r) => r.until > now);
  if (cursor.value >= rows.value.length) cursor.value = 0;
  if (enabled.value && !document.hidden && Date.now() - lastMove >= 12000)
    advance();
}
onMounted(() => {
  preference();
  window.addEventListener('study-records-change', preference);
  ready.value = true;
  lastMove = Date.now();
  void tick();
  timer = setInterval(tick, 1000);
  document.addEventListener("visibilitychange", tick);
});
onUnmounted(() => {
  clearInterval(timer);
  document.removeEventListener("visibilitychange", tick);
  window.removeEventListener('study-records-change', preference);
});
</script>
<template>
  <div class="reminder-list">
    <article
      v-for="r in visible"
      :key="r.link + r.title"
      class="reminder-item"
      :data-tone="meta(r).tone"
    >
      <div class="reminder-date">
        <time>{{ meta(r).date }}</time>
        <small>{{ meta(r).track }}</small>
      </div>
      <div class="reminder-copy">
        <a class="reminder-title" :href="r.link">{{ r.name }} · {{ r.title }}</a>
        <small>{{ meta(r).track }}</small>
      </div>
      <span class="portal-state" :class="meta(r).tone">{{ meta(r).label }}</span>
    </article>
    <p v-if="ready && !rows.length" class="portal-empty">
      暂无有效的近期赛程。
    </p>
  </div>
</template>
