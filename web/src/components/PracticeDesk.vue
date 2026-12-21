<script setup lang="ts">
import { ref, computed, nextTick, onMounted, onBeforeUnmount, watch, shallowRef } from 'vue';
import {
  BookOpen,
  CodeXml,
  ClipboardCheck,
  Columns2,
  Maximize,
  Focus,
  Copy,
  FileCode,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Play,
  Square,
  Sparkles,
  ExternalLink,
  ListChecks,
  Check,
  GripVertical,
  Moon,
  Sun,
} from 'lucide-vue-next';
import { adapt, connectLesson, type Question } from '../data/question';
import {
  buildInfoRows,
  lanqiaoLinks,
  loadLanqiaoPapers,
  loadLanqiaoUnit,
  paperLinks,
  paperSections,
  refLinks,
  renderMath,
  statementText,
  type PaperMeta,
} from '../data/lanqiao-unit';
import {
  contestCodeId,
  contestCodeInfo,
  contestConfig,
  contestDisplayTitle,
  contestNavigation,
  contestStemParagraphs,
  contestSubblocks,
  contestTitle,
  loadContestData,
  type ContestConfig,
} from '../data/contest-unit';
import {
  algorithmCodeLangs,
  algorithmCodeText,
  algorithmHighlight,
  algorithmInfoRows,
  algorithmQuizState,
  algorithmSameTrack,
  algorithmSourceInfo,
  formatAlgorithmText,
  loadAlgorithmUnit,
  saveAlgorithmQuiz,
  type AlgorithmUnit,
} from '../data/algorithm-unit';
import { escapeHtml, renderQuestionMarkdown } from '../data/site-markdown';
import {
  attempts,
  saveAttempt,
  draftKey,
  languages,
  outcomes,
  reasons,
  failed,
  solved,
  type Attempt,
  type Outcome,
  type Language,
} from '../records/practice';
import { diagnose, enabled, type AdviceMode, type Finding } from '../data/diagnose';
import { markdownToText } from '../data/markdown';
import { runPython } from '../data/python';
import { runWandbox } from '../data/wandbox';
import { runJudge, type ProgressEvent } from '../data/judge/engine';
import { loadJudgeConfig } from '../data/judge/load';
import type { JudgeConfig, SubmissionResult, JudgeLanguage } from '../data/judge/types';
import type { StarterLang } from '../data/lq';
import CodeDesk from './CodeDesk.vue';
import JudgePanel from './JudgePanel.vue';
import AutoDiagnose from './AutoDiagnose.vue';
import AttemptHistory from './AttemptHistory.vue';
import MarkdownAnswer from './MarkdownAnswer.vue';
import LanqiaoSolution from './LanqiaoSolution.vue';
import AnswerReference from './AnswerReference.vue';
import { useTheme } from './useTheme';
import '../styles/practice.css';

const returnPath = encodeURIComponent(location.pathname + location.search + location.hash);
const { dark, choose } = useTheme();
const mobileLayout = window.matchMedia('(max-width: 860px), (pointer: coarse) and (max-height: 500px)');
const mobile = ref(mobileLayout.matches);
function updateLayout() {
  mobile.value = mobileLayout.matches;
}
const themeLabel = computed(() => dark.value ? '切换到浅色模式' : '切换到暗色模式');
const desk = ref<HTMLElement>(),
  split = ref<HTMLElement>(),
  editor = ref<InstanceType<typeof CodeDesk>>();
const q = shallowRef<Question>(),
  info = shallowRef<ReturnType<typeof adapt>>();
// 三类题目页均已切到独立 Astro 路由：PracticeDesk 自己加载数据并原生渲染。
// 学院蓝桥课程练习页仍通过 window.practiceQuestion + practice-ready 交接，保留旧路径。
type NativeKind = '' | 'lq' | 'contest' | 'algorithm';
const nativeKind = ref<NativeKind>(''),
  loading = ref(false),
  loadError = ref(''),
  papers = ref<Record<string, PaperMeta>>({});
const nativeLq = computed(() => nativeKind.value === 'lq');
const nativeContest = computed(() => nativeKind.value === 'contest');
const nativeAlgorithm = computed(() => nativeKind.value === 'algorithm');
const errorBack = computed(() =>
  nativeAlgorithm.value
    ? { href: 'bank.html', label: '返回算法题库' }
    : nativeLq.value
      ? { href: 'index.html', label: '返回蓝桥真题大厅' }
      : { href: 'index.html', label: '返回真题列表' },
);
const contestInfo = shallowRef<ContestConfig>();
const algorithmUnit = shallowRef<AlgorithmUnit>();
const tab = ref('题目'),
  panel = ref('测试用例'),
  mode = ref('分屏'),
  focus = ref(false),
  ratio = ref(46);
const lang = ref<Language>('cpp'),
  code = ref(''),
  choice = ref(''),
  submitted = ref(false),
  saved = ref('自动保存'),
  notice = ref(''),
  storageError = ref('');
const sample = ref(0),
  expanded = ref(false),
  input = ref(''),
  expected = ref(''),
  manual = ref(false),
  noStdin = ref(false);
// 分点评测（阶段3）：仅当本题存在 data/judge/<id>.js 配置时启用；否则回退旧单样例路径。
const judgeConfig = shallowRef<JudgeConfig>(),
  judgeResult = shallowRef<SubmissionResult>(),
  judgeRunning = ref(false),
  judgeProgress = ref<ProgressEvent | null>(null);
const cases = computed(() => info.value?.samples || []),
  example = computed(() => cases.value[sample.value]),
  fill = computed(() => info.value?.lqInfo?.fill),
  fillAnswer = ref('');
// 语言下拉始终展示全部支持语言（含 C#）；默认选中由 adapt 按题目赛道推断，
// 分点引擎仅对 cpp/c/java/python 生效，其它语言回退单样例在线运行。
const paperView = computed(() => (nativeLq.value && q.value ? paperSections(q.value) : null));
const nativeStem = computed(() =>
  (paperView.value?.stem || []).map((section) => ({
    ...section,
    html: renderQuestionMarkdown(section.md),
  })),
);
const nativeTail = computed(() =>
  (paperView.value?.tail || []).map((section) => ({
    ...section,
    html: renderQuestionMarkdown(section.md),
  })),
);
const nativeImages = computed(() => paperView.value?.extraImages || []);
const ioCards = computed(() => {
  const view = paperView.value;
  if (!view || fill.value?.kind === 'result') return [];
  const cards: { label: string; html: string }[] = [];
  if (view.ioIn || view.ioOut) {
    cards.push({
      label: '输入格式',
      html: view.ioIn
        ? renderQuestionMarkdown(view.ioIn.md)
        : '<span style="color:var(--muted)">原题未单列输入格式</span>',
    });
    cards.push({
      label: '输出格式',
      html: view.ioOut
        ? renderQuestionMarkdown(view.ioOut.md)
        : '<span style="color:var(--muted)">原题未单列输出格式</span>',
    });
  }
  return cards;
});
const noteHtml = computed(() => renderQuestionMarkdown(q.value?.note));
const infoRows = computed(() => (q.value ? buildInfoRows(q.value, fill.value?.label || '') : []));
const refItems = computed(() => (q.value ? refLinks(q.value) : []));
const paperItems = computed(() => (q.value ? paperLinks(q.value, papers.value) : []));

/* ---------- contest 原生渲染状态 ---------- */
const contestLadderEl = ref<HTMLElement>();
const contestRefOpen = ref(false);
const contestSource = computed(() => {
  const source = q.value?.source;
  return typeof source === 'object' && source ? source : {};
});
const contestCode = computed(() => (nativeContest.value && q.value ? contestCodeInfo(q.value) : null));
const contestParagraphs = computed(() => (nativeContest.value && q.value ? contestStemParagraphs(q.value) : []));
const contestBlocks = computed(() =>
  nativeContest.value && q.value ? contestSubblocks(q.value) : { io: [], tail: [] },
);
const contestCodeText = computed(() => contestCode.value?.text || '');

/* ---------- algorithm 原生渲染状态 ---------- */
const algorithmLadderEl = ref<HTMLElement>();
const algorithmDemoEl = ref<HTMLElement>();
const algorithmLang = ref('cpp');
const algorithmCodeOpen = ref(false);
const algorithmQuiz = ref<Record<string, number>>({});
const algorithmLangs = algorithmCodeLangs();
const algorithmStem = computed(() =>
  nativeAlgorithm.value && q.value ? formatAlgorithmText(q.value.statement) : '',
);
const algorithmIoCards = computed(() =>
  nativeAlgorithm.value && q.value
    ? [
        { label: 'INPUT', html: formatAlgorithmText(q.value.input) },
        { label: 'OUTPUT', html: formatAlgorithmText(q.value.output) },
      ]
    : [],
);
const algorithmRows = computed(() => (nativeAlgorithm.value && q.value ? algorithmInfoRows(q.value) : []));
const algorithmSource = computed(() =>
  nativeAlgorithm.value && q.value ? algorithmSourceInfo(q.value) : { url: '', text: '—' },
);
const algorithmSame = computed(() =>
  nativeAlgorithm.value && algorithmUnit.value ? algorithmSameTrack(algorithmUnit.value.arena, q.value!) : [],
);
const algorithmQuizzes = computed(() => (nativeAlgorithm.value && q.value ? q.value.quizzes || [] : []));
const algorithmHasDemo = computed(
  () => !!(q.value?.animation && q.value.animation.type && q.value.animation.type !== 'none'),
);
const algorithmCodeViews = computed(() =>
  algorithmLangs.map((item) => ({
    ...item,
    html: nativeAlgorithm.value && q.value ? algorithmHighlight(q.value, item.key) : '',
    raw: nativeAlgorithm.value && q.value ? algorithmCodeText(q.value, item.key) : '',
  })),
);
const algorithmCurrentCode = computed(
  () => algorithmCodeViews.value.find((item) => item.key === algorithmLang.value)?.raw || '',
);
const algorithmCodeId = computed(() => String(q.value?.id || ''));

const items = ref<Attempt[]>([]),
  current = ref<Attempt>(),
  review = ref(false),
  note = ref(''),
  tags = ref<string[]>([]);
const prior = computed(() => {
  const earlier = items.value.filter((a) => a.id !== current.value?.id && failed(a.outcome));
  return earlier.find((a) => a.tags.length || a.note) || earlier[0];
});
const auto = ref(false),
  running = ref(''),
  thinking = ref(false),
  summary = ref(''),
  adviceError = ref(''),
  issues = ref<Finding[]>([]),
  failureLine = ref(0),
  customAsk = ref('');
const marks = computed(() => [
  ...(failureLine.value ? [{ line: failureLine.value, reason: 'Python 运行错误', actual: true }] : []),
  ...issues.value.flatMap((i) => (i.line ? [{ line: i.line, reason: markdownToText(i.reason) }] : [])),
]);
let statement = '',
  timer = 0,
  lastActive = Date.now(),
  seconds = 0,
  saveTimer = 0,
  request: AbortController | undefined,
  run: AbortController | undefined;
const hints = new Set<string>(),
  sent = new Set<string>();
const templates = {
  cpp: '#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n    \n    return 0;\n}',
  c: '#include <stdio.h>\n\nint main(void) {\n    \n    return 0;\n}',
  python: 'def main():\n    pass\n\nif __name__ == "__main__":\n    main()\n',
  java: 'import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner in = new Scanner(System.in);\n    }\n}',
  csharp: 'using System;\n\nclass Program {\n    static void Main() {\n        \n    }\n}',
};
const prompt = computed(() => {
  const result = current.value?.outcome;
  if (result && solved(result)) return '总结本次突破与复杂度';
  if (result && failed(result) && prior.value && !info.value?.single) return '对比之前的失败';
  if (result === 'error') return '定位报错位置';
  if (result === 'mismatch') return '分析输出差异';
  if (result === 'wrong') return '分析错误原因';
  return code.value.trim() ? '检查代码' : '帮我理解题意';
});
// On phones the question, answer and console share a single scroll container.
function scrollMobile(selector: string) {
  if (!mobile.value) return;
  nextTick(() => split.value?.querySelector(selector)?.scrollIntoView({ block: 'start' }));
}
function openPanel(name: string, scroll = true) {
  panel.value = name;
  if (scroll) scrollMobile('.pd-console');
  if (mode.value !== '分屏') mode.value = '分屏';
}
function left(name: string) {
  tab.value = name;
  scrollMobile('.pd-left');
  if (name === '题解') hints.add('题解');
  if (mode.value === '编辑') mode.value = '分屏';
}
function anchor() {
  const hash = location.hash;
  if (hash === '#history') left('做题记录');
  else if (hash === '#sec-sol') left('题解');
  else if (hash === '#sec-write' || hash === '#editorSec') scrollMobile('.pd-right');
  else if (hash.startsWith('#sec-')) {
    left('题目');
    nextTick(() => document.getElementById(hash.slice(1))?.scrollIntoView());
  }
}
function resize(n: number) {
  ratio.value = Math.min(68, Math.max(30, n));
  try {
    localStorage.setItem('practice.width', String(ratio.value));
  } catch {}
}
function drag(e: PointerEvent) {
  if (!e.buttons || !split.value) return;
  const r = split.value.getBoundingClientRect();
  resize(Math.round((100 * (e.clientX - r.x)) / r.width));
}
function active() {
  lastActive = Date.now();
}
function mergeAdjacentLists(root: ParentNode) {
  for (const list of root.querySelectorAll<HTMLOListElement>('ol + ol')) {
    const previous = list.previousElementSibling;
    if (!previous || previous.tagName !== 'OL') continue;
    previous.append(...list.children);
    list.remove();
  }
}

// 3351 的存档题面把减号写成了问号；只在原生渲染的题面里修复，不改题库数据。
function fixRotatedNotation(root: HTMLElement) {
  for (const paragraph of root.querySelectorAll<HTMLElement>('p')) {
    if (paragraph.children.length) continue;
    const text = paragraph.textContent || '';
    const parts = text.replace('Bk?1', 'Bk−1').split(/(Ai|B(?:k−1|[12k]))/g);
    if (parts.length === 1) continue;
    paragraph.replaceChildren();
    parts.forEach((part, i) => {
      if (i % 2 === 0) paragraph.append(part);
      else {
        const sub = document.createElement('sub');
        sub.textContent = part.slice(1);
        paragraph.append(part[0], sub);
      }
    });
  }
}

function prepareNativePaper() {
  const host = desk.value;
  if (!host) return;
  if (String(q.value?.id) === '3351') {
    const stem = host.querySelector<HTMLElement>('[data-slot="stem"]');
    if (stem) fixRotatedNotation(stem);
  }
  mergeAdjacentLists(host);
  for (const slot of ['stem', 'io', 'tail']) renderMath(host.querySelector<HTMLElement>(`[data-slot="${slot}"]`));
}

function prepareContestPaper(question: Question, config: ContestConfig, ephemeral: boolean) {
  const root = contestLadderEl.value;
  if (!root || !window.HintLadder) return;
  const steps = window.ProgressiveAnalysis
    ? window.ProgressiveAnalysis.contest(question, escapeHtml)
    : [{ title: '完整解析', html: '<p>' + escapeHtml(question.expl || '这道题暂无解析。') + '</p>' }];
  const ladder = window.HintLadder.mount(root, {
    key: 'contest:' + config.lang + ':' + question.id,
    steps,
    note: question.kind === 'single' ? '作答后直接查看解析' : '未作答时逐步引导；展开后逐步推导',
    ephemeral,
  });
  window.__contestLadder = ladder || undefined;
  if (ladder && !ephemeral && question.kind === 'single') {
    try {
      const saved = JSON.parse(localStorage.getItem(config.answerKey) || '{}');
      if (saved[question.id]) ladder.unlock({ expand: false });
    } catch {}
  }
}

function prepareAlgorithmPaper(question: Question, ephemeral: boolean) {
  algorithmQuiz.value = ephemeral ? {} : algorithmQuizState(question);
  const root = algorithmLadderEl.value;
  if (root && window.HintLadder) {
    const steps = window.ProgressiveAnalysis
      ? window.ProgressiveAnalysis.algorithm(question, formatAlgorithmText)
      : [
          {
            title: '完整推导',
            html: '<p>' + formatAlgorithmText(String(question.analysis?.approach || '暂无推导。')) + '</p>',
          },
        ];
    const ladder = window.HintLadder.mount(root, {
      key: 'algorithm:' + question.id,
      steps,
      note: ephemeral ? '复习模式：提示只保留在当前页面' : '未作答时逐步引导；作答自测后全部解锁',
      ephemeral,
    });
    window.__deriveLadder = ladder || undefined;
    if (ladder && !ephemeral && Object.keys(algorithmQuiz.value).length) ladder.unlock({ expand: false });
  }
  if (algorithmDemoEl.value && window.renderArenaDemo && question.animation?.type !== 'none') {
    window.renderArenaDemo(algorithmDemoEl.value, question, { compact: false });
  }
}

function chooseAlgorithmQuiz(questionIndex: number, optionIndex: number) {
  algorithmQuiz.value = { ...algorithmQuiz.value, [String(questionIndex)]: optionIndex };
  if (!info.value?.retry && q.value) saveAlgorithmQuiz(q.value, questionIndex, optionIndex);
  window.__deriveLadder?.unlock({ expand: false });
}

function algorithmSameHref(id: string) {
  return 'q.html?id=' + encodeURIComponent(id) + (info.value?.retry ? '&review=1' : '');
}

function optionLetter(index: number) {
  return String.fromCharCode(65 + index);
}

async function start() {
  if (info.value) return;
  let unitLinks: { prev?: string; next?: string; back?: string } | undefined;
  const params = new URLSearchParams(location.search);
  let contestCfg: ContestConfig | undefined;
  if (window.practiceQuestion) {
    q.value = window.practiceQuestion;
  } else {
    loading.value = true;
    loadError.value = '';
    try {
      if (location.pathname.includes('/lanqiao/')) {
        const id = params.get('id') || '';
        if (!id) throw new Error('缺少题号参数');
        const unit = await loadLanqiaoUnit(id);
        q.value = unit.q;
        nativeKind.value = 'lq';
        unitLinks = lanqiaoLinks(unit, params);
      } else if (/\/problems\/contest\/.*q\.html$/.test(location.pathname)) {
        contestCfg = contestConfig();
        const data = await loadContestData(contestCfg);
        const id = params.get('id') || '';
        const item = data.questions.find((question) => String(question.id) === id);
        if (!item) throw new Error('没有找到这道题');
        q.value = item;
        contestInfo.value = contestCfg;
        nativeKind.value = 'contest';
        unitLinks = contestNavigation(data.questions, item, params.get('review') === '1');
      } else if (/\/problems\/algorithm\/q\.html$/.test(location.pathname)) {
        const unit = await loadAlgorithmUnit(params.get('id') || undefined);
        q.value = unit.problem;
        algorithmUnit.value = unit;
        nativeKind.value = 'algorithm';
        unitLinks = { prev: unit.prev, next: unit.next, back: unit.back };
      } else {
        loading.value = false;
        return;
      }
    } catch (error) {
      loadError.value = error instanceof Error ? error.message : String(error);
      loading.value = false;
      return;
    }
  }
  const question = q.value!;
  const d = (info.value = adapt(question, unitLinks));
  if (nativeContest.value) d.title = contestDisplayTitle(question);
  loading.value = false;
  if (nativeLq.value) document.title = question.title + ' · 蓝桥真题｜朝云暮辞';
  else if (nativeContest.value && contestCfg) document.title = contestTitle(question, contestCfg);
  else if (nativeAlgorithm.value) document.title = question.title + ' · 朝云暮辞 ARENA';
  if (d.single) panel.value = '运行结果';
  if (d.retry) hints.add('重做');
  lang.value = d.lang;
  try {
    const last = JSON.parse(localStorage.getItem('practice.draft.' + d.key) || 'null');
    if (
      last &&
      last.retry === d.retry &&
      Object.hasOwn(languages, last.lang) &&
      !new URLSearchParams(location.search).has('lang') &&
      !new URLSearchParams(location.search).has('list')
    )
      lang.value = last.lang;
  } catch {}
  try {
    ratio.value = Math.max(30, Math.min(68, Number(localStorage.getItem('practice.width')) || 46));
  } catch {}
  // 代码补全题：题干给出的语言优先，当前语言没有对应源码就切到第一个可用语言
  const st = d.lqInfo?.fill;
  if (st?.kind === 'code' && st.langs.length && !starterText(lang.value))
    lang.value = languageForStarter(st.langs[0]);
  await nextTick();
  if (nativeKind.value) {
    const ephemeral = d.retry;
    if (nativeLq.value) {
      judgeConfig.value = undefined;
      judgeResult.value = undefined;
      void loadJudgeConfig(String(question.id)).then((cfg) => {
        judgeConfig.value = cfg;
      });
      try {
        const seen = JSON.parse(localStorage.getItem('lq.seen') || '{}') || {};
        seen[question.id] = 1;
        localStorage.setItem('lq.seen', JSON.stringify(seen));
      } catch {}
      if (question.paperRefs?.length) papers.value = await loadLanqiaoPapers();
      statement = statementText(question);
      prepareNativePaper();
    } else if (nativeContest.value && contestCfg) {
      prepareContestPaper(question, contestCfg, ephemeral);
    } else if (nativeAlgorithm.value) {
      prepareAlgorithmPaper(question, ephemeral);
    }
    document.body.classList.add('desk-active');
    if (!nativeLq.value) {
      const readSlot = (name: string) =>
        desk.value?.querySelector<HTMLElement>(`[data-slot="${name}"]`)?.textContent || '';
      statement = [
        question.title,
        readSlot('stem'),
        readSlot('io'),
        readSlot('tail'),
        JSON.stringify(question.options || {}),
      ].join('\n');
    }
  } else {
    statement = connectLesson(desk.value!, question, () => ask('给我一点思路', 'hint'));
    document.body.classList.add('desk-active');
    const legacy = document.querySelector<HTMLElement>('.qwrap,.problem-wrap');
    legacy?.setAttribute('inert', '');
    legacy?.querySelector('.qtitle')?.classList.remove('qtitle');
    document.querySelector('#main')?.removeAttribute('id');
    desk.value!.id = 'main';
  }
  if (!cases.value.length) manual.value = true;
  readDraft();
  if (st?.kind === 'code' && !code.value.trim() && starterText(lang.value)) {
    code.value = starterText(lang.value);
    saved.value = '已填入题干代码';
  }
  noStdin.value = !!st?.kind;
  loadAnswer();
  anchor();
  try {
    items.value = attempts(await window.StudyRecords.snapshot(), d.key);
  } catch {
    storageError.value = '历史记录读取失败，请检查本机存储。';
  }
}
onMounted(() => {
  mobileLayout.addEventListener('change', updateLayout);
  window.addEventListener('practice-ready', start);
  window.addEventListener('hashchange', anchor);
  window.addEventListener('pagehide', flushDraft);
  timer = window.setInterval(() => {
    if (!document.hidden && Date.now() - lastActive < 60000) seconds++;
  }, 1000);
  void start();
});
onBeforeUnmount(() => {
  mobileLayout.removeEventListener('change', updateLayout);
  window.clearInterval(timer);
  window.removeEventListener('practice-ready', start);
  window.removeEventListener('hashchange', anchor);
  window.removeEventListener('pagehide', flushDraft);
  flushDraft();
  request?.abort();
  run?.abort();
});
watch(focus, (v) => document.body.classList.toggle('desk-focus', v));
function readDraft() {
  const d = info.value!;
  if (d.single) return;
  try {
    const key = draftKey(d.key, lang.value, d.retry);
    const stored = localStorage.getItem(key);
    code.value =
      key === 'arena.v1' ? JSON.parse(stored || '{}').code?.[d.id]?.[lang.value] || '' : stored || '';
    saved.value = '自动保存';
  } catch {
    saved.value = '读取失败';
  }
}
function flushDraft() {
  if (!saveTimer) return;
  window.clearTimeout(saveTimer);
  saveTimer = 0;
  const d = info.value!,
    storage = draftKey(d.key, lang.value, d.retry);
  try {
    if (storage === 'arena.v1') {
      const data = JSON.parse(localStorage.getItem(storage) || '{}');
      ((data.code ??= {})[d.id] ??= {})[lang.value] = code.value;
      localStorage.setItem(storage, JSON.stringify(data));
      if (window.A) window.A.state.code = data.code;
    } else localStorage.setItem(storage, code.value);
    localStorage.setItem(
      'practice.draft.' + d.key,
      JSON.stringify({
        key: d.key,
        title: d.title,
        at: Date.now(),
        lang: lang.value,
        retry: d.retry,
        storage,
      }),
    );
    saved.value = '已保存';
  } catch {
    saved.value = '保存失败，请复制草稿';
  }
}
function clearAdvice() {
  request?.abort();
  request = undefined;
  thinking.value = false;
  summary.value = '';
  adviceError.value = '';
  issues.value = [];
  failureLine.value = 0;
}
function invalidate() {
  clearAdvice();
  current.value = undefined;
  review.value = false;
  notice.value = '';
  if (panel.value === '运行结果' && !info.value?.single) panel.value = '测试用例';
}
function edit(text: string) {
  if (text === code.value) return;
  invalidate();
  code.value = text;
  saved.value = '保存中';
  clearTimeout(saveTimer);
  saveTimer = window.setTimeout(flushDraft, 350);
}
const STARTER_KEY: Record<Language, StarterLang | ''> = {
  cpp: 'cpp',
  c: 'c',
  java: 'java',
  python: 'py',
  csharp: '',
};
function starterLang(language: Language) {
  return STARTER_KEY[language] || '';
}
function languageForStarter(starter: StarterLang): Language {
  return starter === 'py' ? 'python' : starter;
}
function starterText(language: Language) {
  const key = starterLang(language);
  return key ? fill.value?.starters[key] || '' : '';
}
function insertStarter() {
  const text = starterText(lang.value);
  if (!text) return;
  if (!code.value.trim() || confirm('用题干源代码替换当前草稿？'))
    replace(text);
}
function loadAnswer() {
  try {
    fillAnswer.value = localStorage.getItem('lq.answer.' + info.value!.id) || '';
  } catch {
    fillAnswer.value = '';
  }
}
function saveAnswer() {
  try {
    localStorage.setItem('lq.answer.' + info.value!.id, fillAnswer.value);
  } catch {}
}
function changeLanguage(e: Event) {
  flushDraft();
  invalidate();
  lang.value = (e.target as HTMLSelectElement).value as Language;
  readDraft();
  if (!code.value.trim() && starterText(lang.value)) {
    code.value = starterText(lang.value);
    saved.value = '已填入题干代码';
  }
}
function replace(text: string) {
  if (!code.value || confirm('替换当前草稿？')) edit(text);
}
function selectCase(i: number, showTest = true) {
  sample.value = Math.max(i, 0);
  manual.value = i < 0;
  expanded.value = false;
  if (i < 0) {
    // 首次切到自定义输入时带入当前样例，避免两个空框只能手敲；用户已改则不覆盖。
    if (!input.value && example.value?.input) input.value = example.value.input;
    if (!expected.value && example.value?.output) expected.value = example.value.output;
  }
  noStdin.value = false;
  invalidate();
  openPanel('测试用例', showTest);
}
function fillCurrentSample() {
  if (!example.value) return;
  input.value = example.value.input || '';
  expected.value = example.value.output || '';
  noStdin.value = false;
  invalidate();
}
function toggleNoStdin(checked: boolean) {
  noStdin.value = checked;
  invalidate();
}
function copy(text: string) {
  navigator.clipboard
    .writeText(text)
    .then(() => (notice.value = '已复制'))
    .catch(() => (notice.value = '复制失败，请手动复制'));
}
function evidence() {
  const skipInput = manual.value && noStdin.value;
  return {
    input: skipInput ? '' : manual.value ? input.value : example.value?.input || '',
    expected: manual.value ? expected.value : example.value?.output || '',
  };
}
function snapshot() {
  const d = info.value!;
  return {
    key: d.key,
    title: d.title,
    lang: lang.value,
    contestTrack: d.contestTrack,
    code: d.single ? choice.value : code.value,
    seconds,
    aids: Array.from(hints),
    ...evidence(),
  };
}
async function persist(a: Attempt) {
  try {
    await saveAttempt(a);
    storageError.value = '';
  } catch {
    storageError.value = '本次记录未保存，请检查存储空间后重试。';
  }
}
function record(
  outcome: Outcome,
  method: string,
  output = '',
  error = '',
  snap = snapshot(),
  extra: Partial<Attempt> = {},
) {
  const d = info.value!,
    at = Date.now();
  seconds = 0;
  const guidance = summary.value;
  const last = current.value;
  if (
    method === '本人记录' &&
    last &&
    last.code === snap.code &&
    last.lang === snap.lang &&
    last.input === snap.input &&
    last.expected === snap.expected &&
    (outcome === 'wrong' ? failed(last.outcome) : ['sample', 'match', 'run'].includes(last.outcome))
  ) {
    output = last.output;
    error = last.error;
  }
  clearAdvice();
  flushDraft();
  const a: Attempt = {
    ...snap,
    ...extra,
    id: crypto.randomUUID(),
    at,
    updated: at,
    outcome,
    method,
    output,
    error,
    tags: [],
    note: '',
    diagnosis: guidance,
  };
  items.value.unshift(a);
  void persist(a);
  if (
    !d.single &&
    (code.value !== a.code ||
      lang.value !== a.lang ||
      a.input !== evidence().input ||
      a.expected !== evidence().expected)
  ) {
    notice.value = '上一版本结果已存入做题记录';
    return;
  }
  current.value = a;
  tags.value = [];
  note.value = '';
  review.value = failed(outcome) || solved(outcome);
  notice.value = '';
  openPanel('运行结果');
  if (error)
    failureLine.value = Number([...error.matchAll(/File "solution.py", line (\d+)/g)].at(-1)?.[1] || 0);
  if (failed(outcome) && enabled() && !d.single) {
    const fingerprint = JSON.stringify([a.code, a.lang, a.input, a.expected, a.output, a.error]);
    if (!sent.has(fingerprint)) {
      sent.add(fingerprint);
      void ask(
        outcome === 'error' ? '定位报错位置' : outcome === 'mismatch' ? '分析输出差异' : '分析错误原因',
        'diagnosis',
        true,
      );
    }
  }
}
function reflect() {
  const a = current.value;
  if (!a) return;
  a.tags = [...tags.value];
  a.note = note.value.trim();
  a.updated = Date.now();
  void persist(a);
  review.value = false;
  notice.value = '已更新复盘';
}
function submit() {
  const d = info.value!;
  if (!choice.value || submitted.value) return;
  const ok = choice.value === q.value?.answer;
  submitted.value = true;
  if (!d.retry)
    try {
      const key = d.track === 'c' ? 'cquiz.ans.v1' : `contest.ans.${d.track}.v1`,
        all = JSON.parse(localStorage.getItem(key) || '{}');
      all[d.id] = { k: choice.value, ok, at: Date.now() };
      localStorage.setItem(key, JSON.stringify(all));
    } catch {
      notice.value = '旧版进度未同步';
    }
  window.__contestLadder?.unlock({ expand: false });
  record(ok ? 'correct' : 'wrong', '单选题', choice.value, '', {
    ...snapshot(),
    expected: q.value?.answer || '',
  });
}
async function verify() {
  if (running.value) return;
  const snap = snapshot(),
    custom = manual.value,
    python = lang.value === 'python';
  if (!code.value.trim()) {
    notice.value = python ? '请先输入 Python 代码' : `请先输入 ${languages[lang.value]} 代码`;
    scrollMobile('.pd-right');
    return;
  }
  // 本题存在分点评测配置且当前语言受支持：走逐用例批量评测，否则回退旧单样例路径。
  if (judgeConfig.value && judgeConfig.value.languages.includes(lang.value as JudgeLanguage)) {
    await verifyJudge(snap);
    return;
  }
  const method = python ? 'Python 运行' : `${languages[lang.value]} 在线运行`;
  let output = '';
  notice.value = '';
  run = new AbortController();
  running.value = python ? '加载 Python…' : '正在提交在线编译…';
  openPanel('运行结果');
  try {
    if (python) {
      const r = await runPython(code.value, snap.input, run.signal, () => (running.value = '正在运行…'));
      output = r.output;
      if (r.stopped || r.error) {
        record(r.stopped ? 'stopped' : 'error', method, output, r.error, snap);
        return;
      }
    } else {
      running.value = '正在在线编译运行…（约 5–20 秒）';
      const r = await runWandbox(lang.value as Exclude<Language, 'python'>, code.value, snap.input, run.signal);
      output = r.output;
      if (r.stopped || r.error) {
        record(r.stopped ? 'stopped' : 'error', method, output, r.error, snap);
        return;
      }
    }
  } catch (e) {
    notice.value = python
      ? 'Python 加载失败，请检查网络后重试。'
      : e instanceof Error
        ? e.message
        : '在线编译失败，请检查网络后重试。';
    return;
  } finally {
    running.value = '';
    run = undefined;
  }
  const normalize = (s: string) => s.replace(/\r\n?/g, '\n').trimEnd();
  record(
    !snap.expected
      ? 'run'
      : normalize(output) !== normalize(snap.expected)
        ? 'mismatch'
        : custom
          ? 'match'
          : 'sample',
    method,
    output,
    '',
    snap,
  );
}
// 分点评测：逐用例串行运行，按点计分；全 AC 记 solved，部分分记 mismatch（不自动进错题本），
// 全失败记 wrong（进错题本），CE 记 error，SE/中止不计分可重试。
async function verifyJudge(snap: ReturnType<typeof snapshot>) {
  const cfg = judgeConfig.value;
  if (!cfg) return;
  judgeRunning.value = true;
  judgeResult.value = undefined;
  judgeProgress.value = null;
  running.value = '正在逐点评测…';
  notice.value = '';
  openPanel('运行结果');
  run = new AbortController();
  try {
    const result = await runJudge(cfg, code.value, lang.value as JudgeLanguage, {
      signal: run.signal,
      onProgress: (p) => {
        judgeProgress.value = p;
        running.value = `正在评测第 ${p.index + 1}/${p.total} 点…`;
      },
    });
    if (run.signal.aborted) return;
    judgeResult.value = result;
    const earned = result.totalScore;
    const max = result.maxScore;
    let outcome: Outcome;
    if (result.status === 'AC') outcome = 'solved';
    else if (result.status === 'CE') outcome = 'error';
    else if (result.status === 'SE') {
      notice.value = '评测引擎异常或已中止，本次不计分，可重试。';
      return;
    } else outcome = earned > 0 ? 'mismatch' : 'wrong';
    const passed = result.cases.filter((c) => c.status === 'AC').length;
    record(
      outcome,
      '分点评测',
      `得分 ${earned}/${max} · ${passed}/${result.cases.length} 点通过`,
      result.compilerError || '',
      snap,
      {
        score: earned,
        maxScore: max,
        caseResults: result.cases,
        judgeConfigVersion: result.configVersion,
        judgeEngine: result.engine,
      },
    );
  } catch (e) {
    if (!run.signal.aborted)
      notice.value = e instanceof Error ? e.message : '评测失败，请检查网络后重试。';
  } finally {
    judgeRunning.value = false;
    judgeProgress.value = null;
    running.value = '';
    run = undefined;
  }
}
// 刷新后从最近一条分点 Attempt 回放（内存结果优先），供运行结果面板与历史回看共用。
const activeJudgeResult = computed<SubmissionResult | null>(() => {
  if (judgeResult.value) return judgeResult.value;
  const a = current.value;
  if (a?.caseResults?.length) {
    return {
      id: a.id,
      problemId: info.value?.id || '',
      language: a.lang as JudgeLanguage,
      code: a.code,
      totalScore: a.score ?? 0,
      maxScore: a.maxScore ?? judgeConfig.value?.totalScore ?? 100,
      status: (a.outcome === 'solved' ? 'AC' : a.outcome === 'error' ? 'CE' : 'WA') as SubmissionResult['status'],
      cases: a.caseResults as SubmissionResult['cases'],
      compilerError: a.error || undefined,
      submittedAt: a.at,
      engine: (a.judgeEngine as SubmissionResult['engine']) || 'wandbox',
      configVersion: a.judgeConfigVersion ?? judgeConfig.value?.version ?? 1,
    };
  }
  return null;
});
async function ask(task: string, mode: AdviceMode = 'diagnosis', automatic = false) {
  task = task.trim();
  if (!task) return;
  if (!automatic) openPanel('AI 诊断');
  request?.abort();
  const ctrl = (request = new AbortController());
  thinking.value = true;
  summary.value = '';
  adviceError.value = '';
  issues.value = [];
  const a = current.value;
  const previous =
    !automatic && /对比|突破/.test(task)
      ? items.value.filter((i) => i.id !== a?.id && failed(i.outcome)).slice(0, 2)
      : [];
  const timeout = setTimeout(() => ctrl.abort(), 60000);
  try {
    const answer = await diagnose(
      task,
      statement,
      info.value!.single ? choice.value : code.value,
      languages[lang.value],
      {
        ...evidence(),
        output: a?.output,
        error: a?.error,
        samples: cases.value.map(({ input, output }) => ({ input, output })),
      },
      previous,
      ctrl.signal,
      mode,
    );
    if (request !== ctrl || ctrl.signal.aborted) return;
    hints.add('AI');
    summary.value = answer.summary;
    issues.value = answer.issues;
    if (a) {
      if (mode === 'diagnosis') a.diagnosis = answer.summary;
      if (!a.aids.includes('AI')) a.aids.push('AI');
      a.updated = Date.now();
      void persist(a);
    }
  } catch (e) {
    if (request === ctrl)
      adviceError.value = ctrl.signal.aborted
        ? '诊断已取消或超时'
        : e instanceof TypeError
          ? '无法连接 AI 服务，请检查网络和服务地址后重试。'
          : e instanceof SyntaxError
            ? 'AI 服务返回格式异常，请重试。'
            : String(e);
  } finally {
    clearTimeout(timeout);
    if (request === ctrl) {
      thinking.value = false;
      request = undefined;
    }
  }
}
function locate(line: number) {
  openPanel(failureLine.value === line ? '运行结果' : 'AI 诊断');
  nextTick(() => desk.value?.querySelector(`[data-line="${line}"]`)?.scrollIntoView({ block: 'nearest' }));
}
function jump(line: number) {
  scrollMobile('.pd-right');
  nextTick(() => editor.value?.jump(line));
}
</script>
<template>
  <div
    v-if="info && q"
    ref="desk"
    class="pd"
    :data-mode="mode"
    @keydown="active"
    @pointerdown="active"
    @wheel.passive="active"
  >
    <nav class="pd-nav">
      <a :href="info.back"><ChevronLeft />{{ info.group }}</a
      ><small>#{{ info.id }} {{ info.retry ? ' / 重做 · 独立草稿' : '' }}</small
      ><i /> <a :href="info.prev || undefined" :aria-disabled="!info.prev"><ChevronLeft />上一题</a
      ><a :href="info.next || undefined" :aria-disabled="!info.next">下一题<ChevronRight /></a>
      <div class="pd-modes">
        <button
          v-for="(icon, name) in { 阅读: BookOpen, 分屏: Columns2, 编辑: Maximize }"
          :key="name"
          :title="name"
          :aria-label="name"
          :aria-pressed="mode === name"
          @click="mode = name"
        >
          <component :is="icon" />
        </button>
      </div>
      <button :aria-pressed="focus" @click="focus = !focus">
        <Focus />{{ focus ? '退出专注' : '专注' }}
      </button>
      <button v-if="focus" type="button" :title="themeLabel" :aria-label="themeLabel" @click="choose(dark ? 'light' : 'dark')">
        <Sun v-if="dark" aria-hidden="true" />
        <Moon v-else aria-hidden="true" />
      </button>
    </nav>
    <div ref="split" class="pd-grid" :style="{ '--left': ratio + '%' }">
      <div class="pd-left">
        <div class="pd-tabs">
          <button
            v-for="name in ['题目', '题解', ...(info.algorithm ? ['自测与演示'] : []), '做题记录']"
            :key="name"
            :aria-pressed="tab === name"
            @click="left(name)"
          >
            {{ name }}
          </button>
        </div>
        <div v-show="tab === '题目'" class="pd-scroll pd-paper">
          <h1 class="qtitle">{{ info.title }}</h1>
          <div class="pd-meta">
            {{ info.meta }} <span v-if="info.lq && info.contestTrack"> · {{ info.contestTrack }}</span>
            <b v-if="fill?.label" class="pd-fill-tag">{{ fill.label }}</b>
          </div>
          <div data-slot="stem">
            <template v-if="nativeLq">
              <div v-for="section in nativeStem" :id="section.id" :key="section.id" class="prose">
                <div class="pd-subhead">{{ section.h }}</div>
                <div v-html="section.html"></div>
              </div>
              <div v-if="nativeImages.length" class="prose">
                <div class="pd-subhead">题目配图</div>
                <img
                  v-for="src in nativeImages"
                  :key="src"
                  :src="src"
                  alt="题目配图"
                  loading="lazy"
                  style="display: block; max-width: 100%; border: 1px solid var(--line); margin: 0 0 14px"
                />
              </div>
            </template>
            <template v-else-if="nativeContest && q">
              <template v-if="q.kind === 'single'">
                <template v-for="(block, index) in q.stem || []" :key="index">
                  <div v-if="block.t === 'code'" class="codeblock">
                    <div class="code-head">
                      <span>{{ contestInfo?.langLabel }}</span
                      ><button class="copy" type="button" @click="copy(block.v)">复制</button>
                    </div>
                    <pre>{{ block.v }}</pre>
                  </div>
                  <p v-else class="prose">{{ block.v }}</p>
                </template>
              </template>
              <template v-else>
                <p v-for="(paragraph, index) in contestParagraphs" :key="index" class="prose">
                  {{ paragraph }}
                </p>
              </template>
            </template>
            <template v-else-if="nativeAlgorithm">
              <div class="prose" v-html="algorithmStem"></div>
            </template>
          </div>
          <div data-slot="io">
            <template v-if="nativeLq">
              <div v-for="card in ioCards" :key="card.label" class="io-card">
                <div class="cap">{{ card.label }}</div>
                <div class="io-txt" v-html="card.html"></div>
              </div>
            </template>
            <template v-else-if="nativeContest && q && q.kind !== 'single'">
              <div v-for="(block, index) in contestBlocks.io" :key="index" class="subblock">
                <h3>{{ block.h }}</h3>
                <p v-for="(paragraph, pi) in block.p || []" :key="pi" class="prose">{{ paragraph }}</p>
              </div>
            </template>
            <template v-else-if="nativeAlgorithm">
              <div v-for="card in algorithmIoCards" :key="card.label" class="io-card">
                <div class="cap">{{ card.label }}</div>
                <div class="prose" v-html="card.html"></div>
              </div>
            </template>
          </div>
          <section v-if="example" id="sec-samples" class="pd-samples">
            <div class="pd-row">
              <button
                v-for="(_, i) in cases"
                :key="i"
                :aria-pressed="sample === i"
                @click="selectCase(i, false)"
              >
                样例 {{ i + 1 }}</button
              ><i /><button @click="expanded = !expanded">{{ expanded ? '收起' : '展开' }}</button
              ><button @click="selectCase(sample)">用于测试 →</button>
            </div>
            <div class="pd-pair" :class="{ expanded }">
              <div v-for="(text, label) in { 输入: example.input, 输出: example.output }" :key="label">
                <button @click="copy(label === '输入' ? example.rawIn : example.rawOut)">
                  {{ label }} <Copy />
                </button>
                <pre>{{ text }}</pre>
              </div>
            </div>
            <p v-if="example.why">{{ example.why }}</p>
          </section>
          <div data-slot="tail">
            <template v-if="nativeLq">
              <div v-for="section in nativeTail" :id="section.id" :key="section.id" class="prose">
                <div class="pd-subhead">{{ section.h }}</div>
                <div v-html="section.html"></div>
              </div>
            </template>
            <template v-else-if="nativeContest && q && q.kind !== 'single'">
              <div v-for="(block, index) in contestBlocks.tail" :key="index" class="subblock">
                <h3>{{ block.h }}</h3>
                <p v-for="(paragraph, pi) in block.p || []" :key="pi" class="prose">{{ paragraph }}</p>
              </div>
            </template>
            <template v-else-if="nativeAlgorithm">
              <div v-if="q?.constraints?.length" class="constraints">
                <span v-for="constraint in q.constraints" :key="constraint">{{ constraint }}</span>
              </div>
            </template>
          </div>
          <details>
            <summary>来源与题目信息</summary>
            <div data-slot="details">
              <template v-if="nativeLq">
                <table class="lq-question-info" aria-label="来源与题目信息">
                  <tbody>
                    <tr v-for="row in infoRows" :key="row[0]">
                      <th scope="row">{{ row[0] }}</th>
                      <td>{{ row[1] }}</td>
                    </tr>
                    <tr v-if="refItems.length">
                      <th scope="row">同名题号</th>
                      <td>
                        <template v-for="(item, index) in refItems" :key="item.href"
                          ><a :href="item.href" target="_blank" rel="noopener">{{ item.label }} ↗</a
                          ><template v-if="index < refItems.length - 1">、</template></template
                        >
                      </td>
                    </tr>
                    <tr v-if="paperItems.length">
                      <th scope="row">真题卷</th>
                      <td>
                        <template v-for="(paper, index) in paperItems.slice(0, 4)" :key="paper.href + '-' + paper.slot"
                          ><a :href="paper.href" target="_blank" rel="noopener" :title="paper.title"
                            >{{ paper.brief }} · 第 {{ paper.slot }} 题 ↗</a
                          ><br v-if="index < Math.min(paperItems.length, 4) - 1" /></template
                        ><span v-if="paperItems.length > 4" class="muted">另 {{ paperItems.length - 4 }} 张卷</span>
                      </td>
                    </tr>
                    <tr v-if="q.url && /^https?:\/\//i.test(q.url)">
                      <th scope="row">题目链接</th>
                      <td>
                        <a :href="q.url" target="_blank" rel="noopener">查看原题 ↗</a>
                      </td>
                    </tr>
                  </tbody>
                </table>
                <div v-if="q.note" class="lq-question-note" v-html="noteHtml"></div>
              </template>
              <template v-else-if="nativeContest && q">
                <dl id="src">
                  <dt>FILE</dt>
                  <dd>{{ contestSource.file || '—' }}</dd>
                  <dt>LOCATOR</dt>
                  <dd>{{ contestSource.locator || (q.kind === 'single' ? '单选题 ' + q.no : '编程题 ' + q.no) }}</dd>
                  <dt>SHA-256</dt>
                  <dd class="hash">{{ contestSource.sha || '—' }}</dd>
                </dl>
              </template>
              <template v-else-if="nativeAlgorithm && q">
                <div class="card" id="infoCard">
                  <div class="card-head"><span class="k">INFO <span>/ 题目</span></span></div>
                  <div class="side-meta">
                    <div v-for="row in algorithmRows" :key="row[0]" class="r">
                      <span>{{ row[0] }}</span><b>{{ row[1] }}</b>
                    </div>
                    <div class="r">
                      <span>来源</span>
                      <b
                        ><a
                          v-if="algorithmSource.url"
                          :href="algorithmSource.url"
                          target="_blank"
                          rel="noopener"
                          style="text-decoration: underline"
                          >OJ 原题 ↗</a
                        ><span v-else>整理稿</span></b
                      >
                    </div>
                  </div>
                  <p class="side-note">{{ algorithmSource.text }}</p>
                </div>
                <div class="card">
                  <div class="card-head">
                    <span class="k">SAME TRACK <span>/ {{ q.track }}</span></span
                    ><a class="act" :href="'bank.html?track=' + encodeURIComponent(q.track || '')">全部 →</a>
                  </div>
                  <div class="side-practice">
                    <a v-for="item in algorithmSame" :key="item.id" :href="algorithmSameHref(item.id)"
                      ><span style="color: var(--muted); font-family: var(--mono); font-size: 11.5px">{{
                        item.id
                      }}</span
                      ><span>{{ item.title }}</span></a
                    >
                  </div>
                </div>
              </template>
            </div>
            <p v-if="info.algorithm">题目、解析与演示整理自 ARENA LAB，经作者授权收录。</p>
            <a v-if="info.source && !info.lq" :href="info.source" target="_blank" rel="noopener">查看原题 ↗</a>
          </details>
        </div>
        <div v-show="tab === '题解'" class="pd-scroll pd-paper" @click="hints.add('提示')">
          <button class="pd-ai" @click="ask('给我一点思路', 'hint')"><Sparkles />先给我一点思路</button>
          <div data-slot="solution">
            <LanqiaoSolution v-if="nativeLq" :q="q" @ask="ask('给我一点思路', 'hint')" />
            <div v-else-if="nativeContest" class="contest-solution">
              <div id="hintLadder" ref="contestLadderEl"></div>
              <template v-if="q && q.kind !== 'single' && contestCode">
                <div class="note-bar">
                  <b>备注</b><span>{{ contestCode.note }}</span>
                </div>
                <template v-if="contestCode.hasCode">
                  <button
                    class="refbar"
                    id="refToggle"
                    type="button"
                    :aria-expanded="contestRefOpen"
                    @click="contestRefOpen = !contestRefOpen"
                  >
                    <span class="lock">SOLUTION</span><b>{{ contestCode.title }}</b
                    ><span class="sp"></span
                    ><span class="cta">{{ contestRefOpen ? '收起代码' : '展开查看' }}</span>
                  </button>
                  <div class="codeview" id="codeview" :hidden="!contestRefOpen">
                    <div class="cv-head">
                      <span class="lang">{{ contestInfo?.langLabel }}</span
                      ><button class="copy" type="button" @click="copy(contestCodeText)">复制代码</button>
                    </div>
                    <div class="cv-body">
                      <div v-for="(line, index) in contestCode.lines" :key="index" class="cv-line">
                        <span class="n">{{ index + 1 }}</span
                        ><span class="t">{{ line }}</span>
                      </div>
                    </div>
                    <div class="cv-foot">
                      <span>{{ q && contestInfo ? contestCodeId(q, contestInfo) : '' }} · {{ contestInfo?.lang }}</span
                      ><span>{{ contestCode.lines.length }} LINES</span>
                    </div>
                  </div>
                </template>
              </template>
            </div>
            <div v-else-if="nativeAlgorithm && q" class="algorithm-solution">
              <div class="sec">
                <div class="sec-head"><span class="sec-no">04</span><h2>目标与关键问题</h2></div>
                <div class="objectives">
                  <div v-for="(item, index) in q.objectives || []" :key="index" class="objective">
                    <span class="k">0{{ index + 1 }}</span
                    ><span v-html="formatAlgorithmText(item)"></span>
                  </div>
                </div>
                <div v-if="q.keyQuestion" class="keyq">
                  <b>KEY QUESTION</b><span v-html="formatAlgorithmText(q.keyQuestion)"></span>
                </div>
              </div>
              <div class="sec">
                <div class="sec-head">
                  <span class="sec-no">05</span><h2>思路推导</h2><span class="note">先想，再看</span>
                </div>
                <div id="deriveLadder" ref="algorithmLadderEl"></div>
              </div>
              <div class="sec">
                <div class="sec-head">
                  <span class="sec-no">06</span><h2>参考代码</h2
                  ><span class="note">默认折叠 · 可复制</span>
                </div>
                <div class="code-card" id="codeCard" :class="{ open: algorithmCodeOpen }">
                  <div class="code-tabs">
                    <button
                      v-for="lang in algorithmLangs"
                      :key="lang.key"
                      type="button"
                      :data-lang="lang.key"
                      :class="{ on: algorithmLang === lang.key }"
                      @click="algorithmLang = lang.key"
                    >
                      {{ lang.label }}
                    </button>
                    <span class="sp"></span>
                    <button class="fold" id="foldBtn" type="button" @click="algorithmCodeOpen = !algorithmCodeOpen">
                      {{ algorithmCodeOpen ? '收起代码' : '展开代码' }}
                    </button>
                    <button class="copy" id="copyBtn" type="button" @click="copy(algorithmCurrentCode)">复制</button>
                  </div>
                  <div
                    v-for="lang in algorithmCodeViews"
                    :key="lang.key"
                    class="code-view"
                    :class="{ on: algorithmLang === lang.key }"
                    :data-lang="lang.key"
                  >
                    <pre v-html="lang.html"></pre>
                  </div>
                </div>
                <p class="code-tip">先自己写一遍，再展开对照。三份代码是同一思路的不同写法，不保证是唯一解。</p>
              </div>
            </div>
          </div>
        </div>
        <div v-show="tab === '自测与演示'" class="pd-scroll pd-paper" data-slot="lesson">
          <template v-if="nativeAlgorithm && q">
            <div class="sec">
              <div class="sec-head">
                <span class="sec-no">08</span><h2>理解自测</h2
                ><span class="note">{{ algorithmQuizzes.length }} 题 · 不自动判分</span>
              </div>
              <div v-if="algorithmQuizzes.length" class="quiz" id="quiz">
                <div v-for="(quizItem, qi) in algorithmQuizzes" :key="qi" class="quiz-item">
                  <div class="quiz-q">
                    <b>Q{{ qi + 1 }}</b
                    ><span v-html="formatAlgorithmText(quizItem.question)"></span>
                  </div>
                  <div class="quiz-opts">
                    <button
                      v-for="(option, oi) in quizItem.options"
                      :key="oi"
                      class="qopt"
                      :class="{ picked: algorithmQuiz[String(qi)] === oi }"
                      type="button"
                      :data-q="qi"
                      :data-o="oi"
                      @click="chooseAlgorithmQuiz(qi, oi)"
                    >
                      <span class="l">{{ optionLetter(oi) }}</span
                      ><span v-html="formatAlgorithmText(option)"></span>
                    </button>
                  </div>
                </div>
                <p class="quiz-note">
                  {{
                    info.retry
                      ? '复习模式：本次自测选择只保留到离开页面，历史自测记录保持不变。'
                      : '选择会记在本机。这里没有标准答案的自动判定——回到上面的推导，自己核对为什么。'
                  }}
                </p>
              </div>
              <p v-else class="prose small">这道题没有附自测。</p>
            </div>
            <div v-if="algorithmHasDemo" class="sec">
              <div class="sec-head">
                <span class="sec-no">09</span><h2>算法演示</h2><span class="note">可逐帧查看</span>
              </div>
              <div id="demo" ref="algorithmDemoEl"></div>
            </div>
          </template>
        </div>
        <div v-show="tab === '做题记录'" class="pd-scroll pd-paper">
          <AttemptHistory :items="items" /><a href="/tools/mistakes/index.html">全部练习与复习安排 →</a>
        </div>
      </div>
      <div
        class="pd-divider"
        role="separator"
        aria-label="调整题面宽度"
        aria-orientation="vertical"
        :aria-valuenow="ratio"
        aria-valuemin="30"
        aria-valuemax="68"
        tabindex="0"
        @keydown.left.prevent="resize(ratio - 2)"
        @keydown.right.prevent="resize(ratio + 2)"
        @dblclick="resize(46)"
        @pointerdown="($event.currentTarget as HTMLElement).setPointerCapture($event.pointerId)"
        @pointermove="drag"
      >
        <GripVertical />
      </div>
      <div class="pd-right">
        <div class="pd-answer-head pd-mobile-only">
          <h2>{{ info.single ? '选择答案' : '写代码' }}</h2>
          <small v-if="!info.single">{{ saved }}</small>
          <i />
          <button v-if="thinking" @click="request?.abort()">取消诊断</button>
          <button
            v-else
            class="pd-ai"
            @click="ask(prompt, prompt === '帮我理解题意' ? 'question' : 'diagnosis')"
          >
            <Sparkles />AI {{ prompt }}
          </button>
        </div>
        <div v-if="info.single" class="pd-choice pd-scroll">
          <h2>选择答案</h2>
          <button
            v-for="(v, k) in q.options"
            :key="k"
            :aria-pressed="choice === k"
            :disabled="submitted"
            :class="{ right: submitted && k === q.answer, bad: submitted && choice === k && k !== q.answer }"
            @click="
              choice = String(k);
              clearAdvice();
            "
          >
            <b>{{ k }}</b> {{ v }}</button
          ><button v-if="!submitted" class="pd-primary" :disabled="!choice" @click="submit">提交答案</button
          ><button
            v-else
            @click="
              submitted = false;
              choice = '';
              invalidate();
              scrollMobile('.pd-right');
            "
          >
            重新作答
          </button>
        </div>
        <div v-else class="pd-code">
          <div class="pd-toolbar">
            <select aria-label="编写语言" :value="lang" :disabled="!!running" @change="changeLanguage">
              <option v-for="(label, l) in languages" :key="l" :value="l">{{ label }}</option></select
            ><small>{{ saved }}</small
            ><i /><button
              v-if="fill?.kind === 'code' && fill.langs.length"
              type="button"
              title="填入题干源代码"
              aria-label="填入题干源代码"
              @click="insertStarter"
            >
              <BookOpen /><span>题干代码</span></button
            ><button title="插入模板" aria-label="插入模板" @click="replace(templates[lang])">
              <FileCode /><span>模板</span></button
            ><button aria-label="复制草稿" title="复制草稿" @click="copy(code)">
              <Copy /><span class="pd-mobile-only">复制</span></button
            ><button aria-label="清空草稿" title="清空草稿" @click="replace('')">
              <Trash2 /><span class="pd-mobile-only">清空</span></button
            ><button class="pd-ai" @click="openPanel('AI 诊断')"><Sparkles />AI 助教</button>
          </div>
          <CodeDesk
            ref="editor"
            :value="code"
            :lang="lang"
            :marks="marks"
            @change="edit"
            @run="verify"
            @locate="locate"
          />
        </div>
        <div class="pd-console" :class="{ tall: panel === 'AI 诊断' || (panel === '运行结果' && review) }">
          <div class="pd-tabs">
            <button
              v-for="name in [...(info.single ? [] : ['测试用例']), '运行结果', 'AI 诊断']"
              :key="name"
              :aria-pressed="panel === name"
              @click="openPanel(name)"
            >
              {{ info.single && name === '运行结果' ? '作答结果' : name
              }}{{ name === 'AI 诊断' ? (thinking ? ' …' : adviceError ? ' !' : summary ? ' •' : '') : '' }}
            </button>
          </div>
          <div v-show="panel === '测试用例'" class="pd-scroll pd-test">
            <div v-if="judgeConfig" class="pd-judge-banner">
              <span class="pd-judge-tag">分点练习</span>
              <span>已启用逐测试点评分：共 {{ judgeConfig.testCases.length }} 个测试点 · 满分 {{ judgeConfig.totalScore }} 分，运行后按通过点得分（本站练习用例，非官方隐藏数据）。</span>
            </div>
            <div class="pd-row">
              <button
                v-for="(_, i) in cases"
                :key="i"
                :aria-pressed="!manual && sample === i"
                @click="selectCase(i)"
              >
                样例 {{ i + 1 }}</button
              ><button v-if="fill?.kind !== 'result'" :aria-pressed="manual" @click="selectCase(-1)">自定义输入</button
            ><small>{{ lang === 'python' ? '浏览器运行 · 5 秒' : '在线编译运行 · 约 5–20 秒' }}</small>
            </div>
            <div v-if="info.lqInfo" class="pd-lq-panel">
              <div v-if="fill?.kind" class="pd-fill-note">
                <b>{{ fill.label }}</b><span>{{ fill.reason }}</span>
                <label v-if="info.lqInfo.noStdin" class="pd-no-stdin">
                  <input
                    type="checkbox"
                    :checked="noStdin"
                    @change="toggleNoStdin(($event.target as HTMLInputElement).checked)"
                  />
                  无输入直接运行
                </label>
                <label v-if="fill.kind === 'result'" class="pd-fill-answer">
                  <span>我的答案</span>
                  <input
                    v-model="fillAnswer"
                    placeholder="写在这里，只存本机、不判题"
                    aria-label="我的答案"
                    @input="saveAnswer"
                  />
                  <small>{{ fillAnswer ? '已记在本机' : '便于以后复盘' }}</small>
                </label>
              </div>
              <AnswerReference
                v-if="fill?.kind === 'result' || fill?.kind === 'code'"
                :problem-id="info.id"
              />
              <details v-if="info.lqInfo.inputFormat || info.lqInfo.outputFormat" class="pd-lq-format">
                <summary>输入 / 输出格式说明</summary>
                <pre v-if="info.lqInfo.inputFormat">{{ info.lqInfo.inputFormat }}</pre>
                <pre v-if="info.lqInfo.outputFormat">{{ info.lqInfo.outputFormat }}</pre>
              </details>
              <div v-if="info.lqInfo.noStdin && !fill?.kind" class="pd-lq-hint">
                <span>{{ info.lqInfo.noStdinReason }}</span>
                <label class="pd-no-stdin">
                  <input
                    type="checkbox"
                    :checked="noStdin"
                    @change="toggleNoStdin(($event.target as HTMLInputElement).checked)"
                  />
                  无输入直接运行
                </label>
              </div>
              <p v-else-if="manual && info.lqInfo.multiGroup && !fill?.kind" class="pd-lq-note">
                Dotcpp 样例原文可能含空行或多组数据，按原题格式粘贴即可。
              </p>
            </div>
            <div v-if="fill?.kind !== 'result'" class="pd-fields">
              <label
                >输入<textarea
                  v-if="manual"
                  v-model="input"
                  :disabled="noStdin"
                  :placeholder="noStdin ? '本题无需标准输入，程序直接运行' : '粘贴标准输入（stdin），可留空'"
                  @input="invalidate"
                /><pre v-else>{{ example?.input }}</pre></label
              ><label
                >预期输出<small class="pd-optional">可选 · 留空只运行不比对</small
                ><textarea v-if="manual" v-model="expected" @input="invalidate" /><pre v-else>{{ example?.output }}</pre></label
              >
            </div>
            <p v-else class="pd-lq-note">运行只展示输出、不自动比对；把输出填到上面的「我的答案」里方便复盘。</p>
            <div v-if="manual && example" class="pd-fill-row">
              <button type="button" @click="fillCurrentSample">填入当前样例</button>
              <small>把样例输入 / 输出带入下方框，可直接修改后运行</small>
            </div>
            <button v-if="!running" class="pd-primary pd-mobile-only" @click="verify">
              <Play />运行
            </button>
          </div>
          <div v-show="panel === '运行结果'" class="pd-scroll pd-result" aria-live="polite">
            <JudgePanel
              v-if="judgeConfig"
              :config="judgeConfig"
              :result="activeJudgeResult"
              :progress="judgeProgress"
              :running="judgeRunning"
              @replay="verify"
            />
            <template v-if="running">
              <p>{{ running }}</p>
              <button class="pd-mobile-only" @click="run?.abort()"><Square />停止运行</button>
            </template>
            <template v-else-if="current && !current.caseResults?.length"
              ><div class="pd-row">
                <b :class="failed(current.outcome) ? 'pd-red' : 'pd-green'">{{
                  outcomes[current.outcome]
                }}</b>
                第 {{ items.length }} 次 · {{ current.method
                }}<button @click="left('做题记录')">
                  {{ items.length > 1 ? '对比代码' : '查看记录' }} →
                </button>
              </div>
              <p v-if="info.single">
                选择 {{ current.code }} · 正确答案 {{ q.answer }}　{{ q.expl }}
                <button @click="left('题解')">查看解析</button>
              </p>
              <pre v-if="current.error" class="pd-red" @click="failureLine && jump(failureLine)">{{
                current.error
              }}</pre>
              <div
                v-if="!info.single && ['run', 'match', 'sample', 'mismatch'].includes(current.outcome)"
                class="pd-fields"
              >
                <label
                  >预期
                  <pre>{{ current.expected || '未指定' }}</pre></label
                ><label
                  >实际
                  <pre>{{ current.output || '无输出' }}</pre>
                </label>
              </div>
              <small v-if="current.outcome === 'sample'">仅此样例通过，不代表整题通过。</small>
              <div v-if="review" class="pd-reflect">
                <p v-if="prior && solved(current.outcome)">
                  上次卡在：{{ prior.tags.join(' / ') || prior.error || outcomes[prior.outcome] }}
                  {{ prior.note }}
                </p>
                <b>{{ solved(current.outcome) ? '这次解决了什么？' : '你觉得卡在哪里？' }}</b>
                <div class="pd-row">
                  <label v-for="r in new Set([...(prior?.tags || []), ...reasons])" :key="r"
                    ><input v-model="tags" type="checkbox" :value="r" /> {{ r }}</label
                  >
                </div>
                <div class="pd-row">
                  <input v-model="note" placeholder="补充一句…" aria-label="复盘笔记" /><button
                    @click="reflect"
                  >
                    <Check />保存复盘</button
                  ><button @click="review = false">跳过</button>
                </div>
              </div>
              <button v-else @click="review = true">补充复盘</button>
            </template>
            <p v-else-if="!current">
              还没有本次结果。{{ info.single ? '选择并提交答案。' : '先运行代码，或记录做题结果。' }}
            </p>
          </div>
          <div v-show="panel === 'AI 诊断'" class="pd-scroll pd-diagnose">
            <div class="pd-row">
              <AutoDiagnose
                @change="
                  (v) => {
                    if (auto && !v) clearAdvice();
                    auto = v;
                  }
                "
              /><a :href="'/tools/settings/index.html?return=' + returnPath + '#ai'">配置 AI ↗</a
              ><small>AI 推测，不是判题</small>
            </div>
            <div class="pd-row">
              <button @click="ask('给我一点思路', 'hint')">一点思路</button
              ><button v-if="prior" @click="ask('对比前几次尝试，找出共同问题')">对比之前的尝试</button
              ><input
                v-model="customAsk"
                placeholder="例如：从零开始逐步讲解这道题"
                aria-label="向 AI 提问"
                @keyup.enter="ask(customAsk, 'question')"
              /><button :disabled="!customAsk.trim()" @click="ask(customAsk, 'question')">发送</button>
            </div>
            <div class="pd-advice" role="status" aria-live="polite">
              <template v-if="thinking">
                分析中…
                <button class="pd-mobile-only" @click="request?.abort()">取消请求</button>
              </template>
              <template v-else-if="adviceError">{{ adviceError }}</template>
              <MarkdownAnswer v-else-if="summary" :source="summary" />
            </div>
            <article v-for="(issue, i) in issues" :key="i" :data-line="issue.line">
              <button v-if="issue.line" @click="jump(issue.line)">第 {{ issue.line }} 行 ↗</button
              ><MarkdownAnswer class="pd-finding-reason" :source="issue.reason" />
              <pre v-if="issue.line">{{ issue.snippet }}</pre>
              <div v-if="issue.test" class="pd-finding-copy">
                <b>验证方法</b><MarkdownAnswer :source="issue.test" />
              </div>
              <div v-if="issue.hint" class="pd-finding-copy">
                <b>修改方向</b><MarkdownAnswer :source="issue.hint" />
              </div>
              <details v-if="issue.fix">
                <summary>查看局部修改建议</summary>
                <pre>{{ issue.fix }}</pre>
              </details>
            </article>
          </div>
        </div>
        <Teleport defer to="#pd-mobile-status" :disabled="!mobile">
          <div v-if="storageError || notice" role="status" class="pd-notice">
            {{ storageError || notice }}
            <button v-if="storageError && current" @click="persist(current)">重试</button>
          </div>
        </Teleport>
        <div class="pd-actions" :class="{ 'pd-single-actions': info.single }">
          <button v-if="thinking" class="pd-quick-prompt" @click="request?.abort()">取消诊断</button
          ><button v-else class="pd-ai pd-quick-prompt" :aria-label="prompt" @click="ask(prompt, prompt === '帮我理解题意' ? 'question' : 'diagnosis')">
            <Sparkles /><span>{{ prompt }}</span></button
          ><i />
          <template v-if="!info.single"
            ><a v-if="info.source" :href="info.source" target="_blank" rel="noopener" aria-label="原题"
              ><span>原题</span><ExternalLink
            /></a>
            <details class="pd-record">
              <summary><ListChecks />记录结果</summary>
              <div>
                <button
                  v-for="v in ['wrong', 'solved', 'external'] as const"
                  :key="v"
                  @click="
                    record(v, '本人记录');
                    ($event.currentTarget as HTMLElement).closest('details')!.open = false;
                  "
                >
                  {{ outcomes[v] }}
                </button>
              </div>
            </details>
            <button v-if="running" @click="run?.abort()"><Square />停止</button
            ><button v-else class="pd-primary" title="Ctrl / Cmd + Enter" @click="verify">
              <Play />运行
            </button></template
          >
        </div>
      </div>
    </div>
    <div id="pd-mobile-status"></div>
    <nav class="pd-mobile" aria-label="本题快捷操作">
      <button @click="left('题目')"><BookOpen />回题目</button>
      <button class="pd-primary" @click="scrollMobile('.pd-right')">
        <ListChecks v-if="info.single" /><CodeXml v-else />{{ info.single ? '去作答' : '写代码' }}
      </button>
      <button @click="openPanel('运行结果')"><ClipboardCheck />看结果</button>
      <button class="pd-ai" @click="openPanel('AI 诊断')"><Sparkles />问 AI</button>
    </nav>
  </div>
  <div v-else-if="loading || loadError" class="pd pd-native-state" role="status">
    <p v-if="loadError">
      {{ loadError }}
      <a :href="errorBack.href">{{ errorBack.label }}</a>
    </p>
    <p v-else>正在加载题目…</p>
  </div>
</template>
