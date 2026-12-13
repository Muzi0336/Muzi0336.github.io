<script setup lang="ts">
import { onMounted, ref } from "vue";

import { useTheme } from './useTheme';

const { preference, choose } = useTheme();
const PROFILE_KEY = "zyyc.profile.v1";
const ROTATION_KEYS = {
  events: "zyyc.rotate.events",
  courses: "zyyc.rotate.courses",
  practice: "zyyc.rotate.practice",
};
const major = ref("");
const status = ref("");
const statusKind = ref<"" | "ok" | "bad">("");
const rotateEvents = ref(true);
const rotateCourses = ref(true);
const rotatePractice = ref(true);

function setStatus(message: string, kind: "" | "ok" | "bad" = "") {
  status.value = message;
  statusKind.value = kind;
}

function readProfile() {
  const raw = localStorage.getItem(PROFILE_KEY);
  if (!raw) return {};
  const value = JSON.parse(raw) as unknown;
  if (!value || typeof value !== "object" || Array.isArray(value)) throw Error("无效的专业记录");
  return value as Record<string, unknown>;
}

function load() {
  try {
    const profile = readProfile();
    major.value = typeof profile.major === "string" ? profile.major.slice(0, 80) : "";
    rotateEvents.value = localStorage.getItem(ROTATION_KEYS.events) !== "false";
    rotateCourses.value = localStorage.getItem(ROTATION_KEYS.courses) !== "false";
    rotatePractice.value = localStorage.getItem(ROTATION_KEYS.practice) !== "false";
  } catch {
    setStatus("专业信息读取失败：本机数据不是有效的对象 JSON。为保护其他资料，当前没有覆盖它。", "bad");
  }
}

function saveMajor() {
  try {
    const profile = readProfile();
    const next = major.value.trim().slice(0, 80);
    localStorage.setItem(PROFILE_KEY, JSON.stringify({ ...profile, major: next }));
    major.value = next;
    setStatus(next ? "已保存专业到当前浏览器。" : "专业为空，已清除本机专业信息。", "ok");
  } catch {
    setStatus("专业信息保存失败：浏览器禁止写入，或现有 JSON 无法安全读取。", "bad");
  }
}

function clearMajor() {
  major.value = "";
  saveMajor();
}

function syncRotation() {
  try {
    localStorage.setItem(ROTATION_KEYS.events, String(rotateEvents.value));
    localStorage.setItem(ROTATION_KEYS.courses, String(rotateCourses.value));
    localStorage.setItem(ROTATION_KEYS.practice, String(rotatePractice.value));
    window.dispatchEvent(new Event("study-records-change"));
    setStatus("轮换偏好已保存到当前浏览器。", "ok");
  } catch {
    setStatus("轮换偏好保存失败：浏览器禁止写入本机存储。", "bad");
  }
}

onMounted(load);
</script>

<template>
  <div class="set-card set-profile-card">
    <div class="set-card-head">
      <span>PROFILE / STUDY PREFERENCE</span>
      <span class="set-state"><i class="dot ok"></i>本机保存</span>
    </div>
    <div class="set-profile-form">
      <div class="set-field">
        <label for="profileMajor">专业 <span>自由填写，最多 80 个字符；留空保存即清除</span></label>
        <input id="profileMajor" v-model="major" type="text" maxlength="80" placeholder="例如 计算机科学与技术" autocomplete="off" spellcheck="false" />
      </div>
      <div class="set-actions">
        <button id="profileSave" class="primary" type="button" @click="saveMajor">保存专业</button>
        <button id="profileClear" type="button" @click="clearMajor">清除专业</button>
        <span id="profileStatus" class="set-test-status" :class="statusKind" role="status">{{ status }}</span>
      </div>
      <div class="set-field">
        <label for="siteTheme">页面外观</label>
        <select id="siteTheme" :value="preference" @change="choose(($event.target as HTMLSelectElement).value)">
          <option value="system">跟随系统</option>
          <option value="light">浅色</option>
          <option value="dark">暗色</option>
        </select>
      </div>
      <div class="rotation-settings">
        <b>首页与目录轮换</b>
        <label><input v-model="rotateEvents" type="checkbox" @change="syncRotation" /> 赛事提醒自动轮换</label>
        <label><input v-model="rotateCourses" type="checkbox" @change="syncRotation" /> 课程选读自动轮换</label>
        <label><input v-model="rotatePractice" type="checkbox" @change="syncRotation" /> 练习入口自动轮换</label>
      </div>
    </div>
  </div>
</template>

<style scoped>
.rotation-settings {
  display: grid;
  gap: 10px;
  margin-top: 24px;
  padding-top: 18px;
  border-top: 1px solid var(--line);
  color: var(--ink-2);
  font-size: 13px;
}

.rotation-settings > b {
  color: var(--ink);
}

.rotation-settings label {
  display: flex;
  align-items: center;
  gap: 9px;
}

.rotation-settings input {
  width: 16px;
  height: 16px;
  accent-color: var(--ink);
}
</style>
