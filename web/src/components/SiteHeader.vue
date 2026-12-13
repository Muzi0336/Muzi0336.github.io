<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";

import FeatureFinder from './FeatureFinder.vue';

defineProps<{ section: string }>();
const labels: Record<string, string> = { 竞赛志: '赛事与真题', 研习录: '学习资料', 温故集: '错题本' };
const links = [
  ["首页", "/"],
  ["竞赛志", "/contests.html"],
  ["研习录", "/knowledge.html"],
  ["温故集", "/tools/mistakes/index.html"],
  ["AI问学", "/ai.html"],
  ["设置", "/tools/settings/index.html"],
];
const open = ref(false);
const toggle = ref<HTMLButtonElement>();

function close() {
  open.value = false;
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === "Escape" && open.value) {
    close();
    toggle.value?.focus();
  }
}

onMounted(() => {
  document.documentElement.classList.add("site-nav-js");
  document.addEventListener("keydown", onKeydown);
});

onUnmounted(() => {
  document.removeEventListener("keydown", onKeydown);
});
</script>

<template>
  <header class="topbar" :data-nav-open="open ? 'true' : 'false'">
    <a class="brand" href="/" title="朝云暮辞首页">
      <svg viewBox="0 0 36 36" aria-hidden="true" fill="currentColor"><path d="M2 33V16a16 16 0 0 1 32 0v17H24V16a6 6 0 0 0-12 0v17Z"/><path fill="#ee5827" d="M14 33V23h8v10z"/></svg>
      <span class="brand-text"><b>朝云暮辞</b><small>COMPETITION ATLAS</small></span>
    </a>
    <button
      ref="toggle"
      class="nav-toggle"
      type="button"
      aria-controls="site-primary-nav"
      :aria-expanded="open"
      :aria-label="open ? '关闭导航菜单' : '打开导航菜单'"
      :title="open ? '关闭导航菜单' : '打开导航菜单'"
      @click="open = !open"
    >
      <span class="nav-toggle-mark" aria-hidden="true"><i></i><i></i><i></i></span>
    </button>
    <nav id="site-primary-nav" class="nav" aria-label="主要导航">
      <a
        v-for="[name, href] in links"
        :key="href"
        :class="{
          active: section === name,
          'nav-settings': name === '设置',
        }"
        :href="href"
        :aria-current="section === name ? 'page' : undefined"
        @click="close"
      >
        {{ labels[name] ?? name }}
      </a>
    </nav>
    <FeatureFinder @open="close" />
  </header>
</template>
