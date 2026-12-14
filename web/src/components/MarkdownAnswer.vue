<script setup lang="ts">
import { computed } from 'vue';
import { renderMarkdown } from '../data/markdown';

const props = defineProps<{ source: string }>();

const html = computed(() => renderMarkdown(props.source));
</script>

<template>
  <div class="pd-markdown" v-html="html"></div>
</template>
