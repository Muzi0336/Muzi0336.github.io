<script setup lang="ts">
import { Check } from 'lucide-vue-next';
import { palettes } from '../data/palettes';
import { useTheme } from './useTheme';

const { dark, preference, palette, textTone, choose, choosePalette, chooseTextTone } = useTheme();
</script>

<template>
  <header class="set-sec-head">
    <h2><label for="siteTheme">页面外观</label></h2>
    <select id="siteTheme" :value="preference" @change="choose(($event.target as HTMLSelectElement).value)">
      <option value="system">跟随系统</option>
      <option value="light">浅色</option>
      <option value="dark">暗色</option>
    </select>
  </header>
  <fieldset>
    <legend>暗色配色</legend>
    <div class="palettes">
      <label v-for="item in palettes" :key="item.id">
        <input type="radio" name="dark-palette" :value="item.id"
          :checked="palette.id === item.id" @change="choosePalette(item.id)" />
        <span class="preview" :data-palette="item.id" :style="{ '--night-ground': item.ground }" aria-hidden="true">
          <span class="mini-nav"><i></i><i></i><i></i></span>
          <span class="mini-content">Aa<span><i></i><i></i><i></i></span></span>
        </span>
        <span class="name">{{ item.name }}<Check :size="16" :stroke-width="2.5" aria-hidden="true" /></span>
      </label>
    </div>
  </fieldset>
  <div class="tone-setting">
    <label for="darkText">暗色文字亮度</label>
    <select id="darkText" :value="textTone" @change="chooseTextTone(($event.target as HTMLSelectElement).value)">
      <option value="dim">偏暗</option>
      <option value="soft">柔和</option>
      <option value="bright">明亮</option>
    </select>
  </div>
  <p v-if="!dark">下次使用暗色模式时生效。<button type="button" @click="choose('dark')">切换到暗色</button></p>
</template>

<style scoped>
.set-sec-head { align-items: center; justify-content: space-between; }
.tone-setting { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 22px; font-size: 15px; font-weight: 600; }
select {
  padding: 0 12px;
  min-height: 44px;
  min-width: 132px;
  border: 1px solid var(--portal-line-strong);
  border-radius: 6px;
  background: var(--portal-surface);
  color: var(--ink);
  font: 14px var(--sans);
  cursor: pointer;
}
fieldset { margin: 22px 0 0; padding: 0; min-width: 0; border: 0; }
legend { padding: 0; font-size: 15px; font-weight: 600; }
.palettes { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: clamp(12px, 1.4vw, 20px); margin-top: 12px; }
.palettes label { position: relative; cursor: pointer; }
input { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; }
.preview {
  display: block;
  overflow: hidden;
  background: var(--night-ground);
  color: var(--tone-text, var(--night-text));
  border: 1px solid var(--night-line);
  border-radius: 8px;
  outline: 2px solid transparent;
  outline-offset: 2px;
  transition: outline-color .15s;
}
.mini-nav, .mini-content { display: flex; align-items: center; padding-inline: 10%; }
.mini-nav { height: 26px; gap: 6%; background: var(--night-panel); border-bottom: 1px solid var(--night-line); }
i { display: block; height: 4px; border-radius: 2px; background: var(--night-muted); }
.mini-nav i:first-child { margin-right: auto; width: 10px; height: 10px; border-radius: 5px 5px 0 0; background: var(--night-accent); }
.mini-nav i:not(:first-child) { width: 14%; }
.mini-content { height: clamp(68px, 6vw, 86px); gap: 12%; font: 600 clamp(23px, 2.5vw, 36px)/1 var(--sans); }
.mini-content span { flex: 1; display: grid; gap: 7px; }
.mini-content i:first-child { background: var(--night-accent); width: 75%; }
.mini-content i:last-child { background: var(--night-warm); width: 46%; }
.name { display: flex; align-items: center; justify-content: center; gap: 6px; margin-top: 10px; font-size: 14px; }
.name svg { display: none; }
label:hover .preview { outline-color: var(--portal-line-strong); }
input:checked + .preview { outline-color: var(--accent); }
input:checked ~ .name { color: var(--accent); font-weight: 600; }
input:checked ~ .name svg { display: block; }
input:focus-visible + .preview { outline: 3px double var(--ink); outline-offset: 3px; }
p { margin-top: 12px; color: var(--muted); font-size: 13px; line-height: 1.7; }
button { background: none; border: 0; color: var(--accent); font: inherit; padding: 10px 4px; margin: -10px 0; cursor: pointer; }
button:hover { text-decoration: underline; text-underline-offset: 3px; }
@media (max-width: 640px) {
  .palettes { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px 14px; }
}
</style>
