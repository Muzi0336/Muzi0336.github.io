/*
 * 竞赛时间状态模块。
 *
 * schedule 字段：
 * - registrationStart / registrationEnd：报名开始与截止。
 * - submissionStart / submissionEnd：任务提交开始与截止；不等同于比赛时间。
 * - examStart / examEnd：比赛开始与结束。
 * - examDate：只有比赛日期、没有具体时刻时使用。
 * - events：多阶段时间线。日期节点支持 start/end/at/date，非精确月份节点使用 text。
 *   event.phase 使用 submission / competition / registration / national /
 *   announcement / finished，表达阶段和常规通知优先级。
 * - schedule.noticeHref 指向赛道通知；event.noticeHref 可指向更精确的阶段锚点。
 *   候选会原样带出经验证的 noticeHref、noticeId、stageId。
 * - verifiedAt：原仓库整理日期，不是实时核验时间。
 * - season / note：赛季与通知补充。
 * - override：postponed / cancelled / pending，优先于所有日期状态。
 *
 * 纯日期按 Asia/Shanghai 解释：开始日为当天 00:00，结束日为次日 00:00（不含），
 * 所以截止日和比赛日当天仍有效。设备时间只用于提供 now，不用于改变日期边界。
 *
 * API：
 * - getState(contest, now = new Date()) =>
 *   { key, label, tone, detail, nextAt, nextLabel, nextField, ended }
 *   nextAt 为 Date 或 null；nextLabel/nextField 描述该倒计时对应的节点。
 * - flatten(contests) => 独立赛事/赛道实体数组；tracks 容器不会被父级 schedule 补时。
 * - notificationEntries(contests, now = new Date()) =>
 *   [{ contest, state, nextAt, nextLabel, nextField }]，按独立下一节点排序。
 * - recentNoticeEntries(contests, now = new Date(), limit = 6) =>
 *   { visible, all }。每项为 { key, entry, state, phase, noticeHref, noticeId,
 *   stageId }；key 由赛道身份、
 *   phase 和事件序号组成，同 event 在相同 now/输入下稳定，同赛道同 phase
 *   的不同 event 也不会复用。entry 是 flatten 后的实体。
 *   all 默认只含 active、未来 30 天和待定文本；仅当该 primary cohort 完全为空时，
 *   才整体切换到 180 天内最近未来的 bounded fallback，远端日期不进入通知。
 *   同级候选按北京时间 6 小时 clock bucket 在父赛事、赛道之间确定性轮换。
 * - sortContests(contests, now = new Date()) => 新数组，不修改输入。
 * - formatDate(value) => 北京时间 YYYY.MM.DD 或 YYYY.MM.DD HH:mm；
 *   纯日期字符串只显示年月日，无效值返回空字符串。
 *
 * 浏览器公开 window.ContestSchedule；Node 可通过 require 得到同一个对象。
 */
(function () {
  'use strict';

  var SHANGHAI_OFFSET_MS = 8 * 60 * 60 * 1000;
  var HOUR_MS = 60 * 60 * 1000;
  var DAY_MS = 24 * 60 * 60 * 1000;
  var URGENT_WINDOW_MS = 72 * 60 * 60 * 1000;
  var NOTICE_URGENT_WINDOW_MS = 24 * HOUR_MS;
  var NOTICE_REGULAR_WINDOW_MS = 30 * DAY_MS;
  var NOTICE_FALLBACK_WINDOW_MS = 180 * DAY_MS;
  var NOTICE_REMINDER_OPENING_MS = 3 * DAY_MS;
  var NOTICE_REMINDER_DEADLINE_MS = 7 * DAY_MS;
  var NOTICE_REMINDER_URGENT_MS = 24 * HOUR_MS;
  var NOTICE_REMINDER_UPCOMING_MS = 7 * DAY_MS;
  var NOTICE_REMINDER_ACTIVE_HORIZON_MS = 30 * DAY_MS;
  var NOTICE_ROTATION_BUCKET_MS = 6 * HOUR_MS;
  var DEFAULT_NOTICE_LIMIT = 6;
  var NOTICE_PHASES = [
    'submission',
    'competition',
    'registration',
    'national',
    'announcement',
    'finished'
  ];
  var NOTICE_PHASE_PRIORITY = {
    submission: 0,
    competition: 1,
    registration: 2,
    national: 3,
    announcement: 4,
    finished: 5
  };
  var PURE_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
  var LOCAL_DATE_TIME_RE = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?$/;
  var dateFormatter;

  function isValidDate(date) {
    return date instanceof Date && !isNaN(date.getTime());
  }

  function getFormatter() {
    if (!dateFormatter) {
      dateFormatter = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Shanghai',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23'
      });
    }
    return dateFormatter;
  }

  function partsOf(date) {
    var result = {};
    getFormatter().formatToParts(date).forEach(function (part) {
      if (part.type !== 'literal') result[part.type] = part.value;
    });
    return result;
  }

  function shanghaiDayStart(year, month, day) {
    var utc = Date.UTC(year, month - 1, day);
    var check = new Date(utc);
    if (
      check.getUTCFullYear() !== year ||
      check.getUTCMonth() !== month - 1 ||
      check.getUTCDate() !== day
    ) {
      return null;
    }
    return new Date(utc - SHANGHAI_OFFSET_MS);
  }

  function shanghaiDayEndExclusive(year, month, day) {
    var start = shanghaiDayStart(year, month, day);
    return start ? new Date(start.getTime() + DAY_MS) : null;
  }

  function shanghaiLocalDateTime(year, month, day, hour, minute, second, millisecond) {
    var utc = Date.UTC(year, month - 1, day, hour, minute, second, millisecond);
    var check = new Date(utc);
    if (
      check.getUTCFullYear() !== year ||
      check.getUTCMonth() !== month - 1 ||
      check.getUTCDate() !== day ||
      check.getUTCHours() !== hour ||
      check.getUTCMinutes() !== minute ||
      check.getUTCSeconds() !== second ||
      check.getUTCMilliseconds() !== millisecond
    ) {
      return null;
    }
    return new Date(utc - SHANGHAI_OFFSET_MS);
  }

  function isPureDateString(value) {
    return typeof value === 'string' && PURE_DATE_RE.test(value.trim());
  }

  function parseDateValue(value, useEndOfDay) {
    if (value === null || value === undefined || value === '') return null;
    if (isValidDate(value)) return new Date(value.getTime());
    if (typeof value === 'number') {
      var fromNumber = new Date(value);
      return isValidDate(fromNumber) ? fromNumber : null;
    }
    if (typeof value !== 'string') return null;

    var text = value.trim();
    if (!text) return null;

    var pureMatch = PURE_DATE_RE.exec(text);
    if (pureMatch) {
      return useEndOfDay
        ? shanghaiDayEndExclusive(Number(pureMatch[1]), Number(pureMatch[2]), Number(pureMatch[3]))
        : shanghaiDayStart(Number(pureMatch[1]), Number(pureMatch[2]), Number(pureMatch[3]));
    }

    var localMatch = LOCAL_DATE_TIME_RE.exec(text);
    if (localMatch) {
      var fraction = localMatch[7] ? Number((localMatch[7] + '000').slice(0, 3)) : 0;
      return shanghaiLocalDateTime(
        Number(localMatch[1]),
        Number(localMatch[2]),
        Number(localMatch[3]),
        Number(localMatch[4]),
        Number(localMatch[5]),
        Number(localMatch[6] || 0),
        fraction
      );
    }

    var parsed = new Date(text);
    return isValidDate(parsed) ? parsed : null;
  }

  function coerceNow(value) {
    if (value === null || value === undefined || value === '') return new Date();
    var now = isValidDate(value) ? new Date(value.getTime()) : new Date(value);
    return isValidDate(now) ? now : new Date();
  }

  function sameShanghaiDay(left, right) {
    if (!isValidDate(left) || !isValidDate(right)) return false;
    var a = partsOf(left);
    var b = partsOf(right);
    return a.year === b.year && a.month === b.month && a.day === b.day;
  }

  function formatDate(value) {
    var date = parseDateValue(value, false);
    if (!date) return '';
    if (isPureDateString(value)) {
      var pure = PURE_DATE_RE.exec(value.trim());
      return pure[1] + '.' + pure[2] + '.' + pure[3];
    }

    var parts = partsOf(date);
    var hour = Number(parts.hour) === 24 ? '00' : parts.hour;
    return parts.year + '.' + parts.month + '.' + parts.day + ' ' + hour + ':' + parts.minute;
  }

  function formatShanghaiDay(value) {
    var date = parseDateValue(value, false);
    if (!date) return '';
    var parts = partsOf(date);
    return parts.year + '.' + parts.month + '.' + parts.day;
  }

  function normalizeOverrideValue(value) {
    value = typeof value === 'string' ? value.trim().toLowerCase() : '';
    return value === 'postponed' || value === 'cancelled' || value === 'pending' ? value : '';
  }

  function normalizeOverride(contest, schedule) {
    return normalizeOverrideValue(schedule && schedule.override) ||
      normalizeOverrideValue(contest && contest.override);
  }

  function normalizeParentOverride(contest) {
    var value = normalizeOverrideValue(contest && contest.parentOverride);
    return value === 'postponed' || value === 'cancelled' ? value : '';
  }

  function effectiveOverride(contest, schedule) {
    return normalizeParentOverride(contest) || normalizeOverride(contest, schedule);
  }

  function withNext(state, label, field) {
    state.nextLabel = state.nextAt && label ? label : '';
    state.nextField = state.nextAt && field ? field : '';
    return state;
  }

  function unknownState(detail) {
    return {
      key: 'unknown',
      label: '时间待公布',
      tone: 'neutral',
      detail: detail || '赛程时间尚未公布，请以通知为准。',
      nextAt: null,
      nextLabel: '',
      nextField: '',
      ended: false
    };
  }

  function overrideState(override, schedule) {
    var details = {
      postponed: '赛事已延期，后续安排见通知。',
      cancelled: '赛事已取消。',
      pending: '赛事安排尚未确定，不显示倒计时。'
    };
    var labels = {
      postponed: '已延期',
      cancelled: '已取消',
      pending: '时间待定'
    };
    return {
      key: override,
      label: labels[override],
      tone: 'muted',
      detail: schedule && schedule.note ? schedule.note : details[override],
      nextAt: null,
      nextLabel: '',
      nextField: '',
      ended: false
    };
  }

  function isRegistrationDeadlineToday(schedule, now) {
    return isPureDateString(schedule.registrationEnd) &&
      sameShanghaiDay(parseDateValue(schedule.registrationEnd, false), now);
  }

  function registrationDetail(schedule, registrationEnd, now) {
    if (!registrationEnd) return '报名开始时间已记录，截止时间待公布。';
    if (isPureDateString(schedule.registrationEnd)) {
      if (isRegistrationDeadlineToday(schedule, now)) return '今日截止，具体时刻见通知。';
      return '报名于 ' + formatDate(schedule.registrationEnd) + ' 截止；具体时刻见通知。';
    }
    return '报名将于 ' + formatDate(registrationEnd) + ' 截止。';
  }

  function isSubmissionDeadlineToday(schedule, now) {
    return isPureDateString(schedule.submissionEnd) &&
      sameShanghaiDay(parseDateValue(schedule.submissionEnd, false), now);
  }

  function submissionDetail(schedule, submissionEnd, now) {
    if (!submissionEnd) return '提交开始时间已记录，截止时间待公布。';
    if (isPureDateString(schedule.submissionEnd)) {
      if (isSubmissionDeadlineToday(schedule, now)) return '今日提交截止，具体时刻见通知。';
      return '提交于 ' + formatDate(schedule.submissionEnd) + ' 截止；具体时刻见通知。';
    }
    return '提交将于 ' + formatDate(submissionEnd) + ' 截止。';
  }

  function registrationEndedPrefix(registrationEnd, now) {
    return registrationEnd && now >= registrationEnd ? '报名已截止，' : '';
  }

  function examWaitingDetail(exactExamStart, examDayStart, hasKnownEnd, registrationEnd, now) {
    var prefix = registrationEndedPrefix(registrationEnd, now);
    if (exactExamStart) {
      return prefix + '比赛将于 ' + formatDate(exactExamStart) + ' 开始' +
        (hasKnownEnd ? '。' : '，结束时间待公布。');
    }
    if (examDayStart) {
      return prefix + '比赛日为 ' + formatShanghaiDay(examDayStart) + '，具体时间见通知。';
    }
    return prefix + '比赛时间待公布。';
  }

  function eventType(event) {
    return String(event && event.type || '').trim().toLowerCase();
  }

  function eventDateInfo(event) {
    event = event && typeof event === 'object' ? event : {};
    var type = eventType(event);
    var startRaw = event.start || event.at || event.date || '';
    var endRaw = event.end || '';
    var start = parseDateValue(startRaw, false);
    var end = endRaw ? parseDateValue(endRaw, isPureDateString(endRaw)) : null;
    var deadlineTypes = type === 'registration' || type === 'submission';

    if (!end && startRaw) {
      if (deadlineTypes) {
        end = parseDateValue(startRaw, true);
      } else if (isPureDateString(startRaw)) {
        end = parseDateValue(startRaw, true);
      }
    }

    return {
      start: start,
      end: end,
      startRaw: startRaw,
      endRaw: endRaw,
      deadlineTypes: deadlineTypes
    };
  }

  function eventNodeAt(info) {
    if (!info) return null;
    return info.deadlineTypes ? (info.end || info.start) : (info.start || info.end);
  }

  function eventRangeText(event, info) {
    var startRaw = info.startRaw;
    var endRaw = info.endRaw;
    var startText = startRaw ? formatDate(startRaw) : '';
    var endText = endRaw ? formatDate(endRaw) : '';
    if (startText && endText && startText !== endText) {
      return startText + ' 至 ' + endText;
    }
    return startText || endText;
  }

  function futureEventLabel(event, info, now) {
    var type = eventType(event);
    var deadlineIsToday = isPureDateString(info.startRaw) &&
      sameShanghaiDay(parseDateValue(info.startRaw, false), now);
    if (type === 'registration') {
      if (info.start && info.end && now < info.start) return '报名即将开始';
      return deadlineIsToday ? '今日截止' : '报名中';
    }
    if (type === 'submission') {
      if (info.start && info.end && now < info.start) return '提交即将开始';
      return deadlineIsToday ? '今日提交截止' : '提交中';
    }
    if (type === 'exam') return '备赛中';
    if (type === 'qualification') return '等待晋级公示';
    if (type === 'award') return '等待获奖公示';
    return '等待公示';
  }

  function futureEventState(event, info, now) {
    var nodeAt = eventNodeAt(info);
    var type = eventType(event);
    var label = futureEventLabel(event, info, now);
    var detailDate = eventRangeText(event, info);
    var beforeRangeStart = info.start && info.end && now < info.start;
    if (beforeRangeStart) nodeAt = info.start;
    var tone = nodeAt && nodeAt.getTime() - now.getTime() <= URGENT_WINDOW_MS ? 'urgent' : 'accent';
    if (!info.deadlineTypes && type !== 'exam') tone = 'neutral';
    return withNext({
      key: type || 'milestone',
      label: label,
      tone: tone,
      detail: (event.label || '赛事节点') + (detailDate ? '：' + detailDate : '') + '。',
      nextAt: nodeAt,
      nextValue: info.deadlineTypes ? info.startRaw : info.startRaw,
      ended: false
    }, beforeRangeStart
      ? (type === 'registration' ? '报名开始' : '提交开始')
      : (event.label || '赛事节点'), '');
  }

  function activeEventState(event, info, now) {
    var type = eventType(event);
    if (type === 'exam') {
      if (info.start && info.startRaw && now < info.start) return null;
      if (info.end && now < info.end) {
        var isExactStart = !isPureDateString(info.startRaw);
        return withNext({
          key: isExactStart ? 'competing' : 'examday',
          label: isExactStart ? '比赛中' : '比赛日',
          tone: isExactStart ? 'accent' : 'urgent',
          detail: isExactStart ? '比赛正在进行。' : '今天是比赛日，具体时间见通知。',
          nextAt: info.end,
          nextValue: info.endRaw || info.startRaw,
          ended: false
        }, '比赛结束', '');
      }
    }
    if ((type === 'announcement' || type === 'award' || type === 'qualification') &&
        info.start && info.end && now >= info.start && now < info.end) {
      return withNext({
        key: 'announcement',
        label: type === 'qualification' ? '晋级公示中' :
          (type === 'award' ? '获奖公示中' : '公示中'),
        tone: 'neutral',
        detail: (event.label || '公示') + '：正在进行。',
        nextAt: info.end,
        nextValue: info.endRaw || info.startRaw,
        ended: false
      }, '公示结束', '');
    }
    return null;
  }

  function pendingEventState(event) {
    var type = eventType(event);
    var phase = event && event.phase ? String(event.phase).toLowerCase() : '';
    var hint = String(event && event.label || '') + ' ' + String(event && event.text || '');
    var label = event.pendingLabel;
    if (!label) {
      if (type === 'qualification') label = '晋级公示待公布';
      else if (type === 'award' || /获奖|成绩公示|名单公示/.test(hint)) label = '获奖公示待公布';
      else if (/晋级公示|公示/.test(hint) && !/赛程|比赛|决赛|初赛|复赛|答辩|赛项/.test(hint)) label = '公示待公布';
      else if (phase === 'national') label = '全国总决赛待公布';
      else if (/比赛|赛项|赛程|决赛|半决赛|初赛|复赛|省赛|国赛|答辩|选拔赛/.test(hint)) label = '比赛时间待公布';
      else if (type === 'registration' || phase === 'registration') label = '报名时间待公布';
      else if (type === 'submission' || phase === 'submission') label = '提交时间待公布';
      else if (type === 'exam' || phase === 'competition') label = '比赛时间待公布';
      else label = '公示待公布';
    }
    return {
      key: type || 'announcement',
      label: label,
      tone: 'neutral',
      detail: (event.label || '赛事安排') + '：' + (event.text || '时间待公布') + '。',
      nextAt: null,
      nextLabel: '',
      nextField: '',
      nextValue: '',
      ended: false,
      awaiting: true
    };
  }

  function eventState(schedule, now) {
    var events = Array.isArray(schedule.events) ? schedule.events : [];
    var candidates = [];
    var pending = [];
    var datedCount = 0;
    var endedExam = false;
    var endedNational = false;

    function yearHintsOf(event) {
      var raw = [
        event && event.start, event && event.end, event && event.at,
        event && event.date, event && event.text, event && event.label
      ].filter(Boolean).join(' ');
      return (raw.match(/20\d{2}/g) || []).map(Number);
    }

    var hintsByIndex = {};
    events.forEach(function (event, index) {
      if (!event || typeof event !== 'object') return;
      var years = yearHintsOf(event);
      if (years.length) hintsByIndex[index] = years;
    });

    function defaultYearFor(index) {
      for (var distance = 1; distance <= events.length; distance += 1) {
        var previous = hintsByIndex[index - distance];
        if (previous && previous.length) return previous[previous.length - 1];
        var next = hintsByIndex[index + distance];
        if (next && next.length) return next[next.length - 1];
      }
      return null;
    }

    function textStateForEvent(event, index) {
      var windowInfo = textMonthWindow(event.text, defaultYearFor(index));
      if (!windowInfo) return null;
      var startMs = windowInfo.start.getTime();
      var endMs = windowInfo.end.getTime();
      var type = eventType(event);
      var phase = event && event.phase ? String(event.phase).toLowerCase() : '';
      var isCompetition = type === 'exam' || phase === 'competition' || phase === 'national';
      var isRegistration = type === 'registration' || phase === 'registration';
      var isSubmission = type === 'submission' || phase === 'submission';
      var isAnnouncement = type === 'announcement' || type === 'award' ||
        type === 'qualification' || phase === 'announcement';
      datedCount += 1;
      var baseDetail = (event.label || '赛事安排') + '：' + event.text + '。';

      if (isCompetition) {
        if (now.getTime() >= startMs && now.getTime() < endMs) {
          return {
            event: event,
            index: index,
            at: now,
            active: {
              key: 'competing',
              label: '比赛中',
              tone: 'accent',
              detail: baseDetail,
              nextAt: new Date(endMs),
              nextLabel: '比赛结束',
              nextField: 'events',
              nextValue: event.text,
              ended: false
            }
          };
        }
        if (now.getTime() < startMs) {
          return {
            event: event,
            index: index,
            at: new Date(startMs),
            futureState: {
              key: 'exam',
              label: '备赛中',
              tone: 'accent',
              detail: baseDetail,
              nextAt: new Date(startMs),
              nextLabel: '比赛开始',
              nextField: 'events',
              nextValue: event.text,
              ended: false
            }
          };
        }
        endedExam = true;
        if (phase === 'national') endedNational = true;
        return { event: event, index: index, elapsed: true };
      }

      if (isRegistration) {
        if (now.getTime() < startMs) {
          return {
            event: event, index: index, at: new Date(startMs),
            futureState: {
              key: 'registration', label: '报名即将开始', tone: 'neutral',
              detail: baseDetail, nextAt: new Date(startMs), nextLabel: '报名开始',
              nextField: 'events', nextValue: event.text, ended: false
            }
          };
        }
        if (now.getTime() < endMs) {
          return {
            event: event, index: index, at: now,
            active: {
              key: 'registering', label: '报名中', tone: 'accent',
              detail: baseDetail, nextAt: new Date(endMs), nextLabel: '报名截止',
              nextField: 'events', nextValue: event.text, ended: false
            }
          };
        }
        return { event: event, index: index, elapsed: true };
      }

      if (isSubmission) {
        if (now.getTime() < startMs) {
          return {
            event: event, index: index, at: new Date(startMs),
            futureState: {
              key: 'submission', label: '提交即将开始', tone: 'neutral',
              detail: baseDetail, nextAt: new Date(startMs), nextLabel: '提交开始',
              nextField: 'events', nextValue: event.text, ended: false
            }
          };
        }
        if (now.getTime() < endMs) {
          return {
            event: event, index: index, at: now,
            active: {
              key: 'submitting', label: '提交中', tone: 'accent',
              detail: baseDetail, nextAt: new Date(endMs), nextLabel: '提交截止',
              nextField: 'events', nextValue: event.text, ended: false
            }
          };
        }
        return { event: event, index: index, elapsed: true };
      }

      // 公示/获奖/晋级只有月份文本：日期不够精确，不伪造“正在进行”，
      // 但已过月份窗口后不能再当作等待公布（否则已完成赛道永远是待确定）。
      if (isAnnouncement) {
        if (now.getTime() >= endMs) return { event: event, index: index, elapsed: true };
        return null;
      }

      return null;
    }

    events.forEach(function (event, index) {
      if (!event || typeof event !== 'object') return;
      var info = eventDateInfo(event);
      var nodeAt = eventNodeAt(info);
      if (!info.start && !info.end) {
        if (!event.text) return;
        var textCandidate = textStateForEvent(event, index);
        if (textCandidate && !textCandidate.elapsed) {
          candidates.push(textCandidate);
          return;
        }
        if (textCandidate && textCandidate.elapsed) return;
        // 文本窗口存在但仍在未来/月份内且属于公示类，保持“待公布”语义；
        // 无法解析月份或无日期依据的文本也保留原来的待公布提示。
        pending.push({ event: event, index: index });
        return;
      }
      datedCount += 1;
      var active = activeEventState(event, info, now);
      if (active) {
        candidates.push({ event: event, info: info, index: index, active: active, at: now });
      } else if (nodeAt && nodeAt > now) {
        candidates.push({ event: event, info: info, index: index, future: true, at: nodeAt });
      } else {
        var eventPhase = event && event.phase ? String(event.phase).toLowerCase() : '';
        var endedType = eventType(event);
        if (endedType === 'exam' || eventPhase === 'competition' || eventPhase === 'national') {
          endedExam = true;
          if (eventPhase === 'national') endedNational = true;
        }
      }
    });

    candidates.sort(function (left, right) {
      var leftTime = left.active ? now.getTime() : left.at.getTime();
      var rightTime = right.active ? now.getTime() : right.at.getTime();
      return leftTime - rightTime || left.index - right.index;
    });

    if (candidates.length) {
      var next = candidates[0];
      return next.active || next.futureState ||
        futureEventState(next.event, next.info, now);
    }
    if (pending.length) {
      pending = pending.filter(function (item) {
        var event = item.event;
        var type = eventType(event);
        var phase = event && event.phase ? String(event.phase).toLowerCase() : '';
        var hint = String(event.label || '') + ' ' + String(event.text || '');
        if ((type === 'registration' || type === 'submission' ||
            phase === 'registration' || phase === 'submission') && endedExam) return false;
        if ((type === 'exam' || phase === 'competition') &&
            phase !== 'national' && endedNational) return false;
        if ((type === 'announcement' || type === 'award' || type === 'qualification' ||
            phase === 'announcement') && endedExam &&
            !/[待另后下届次]|20\d{2}|月/.test(hint)) return false;
        return true;
      });
    }
    if (pending.length) {
      pending.sort(function (left, right) {
        return left.index - right.index;
      });
      return pendingEventState(pending[0].event);
    }
    if (datedCount) {
      return {
        key: 'ended',
        label: '已结束',
        tone: 'muted',
        detail: '本赛季已结束。',
        nextAt: null,
        nextLabel: '',
        nextField: '',
        nextValue: '',
        ended: true
      };
    }
    return unknownState();
  }

  function getState(contest, nowValue) {
    var now = coerceNow(nowValue);
    var item = contest && typeof contest === 'object' ? contest : {};
    var schedule = item.schedule && typeof item.schedule === 'object' ? item.schedule : {};
    var ownOverride = normalizeOverride(item, schedule);
    if (Array.isArray(item.tracks)) {
      if (ownOverride) return overrideState(ownOverride, schedule);
      return unknownState('赛事包含独立赛道，请按赛道读取时间。');
    }
    var override = effectiveOverride(item, schedule);
    if (override) return overrideState(override, schedule);
    if (Array.isArray(schedule.events) && schedule.events.length) {
      return eventState(schedule, now);
    }

    var dateFields = [
      schedule.registrationStart,
      schedule.registrationEnd,
      schedule.submissionStart,
      schedule.submissionEnd,
      schedule.examStart,
      schedule.examEnd,
      schedule.examDate
    ];
    var hasDateField = dateFields.some(function (value) {
      return value !== null && value !== undefined && String(value).trim() !== '';
    });
    if (item.placeholder === true || !hasDateField) {
      return unknownState(item.placeholder === true ? '赛程待公布，不显示倒计时。' : '');
    }

    var registrationStart = parseDateValue(schedule.registrationStart, false);
    var registrationEnd = parseDateValue(schedule.registrationEnd, true);
    var submissionStart = parseDateValue(schedule.submissionStart, false);
    var submissionEnd = parseDateValue(schedule.submissionEnd, true);
    var examStartRaw = schedule.examStart;
    var examEndRaw = schedule.examEnd;
    var examStartIsPure = isPureDateString(examStartRaw);
    var examEndIsPure = isPureDateString(examEndRaw);
    var exactExamStart = examStartIsPure ? null : parseDateValue(examStartRaw, false);
    var exactExamEnd = examEndIsPure
      ? parseDateValue(examEndRaw, true)
      : parseDateValue(examEndRaw, false);
    var examDayStart = parseDateValue(schedule.examDate, false) ||
      (examStartIsPure ? parseDateValue(examStartRaw, false) : null);
    var examDayEnd = parseDateValue(schedule.examDate, true) ||
      (examStartIsPure ? parseDateValue(examStartRaw, true) : null);
    var effectiveExamEnd = exactExamEnd || examDayEnd;
    var hasInvalidDate = dateFields.some(function (value) {
      return value !== null && value !== undefined && String(value).trim() !== '' &&
        !parseDateValue(value, false);
    });
    var hasUsableDate = registrationStart || registrationEnd || submissionStart ||
      submissionEnd || exactExamStart || exactExamEnd || examDayStart;

    if (!hasUsableDate) {
      return unknownState(hasInvalidDate ? '日期信息无效，请以通知为准。' : '');
    }

    if (effectiveExamEnd && now >= effectiveExamEnd) {
      return {
        key: 'ended',
        label: '已结束',
        tone: 'muted',
        detail: '本赛季已结束。',
        nextAt: null,
        nextLabel: '',
        nextField: '',
        ended: true
      };
    }

    if (exactExamStart && now >= exactExamStart) {
      if (effectiveExamEnd) {
        return withNext({
          key: 'competing',
          label: '比赛中',
          tone: 'accent',
          detail: '比赛正在进行。',
          nextAt: effectiveExamEnd,
          ended: false
        }, '比赛结束', schedule.examEnd ? 'examEnd' : (schedule.examDate ? 'examDate' : 'examStart'));
      }
      return {
        key: 'pending',
        label: '结束时间待公布',
        tone: 'neutral',
        detail: '比赛已于 ' + formatDate(exactExamStart) + ' 开始，结束时间待公布。',
        nextAt: null,
        nextLabel: '',
        nextField: '',
        ended: false
      };
    }

    if (examDayStart && now >= examDayStart && now < examDayEnd) {
      return withNext({
        key: 'examday',
        label: '比赛日',
        tone: 'urgent',
        detail: '今天是比赛日，具体时间见通知。',
        nextAt: examDayEnd,
        ended: false
      }, '比赛日结束', schedule.examDate ? 'examDate' : 'examStart');
    }

    if (registrationStart && now < registrationStart) {
      return withNext({
        key: 'upcoming',
        label: '未开放',
        tone: 'neutral',
        detail: '报名将于 ' + formatDate(registrationStart) + ' 开放。',
        nextAt: registrationStart,
        ended: false
      }, '报名开始', 'registrationStart');
    }

    if (registrationEnd && now < registrationEnd) {
      var remaining = registrationEnd.getTime() - now.getTime();
      var deadlineToday = isRegistrationDeadlineToday(schedule, now);
      return withNext({
        key: 'registering',
        label: deadlineToday ? '今日截止' : '报名中',
        tone: remaining <= URGENT_WINDOW_MS ? 'urgent' : 'accent',
        detail: registrationDetail(schedule, registrationEnd, now),
        nextAt: registrationEnd,
        ended: false
      }, '报名截止', 'registrationEnd');
    }

    if (registrationStart && !registrationEnd && now >= registrationStart) {
      return {
        key: 'registering',
        label: '报名中',
        tone: 'accent',
        detail: '报名已于 ' + formatDate(registrationStart) + ' 开始，截止时间待公布。',
        nextAt: null,
        nextLabel: '',
        nextField: '',
        ended: false
      };
    }

    if (submissionStart && now < submissionStart) {
      return withNext({
        key: 'submissionUpcoming',
        label: '提交未开放',
        tone: 'neutral',
        detail: '提交将于 ' + formatDate(submissionStart) + ' 开放。',
        nextAt: submissionStart,
        ended: false
      }, '提交开始', 'submissionStart');
    }

    if (submissionEnd && now < submissionEnd) {
      var submissionRemaining = submissionEnd.getTime() - now.getTime();
      var submissionToday = isSubmissionDeadlineToday(schedule, now);
      return withNext({
        key: 'submitting',
        label: submissionToday ? '今日提交截止' : '提交中',
        tone: submissionRemaining <= URGENT_WINDOW_MS ? 'urgent' : 'accent',
        detail: submissionDetail(schedule, submissionEnd, now),
        nextAt: submissionEnd,
        ended: false
      }, '提交截止', 'submissionEnd');
    }

    if (submissionStart && !submissionEnd && now >= submissionStart) {
      return {
        key: 'submitting',
        label: '提交中',
        tone: 'accent',
        detail: '提交已于 ' + formatDate(submissionStart) + ' 开始，截止时间待公布。',
        nextAt: null,
        nextLabel: '',
        nextField: '',
        ended: false
      };
    }

    if (exactExamStart && now < exactExamStart) {
      return withNext({
        key: 'preparing',
        label: '备赛中',
        tone: 'accent',
        detail: examWaitingDetail(exactExamStart, null, !!effectiveExamEnd, registrationEnd, now),
        nextAt: exactExamStart,
        ended: false
      }, '比赛开始', 'examStart');
    }

    if (exactExamEnd && now < exactExamEnd) {
      return withNext({
        key: 'pending',
        label: '开始时间待公布',
        tone: 'neutral',
        detail: registrationEndedPrefix(registrationEnd, now) +
          '仅记录比赛结束时间为 ' + formatDate(exactExamEnd) + '，开始时间待公布。',
        nextAt: exactExamEnd,
        ended: false
      }, '比赛结束', 'examEnd');
    }

    if (examDayStart && now < examDayStart) {
      return withNext({
        key: 'closed',
        label: '待比赛',
        tone: 'neutral',
        detail: examWaitingDetail(null, examDayStart, !!effectiveExamEnd, registrationEnd, now),
        nextAt: examDayStart,
        ended: false
      }, '比赛日', schedule.examDate ? 'examDate' : 'examStart');
    }

    if (submissionStart || submissionEnd) {
      return {
        key: 'submissionClosed',
        label: '提交已截止',
        tone: 'neutral',
        detail: '任务提交通道已关闭。',
        nextAt: null,
        nextLabel: '',
        nextField: '',
        ended: false
      };
    }

    return {
      key: 'closed',
      label: registrationEndedPrefix(registrationEnd, now) ? '报名已截止' : '待比赛',
      tone: 'neutral',
      detail: examWaitingDetail(null, null, false, registrationEnd, now),
      nextAt: null,
      nextLabel: '',
      nextField: '',
      ended: false
    };
  }

  function normalizeNoticePhase(value) {
    value = typeof value === 'string' ? value.trim().toLowerCase() : '';
    return NOTICE_PHASES.indexOf(value) >= 0 ? value : '';
  }

  function noticePhaseForEvent(event) {
    var phase = normalizeNoticePhase(event && event.phase);
    if (phase) return phase;
    var type = eventType(event);
    if (type === 'submission' || type === 'registration' || type === 'competition' ||
        type === 'national' || type === 'finished') {
      return type;
    }
    if (type === 'announcement' || type === 'award' || type === 'qualification') {
      return 'announcement';
    }
    if (type === 'exam') {
      return /总决赛|全国决赛|国赛/.test(String(event.label || ''))
        ? 'national'
        : 'competition';
    }
    return 'announcement';
  }

  function noticePhaseRank(phase) {
    return Object.prototype.hasOwnProperty.call(NOTICE_PHASE_PRIORITY, phase)
      ? NOTICE_PHASE_PRIORITY[phase]
      : NOTICE_PHASE_PRIORITY.announcement;
  }

  function noticeIdentity(entry, index) {
    var contest = entry && entry.contest && typeof entry.contest === 'object'
      ? entry.contest
      : entry || {};
    var parentKey = String(entry && entry.parentId || contest.id ||
      contest.name || ('contest-' + index));
    var trackKey = String(entry && (entry.trackId || entry.track && entry.track.id) ||
      entry && entry.id || ('track-' + index));
    return {
      entryKey: String(entry && entry.id || (parentKey + ':' + trackKey + ':' + index)),
      parentKey: parentKey,
      trackKey: trackKey,
      pairKey: parentKey + '|' + trackKey
    };
  }

  function noticeLinkInfo(event, schedule) {
    var href = String(
      event && event.noticeHref || schedule && schedule.noticeHref || ''
    ).trim();
    var probe = href.replace(/[\u0000-\u0020\u007f]+/g, '');
    if (/^(?:javascript|data|vbscript|file|blob):/i.test(probe) ||
        /^[\\/]{2}/.test(href) || href.indexOf('\\') >= 0 ||
        /^[a-z][a-z0-9+.-]*:/i.test(probe) && !/^https?:/i.test(probe)) {
      href = '';
    }
    var stageId = String(event && (event.stageId || event.id) || '').trim();
    var noticeId = String(event && event.noticeId || '').trim();
    if (href) {
      try {
        var parsed = new URL(href, 'https://example.invalid/assets/notices/index.json');
        noticeId = noticeId || parsed.searchParams.get('id') || '';
        stageId = parsed.hash ? decodeURIComponent(parsed.hash.slice(1)) : stageId;
      } catch (error) {
        var query = href.match(/[?&]id=([^&#]+)/);
        var hash = href.match(/#([^&]+)/);
        noticeId = noticeId || (query ? decodeURIComponent(query[1]) : '');
        stageId = stageId || (hash ? decodeURIComponent(hash[1]) : '');
      }
      if (stageId && href.indexOf('#') < 0) href += '#' + encodeURIComponent(stageId);
    }
    return {
      noticeHref: href,
      noticeId: noticeId,
      stageId: stageId
    };
  }

  function textMonthWindow(text, defaultYear) {
    text = typeof text === 'string' ? text : '';
    var years = [];
    var months = [];
    var match;
    var yearRe = /(\d{4})\s*年/g;
    var monthRe = /(\d{1,2})(?:\s*[—–\-~至到]\s*(\d{1,2}))?\s*月/g;
    while ((match = yearRe.exec(text))) {
      years.push({ index: match.index, value: Number(match[1]) });
    }
    while ((match = monthRe.exec(text))) {
      months.push({ index: match.index, value: Number(match[1]) });
      if (match[2] !== undefined) {
        months.push({ index: match.index, value: Number(match[2]) });
      }
    }
    if (!months.length) return null;

    var previousYear = defaultYear || null;
    var windows = [];
    months.forEach(function (item) {
      if (item.value < 1 || item.value > 12) return;
      var year = null;
      years.forEach(function (candidate) {
        if (candidate.index <= item.index) year = candidate.value;
      });
      year = year || previousYear || defaultYear || null;
      if (!year) return;
      previousYear = year;
      var start = shanghaiDayStart(year, item.value, 1);
      var end = item.value === 12
        ? shanghaiDayStart(year + 1, 1, 1)
        : shanghaiDayStart(year, item.value + 1, 1);
      if (start && end) windows.push({ start: start, end: end });
    });
    if (!windows.length) return null;
    return windows.reduce(function (result, item) {
      if (!result) return { start: item.start, end: item.end };
      if (item.start < result.start) result.start = item.start;
      if (item.end > result.end) result.end = item.end;
      return result;
    }, null);
  }

  function rawOnShanghaiDay(raw, now) {
    var date = parseDateValue(raw, false);
    return !!date && sameShanghaiDay(date, now);
  }

  function eventOnShanghaiDay(info, now) {
    return rawOnShanghaiDay(info.startRaw, now) || rawOnShanghaiDay(info.endRaw, now);
  }

  function eventForNoticePhase(event, phase) {
    var type = eventType(event);
    var targetType = '';
    if ((phase === 'competition' || phase === 'national') && type !== 'exam') {
      targetType = 'exam';
    } else if (phase === 'registration' && type !== 'registration') {
      targetType = 'registration';
    } else if (phase === 'submission' && type !== 'submission') {
      targetType = 'submission';
    }
    return targetType ? Object.assign({}, event, { type: targetType }) : event;
  }

  function noticePendingLabel(phase) {
    var labels = {
      submission: '提交时间待公布',
      competition: '比赛时间待公布',
      registration: '报名时间待公布',
      national: '全国总决赛待公布'
    };
    return labels[phase] || '';
  }

  function noticeStateForEvent(event, phase, now) {
    var shaped = eventForNoticePhase(event, phase);
    var info = eventDateInfo(shaped);
    var state = null;
    var textWindow = null;

    if (!info.start && !info.end) {
      if (!event.text) return null;
      textWindow = textMonthWindow(event.text);
      if (textWindow && textWindow.end <= now) return null;
      state = pendingEventState(shaped);
      state.label = event.pendingLabel || noticePendingLabel(phase) || state.label;
      state.nextValue = event.text;
    } else {
      state = activeEventState(shaped, info, now);
      if (!state && info.start && info.end && now >= info.start && now < info.end) {
        var rangeState = futureEventState(shaped, info, now);
        if (rangeState) {
          state = withNext(Object.assign({}, rangeState), event.label || '赛事节点', 'events');
          state.nextAt = info.end;
          state.nextValue = info.endRaw || info.startRaw;
          state.nextLabel = event.label || '赛事节点';
          state.active = true;
        }
      }
      if (!state) {
        var nodeAt = eventNodeAt(info);
        if (nodeAt && nodeAt > now) state = futureEventState(shaped, info, now);
      }
    }
    if (!state) return null;
    state.phase = phase;
    state.nextValue = state.nextValue || info.startRaw || info.endRaw || event.text || '';
    return { state: state, info: info, textWindow: textWindow, event: event };
  }

  function noticeFieldEvents(schedule) {
    var items = [];
    if (schedule.registrationStart || schedule.registrationEnd) {
      items.push({
        event: {
          type: 'registration', phase: 'registration', label: '报名',
          start: schedule.registrationStart || '',
          end: schedule.registrationEnd || ''
        },
        key: 'field:registration'
      });
    }
    if (schedule.submissionStart || schedule.submissionEnd) {
      items.push({
        event: {
          type: 'submission', phase: 'submission', label: '作品 / 方案提交',
          start: schedule.submissionStart || '',
          end: schedule.submissionEnd || ''
        },
        key: 'field:submission'
      });
    }
    if (schedule.examStart || schedule.examEnd || schedule.examDate) {
      items.push({
        event: {
          type: 'exam', phase: 'competition', label: '比赛',
          start: schedule.examStart || schedule.examDate || '',
          end: schedule.examEnd || ''
        },
        key: 'field:exam'
      });
    }
    return items;
  }

  function activeFinishedEvent(event, now) {
    if (!event || event.status === 'withdrawn') return null;
    var info = eventDateInfo(event);
    if (!info.start || !info.end || now < info.start || now >= info.end) return null;
    return {
      event: event,
      info: info,
      state: {
        key: 'finished',
        label: String(event.pendingLabel || event.label || '阶段结束'),
        tone: 'muted',
        detail: String(event.label || '结束公告') + '：' +
          formatDate(info.startRaw || info.start) + ' 至 ' +
          formatDate(info.endRaw || info.end) + '。',
        phase: 'finished',
        urgent: false,
        nextAt: info.end,
        nextLabel: '结束时间',
        nextField: 'events',
        nextValue: info.endRaw || info.startRaw || '',
        awaiting: false,
        ended: false
      }
    };
  }

  function noticeCandidatesForEntry(entry, index, now, primaryCutoff, fallbackCutoff) {
    var identity = noticeIdentity(entry, index);
    var schedule = entry && entry.schedule && typeof entry.schedule === 'object'
      ? entry.schedule
      : {};
    var override = effectiveOverride(entry, schedule);
    var candidates = [];
    var phaseSeen = {};

    function add(notice, phase, sourceKey, options) {
      if (!notice) return;
      var state = notice.state;
      var info = notice.info || {};
      var stateAt = state.nextAt ? state.nextAt.getTime() : Number.POSITIVE_INFINITY;
      var activeCompetition = (phase === 'competition' || phase === 'national') &&
        !!info.start && now >= info.start && (!info.end || now < info.end);
      var deadlineAt = (phase === 'registration' || phase === 'submission')
        ? state.nextAt
        : null;
      var urgent = !options || options.urgent !== false
        ? (activeCompetition || eventOnShanghaiDay(info, now) ||
        (deadlineAt && deadlineAt > now &&
          deadlineAt.getTime() - now.getTime() <= NOTICE_URGENT_WINDOW_MS))
        : false;
      var windowRank = 0;

      if (!urgent) {
        if (notice.textWindow) {
          if (notice.textWindow.start > primaryCutoff) windowRank = 1;
          if (notice.textWindow.start > fallbackCutoff) return;
        } else if (state.nextAt && stateAt > primaryCutoff) {
          windowRank = 1;
          if (stateAt > fallbackCutoff) return;
        } else if (!state.nextAt && !state.awaiting) {
          return;
        }
      }

      phaseSeen[phase] = true;
      state.phase = phase;
      var link = noticeLinkInfo(notice.event, schedule);
      state.status = String(notice.event && notice.event.status || '');
      state.countdownEligible = !notice.event || notice.event.countdownEligible !== false;
      state.urgent = !!urgent;
      state.nextAt = state.nextAt || null;
      state.nextValue = state.nextValue || '';
      state.nextLabel = state.nextAt && state.nextLabel ? state.nextLabel : '';
      state.nextField = state.nextField || phase;
      state.noticeHref = link.noticeHref;
      state.noticeId = link.noticeId;
      state.stageId = link.stageId;
      candidates.push({
        entry: entry,
        state: state,
        phase: phase,
        urgent: !!urgent,
        override: false,
        windowRank: urgent ? 0 : windowRank,
        nextAtMs: stateAt,
        entryKey: identity.entryKey,
        parentKey: identity.parentKey,
        trackKey: identity.trackKey,
        pairKey: identity.pairKey,
        candidateKey: identity.entryKey + '|' + phase + '|' + sourceKey,
        noticeHref: link.noticeHref,
        noticeId: link.noticeId,
        stageId: link.stageId
      });
    }

    if (override) {
      var overrideNoticeState = overrideState(override, schedule);
      var overrideLink = noticeLinkInfo(null, schedule);
      candidates.push({
        entry: entry,
        state: Object.assign(overrideNoticeState, {
          phase: 'announcement',
          urgent: true,
          nextValue: '',
          nextField: 'override'
        }),
        phase: 'announcement',
        urgent: true,
        override: true,
        windowRank: 0,
        nextAtMs: Number.POSITIVE_INFINITY,
        entryKey: identity.entryKey,
        parentKey: identity.parentKey,
        trackKey: identity.trackKey,
        pairKey: identity.pairKey,
        candidateKey: identity.entryKey + '|override|' + override,
        noticeHref: overrideLink.noticeHref,
        noticeId: overrideLink.noticeId,
        stageId: overrideLink.stageId
      });
      return candidates;
    }
    if (entry && entry.placeholder === true) return candidates;

    var events = Array.isArray(schedule.events) ? schedule.events : [];
    var reachedFinished = [];
    events.forEach(function (event, eventIndex) {
      if (!event || noticePhaseForEvent(event) !== 'finished') return;
      var info = eventDateInfo(event);
      var finishedAt = info.end || info.start;
      if (finishedAt && now >= finishedAt) {
        reachedFinished.push({ index: eventIndex, at: finishedAt });
      }
    });
    events.forEach(function (event, eventIndex) {
      if (!event || typeof event !== 'object') return;
      var phase = noticePhaseForEvent(event);
      phaseSeen[phase] = true;
      if (phase === 'finished') {
        add(activeFinishedEvent(event, now), phase, 'event:' + eventIndex, {
          urgent: false
        });
        return;
      }
      if (event.status === 'withdrawn' || event.countdownEligible === false) return;
      var rawInfo = eventDateInfo(event);
      if (!rawInfo.start && !rawInfo.end && event.text &&
          reachedFinished.some(function (finished) {
            return finished.index > eventIndex;
          })) {
        return;
      }
      add(noticeStateForEvent(event, phase, now), phase, 'event:' + eventIndex);
    });
    noticeFieldEvents(schedule).forEach(function (item) {
      var phase = noticePhaseForEvent(item.event);
      if (phaseSeen[phase]) return;
      add(noticeStateForEvent(item.event, phase, now), phase, item.key);
    });
    return candidates;
  }

  function compareNoticeText(left, right) {
    if (left === right) return 0;
    return left < right ? -1 : 1;
  }

  function sortRegularNotices(left, right) {
    if (left.phaseRank !== right.phaseRank) return left.phaseRank - right.phaseRank;
    if (left.nextAtMs !== right.nextAtMs) return left.nextAtMs - right.nextAtMs;
    return compareNoticeText(left.entryKey, right.entryKey) ||
      compareNoticeText(left.candidateKey, right.candidateKey);
  }

  function sortUrgentNotices(left, right) {
    if (left.override !== right.override) return left.override ? -1 : 1;
    return sortRegularNotices(left, right);
  }

  function sortVisibleNotices(left, right) {
    if (left.urgent !== right.urgent) return left.urgent ? -1 : 1;
    return left.urgent ? sortUrgentNotices(left, right) : sortRegularNotices(left, right);
  }

  function rotateNoticeList(list, offset) {
    if (!list.length) return [];
    var shift = ((offset % list.length) + list.length) % list.length;
    return list.slice(shift).concat(list.slice(0, shift));
  }

  function noticeRotationBucket(now) {
    return Math.floor((now.getTime() + SHANGHAI_OFFSET_MS) / NOTICE_ROTATION_BUCKET_MS);
  }

  function selectFairTiedNotices(candidates, count, now) {
    if (!candidates.length || count <= 0) return [];
    var bucket = noticeRotationBucket(now);
    var parentMap = {};
    candidates.forEach(function (candidate) {
      var parent = parentMap[candidate.parentKey] ||
        (parentMap[candidate.parentKey] = { key: candidate.parentKey, tracks: {} });
      var track = parent.tracks[candidate.trackKey] ||
        (parent.tracks[candidate.trackKey] = []);
      track.push(candidate);
    });

    var parentKeys = Object.keys(parentMap).sort(compareNoticeText);
    var parents = rotateNoticeList(parentKeys, bucket).map(function (key) {
      var parent = parentMap[key];
      var baseIndex = parentKeys.indexOf(key);
      var trackKeys = Object.keys(parent.tracks).sort(compareNoticeText);
      var trackOffset = Math.floor(bucket / parentKeys.length) + baseIndex;
      parent.tracks = rotateNoticeList(trackKeys, trackOffset).map(function (trackKey) {
        return parent.tracks[trackKey].slice().sort(sortRegularNotices);
      });
      return parent;
    });

    var selected = [];
    var maxTracks = parents.reduce(function (max, parent) {
      return Math.max(max, parent.tracks.length);
    }, 0);
    var maxDepth = parents.reduce(function (max, parent) {
      return parent.tracks.reduce(function (depth, track) {
        return Math.max(depth, track.length);
      }, max);
    }, 0);
    for (var depth = 0; depth < maxDepth && selected.length < count; depth += 1) {
      for (var tier = 0; tier < maxTracks && selected.length < count; tier += 1) {
        parents.forEach(function (parent) {
          if (selected.length < count && parent.tracks[tier] && parent.tracks[tier][depth]) {
            selected.push(parent.tracks[tier][depth]);
          }
        });
      }
    }
    return selected;
  }

  function selectFairNotices(candidates, count, now) {
    var remaining = candidates.slice().sort(sortRegularNotices);
    var selected = [];
    while (remaining.length && selected.length < count) {
      var earliest = remaining[0].nextAtMs;
      var tied = remaining.filter(function (candidate) {
        return candidate.nextAtMs === earliest;
      });
      var picked = selectFairTiedNotices(tied, count - selected.length, now);
      if (!picked.length) break;
      var pickedKeys = {};
      picked.forEach(function (candidate) {
        pickedKeys[candidate.candidateKey] = true;
        selected.push(candidate);
      });
      remaining = remaining.filter(function (candidate) {
        return !pickedKeys[candidate.candidateKey];
      });
    }
    return selected;
  }

  function selectRegularNotices(regular, count, now) {
    var selected = [];
    NOTICE_PHASES.forEach(function (phase) {
      if (phase === 'finished' || selected.length >= count) return;
      var tier = regular.filter(function (candidate) {
        return candidate.windowRank === 0 && candidate.phase === phase;
      });
      selected = selected.concat(selectFairNotices(tier, count - selected.length, now));
    });

    if (selected.length < count) {
      var finishedTier = regular.filter(function (candidate) {
        return candidate.windowRank === 0 && candidate.phase === 'finished';
      });
      selected = selected.concat(selectFairNotices(
        finishedTier,
        count - selected.length,
        now
      ));
    }

    if (selected.length < count) {
      var fallback = regular.filter(function (candidate) {
        return candidate.windowRank === 1;
      }).sort(function (left, right) {
        if (left.nextAtMs !== right.nextAtMs) return left.nextAtMs - right.nextAtMs;
        if (left.phaseRank !== right.phaseRank) return left.phaseRank - right.phaseRank;
        return compareNoticeText(left.entryKey, right.entryKey) ||
          compareNoticeText(left.candidateKey, right.candidateKey);
      });
      selected = selected.concat(fallback.slice(0, count - selected.length));
    }
    return selected;
  }

  function normalizeNoticeLimit(value) {
    if (value === null || value === undefined || value === '') {
      return DEFAULT_NOTICE_LIMIT;
    }
    var number = Number(value);
    return isFinite(number) ? Math.max(0, Math.floor(number)) : DEFAULT_NOTICE_LIMIT;
  }

  function publicNotice(candidate) {
    return {
      key: candidate.candidateKey,
      entry: candidate.entry,
      state: candidate.state,
      phase: candidate.phase,
      noticeHref: candidate.noticeHref || candidate.state.noticeHref || '',
      noticeId: candidate.noticeId || candidate.state.noticeId || '',
      stageId: candidate.stageId || candidate.state.stageId || ''
    };
  }

  function recentNoticeEntries(contests, nowValue, limit) {
    var now = coerceNow(nowValue);
    var primaryCutoff = now.getTime() + NOTICE_REGULAR_WINDOW_MS;
    var fallbackCutoff = now.getTime() + NOTICE_FALLBACK_WINDOW_MS;
    var candidates = [];
    flatten(contests).forEach(function (entry, index) {
      candidates = candidates.concat(
        noticeCandidatesForEntry(entry, index, now, primaryCutoff, fallbackCutoff)
      );
    });
    candidates.forEach(function (candidate) {
      candidate.phaseRank = noticePhaseRank(candidate.phase);
    });

    var urgent = candidates.filter(function (candidate) {
      return candidate.urgent;
    }).sort(sortUrgentNotices);
    var regular = candidates.filter(function (candidate) {
      return !candidate.urgent;
    }).sort(sortRegularNotices);
    var primary = urgent.concat(regular.filter(function (candidate) {
      return candidate.windowRank === 0;
    })).sort(sortVisibleNotices);
    var fallback = regular.filter(function (candidate) {
      return candidate.windowRank === 1;
    }).sort(sortRegularNotices);
    var cohort = primary.length ? primary : fallback;
    var cohortUrgent = cohort.filter(function (candidate) {
      return candidate.urgent;
    });
    var cohortRegular = cohort.filter(function (candidate) {
      return !candidate.urgent;
    });
    var normalizedLimit = normalizeNoticeLimit(limit);
    var visibleUrgent = cohortUrgent.slice(0, normalizedLimit);
    var usedPairs = {};
    visibleUrgent.forEach(function (candidate) {
      usedPairs[candidate.pairKey] = true;
    });

    var alternatives = cohortRegular.filter(function (candidate) {
      return !usedPairs[candidate.pairKey];
    });
    var repeated = cohortRegular.filter(function (candidate) {
      return usedPairs[candidate.pairKey];
    });
    var visibleRegular = selectRegularNotices(
      alternatives,
      normalizedLimit - visibleUrgent.length,
      now
    );
    if (visibleRegular.length < normalizedLimit - visibleUrgent.length) {
      visibleRegular = visibleRegular.concat(selectRegularNotices(
        repeated,
        normalizedLimit - visibleUrgent.length - visibleRegular.length,
        now
      ));
    }
    var visible = visibleUrgent.concat(visibleRegular).sort(sortVisibleNotices);

    return {
      visible: visible.map(publicNotice),
      all: cohort.map(publicNotice)
    };
  }

  function reminderPhaseName(phase) {
    var labels = {
      registration: '报名',
      submission: '提交',
      competition: '比赛',
      national: '全国总决赛',
      announcement: '结果公示'
    };
    return labels[phase] || '赛事节点';
  }

  function reminderStatusText(kind, phase) {
    var competition = phase === 'competition' || phase === 'national';
    if (kind === 'ongoing') {
      if (phase === 'registration') return '报名中';
      if (phase === 'submission') return '提交中';
      if (competition) return '比赛中';
      if (phase === 'announcement') return '公示中';
      return '进行中';
    }
    if (kind === 'opening') {
      if (phase === 'registration') return '报名已开始';
      if (phase === 'submission') return '提交已开始';
      if (competition) return '比赛已开始';
      return '已开始';
    }
    if (kind === 'deadline-urgent') {
      if (phase === 'registration') return '报名24小时内截止';
      if (phase === 'submission') return '提交24小时内截止';
      return '24 小时内截止';
    }
    if (kind === 'deadline-soon') {
      if (phase === 'registration') return '报名即将截止';
      if (phase === 'submission') return '提交即将截止';
      return '即将截止';
    }
    if (kind === 'competition-upcoming') return '即将开始';
    return '提醒';
  }

  function reminderTrackName(entry) {
    var track = entry && entry.track || {};
    return String(track.name || entry && entry.trackName || '赛事').trim();
  }

  function reminderLink(event, schedule) {
    var link = noticeLinkInfo(event, schedule);
    return {
      noticeHref: link.noticeHref,
      noticeId: link.noticeId,
      stageId: link.stageId
    };
  }

  function reminderForEvent(entry, identity, event, phase, sourceKey, now) {
    if (!entry || !event || event.status === 'withdrawn' ||
        event.countdownEligible === false) return null;
    var info = eventDateInfo(event);
    var start = info.start;
    var end = info.end;
    var kind = '';
    var severity = 'info';
    var at = null;
    var startsAt = null;
    var expiresAt = null;
    var displayAt = '';
    var specificity = info.startRaw &&
      /(?:T|\d{1,2}:\d{2})/.test(String(info.startRaw)) ? 3 :
      (info.startRaw || info.endRaw ? 2 : 1);
    var deadlinePhase = phase === 'registration' || phase === 'submission';

    if (deadlinePhase && end && now >= end) return null;
    if (deadlinePhase && end) {
      if (now >= new Date(end.getTime() - NOTICE_REMINDER_URGENT_MS) && now < end) {
        kind = 'deadline-urgent';
        severity = 'urgent';
        at = end;
        displayAt = info.endRaw || info.startRaw;
        startsAt = new Date(end.getTime() - NOTICE_REMINDER_URGENT_MS);
        expiresAt = end;
      } else if (now >= new Date(end.getTime() - NOTICE_REMINDER_DEADLINE_MS) && now < end) {
        kind = 'deadline-soon';
        severity = 'attention';
        at = end;
        displayAt = info.endRaw || info.startRaw;
        startsAt = new Date(end.getTime() - NOTICE_REMINDER_DEADLINE_MS);
        expiresAt = end;
      } else if (now >= new Date((start || end).getTime() + NOTICE_REMINDER_OPENING_MS) &&
          now < new Date(end.getTime() - NOTICE_REMINDER_DEADLINE_MS) &&
          end.getTime() - now.getTime() <= NOTICE_REMINDER_ACTIVE_HORIZON_MS) {
        kind = 'ongoing';
        at = end;
        displayAt = info.endRaw || info.startRaw;
        startsAt = start ? new Date(start.getTime() + NOTICE_REMINDER_OPENING_MS) : now;
        expiresAt = new Date(end.getTime() - NOTICE_REMINDER_DEADLINE_MS);
      }
    }

    if (!kind && deadlinePhase && start && now >= start &&
        now < new Date(start.getTime() + NOTICE_REMINDER_OPENING_MS) &&
        (!end || now < end)) {
      kind = 'opening';
      at = start;
      displayAt = info.startRaw || info.endRaw;
      startsAt = start;
      expiresAt = new Date(start.getTime() + NOTICE_REMINDER_OPENING_MS);
      if (end && expiresAt > end) expiresAt = end;
    }

    if (!kind && !deadlinePhase && phase !== 'announcement' && start && end &&
        now >= start && now < end) {
      kind = 'ongoing';
      severity = 'info';
      at = end;
      displayAt = info.endRaw || info.startRaw;
      startsAt = start;
      expiresAt = end;
    }

    if (!kind && !deadlinePhase && phase !== 'announcement') {
      var anchor = start || end;
      if (anchor && now >= new Date(anchor.getTime() - NOTICE_REMINDER_UPCOMING_MS) &&
          now < anchor) {
        kind = 'competition-upcoming';
        severity = 'attention';
        at = anchor;
        displayAt = info.startRaw || info.endRaw;
        startsAt = new Date(anchor.getTime() - NOTICE_REMINDER_UPCOMING_MS);
        expiresAt = anchor;
      }
    }

    if (!kind || !at || !expiresAt || now >= expiresAt) return null;
    var action = reminderPhaseName(phase);
    var statusLabel = reminderStatusText(kind, phase);
    var title = reminderTrackName(entry) + statusLabel;
    var link = reminderLink(event, entry.schedule || {});
    return {
      id: identity.entryKey + '|' + phase + '|' + sourceKey + '|' + kind,
      kind: kind,
      severity: severity,
      title: title,
      statusLabel: statusLabel,
      phase: phase,
      phaseLabel: action,
      contestName: String(entry.contest && entry.contest.name || entry.parentName || '').trim(),
      trackName: reminderTrackName(entry),
      at: at.toISOString(),
      atMs: at.getTime(),
      displayAt: displayAt,
      startsAt: startsAt.toISOString(),
      expiresAt: expiresAt.toISOString(),
      noticeHref: link.noticeHref,
      noticeId: link.noticeId,
      stageId: link.stageId,
      specificity: specificity,
      phasePriority: phase === 'national' ? 2 : (phase === 'competition' ? 1 : 0),
      entry: entry
    };
  }

  function reminderCandidatesForEntry(entry, index, now) {
    var schedule = entry && entry.schedule && typeof entry.schedule === 'object'
      ? entry.schedule
      : {};
    if (!entry || entry.placeholder === true || effectiveOverride(entry, schedule)) return [];
    var identity = noticeIdentity(entry, index);
    var phaseSeen = {};
    var reminders = [];
    var events = Array.isArray(schedule.events) ? schedule.events : [];
    events.forEach(function (event, eventIndex) {
      if (!event || typeof event !== 'object') return;
      var phase = noticePhaseForEvent(event);
      phaseSeen[phase] = true;
      var reminder = reminderForEvent(
        entry,
        identity,
        event,
        phase,
        'event:' + eventIndex,
        now
      );
      if (reminder) reminders.push(reminder);
    });
    noticeFieldEvents(schedule).forEach(function (item) {
      var phase = noticePhaseForEvent(item.event);
      if (phaseSeen[phase]) return;
      var reminder = reminderForEvent(
        entry,
        identity,
        item.event,
        phase,
        item.key,
        now
      );
      if (reminder) reminders.push(reminder);
    });
    return reminders;
  }

  function sortReminders(left, right) {
    var rank = { urgent: 0, attention: 1, info: 2 };
    var leftRank = rank[left.severity] == null ? 3 : rank[left.severity];
    var rightRank = rank[right.severity] == null ? 3 : rank[right.severity];
    if (leftRank !== rightRank) return leftRank - rightRank;
    if (left.atMs !== right.atMs) return left.atMs - right.atMs;
    return String(left.id).localeCompare(String(right.id), 'zh-CN');
  }

  function reminderPhaseFamily(phase) {
    return phase === 'national' ? 'competition' : String(phase || '');
  }

  function reminderBaseKey(reminder) {
    var entry = reminder && reminder.entry || {};
    var contestId = String(entry.contest && entry.contest.id || '');
    var trackId = String(entry.track && entry.track.id || '');
    var displayDate = String(reminder.displayAt || reminder.at || '').slice(0, 10);
    return [contestId, trackId, reminderPhaseFamily(reminder.phase), displayDate].join('|');
  }

  function reminderPairKey(reminder) {
    var entry = reminder && reminder.entry || {};
    var contestId = String(entry.contest && entry.contest.id || '');
    var trackId = String(entry.track && entry.track.id || '');
    return [contestId, trackId, reminderPhaseFamily(reminder.phase)].join('|');
  }

  function scheduleCandidateReminder(candidate, now) {
    var state = candidate && candidate.state || {};
    var phase = candidate && candidate.phase || state.phase || 'announcement';
    if (!candidate || !state.nextAt || state.ended ||
        phase === 'announcement' || phase === 'finished') return null;
    var at = state.nextAt instanceof Date ? state.nextAt : new Date(state.nextAt);
    if (!isValidDate(at) || at.getTime() < now.getTime()) return null;
    var entry = candidate.entry || {};
    var phaseLabel = reminderPhaseName(phase);
    var statusLabel = String(state.label || phaseLabel).trim();
    if (state.key === 'competing' || /比赛进行中/.test(statusLabel)) statusLabel = '比赛中';
    else if (state.key === 'registering') statusLabel = '报名中';
    else if (state.key === 'submitting') statusLabel = '提交中';
    else if (state.key === 'announcement' && !/公示/.test(statusLabel)) statusLabel = '公示中';
    var title = reminderTrackName(entry) + (statusLabel || phaseLabel);
    return {
      id: String(candidate.key || candidate.candidateKey || '') + '|schedule',
      kind: /比赛进行中|报名中|提交中/.test(statusLabel) ? 'ongoing' : 'scheduled',
      severity: state.urgent ? 'attention' : 'info',
      title: title,
      statusLabel: statusLabel,
      phase: phase,
      phaseLabel: phaseLabel,
      contestName: String(entry.contest && entry.contest.name || entry.parentName || ''),
      trackName: reminderTrackName(entry),
      at: at.toISOString(),
      atMs: at.getTime(),
      displayAt: state.nextValue || state.nextAt.toISOString(),
      startsAt: now.toISOString(),
      expiresAt: at.toISOString(),
      noticeHref: candidate.noticeHref || state.noticeHref || '',
      noticeId: candidate.noticeId || state.noticeId || '',
      stageId: candidate.stageId || state.stageId || '',
      specificity: 1,
      phasePriority: phase === 'national' ? 2 : (phase === 'competition' ? 1 : 0),
      entry: entry
    };
  }

  function noticeReminderFeed(contests, nowValue, limit) {
    var now = coerceNow(nowValue);
    var reminders = [];
    flatten(contests).forEach(function (entry, index) {
      reminders = reminders.concat(reminderCandidatesForEntry(entry, index, now));
    });
    var coveredPairs = {};
    reminders.forEach(function (reminder) {
      coveredPairs[reminderPairKey(reminder)] = true;
    });
    var recent = recentNoticeEntries(contests, now, Number.MAX_SAFE_INTEGER);
    (recent.all || []).forEach(function (candidate) {
      var reminder = scheduleCandidateReminder(candidate, now);
      if (reminder && !coveredPairs[reminderPairKey(reminder)]) reminders.push(reminder);
    });
    var deduped = {};
    reminders.forEach(function (reminder) {
      var key = reminderBaseKey(reminder);
      var current = deduped[key];
      if (!current || reminder.specificity > current.specificity ||
          (reminder.specificity === current.specificity &&
            reminder.phasePriority > current.phasePriority) ||
          (reminder.specificity === current.specificity &&
            reminder.phasePriority === current.phasePriority &&
            sortReminders(reminder, current) < 0)) {
        deduped[key] = reminder;
      }
    });
    reminders = Object.keys(deduped).map(function (key) {
      return deduped[key];
    });
    reminders.sort(sortReminders);
    var normalizedLimit = normalizeNoticeLimit(limit);
    var extended = reminders.filter(function (reminder) {
      var delta = Number(reminder.atMs) - now.getTime();
      return reminder.kind !== 'ongoing' && reminder.kind !== 'opening' &&
        reminder.kind !== 'deadline-soon' && reminder.kind !== 'deadline-urgent' &&
        delta > NOTICE_REMINDER_UPCOMING_MS &&
        delta <= NOTICE_REGULAR_WINDOW_MS;
    });
    var extendedKeys = {};
    extended.forEach(function (reminder) {
      extendedKeys[reminderBaseKey(reminder)] = true;
    });
    var immediate = reminders.filter(function (reminder) {
      return !extendedKeys[reminderBaseKey(reminder)];
    });
    return {
      visible: immediate.slice(0, normalizedLimit),
      immediate: immediate,
      extended: extended,
      all: reminders
    };
  }

  function flatten(contests) {
    var list = Array.isArray(contests) ? contests : [];
    var entries = [];

    list.forEach(function (contest, contestIndex) {
      if (!contest || typeof contest !== 'object') return;
      if (!Array.isArray(contest.tracks)) {
        entries.push(contest);
        return;
      }

      var parentSchedule = contest.schedule && typeof contest.schedule === 'object'
        ? contest.schedule
        : {};
      var parentOverride = normalizeOverride(contest, parentSchedule);

      contest.tracks.forEach(function (track, trackIndex) {
        if (!track || typeof track !== 'object') return;
        var trackSchedule = track.schedule && typeof track.schedule === 'object'
          ? Object.assign({}, track.schedule)
          : {};
        var trackId = track.id ? String(track.id) : '';

        entries.push({
          id: (contest.id || ('contest-' + (contestIndex + 1))) + ':' +
            (trackId || ('track-' + (trackIndex + 1))),
          parentId: contest.id || '',
          parentName: contest.name || '',
          contest: contest,
          track: track,
          trackId: trackId,
          name: track.name || '',
          displayName: [contest.name || '', track.name || ''].filter(Boolean).join(' · '),
          task: track.task || '',
          domain: track.domain || contest.domain || '',
          entry: track.entry && typeof track.entry === 'object' ? track.entry : contest.entry,
          source: track.source && typeof track.source === 'object' ? track.source : contest.source,
          modules: Array.isArray(track.modules) ? track.modules : [],
          schedule: trackSchedule,
          override: normalizeOverrideValue(track.override),
          parentOverride: parentOverride,
          placeholder: track.placeholder === true
        });
      });
    });

    return entries;
  }

  function notificationEntries(contests, nowValue) {
    var now = coerceNow(nowValue);
    return flatten(contests).map(function (contest, index) {
      var state = getState(contest, now);
      var rank = 0;
      if (contest && contest.placeholder === true) rank = 3;
      else if (state.ended) rank = 2;
      else if (!state.nextAt) rank = 1;
      return { contest: contest, state: state, index: index, rank: rank };
    }).sort(function (left, right) {
      if (left.rank !== right.rank) return left.rank - right.rank;
      if (left.state.nextAt && right.state.nextAt) {
        return left.state.nextAt.getTime() - right.state.nextAt.getTime() || left.index - right.index;
      }
      return left.index - right.index;
    }).map(function (entry) {
      return {
        contest: entry.contest,
        state: entry.state,
        nextAt: entry.state.nextAt,
        nextLabel: entry.state.nextLabel || '',
        nextField: entry.state.nextField || ''
      };
    });
  }

  function sortContests(contests, nowValue) {
    var now = coerceNow(nowValue);
    var list = Array.isArray(contests) ? contests.slice() : [];
    return list.map(function (contest, index) {
      var state = getState(contest, now);
      var rank = 0;
      if (contest && contest.placeholder === true) rank = 3;
      else if (state.ended) rank = 2;
      else if (!state.nextAt) rank = 1;
      return { contest: contest, state: state, index: index, rank: rank };
    }).sort(function (left, right) {
      if (left.rank !== right.rank) return left.rank - right.rank;
      if (left.state.nextAt && right.state.nextAt) {
        return left.state.nextAt.getTime() - right.state.nextAt.getTime() || left.index - right.index;
      }
      return left.index - right.index;
    }).map(function (entry) {
      return entry.contest;
    });
  }

  var api = {
    getState: getState,
    sortContests: sortContests,
    formatDate: formatDate,
    flatten: flatten,
    notificationEntries: notificationEntries,
    recentNoticeEntries: recentNoticeEntries,
    noticeReminderFeed: noticeReminderFeed
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.ContestSchedule = api;
})();
