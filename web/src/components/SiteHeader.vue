<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";

import { BookOpen, House, Moon, NotebookPen, Settings, Sparkles, Sun, Trophy } from 'lucide-vue-next';
import { useTheme } from './useTheme';
import FeatureFinder from './FeatureFinder.vue';

defineProps<{ section: string }>();
const { dark, choose } = useTheme();
const links = [
  ['首页', '/', House, '首页'],
  ['竞赛志', '/contests.html', Trophy, '赛事与真题'],
  ['研习录', '/knowledge.html', BookOpen, '学习资料'],
  ['温故集', '/tools/mistakes/index.html', NotebookPen, '错题本'],
  ['AI问学', '/ai.html', Sparkles, 'AI问学'],
  ['设置', '/tools/settings/index.html', Settings, '设置'],
] as const;
const header = ref<HTMLElement>();
let mobile: MediaQueryList;
const open = ref(false);
const toggle = ref<HTMLButtonElement>();

function close() {
  open.value = false;
}

function dismissOutside(event: Event) {
  if (open.value && !header.value?.contains(event.target as Node)) close();
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === "Escape" && open.value) {
    close();
    toggle.value?.focus();
  }
}

onMounted(() => {
  document.documentElement.classList.add("site-nav-js");
  mobile = matchMedia('(max-width: 760px)');
  mobile.addEventListener('change', close);
  document.addEventListener('pointerdown', dismissOutside);
  document.addEventListener('focusin', dismissOutside);
  document.addEventListener("keydown", onKeydown);
});

onUnmounted(() => {
  mobile.removeEventListener('change', close);
  document.removeEventListener('pointerdown', dismissOutside);
  document.removeEventListener('focusin', dismissOutside);
  document.removeEventListener("keydown", onKeydown);
});
</script>

<template>
  <header ref="header" class="topbar" :data-nav-open="open ? 'true' : 'false'">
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
    <div v-if="open" aria-hidden="true" class="nav-scrim" @click="close" />
    <nav id="site-primary-nav" class="nav" aria-label="主要导航">
      <a
        v-for="[name, href, icon, label] in links"
        :key="href"
        :class="{
          active: section === name,
          'nav-settings': name === '设置',
        }"
        :href="href"
        :aria-current="section === name ? 'page' : undefined"
        @click="close"
      >
        <component :is="icon" :size="19" :stroke-width="1.8" aria-hidden="true" />
        {{ label }}
      </a>
    </nav>
    <FeatureFinder @open="close" />
    <button
      class="theme-toggle"
      type="button"
      :title="dark ? '切换到浅色模式' : '切换到暗色模式'"
      :aria-label="dark ? '切换到浅色模式' : '切换到暗色模式'"
      @click="close(); choose(dark ? 'light' : 'dark')"
    >
      <Sun v-if="dark" :size="20" aria-hidden="true" />
      <Moon v-else :size="20" aria-hidden="true" />
    </button>
  </header>
</template>
