<script setup lang="ts">
import { ref, onMounted, onUnmounted } from "vue";
import { reviewRows } from "../records/review";

const total = ref<number | null>(null);
const due = ref<number | null>(null);
const mastered = ref<number | null>(null);
const message = ref("正在读取本地复习记录。");
let disposed = false;

async function load() {
  try {
    const rows = reviewRows(await window.StudyRecords.snapshot());
    total.value = rows.length;
    due.value = rows.filter((row) => row.state === "due").length;
    mastered.value = rows.filter((row) => row.progress.mastered).length;
    message.value = rows.length
      ? `本机共有 ${rows.length} 道错题，今天需要复习 ${due.value} 道。`
      : "当前还没有本地错题记录，先完成练习再回来复习。";
  } catch {
    if (!disposed) message.value = "无法读取本机复习记录，原记录仍保留。";
  }
}

onMounted(() => {
  void load();
  window.addEventListener("study-records-change", load);
  window.addEventListener("pageshow", load);
});

onUnmounted(() => {
  disposed = true;
  window.removeEventListener("study-records-change", load);
  window.removeEventListener("pageshow", load);
});
</script>

<template>
  <div class="review-layout">
    <div class="review-summary">
      <p class="review-message" aria-live="polite">{{ message }}</p>
    </div>
    <div class="review-metrics" aria-live="polite">
      <div class="review-metric"><b>{{ total ?? "—" }}</b><span>本地错题</span></div>
      <div class="review-metric"><b>{{ due ?? "—" }}</b><span>今天复习</span></div>
      <div class="review-metric"><b>{{ mastered ?? "—" }}</b><span>已掌握</span></div>
    </div>
  </div>
</template>
