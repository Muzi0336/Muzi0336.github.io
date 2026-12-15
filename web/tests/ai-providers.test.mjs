import test from "node:test";
import assert from "node:assert/strict";
import {
  AGGREGATOR_MODEL_LIMIT,
  aiProviders,
  hasRecentModels,
  isRecentModel,
  modelsForProvider,
  providerForBase,
  recentModelCutoff,
} from "../src/data/ai-providers.ts";

const now = new Date(2026, 11, 15);

test("recent model window uses a rolling six calendar months", () => {
  assert.equal(recentModelCutoff(now), "2026-06-15");
  assert.equal(isRecentModel({ id: "on-cutoff", label: "", releasedAt: "2026-06-15" }, now), true);
  assert.equal(isRecentModel({ id: "before-cutoff", label: "", releasedAt: "2026-06-14" }, now), false);
});

test("every provider has a model dropdown with unique model ids", () => {
  for (const provider of aiProviders) {
    const options = modelsForProvider(provider, now);
    assert.ok(options.length > 0, provider.id);
    assert.equal(new Set(options.map((model) => model.id)).size, options.length, provider.id);
    for (const model of options) {
      assert.match(model.releasedAt, /^\d{4}-\d{2}-\d{2}$/, `${provider.id}: ${model.id}`);
    }
  }
});

test("direct providers show recent models and fall back when none are recent", () => {
  for (const provider of aiProviders.filter((item) => !item.aggregator)) {
    const options = modelsForProvider(provider, now);
    if (provider.id === "baichuan") {
      assert.equal(hasRecentModels(provider, now), false);
      assert.deepEqual(
        options.map((model) => model.id),
        ["Baichuan-M3-Plus", "Baichuan-M3"],
      );
      continue;
    }
    assert.ok(hasRecentModels(provider, now), provider.id);
    assert.ok(options.every((model) => isRecentModel(model, now)), provider.id);
  }
  const minimax = aiProviders.find((provider) => provider.id === "minimax");
  assert.deepEqual(
    modelsForProvider(minimax, now).map((model) => model.id),
    ["MiniMax-M4-Highspeed", "MiniMax-M4", "MiniMax-M3.1-Flash"],
  );
  const stepfun = aiProviders.find((provider) => provider.id === "stepfun");
  assert.deepEqual(
    modelsForProvider(stepfun, now).map((model) => model.id),
    ["step-5", "step-5-preview"],
  );
});

test("aggregators expose only the newest six models", () => {
  for (const provider of aiProviders.filter((item) => item.aggregator)) {
    const options = modelsForProvider(provider, now);
    assert.ok(options.length <= AGGREGATOR_MODEL_LIMIT, provider.id);
    assert.deepEqual(
      options.map((model) => model.releasedAt),
      [...options.map((model) => model.releasedAt)].sort((a, b) => b.localeCompare(a)),
      provider.id,
    );
  }
  const openrouter = aiProviders.find((provider) => provider.id === "openrouter");
  assert.ok(modelsForProvider(openrouter, now).some((model) => model.id === "openai/gpt-6.3-astra"));
});

test("legacy base URLs still resolve to their providers", () => {
  assert.equal(providerForBase("https://api.minimax.chat/v1")?.id, "minimax");
  assert.equal(providerForBase("https://api.sensenova.cn/compatible-mode/v1")?.id, "sensenova");
  assert.equal(providerForBase("https://api.ppio.com/v3/openai")?.id, "ppio");
});
