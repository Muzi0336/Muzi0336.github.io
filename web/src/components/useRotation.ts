import { onMounted, onUnmounted, ref, watch, type Ref } from 'vue';

// One clock drives both the visible progress line and the slide change.
export function useRotation(group: 'events' | 'courses' | 'practice', available: Ref<boolean>, advance: () => void, duration: number) {
  const key = `zyyc.rotate.${group}`;
  const enabled = ref(false);
  const track = ref<HTMLElement>();
  const paused = ref(false);
  const progress = ref(0);
  let last = 0;
  let timer: ReturnType<typeof setInterval> | undefined;
  function reset() {
    progress.value = 0;
    last = performance.now();
  }
  function pause() {
    // Focus and pointer pseudo-classes settle after the event dispatch.
    queueMicrotask(syncPause);
  }
  function syncPause() {
    paused.value = document.hidden || !!track.value?.matches(':focus-within, :hover');
    last = performance.now();
  }
  function next() {
    reset();
    advance();
  }
  function tick() {
    const now = performance.now();
    if (!paused.value && !document.hidden) {
      progress.value += (now - last) / duration;
      if (progress.value >= 1) next();
    }
    last = now;
  }
  function preference() {
    const auto = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    try {
      const saved = localStorage.getItem(key);
      enabled.value = saved === null ? auto : saved === 'true';
    } catch { enabled.value = auto; }
  }
  function toggle() {
    enabled.value = !enabled.value;
    try { localStorage.setItem(key, String(enabled.value)); } catch {}
  }
  watch([enabled, available], () => {
    clearInterval(timer);
    if (!available.value) reset();
    if (enabled.value && available.value) {
      pause();
      timer = setInterval(tick, 125);
    }
  });
  onMounted(() => {
    preference();
    window.addEventListener('study-records-change', preference);
    document.addEventListener('visibilitychange', pause);
  });
  onUnmounted(() => {
    clearInterval(timer);
    window.removeEventListener('study-records-change', preference);
    document.removeEventListener('visibilitychange', pause);
  });
  return { enabled, track, progress, pause, next, toggle };
}
