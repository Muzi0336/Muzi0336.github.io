<script setup lang="ts">
import { computed, ref } from "vue";

import { Search, ArrowUpRight } from 'lucide-vue-next';

type Course = {
  id: string;
  name: string;
  topic: string;
  type: string;
  href: string;
  chapters: Array<{ title: string; href: string }>;
};

const props = defineProps<{ courses: Course[] }>();
const query = ref("");
const topic = ref("all");
const topics = computed(() => [...new Set(props.courses.map((course) => course.topic))]);
const filtered = computed(() => {
  const needle = query.value.trim().toLowerCase();
  return props.courses.filter((course) => {
    if (topic.value !== "all" && course.topic !== topic.value) return false;
    if (!needle) return true;
    return [course.name, course.topic, ...course.chapters.map((chapter) => chapter.title)]
      .join(" ")
      .toLowerCase()
      .includes(needle);
  });
});
function matches(course: Course) {
  const term = query.value.trim().toLowerCase();
  return term ? course.chapters.filter(c => c.title.toLowerCase().includes(term)) : [];
}
function reset() {
  query.value = "";
  topic.value = "all";
}
</script>

<template>
  <div class="bookshelf" data-course>
    <div class="book-tools">
      <label class="book-search">
        <Search :size="18" aria-hidden="true" />
        <input v-model="query" type="search" aria-label="搜索教程或章节" placeholder="搜索教程或章节" autocomplete="off" />
      </label>
      <div class="book-topics" role="group" aria-label="教程主题">
        <button v-for="name in ['all', ...topics]" :key="name" type="button" :aria-pressed="topic === name" @click="topic = name">{{ name === 'all' ? '全部' : name }}</button>
      </div>
      <small role="status">{{ filtered.length }} 门课程</small>
    </div>
    <TransitionGroup tag="ul" class="book-list" name="books" aria-label="教程与文档目录">
      <li v-for="course in filtered" :key="course.id" :data-volume="course.id">
        <a class="book-link" :href="course.href">
          <span class="spine" aria-hidden="true">{{ String(courses.indexOf(course) + 1).padStart(2, '0') }}</span>
          <span class="book-copy">
            <b>{{ course.name }}</b>
            <small>{{ course.topic }} · {{ course.chapters.length }} 章</small>
            <span v-if="course.type === '官方文档'" class="book-tag">官方文档</span>
          </span>
          <ArrowUpRight :size="21" aria-hidden="true" />
        </a>
        <div v-if="matches(course).length" class="chapter-matches">
          <a v-for="chapter in matches(course)" :key="chapter.href" :href="chapter.href">{{ chapter.title }} ↗</a>
        </div>
      </li>
    </TransitionGroup>
    <div v-if="!filtered.length" class="study-empty">
      <b>没有匹配的教程</b>
      <span>换一个关键词，或回到全部主题。</span>
      <button type="button" @click="reset">清空搜索与筛选</button>
    </div>
  </div>
</template>
