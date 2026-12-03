<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from "vue";

type Scene = {
  icon: "code" | "chat";
  label: string;
  sample: string;
  code: string;
  question: string;
  answer: string;
};
const scenes: Scene[] = [
  {
    icon: "code",
    label: "失败代码",
    sample: "Igopt]vzun → HelloWorld",
    code: "for i, ch in enumerate(s):\n    out.append(chr(ord(ch) - i))",
    question: "“为什么第一位出来是 I，不是 H？”",
    answer: "密文 I 的 ASCII 是 73，明文 H 是 72。enumerate 从 0 开始，第一轮 i=0，所以只减了 0；题面第 1 位应减 1。改成 i + 1，或 enumerate(s, start=1)。",
  },
  {
    icon: "chat",
    label: "问 AI · 位置基准",
    sample: "BDF → ABC",
    code: "for i, ch in enumerate(s, start=1):\n    out.append(chr(ord(ch) - i))",
    question: "“第二组样例 BDF，这样写能还原成 ABC 吗？”",
    answer: "能。B=66 减 1 得 A=65，D 减 2 得 B，F 减 3 得 C。start=1 与题面位置一致，每一位都减去自己的 1-based 位置。",
  },
];
const sceneIndex = ref(0);
const phase = ref("static");
const enhanced = ref(false);
const questionVisible = ref(false);
const answerVisible = ref(false);
const answerText = ref(scenes[0].answer);
const actionState = ref("");
const pointerState = ref("");
const scene = computed(() => scenes[sceneIndex.value]);
const codeLines = computed(() => scene.value.code.split("\n"));
let timers: ReturnType<typeof setTimeout>[] = [];
let streamTimer: ReturnType<typeof setInterval> | undefined;
let paused = true;
let destroyed = false;
let observer: IntersectionObserver | undefined;
let visibilityHandler: (() => void) | undefined;

function clearTimers() {
  timers.forEach(clearTimeout);
  timers = [];
  if (streamTimer) clearInterval(streamTimer);
  streamTimer = undefined;
}

function later(callback: () => void, delay: number) {
  const timer = setTimeout(() => {
    timers = timers.filter((item) => item !== timer);
    if (!destroyed && !paused) callback();
  }, delay);
  timers.push(timer);
}

function resetScene(index: number) {
  sceneIndex.value = index;
  questionVisible.value = false;
  answerVisible.value = false;
  answerText.value = "";
  actionState.value = "";
  pointerState.value = "";
}

function streamAnswer() {
  answerVisible.value = true;
  phase.value = "streaming";
  let offset = 0;
  streamTimer = setInterval(() => {
    if (destroyed || paused) return;
    offset += 1;
    answerText.value = scene.value.answer.slice(0, offset);
    if (offset < scene.value.answer.length) return;
    if (streamTimer) clearInterval(streamTimer);
    streamTimer = undefined;
    answerText.value = scene.value.answer;
    phase.value = "hold";
    later(() => startScene((sceneIndex.value + 1) % scenes.length), 3000);
  }, 28);
}

function startScene(index: number) {
  if (paused || destroyed) return;
  clearTimers();
  resetScene(index);
  enhanced.value = true;
  phase.value = "approach";
  requestAnimationFrame(() => {
    if (paused || destroyed) return;
    pointerState.value = "is-approaching";
    later(() => {
      actionState.value = "is-pressed";
      later(() => {
        actionState.value = "is-gone is-pressed";
        pointerState.value = "is-gone";
        questionVisible.value = true;
        phase.value = "question";
        later(streamAnswer, 300);
      }, 150);
    }, 680);
  });
}

function syncPause(next: boolean) {
  if (paused === next) return;
  paused = next;
  if (paused) {
    clearTimers();
    phase.value = "paused";
  } else {
    startScene(sceneIndex.value);
  }
}

onMounted(() => {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  paused = false;
  startScene(0);
  visibilityHandler = () => syncPause(document.hidden);
  document.addEventListener("visibilitychange", visibilityHandler);
  const root = document.querySelector("[data-home-ai-stage]");
  if ("IntersectionObserver" in window && root) {
    observer = new IntersectionObserver((entries) => {
      syncPause(!entries[0]?.isIntersecting);
    }, { threshold: 0.15 });
    observer.observe(root);
  }
});

onUnmounted(() => {
  destroyed = true;
  clearTimers();
  observer?.disconnect();
  if (visibilityHandler) document.removeEventListener("visibilitychange", visibilityHandler);
});
</script>

<template>
  <div
    class="home-ai-stage"
    :class="{ 'is-enhanced': enhanced }"
    data-home-ai-stage
    :data-scene="sceneIndex"
    :data-phase="phase"
  >
    <div class="home-ai-code">
      <div class="home-ai-code-head">
        <span>{{ scene.label }}</span>
        <span>{{ sceneIndex + 1 }} / {{ scenes.length }}</span>
      </div>
      <p class="home-ai-sample"><span>样例</span><code>{{ scene.sample }}</code></p>
      <pre><code><span v-for="(line, index) in codeLines" :key="index" class="home-ai-code-line"><span class="home-ai-line-number" aria-hidden="true">{{ index + 1 }}</span><span class="home-ai-code-text">{{ line }}</span></span></code></pre>
    </div>

    <div class="home-ai-conversation">
      <p class="home-ai-question" :class="{ 'is-visible': questionVisible }">{{ scene.question }}</p>
      <p class="home-ai-answer" :class="{ 'is-visible': answerVisible }">{{ answerText }}</p>
    </div>

    <span class="home-ai-action" :class="actionState" :data-icon="scene.icon" aria-hidden="true">
      <svg v-if="scene.icon === 'code'" class="home-ai-action-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7">
        <path d="m8 7-5 5 5 5M16 7l5 5-5 5M14 3l-4 18" />
      </svg>
      <svg v-else class="home-ai-action-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7">
        <path d="M5 5h14v10H9l-4 4V5Z" />
        <path d="M9 9h6M9 12h4" />
      </svg>
      <b>AI</b>
    </span>
    <span class="home-ai-pointer" :class="pointerState" aria-hidden="true">
      <svg viewBox="0 0 18 22" fill="currentColor"><path d="M1 1v17l4.8-4.2L9 21l3-1.3-3.2-7H16Z" /></svg>
    </span>
    <p class="sr-only">{{ scene.answer }}</p>
  </div>
</template>
