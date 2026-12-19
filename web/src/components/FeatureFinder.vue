<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue';
import { ArrowUpRight, Search, X } from 'lucide-vue-next';

const emit = defineEmits<{ open: [] }>();
const destinations = [
  ['竞赛', '赛事目录', '/contests.html#practice', '竞赛志 赛道 比赛 搜索 报名'],
  ['竞赛', '近期赛程', '/contests.html#notices', '比赛 时间 报名 截止 提醒'],
  ['竞赛', '公告档案', '/contests/archive.html', '通知 历史 时间线'],
  ['竞赛', '蓝桥杯历年真题', '/problems/lanqiao/index.html', '省赛 国赛 题库 算法题 练习 lanqiao'],
  ['竞赛', '计算机挑战赛语言题库', '/problems/contest/languages.html#languages', '计挑 真题 编程 算法题 程序设计 python java c++'],
  ['竞赛', '计算机挑战赛 C 语言真题', '/problems/contest/index.html', '计挑 题库 程序设计 单选 编程题'],
  ['竞赛', '计算机挑战赛 C++ 真题', '/problems/contest/cpp/index.html', '计挑 cpp'],
  ['竞赛', '计算机挑战赛 Java 真题', '/problems/contest/java/index.html', '计挑'],
  ['竞赛', '计算机挑战赛 Python 真题', '/problems/contest/python/index.html', '计挑'],
  ['复习', '错题本', '/tools/mistakes/index.html', '温故集 错题复习 记录 队列'],
  ['学习资料', '通用算法题库', '/problems/algorithm/index.html', '研习录 基础 练习 训练'],
  ['学习资料', '算法动画', '/problems/algorithm/lab.html', '演示 可视化 排序 搜索'],
  ['学习资料', '算法文档', '/problems/algorithm/learn.html', '语法 章节'],
  ['学习资料', '算法竞赛教程', '/articles/algorithm-competition/index.html', '算法基础 搜索 排序 动态规划 图论'],
  ['学习资料', '数据结构', '/articles/data-structures/index.html', '教程 链表 栈 队列 树'],
  ['学习资料', '前端开发', '/articles/frontend/index.html', '教程 HTML CSS JavaScript'],
  ['学习资料', '全栈开发', '/articles/fullstack/index.html', '教程 React Next.js Git 博客'],
  ['学习资料', '上游教程正文', '/tutorials/index.html', 'MDN python cppreference Microsoft C C++ C# HTML CSS JavaScript 教程 文档 正文 教材'],
  ['学习资料', '教程与文档', '/knowledge.html#tutorials', '研习录 笔记'],
  ['学习资料', '算法学习路径', '/problems/algorithm/paths.html', '分类 路线'],
  ['学习资料', '全部章节索引', '/knowledge.html#notes', '笔记 教程'],
  ['学习资料', '校内课程', '/knowledge.html#courses', '学校 专业'],
  ['工具', 'AI 问学', '/ai.html#demo', '人工智能 提示 追问 答疑'],
  ['设置', '页面外观', '/tools/settings/index.html#appearance', '主题 夜间 深色 暗色 浅色 配色 跟随系统'],
  ['设置', '配置 AI 接口', '/tools/settings/index.html#ai', '密钥 模型 key'],
  ['设置', '学习偏好', '/tools/settings/index.html#profile', '专业 轮换'],
  ['设置', '备份与恢复', '/tools/settings/index.html#data', '导入 导出 数据 缓存'],
];
const dialog = ref<HTMLDialogElement>();
const input = ref<HTMLInputElement>();
const query = ref('');
const ready = ref(false);
const normalize = (s: string) => s.toLowerCase().replace(/\s/g, '');
const results = computed(() => destinations.filter(([group, name, , aliases]) =>
  query.value.trim().split(/\s+/).every((word) => normalize(group + name + aliases).includes(normalize(word))),
));
function show() {
  emit('open');
  query.value = '';
  dialog.value?.showModal();
  nextTick(() => input.value?.focus());
}
function shortcut(event: KeyboardEvent) {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k' && !event.isComposing) {
    event.preventDefault();
    if (dialog.value?.open) dialog.value.close();
    else show();
  }
}
function move(event: KeyboardEvent, direction: number) {
  if (event.isComposing) return;
  const items = Array.from(dialog.value!.querySelectorAll('input, a')) as HTMLElement[];
  const index = items.indexOf(document.activeElement as HTMLElement);
  if (index < 0) return;
  event.preventDefault();
  items[(index + direction + items.length) % items.length]?.focus();
}
function enter(event: KeyboardEvent) {
  if (!event.isComposing) dialog.value?.querySelector('a')?.click();
}
onMounted(() => {
  ready.value = true;
  document.addEventListener('keydown', shortcut);
});
onUnmounted(() => document.removeEventListener('keydown', shortcut));
</script>

<template>
  <button v-if="ready" class="finder-trigger" type="button" aria-label="找功能" aria-haspopup="dialog" aria-keyshortcuts="Control+k Meta+k" @click="show">
    <Search :size="17" aria-hidden="true" /><span>找功能</span><kbd>Ctrl K</kbd>
  </button>
  <dialog ref="dialog" class="finder" aria-label="查找网站功能" @click.self="dialog?.close()" @keydown.down="move($event, 1)" @keydown.up="move($event, -1)">
    <div class="finder-body">
      <div class="finder-field">
        <Search :size="21" aria-hidden="true" />
        <input ref="input" v-model="query" type="search" aria-label="搜索功能" placeholder="搜索真题、赛事、错题或工具" @keydown.enter="enter" />
        <button type="button" aria-label="关闭搜索" @click="dialog?.close()"><X :size="20" /></button>
      </div>
      <p role="status">{{ query ? `找到 ${results.length} 个入口` : '全部功能' }}</p>
      <div :key="query" class="finder-list">
        <a v-for="[group, name, href] in results" :key="href" :href="href" @click="dialog?.close()">
          <small>{{ group }}</small>{{ name }}<ArrowUpRight :size="17" aria-hidden="true" />
        </a>
        <button v-if="!results.length" type="button" class="reset-search" @click="query = ''; input?.focus()">清空搜索，查看全部功能</button>
      </div>
    </div>
  </dialog>
</template>
