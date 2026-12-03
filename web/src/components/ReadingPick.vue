<script setup lang="ts">
import { ref, onMounted, onUnmounted } from "vue";
import { ChevronRight, Pause, Play } from "lucide-vue-next";
const props = defineProps<{
  group: "courses" | "practice";
  items: { name: string; href: string }[];
}>();
const index = ref(0),
  enabled = ref(false),
  ready = ref(false);
let timer: ReturnType<typeof setInterval>;
function next() {
  index.value = (index.value + 1) % props.items.length;
}
function toggle() {
  enabled.value = !enabled.value;
  try {
    localStorage.setItem("zyyc.rotate." + props.group, String(enabled.value));
  } catch {}
}
onMounted(() => {
  const preference = () => {
  try {
    enabled.value =
      localStorage.getItem("zyyc.rotate." + props.group) !== "false";
  } catch {}
  };
  preference();
  window.addEventListener('study-records-change', preference);
  stopPreference = () => window.removeEventListener('study-records-change', preference);
  ready.value = true;
  timer = setInterval(() => {
    if (enabled.value && !document.hidden) next();
  }, 15000);
});
let stopPreference = () => {};
onUnmounted(() => { clearInterval(timer); stopPreference(); });
</script>
<template>
  <div class="row">
    <a :href="items[index].href">{{ items[index].name }}</a>
    <div v-if="ready" class="controls">
      <button
        class="icon"
        :title="enabled ? '暂停轮换' : '恢复轮换'"
        :aria-label="enabled ? '暂停轮换' : '恢复轮换'"
        @click="toggle"
      >
        <component :is="enabled ? Pause : Play" :size="16" /></button
      ><button class="icon" title="下一项" aria-label="下一项" @click="next">
        <ChevronRight :size="16" />
      </button>
    </div>
  </div>
</template>
