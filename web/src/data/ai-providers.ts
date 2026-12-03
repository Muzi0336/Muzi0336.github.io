export type AiProvider = {
  id: string;
  name: string;
  base: string;
  model: string;
  cors: "ok" | "warn";
};

export const aiProviders: AiProvider[] = [
  { id: "deepseek", name: "DeepSeek", base: "https://api.deepseek.com/v1", model: "deepseek-chat", cors: "ok" },
  { id: "moonshot", name: "Moonshot / Kimi", base: "https://api.moonshot.cn/v1", model: "moonshot-v1-8k", cors: "ok" },
  { id: "siliconflow", name: "硅基流动 SiliconFlow", base: "https://api.siliconflow.cn/v1", model: "deepseek-ai/DeepSeek-V3", cors: "ok" },
  { id: "dashscope", name: "阿里云百炼 / 千问", base: "https://dashscope.aliyuncs.com/compatible-mode/v1", model: "qwen-plus", cors: "ok" },
  { id: "openrouter", name: "OpenRouter", base: "https://openrouter.ai/api/v1", model: "openai/gpt-4o-mini", cors: "ok" },
  { id: "qianfan", name: "百度千帆", base: "https://qianfan.baidubce.com/v2", model: "ernie-4.0-8k", cors: "ok" },
  { id: "baichuan", name: "百川智能", base: "https://api.baichuan-ai.com/v1", model: "Baichuan4", cors: "ok" },
  { id: "stepfun", name: "阶跃星辰", base: "https://api.stepfun.com/v1", model: "step-2-16k", cors: "ok" },
  { id: "sensenova", name: "商汤日日新", base: "https://api.sensenova.cn/compatible-mode/v1", model: "SenseChat-5", cors: "ok" },
  { id: "modelscope", name: "ModelScope 魔搭", base: "https://api-inference.modelscope.cn/v1", model: "Qwen/Qwen2.5-72B-Instruct", cors: "ok" },
  { id: "ppio", name: "PPIO 派欧云", base: "https://api.ppinfra.com/v3/openai", model: "deepseek-v3", cors: "ok" },
  { id: "minimax", name: "MiniMax", base: "https://api.minimax.chat/v1", model: "MiniMax-M1", cors: "ok" },
  { id: "openai", name: "ChatGPT / OpenAI", base: "https://api.openai.com/v1", model: "gpt-4o-mini", cors: "warn" },
];

export function normalizeBase(value: string) {
  return value.trim().replace(/\/+$/, "").replace(/\/chat\/completions$/i, "");
}

export function providerForBase(baseUrl: string) {
  const normalized = normalizeBase(baseUrl);
  return aiProviders.find((provider) => normalizeBase(provider.base) === normalized) ?? null;
}

export function endpoint(baseUrl: string) {
  const base = baseUrl.trim().replace(/\/+$/, "");
  return /\/chat\/completions$/i.test(base) ? base : `${base}/chat/completions`;
}
