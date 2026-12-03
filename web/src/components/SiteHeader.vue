<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";

defineProps<{ section: string }>();
const links = [
  ["首页", "/"],
  ["竞赛志", "/contests.html"],
  ["研习录", "/knowledge.html"],
  ["温故集", "/tools/mistakes/index.html"],
  ["AI问学", "/ai.html"],
  ["设置", "/tools/settings/index.html"],
];
const open = ref(false);

function close() {
  open.value = false;
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === "Escape" && open.value) close();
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
      <svg viewBox="0 0 30 30" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
        <path d="M10 4H4v22h6M20 4h6v22h-6" />
        <path d="M17.5 9.5 12.5 20.5" stroke-width="1.6" />
      </svg>
      <span class="brand-text"><b>朝云暮辞</b><small>Zhaoyun Muci</small></span>
    </a>
    <button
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
        {{ name }}
      </a>
    </nav>
  </header>
</template>
