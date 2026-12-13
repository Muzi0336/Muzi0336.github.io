<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue';
import { autoKey, enabled, config } from '../data/diagnose';
const active = ref(false),
  message = ref('');
const emit = defineEmits<{ change: [active: boolean] }>();
function sync() {
  active.value = enabled();
  emit('change', active.value);
}
function change(e: Event) {
  const cfg = config();
  message.value = '';
  try {
    if (active.value) localStorage.removeItem(autoKey);
    else if (!cfg.baseUrl || !cfg.apiKey || !cfg.model) message.value = '请先保存 AI 配置';
    else if (
      confirm(
        `运行失败、输出不符或确认做错后，将自动发送题面、当前代码、测试输入、输出与错误信息到 ${cfg.baseUrl}（${cfg.model}）。这会消耗你的 API 额度，可能收费。确认开启？`,
      )
    )
      localStorage.setItem(autoKey, cfg.baseUrl);
  } catch {
    message.value = '设置未保存';
  }
  sync();
  (e.target as HTMLInputElement).checked = active.value;
}
onMounted(() => {
  sync();
  window.addEventListener('storage', sync);
  window.addEventListener('ai-config', sync);
});
onUnmounted(() => {
  window.removeEventListener('storage', sync);
  window.removeEventListener('ai-config', sync);
});
</script>
<template>
  <label class="auto-diagnose"
    ><input type="checkbox" :checked="active" @change="change" /> AI 自动诊断
    <small role="status">{{ message }}</small></label
  >
</template>
<style>
.auto-diagnose {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  cursor: pointer;
}
.auto-diagnose input[type='checkbox'] {
  width: 15px;
  height: 15px;
  accent-color: #2449aa;
}
</style>
