<script setup lang="ts">
import { onMounted, ref } from "vue";

const props = withDefaults(
  defineProps<{
    repo?: string;
  }>(),
  { repo: "Muzi0336/Muzi0336.github.io" },
);
const count = ref(0);
const label = ref(`GitHub 仓库，当前 Star 数 0`);

function render(value: number) {
  count.value = value;
  label.value = `GitHub 仓库，当前 Star 数 ${value}`;
}

onMounted(async () => {
  const key = `zyyc.github-stars.${props.repo}`;
  try {
    const cached = JSON.parse(sessionStorage.getItem(key) || "null") as { value?: unknown; time?: unknown } | null;
    if (cached && Number.isFinite(cached.value) && Number.isFinite(cached.time) && Date.now() - Number(cached.time) < 15 * 60 * 1000) {
      render(Number(cached.value));
    }
  } catch {}
  try {
    const response = await fetch(`https://api.github.com/repos/${props.repo}`, {
      headers: { Accept: "application/vnd.github+json" },
    });
    if (!response.ok) return;
    const data = (await response.json()) as { stargazers_count?: unknown };
    if (!Number.isFinite(data.stargazers_count)) return;
    render(Number(data.stargazers_count));
    sessionStorage.setItem(key, JSON.stringify({ value: data.stargazers_count, time: Date.now() }));
  } catch {}
});
</script>

<template>
  <a
    class="portal-footer-github"
    :href="`https://github.com/${repo}`"
    target="_blank"
    rel="noopener noreferrer"
    :aria-label="label"
    :title="`GitHub 仓库 · Star ${count}`"
  >
    <span class="portal-footer-stars">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
        <path d="m12 3 2.7 5.47 6.03.88-4.36 4.25 1.03 6-5.4-2.84-5.4 2.84 1.03-6-4.36-4.25 6.03-.88L12 3Z" />
      </svg>
      <span>{{ count }}</span>
    </span>
    <span>{{ repo }}</span>
  </a>
</template>
