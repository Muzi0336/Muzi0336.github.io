<script setup lang="ts">
import { computed } from 'vue';
import DOMPurify from 'dompurify';
import { marked } from 'marked';

const props = defineProps<{ source: string }>();

const html = computed(() => {
  const parsed = marked.parse(props.source, {
    async: false,
    breaks: true,
    gfm: true,
  });
  if (typeof parsed !== 'string') return '';
  return DOMPurify.sanitize(parsed, {
    ALLOWED_TAGS: [
      'a',
      'blockquote',
      'br',
      'code',
      'del',
      'em',
      'h1',
      'h2',
      'h3',
      'h4',
      'hr',
      'li',
      'ol',
      'p',
      'pre',
      'strong',
      'sub',
      'sup',
      'table',
      'tbody',
      'td',
      'th',
      'thead',
      'tr',
      'ul',
    ],
    ALLOWED_ATTR: ['align', 'colspan', 'href', 'rowspan', 'start', 'title'],
    ALLOW_DATA_ATTR: false,
  });
});
</script>

<template>
  <div v-html="html"></div>
</template>
