/* Public notices index loader and read-only projection helpers. */
(function () {
  'use strict';

  var REFRESH_MS = 5 * 60 * 1000;
  var RETRY_MS = 60 * 1000;
  var FETCH_TIMEOUT_MS = 60000;
  var INDEX_BATCH_SIZE = 6;
  var currentScript = typeof document !== 'undefined'
    ? (document.currentScript || document.querySelector('script[src*="assets/notices/data.js"]'))
    : null;
  var scriptUrl = currentScript && currentScript.src ? currentScript.src : '';
  var indexUrl = scriptUrl
    ? new URL('index.json', scriptUrl).href
    : 'assets/notices/index.json';
  var siteRoot = scriptUrl
    ? new URL('../../', scriptUrl).href
    : './';
  var refreshTimer = null;
  var retryTimer = null;
  var started = false;
  var state = {
    contests: [],
    notices: [],
    generatedAt: '',
    schemaVersion: '',
    loaded: false,
    loading: null,
    error: null
  };
  var fingerprint = '';

  function fail(message) {
    throw new Error(message);
  }

  function text(value) {
    return value == null ? '' : String(value).trim();
  }

  function safeHref(value) {
    var raw = text(value);
    if (!raw) return '';
    var probe = raw
      .replace(/&#x([0-9a-f]+);/gi, function (_, hex) {
        var code = parseInt(hex, 16);
        return code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
      })
      .replace(/&#(\d+);/g, function (_, decimal) {
        var code = parseInt(decimal, 10);
        return code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
      })
      .replace(/&colon;/gi, ':')
      .replace(/[\u0000-\u0020\u007f]+/g, '');
    if (!probe || /^(?:javascript|data|vbscript|file|blob):/i.test(probe)) return '';
    if (/^(?:https?):/i.test(probe)) {
      try {
        var absolute = new URL(raw);
        return /^https?:$/.test(absolute.protocol) ? absolute.href : '';
      } catch (error) {
        return '';
      }
    }
    if (/^[a-z][a-z0-9+.-]*:/i.test(probe)) return '';
    if (/^[\\/]{2}/.test(raw) || raw.indexOf('\\') >= 0) return '';
    return raw;
  }

  function objectLink(value) {
    if (!value || typeof value !== 'object') return null;
    var href = safeHref(value.href || value.url);
    if (!href) return null;
    var label = text(value.label || value.title || value.name);
    return {
      href: href,
      url: href,
      title: label,
      label: label
    };
  }

  function linkList(value) {
    var list = Array.isArray(value) ? value : (value ? [value] : []);
    return list.map(function (item) {
      var link = objectLink(item);
      if (!link) return null;
      return {
        href: link.href,
        label: text(item.label || item.title || item.name) || link.label || '相关链接'
      };
    }).filter(Boolean);
  }

  function normalizeRelations(value) {
    var list = Array.isArray(value) ? value : [];
    return list.map(function (relation) {
      if (!relation || typeof relation !== 'object') return null;
      var targetId = text(relation.noticeId);
      var href = targetId
        ? detailHref(targetId, '')
        : safeHref(relation.href || relation.url);
      return {
        type: text(relation.type || 'relates-to'),
        noticeId: targetId,
        revision: Number(relation.revision) || 0,
        status: text(relation.status || 'pending-review'),
        targetTitle: text(relation.targetTitle),
        label: text(relation.label),
        href: href
      };
    }).filter(Boolean);
  }

  function parseHref(value) {
    var href = text(value);
    if (!href) return { noticeId: '', stageId: '' };
    var noticeId = '';
    var stageId = '';
    try {
      var parsed = new URL(href, siteRoot);
      noticeId = text(parsed.searchParams.get('id'));
      stageId = text(parsed.hash.slice(1));
      if (stageId) stageId = decodeURIComponent(stageId);
    } catch (error) {
      var query = href.match(/[?&]id=([^&#]+)/);
      var hash = href.match(/#([^&]+)/);
      noticeId = query ? decodeURIComponent(query[1]) : '';
      stageId = hash ? decodeURIComponent(hash[1]) : '';
    }
    return { noticeId: noticeId, stageId: stageId };
  }

  function detailHref(noticeId, stageId) {
    if (!noticeId) return '';
    var target = new URL('detail.html', indexUrl);
    target.searchParams.set('id', noticeId);
    if (stageId) target.hash = encodeURIComponent(stageId);
    return target.href;
  }

  function resolveHref(value) {
    var href = safeHref(value);
    if (!href) return '';
    if (href.charAt(0) === '#' || /^https?:/i.test(href)) return href;
    if (href.charAt(0) === '/') return href;
    try {
      return new URL(href, siteRoot).href;
    } catch (error) {
      return '';
    }
  }

  function sourceFor(raw, fallback) {
    var source = objectLink(raw && raw.source) || objectLink(raw && raw.primarySource) ||
      objectLink(fallback && fallback.source);
    if (source) return source;
    var label = text(raw && (raw.sourceLabel || raw.publisher || raw.organization ||
      raw.sourceTitle || raw.title || raw.name));
    var href = safeHref(raw && (raw.sourceHref || raw.sourceUrl || raw.url));
    if (!label && !href) return null;
    return {
      label: label || '官方来源',
      title: label || '官方来源',
      href: href,
      url: href
    };
  }

  function noticeStage(raw, notice, index) {
    var stage = raw && typeof raw === 'object' ? Object.assign({}, raw) : {};
    var id = text(stage.id || stage.stageId || stage.key) || ('stage-' + (index + 1));
    var start = stage.start || stage.at || stage.date || stage.when || '';
    var end = stage.end || '';
    var stageText = text(stage.text || stage.dateText || stage.displayDate || stage.note);
    var parsed = parseHref(stage.noticeHref || stage.href || notice.noticeHref || notice.href);
    var noticeId = text(notice.id || parsed.noticeId);
    var href = safeHref(stage.noticeHref || stage.href) ||
      detailHref(noticeId, id);
    return {
      id: id,
      label: text(stage.label || stage.title || stage.name) ||
        text(notice.title) || '赛事节点',
      phase: text(stage.phase || stage.type || notice.phase || notice.category),
      status: text(stage.status || stage.stateLabel || notice.status),
      contestId: text(stage.contestId || notice.contestId),
      trackId: text(stage.trackId || notice.trackId),
      start: start,
      end: end,
      at: stage.at || stage.date || stage.when || '',
      text: stageText,
      detail: text(stage.detail || stage.summary || stage.description),
      noticeHref: safeHref(href),
      countdownEligible: stage.countdownEligible !== false,
      evidence: stage.evidence && typeof stage.evidence === 'object'
        ? Object.assign({}, stage.evidence)
        : null,
      source: sourceFor(stage, notice),
      raw: stage
    };
  }

  function normalizeNotice(raw, index) {
    var notice = raw && typeof raw === 'object' ? Object.assign({}, raw) : {};
    var parsed = parseHref(notice.noticeHref || notice.href);
    var id = text(notice.id || notice.noticeId || parsed.noticeId) || ('notice-' + (index + 1));
    var rawStages = Array.isArray(notice.stages) ? notice.stages :
      (Array.isArray(notice.events) ? notice.events : []);
    if (!rawStages.length) rawStages = [notice];
    var stages = rawStages.map(function (stage, stageIndex) {
      return noticeStage(stage, Object.assign({}, notice, { id: id }), stageIndex);
    });
    return {
      id: id,
      title: text(notice.title || notice.name) || stages[0].label || '赛事通知',
      summary: text(notice.summary || notice.description || notice.detail || notice.note),
      phase: text(notice.phase || notice.category),
      status: text(notice.status || notice.stateLabel),
      publishedAt: notice.publishedAt || notice.date || notice.publishDate || '',
      updatedAt: notice.updatedAt || notice.modifiedAt || '',
      recordedAt: notice.recordedAt || '',
      archivedAt: notice.archivedAt || '',
      contestId: text(notice.contestId || notice.contest && notice.contest.id),
      trackId: text(notice.trackId || notice.track && notice.track.id),
      contestName: text(notice.contestName || notice.contest && notice.contest.name),
      trackName: text(notice.trackName || notice.track && notice.track.name),
      source: sourceFor(notice),
      url: safeHref(notice.url),
      attachments: linkList(notice.attachments || notice.files),
      materials: Array.isArray(notice.materials) ? notice.materials.filter(function (ref) {
        return ref && /^materials\/[a-f0-9]{64}\.json$/.test(ref.path) &&
          ref.path === 'materials/' + ref.sha256 + '.json';
      }) : [],
      related: linkList(notice.related || notice.relatedLinks),
      relations: normalizeRelations(notice.relations),
      noticeHref: safeHref(notice.noticeHref || notice.href) ||
        detailHref(id, stages[0] && stages[0].id),
      stages: stages,
      raw: notice
    };
  }

  function validateIndex(payload) {
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      fail('通知索引不是对象。');
    }
    if (!Array.isArray(payload.contests)) fail('通知索引缺少 contests 数组。');
    if (!Array.isArray(payload.notices)) fail('通知索引缺少 notices 数组。');
    return {
      contests: payload.contests.filter(function (item) {
        return item && typeof item === 'object' && !Array.isArray(item);
      }),
      notices: payload.notices.map(normalizeNotice),
      generatedAt: text(payload.generatedAt || payload.updatedAt),
      schemaVersion: text(payload.schemaVersion || payload.version)
    };
  }

  function dispatch(name, detail) {
    if (typeof document === 'undefined' || typeof document.dispatchEvent !== 'function') return;
    var event;
    if (typeof CustomEvent === 'function') {
      event = new CustomEvent(name, { detail: detail });
    } else {
      event = document.createEvent('CustomEvent');
      event.initCustomEvent(name, false, false, detail);
    }
    document.dispatchEvent(event);
  }

  function applyIndex(next, response) {
    var nextFingerprint = JSON.stringify({
      contests: next.contests,
      notices: next.notices
    });
    if (state.loaded && nextFingerprint === fingerprint) {
      state.error = null;
      return {
        status: 'unchanged',
        contests: next.contests.length,
        notices: next.notices.length,
        generatedAt: next.generatedAt
      };
    }
    state.contests = next.contests;
    state.notices = next.notices;
    state.generatedAt = next.generatedAt;
    state.schemaVersion = next.schemaVersion;
    state.loaded = true;
    state.error = null;
    fingerprint = nextFingerprint;
    window.ZYYC_CONTESTS = state.contests;
    window.ZYYC_NOTICES = state.notices;
    dispatch('notices-index-updated', {
      status: 'applied',
      generatedAt: state.generatedAt,
      contests: state.contests.length,
      notices: state.notices.length,
      httpStatus: response && response.status
    });
    return {
      status: 'applied',
      contests: state.contests.length,
      notices: state.notices.length,
      generatedAt: state.generatedAt
    };
  }

  function failed(error, response) {
    state.error = {
      message: error && error.message ? error.message : String(error),
      status: response && response.status || 0,
      at: new Date().toISOString()
    };
    dispatch('notices-index-failed', {
      status: 'rejected',
      error: state.error,
      hasData: state.loaded,
      generatedAt: state.generatedAt
    });
    return {
      status: 'rejected',
      message: state.error.message,
      httpStatus: state.error.status,
      hasData: state.loaded || state.contests.length > 0 || state.notices.length > 0
    };
  }

  function preferredContestId() {
    if (typeof document === 'undefined' || typeof document.querySelector !== 'function') return '';
    var target = document.querySelector('[data-contest-id]');
    return target && typeof target.getAttribute === 'function'
      ? text(target.getAttribute('data-contest-id'))
      : '';
  }

  function applyProgress(next, progress) {
    state.contests = next.contests;
    state.generatedAt = next.generatedAt;
    state.schemaVersion = next.schemaVersion;
    window.ZYYC_CONTESTS = state.contests;
    window.ZYYC_NOTICES = state.notices;
    dispatch('notices-index-progress', {
      status: 'progress',
      kind: progress.kind,
      loaded: progress.loaded,
      total: progress.total,
      generatedAt: state.generatedAt
    });
  }

  function scheduleRetry() {
    if (retryTimer != null) return;
    retryTimer = setTimeout(function () {
      retryTimer = null;
      load();
    }, RETRY_MS);
  }

  function load() {
    if (state.loading) return state.loading;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      var offline = failed(new Error('当前离线，保留上一次通知索引。'));
      scheduleRetry();
      return Promise.resolve(offline);
    }
    if (typeof fetch !== 'function') {
      return Promise.resolve(failed(new Error('当前浏览器不支持读取通知索引。')));
    }

    var controller = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = setTimeout(function () {
      if (controller) controller.abort();
    }, FETCH_TIMEOUT_MS);
    var responseStatus = 0;
    state.loading = fetch(indexUrl, {
      cache: 'no-store',
      credentials: 'same-origin',
      signal: controller ? controller.signal : undefined
    }).then(function (response) {
      responseStatus = response && response.status || 0;
      if (!response || !response.ok) {
        fail('通知索引读取失败' + (response && response.status ? '（HTTP ' + response.status + '）' : '') + '。');
      }
      return response.json();
    }).then(function (payload) {
      var priorityContestId = preferredContestId();
      return expandIndex(
        payload,
        controller && controller.signal,
        priorityContestId,
        priorityContestId
          ? function (partial, progress) {
            applyProgress(validateIndex(partial), progress);
          }
          : null
      );
    }).then(function (payload) {
      return applyIndex(validateIndex(payload), { status: responseStatus });
    }).catch(function (error) {
      scheduleRetry();
      return failed(error);
    }).finally(function () {
      clearTimeout(timer);
      state.loading = null;
    });
    return state.loading;
  }

  function shardUrl(ref) {
    var url = new URL(ref.path, new URL(indexUrl, window.location.href));
    url.searchParams.set('v', ref.sha256);
    return url.href;
  }

  function loadShard(ref, signal) {
    if (signal && signal.aborted) return Promise.reject(new Error('通知索引读取超时。'));
    return fetch(shardUrl(ref), {
      cache: 'no-store',
      credentials: 'same-origin',
      signal: signal
    }).then(function (response) {
      if (!response.ok) fail('通知数据分片读取失败。');
      return response.text();
    }).then(function (source) {
      var normalized = source.replace(/\r\n?/g, '\n');
      var verified = window.crypto && window.crypto.subtle
        ? window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(normalized)).then(function (bytes) {
          var hash = Array.from(new Uint8Array(bytes)).map(function (value) {
            return value.toString(16).padStart(2, '0');
          }).join('');
          if (hash !== ref.sha256) fail('通知数据正在更新，请稍后重试。');
        }) : Promise.resolve();
      return verified.then(function () {
        var item = JSON.parse(source);
        if (item.id !== ref.id) fail('通知分片与目录不匹配。');
        return item;
      });
    });
  }

  function orderedRefs(refs, kind, priorityId) {
    var ordered = refs.map(function (ref, position) {
      return { ref: ref, position: position, priority: false };
    });
    if (kind !== 'contests' || !priorityId) return ordered;
    var match = ordered.filter(function (entry) {
      return entry.ref && entry.ref.id === priorityId;
    })[0];
    if (!match) return ordered;
    match.priority = true;
    return [match].concat(ordered.filter(function (entry) {
      return entry !== match;
    }));
  }

  function compact(items) {
    return items.filter(function (item) {
      return item !== undefined;
    });
  }

  function expandIndex(payload, signal, priorityId, onProgress) {
    if (!payload || payload.schemaVersion !== 2) return Promise.resolve(payload);
    validateIndex(payload);
    var expanded = {
      contests: new Array(payload.contests.length),
      notices: new Array(payload.notices.length)
    };

    function applyBatch(kind, batch) {
      return Promise.all(batch.map(function (entry) {
        return loadShard(entry.ref, signal).then(function (item) {
          expanded[kind][entry.position] = item;
        });
      })).then(function () {
        if (kind !== 'contests' || typeof onProgress !== 'function') return;
        onProgress({
          contests: compact(expanded.contests),
          notices: compact(expanded.notices)
        }, {
          kind: kind,
          loaded: compact(expanded[kind]).length,
          total: payload[kind].length
        });
      });
    }

    function loadKind(kind) {
      var ordered = orderedRefs(payload[kind], kind, priorityId);
      var batches = [];
      if (ordered.length && ordered[0].priority) batches.push([ordered.shift()]);
      while (ordered.length) batches.push(ordered.splice(0, INDEX_BATCH_SIZE));
      return batches.reduce(function (pending, batch) {
        return pending.then(function () {
          return applyBatch(kind, batch);
        });
      }, Promise.resolve());
    }

    return loadKind('contests').then(function () {
      return loadKind('notices');
    }).then(function () {
      return {
        contests: compact(expanded.contests),
        notices: compact(expanded.notices)
      };
    });
  }

  function contests() {
    return state.contests;
  }

  function notices() {
    return state.notices;
  }

  function noticeById(id) {
    id = text(id);
    if (!id) return null;
    return state.notices.filter(function (notice) {
      return notice.id === id;
    })[0] || null;
  }

  function contestById(id) {
    id = text(id);
    return state.contests.filter(function (contest) {
      return contest && contest.id === id;
    })[0] || null;
  }

  function trackFor(contestId, trackId) {
    var contest = contestById(contestId);
    if (!contest || !Array.isArray(contest.tracks)) return null;
    trackId = text(trackId);
    return contest.tracks.filter(function (track) {
      return track && track.id === trackId;
    })[0] || null;
  }

  function phaseLabel(phase) {
    var labels = {
      registration: '报名',
      submission: '提交',
      competition: '比赛',
      national: '全国总决赛',
      announcement: '公示',
      finished: '已结束'
    };
    return labels[text(phase)] || '赛事节点';
  }

  function statusLabel(status) {
    var labels = {
      active: '已确认',
      'needs-review': '待审核',
      withdrawn: '已撤回',
      resolved: '已关联',
      'pending-review': '关联待确认'
    };
    return labels[text(status)] || '状态待确认';
  }

  function historyDate(entry) {
    var raw = entry.end || entry.start || entry.at || entry.publishedAt || entry.text;
    if (!raw || !/^\d{4}-\d{2}-\d{2}/.test(String(raw))) return 0;
    var value = Date.parse(raw);
    return Number.isNaN(value) ? 0 : value;
  }

  function yearFor(entry) {
    var value = String(entry.start || entry.at || entry.publishedAt || entry.end || '');
    var match = value.match(/^(\d{4})/);
    if (match) return match[1];
    var textYear = String(entry.text || '').match(/(\d{4})\s*年/);
    return textYear ? textYear[1] : '';
  }

  function historyFromNotices() {
    var entries = [];
    state.notices.forEach(function (notice) {
      notice.stages.forEach(function (stage) {
        var stageContestId = stage.contestId || notice.contestId;
        var stageTrackId = stage.trackId || notice.trackId;
        var contest = contestById(stageContestId);
        var track = trackFor(stageContestId, stageTrackId);
        entries.push({
          key: notice.id + '|' + stage.id,
          title: notice.title,
          summary: notice.summary || stage.detail,
          noticeId: notice.id,
          stageId: stage.id,
          phase: stage.phase || notice.phase,
          status: stage.status || notice.status,
          noticeStatus: notice.status,
          start: stage.start,
          end: stage.end,
          at: stage.at,
          text: stage.text,
          publishedAt: notice.publishedAt,
          updatedAt: notice.updatedAt,
          archivedAt: notice.archivedAt,
          noticeHref: safeHref(stage.noticeHref || notice.noticeHref),
          source: stage.source || notice.source,
          contest: contest,
          track: track,
          contestId: stageContestId,
          trackId: stageTrackId,
          contestName: contest && contest.name || notice.contestName || '',
          trackName: track && track.name || notice.trackName || '',
          noticeContestName: notice.contestName || '',
          noticeTrackName: notice.trackName || '',
          label: stage.label,
          recordedAt: notice.recordedAt,
          sourceUrl: notice.url,
          evidence: stage.evidence,
          attachments: notice.attachments,
          relations: notice.relations,
          notice: notice,
          stage: stage
        });
      });
    });
    return entries;
  }

  function fieldStages(schedule) {
    var stages = [];
    if (schedule.registrationStart || schedule.registrationEnd) {
      stages.push({
        id: 'registration',
        label: '报名',
        phase: 'registration',
        start: schedule.registrationStart || schedule.registrationEnd || '',
        end: schedule.registrationStart ? schedule.registrationEnd || '' : ''
      });
    }
    if (schedule.submissionStart || schedule.submissionEnd) {
      stages.push({
        id: 'submission',
        label: '作品 / 方案提交',
        phase: 'submission',
        start: schedule.submissionStart || schedule.submissionEnd || '',
        end: schedule.submissionStart ? schedule.submissionEnd || '' : ''
      });
    }
    if (schedule.examStart || schedule.examEnd || schedule.examDate) {
      stages.push({
        id: 'competition',
        label: '比赛',
        phase: 'competition',
        start: schedule.examStart || schedule.examDate || schedule.examEnd || '',
        end: schedule.examStart ? schedule.examEnd || '' : ''
      });
    }
    return stages;
  }

  function historyFromContests() {
    var entries = [];
    state.contests.forEach(function (contest) {
      var tracks = Array.isArray(contest.tracks) ? contest.tracks : [null];
      tracks.forEach(function (track) {
        var schedule = (track && track.schedule || contest.schedule || {});
        var stages = Array.isArray(schedule.events) && schedule.events.length
          ? schedule.events
          : fieldStages(schedule);
        stages.forEach(function (stage, index) {
          if (!stage || typeof stage !== 'object') return;
          var parsed = parseHref(stage.noticeHref || schedule.noticeHref);
          var noticeId = parsed.noticeId ||
            text(contest.id) + ':' + text(track && track.id || 'contest');
          var stageId = text(stage.stageId || stage.id) || parsed.stageId || ('stage-' + (index + 1));
          var start = stage.start || stage.at || stage.date || '';
          entries.push({
            key: noticeId + '|' + stageId,
            title: text(stage.label || stage.title) || '赛事节点',
            summary: text(stage.detail || stage.note || schedule.note),
            noticeId: noticeId,
            stageId: stageId,
            phase: text(stage.phase || stage.type || 'announcement'),
            status: text(stage.status || stage.stateLabel),
            start: start,
            end: stage.end || '',
            at: stage.at || stage.date || '',
            text: text(stage.text),
            publishedAt: schedule.verifiedAt || '',
            noticeHref: safeHref(stage.noticeHref || schedule.noticeHref) ||
              detailHref(noticeId, stageId),
            source: sourceFor(track, contest),
            contest: contest,
            track: track,
            contestId: text(contest.id),
            trackId: text(track && track.id),
            contestName: text(contest.name),
            trackName: text(track && track.name),
            label: text(stage.label || stage.title) || '赛事节点',
            stage: stage
          });
        });
      });
    });
    return entries;
  }

  function historyEntries() {
    var entries = state.notices.length ? historyFromNotices() : historyFromContests();
    return entries.map(function (entry) {
      entry.year = yearFor(entry);
      entry.phaseLabel = phaseLabel(entry.phase);
      entry.statusLabel = statusLabel(entry.status);
      entry.timestamp = historyDate(entry);
      return entry;
    }).sort(function (left, right) {
      if (left.timestamp !== right.timestamp) return right.timestamp - left.timestamp;
      return String(right.key).localeCompare(String(left.key), 'zh-CN');
    });
  }

  function timelineGroups() {
    var entries = historyEntries();
    var groups = [];
    var contestIndex = {};
    var contestOrder = {};
    state.contests.forEach(function (contest, index) {
      contestOrder[text(contest && contest.id)] = index;
    });
    entries.forEach(function (entry) {
      var contestId = text(entry.contestId || 'unmatched');
      var contest = entry.contest || contestById(contestId);
      var contestName = text(entry.contestName ||
        contest && contest.name || contestId || '未匹配赛事');
      if (!contestIndex[contestId]) {
        contestIndex[contestId] = {
          contestId: contestId,
          contestName: contestName,
          contest: contest || null,
          tracks: [],
          trackIndex: {}
        };
        groups.push(contestIndex[contestId]);
      }
      var trackId = text(entry.trackId || 'unmatched');
      var track = entry.track || trackFor(contestId, trackId);
      var trackName = text(entry.trackName ||
        track && track.name || trackId || '未匹配赛道');
      var group = contestIndex[contestId];
      if (!group.trackIndex[trackId]) {
        group.trackIndex[trackId] = {
          trackId: trackId,
          trackName: trackName,
          track: track || null,
          entries: []
        };
        group.tracks.push(group.trackIndex[trackId]);
      }
      group.trackIndex[trackId].entries.push(entry);
    });
    groups.forEach(function (group) {
      group.tracks.forEach(function (track) {
        track.entries.sort(function (left, right) {
          if (left.timestamp !== right.timestamp) return left.timestamp - right.timestamp;
          return String(left.key).localeCompare(String(right.key), 'zh-CN');
        });
      });
      group.tracks.sort(function (left, right) {
        return left.trackName.localeCompare(right.trackName, 'zh-CN');
      });
    });
    return groups.sort(function (left, right) {
      var leftOrder = contestOrder[left.contestId];
      var rightOrder = contestOrder[right.contestId];
      leftOrder = leftOrder == null ? Number.MAX_SAFE_INTEGER : leftOrder;
      rightOrder = rightOrder == null ? Number.MAX_SAFE_INTEGER : rightOrder;
      if (leftOrder !== rightOrder) return leftOrder - rightOrder;
      return left.contestName.localeCompare(right.contestName, 'zh-CN');
    });
  }

  function start() {
    if (started) return;
    started = true;
    setTimeout(load, 0);
    refreshTimer = setInterval(load, REFRESH_MS);
    if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
      document.addEventListener('visibilitychange', function () {
        if (!document.hidden) load();
      });
    }
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('pageshow', load);
      window.addEventListener('focus', load);
    }
  }

  window.NoticesData = {
    load: load,
    get: function () {
      return {
        contests: state.contests,
        notices: state.notices,
        generatedAt: state.generatedAt,
        schemaVersion: state.schemaVersion,
        loaded: state.loaded,
        error: state.error
      };
    },
    contests: contests,
    notices: notices,
    noticeById: noticeById,
    contestById: contestById,
    trackFor: trackFor,
    historyEntries: historyEntries,
    timelineGroups: timelineGroups,
    detailHref: detailHref,
    safeHref: safeHref,
    resolveHref: resolveHref,
    indexUrl: function () {
      return indexUrl;
    },
    phaseLabel: phaseLabel,
    statusLabel: statusLabel
  };

  if (typeof document !== 'undefined' && document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }
})();
