import { validAttempt, validDraft } from './practice.ts';
type Entries = Record<string, string>;
type Stats = {
  added: number;
  updated: number;
  retained: number;
  skipped: number;
};
const format = "zyyc-local-records";
const rotationKeys = ["zyyc.rotate.events", "zyyc.rotate.courses", "zyyc.rotate.practice"];
const staticKeys = new Set([
  "cquiz.ans.v1",
  "contest.ans.cpp.v1",
  "contest.ans.java.v1",
  "contest.ans.python.v1",
  "mistakes.review.v1",
  "mistakes.preferences.v1",
  "arena.v1",
  "lq.seen",
  "lq.wrong",
  "hint.ladder.v2",
  "hint.ladder.v1",
  "zyyc.profile.v1",
]);
const objectKeys = new Set([
  "cquiz.ans.v1",
  "contest.ans.cpp.v1",
  "contest.ans.java.v1",
  "contest.ans.python.v1",
  "mistakes.review.v1",
  "mistakes.preferences.v1",
  "arena.v1",
  "lq.seen",
  "lq.wrong",
  "zyyc.profile.v1",
]);
const unsafeKeys = new Set(["__proto__", "constructor", "prototype"]);

function isAllowedKey(key: string) {
  if (!key || unsafeKeys.has(key) || key === "contest.ai.config.v1") return false;
  if (/^practice\.(?:attempt\.[a-f0-9-]{36}|(?:draft|code)\.[\w:.-]+)$/.test(key)) return true;
  if (staticKeys.has(key) || rotationKeys.includes(key)) return true;
  if (key.startsWith("cquiz.code.") && key.length > "cquiz.code.".length) return true;
  if (/^contest\.code\.(cpp|java|python)\.\S/.test(key)) return true;
  if (key.startsWith("lq.code.")) {
    const body = key.slice("lq.code.".length);
    const dot = body.lastIndexOf(".");
    return dot > 0 && dot < body.length - 1;
  }
  return false;
}

function group(key: string) {
  return key.includes(".code.")
    ? "drafts"
    : /preferences|profile|^zyyc\.rotate\./.test(key)
      ? "settings"
      : key.startsWith("hint.")
        ? "hints"
        : "learning";
}

function validateEntries(entries: unknown): Entries {
  if (!entries || typeof entries !== "object" || Array.isArray(entries)) throw Error("备份记录无效");
  const output: Entries = Object.create(null);
  for (const [key, value] of Object.entries(entries)) {
    if (!isAllowedKey(key) || typeof value !== "string") throw Error("备份中包含不支持的项目");
    if (rotationKeys.includes(key) && !["true", "false"].includes(value)) throw Error("轮换设置无效");
    if (key.startsWith('practice.attempt.') && !validAttempt(key, JSON.parse(value))) throw Error('练习记录格式无效');
    if (key.startsWith('practice.draft.') && !validDraft(key, JSON.parse(value))) throw Error('练习草稿信息无效');
    if (objectKeys.has(key)) {
      let parsed: unknown;
      try {
        parsed = JSON.parse(value);
      } catch {
        throw Error(`学习记录格式无效：${key}`);
      }
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw Error(`学习记录格式无效：${key}`);
    }
    output[key] = value;
  }
  return output;
}

export async function local() {
  return validateEntries(await window.StudyRecords.snapshot());
}

export async function exportData() {
  try {
    return { entries: await local(), conflicts: await window.StudyRecords.conflicts(), degraded: false };
  } catch (error) {
    if (!window.StudyRecords.status.startsWith("degraded")) throw error;
    const entries: Entries = Object.create(null);
    for (let index = 0; index < localStorage.length; index++) {
      const key = localStorage.key(index);
      if (!key || !isAllowedKey(key)) continue;
      const value = localStorage.getItem(key);
      if (value !== null) entries[key] = value;
    }
    return { entries: validateEntries(entries), conflicts: [] as StudyConflict[], degraded: true };
  }
}

export function backup(entries: Entries, draftConflicts: StudyConflict[] = []) {
  const groups: Record<string, Entries> = {};
  for (const [key, value] of Object.entries(entries)) {
    if (isAllowedKey(key)) (groups[group(key)] ??= {})[key] = value;
  }
  return { format, version: Object.keys(entries).some(k => k.startsWith("practice.")) ? 3 : 2, exportedAt: new Date().toISOString(), groups, draftConflicts };
}

export function decode(text: string) {
  const value = JSON.parse(text) as Record<string, unknown>;
  if (!value || Array.isArray(value) || value.format !== format || ![1, 2, 3].includes(Number(value.version))) {
    throw Error("备份格式或版本不受支持");
  }

  let entries: Entries;
  if (Number(value.version) >= 2) {
    if (!value.groups || typeof value.groups !== "object" || Array.isArray(value.groups)) throw Error("备份分类无效");
    const combined: Entries = Object.create(null);
    for (const [category, items] of Object.entries(value.groups)) {
      if (!["learning", "drafts", "settings", "hints"].includes(category)) throw Error("未知备份分类");
      if (!items || typeof items !== "object" || Array.isArray(items)) throw Error("备份分类无效");
      for (const [key, item] of Object.entries(items)) {
        if (!isAllowedKey(key) || group(key) !== category || typeof item !== "string") {
          throw Error("备份中包含不支持的项目");
        }
        combined[key] = item;
      }
    }
    entries = validateEntries(combined);
  } else {
    entries = validateEntries(value.entries);
  }

  const draftConflicts = Number(value.version) >= 2 ? (value.draftConflicts ?? []) : [];
  if (
    !Array.isArray(draftConflicts) ||
    draftConflicts.some(
      (conflict) =>
        !conflict ||
        typeof conflict !== "object" ||
        typeof conflict.id !== "string" ||
        typeof conflict.key !== "string" ||
        !isAllowedKey(conflict.key) ||
        !(conflict.key.includes(".code.") || conflict.key === "arena.v1") ||
        typeof conflict.value !== "string" ||
        !Number.isFinite(conflict.at) ||
        conflict.at <= 0,
    )
  ) {
    throw Error("草稿冲突副本无效");
  }

  return {
    format,
    version: 1 as const,
    exportedAt: typeof value.exportedAt === "string" ? value.exportedAt : new Date().toISOString(),
    entries,
    draftConflicts: draftConflicts as StudyConflict[],
  };
}

function merged(current: Entries, imported: Entries) {
  const stats: Stats = { added: 0, updated: 0, retained: 0, skipped: 0 };
  const entries: Entries = { ...current };
  for (const [key, value] of Object.entries(imported)) {
    if (!(key in current)) {
      entries[key] = value;
      stats.added++;
      continue;
    }
    if (current[key] === value) {
      stats.retained++;
      continue;
    }
    if (key.startsWith('practice.attempt.') && JSON.parse(current[key]).updated >= JSON.parse(value).updated) {
      stats.retained++;
      continue;
    }
    if (key.startsWith('practice.draft.') && JSON.parse(current[key]).at >= JSON.parse(value).at) {
      stats.retained++;
      continue;
    }
    if (key.includes(".code.") || key === "arena.v1") {
      stats.retained++;
      continue;
    }
    entries[key] = value;
    stats.updated++;
  }
  return { entries, result: stats, alternatives: imported };
}

export async function preview(value: ReturnType<typeof decode>) {
  return merged(await local(), value.entries).result;
}

export async function restore(value: ReturnType<typeof decode>) {
  return window.StudyRecords.merge(
    (current) => merged(validateEntries(current), value.entries),
    value.draftConflicts,
    true,
  );
}
