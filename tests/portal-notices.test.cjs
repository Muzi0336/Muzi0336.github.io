const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const portalSource = fs.readFileSync(path.join(root, 'assets/js/portal.js'), 'utf8');
const noticesPortalSource = fs.readFileSync(
  path.join(root, 'assets/notices/portal.js'),
  'utf8'
);
const directorySource = fs.readFileSync(path.join(root, 'problems/contest/assets/directory.js'), 'utf8');
const noticesDataSource = fs.readFileSync(path.join(root, 'assets/notices/data.js'), 'utf8');

function decodeAttribute(value) {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function createElement(rootNode, attributes = {}, closestAttributes = {}) {
  return {
    attributes: { ...attributes },
    root: rootNode,
    lastFocusOptions: null,
    getAttribute(name) {
      return Object.prototype.hasOwnProperty.call(this.attributes, name)
        ? this.attributes[name]
        : null;
    },
    closest(selector) {
      if (selector === '[data-notice-key]') {
        return Object.prototype.hasOwnProperty.call(closestAttributes, 'data-notice-key')
          ? {
              getAttribute(name) {
                return name === 'data-notice-key'
                  ? closestAttributes['data-notice-key']
                  : null;
              }
            }
          : null;
      }
      if (selector === '[data-focus-key]') return this;
      return null;
    },
    focus(options) {
      this.lastFocusOptions = options || null;
      rootNode.ownerDocument.activeElement = this;
    }
  };
}

function createTarget(limit, ownerDocument, options = {}) {
  const attributes = {};
  if (limit != null) attributes['data-limit'] = String(limit);
  if (options.all) attributes['data-all-recent-events'] = '';
  if (options.empty) attributes['data-empty'] = options.empty;
  const target = {
    ownerDocument,
    innerHTML: '',
    setCount: 0,
    focusCount: 0,
    focusNodes: [],
    details: [],
    listeners: {},
    root: null,
    getAttribute(name) {
      return Object.prototype.hasOwnProperty.call(attributes, name)
        ? attributes[name]
        : null;
    },
    setAttribute(name, value) {
      attributes[name] = String(value);
    },
    removeAttribute(name) {
      delete attributes[name];
    },
    addEventListener(type, handler) {
      target.listeners[type] = handler;
    },
    contains(node) {
      return !!node && node.root === target;
    },
    querySelectorAll(selector) {
      if (selector === '[data-focus-key]') return target.focusNodes;
      if (selector === 'details[data-state-key][open]') {
        return target.details.filter((node) => node.open);
      }
      if (selector === 'details[data-state-key]') return target.details;
      return [];
    }
  };
  target.root = target;
  function wrapFocusNode(node) {
    const originalFocus = node.focus;
    node.focus = function (options) {
      target.focusCount += 1;
      originalFocus.call(this, options);
    };
  }
  Object.defineProperty(target, 'innerHTML', {
    configurable: true,
    get() {
      return target._html || '';
    },
    set(value) {
      target._html = String(value);
      target.setCount += 1;
      target.focusNodes = Array.from(target._html.matchAll(/data-focus-key="([^"]+)"/g))
        .map((match) => {
          const before = target._html.slice(0, match.index);
          const openIndex = before.lastIndexOf('<article class="notice-item"');
          const closeIndex = before.lastIndexOf('</article>');
          const cardMarkup = openIndex > closeIndex
            ? before.slice(openIndex)
            : '';
          const noticeKey = cardMarkup.match(/data-notice-key="([^"]+)"/);
          return createElement(
            target,
            { 'data-focus-key': decodeAttribute(match[1]) },
            noticeKey ? { 'data-notice-key': decodeAttribute(noticeKey[1]) } : {}
          );
        });
      target.focusNodes.forEach(wrapFocusNode);
      target.details = Array.from(target._html.matchAll(/<details\b([^>]*)>/g))
        .filter((match) => /data-state-key="/.test(match[1]))
        .map((match) => {
          const key = match[1].match(/data-state-key="([^"]+)"/);
          return {
            open: /\sopen(?:\s|>|$)/.test(match[1]),
            getAttribute(name) {
              return name === 'data-state-key' && key ? decodeAttribute(key[1]) : null;
            }
          };
        });
    }
  });
  return target;
}

function createDocument(targets = [], allTargets = [], elements = {}, allLinks = []) {
  const document = {
    activeElement: null,
    baseURI: 'https://example.test/index.html',
    readyState: 'loading',
    body: {
      classList: {
        contains() {
          return false;
        }
      }
    },
    addEventListener() {},
    querySelector() {
      return null;
    },
    querySelectorAll(selector) {
      if (selector === '[data-recent-events]') return targets;
      if (selector === '[data-all-recent-events]') return allTargets;
      if (selector === '[data-recent-events], [data-all-recent-events]') {
        return targets.concat(allTargets);
      }
      if (selector === '[data-all-notices-link]') return allLinks;
      return [];
    },
    getElementById(id) {
      return elements[id] || null;
    }
  };
  targets.concat(allTargets).forEach((target) => {
    target.ownerDocument = document;
  });
  return document;
}

function loadPortal({
  schedule,
  targets,
  allTargets = [],
  locationHref,
  elements = {},
  allLinks = []
}) {
  const href = locationHref || 'https://example.test/index.html';
  const document = createDocument(targets, allTargets, elements, allLinks);
  const timeouts = [];
  const boundaryTimeouts = [];
  const window = {
    ContestSchedule: schedule || null,
    ZYYC_CONTESTS: [{}],
    location: {
      href,
      hash: new URL(href).hash
    },
    document,
    setInterval() {
      return 1;
    },
    clearInterval() {},
    setTimeout(callback, delay) {
      if (Number(delay) > 10000) {
        boundaryTimeouts.push({ callback, delay: Number(delay) });
        return 100000 + boundaryTimeouts.length;
      }
      timeouts.push(callback);
      return timeouts.length;
    },
    clearTimeout() {}
  };
  window.__runTimeouts = function () {
    while (timeouts.length) timeouts.shift()();
  };
  window.__boundaryTimeouts = boundaryTimeouts;
  document.defaultView = window;
  const context = vm.createContext({
    window,
    document,
    location: window.location,
    URL,
    Intl,
    Date,
    Number,
    String,
    Math,
    Array,
    Object,
    JSON,
    console,
    localStorage: {
      getItem() {
        return null;
      },
      length: 0
    }
  });
  vm.runInContext(noticesPortalSource, context, { filename: 'assets/notices/portal.js' });
  vm.runInContext(portalSource, context, { filename: 'portal.js' });
  return {
    window,
    document,
    portal: window.ZYYCPortal,
    noticesPortal: window.NoticesPortal,
    boundaryTimeouts
  };
}

function createNotice({
  id,
  name,
  practice,
  detail,
  source,
  noticeHref,
  label = '报名中',
  tone = 'open',
  nextAt = '2026-12-18T14:00:00+08:00',
  nextValue,
  nextLabel = '报名截止',
  phase = 'registration',
  events = []
}) {
  return {
    entry: {
      id,
      displayName: name,
      contest: {
        id: id + '-contest',
        name,
        domain: '全国赛事',
        practice,
        detail,
        source
      },
      track: {
        id: id + '-track',
        name,
        practice,
        detail,
        source
      },
      schedule: {
        verifiedAt: '2026-11-28',
        noticeHref: noticeHref || '',
        events
      },
      source
    },
    state: {
      key: tone,
      label,
      tone,
      detail: '具体安排以来源通知为准。',
      nextAt,
      nextValue: nextValue === undefined ? nextAt : nextValue,
      nextLabel
    },
    phase
  };
}

function createSchedule(initialItems) {
  let items = initialItems.slice();
  const calls = [];
  return {
    calls,
    get items() {
      return items;
    },
    setItems(nextItems) {
      items = nextItems.slice();
    },
    recentNoticeEntries(contests, now, limit) {
      calls.push({ now: now instanceof Date ? new Date(now) : now, limit });
      return {
        visible: items.slice(0, limit),
        all: items.slice()
      };
    }
  };
}

function countArticles(markup) {
  return (markup.match(/<article class="reminder-item"/g) || []).length;
}

function noticeKeys(markup) {
  return Array.from(markup.matchAll(/data-notice-key="([^"]+)"/g))
    .map((match) => decodeAttribute(match[1]));
}

function testHomeContestArchive() {
  const now = new Date();
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: 'numeric'
  }).formatToParts(now);
  const year = Number(parts.find((part) => part.type === 'year').value);
  const month = Number(parts.find((part) => part.type === 'month').value);
  function archiveDate(offset) {
    const date = new Date(Date.UTC(year, month - 1 + offset, 15));
    return date.getUTCFullYear() + '-' +
      String(date.getUTCMonth() + 1).padStart(2, '0') + '-15';
  }
  function archiveMonthNumber(offset) {
    const date = new Date(Date.UTC(year, month - 1 + offset, 1));
    return date.getUTCMonth() + 1;
  }
  const listeners = {};
  const nodes = {};
  const panel = {
    querySelector(selector) {
      return nodes[selector] ||= { addEventListener() {} };
    }
  };
  const root = {
    querySelector(selector) {
      if (selector === '[data-contest-months]') {
        return nodes[selector] ||= { textContent: '' };
      }
      return selector.includes('"contests"') ? panel : null;
    }
  };
  const document = {
    readyState: 'complete',
    querySelector: (selector) => selector === '[data-home-archives]' ? root : null,
    addEventListener(name, callback) { listeners[name] = callback; }
  };
  const window = {
    ContestSchedule: require('../assets/notices/contest-schedule.js'),
    addEventListener() {}, setInterval() { return 1; }, clearInterval() {}
  };
  vm.runInNewContext(portalSource, { window, document, Date, URL });
  const preview = nodes['[data-archive-preview]'];
  assert.match(preview.innerHTML, /正在加载/);
  listeners['notices-index-failed']();
  assert.match(preview.innerHTML, /暂时无法加载/);
  window.ZYYC_CONTESTS = [{
    id: 'demo', name: '测试赛事', tracks: [{
      id: 'next-exam', name: '下一赛道', schedule: { events: [
        { type: 'exam', date: archiveDate(2), noticeHref: 'assets/notices/detail.html?id=demo#next' },
        { type: 'registration', date: '2027-03-01' }
      ] }
    }, {
      id: 'exam', name: '比赛赛道', schedule: { events: [
        { type: 'exam', date: archiveDate(1), noticeHref: 'assets/notices/detail.html?id=demo#exam' },
        { type: 'registration', date: '2027-03-01' }
      ] }
    }, { id: 'pending', name: '待定赛道' }]
  }, {
    id: 'later', name: '后续赛事', tracks: [{
      id: 'later-exam', name: '后续赛道', schedule: { events: [
        { type: 'exam', date: archiveDate(3), noticeHref: 'assets/notices/detail.html?id=later#exam' }
      ] }
    }]
  }];
  listeners['notices-index-updated']();
  assert.match(preview.innerHTML, /测试赛事/);
  assert.ok(preview.innerHTML.includes('href="assets/notices/detail.html?id=demo#exam"'));
  assert.equal(nodes['[data-archive-count]'].textContent, '1 / 2');
  assert.equal(nodes['[data-archive-status]'].textContent, '2 项');
  const firstMonthDate = new Date(Date.UTC(year, month, 1));
  const laterMonthDate = new Date(Date.UTC(year, month + 2, 1));
  assert.equal(
    nodes['[data-contest-months]'].textContent,
    archiveMonthNumber(1) + ' 月到' +
      (firstMonthDate.getUTCFullYear() !== laterMonthDate.getUTCFullYear() ? '次年 ' : '') +
      archiveMonthNumber(3) + ' 月'
  );
  const filters = nodes['[data-archive-filters]'].innerHTML;
  assert.equal(filters, '');
  assert.equal(nodes['[data-archive-filters]'].hidden, true);
}

async function run() {
  testHomeContestArchive();
  const urgentSource = {
    label: '紧急通知来源',
    href: 'https://urgent.example/notice'
  };
  const urgentPractice = {
    href: 'https://urgent.example/practice',
    label: '题库'
  };
  const detailOnly = {
    href: 'problems/contest/languages.html#track-detail-only',
    label: '赛道详情'
  };
  const initialItems = [
    createNotice({
      id: 'urgent',
      name: '紧急赛事 · 决赛',
      practice: urgentPractice,
      source: urgentSource,
      noticeHref: 'assets/notices/detail.html?id=urgent-notice#urgent-stage',
      label: '即将截止',
      tone: 'urgent',
      nextAt: '2026-12-01T09:00:00+08:00'
    }),
    createNotice({
      id: 'detail',
      name: '详情赛事 · 程序设计',
      detail: detailOnly,
      source: { label: '详情来源', href: 'https://detail.example/source' }
    }),
    createNotice({
      id: 'plain',
      name: '普通赛事 · 软件',
      source: { label: '普通来源', href: 'https://plain.example/source' }
    }),
    createNotice({
      id: 'rotating',
      name: '轮换赛事 · 新赛道',
      source: { label: '轮换来源', href: 'https://rotate.example/source' }
    })
  ];
  const schedule = createSchedule(initialItems);
  const homeTarget = createTarget(2);
  const contestsTarget = createTarget(3);
  const loaded = loadPortal({
    schedule,
    targets: [homeTarget, contestsTarget]
  });
  loaded.portal.setupNoticeBlurRefresh();

  loaded.portal.renderRecentEvents(new Date('2026-11-29T00:00:00+08:00'));
  assert.equal(countArticles(homeTarget.innerHTML), 2, '首页只显示 2 条可见通知');
  assert.equal(countArticles(contestsTarget.innerHTML), 3, '竞赛志只显示 3 条可见通知');
  assert.ok(schedule.calls.some((call) => call.limit === 2), '首页向引擎请求 limit=2');
  assert.ok(schedule.calls.some((call) => call.limit === 3), '竞赛志向引擎请求 limit=3');
  homeTarget.setAttribute('data-notices-expanded', 'true');
  loaded.portal.renderRecentEvents(new Date('2026-11-29T00:00:00+08:00'));
  assert.equal(countArticles(homeTarget.innerHTML), 4, '展开后同一容器显示 result.all 的全部条目');
  homeTarget.setAttribute('data-notices-expanded', 'false');
  loaded.portal.renderRecentEvents(new Date('2026-11-29T00:00:00+08:00'));
  assert.equal(countArticles(homeTarget.innerHTML), 2, '收回后同一容器恢复摘要数量');
  assert.ok(
    homeTarget.innerHTML.indexOf('紧急赛事') < homeTarget.innerHTML.indexOf('详情赛事'),
    '紧急通知保持引擎返回的固定首位'
  );
  assert.match(homeTarget.innerHTML, /reminder-title/);
  assert.match(homeTarget.innerHTML, /urgent-notice#urgent-stage/, '提醒标题直达精确阶段锚点');
  assert.doesNotMatch(homeTarget.innerHTML, /进入题库|查看赛道详情/, '提醒行不重复展示练习按钮');
  assert.doesNotMatch(homeTarget.innerHTML, /具体安排以来源通知为准/, '提醒行不塞入来源摘要');

  const practiceTarget = createTarget(2);
  const practiceSchedule = createSchedule([
    createNotice({
      id: 'computer-challenge-programming',
      name: '计算机挑战赛 · 程序设计',
      practice: {
        href: 'problems/contest/languages.html#languages',
        label: '进入题库'
      },
      source: { label: '计挑赛官网', href: 'https://ncccu.example/source' }
    }),
    createNotice({
      id: 'lanqiao-software',
      name: '蓝桥杯 · 软件赛',
      practice: {
        href: 'problems/lanqiao/index.html',
        label: '进入题库'
      },
      source: { label: '蓝桥杯官网', href: 'https://lanqiao.example/source' }
    })
  ]);
  const practiceLoaded = loadPortal({ schedule: practiceSchedule, targets: [practiceTarget] });
  practiceLoaded.portal.renderRecentEvents(new Date('2026-11-29T00:00:00+08:00'));
  assert.equal(countArticles(practiceTarget.innerHTML), 2, '每个赛事仍生成一条提醒');
  assert.match(practiceTarget.innerHTML, /计算机挑战赛 · 程序设计/);
  assert.match(practiceTarget.innerHTML, /蓝桥杯 · 软件赛/);
  assert.doesNotMatch(practiceTarget.innerHTML, /进入题库|problems\/contest\/languages\.html#languages/);

  const authority = createNotice({
    id: 'authority',
    name: '权威第一条',
    practice: { href: 'https://authority.example/practice', label: '题库' },
    source: { label: '权威来源', href: 'https://authority.example/source' }
  });
  const rotating = createNotice({
    id: 'rotating-visible',
    name: '轮换第二条',
    source: { label: '轮换来源', href: 'https://rotating.example/source' }
  });
  const authorityCalls = [];
  const authoritySchedule = {
    recentNoticeEntries(contests, now, limit) {
      authorityCalls.push(limit);
      return {
        visible: [rotating],
        all: [authority, rotating]
      };
    }
  };
  const authorityLoaded = loadPortal({ schedule: authoritySchedule, targets: [] });
  const firstAction = authorityLoaded.portal.firstActionItem(new Date('2026-11-29T00:00:00+08:00'));
  assert.equal(firstAction.entry.displayName, '权威第一条', '最紧要节点取 no-rotation 的 all[0]');
  assert.equal(authorityCalls[0], Number.MAX_SAFE_INTEGER, '最紧要节点请求不受轮换限制的完整列表');

  const dateTarget = createTarget(4);
  const dateSchedule = createSchedule([
    createNotice({
      id: 'date-only',
      name: '纯日期截止',
      nextValue: '2026-11-29',
      nextAt: '2026-11-30T00:00:00+08:00',
      events: [{
        type: 'registration',
        phase: 'registration',
        label: '报名截止',
        start: '2026-11-01',
        end: '2026-11-29'
      }],
      source: { label: '来源 1', href: 'https://date.example/1' }
    }),
    createNotice({
      id: 'exact-date',
      name: '精确时间截止',
      nextValue: '2026-12-18T14:00:00+08:00',
      nextAt: '2026-12-18T14:00:00+08:00',
      source: { label: '来源 2', href: 'https://date.example/2' }
    }),
    createNotice({
      id: 'date-range',
      name: '日期区间',
      nextValue: '2026-11-13',
      nextAt: '2026-11-13T00:00:00+08:00',
      nextLabel: '国赛',
      phase: 'competition',
      events: [{
        type: 'exam',
        phase: 'competition',
        label: '国赛',
        start: '2026-11-13',
        end: '2026-11-18'
      }],
      source: { label: '来源 3', href: 'https://date.example/3' }
    }),
    createNotice({
      id: 'pending-date',
      name: '待公布通知',
      nextValue: '2026 年 12 月中下旬',
      nextAt: null,
      nextLabel: '',
      phase: 'announcement',
      source: { label: '来源 4', href: 'https://date.example/4' }
    })
  ]);
  const dateLoaded = loadPortal({ schedule: dateSchedule, targets: [dateTarget] });
  dateLoaded.portal.renderRecentEvents(new Date('2026-11-29T00:00:00+08:00'));
  assert.match(dateTarget.innerHTML, />2026\.11\.(?:29|30)</, '提醒左栏只显示日期');
  assert.doesNotMatch(dateTarget.innerHTML, /2026\.11\.01/, '截止日期优先 nextValue，不回退到区间起点');
  assert.match(dateTarget.innerHTML, /datetime="2026-12-18T14:00:00\+08:00"/, '精确时间保留原始 datetime');
  assert.match(dateTarget.innerHTML, />2026\.11\.13</, '比赛节点只显示开始日期');
  assert.match(dateTarget.innerHTML, /2026 年 12 月中下旬/);
  assert.doesNotMatch(dateTarget.innerHTML, /close|closed|ended/, '提醒不显示已结束样式');
  assert.doesNotMatch(dateTarget.innerHTML, /\[object Object\]/);

  const keyTarget = createTarget(2);
  const keySchedule = createSchedule([
    createNotice({
      id: 'same-track',
      name: '同赛道第一场',
      nextLabel: '省赛第一场',
      nextValue: '2026-11-13',
      nextAt: '2026-11-13T00:00:00+08:00',
      phase: 'competition',
      source: { label: '赛事来源一', href: 'https://key.example/one' }
    }),
    createNotice({
      id: 'same-track',
      name: '同赛道第二场',
      nextLabel: '省赛第二场',
      nextValue: '2026-11-18',
      nextAt: '2026-11-18T00:00:00+08:00',
      phase: 'competition',
      source: { label: '赛事来源二', href: 'https://key.example/two' }
    })
  ]);
  const keyLoaded = loadPortal({
    schedule: keySchedule,
    targets: [keyTarget]
  });
  keyTarget.setAttribute('data-notices-expanded', 'true');
  keyLoaded.portal.renderRecentEvents(new Date('2026-11-29T00:00:00+08:00'));
  const allKeys = noticeKeys(keyTarget.innerHTML);
  assert.notEqual(allKeys[0], allKeys[1], '同赛道同 phase 不同事件使用不同通知键');
  assert.equal(new Set(allKeys).size, allKeys.length, '全量列表内通知键唯一');
  keyTarget.setAttribute('data-notices-expanded', 'false');
  keyLoaded.portal.renderRecentEvents(new Date('2026-11-29T00:00:00+08:00'));
  const previewKeys = noticeKeys(keyTarget.innerHTML);
  assert.equal(new Set(previewKeys).size, previewKeys.length, '预览列表内通知键唯一');
  const firstAllKey = allKeys[0];
  const dateChangedItem = {
    ...keySchedule.items[0],
    state: {
      ...keySchedule.items[0].state,
      nextAt: '2026-11-15T00:00:00+08:00',
      nextValue: '2026-11-15'
    }
  };
  keySchedule.setItems([dateChangedItem, keySchedule.items[1]]);
  keyTarget.setAttribute('data-notices-expanded', 'true');
  keyLoaded.portal.renderRecentEvents(new Date('2026-11-29T00:01:00+08:00'));
  assert.equal(noticeKeys(keyTarget.innerHTML)[0], firstAllKey, '同 label 事件日期改动后通知键保持稳定');

  const beforeRotation = homeTarget.innerHTML;
  const rotated = initialItems.map((item) => ({ ...item }));
  rotated[0] = createNotice({
    id: 'rotated',
    name: '轮换后的赛事',
    practice: { href: 'https://rotated.example/practice', label: '题库' },
    source: { label: '轮换来源', href: 'https://rotated.example/source' }
  });
  schedule.setItems(rotated);
  loaded.portal.renderRecentEvents(new Date('2026-11-29T00:01:00+08:00'));
  assert.notEqual(homeTarget.innerHTML, beforeRotation, '引擎可见集合变化后页面重新渲染');
  assert.match(homeTarget.innerHTML, /轮换后的赛事/, '页面只使用引擎 visible 数据');

  const focusNode = homeTarget.focusNodes.find((node) =>
    (node.getAttribute('data-focus-key') || '').startsWith('reminder:')
  );
  assert.ok(focusNode, '动态通知中存在可聚焦主按钮');
  loaded.document.activeElement = focusNode;
  const countBeforeSameRefresh = homeTarget.setCount;
  loaded.portal.renderRecentEvents(new Date('2026-11-29T00:01:00+08:00'));
  assert.equal(homeTarget.setCount, countBeforeSameRefresh, '无变化刷新不替换通知 DOM');
  assert.equal(loaded.document.activeElement, focusNode, '无变化刷新不丢键盘焦点');

  const nextFocusNode = homeTarget.focusNodes.find((node) =>
    (node.getAttribute('data-focus-key') || '').startsWith('reminder:')
  );
  loaded.document.activeElement = nextFocusNode;
  const focusKey = nextFocusNode.getAttribute('data-focus-key');
  loaded.portal.setHtmlIfChanged(
    homeTarget,
    '<a data-focus-key="' + focusKey.replace(/&/g, '&amp;').replace(/"/g, '&quot;') + '" href="#changed">更新后</a>'
  );
  assert.equal(loaded.document.activeElement.getAttribute('data-focus-key'), focusKey, '替换 DOM 时保留同一焦点目标');
  assert.equal(loaded.document.activeElement.lastFocusOptions.preventScroll, true);

  const missingTarget = createTarget(2);
  const missing = loadPortal({ schedule: null, targets: [missingTarget] });
  assert.doesNotThrow(() => {
    missing.portal.renderRecentEvents(new Date('2026-11-29T00:00:00+08:00'));
  });
  assert.match(missingTarget.innerHTML, /近期通知暂不可用/, 'API 缺失时显示可恢复的无通知状态');
  assert.match(missingTarget.innerHTML, /查看赛事目录/, '无通知状态保留赛事目录路径');

  const indexSource = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const contestsSource = fs.readFileSync(path.join(root, 'contests.html'), 'utf8');
  const knowledgeSource = fs.readFileSync(path.join(root, 'knowledge.html'), 'utf8');
  assert.doesNotMatch(indexSource, /择题备战/, '首页整块择题备战已移除');
  assert.doesNotMatch(portalSource, /function recentItems\s*\(/, '旧通知选择与排序死代码已删除');
  assert.doesNotMatch(portalSource, /refreshCatalogData|ContestUpdates\.refresh/, 'portal 不重复发起目录网络轮询');
  assert.match(indexSource, /id="sections"/, '保留旧 #sections 锚点');
  assert.match(indexSource, /id="contest"/, '保留旧 #contest 锚点');
  assert.doesNotMatch(indexSource, /2026\.12\.18 14:00 · 报名截止/, '首页不再保留过期倒计时兜底');
  assert.match(indexSource, /class="notice-expand-row" data-all-notices-link aria-controls="all-notices" aria-expanded="false"/, '首页列表底部提供同列表展开行');
  assert.match(contestsSource, /class="notice-expand-row" data-all-notices-link aria-controls="all-notices" aria-expanded="false"/, '竞赛志列表底部提供同列表展开行');
  assert.ok(
    indexSource.indexOf('id="all-notices"') < indexSource.indexOf('class="notice-expand-row"'),
    '首页展开行位于摘要列表之后'
  );
  assert.ok(
    contestsSource.indexOf('id="all-notices"') < contestsSource.indexOf('class="notice-expand-row"'),
    '竞赛志展开行位于摘要列表之后'
  );
  assert.match(indexSource, /id="all-notices" data-recent-events data-limit="2"/, '首页摘要列表本身承载展开状态');
  assert.match(contestsSource, /id="all-notices" data-recent-events data-limit="2"/, '竞赛志摘要列表本身承载展开状态');
  assert.doesNotMatch(indexSource, /data-all-recent-events|details class="all-notices"/, '首页不再复制第二份赛事列表');
  assert.doesNotMatch(contestsSource, /data-all-recent-events|details class="all-notices"/, '竞赛志不再复制第二份赛事列表');
  assert.match(contestsSource, /problems\/contest\/languages\.html#languages/, '竞赛志页脚改到语言目录');
  assert.match(knowledgeSource, /problems\/contest\/languages\.html#languages/, '研习录页脚改到语言目录');
  assert.ok(
    contestsSource.indexOf('assets/notices/data.js') <
      contestsSource.indexOf('assets/notices/contest-schedule.js') &&
      contestsSource.indexOf('assets/notices/contest-schedule.js') <
      contestsSource.indexOf('assets/notices/portal.js') &&
      contestsSource.indexOf('assets/notices/portal.js') <
      contestsSource.indexOf('assets/js/portal.js'),
    '首页与竞赛志脚本顺序符合 index → schedule → notices → portal'
  );
  assert.doesNotMatch(contestsSource, /contest-catalog\.js|contest-updates\.js/);
  assert.match(indexSource, /assets\/notices\/data\.js/);
  assert.match(indexSource, /assets\/notices\/contest-schedule\.js/);
  assert.match(indexSource, /assets\/notices\/portal\.js/);
  assert.doesNotMatch(indexSource, /contest-catalog\.js|contest-updates\.js/);
  assert.match(contestsSource, /id="notice-archive"/);
  assert.doesNotMatch(contestsSource, /id="notice-archive"[^>]*data-reveal/);
  assert.doesNotMatch(contestsSource, /data-notice-history/, '通知档案平铺列表已移除');
  assert.match(contestsSource, /id="notice-archive"[^>]*aria-hidden="true"/, '旧通知档案锚点保持兼容');
  assert.match(contestsSource, /data-contest-directory-tools/, '竞赛志提供目录搜索与状态筛选');
  assert.match(contestsSource, /data-contest-category="national"/, '竞赛志提供全国榜分类');
  assert.match(contestsSource, /data-contest-category="observation"/, '竞赛志提供观察目录分类');
  assert.match(contestsSource, /data-contest-category="provincial"/, '竞赛志提供河北省级分类');
  assert.match(contestsSource, /data-contest-filter="active"/, '竞赛志提供折叠目录的当前赛事筛选');
  assert.match(contestsSource, /data-extended-events/, '竞赛志提供 7–30 天右侧滚动卡片');
  assert.match(contestsSource, /data-index-review-count/, '竞赛志显示通知审核状态');
  assert.match(noticesPortalSource, /<details class="contest-entry"/, '赛事目录按赛事折叠');
  assert.match(noticesPortalSource, /contestNoticesMarkup\(notices\)/, '分组详情关联最近公告');
  const detailSource = fs.readFileSync(path.join(root, 'assets/notices/detail.html'), 'utf8');
  const detailRuntimeSource = fs.readFileSync(path.join(root, 'assets/notices/detail.js'), 'utf8');
  const languagesSource = fs.readFileSync(
    path.join(root, 'problems/contest/languages.html'),
    'utf8'
  );
  assert.match(detailSource, /src="data\.js"/);
  assert.match(detailSource, /src="contest-schedule\.js"/);
  assert.match(detailRuntimeSource, /官方原文/);
  assert.doesNotMatch(detailRuntimeSource, /本站归档 Markdown|修订记录/);
  assert.doesNotMatch(detailRuntimeSource, /打开通知链接/);
  assert.match(languagesSource, /assets\/notices\/data\.js/);
  assert.match(languagesSource, /assets\/notices\/contest-schedule\.js/);
  assert.doesNotMatch(languagesSource, /contest-catalog\.js|contest-updates\.js/);

  const noticePanel = {
    attributes: { 'data-notices-expanded': 'false' },
    getAttribute(name) {
      return this.attributes[name] ?? null;
    },
    setAttribute(name, value) {
      this.attributes[name] = String(value);
    }
  };
  let linkHandler = null;
  const allNoticesLink = {
    attributes: {
      'aria-controls': 'all-notices',
      'aria-expanded': 'false',
      href: '#all-notices'
    },
    textContent: '显示全部近期赛事',
    getAttribute(name) {
      return this.attributes[name] ?? null;
    },
    setAttribute(name, value) {
      this.attributes[name] = String(value);
    },
    addEventListener(type, handler) {
      if (type === 'click') linkHandler = handler;
    }
  };
  const linkLoaded = loadPortal({
    schedule: createSchedule([]),
    targets: [],
    locationHref: 'https://example.test/index.html#all-notices',
    elements: { 'all-notices': noticePanel },
    allLinks: [allNoticesLink]
  });
  linkLoaded.portal.setupAllNoticeLinks();
  assert.equal(noticePanel.getAttribute('data-notices-expanded'), 'true', 'deep link 首次加载展开同列表');
  assert.equal(allNoticesLink.textContent, '隐藏部分近期赛事');
  noticePanel.setAttribute('data-notices-expanded', 'false');
  linkLoaded.window.location.hash = '';
  linkHandler({ preventDefault() {} });
  assert.equal(noticePanel.getAttribute('data-notices-expanded'), 'true', '点击显示全部近期赛事后展开同列表');
  assert.equal(allNoticesLink.textContent, '隐藏部分近期赛事');
  linkHandler({ preventDefault() {} });
  assert.equal(noticePanel.getAttribute('data-notices-expanded'), 'false', '再次点击收起同列表');
  assert.equal(allNoticesLink.textContent, '显示全部近期赛事');

  const contestScrollCalls = [];
  const contestAnchorTarget = {
    hasAttribute(name) {
      return name === 'data-track-anchor';
    },
    scrollIntoView(options) {
      contestScrollCalls.push(options);
    }
  };
  const contestAnchorLoaded = loadPortal({
    schedule: createSchedule([]),
    targets: [],
    locationHref: 'https://example.test/contests.html#lanqiao-electronics',
    elements: { 'lanqiao-electronics': contestAnchorTarget }
  });
  assert.equal(
    contestAnchorLoaded.portal.trackAnchorId({
      track: {
        id: 'fallback-id',
        detail: { href: 'contests.html#lanqiao-electronics' }
      }
    }),
    'lanqiao-electronics',
    '竞赛志动态赛道行优先使用本地 detail 片段'
  );
  assert.equal(contestAnchorLoaded.portal.locateInitialTrackHash(), true, '竞赛志首次加载定位动态赛道');
  assert.equal(contestAnchorLoaded.portal.locateInitialTrackHash(), false, '通知刷新不重复定位竞赛志赛道');
  assert.equal(contestScrollCalls.length, 1);
  assert.equal(contestScrollCalls[0].block, 'start');

  const scrollCalls = [];
  const anchorTarget = {
    hasAttribute(name) {
      return name === 'data-track-anchor';
    },
    scrollIntoView(options) {
      scrollCalls.push(options);
    }
  };
  const directoryDocument = {
    currentScript: {
      src: 'https://example.test/problems/contest/assets/directory.js'
    },
    querySelector() {
      return null;
    },
    getElementById(id) {
      return id === 'track-alpha' ? anchorTarget : null;
    },
    addEventListener() {}
  };
  const directoryWindow = {
    location: {
      href: 'https://example.test/problems/contest/languages.html#track-alpha',
      hash: '#track-alpha'
    },
    ZYYC_CONTESTS: [],
    addEventListener() {},
    setInterval() {
      return 1;
    }
  };
  const directoryContext = vm.createContext({
    window: directoryWindow,
    document: directoryDocument,
    location: directoryWindow.location,
    URL,
    Date,
    String,
    Array,
    Object,
    console
  });
  vm.runInContext(directorySource, directoryContext, { filename: 'directory.js' });
  assert.equal(
    directoryWindow.ContestDirectory.anchorId({
      id: 'fallback',
      detail: { href: 'languages.html#track-alpha' }
    }),
    'track-alpha',
    '目录行采用 detail.href 的稳定片段'
  );
  assert.equal(directoryWindow.ContestDirectory.locateInitialHash(), true, '首次加载定位详情锚点');
  assert.equal(directoryWindow.ContestDirectory.locateInitialHash(), false, '后续刷新不重复定位');
  assert.equal(scrollCalls.length, 1, '锚点只滚动一次');
  assert.equal(scrollCalls[0].block, 'start', '锚点滚动不请求聚焦');

  const boundaryLoaded = loadPortal({
    schedule: createSchedule([]),
    targets: [],
    locationHref: 'https://example.test/index.html'
  });
  boundaryLoaded.window.ZYYC_CONTESTS = [{
    id: 'boundary-contest',
    name: '边界赛事',
    tracks: [{
      id: 'boundary-track',
      name: '边界赛道',
      schedule: {
        registrationEnd: '2026-12-11T12:00:00+08:00',
        events: [{
          type: 'registration',
          phase: 'registration',
          label: '报名截止',
          at: '2026-12-11T12:00:00+08:00',
          status: 'active',
          countdownEligible: true
        }]
      }
    }]
  }];
  assert.equal(
    boundaryLoaded.noticesPortal.nextBoundary(
      new Date('2026-12-11T11:59:59.999+08:00')
    ).toISOString(),
    '2026-12-11T04:00:00.001Z',
    '精确截止边界按结束语义加 1ms'
  );
  boundaryLoaded.window.ZYYC_CONTESTS = [{
    id: 'date-boundary-contest',
    name: '日期边界赛事',
    tracks: [{
      id: 'date-boundary-track',
      name: '日期边界赛道',
      schedule: {
        registrationEnd: '2026-12-11',
        events: []
      }
    }]
  }];
  assert.equal(
    boundaryLoaded.noticesPortal.nextBoundary(
      new Date('2026-12-10T23:59:59.999+08:00')
    ).toISOString(),
    '2026-12-10T16:00:00.001Z',
    '纯日期截止在次日北京时间午夜后刷新'
  );
  assert.equal(
    boundaryLoaded.noticesPortal.nextBoundary(
      new Date('2027-01-08T23:59:59.999+08:00')
    ).toISOString(),
    '2027-01-08T16:00:00.001Z',
    '非零填充日期仍能定位下一上海午夜'
  );
  assert.equal(
    boundaryLoaded.noticesPortal.nextBoundary(
      new Date('2027-01-31T23:59:59.999+08:00')
    ).toISOString(),
    '2027-01-31T16:00:00.001Z',
    'UTC 跨月的上海午夜边界保持正确'
  );
  assert.doesNotMatch(
    portalSource,
    /function (?:renderRecentEvents|renderNoticeHistory|renderNextActions|renderContestModules|nextNoticeBoundary)\s*\(/,
    '通知展示与边界调度不再由 assets/js/portal.js 维护'
  );
  assert.match(noticesPortalSource, /function nextNoticeBoundary\s*\(/);
  assert.match(noticesPortalSource, /function noticeReminderEntries\s*\(/);
  assert.match(noticesPortalSource, /function trackTimelineMarkup\s*\(/);

  const dispatched = [];
  let indexPayload = {
    generatedAt: '2026-11-29T00:00:00.000Z',
    contests: [{
      id: 'security-contest',
      name: '安全赛事',
      tracks: [{
        id: 'security-track',
        name: '安全赛道',
        schedule: {
          noticeHref: 'assets/notices/detail.html?id=security-note#schedule',
          events: []
        }
      }, {
        id: 'second-track',
        name: '第二赛道',
        schedule: {
          noticeHref: 'assets/notices/detail.html?id=security-note#second',
          events: []
        }
      }]
    }],
    notices: [{
      id: 'security-note',
      title: '安全通知',
      revision: 2,
      status: 'needs-review',
      recordedAt: '2026-11-29T01:00:00.000Z',
      revisions: [
        { revision: 1, status: 'active', recordedAt: '2026-11-28T01:00:00.000Z' },
        { revision: 2, status: 'needs-review', recordedAt: '2026-11-29T01:00:00.000Z' }
      ],
      contestId: 'security-contest',
      trackId: 'security-track',
      url: 'https://example.test/official-notice',
      source: {
        title: '官方来源',
        label: '官方来源',
        href: 'javascript:alert(1)'
      },
      attachments: [
        { label: '坏附件', href: 'data:text/html,<script>alert(1)</script>' },
        { label: '坏协议', href: 'file:///etc/passwd' }
      ],
      related: [{ label: '坏关联', href: 'vbscript:msgbox(1)' }],
      relations: [{
        type: 'amends',
        noticeId: 'related-note',
        revision: 1,
        status: 'resolved'
      }],
      stages: [
        {
          id: 'registration',
          contestId: 'security-contest',
          trackId: 'security-track',
          label: '报名截止',
          phase: 'registration',
          at: '2026-12-01',
          status: 'active',
          countdownEligible: true,
          noticeHref: 'assets/notices/detail.html?id=security-note#registration'
        },
        {
          id: 'unsafe',
          contestId: 'security-contest',
          trackId: 'second-track',
          label: '不安全节点',
          phase: 'competition',
          status: 'needs-review',
          countdownEligible: false,
          attachments: [],
          text: '仅附件，日期待审核',
          noticeHref: 'javascript:alert(2)'
        }
      ]
    }, {
      id: 'related-note',
      title: '关联更正',
      contestId: 'security-contest',
      trackId: 'second-track',
      source: { title: '关联来源', label: '关联来源', url: 'https://example.test/related' },
      stages: [{
        id: 'related-stage',
        contestId: 'security-contest',
        trackId: 'second-track',
        label: '更正说明',
        phase: 'announcement',
        status: 'active',
        countdownEligible: false,
        text: '无日期附件公告',
        noticeHref: 'assets/notices/detail.html?id=related-note#related-stage'
      }]
    }]
  };
  const noticesDocument = {
    currentScript: { src: 'https://example.test/site/assets/notices/data.js' },
    readyState: 'complete',
    hidden: false,
    addEventListener() {},
    dispatchEvent(event) {
      dispatched.push(event);
    }
  };
  const noticesWindow = {
    addEventListener() {}
  };
  let rejectFetch = false;
  const noticesContext = vm.createContext({
    window: noticesWindow,
    document: noticesDocument,
    navigator: { onLine: true },
    fetch() {
      if (rejectFetch) return Promise.reject(new Error('network down'));
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve(indexPayload)
      });
    },
    setTimeout() { return 1; },
    clearTimeout() {},
    setInterval() { return 1; },
    AbortController,
    CustomEvent: class CustomEvent {
      constructor(type, init) {
        this.type = type;
        this.detail = init && init.detail;
      }
    },
    URL,
    Intl,
    Date,
    String,
    Object,
    Array,
    JSON,
    Promise
  });
  vm.runInContext(noticesDataSource, noticesContext, { filename: 'assets/notices/data.js' });
  const applyResult = await noticesWindow.NoticesData.load();

  assert.equal(applyResult.status, 'applied');
  assert.equal(noticesWindow.NoticesData.safeHref('javascript:alert(1)'), '');
  assert.equal(noticesWindow.NoticesData.safeHref('data:text/html,hi'), '');
  assert.equal(noticesWindow.NoticesData.safeHref('file:///etc/passwd'), '');
  assert.equal(noticesWindow.NoticesData.safeHref('vbscript:msgbox(1)'), '');
  assert.match(
    noticesWindow.NoticesData.safeHref('assets/notices/detail.html?id=a#b'),
    /assets\/notices\/detail\.html\?id=a#b/
  );
  assert.equal(
    noticesWindow.NoticesData.resolveHref('https://example.com/notice'),
    'https://example.com/notice'
  );
  assert.equal(
    noticesWindow.NoticesData.resolveHref('data:text/html,hi'),
    ''
  );
  const history = noticesWindow.NoticesData.historyEntries();
  assert.equal(history.length, 3);
  assert.deepEqual(
    Array.from(history.filter((entry) => entry.noticeId === 'security-note')
      .map((entry) => entry.trackId)).sort(),
    ['second-track', 'security-track']
  );
  assert.equal(history.some((entry) => /^javascript:/.test(entry.noticeHref)), false);
  const timeline = noticesWindow.NoticesData.timelineGroups();
  assert.equal(timeline.length, 1);
  assert.equal(timeline[0].contestId, 'security-contest');
  assert.equal(timeline[0].tracks.length, 2);
  assert.equal(timeline[0].tracks.every((track) =>
    Array.isArray(track.entries) && track.entries.length > 0), true);
  const normalized = noticesWindow.NoticesData.noticeById('security-note');
  assert.equal(normalized.source.href, 'https://example.test/official-notice');
  assert.equal(normalized.source.title, '安全通知');
  assert.deepEqual(Array.from(normalized.attachments), []);
  assert.deepEqual(Array.from(normalized.related), []);
  assert.equal(normalized.status, 'needs-review');
  assert.equal(normalized.relations[0].type, 'amends');
  assert.match(normalized.relations[0].href, /detail\.html\?id=related-note/);
  assert.equal(normalized.stages[1].trackId, 'second-track');
  assert.equal(normalized.stages[1].countdownEligible, false);
  assert.equal(
    normalized.stages[1].noticeHref,
    'https://example.test/site/assets/notices/detail.html?id=security-note#unsafe'
  );
  assert.equal(
    dispatched.some((event) => event.type === 'notices-index-updated'),
    true
  );

  const previousContests = noticesWindow.NoticesData.contests();
  rejectFetch = true;
  const failedResult = await noticesWindow.NoticesData.load();
  assert.equal(failedResult.status, 'rejected');
  assert.equal(noticesWindow.NoticesData.contests(), previousContests);
  assert.equal(
    dispatched.some((event) => event.type === 'notices-index-failed'),
    true
  );

  const shardText = (item) => JSON.stringify(item, null, 2) + '\n';
  const digest = (value) => crypto.createHash('sha256')
    .update(value.replace(/\r\n?/g, '\n'))
    .digest('hex');
  const priorityContest = { id: 'computer-challenge', name: '计算机挑战赛', tracks: [], modules: [] };
  const otherContest = { id: 'other-contest', name: '其他赛事', tracks: [] };
  const notice = {
    id: 'priority-notice',
    title: '优先赛事通知',
    contestId: 'computer-challenge',
    stages: []
  };
  const shards = new Map([
    ['index/contests/computer-challenge.json', shardText(priorityContest)],
    ['index/contests/other-contest.json', shardText(otherContest)],
    ['index/notices/priority-notice.json', shardText(notice)]
  ]);
  const manifest = {
    schemaVersion: 2,
    contests: [
      { id: 'other-contest', path: 'index/contests/other-contest.json', sha256: digest(shards.get('index/contests/other-contest.json')) },
      { id: 'computer-challenge', path: 'index/contests/computer-challenge.json', sha256: digest(shards.get('index/contests/computer-challenge.json')) }
    ],
    notices: [
      { id: 'priority-notice', path: 'index/notices/priority-notice.json', sha256: digest(shards.get('index/notices/priority-notice.json')) }
    ]
  };
  const progressSnapshots = [];
  const requestedUrls = [];
  const progressiveDocument = {
    currentScript: { src: 'https://example.test/site/assets/notices/data.js' },
    readyState: 'complete',
    hidden: false,
    addEventListener() {},
    querySelector(selector) {
      if (selector !== '[data-contest-id]') return null;
      return {
        getAttribute(name) {
          return name === 'data-contest-id' ? 'computer-challenge' : null;
        }
      };
    },
    dispatchEvent(event) {
      if (event.type === 'notices-index-progress') {
        progressSnapshots.push({
          detail: event.detail,
          contestIds: Array.from(progressiveWindow.ZYYC_CONTESTS || []).map((item) => item.id)
        });
      }
    }
  };
  const progressiveWindow = {
    location: { href: 'https://example.test/site/problems/contest/languages.html' },
    crypto: crypto.webcrypto,
    addEventListener() {}
  };
  progressiveDocument.defaultView = progressiveWindow;
  const progressiveContext = vm.createContext({
    window: progressiveWindow,
    document: progressiveDocument,
    navigator: { onLine: true },
    fetch(url) {
      requestedUrls.push(String(url));
      if (String(url).endsWith('/index.json')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: () => Promise.resolve(manifest)
        });
      }
      const entry = Array.from(shards.entries()).find(([shardPath]) =>
        String(url).includes('/' + shardPath + '?')
      );
      if (!entry) return Promise.reject(new Error('unexpected shard ' + url));
      return Promise.resolve({
        ok: true,
        status: 200,
        text: () => Promise.resolve(entry[1])
      });
    },
    setTimeout() { return 1; },
    clearTimeout() {},
    setInterval() { return 1; },
    AbortController,
    CustomEvent: class CustomEvent {
      constructor(type, init) {
        this.type = type;
        this.detail = init && init.detail;
      }
    },
    URL,
    TextEncoder,
    Uint8Array,
    Intl,
    Date,
    String,
    Object,
    Array,
    JSON,
    Promise
  });
  vm.runInContext(noticesDataSource, progressiveContext, { filename: 'assets/notices/data.js' });
  const progressiveResult = await progressiveWindow.NoticesData.load();
  assert.equal(progressiveResult.status, 'applied');
  assert.match(requestedUrls[1], /\/index\/contests\/computer-challenge\.json\?/);
  assert.equal(progressSnapshots[0].detail.kind, 'contests');
  assert.equal(progressSnapshots[0].detail.loaded, 1);
  assert.deepEqual(progressSnapshots[0].contestIds, ['computer-challenge']);
  assert.equal(
    dispatched.some((event) => event.type === 'notices-index-progress'),
    false,
    'the original context remains atomic for version 1 payloads'
  );
  console.log('portal notices: ok');
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
