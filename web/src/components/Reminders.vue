<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from "vue";
import { useRotation } from './useRotation';
import type { Reminder } from "../data/contests";
const props = defineProps<{
  initial: Reminder[];
  next: number;
  limit: number;
  expandable?: boolean;
}>();
const rows = ref(props.initial),
  cursor = ref(0),
  ready = ref(false);
const expanded = ref(false);
const { enabled, track, progress, pause, next, toggle } = useRotation(
  'events', computed(() => !expanded.value && rows.value.length > props.limit),
  () => { cursor.value = cursor.value + props.limit >= rows.value.length ? 0 : cursor.value + props.limit; }, 8000,
);
const visible = computed(() =>
  expanded.value ? rows.value : rows.value.slice(cursor.value, cursor.value + props.limit),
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
  const urgent = /截止|即将|备赛/.test(suffix);
  return {
    date: row.when.replace(/-/g, "."),
    title: suffix ? row.title.slice(0, -suffix.length) : row.title,
    label: suffix,
    tone: urgent ? "urgent" : "open",
  };
}
let frames: { from: number; items: Reminder[] }[] | undefined,
  busy = false,
  timer: ReturnType<typeof setInterval>;
let retryAt = 0;
async function tick() {
  const now = Date.now();
  if (
    now >= props.next && props.next > 0 &&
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
}
onMounted(() => {
  ready.value = true;
  void tick();
  timer = setInterval(tick, 1000);
  document.addEventListener("visibilitychange", tick);
});
onUnmounted(() => {
  clearInterval(timer);
  document.removeEventListener("visibilitychange", tick);
});
</script>
<template>
  <div class="reminder-list">
    <div ref="track" class="rotation-window" @pointerenter="pause" @pointerleave="pause" @focusin="pause" @focusout="pause">
      <Transition name="turn" @before-leave="el => el.setAttribute('inert', '')">
        <div :key="cursor" class="reminder-sheet">
          <article
            v-for="r in visible"
            :key="r.link + r.title"
            class="reminder-item"
            :data-tone="meta(r).tone"
          >
            <div class="reminder-date">
              <time>{{ meta(r).date }}</time>
            </div>
            <div class="reminder-copy">
              <a class="reminder-title" :href="r.link">{{ r.name }}{{ meta(r).title ? ' · ' + meta(r).title : '' }}<span v-if="meta(r).label" class="portal-state" :class="meta(r).tone">{{ meta(r).label }}</span></a>
            </div>
          </article>
        </div>
      </Transition>
      <i v-if="enabled && !expanded && rows.length > limit" class="rotation-progress" :class="{ 'at-start': progress === 0 }" aria-hidden="true" :style="{ transform: 'scaleX(' + progress + ')' }"></i>
    </div>
    <p v-if="ready && !rows.length" class="portal-empty">
      暂无近期提醒。<a class="detail-jump" href="/contests.html#practice">浏览赛事目录 →</a>
    </p>
    <div v-if="ready && rows.length > limit" class="reminder-controls">
      <template v-if="!expanded">
        <span>{{ cursor / limit + 1 }} / {{ Math.ceil(rows.length / limit) }}</span>
        <button type="button" @click="next">下一组 →</button>
        <button type="button" :aria-pressed="!enabled" @click="toggle">{{ enabled ? '暂停轮换' : '继续轮换' }}</button>
      </template>
      <button v-if="expandable" type="button" :aria-expanded="expanded" @click="expanded = !expanded">
        {{ expanded ? '收起提醒' : '展开全部 ' + rows.length + ' 条' }}
      </button>
    </div>
  </div>
</template>
