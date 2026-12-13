<script setup lang="ts">
import { computed, ref } from 'vue';
import { ChevronRight, Pause, Play } from 'lucide-vue-next';
import { useRotation } from './useRotation';
const props = defineProps<{
  group: 'courses' | 'practice';
  items: { name: string; href: string }[];
}>();
const index = ref(0);
const { enabled, track, progress, pause, next, toggle } = useRotation(
  props.group, computed(() => props.items.length > 1),
  () => { index.value = (index.value + 1) % props.items.length; },
  props.group === 'courses' ? 10000 : 14000,
);
const label = props.group === 'courses' ? '课程选读' : '练习推荐';
</script>
<template>
  <div v-if="items.length" class="reading-pick" :aria-label="label" role="group">
    <span>{{ label }}</span>
    <div ref="track" class="rotation-window" @pointerenter="pause" @pointerleave="pause" @focusin="pause" @focusout="pause">
      <Transition name="turn" @before-leave="el => el.setAttribute('inert', '')">
        <a :key="index" :href="items[index].href">{{ items[index].name }}</a>
      </Transition>
    </div>
    <button type="button" :aria-label="enabled ? '暂停轮换' : '继续轮换'" :aria-pressed="!enabled" @click="toggle">
      <component :is="enabled ? Pause : Play" :size="15" />
    </button>
    <button type="button" aria-label="下一项" @click="next"><ChevronRight :size="19" /></button>
    <i v-if="enabled" aria-hidden="true" class="rotation-progress" :class="{ 'at-start': progress === 0 }" :style="{ transform: `scaleX(${progress})` }"></i>
  </div>
</template>
