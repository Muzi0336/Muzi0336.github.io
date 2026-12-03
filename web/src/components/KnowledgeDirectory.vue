<script setup lang="ts">
import { computed, ref } from "vue";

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
function reset() {
  query.value = "";
  topic.value = "all";
}
</script>

<template>
  <div class="study-directory" data-course>
    <div class="study-directory-tools">
      <label class="study-search">
        <span>搜索教程</span>
        <input v-model="query" type="search" placeholder="输入标题或章节" autocomplete="off" />
      </label>
      <div class="study-filter-group">
        <span class="study-filter-label">主题</span>
        <div class="study-filters" role="group" aria-label="教程主题">
          <button type="button" :aria-pressed="topic === 'all'" @click="topic = 'all'">全部</button>
          <button
            v-for="name in topics"
            :key="name"
            type="button"
            :aria-pressed="topic === name"
            @click="topic = name"
          >
            {{ name }}
          </button>
        </div>
      </div>
      <p class="study-directory-status" aria-live="polite">
        {{ filtered.length }} 门课程 · {{
          filtered.reduce((total, course) => total + course.chapters.length, 0)
        }} 篇章节
      </p>
    </div>

    <ul class="study-list" aria-label="教程与文档目录">
      <li
        v-for="course in filtered"
        :key="course.id"
        class="study-item"
        :data-topic="course.topic"
      >
        <a class="study-item-link" :href="course.href">
          <span class="study-item-copy">
            <span class="study-item-meta">
              <span>主题：{{ course.topic }}</span>
              <span>{{ course.type }}</span>
            </span>
            <b>{{ course.name }}</b>
            <span class="study-item-summary">
              {{ course.chapters.length }} 篇章节，按目录顺序阅读与复习。
            </span>
          </span>
          <span class="study-item-action">阅读教程</span>
        </a>
      </li>
    </ul>

    <div v-if="!filtered.length" class="study-empty">
      <b>没有匹配的教程</b>
      <span>换一个关键词，或回到全部主题。</span>
      <button type="button" @click="reset">清空搜索与筛选</button>
    </div>
  </div>
</template>
