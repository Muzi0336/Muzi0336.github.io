<script setup lang="ts">
import { ref, onMounted, onUnmounted } from "vue";
import { backup, decode, exportData, preview, restore } from "../records/backup";
const message = ref(""),
  pending = ref<ReturnType<typeof decode>>(),
  busy = ref(false),
  storageState = ref('正在读取学习记录。');
function syncState() {
  storageState.value = window.StudyRecords.status === 'ready' ? '学习记录已同步到本机数据库。' : window.StudyRecords.status.startsWith('degraded') ? '本机数据库同步未完成，兼容记录仍保留。请导出备份后重试。' : '正在同步学习记录。';
}
onMounted(() => { syncState(); window.addEventListener('study-records-change', syncState); });
onUnmounted(() => window.removeEventListener('study-records-change', syncState));
async function download() {
  busy.value = true;
  try {
    const { entries, conflicts, degraded } = await exportData();
    const file = backup(entries, conflicts);
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(file, null, 2)], {
        type: "application/json",
      }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = `朝云暮辞-学习记录-v${file.version}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    message.value = degraded ? '已导出兼容记录；数据库中的冲突副本暂不可读，尝试历史也不可读，尚未包含在本次备份中。' : `已生成 v${file.version} 备份。`;
  } catch (e) {
    message.value = String(e);
  } finally {
    busy.value = false;
  }
}
async function select(e: Event) {
  pending.value = undefined;
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  busy.value = true;
  try {
    const value = decode(await file.text());
    const s = await preview(value);
    message.value = `合并预览：新增 ${s.added}，更新 ${s.updated}，保留 ${s.retained}，跳过 ${s.skipped}。`;
    pending.value = value;
  } catch (err) {
    message.value = String(err);
  } finally {
    input.value = "";
    busy.value = false;
  }
}
async function confirm() {
  if (!pending.value) return;
  busy.value = true;
  try {
    const s = await restore(pending.value);
    message.value = `导入完成：新增 ${s.added}，更新 ${s.updated}，保留 ${s.retained}。`;
    pending.value = undefined;
  } catch (e) {
    message.value = String(e);
  } finally {
    busy.value = false;
  }
}
async function clearCache() {
  try {
    for (const k of await caches.keys())
      if (k.startsWith("zyyc-web-public-") || k.startsWith("zyyc-static-") || k.startsWith("zyyc-doc-")) await caches.delete(k);
    message.value = "网页缓存已清除，学习记录未修改。";
  } catch {
    message.value = "当前环境不支持清除网页缓存。";
  }
}
</script>
<template>
  <p>备份包含学习记录、草稿、专业与轮换偏好，不包含 AI 密钥或供应商配置。支持 v1、v2 及含完整练习历史的 v3 文件。</p>
  <p role="status">{{ storageState }}</p>
  <div class="controls">
    <button :disabled="busy" @click="download">导出学习记录</button
    ><label
      >预览导入
      <input
        type="file"
        accept=".json,application/json"
        :disabled="busy"
        @change="select" /></label
    ><button v-if="pending" :disabled="busy" @click="confirm">确认合并</button>
  </div>
  <p role="status">{{ message }}</p>
  <button @click="clearCache">清除网页缓存</button>
</template>
