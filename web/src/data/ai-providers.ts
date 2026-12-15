export type AiModel = {
  id: string;
  label: string;
  releasedAt: string;
};

export type AiProvider = {
  id: string;
  name: string;
  base: string;
  aliases?: string[];
  cors: "ok" | "warn";
  aggregator?: boolean;
  models: AiModel[];
};

export const RECENT_MODEL_MONTHS = 6;
export const AGGREGATOR_MODEL_LIMIT = 6;

export const aiProviders: AiProvider[] = [
  {
    id: "deepseek",
    name: "DeepSeek",
    base: "https://api.deepseek.com/v1",
    cors: "ok",
    models: [
      { id: "deepseek-flash", label: "DeepSeek V4.1 Flash (1214)", releasedAt: "2026-12-14" },
      { id: "deepseek-v4-pro", label: "DeepSeek V4 Pro (0813)", releasedAt: "2026-08-13" },
    ],
  },
  {
    id: "moonshot",
    name: "Moonshot / Kimi",
    base: "https://api.moonshot.cn/v1",
    cors: "ok",
    models: [
      { id: "kimi-k3.1-pro", label: "Kimi K3.1 Pro", releasedAt: "2026-10-24" },
      { id: "kimi-k3.1-pro-highspeed", label: "Kimi K3.1 Pro 高速版", releasedAt: "2026-10-24" },
      { id: "kimi-k3", label: "Kimi K3", releasedAt: "2026-07-16" },
    ],
  },
  {
    id: "siliconflow",
    name: "硅基流动 SiliconFlow",
    base: "https://api.siliconflow.cn/v1",
    cors: "ok",
    aggregator: true,
    models: [
      { id: "deepseek-ai/DeepSeek-V4.1-Flash", label: "DeepSeek V4.1 Flash", releasedAt: "2026-09-10" },
      { id: "zai-org/GLM-5.3-Flash", label: "GLM-5.3 Flash", releasedAt: "2026-08-26" },
      { id: "zai-org/GLM-5.3", label: "GLM-5.3", releasedAt: "2026-08-14" },
      { id: "Qwen/Qwen3.8-27B", label: "Qwen3.8 27B", releasedAt: "2026-08-14" },
      { id: "deepseek-ai/DeepSeek-V4-Pro", label: "DeepSeek V4 Pro", releasedAt: "2026-08-13" },
      { id: "meituan-longcat/LongCat-2.0", label: "LongCat 2.0", releasedAt: "2026-06-30" },
    ],
  },
  {
    id: "dashscope",
    name: "阿里云百炼 / 千问",
    base: "https://dashscope.aliyuncs.com/compatible-mode/v1",
    cors: "ok",
    models: [
      { id: "qwen4-max", label: "Qwen4 Max", releasedAt: "2026-11-16" },
      { id: "qwen3.8-omni-flash", label: "Qwen3.8 Omni Flash", releasedAt: "2026-09-21" },
      { id: "qwen3.8-max", label: "Qwen3.8 Max", releasedAt: "2026-09-02" },
      { id: "qwen3.8-flash", label: "Qwen3.8 Flash", releasedAt: "2026-08-26" },
      { id: "qwen3.8-27b", label: "Qwen3.8 27B", releasedAt: "2026-08-14" },
    ],
  },
  {
    id: "openrouter",
    name: "OpenRouter",
    base: "https://openrouter.ai/api/v1",
    cors: "ok",
    aggregator: true,
    models: [
      { id: "deepseek/deepseek-v4.1-flash-1214", label: "DeepSeek V4.1 Flash 1214", releasedAt: "2026-12-14" },
      { id: "openai/gpt-6.3-astra", label: "GPT-6.3 Astra", releasedAt: "2026-12-11" },
      { id: "qwen/qwen4-35b-a3b", label: "Qwen4 35B A3B", releasedAt: "2026-12-04" },
      { id: "minimax/minimax-m4", label: "MiniMax M4", releasedAt: "2026-12-03" },
      { id: "z-ai/glm-5.4", label: "GLM-5.4", releasedAt: "2026-12-02" },
      { id: "stepfun/step-5", label: "Step 5", releasedAt: "2026-11-30" },
    ],
  },
  {
    id: "qianfan",
    name: "百度千帆",
    base: "https://qianfan.baidubce.com/v2",
    cors: "ok",
    models: [
      { id: "deepseek-v4.1-flash-1214", label: "DeepSeek V4.1 Flash 1214", releasedAt: "2026-12-15" },
      { id: "minimax-m4", label: "MiniMax M4", releasedAt: "2026-12-03" },
      { id: "glm-5.4", label: "GLM-5.4", releasedAt: "2026-12-02" },
      { id: "ernie-5.5-flash-preview", label: "ERNIE 5.5 Flash Preview", releasedAt: "2026-11-10" },
      { id: "ernie-light-dt-1.0", label: "ERNIE Light DT 1.0", releasedAt: "2026-11-10" },
      { id: "glm-5.3", label: "GLM-5.3", releasedAt: "2026-08-19" },
    ],
  },
  {
    id: "baichuan",
    name: "百川智能",
    base: "https://api.baichuan-ai.com/v1",
    cors: "ok",
    models: [
      { id: "Baichuan-M3-Plus", label: "Baichuan M3 Plus", releasedAt: "2026-01-22" },
      { id: "Baichuan-M3", label: "Baichuan M3", releasedAt: "2026-01-13" },
    ],
  },
  {
    id: "stepfun",
    name: "阶跃星辰",
    base: "https://api.stepfun.com/v1",
    cors: "ok",
    models: [
      { id: "step-5", label: "Step 5", releasedAt: "2026-12-01" },
      { id: "step-5-preview", label: "Step 5 Preview", releasedAt: "2026-09-20" },
      { id: "step-3.7-flash", label: "Step 3.7 Flash", releasedAt: "2026-05-29" },
    ],
  },
  {
    id: "sensenova",
    name: "商汤日日新",
    base: "https://token.sensenova.cn/v1",
    aliases: ["https://api.sensenova.cn/compatible-mode/v1"],
    cors: "ok",
    models: [
      { id: "sensenova-6.9-flash", label: "SenseNova 6.9 Flash", releasedAt: "2026-12-15" },
      { id: "deepseek-flash", label: "DeepSeek V4.1 Flash 1017", releasedAt: "2026-10-17" },
      { id: "glm-5.3", label: "GLM-5.3", releasedAt: "2026-08-19" },
      { id: "sensenova-6.8-flash-lite", label: "SenseNova 6.8 Flash Lite", releasedAt: "2026-08-11" },
      { id: "kimi-k3", label: "Kimi K3", releasedAt: "2026-07-16" },
    ],
  },
  {
    id: "modelscope",
    name: "ModelScope 魔搭",
    base: "https://api-inference.modelscope.cn/v1",
    cors: "ok",
    aggregator: true,
    models: [
      { id: "deepseek-ai/DeepSeek-V4.1-Flash-1214", label: "DeepSeek V4.1 Flash 1214", releasedAt: "2026-12-14" },
      { id: "Qwen/Qwen4-35B-A3B", label: "Qwen4 35B A3B", releasedAt: "2026-12-04" },
      { id: "moonshotai/Kimi-K3.1-Pro", label: "Kimi K3.1 Pro", releasedAt: "2026-10-24" },
      { id: "stepfun-ai/Step-5-Preview", label: "Step 5 Preview", releasedAt: "2026-09-20" },
      { id: "Qwen/Qwen3.8-Flash-Next", label: "Qwen3.8 Flash Next", releasedAt: "2026-08-26" },
      { id: "deepseek-ai/DeepSeek-V4-Pro-0813", label: "DeepSeek V4 Pro 0813", releasedAt: "2026-08-13" },
    ],
  },
  {
    id: "ppio",
    name: "PPIO 派欧云",
    base: "https://api.ppinfra.com/v3/openai",
    aliases: ["https://api.ppio.com/v3/openai"],
    cors: "ok",
    aggregator: true,
    models: [
      { id: "deepseek/deepseek-v4.1-flash-1214", label: "DeepSeek V4.1 Flash 1214", releasedAt: "2026-12-14" },
      { id: "minimax/minimax-m4-highspeed", label: "MiniMax M4 Highspeed", releasedAt: "2026-12-14" },
      { id: "qwen/qwen4-35b-a3b", label: "Qwen4 35B A3B", releasedAt: "2026-12-04" },
      { id: "minimax/minimax-m4", label: "MiniMax M4", releasedAt: "2026-12-04" },
      { id: "stepfun/step-5", label: "Step 5", releasedAt: "2026-12-03" },
      { id: "zai-org/glm-5.4", label: "GLM-5.4", releasedAt: "2026-11-24" },
    ],
  },
  {
    id: "minimax",
    name: "MiniMax",
    base: "https://api.minimaxi.com/v1",
    aliases: ["https://api.minimax.chat/v1", "https://api.minimax.io/v1"],
    cors: "ok",
    models: [
      { id: "MiniMax-M4", label: "MiniMax M4", releasedAt: "2026-12-03" },
      { id: "MiniMax-M4-Highspeed", label: "MiniMax M4 Highspeed", releasedAt: "2026-12-04" },
      { id: "MiniMax-M3.1-Flash", label: "MiniMax M3.1 Flash", releasedAt: "2026-10-19" },
      { id: "MiniMax-M3", label: "MiniMax M3", releasedAt: "2026-06-12" },
    ],
  },
  {
    id: "openai",
    name: "ChatGPT / OpenAI",
    base: "https://api.openai.com/v1",
    cors: "warn",
    models: [
      { id: "gpt-6.3-astra", label: "GPT-6.3 Astra", releasedAt: "2026-12-11" },
      { id: "gpt-6.2-astra", label: "GPT-6.2 Astra", releasedAt: "2026-11-17" },
      { id: "gpt-6.2-sol", label: "GPT-6.2 Sol", releasedAt: "2026-11-17" },
      { id: "gpt-6.1-terra", label: "GPT-6.1 Terra", releasedAt: "2026-10-26" },
      { id: "gpt-6.1-sol", label: "GPT-6.1 Sol", releasedAt: "2026-09-29" },
      { id: "gpt-6-luna", label: "GPT-6 Luna", releasedAt: "2026-09-22" },
      { id: "gpt-6-sol", label: "GPT-6 Sol", releasedAt: "2026-09-22" },
    ],
  },
];

function pad2(value: number) {
  return String(value).padStart(2, "0");
}

export function recentModelCutoff(now = new Date()) {
  const cutoff = new Date(now.getFullYear(), now.getMonth() - RECENT_MODEL_MONTHS, now.getDate());
  return `${cutoff.getFullYear()}-${pad2(cutoff.getMonth() + 1)}-${pad2(cutoff.getDate())}`;
}

export function isRecentModel(model: AiModel, now = new Date()) {
  return model.releasedAt >= recentModelCutoff(now);
}

export function hasRecentModels(provider: AiProvider, now = new Date()) {
  return provider.models.some((model) => isRecentModel(model, now));
}

export function modelsForProvider(provider: AiProvider, now = new Date()) {
  const sorted = [...provider.models].sort((a, b) => b.releasedAt.localeCompare(a.releasedAt));
  const recent = sorted.filter((model) => isRecentModel(model, now));
  if (!recent.length) {
    return provider.aggregator ? sorted.slice(0, AGGREGATOR_MODEL_LIMIT) : sorted;
  }
  return provider.aggregator ? recent.slice(0, AGGREGATOR_MODEL_LIMIT) : recent;
}

export function normalizeBase(value: string) {
  return value.trim().replace(/\/+$/, "").replace(/\/chat\/completions$/i, "");
}

export function providerForBase(baseUrl: string) {
  const normalized = normalizeBase(baseUrl);
  if (!normalized) return null;
  return (
    aiProviders.find((provider) =>
      [provider.base, ...(provider.aliases ?? [])].some((base) => normalizeBase(base) === normalized),
    ) ?? null
  );
}

export function endpoint(baseUrl: string) {
  const base = baseUrl.trim().replace(/\/+$/, "");
  return /\/chat\/completions$/i.test(base) ? base : `${base}/chat/completions`;
}
