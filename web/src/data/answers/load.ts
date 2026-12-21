// 懒加载蓝桥结果填空参考答案分片 data/answers/<id>.js（window.LQ_ANSWER_<id>）。
// 加载或校验失败均返回 undefined，绝不阻断练习台：未产出答案的题不渲染参考答案块。
import type { AnswerCatalog, AnswerShard } from './types.ts';
import { validateAnswerCatalog, validateAnswerShard } from './schema.ts';

const BASE = '/problems/lanqiao/data/answers';
const shardPromises = new Map<string, Promise<AnswerShard | undefined>>();
let catalogPromise: Promise<AnswerCatalog | undefined> | undefined;

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.dataset.answerLoader = src;
    script.onload = () => resolve();
    script.onerror = () => {
      script.remove();
      reject(new Error('参考答案分片加载失败：' + src));
    };
    document.head.appendChild(script);
  });
}

export function loadAnswer(problemId: string): Promise<AnswerShard | undefined> {
  const cached = shardPromises.get(problemId);
  if (cached) return cached;
  const pending = (async () => {
    try {
      await loadScript(`${BASE}/${encodeURIComponent(problemId)}.js`);
      const raw = (window as unknown as Record<string, unknown>)[`LQ_ANSWER_${problemId}`];
      if (!raw) return undefined;
      const checked = validateAnswerShard(raw);
      if (!checked.ok || !checked.answer) {
        console.warn(`[answer] ${problemId} 参考答案分片无效：`, checked.errors);
        return undefined;
      }
      return checked.answer;
    } catch {
      return undefined;
    }
  })();
  shardPromises.set(problemId, pending);
  return pending;
}

export function loadAnswerCatalog(): Promise<AnswerCatalog | undefined> {
  if (catalogPromise) return catalogPromise;
  catalogPromise = (async () => {
    try {
      await loadScript(`${BASE}/catalog.js`);
      const raw = (window as unknown as Record<string, unknown>)['LQ_ANSWER_CATALOG'];
      const checked = validateAnswerCatalog(raw);
      if (!checked.ok || !checked.catalog) {
        console.warn('[answer] 答案目录无效：', checked.errors);
        return undefined;
      }
      return checked.catalog;
    } catch {
      return undefined;
    }
  })();
  return catalogPromise;
}
