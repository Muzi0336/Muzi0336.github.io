// 懒加载蓝桥真题分点评测分片 data/judge/<id>.js（window.LQ_JUDGE_<id>）。
// 加载或校验失败均返回 undefined，绝不阻断练习台：1393 题未建分片前走旧单样例路径。
import type { JudgeConfig } from './types.ts';
import { validateJudgeConfig } from './schema.ts';

const BASE = '/problems/lanqiao/data/judge';
const loadPromises = new Map<string, Promise<JudgeConfig | undefined>>();

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.dataset.judgeLoader = src;
    script.onload = () => resolve();
    script.onerror = () => {
      script.remove();
      reject(new Error('评测分片加载失败：' + src));
    };
    document.head.appendChild(script);
  });
}

export function loadJudgeConfig(problemId: string): Promise<JudgeConfig | undefined> {
  const cached = loadPromises.get(problemId);
  if (cached) return cached;
  const pending = (async () => {
    try {
      await loadScript(`${BASE}/${encodeURIComponent(problemId)}.js`);
      const raw = (window as unknown as Record<string, unknown>)[`LQ_JUDGE_${problemId}`];
      if (!raw) return undefined;
      const checked = validateJudgeConfig(raw);
      if (!checked.ok || !checked.config) {
        console.warn(`[judge] ${problemId} 评测配置无效：`, checked.errors);
        return undefined;
      }
      return checked.config;
    } catch {
      return undefined;
    }
  })();
  loadPromises.set(problemId, pending);
  return pending;
}
