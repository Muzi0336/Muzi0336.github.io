<script setup lang="ts">
import AutoDiagnose from "./AutoDiagnose.vue";
import { computed, onMounted, ref } from "vue";
import {
  aiProviders,
  endpoint,
  hasRecentModels,
  modelsForProvider,
  normalizeBase,
  providerForBase,
} from "../data/ai-providers";

const CFG_KEY = "contest.ai.config.v1";
const providerId = ref("");
const modelPreset = ref("");
const baseUrl = ref("");
const model = ref("");
const apiKey = ref("");
const status = ref("");
const statusKind = ref<"" | "ok" | "bad" | "busy">("");
const configured = computed(() => !!(baseUrl.value && model.value && apiKey.value));
const maskedKey = computed(() => {
  if (!apiKey.value) return "";
  return apiKey.value.length <= 8 ? "••••" : `${apiKey.value.slice(0, 3)}…${apiKey.value.slice(-4)}`;
});
const selectedProvider = computed(() => aiProviders.find((provider) => provider.id === providerId.value) ?? null);
const providerModels = computed(() =>
  selectedProvider.value ? modelsForProvider(selectedProvider.value) : [],
);
const modelSelectHint = computed(() => {
  if (!selectedProvider.value) return "自定义接口请手动填写";
  if (selectedProvider.value.aggregator) return `当前最新 ${providerModels.value.length} 款，可手动修改`;
  if (!hasRecentModels(selectedProvider.value)) return "近 6 个月暂无 API 新品，显示当前可用型号";
  return "近 6 个月新模型，可手动修改";
});
const providerNote = computed(() => {
  if (!selectedProvider.value) {
    return "自定义接口：Base URL 需到 /v1 为止，或填写完整的 /chat/completions 地址；请在下方手动填写模型名称。";
  }
  const note = selectedProvider.value.aggregator
    ? `聚合平台列出当前最新 ${providerModels.value.length} 个模型；可从下拉选择，也可直接手动修改模型名称。`
    : hasRecentModels(selectedProvider.value)
      ? "已列出近 6 个月新模型；可从下拉选择，也可直接手动修改模型名称。"
      : "该厂商近 6 个月暂无公开 API 新品，下拉保留当前可用型号；也可直接手动修改模型名称。";
  if (selectedProvider.value.cors === "warn") {
    return `当前网络实测超时，浏览器 CORS 未确认；需要能访问该接口的网络或代理。${note}`;
  }
  return note;
});

function setStatus(message: string, kind: "" | "ok" | "bad" | "busy" = "") {
  status.value = message;
  statusKind.value = kind;
}

function syncModelPreset() {
  const current = model.value.trim();
  modelPreset.value = providerModels.value.some((item) => item.id === current) ? current : "";
}

function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(CFG_KEY) || "{}") as Record<string, unknown>;
    baseUrl.value = typeof raw.baseUrl === "string" ? raw.baseUrl : "";
    model.value = typeof raw.model === "string" ? raw.model : "";
    apiKey.value = typeof raw.apiKey === "string" ? raw.apiKey : "";
    providerId.value = providerForBase(baseUrl.value)?.id ?? "";
    syncModelPreset();
  } catch {
    setStatus("本机 AI 配置格式无效，为保护现有数据没有覆盖它。", "bad");
  }
}

function chooseProvider() {
  if (!selectedProvider.value) {
    modelPreset.value = "";
    setStatus("");
    return;
  }
  baseUrl.value = selectedProvider.value.base;
  model.value = providerModels.value[0]?.id ?? "";
  modelPreset.value = model.value;
  setStatus("");
}

function chooseModelPreset() {
  if (!modelPreset.value) return;
  model.value = modelPreset.value;
  setStatus("");
}

function syncPresetFromModel() {
  syncModelPreset();
  if (status.value) setStatus("");
}

function currentConfig() {
  return {
    baseUrl: normalizeBase(baseUrl.value),
    model: model.value.trim(),
    apiKey: apiKey.value.trim(),
  };
}

function save() {
  const next = currentConfig();
  if (!next.baseUrl || !next.model || !next.apiKey) {
    setStatus("Base URL、模型名、API Key 三项都要填写。", "bad");
    return;
  }
  try {
    localStorage.setItem(CFG_KEY, JSON.stringify(next));
    baseUrl.value = next.baseUrl;
    model.value = next.model;
    apiKey.value = next.apiKey;
    providerId.value = providerForBase(next.baseUrl)?.id ?? "";
    syncModelPreset();
    window.dispatchEvent(new Event("ai-config"));
    setStatus("已保存到当前浏览器。", "ok");
  } catch {
    setStatus("浏览器拒绝写入本机存储，配置未保存。", "bad");
  }
}

async function testConnection() {
  const next = currentConfig();
  if (!next.baseUrl || !next.model || !next.apiKey) {
    setStatus("先把三项填完整。", "bad");
    return;
  }
  setStatus("正在请求…", "busy");
  try {
    const response = await fetch(endpoint(next.baseUrl), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${next.apiKey}`,
      },
      body: JSON.stringify({
        model: next.model,
        messages: [{ role: "user", content: "只回复 OK 两个字母。" }],
        max_tokens: 20,
      }),
    });
    if (!response.ok) throw Error(`接口返回 HTTP ${response.status}`);
    setStatus("连接成功，接口可用。", "ok");
  } catch (error) {
    setStatus(error instanceof Error ? error.message : String(error), "bad");
  }
}

function clearKey() {
  try {
    localStorage.removeItem(CFG_KEY);
    localStorage.removeItem('practice.auto-diagnose');
    window.dispatchEvent(new Event('ai-config'));
    apiKey.value = "";
    setStatus("已清除本机保存的 Key。", "ok");
  } catch {
    setStatus("浏览器拒绝修改本机存储。", "bad");
  }
}

onMounted(load);
</script>

<template>
  <div class="set-card">
    <div class="set-card-head">
      <span>AI / CONTEST TUTOR</span>
      <span class="set-state">
        <i class="dot" :class="{ ok: configured }"></i>
        {{ configured ? `已配置 · ${maskedKey}` : "未配置" }}
      </span>
    </div>
    <div class="set-form">
      <div class="set-field">
        <label for="setProvider">服务商 <span>选择后自动填入 Base URL；模型可从下拉选择或手动修改</span></label>
        <select id="setProvider" v-model="providerId" @change="chooseProvider">
          <option value="">自定义 / 手动填写</option>
          <option v-for="provider in aiProviders" :key="provider.id" :value="provider.id">
            {{ provider.name }}{{ provider.cors === "warn" ? "（CORS 未确认）" : "" }}
          </option>
        </select>
      </div>
      <div class="set-field">
        <label for="setModelPreset">模型选择 <span>{{ modelSelectHint }}</span></label>
        <select
          id="setModelPreset"
          v-model="modelPreset"
          :disabled="!providerModels.length"
          @change="chooseModelPreset"
        >
          <option v-if="!providerModels.length" value="">自定义接口请手动填写</option>
          <option v-else value="">手动模型 / 请选择</option>
          <option v-for="item in providerModels" :key="item.id" :value="item.id">
            {{ item.label }} · {{ item.releasedAt }}
          </option>
        </select>
      </div>
      <div class="set-field wide">
        <label for="setModel">模型名称 <span>可直接修改为账号可用的 model id</span></label>
        <input
          id="setModel"
          v-model="model"
          type="text"
          spellcheck="false"
          placeholder="例如 deepseek-flash"
          autocomplete="off"
          @input="syncPresetFromModel"
        />
      </div>
      <div class="set-field wide">
        <label for="setBase">Base URL <span>到 /v1 为止，或完整的 /chat/completions 地址</span></label>
        <input id="setBase" v-model="baseUrl" type="url" spellcheck="false" placeholder="https://api.deepseek.com/v1" autocomplete="off" />
      </div>
      <div class="set-field wide">
        <label for="setKey">API Key <span>仅保存在当前浏览器 localStorage</span></label>
        <input id="setKey" v-model="apiKey" type="password" spellcheck="false" placeholder="sk-…" autocomplete="off" />
      </div>
      <p class="set-provider-note" :class="selectedProvider?.cors === 'warn' ? 'warn' : selectedProvider ? 'ok' : ''">
        {{ providerNote }}
      </p>
      <div class="set-actions">
        <button class="primary" type="button" @click="save">保存设置</button>
        <button type="button" @click="testConnection">测试连接</button>
        <button type="button" @click="clearKey">清除 Key</button>
        <span class="set-test-status" :class="statusKind" role="status">{{ status }}</span>
      </div>
    </div>
    <AutoDiagnose />
    <p class="set-note"><b>Key 只在本机浏览器中。</b>站点没有账号和后端，Key 不经过本站服务器；但页面脚本或浏览器扩展理论上可以读取 localStorage，不要把主账号的长期 Key 放进来。保存设置本身不会调用 AI，点击“测试连接”、主动提问或开启自动诊断后发生错误才会请求所选供应商，并可能计费。</p>
  </div>
</template>
