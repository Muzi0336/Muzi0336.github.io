<script setup lang="ts">
import { onMounted, ref } from "vue";

const href = ref("/");
const label = ref("← 返回首页");

function safeReturn(value: string | null) {
  if (!value) return null;
  try {
    const target = new URL(value, location.href);
    if (!/^https?:$/.test(target.protocol)) return null;
    if (target.origin !== location.origin || target.username || target.password) return null;
    return target.href;
  } catch {
    return null;
  }
}

onMounted(() => {
  const target = safeReturn(new URLSearchParams(location.search).get("return"));
  if (!target) return;
  href.value = target;
  label.value = "← 返回刚才的页面";
});
</script>

<template>
  <a id="backLink" class="set-back" :href="href">{{ label }}</a>
</template>
