/* Public notice rendering, history filters, routing, and boundary refresh. */
(function () {
    'use strict';

    var API = window.ContestSchedule || null;
    var MINUTE = 60000;
    var initialTrackHash = window.location && window.location.hash || '';
    var initialTrackHashHandled = !initialTrackHash;
    var lastNextAction = null;
    var stateTones = {
        open: 'open',
        active: 'active',
        accent: 'open',
        urgent: 'urgent',
        neutral: 'upcoming',
        muted: 'ended',
        registering: 'open',
        submissionUpcoming: 'upcoming',
        submissionClosed: 'done',
        submitting: 'open',
        submission: 'open',
        competing: 'active',
        examday: 'urgent',
        pending: 'upcoming',
        preparation: 'upcoming',
        preparing: 'upcoming',
        registration: 'open',
        exam: 'upcoming',
        qualification: 'upcoming',
        announcement: 'upcoming',
        award: 'upcoming',
        milestone: 'upcoming',
        upcoming: 'upcoming',
        closed: 'done',
        ended: 'ended',
        done: 'done',
        placeholder: 'done',
        unknown: 'done'
    };


    function escapeHtml(value) {
        return String(value == null ? '' : value).replace(/[&<>"']/g, function (char) {
            return {
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                '"': '&quot;',
                "'": '&#39;'
            }[char];
        });
    }

    function setHtmlIfChanged(target, markup) {
        if (!target || target.innerHTML === markup) return;

        var activeElement = document.activeElement;
        var focusKey = '';
        if (activeElement && target.contains(activeElement)) {
            try {
                var focusNode = activeElement.closest
                    ? activeElement.closest('[data-focus-key]')
                    : (activeElement.getAttribute &&
                        activeElement.getAttribute('data-focus-key')
                        ? activeElement
                        : null);
                focusKey = focusNode ? focusNode.getAttribute('data-focus-key') || '' : '';
            } catch (error) {
                focusKey = '';
            }
        }

        var openDetails = [];
        try {
            target.querySelectorAll('details[data-state-key][open]').forEach(function (node) {
                var key = node.getAttribute('data-state-key');
                if (key) openDetails.push(key);
            });
        } catch (error) {
            openDetails = [];
        }

        target.innerHTML = markup;

        openDetails.forEach(function (key) {
            target.querySelectorAll('details[data-state-key]').forEach(function (node) {
                if (node.getAttribute('data-state-key') === key) node.open = true;
            });
        });

        if (!focusKey) return;
        var focusTarget = null;
        target.querySelectorAll('[data-focus-key]').forEach(function (node) {
            if (!focusTarget && node.getAttribute('data-focus-key') === focusKey) {
                focusTarget = node;
            }
        });
        if (focusTarget && typeof focusTarget.focus === 'function') {
            focusTarget.focus({ preventScroll: true });
        }
    }

    function noticeKeyInMarkup(key, markup) {
        return !!key && markup.indexOf('data-notice-key="' + escapeHtml(key) + '"') >= 0;
    }

    function setNoticeHtmlIfChanged(target, markup) {
        if (!target || target.innerHTML === markup) return;
        var activeElement = document.activeElement;
        if (activeElement && target.contains(activeElement)) {
            var noticeNode = activeElement.closest
                ? activeElement.closest('[data-notice-key]')
                : (activeElement.getAttribute && activeElement.getAttribute('data-notice-key')
                    ? activeElement
                    : null);
            var noticeKey = noticeNode ? noticeNode.getAttribute('data-notice-key') || '' : '';
            if (noticeKey && !noticeKeyInMarkup(noticeKey, markup)) {
                target.setAttribute('data-notice-deferred', 'true');
                return;
            }
        }
        if (target.removeAttribute) target.removeAttribute('data-notice-deferred');
        setHtmlIfChanged(target, markup);
    }

    function setTextIfChanged(target, text) {
        if (target && target.textContent !== text) target.textContent = text;
    }

    function safeHref(value) {
        var href = String(value || '').trim();
        if (!href) return '';
        var data = window.NoticesData;
        if (data && typeof data.safeHref === 'function') {
            try {
                return data.safeHref(href);
            } catch (error) {
                return '';
            }
        }
        if (/^(?:javascript|data|vbscript|file|blob):/i.test(href) ||
            /^[\\/]{2}/.test(href) || href.indexOf('\\') >= 0) return '';
        if (/^(?:https?:|#)/i.test(href)) return href;
        return /^[a-z][a-z0-9+.-]*:/i.test(href) ? '' : href;
    }

    function dateValue(value) {
        if (value == null || value === '') return null;
        var date = value instanceof Date ? value : new Date(value);
        return Number.isNaN(date.getTime()) ? null : date;
    }

    function formatDate(value) {
        if (API && typeof API.formatDate === 'function') {
            try {
                return API.formatDate(value);
            } catch (error) {
                /* Fall back to the local formatter below. */
            }
        }
        var date = dateValue(value);
        if (!date) return '时间待补充';
        var hasTime = typeof value === 'string' && /T|\d{2}:\d{2}/.test(value);
        try {
            return new Intl.DateTimeFormat('zh-CN', {
                timeZone: 'Asia/Shanghai',
                year: 'numeric',
                month: '2-digit',
                day: '2-digit',
                hour: hasTime ? '2-digit' : undefined,
                minute: hasTime ? '2-digit' : undefined,
                hour12: false
            }).format(date).replace(/\//g, '.');
        } catch (error) {
            return hasTime ? date.toLocaleString('zh-CN') : date.toLocaleDateString('zh-CN');
        }
    }


    function fallbackState(contest) {
        return {
            key: contest && contest.placeholder ? 'placeholder' : 'unknown',
            label: contest && contest.placeholder ? '赛程待公布' : '时间待补充',
            tone: 'done',
            detail: contest && contest.placeholder
                ? '该赛事尚未开放入口，赛程以主办方后续通知为准。'
                : '尚未录入已核实的赛道时间，请以来源通知为准。',
            nextAt: null,
            ended: !!(contest && contest.placeholder)
        };
    }

    function getState(contest, now) {
        var current = now instanceof Date ? now : new Date();
        if (API && typeof API.getState === 'function') {
            try {
                var state = API.getState(contest, current);
                if (state && typeof state === 'object') {
                    return {
                        key: state.key || 'unknown',
                        label: state.label || '时间待补充',
                        tone: stateTones[state.tone] || stateTones[state.key] || state.tone || 'done',
                        detail: state.detail || '',
                        nextAt: state.nextAt || null,
                        nextLabel: state.nextLabel || '',
                        nextField: state.nextField || '',
                        nextValue: state.nextValue || '',
                        nextText: state.nextText || '',
                        awaiting: !!state.awaiting,
                        ended: !!state.ended
                    };
                }
            } catch (error) {
                /* Use the deterministic local fallback. */
            }
        }
        return fallbackState(contest);
    }

    function formatDate(value) {
        if (!value) return '';
        if (API && typeof API.formatDate === 'function') {
            try {
                return API.formatDate(value);
            } catch (error) {
                /* Use the local formatter below. */
            }
        }
        var date = new Date(value);
        if (Number.isNaN(date.getTime())) return String(value);
        return new Intl.DateTimeFormat('zh-CN', {
            timeZone: 'Asia/Shanghai',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit'
        }).format(date).replace(/\//g, '.');
    }

    function formatDateTime(value) {
        var date = dateValue(value);
        if (!date) return '';
        try {
            return new Intl.DateTimeFormat('zh-CN', {
                timeZone: 'Asia/Shanghai',
                year: 'numeric',
                month: '2-digit',
                day: '2-digit',
                hour: '2-digit',
                minute: '2-digit',
                hour12: false
            }).format(date).replace(/\//g, '.');
        } catch (error) {
            return formatDate(value);
        }
    }

    function noticeMetadataDate(notice) {
        if (!notice || typeof notice !== 'object') return '';
        return notice.updatedAt || notice.recordedAt || notice.archivedAt ||
            notice.publishedAt || '';
    }

    function noticeMetadataTime(notice) {
        var date = dateValue(noticeMetadataDate(notice));
        return date ? date.getTime() : 0;
    }

    function noticeStatusText(status) {
        var labels = {
            active: '已确认',
            'needs-review': '待审核',
            withdrawn: '已撤回',
            resolved: '已关联',
            'pending-review': '待确认'
        };
        return labels[String(status || '')] || '状态待确认';
    }

    function noticeStatusTone(status) {
        if (status === 'active') return 'open';
        if (status === 'needs-review') return 'urgent';
        if (status === 'withdrawn') return 'ended';
        return 'upcoming';
    }

    function sortContests(contests, now) {
        var source = Array.isArray(contests) ? contests.slice() : [];
        if (API && typeof API.sortContests === 'function') {
            try {
                var sorted = API.sortContests(source, now);
                if (Array.isArray(sorted)) return sorted;
            } catch (error) {
                /* Use the deterministic local ordering below. */
            }
        }
        return source.sort(function (left, right) {
            return Number(!!(left && left.placeholder)) - Number(!!(right && right.placeholder));
        });
    }

    function sourceHtml(source) {
        if (!source || !source.label) return '来源待补充';
        var href = safeHref(source.href);
        if (!href) return escapeHtml(source.label);
        return '<a href="' + escapeHtml(href) + '" target="_blank" rel="noopener noreferrer">' +
            escapeHtml(source.label) + '</a>';
    }

    function trackName(track) {
        if (!track) return '';
        return String(track.name || track.label || track.title || '').trim();
    }

    function trackDisplayName(track, index) {
        return trackName(track) || ('赛道 ' + (Number(index) + 1));
    }

    function taskLabel(task) {
        if (!task) return '';
        if (typeof task === 'string') return task;
        if (typeof task !== 'object') return '';
        return String(task.label || task.title || task.name || task.note || '').trim();
    }

    function entryHref(entry) {
        return safeHref(
            entry && entry.entry && entry.entry.href ||
            entry && entry.track && entry.track.entry && entry.track.entry.href ||
            entry && entry.contest && entry.contest.entry && entry.contest.entry.href
        );
    }

    function displayName(entry) {
        if (!entry) return '未命名赛事';
        if (entry.displayName) return entry.displayName;
        var contest = entry.contest || {};
        var track = entry.track;
        var name = contest.name || entry.name || '未命名赛事';
        var sub = trackName(track);
        return sub ? name + ' · ' + sub : name;
    }

    function normalizeEntry(raw, fallbackContest, fallbackTrack) {
        var item = raw && typeof raw === 'object' ? raw : {};
        var plainContest = !fallbackContest && !fallbackTrack && !item.contest && !item.track;
        var contest = item.contest || item.parent || fallbackContest || (plainContest ? item : {});
        var track = item.track || fallbackTrack || null;
        var schedule = item.schedule || (track && track.schedule) ||
            (!track ? contest.schedule : {}) || {};
        var source = item.source || (track && track.source) || contest.source || null;
        var modules = item.modules || (track && track.modules) || [];
        var entry = item.entry || (track && track.entry) || contest.entry || null;
        return {
            id: item.id || ((contest.id || 'contest') + (track ? ':' + (track.id || trackName(track)) : '')),
            contest: contest,
            track: track,
            schedule: schedule && typeof schedule === 'object' ? schedule : {},
            source: source,
            modules: Array.isArray(modules) ? modules : [],
            entry: entry,
            task: item.task || (track && track.task) || null,
            override: item.override != null ? item.override : ((track && track.override) || contest.override || ''),
            parentOverride: item.parentOverride != null
                ? item.parentOverride
                : (contest.parentOverride || ''),
            placeholder: item.placeholder === true || contest.placeholder === true ||
                !!(track && track.placeholder),
            displayName: displayName({ contest: contest, track: track, displayName: item.displayName })
        };
    }

    function localFlatten(contests) {
        var list = Array.isArray(contests) ? contests : [];
        var flattened = [];
        list.forEach(function (contest) {
            if (!contest || typeof contest !== 'object') return;
            if (Array.isArray(contest.tracks) && contest.tracks.length) {
                contest.tracks.forEach(function (track) {
                    flattened.push(normalizeEntry({}, contest, track));
                });
                return;
            }
            flattened.push(normalizeEntry({}, contest, null));
        });
        return flattened;
    }

    function flattenContests(contests, now) {
        var apiFlatten = API && API.flatten;
        if (typeof apiFlatten === 'function') {
            try {
                var result = apiFlatten(contests, now);
                if (Array.isArray(result)) {
                    return result.map(function (item) {
                        return normalizeEntry(item, item && item.contest, item && item.track);
                    });
                }
            } catch (error) {
                /* Fall back to the published track shape. */
            }
        }
        return localFlatten(contests);
    }

    function isPureDate(value) {
        return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.trim());
    }

    function nextScheduleNode(entry, state) {
        if (!state || !state.nextAt) return null;
        var schedule = entry && entry.schedule ? entry.schedule : {};
        if (state.nextValue) {
            return {
                value: state.nextValue,
                label: state.nextLabel || '下一节点'
            };
        }
        if (state.nextText) {
            return {
                text: state.nextText,
                label: state.nextLabel || '下一节点'
            };
        }
        if (state.nextField && schedule[state.nextField]) {
            return {
                value: schedule[state.nextField],
                label: state.nextLabel || '下一节点'
            };
        }

        var key = String(state.key || '');
        var value;
        if (/submission|submit/.test(key)) {
            value = schedule.submissionEnd || schedule.submissionStart;
            if (value) return { value: value, label: '任务截止' };
        }
        if (/register/.test(key)) {
            value = schedule.registrationEnd || schedule.registrationStart;
            if (value) return { value: value, label: /start/.test(key) ? '报名开始' : '报名截止' };
        }
        if (/exam|compet|prepar/.test(key)) {
            value = schedule.examStart || schedule.examDate || schedule.examEnd;
            if (value) return { value: value, label: isPureDate(schedule.examStart) ? '比赛日' : '比赛开始' };
        }
        return null;
    }

    function formatNodeRange(start, end) {
        var startText = formatDate(start);
        var endText = formatDate(end);
        if (!startText) return endText;
        if (!endText) return startText;
        if (String(start).slice(0, 10) === String(end).slice(0, 10)) {
            var endTime = String(end).match(/T(\d{2}:\d{2})/);
            return startText + (endTime ? '—' + endTime[1] : '');
        }
        return startText + ' 至 ' + endText;
    }

    function scheduleSummary(entry) {
        var schedule = entry && entry.schedule ? entry.schedule : {};
        var events = Array.isArray(schedule.events) ? schedule.events : [];
        if (!events.length) return '';
        return events.map(function (event) {
            if (!event || typeof event !== 'object') return '';
            var label = String(event.label || '赛事节点').trim();
            var start = event.start || event.at || event.date || '';
            var end = event.end || '';
            if (start && end) {
                return label + '：' + formatNodeRange(start, end);
            }
            if (start) return label + '：' + formatDate(start);
            if (event.text) return label + '：' + event.text;
            return '';
        }).filter(Boolean).join('；');
    }

    function groupEntries(entries) {
        var groups = [];
        var index = {};
        entries.forEach(function (entry) {
            var contest = entry.contest || {};
            var key = contest.id || contest.name || entry.id;
            if (!index[key]) {
                index[key] = { contest: contest, entries: [] };
                groups.push(index[key]);
            }
            index[key].entries.push(entry);
        });
        return groups;
    }

    function verifiedText(entry) {
        var verifiedAt = entry && entry.schedule && entry.schedule.verifiedAt;
        return verifiedAt
            ? '原资料整理于 ' + formatDate(verifiedAt) + '，非实时核验。'
            : '原资料整理日期待补充，非实时核验。';
    }

    function detailWithoutRepeatedDate(detail, node, item) {
        var text = String(detail || '').trim();
        if (!text || !node || !item || item.aggregate || item.override || item.unscheduled) return text;
        var dateText = formatDate(node.value);
        var index = dateText ? text.indexOf(dateText) : -1;
        if (index < 0) return text;
        var tail = text.slice(index + dateText.length)
            .replace(/^[。；;，,\s]*(?:截止|开始|结束)?[。；;，,\s]*/, '')
            .trim();
        if (!tail) return text;
        return '具体安排以来源通知为准。' + tail;
    }

    function getScheduleApi() {
        return window.ContestSchedule || API || null;
    }

    function hrefKey(value) {
        var href = safeHref(value);
        if (!href) return '';
        try {
            var base = document.baseURI || (window.location && window.location.href) || 'http://localhost/';
            return new URL(href, base).href;
        } catch (error) {
            return href;
        }
    }

    function explicitLink(value) {
        if (!value || typeof value !== 'object') return null;
        var href = safeHref(value.href);
        if (!href) return null;
        return {
            href: href,
            label: String(value.label || '').trim()
        };
    }

    function primaryAction(entry) {
        var track = entry && entry.track || {};
        var contest = entry && entry.contest || {};
        var practice = explicitLink(track.practice) || explicitLink(contest.practice);
        if (practice) {
            return {
                kind: 'practice',
                href: practice.href,
                label: '进入题库'
            };
        }
        var detail = explicitLink(track.detail) || explicitLink(contest.detail);
        if (detail) {
            return {
                kind: 'detail',
                href: detail.href,
                label: '查看赛道详情'
            };
        }
        return null;
    }

    function trackAnchorId(entry) {
        var track = entry && entry.track || {};
        var detail = explicitLink(track.detail) ||
            explicitLink(entry && entry.contest && entry.contest.detail);
        if (detail) {
            try {
                var current = new URL(
                    window.location && window.location.href || document.baseURI || 'http://localhost/'
                );
                var target = new URL(detail.href, current.href);
                if (target.pathname === current.pathname && target.hash) {
                    return decodeURIComponent(target.hash.slice(1));
                }
            } catch (error) {
                /* Fall back to the stable track id below. */
            }
        }
        var id = typeof track.id === 'string' ? track.id.trim() : '';
        return id;
    }

    function locateInitialTrackHash() {
        if (initialTrackHashHandled || !document.getElementById) return false;
        var id;
        try {
            id = decodeURIComponent(initialTrackHash.slice(1));
        } catch (error) {
            initialTrackHashHandled = true;
            return false;
        }
        var target = id ? document.getElementById(id) : null;
        if (!target) return false;
        initialTrackHashHandled = true;
        if (!target.hasAttribute('data-track-anchor')) return false;
        if (typeof target.closest === 'function') {
            var panel = target.closest('details');
            while (panel) {
                panel.open = true;
                panel = typeof panel.parentElement !== 'undefined'
                    ? panel.parentElement && panel.parentElement.closest('details')
                    : null;
            }
        }
        if (typeof target.scrollIntoView === 'function') {
            target.scrollIntoView({ block: 'start' });
        }
        return true;
    }

    function normalizeNoticeState(state) {
        var current = state && typeof state === 'object' ? state : {};
        return {
            key: current.key || 'unknown',
            label: current.label || '时间待补充',
            tone: stateTones[current.tone] || stateTones[current.key] || current.tone || 'done',
            detail: current.detail || '',
            nextAt: current.nextAt || null,
            nextLabel: current.nextLabel || '',
            nextField: current.nextField || '',
            nextValue: current.nextValue || '',
            nextText: current.nextText || '',
            phase: current.phase || '',
            noticeKey: current.noticeKey || '',
            awaiting: !!current.awaiting,
            ended: !!current.ended
        };
    }

    function normalizeNoticeItem(item) {
        var raw = item && typeof item === 'object' ? item : {};
        var rawEntry = raw.entry && typeof raw.entry === 'object' ? raw.entry : {};
        var entry = normalizeEntry(rawEntry, rawEntry.contest, rawEntry.track);
        var state = normalizeNoticeState(raw.state);
        return {
            entry: entry,
            state: state,
            phase: String(raw.phase || state.phase || ''),
            key: String(
                raw.key || raw.candidateKey || raw.noticeKey ||
                rawEntry.noticeKey || state.noticeKey || ''
            ),
            noticeHref: String(
                raw.noticeHref || raw.state && raw.state.noticeHref ||
                rawEntry.schedule && rawEntry.schedule.noticeHref || ''
            ),
            noticeId: String(raw.noticeId || raw.state && raw.state.noticeId || ''),
            stageId: String(raw.stageId || raw.state && raw.state.stageId || '')
        };
    }

    function noticesData() {
        return window.NoticesData || null;
    }

    function resolveSiteHref(value) {
        var href = safeHref(value);
        var data = noticesData();
        if (!href || !data || typeof data.resolveHref !== 'function') return href;
        try {
            return data.resolveHref(href);
        } catch (error) {
            return href;
        }
    }

    function noticeMetadata(item) {
        var data = noticesData();
        if (!data || typeof data.noticeById !== 'function') return null;
        var notice = item.noticeId && data.noticeById(item.noticeId);
        if (notice) return notice;
        if (!item.noticeHref) return null;
        try {
            var parsed = new URL(item.noticeHref, document.baseURI);
            var id = parsed.searchParams.get('id');
            return id ? data.noticeById(id) : null;
        } catch (error) {
            return null;
        }
    }

    function noticeHrefForItem(item) {
        var current = item || {};
        if (current.noticeHref) return current.noticeHref;
        var match = noticeEventForState(current, current.state);
        if (match && match.event && match.event.noticeHref) {
            return match.event.noticeHref;
        }
        var schedule = current.entry && current.entry.schedule;
        return schedule && schedule.noticeHref || '';
    }

    function recentNoticeEntries(contests, now, limit) {
        var schedule = getScheduleApi();
        if (!schedule || typeof schedule.recentNoticeEntries !== 'function') return null;
        try {
            var result = schedule.recentNoticeEntries(contests, now, limit);
            if (!result || !Array.isArray(result.visible)) return null;
            return {
                visible: result.visible.slice(0, limit),
                all: Array.isArray(result.all) ? result.all.slice() : result.visible.slice(),
                immediate: Array.isArray(result.immediate) ? result.immediate.slice() : null,
                extended: Array.isArray(result.extended) ? result.extended.slice() : []
            };
        } catch (error) {
            return null;
        }
    }

    function legacyReminder(item) {
        var normalized = normalizeNoticeItem(item);
        var entry = normalized.entry || {};
        var state = normalized.state || {};
        var phase = normalized.phase || state.phase || 'announcement';
        var kind = phase === 'registration' || phase === 'submission'
            ? (/中|开始/.test(state.label || '') ? 'ongoing' : 'deadline-soon')
            : 'competition-upcoming';
        var track = entry.track || {};
        var contest = entry.contest || {};
        var title = displayName(entry) || state.label || '赛事提醒';
        return {
            id: normalized.key || String(title + ':' + phase),
            kind: kind,
            severity: state.urgent ? 'urgent' : 'info',
            title: title,
            phase: phase,
            phaseLabel: noticePhaseLabel(phase),
            contestName: contest.name || '',
            trackName: track.name || '',
            at: state.nextAt || state.nextValue || '',
            displayAt: state.nextValue || state.nextAt || '',
            noticeHref: normalized.noticeHref,
            noticeId: normalized.noticeId,
            stageId: normalized.stageId
        };
    }

    function noticeReminderEntries(contests, now, limit) {
        var schedule = getScheduleApi();
        if (schedule && typeof schedule.noticeReminderFeed === 'function') {
            try {
                var result = schedule.noticeReminderFeed(contests, now, limit);
                if (result && Array.isArray(result.visible)) {
                    return {
                        visible: result.visible.slice(0, limit),
                        all: Array.isArray(result.all) ? result.all.slice() : result.visible.slice(),
                        immediate: Array.isArray(result.immediate) ? result.immediate.slice() : null,
                        extended: Array.isArray(result.extended) ? result.extended.slice() : []
                    };
                }
            } catch (error) {
                /* Fall back to the legacy feed while older assets are cached. */
            }
        }
        var legacy = recentNoticeEntries(contests, now, limit);
        if (!legacy) return null;
        return {
            visible: legacy.visible.map(legacyReminder),
            all: legacy.all.map(legacyReminder),
            immediate: null,
            extended: []
        };
    }

    function noticePhaseLabel(phase) {
        var labels = {
            registration: '报名节点',
            submission: '提交节点',
            competition: '比赛安排',
            national: '全国总决赛',
            announcement: '结果与公示',
            urgent: '紧急节点'
        };
        return labels[String(phase || '')] || '当前节点';
    }

    function noticeDateLabel(state, phase) {
        var label = String(state.nextLabel || '').trim();
        if ((phase === 'competition' || phase === 'national') &&
            typeof state.nextValue === 'string' &&
            /^\d{4}-\d{2}-\d{2}$/.test(state.nextValue.trim())) {
            return '比赛日期';
        }
        return label || noticePhaseLabel(phase);
    }

    function noticePendingLabel(state) {
        return state.awaiting ? '等待官方公布' : '时间待定';
    }

    function rawDateText(value) {
        if (value instanceof Date) return {
            text: formatDate(value),
            datetime: value.toISOString()
        };
        if (typeof value === 'number') {
            var date = dateValue(value);
            return date ? { text: formatDate(date), datetime: date.toISOString() } : null;
        }
        if (typeof value !== 'string') return null;
        var raw = value.trim();
        if (!raw) return null;
        if (/^\d{4}-\d{2}-\d{2}(?:[T\s].*)?$/.test(raw)) {
            var parsed = dateValue(raw);
            if (parsed) {
                return {
                    text: formatDate(raw),
                    datetime: raw
                };
            }
        }
        return { text: raw, datetime: '' };
    }

    function eventRawValues(event) {
        if (!event || typeof event !== 'object') return [];
        return [event.start, event.end, event.at, event.date, event.text]
            .filter(function (value) { return value != null && value !== ''; });
    }

    function noticeScheduleDisplay(item, state) {
        var entry = item && item.entry || {};
        var schedule = entry.schedule && typeof entry.schedule === 'object' ? entry.schedule : {};
        var nextValue = state && state.nextValue;
        var matched = noticeEventForState(item, state);
        var matchedEvent = matched && matched.event;

        var startRaw = matchedEvent && (matchedEvent.start || matchedEvent.at || matchedEvent.date);
        var endRaw = matchedEvent && matchedEvent.end;
        var textRaw = matchedEvent && matchedEvent.text;
        var phase = item && item.phase;
        if (!matchedEvent) {
            if (phase === 'registration') {
                startRaw = schedule.registrationStart;
                endRaw = schedule.registrationEnd;
            } else if (phase === 'submission') {
                startRaw = schedule.submissionStart;
                endRaw = schedule.submissionEnd;
            } else if (phase === 'competition' || phase === 'national') {
                startRaw = schedule.examStart || schedule.examDate;
                endRaw = schedule.examEnd;
            }
        }

        startRaw = startRaw || nextValue;
        var start = rawDateText(startRaw);
        var end = rawDateText(endRaw);
        var showRange = start && end && startRaw !== endRaw &&
            (nextValue == null || nextValue === '' || String(nextValue) === String(startRaw));
        if (showRange) {
            return {
                text: formatNodeRange(startRaw, endRaw),
                datetime: start.datetime || end.datetime
            };
        }
        var primaryValue = rawDateText(nextValue);
        if (primaryValue) return primaryValue;
        if (start) return start;
        var text = rawDateText(textRaw) || rawDateText(nextValue);
        return text;
    }

    function noticeEventForState(item, state) {
        var entry = item && item.entry || {};
        var schedule = entry.schedule && typeof entry.schedule === 'object' ? entry.schedule : {};
        var events = Array.isArray(schedule.events) ? schedule.events : [];
        var phase = item && item.phase;
        var nextValue = state && state.nextValue;
        var nextLabel = String(state && state.nextLabel || '');
        var ordered = events.map(function (event, index) {
            return { event: event, index: index };
        });
        return ordered.filter(function (item) {
            return nextValue != null && nextValue !== '' &&
                eventRawValues(item.event).indexOf(nextValue) >= 0 &&
                (!phase || !item.event.phase || String(item.event.phase) === String(phase));
        })[0] || ordered.filter(function (item) {
            return nextLabel && String(item.event && item.event.label || '') === nextLabel &&
                (!phase || !item.event.phase || String(item.event.phase) === String(phase));
        })[0] || ordered.filter(function (item) {
            return nextValue != null && nextValue !== '' &&
                eventRawValues(item.event).indexOf(nextValue) >= 0;
        })[0] || ordered.filter(function (item) {
            return nextLabel && String(item.event && item.event.label || '') === nextLabel;
        })[0] || null;
    }

    function noticeStableKey(item) {
        if (item.key) return item.key;
        var entry = item.entry || {};
        var state = item.state || {};
        var entryKey = String(entry.id || displayName(entry) || 'notice');
        var phaseKey = String(item.phase || state.phase || state.key || 'notice');
        var prefix = entryKey + '|' + phaseKey + '|';
        var match = noticeEventForState(item, state);
        if (match && match.event) {
            if (match.event.id != null && match.event.id !== '') {
                return prefix + 'event:' + match.event.id;
            }
            var label = String(match.event.label || state.nextLabel || '');
            if (label) {
                var sameLabel = (entry.schedule && Array.isArray(entry.schedule.events)
                    ? entry.schedule.events
                    : []).filter(function (event) {
                    return String(event && event.label || '') === label &&
                        (!item.phase || !event.phase || String(event.phase) === String(item.phase));
                }).length;
                return prefix + label + (sameLabel > 1 ? '|event-index:' + match.index : '');
            }
        }
        var labelFallback = String(state.nextLabel || '');
        if (labelFallback) return prefix + labelFallback;
        var raw = state.nextValue;
        if (raw != null && raw !== '' && typeof raw !== 'object') return prefix + String(raw);
        return prefix + 'notice';
    }

    function noticeActionMarkup(action, usedHrefs, secondary) {
        if (!action) return '';
        var href = resolveSiteHref(action.href);
        var key = hrefKey(href);
        if (!key || usedHrefs[key]) return '';
        usedHrefs[key] = true;
        return '<a class="portal-button' + (secondary ? ' secondary' : '') +
            '" data-focus-key="action:' + escapeHtml(key) + '" href="' + escapeHtml(href) + '">' +
            escapeHtml(action.label) + '</a>';
    }

    function noticeSourceMarkup(source, usedHrefs) {
        if (!source || !source.label) return '来源待补充';
        var href = resolveSiteHref(source.href);
        var key = hrefKey(href);
        if (!href || (key && usedHrefs[key])) return escapeHtml(source.label);
        return '<a data-focus-key="source:' + escapeHtml(key) + '" href="' + escapeHtml(href) +
            '" target="_blank" rel="noopener noreferrer">' + escapeHtml(source.label) + '</a>';
    }

    function noticeDateMarkup(item, state) {
        var display = noticeScheduleDisplay(item, state);
        if (!display || !display.text) {
            return '<span class="notice-unknown-date">' + escapeHtml(noticePendingLabel(state)) + '</span>';
        }
        var label = noticeDateLabel(state, item.phase);
        if (dateValue(state.nextAt) && display.datetime) {
            return '<time datetime="' + escapeHtml(display.datetime) + '">' + escapeHtml(display.text) +
                '</time><small>' + escapeHtml(label) + '</small>';
        }
        return '<span class="notice-date-text">' + escapeHtml(display.text) + '</span><small>' +
            escapeHtml(noticePendingLabel(state)) + '</small>';
    }

    function noticeItemMarkup(rawItem, scope) {
        var item = normalizeNoticeItem(rawItem);
        var entry = item.entry;
        var contest = entry.contest || {};
        var state = item.state;
        var source = entry.source || contest.source;
        var usedHrefs = {};
        var action = primaryAction(entry);
        var notice = noticeMetadata(item);
        var noticeHref = noticeHrefForItem(item) || notice && notice.noticeHref;
        var detailAction = noticeHref
            ? { kind: 'notice', href: noticeHref, label: '查看公告' }
            : null;
        var actionMarkup = noticeActionMarkup(action, usedHrefs, false) +
            noticeActionMarkup(detailAction, usedHrefs, !!action);
        var sourceMarkup = noticeSourceMarkup(source, usedHrefs);
        var detail = state.detail || notice && notice.summary || contest.summary || '赛程详情待更新。';
        var itemKey = String(scope || 'notice') + ':' + noticeStableKey(item);
        var noticeMeta = '';
        if (notice) {
            var metaParts = [];
            if (notice.publishedAt) {
                metaParts.push('<span>公告 ' + escapeHtml(formatDate(notice.publishedAt)) + '</span>');
            }
            if (notice.recordedAt) {
                metaParts.push('<span>采集 ' + escapeHtml(formatDateTime(notice.recordedAt)) + '</span>');
            }
            if (notice.updatedAt) {
                metaParts.push('<span>更新 ' + escapeHtml(formatDateTime(notice.updatedAt)) + '</span>');
            }
            noticeMeta = '<div class="notice-meta"><span class="portal-state ' +
                escapeHtml(noticeStatusTone(notice.status)) + '">' +
                escapeHtml(noticeStatusText(notice.status)) + '</span>' +
                metaParts.join('') + '</div>';
        }

        return '<article class="notice-item" data-tone="' + escapeHtml(state.tone) +
            '" data-phase="' + escapeHtml(item.phase) + '" data-notice-key="' + escapeHtml(itemKey) + '">' +
            '<div class="notice-marker"><span class="portal-state ' + escapeHtml(state.tone) + '">' +
            escapeHtml(state.label) + '</span>' + noticeDateMarkup(item, state) + '</div>' +
            '<div class="notice-copy"><div class="notice-title"><h3>' + escapeHtml(displayName(entry)) +
            '</h3><span>' + escapeHtml(contest.domain || (entry.track ? '赛道安排' : '赛事通知')) +
            '</span></div><p>' + escapeHtml(detail) + '</p>' + noticeMeta +
            '<div class="notice-actions">' + actionMarkup +
            '<span class="source-label">来源：' + sourceMarkup + '</span></div>' +
            '<details class="verify-note" data-state-key="' + escapeHtml(itemKey) + '"><summary data-focus-key="details:' +
            escapeHtml(itemKey) + '">核验说明</summary><p>' +
            escapeHtml(verifiedText(entry)) + '具体安排以来源通知为准。</p></details></div></article>';
    }

    function reminderStatusLabel(kind, phase, explicit) {
        if (explicit) return explicit;
        var competition = phase === 'competition' || phase === 'national';
        if (kind === 'ongoing') {
            if (phase === 'registration') return '报名中';
            if (phase === 'submission') return '提交中';
            if (competition) return '比赛中';
            if (phase === 'announcement') return '公示中';
        }
        if (kind === 'opening') {
            if (phase === 'registration') return '报名已开始';
            if (phase === 'submission') return '提交已开始';
            if (competition) return '比赛已开始';
        }
        return {
            opening: '已开始',
            ongoing: '进行中',
            'deadline-soon': '即将截止',
            'deadline-urgent': '24 小时内截止',
            'competition-upcoming': '即将开始'
        }[String(kind || '')] || '提醒';
    }

    function reminderStatusTone(severity) {
        if (severity === 'urgent') return 'urgent';
        if (severity === 'attention') return 'upcoming';
        return 'open';
    }

    function reminderItemMarkup(reminder, scope) {
        var contestName = String(reminder && reminder.contestName || '').trim();
        var title = String(reminder && reminder.title || '赛事提醒').trim();
        var fullTitle = contestName && contestName !== title
            ? contestName + ' · ' + title
            : title;
        var href = resolveSiteHref(reminder && reminder.noticeHref);
        if (!href && noticesData() && typeof noticesData().detailHref === 'function') {
            href = noticesData().detailHref(
                reminder && reminder.noticeId,
                reminder && reminder.stageId
            );
        }
        var date = rawDateText(reminder && (reminder.displayAt || reminder.at));
        var status = reminderStatusLabel(
            reminder && reminder.kind,
            reminder && reminder.phase,
            reminder && reminder.statusLabel
        );
        var tone = reminderStatusTone(reminder && reminder.severity);
        var trackName = String(reminder && reminder.trackName || '').trim();
        return '<article class="reminder-item" data-tone="' + escapeHtml(tone) +
            '" data-notice-key="' + escapeHtml(String(scope || 'reminder') + ':' +
                (reminder && reminder.id || fullTitle)) + '">' +
            '<div class="reminder-date">' +
            (date && date.text
                ? '<time datetime="' + escapeHtml(date.datetime || '') + '">' +
                    escapeHtml(date.text) + '</time>' +
                  '<small>' + escapeHtml(reminder && reminder.phaseLabel || '') + '</small>'
                : '<span>待定</span><small>' + escapeHtml(reminder && reminder.phaseLabel || '') + '</small>') +
            '</div><div class="reminder-copy">' +
            (href
                ? '<a class="reminder-title" data-focus-key="reminder:' +
                    escapeHtml(String(reminder && reminder.id || fullTitle)) +
                    '" href="' + escapeHtml(href) + '">' +
                    escapeHtml(fullTitle) + '</a>'
                : '<span class="reminder-title" data-focus-key="reminder:' +
                    escapeHtml(String(reminder && reminder.id || fullTitle)) +
                    '">' + escapeHtml(fullTitle) + '</span>') +
            (trackName && trackName !== fullTitle
                ? '<small>' + escapeHtml(trackName) + '</small>'
                : '') +
            '</div><span class="portal-state ' + escapeHtml(tone) + '">' +
            escapeHtml(status) + '</span></article>';
    }

    function noticeEmptyMarkup(target, unavailable) {
        var emptyText = target.getAttribute('data-empty') ||
            '暂时没有可显示的近期赛程。赛事目录、真题和本地复习仍可继续使用。';
        return '<div class="portal-empty portal-empty--empty" role="status">' +
            '<span class="portal-empty-icon" aria-hidden="true">' +
            '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.4">' +
            '<path d="M6 8.5h20M8.5 8.5v17h15v-17M12 5.5v6M20 5.5v6M12 15h8M12 20h5"/>' +
            '</svg></span><b>' +
            (unavailable ? '近期通知暂不可用' : '暂无近期通知') + '</b><span>' +
            escapeHtml(unavailable
                ? '通知数据暂时无法更新，仍可前往赛事目录核对来源与安排。'
                : emptyText) +
            '</span><a href="' + (document.body && document.body.classList.contains('contests-page')
                ? '#practice'
                : 'contests.html#practice') + '">查看赛事目录</a></div>';
    }

    function noticeLoadingMarkup() {
        if (document.body && document.body.classList.contains('editorial-home')) {
            return '<div class="portal-empty portal-loading" role="status">' +
                '<span class="portal-loading-label">READING NOTICE INDEX</span>' +
                '<span class="portal-skeleton" aria-hidden="true"><i></i><i></i><i></i></span>' +
                '<b>近期通知载入中</b>' +
                '<span>正在读取通知索引；刷新失败时会保留上一份成功数据。</span></div>';
        }
        return '<div class="portal-empty" role="status"><b>近期通知载入中</b>' +
            '<span>正在读取通知索引；刷新失败时会保留上一份成功数据。</span></div>';
    }

    function noticeIndexState() {
        var data = noticesData();
        if (!data || typeof data.get !== 'function') {
            return { loaded: false, error: null };
        }
        try {
            return data.get();
        } catch (error) {
            return { loaded: false, error: { message: '通知索引读取失败。' } };
        }
    }

    function renderNoticeIndexStatus() {
        var nodes = document.querySelectorAll('[data-notices-status]');
        if (!nodes.length) return;
        var current = noticeIndexState();
        var value;
        if (current.error && current.loaded) {
            value = '索引刷新失败 · 显示上次成功数据';
        } else if (current.error) {
            value = '通知索引暂不可用';
        } else if (current.loaded) {
            value = current.generatedAt
                ? '通知索引更新于 ' + formatDate(current.generatedAt)
                : '官网索引已载入 · 每日采集';
        } else {
            value = '通知索引载入中';
        }
        nodes.forEach(function (node) {
            setTextIfChanged(node, value);
        });
    }

    function renderIndexBrief() {
        var updatedNodes = document.querySelectorAll('[data-index-updated]');
        var coverageNodes = document.querySelectorAll('[data-index-coverage]');
        var latestNodes = document.querySelectorAll('[data-index-latest-notice]');
        var reviewNodes = document.querySelectorAll('[data-index-review-count]');
        if (!updatedNodes.length && !coverageNodes.length &&
            !latestNodes.length && !reviewNodes.length) return;

        var current = noticeIndexState();
        var contests = window.ZYYC_CONTESTS || [];
        var notices = window.ZYYC_NOTICES || [];
        var latest = notices.slice().sort(function (left, right) {
            return noticeMetadataTime(right) - noticeMetadataTime(left);
        })[0] || null;
        var pending = notices.filter(function (notice) {
            return notice && notice.status === 'needs-review';
        }).length;
        var active = notices.filter(function (notice) {
            return notice && notice.status === 'active';
        }).length;

        var updated = current.generatedAt
            ? '索引 ' + formatDateTime(current.generatedAt)
            : (latest && noticeMetadataDate(latest)
                ? '归档 ' + formatDateTime(noticeMetadataDate(latest))
                : (current.loaded ? '索引已载入' : '正在读取'));
        if (current.error) {
            updated = current.loaded ? '刷新失败 · 保留上次快照' : '索引暂不可用';
        }
        updatedNodes.forEach(function (node) {
            setTextIfChanged(node, updated);
        });
        coverageNodes.forEach(function (node) {
            setTextIfChanged(node, contests.length + ' 项赛事 · ' + notices.length + ' 条公告');
        });
        latestNodes.forEach(function (node) {
            setTextIfChanged(node, latest ? latest.title : '暂无公告');
        });
        reviewNodes.forEach(function (node) {
            setTextIfChanged(node, pending
                ? active + ' 条已确认 · ' + pending + ' 条待审核'
                : active + ' 条已确认');
        });
    }

    function extendedEventsMarkup(items) {
        var rows = items.map(function (item) {
            return reminderItemMarkup(item, 'extended');
        }).join('');
        var loops = ['<div class="extended-events-loop">' + rows + '</div>'];
        for (var index = 1; index < 4; index += 1) {
            loops.push('<div class="extended-events-loop" aria-hidden="true" inert>' +
                rows + '</div>');
        }
        return '<div class="extended-events-track">' + loops.join('') + '</div>';
    }

    function renderRecentEvents(now) {
        var targets = document.querySelectorAll('[data-recent-events]');
        var allTargets = document.querySelectorAll('[data-all-recent-events]');
        var extendedTargets = document.querySelectorAll('[data-extended-events]');
        var extendedCountNodes = document.querySelectorAll('[data-extended-events-count]');
        if (!targets.length && !allTargets.length && !extendedTargets.length) return;
        var contests = window.ZYYC_CONTESTS || [];
        var indexState = noticeIndexState();

        targets.forEach(function (target) {
            var limit = Math.max(1, Number(target.getAttribute('data-limit')) || 3);
            var expanded = target.getAttribute('data-notices-expanded') === 'true';
            var result = noticeReminderEntries(contests, now, expanded ? Number.MAX_SAFE_INTEGER : limit);
            var list = result ? (expanded ? result.all : result.visible.slice(0, limit)) : [];
            if (!list.length) {
                setNoticeHtmlIfChanged(
                    target,
                    !result
                        ? noticeEmptyMarkup(target, true)
                        : (!indexState.loaded && !indexState.error
                        ? noticeLoadingMarkup()
                        : noticeEmptyMarkup(target, !!indexState.error && !indexState.loaded))
                );
                return;
            }

            var markup = list.map(function (item) {
                return reminderItemMarkup(item, 'reminder');
            }).join('');
            setNoticeHtmlIfChanged(target, markup);
        });
        if (!allTargets.length) return;
        var allResult = noticeReminderEntries(contests, now, Number.MAX_SAFE_INTEGER);
        var all = allResult ? allResult.all : [];
        var allMarkup = all.length
            ? all.map(function (item) { return reminderItemMarkup(item, 'all-reminders'); }).join('')
            : (!allResult
                ? noticeEmptyMarkup(allTargets[0], true)
                : (!indexState.loaded && !indexState.error
                ? noticeLoadingMarkup()
                : noticeEmptyMarkup(
                    allTargets[0],
                    !!indexState.error && !indexState.loaded
                )));
        allTargets.forEach(function (target) {
            setNoticeHtmlIfChanged(target, allMarkup);
        });

        if (!extendedTargets.length && !extendedCountNodes.length) return;
        var extendedResult = noticeReminderEntries(
            contests,
            now,
            Number.MAX_SAFE_INTEGER
        );
        var extended = extendedResult && Array.isArray(extendedResult.extended)
            ? extendedResult.extended
            : [];
        extendedCountNodes.forEach(function (node) {
            setTextIfChanged(node, extended.length ? extended.length + ' 个节点' : '暂无节点');
        });
        var extendedMarkup = extended.length
            ? extendedEventsMarkup(extended)
            : (!extendedResult
                ? noticeLoadingMarkup()
                : (!indexState.loaded && !indexState.error
                    ? noticeLoadingMarkup()
                    : '<div class="portal-empty" role="status"><b>未来 7–30 天暂无节点</b>' +
                        '<span>新公告通过审核后会自动进入这里。</span></div>'));
        extendedTargets.forEach(function (target) {
            setNoticeHtmlIfChanged(target, extendedMarkup);
        });
    }

    var noticeHistoryState = {
        scope: 'all',
        phase: 'all',
        status: 'all',
        year: 'all',
        query: ''
    };

    function noticeHistoryEntries() {
        var data = noticesData();
        if (!data || typeof data.historyEntries !== 'function') return [];
        try {
            return data.historyEntries();
        } catch (error) {
            return [];
        }
    }

    function uniqueHistoryOptions(entries, field) {
        var seen = {};
        return entries.map(function (entry) {
            var value = String(entry[field] || '').trim();
            if (!value || seen[value]) return null;
            seen[value] = true;
            return {
                value: value,
                label: field === 'phase'
                    ? (entry.phaseLabel || noticePhaseLabel(value))
                    : (field === 'status'
                        ? (entry.statusLabel || value)
                    : (field === 'trackId'
                        ? (entry.trackName || value)
                    : (field === 'year'
                        ? value
                        : (entry.contestName || value))))
            };
        }).filter(Boolean).sort(function (left, right) {
            return left.label.localeCompare(right.label, 'zh-CN');
        });
    }

    function historySelectMarkup(name, label, options, current) {
        return '<label><span>' + escapeHtml(label) + '</span><select data-history-filter="' +
            escapeHtml(name) + '"><option value="all">全部</option>' +
            options.map(function (option) {
                return '<option value="' + escapeHtml(option.value) + '"' +
                    (current === option.value ? ' selected' : '') + '>' +
                    escapeHtml(option.label) + '</option>';
            }).join('') + '</select></label>';
    }

    function historyScopeGroups(entries) {
        var groups = [];
        var contestIndex = {};
        entries.forEach(function (entry) {
            var contestId = String(entry.contestId || 'unmatched').trim();
            var trackId = String(entry.trackId || '').trim();
            var contestName = String(entry.contestName || contestId).trim() || '未匹配赛事';
            var trackName = String(entry.trackName || trackId).trim() || '未匹配赛道';
            if (!contestIndex[contestId]) {
                contestIndex[contestId] = {
                    contestId: contestId,
                    contestName: contestName,
                    tracks: [],
                    trackIndex: {}
                };
                groups.push(contestIndex[contestId]);
            }
            if (!trackId || contestIndex[contestId].trackIndex[trackId]) return;
            contestIndex[contestId].trackIndex[trackId] = true;
            contestIndex[contestId].tracks.push({
                trackId: trackId,
                trackName: trackName
            });
        });
        groups.forEach(function (group) {
            group.tracks.sort(function (left, right) {
                return left.trackName.localeCompare(right.trackName, 'zh-CN');
            });
        });
        return groups.sort(function (left, right) {
            return left.contestName.localeCompare(right.contestName, 'zh-CN');
        });
    }

    function historyScopeKey(contestId, trackId) {
        return String(contestId || 'unmatched') + ':' +
            String(trackId || '*');
    }

    function historyScopeMarkup(groups, current) {
        var options = ['<option value="all">全部赛事与赛道</option>'];
        groups.forEach(function (group) {
            options.push('<optgroup label="' + escapeHtml(group.contestName) + '">');
            var allValue = historyScopeKey(group.contestId, '*');
            options.push('<option value="' + escapeHtml(allValue) + '"' +
                (current === allValue ? ' selected' : '') + '>' +
                escapeHtml(group.contestName + ' · 全部赛道') + '</option>');
            group.tracks.forEach(function (track) {
                var value = historyScopeKey(group.contestId, track.trackId);
                options.push('<option value="' + escapeHtml(value) + '"' +
                    (current === value ? ' selected' : '') + '>' +
                    escapeHtml(group.contestName + ' · ' + track.trackName) +
                    '</option>');
            });
            options.push('</optgroup>');
        });
        return '<label><span>赛事 / 赛道</span><select data-history-filter="scope">' +
            options.join('') + '</select></label>';
    }

    function historyFiltersMarkup(entries) {
        var scopeGroups = historyScopeGroups(entries);
        var phaseOptions = uniqueHistoryOptions(entries, 'phase');
        var statusOptions = uniqueHistoryOptions(entries, 'status');
        var yearOptions = uniqueHistoryOptions(entries, 'year');
        var scopeValues = ['all'];
        scopeGroups.forEach(function (group) {
            scopeValues.push(historyScopeKey(group.contestId, '*'));
            group.tracks.forEach(function (track) {
                scopeValues.push(historyScopeKey(group.contestId, track.trackId));
            });
        });
        var phaseValues = phaseOptions.map(function (item) { return item.value; });
        var statusValues = statusOptions.map(function (item) { return item.value; });
        var yearValues = yearOptions.map(function (item) { return item.value; });
        if (noticeHistoryState.scope !== 'all' &&
            scopeValues.indexOf(noticeHistoryState.scope) < 0) {
            noticeHistoryState.scope = 'all';
        }
        if (noticeHistoryState.phase !== 'all' && phaseValues.indexOf(noticeHistoryState.phase) < 0) {
            noticeHistoryState.phase = 'all';
        }
        if (noticeHistoryState.status !== 'all' && statusValues.indexOf(noticeHistoryState.status) < 0) {
            noticeHistoryState.status = 'all';
        }
        if (noticeHistoryState.year !== 'all' && yearValues.indexOf(noticeHistoryState.year) < 0) {
            noticeHistoryState.year = 'all';
        }
        return '<label class="notice-history-search"><span>关键词</span><input type="search" ' +
            'data-history-filter="query" value="' + escapeHtml(noticeHistoryState.query) +
            '" placeholder="赛事、赛道或节点"></label>' +
            historyScopeMarkup(scopeGroups, noticeHistoryState.scope) +
            historySelectMarkup('phase', '阶段', phaseOptions, noticeHistoryState.phase) +
            historySelectMarkup('status', '状态', statusOptions, noticeHistoryState.status) +
            historySelectMarkup('year', '年份', yearOptions, noticeHistoryState.year);
    }

    function historyEntryHref(entry) {
        return resolveSiteHref(entry.noticeHref) ||
            (noticesData() && noticesData().detailHref(entry.noticeId, entry.stageId)) || '';
    }

    function historyEntryDate(entry) {
        var value = entry.end || entry.start || entry.at || entry.publishedAt;
        if (value) return formatDate(value);
        return entry.text || '时间待公布';
    }

    function historyEntryMarkup(entry) {
        var href = historyEntryHref(entry);
        var title = entry.title || entry.label || '赛事通知';
        var context = [entry.contestName, entry.trackName, entry.label]
            .filter(function (value, index, list) {
                return value && list.indexOf(value) === index && value !== title;
            }).join(' · ');
        var source = entry.source && entry.source.label
            ? '<span>来源：' + escapeHtml(entry.source.label) + '</span>'
            : '';
        var sourceHref = entry.source && resolveSiteHref(entry.source.href);
        if (source && sourceHref) {
            source = '<a href="' + escapeHtml(sourceHref) + '" target="_blank" ' +
                'rel="noopener noreferrer">来源：' + escapeHtml(entry.source.label) + '</a>';
        }
        var sourceUrl = resolveSiteHref(entry.sourceUrl);
        if (sourceUrl && (!sourceHref || hrefKey(sourceUrl) !== hrefKey(sourceHref))) {
            source += '<a href="' + escapeHtml(sourceUrl) + '" target="_blank" ' +
                'rel="noopener noreferrer">原文</a>';
        }
        var attachments = (entry.attachments || []).map(function (attachment) {
            var attachmentHref = resolveSiteHref(attachment.href);
            return attachmentHref
                ? '<a href="' + escapeHtml(attachmentHref) + '" target="_blank" ' +
                  'rel="noopener noreferrer">附件：' + escapeHtml(attachment.label) + '</a>'
                : '';
        }).join('');
        var relations = (entry.relations || []).map(function (relation) {
            var relationHref = resolveSiteHref(relation.href);
            var label = relation.targetTitle || relation.label || relation.noticeId || relation.type;
            return relationHref
                ? '<a href="' + escapeHtml(relationHref) + '">' +
                  escapeHtml(relationTypeLabel(relation.type) + ' · ' + label) + '</a>'
                : '';
        }).join('');
        var detailLink = href
            ? '<a href="' + escapeHtml(href) + '">查看通知详情</a>'
            : '';
        var revision = entry.revision
            ? '<span>修订 ' + escapeHtml(String(entry.revision)) +
              (entry.recordedAt ? ' · ' + escapeHtml(formatDate(entry.recordedAt)) : '') + '</span>'
            : '';
        var collected = entry.updatedAt
            ? '<span>更新 ' + escapeHtml(formatDateTime(entry.updatedAt)) + '</span>'
            : (entry.archivedAt
                ? '<span>采集 ' + escapeHtml(formatDateTime(entry.archivedAt)) + '</span>'
                : '');
        return '<article class="notice-history-item" data-history-key="' +
            escapeHtml(entry.key || entry.noticeId + '|' + entry.stageId) + '">' +
            '<div class="notice-history-date"><time>' + escapeHtml(historyEntryDate(entry)) +
            '</time><span>' + escapeHtml(entry.phaseLabel || noticePhaseLabel(entry.phase)) +
            '</span><span>' + escapeHtml(entry.statusLabel || '状态待确认') +
            '</span></div><div class="notice-history-copy"><h3>' +
            (href ? '<a href="' + escapeHtml(href) + '">' + escapeHtml(title) + '</a>'
                : escapeHtml(title)) + '</h3>' +
            (context ? '<p class="notice-history-context">' + escapeHtml(context) + '</p>' : '') +
            (entry.summary || entry.text
                ? '<p>' + escapeHtml(entry.summary || entry.text) + '</p>'
                : '') +
            '<div class="notice-history-links">' + detailLink +
            '<a href="contests.html#practice">赛事目录</a>' + revision + source +
            collected + relations + attachments + '</div></div></article>';
    }

    function relationTypeLabel(type) {
        var labels = {
            supersedes: '替代',
            amends: '更正',
            corrects: '更正',
            withdraws: '撤回',
            'relates-to': '关联'
        };
        return labels[String(type || '')] || '关联';
    }

    function filterNoticeHistory(entries) {
        var query = noticeHistoryState.query.trim().toLowerCase();
        var scope = noticeHistoryState.scope;
        var scopeParts = scope === 'all' ? [] : scope.split(':');
        var contestId = scopeParts.shift() || '';
        var trackId = scopeParts.join(':') || '*';
        return entries.filter(function (entry) {
            if (scope !== 'all' &&
                String(entry.contestId || 'unmatched') !== contestId) return false;
            if (scope !== 'all' && trackId !== '*' &&
                String(entry.trackId || '') !== trackId) return false;
            if (noticeHistoryState.phase !== 'all' &&
                String(entry.phase || '') !== noticeHistoryState.phase) return false;
            if (noticeHistoryState.status !== 'all' &&
                String(entry.status || '') !== noticeHistoryState.status) return false;
            if (noticeHistoryState.year !== 'all' &&
                String(entry.year || '') !== noticeHistoryState.year) return false;
            if (!query) return true;
            return [
                entry.title,
                entry.label,
                entry.summary,
                entry.text,
                entry.contestName,
                entry.trackName
            ].join(' ').toLowerCase().indexOf(query) >= 0;
        });
    }

    function renderNoticeHistory() {
        var target = document.querySelector('[data-notice-history]');
        if (!target) return;
        var filters = document.querySelector('[data-notice-history-filters]');
        var summary = document.querySelector('[data-notice-history-summary]');
        var entries = noticeHistoryEntries();
        var filtered = filterNoticeHistory(entries);
        var indexState = noticeIndexState();
        if (filters) setHtmlIfChanged(filters, historyFiltersMarkup(entries));
        if (!entries.length) {
            if (!indexState.loaded && !indexState.error) {
                setHtmlIfChanged(target,
                    '<div class="portal-empty" role="status"><b>通知档案载入中</b>' +
                    '<span>正在读取通知节点、来源和详情链接。</span></div>');
                if (summary) setTextIfChanged(summary, '通知索引载入中');
            } else {
                setHtmlIfChanged(target,
                    '<div class="portal-empty" role="status"><b>通知档案暂不可用</b><span>' +
                    (indexState.error && indexState.error.message
                        ? escapeHtml(indexState.error.message)
                        : '索引中还没有历史通知。') +
                    '</span><a href="#practice">查看赛事目录</a></div>');
                if (summary) setTextIfChanged(summary, '等待通知索引');
            }
            return;
        }
        if (!filtered.length) {
            setHtmlIfChanged(target,
                '<div class="portal-empty" role="status"><b>没有符合条件的通知</b>' +
                '<span>调整赛事、阶段、年份或关键词后重试。</span></div>');
        } else {
            setHtmlIfChanged(target, filtered.map(historyEntryMarkup).join(''));
        }
        if (summary) {
            setTextIfChanged(summary, '显示 ' + filtered.length + ' / ' + entries.length + ' 条');
        }
    }

    function setupContestDirectory() {
        var target = document.querySelector('[data-contest-modules]');
        var tools = document.querySelector('[data-contest-directory-tools]');
        if (target && typeof target.addEventListener === 'function') {
            target.addEventListener('toggle', function (event) {
                var panel = event && event.target;
                if (!panel || !panel.getAttribute || !panel.hasAttribute) return;
                if (!panel.hasAttribute('data-contest-key')) return;
                var key = panel.getAttribute('data-state-key');
                if (!key) return;
                contestDirectoryState.open[key] = !!panel.open;
            }, true);
        }
        if (!tools || typeof tools.addEventListener !== 'function') return;
        var search = tools.querySelector ? tools.querySelector('[data-contest-search]') : null;
        if (search) {
            search.value = contestDirectoryState.query;
            search.addEventListener('input', function (event) {
                contestDirectoryState.query = event && event.target ? event.target.value || '' : '';
                renderContestModules(new Date());
            });
        }
        tools.querySelectorAll('[data-contest-category]').forEach(function (node) {
            node.setAttribute(
                'aria-pressed',
                node.getAttribute('data-contest-category') === contestDirectoryState.category
                    ? 'true'
                    : 'false'
            );
        });
        tools.addEventListener('click', function (event) {
            var categoryButton = event && event.target && event.target.closest
                ? event.target.closest('[data-contest-category]')
                : null;
            if (categoryButton) {
                contestDirectoryState.category =
                    categoryButton.getAttribute('data-contest-category') || 'all';
                tools.querySelectorAll('[data-contest-category]').forEach(function (node) {
                    node.setAttribute(
                        'aria-pressed',
                        node.getAttribute('data-contest-category') ===
                            contestDirectoryState.category ? 'true' : 'false'
                    );
                });
                renderContestModules(new Date());
                return;
            }
            var button = event && event.target && event.target.closest
                ? event.target.closest('[data-contest-filter]')
                : null;
            if (!button) return;
            contestDirectoryState.filter = button.getAttribute('data-contest-filter') || 'all';
            tools.querySelectorAll('[data-contest-filter]').forEach(function (node) {
                node.setAttribute(
                    'aria-pressed',
                    node.getAttribute('data-contest-filter') === contestDirectoryState.filter
                        ? 'true'
                        : 'false'
                );
            });
            renderContestModules(new Date());
        });
    }

    function setupNoticeHistory() {
        var form = document.querySelector('[data-notice-history-filters]');
        if (!form || typeof form.addEventListener !== 'function') return;
        function update(event) {
            var field = event.target && event.target.getAttribute
                ? event.target.getAttribute('data-history-filter')
                : '';
            if (!field) return;
            noticeHistoryState[field] = event.target.value || (field === 'query' ? '' : 'all');
            renderNoticeHistory();
        }
        form.addEventListener('input', update);
        form.addEventListener('change', update);
    }

    function relativeTime(date, now) {
        if (!date) return '待补充';
        var delta = date.getTime() - now.getTime();
        if (delta <= 0) return '节点已到';
        var minutes = Math.ceil(delta / MINUTE);
        if (minutes < 60) return '约 ' + minutes + ' 分钟';
        var hours = Math.ceil(delta / (60 * MINUTE));
        if (hours < 24) return '约 ' + hours + ' 小时';
        var days = Math.ceil(delta / (24 * 60 * MINUTE));
        return '约 ' + days + ' 天';
    }

    function firstActionItem(now) {
        var result = recentNoticeEntries(window.ZYYC_CONTESTS || [], now, Number.MAX_SAFE_INTEGER);
        return result && result.all.length ? normalizeNoticeItem(result.all[0]) : null;
    }

    function updateNextActionTime(now) {
        if (!lastNextAction || !lastNextAction.state || !lastNextAction.state.nextAt) return;
        document.querySelectorAll('[data-next-relative]').forEach(function (node) {
            setTextIfChanged(node, relativeTime(lastNextAction.state.nextAt, now));
        });
    }

    function renderNextActions(now) {
        var targets = document.querySelectorAll('[data-next-actions]');
        if (!targets.length) return;
        var item = firstActionItem(now);
        lastNextAction = item;
        if (!item) {
            targets.forEach(function (target) {
                setHtmlIfChanged(target,
                    '<strong>待补充</strong>' +
                    '<h2>赛事目录</h2><p>近期节点尚未录入，先查看已有真题与复习记录。</p>' +
                    '<div class="next-action-links"><a href="contests.html#practice">查看赛事目录</a>' +
                    '<a href="tools/mistakes/index.html">复习本地错题</a></div>');
            });
            return;
        }

        var entry = item.entry;
        var contest = entry.contest || {};
        var state = item.state;
        var nextAt = dateValue(state.nextAt);
        var dateDisplay = noticeScheduleDisplay(item, state);
        var node = {
            value: state.nextValue || (state.nextAt ? state.nextAt : ''),
            label: noticeDateLabel(state, item.phase)
        };
        var action = primaryAction(entry);
        var dateLine = dateDisplay && dateDisplay.text
            ? dateDisplay.text + ' · ' + node.label
            : noticePendingLabel(state);
        var timeText = nextAt ? relativeTime(nextAt, now) : dateLine;
        var detail = state.detail || contest.summary || '按当前节点安排练习。';
        detail = detailWithoutRepeatedDate(detail, node, item);
        var exactNoticeHref = noticeHrefForItem(item);
        var actionHref = exactNoticeHref
            ? resolveSiteHref(exactNoticeHref)
            : (action ? action.href : 'contests.html#practice');
        var actionLabel = exactNoticeHref
            ? '查看通知详情'
            : (action ? action.label : '查看赛事目录');
        var actionKey = hrefKey(actionHref);
        var directoryLink = '<a href="contests.html#practice">查看全部赛事</a>';
        var compact = document.body.classList.contains('contests-page');
        if (compact) {
            var compactMarkup = '<p class="next-action-time">最紧要节点 · <span data-next-relative>' +
                escapeHtml(timeText) + '</span></p><strong>' + escapeHtml(dateLine) +
                '</strong><h2>' + escapeHtml(displayName(entry)) + '</h2>' +
                '<div class="next-action-links"><a data-focus-key="next:' + escapeHtml(actionKey) +
                '" href="' + escapeHtml(actionHref) + '">' + escapeHtml(actionLabel) +
                '</a><a href="tools/mistakes/index.html">复习本地错题</a>' +
                directoryLink + '</div>';
            targets.forEach(function (target) {
                setHtmlIfChanged(target, compactMarkup);
            });
            return;
        }
        var markup = '<p class="next-action-time">最紧要节点 · ' +
            '<span data-next-relative>' + escapeHtml(timeText) + '</span></p>' +
            '<strong>' + escapeHtml(dateLine) + '</strong><h2>' +
            escapeHtml(displayName(entry)) + '</h2>' +
            '<time datetime="' + escapeHtml(node ? String(node.value) : '') + '">' +
            escapeHtml(node ? String(node.value) : '') + '</time><p>' + escapeHtml(detail) + '</p>' +
            '<div class="next-action-links"><a data-focus-key="next:' + escapeHtml(actionKey) +
            '" href="' + escapeHtml(actionHref) + '">' + escapeHtml(actionLabel) + '</a>' +
            '<a href="tools/mistakes/index.html">复习本地错题</a>' +
            directoryLink + '</div>';
        targets.forEach(function (target) {
            setHtmlIfChanged(target, markup);
        });
    }

    function moduleMarkup(module) {
        if (!module) return '';
        var href = safeHref(module.href);
        var label = escapeHtml(module.label || module.name || '资料入口');
        var note = escapeHtml(module.note || module.description || '');
        var status = escapeHtml(module.statusLabel || (module.placeholder ? '待开放' : ''));
        if (!href) {
            return '<div class="contest-link is-disabled"><b>' + label + '</b><span>' +
                (note || '资料待补充') + '</span><em>' + (status || '待补充') + '</em></div>';
        }
        return '<a class="contest-link" href="' + escapeHtml(href) + '"><b>' + label +
            '</b><span>' + note + '</span><em>打开</em></a>';
    }

    function statusForGroup(group, now) {
        var hasTracks = group.entries.some(function (entry) { return !!entry.track; });
        var active = group.entries.map(function (entry) {
            return { entry: entry, state: getState(entry, now) };
        }).filter(function (item) {
            return !item.state.ended;
        });
        var scheduled = active.filter(function (item) {
            return !!item.state.nextAt;
        }).sort(function (left, right) {
            var a = left.state.nextAt ? left.state.nextAt.getTime() : Infinity;
            var b = right.state.nextAt ? right.state.nextAt.getTime() : Infinity;
            return a - b;
        });
        if (scheduled.length) return scheduled[0];
        var overrides = active.filter(function (item) {
            return /^(postponed|cancelled|pending)$/.test(item.state.key);
        });
        if (overrides.length) return overrides[0];
        var unknown = active.filter(function (item) {
            return item.entry.placeholder || item.state.key === 'unknown' || item.state.key === 'placeholder';
        });
        if (unknown.length) {
            return {
                state: {
                    key: 'unknown',
                    label: hasTracks ? '各赛道时间待补充' : '时间待补充',
                    tone: 'upcoming',
                    detail: hasTracks
                        ? '尚未录入可核实的赛道安排。'
                        : '尚未录入可核实的时间。',
                    nextAt: null,
                    ended: false
                }
            };
        }
        return { state: getState(group.entries[0], now) };
    }

    var contestDirectoryState = {
        query: '',
        category: 'all',
        filter: 'all',
        open: {},
        initialized: false
    };

    function contestGroupKey(group) {
        var contest = group && group.contest || {};
        return String(contest.id || contest.name || 'contest');
    }

    function contestCategoryKey(contest) {
        var domain = String(contest && contest.domain || '');
        if (contest && contest.catalog && contest.catalog.category === 'regional') return 'regional';
        if (/河北/.test(domain)) return 'provincial';
        if (/观察目录/.test(domain)) return 'observation';
        if (/国际/.test(domain)) return 'international';
        if (/全国赛事/.test(domain)) return 'national';
        return 'other';
    }

    function contestCategoryText(category) {
        var labels = {
            all: '全部',
            national: '全国榜',
            observation: '观察目录',
            international: '国际赛事',
            provincial: '河北省级',
            regional: '区域赛事'
        };
        return labels[category] || '赛事';
    }

    function renderContestCategoryCounts(groups) {
        var counts = {
            all: groups.length,
            national: 0,
            observation: 0,
            international: 0,
            provincial: 0,
            regional: 0,
            other: 0
        };
        groups.forEach(function (group) {
            counts[contestCategoryKey(group.contest)] += 1;
        });
        document.querySelectorAll('[data-contest-category-count]').forEach(function (node) {
            var category = node.getAttribute('data-contest-category-count') || 'all';
            setTextIfChanged(node, String(counts[category] || 0));
        });
    }

    function contestNotices(contestId) {
        var notices = window.ZYYC_NOTICES || [];
        if (!contestId) return [];
        return notices.filter(function (notice) {
            return notice && String(notice.contestId || '') === String(contestId);
        }).sort(function (left, right) {
            return noticeMetadataTime(right) - noticeMetadataTime(left) ||
                String(right.id || '').localeCompare(String(left.id || ''), 'zh-CN');
        });
    }

    function contestGroupBucket(group, now) {
        var state = statusForGroup(group, now).state;
        if (state.ended) return 'ended';
        if (!state.nextAt || state.awaiting ||
            /^(unknown|placeholder)$/.test(String(state.key || ''))) return 'pending';
        return 'active';
    }

    function contestGroupMatches(group, now) {
        var query = contestDirectoryState.query.trim().toLowerCase();
        var category = contestDirectoryState.category;
        var filter = contestDirectoryState.filter;
        if (category !== 'all' && contestCategoryKey(group.contest) !== category) return false;
        if (filter !== 'all' && contestGroupBucket(group, now) !== filter) return false;
        if (!query) return true;
        var contest = group.contest || {};
        var text = [
            contest.name,
            contest.domain,
            contest.summary,
            contest.status
        ].concat(group.entries.map(function (entry) {
            return [
                trackDisplayName(entry.track || {}, 0),
                taskLabel(entry.task),
                entry.source && entry.source.label
            ].join(' ');
        })).join(' ').toLowerCase();
        return text.indexOf(query) >= 0;
    }

    function entryHasDatedSchedule(entry) {
        var schedule = entry && entry.schedule && typeof entry.schedule === 'object'
            ? entry.schedule
            : {};
        if (schedule.registrationStart || schedule.registrationEnd ||
            schedule.submissionStart || schedule.submissionEnd ||
            schedule.examStart || schedule.examEnd || schedule.examDate) {
            return true;
        }
        return (Array.isArray(schedule.events) ? schedule.events : []).some(function (event) {
            return event && event.status !== 'withdrawn' &&
                (event.start || event.end || event.at || event.date || event.text);
        });
    }

    function contestNoticesMarkup(notices) {
        if (!notices.length) {
            return '<p class="contest-notice-empty">尚无已采集公告；赛程仍以赛事官网后续通知为准。</p>';
        }
        return '<div class="contest-notice-list">' + notices.slice(0, 4).map(function (notice) {
            var href = resolveSiteHref(notice.noticeHref || '');
            var source = notice.source || {};
            var sourceHref = resolveSiteHref(source.href || '');
            var date = noticeMetadataDate(notice);
            return '<article class="contest-notice-row"><div><h5>' +
                (href ? '<a href="' + escapeHtml(href) + '">' : '') +
                escapeHtml(notice.title || '赛事公告') +
                (href ? '</a>' : '') + '</h5><p>' +
                escapeHtml([notice.trackName, notice.trackId].filter(Boolean)[0] || '赛事总公告') +
                '</p></div><div class="contest-notice-meta"><span class="portal-state ' +
                escapeHtml(noticeStatusTone(notice.status)) + '">' +
                escapeHtml(noticeStatusText(notice.status)) + '</span>' +
                (date ? '<time datetime="' + escapeHtml(String(date)) + '">' +
                    escapeHtml(formatDateTime(date)) + '</time>' : '<span>时间待补充</span>') +
                (source.label ? (sourceHref
                    ? '<a href="' + escapeHtml(sourceHref) + '" target="_blank" rel="noopener noreferrer">' +
                        escapeHtml(source.label) + '</a>'
                    : '<span>' + escapeHtml(source.label) + '</span>') : '') +
                '</div></article>';
        }).join('') + '</div>';
    }

    function timelineIndex() {
        var data = noticesData();
        var result = {};
        if (!data || typeof data.timelineGroups !== 'function') return result;
        try {
            data.timelineGroups().forEach(function (contest) {
                (contest.tracks || []).forEach(function (track) {
                    result[contest.contestId + ':' + track.trackId] = track.entries || [];
                });
            });
        } catch (error) {
            return {};
        }
        return result;
    }

    function timelineEntryDate(entry) {
        var value = entry && (entry.start || entry.at || entry.end);
        return value ? formatDate(value) : '待定';
    }

    function timelineEntryHref(entry) {
        return resolveSiteHref(entry && entry.noticeHref) ||
            (noticesData() && noticesData().detailHref(
                entry && entry.noticeId,
                entry && entry.stageId
            ));
    }

    function timelineEntryMarkup(entry) {
        var href = timelineEntryHref(entry);
        var status = entry.statusLabel || statusLabel(entry.status) || '状态待确认';
        var tone = entry.status === 'active'
            ? 'open'
            : (entry.status === 'withdrawn' ? 'ended' : 'upcoming');
        return '<li class="track-timeline-row">' +
            '<time>' + escapeHtml(timelineEntryDate(entry)) + '</time>' +
            '<span class="track-timeline-phase">' +
            escapeHtml(entry.phaseLabel || noticePhaseLabel(entry.phase)) + '</span>' +
            '<span class="track-timeline-label">' + escapeHtml(entry.label || entry.title || '赛事节点') + '</span>' +
            '<span class="portal-state ' + escapeHtml(tone) + '">' + escapeHtml(status) + '</span>' +
            (href ? '<a href="' + escapeHtml(href) + '">公告</a>' : '') +
            '</li>';
    }

    function trackTimelineMarkup(entries) {
        if (!Array.isArray(entries) || !entries.length) return '';
        return '<details class="track-timeline">' +
            '<summary>查看进度时间线 <span>' + escapeHtml(String(entries.length)) + ' 个节点</span></summary>' +
            '<ol class="track-timeline-list">' +
            entries.map(timelineEntryMarkup).join('') +
            '</ol></details>';
    }

    function renderContestDirectorySummary(allGroups, visibleGroups) {
        var summary = document.querySelector('[data-contest-directory-summary]');
        if (!summary) return;
        var tracks = visibleGroups.reduce(function (total, group) {
            return total + group.entries.filter(function (entry) {
                return !!entry.track;
            }).length;
        }, 0);
        setTextIfChanged(summary, '显示 ' + visibleGroups.length + ' / ' +
            allGroups.length + ' 项赛事 · ' + tracks + ' 个赛道');
    }

    function renderContestModules(now) {
        var target = document.querySelector('[data-contest-modules]');
        var contests = window.ZYYC_CONTESTS;
        if (!target) return;
        if (!Array.isArray(contests) || !contests.length) {
            var indexState = noticeIndexState();
            if (!indexState.loaded && !indexState.error) {
                setHtmlIfChanged(target,
                    '<div class="portal-empty"><b>赛事目录载入中</b>' +
                    '<span>目录、赛道和来源统一从通知索引读取。</span></div>');
            } else {
                setHtmlIfChanged(target,
                    '<div class="portal-empty"><b>赛事目录暂不可用</b><span>' +
                    escapeHtml(indexState.error && indexState.error.message ||
                        '通知索引中还没有赛事目录。') +
                    '</span></div>');
            }
            return;
        }
        var entries = flattenContests(contests, now);
        var timelines = timelineIndex();
        var allGroups = groupEntries(entries).filter(function (group) {
            return group.contest && !group.contest.placeholder;
        });
        renderContestCategoryCounts(allGroups);
        allGroups.sort(function (left, right) {
            var leftState = statusForGroup(left, now).state;
            var rightState = statusForGroup(right, now).state;
            var a = leftState.nextAt ? leftState.nextAt.getTime() : Infinity;
            var b = rightState.nextAt ? rightState.nextAt.getTime() : Infinity;
            return a - b;
        });
        var groups = allGroups.filter(function (group) {
            return contestGroupMatches(group, now);
        });
        renderContestDirectorySummary(allGroups, groups);
        if (!groups.length) {
            setHtmlIfChanged(target,
                '<div class="portal-empty"><b>没有符合条件的赛事</b>' +
                '<span>调整关键词、分类或状态筛选后重试。</span></div>');
            return;
        }

        var markup = groups.map(function (group, groupIndex) {
            var contest = group.contest;
            var headTitle = escapeHtml(contest.name || '未命名赛事');
            var groupState = statusForGroup(group, now).state;
            var hasTracks = group.entries.some(function (entry) { return !!entry.track; });
            var notices = contestNotices(contest.id);
            var latestNotice = notices[0] || null;
            var noticeCounts = notices.reduce(function (counts, notice) {
                if (notice.status === 'active') counts.active += 1;
                if (notice.status === 'needs-review') counts.pending += 1;
                return counts;
            }, { active: 0, pending: 0 });
            var regularEntries = group.entries.filter(function (entry) {
                return entry.track && !entry.placeholder;
            });
            var placeholderEntries = group.entries.filter(function (entry) {
                return entry.track && entry.placeholder;
            });
            function trackRow(entry, compact) {
                var track = entry.track || {};
                var trackIndex = group.entries.indexOf(entry);
                var state = getState(entry, now);
                var displayStateLabel = entry.placeholder ? '待补充' : (state.label || '时间待补充');
                var node = nextScheduleNode(entry, state);
                var scheduleText = node
                    ? formatDate(node.value) + ' · ' + node.label
                    : '该赛道时间待补充';
                var trackHref = entry.placeholder
                    ? ''
                    : safeHref(entry.track && entry.track.entry && entry.track.entry.href);
                var task = taskLabel(entry.task);
                var summary = scheduleSummary(entry);
                var anchorId = trackAnchorId(entry);
                var anchorAttributes = anchorId
                    ? ' id="' + escapeHtml(anchorId) + '" data-track-anchor="true"'
                    : '';
                if (entry.placeholder) {
                    return '<div class="track-row track-placeholder-row"' + anchorAttributes + '><div class="track-main"><b>' +
                        escapeHtml(trackDisplayName(track, trackIndex)) +
                        '</b><span>赛道名称、任务与时间待补充</span></div>' +
                        '<span class="portal-state done">待补充</span></div>';
                }
                var links = entry.modules.map(function (module) {
                    var href = safeHref(module && module.href);
                    return href
                        ? '<a href="' + escapeHtml(href) + '">' + escapeHtml(module.label || '赛道资料') + '</a>'
                        : '<span>' + escapeHtml(module && (module.label || module.note) || '资料待补充') + '</span>';
                }).join('');
                var timeline = trackTimelineMarkup(
                    timelines[String(contest.id) + ':' + String(track.id)]
                );
                return '<div class="track-entry"><div class="track-row' +
                    (compact ? ' is-compact' : '') + '"' + anchorAttributes + '><div class="track-main">' +
                    (trackHref ? '<a href="' + escapeHtml(trackHref) + '"><b>' +
                        escapeHtml(trackDisplayName(track, trackIndex)) + '</b></a>' : '<b>' +
                        escapeHtml(trackDisplayName(track, trackIndex)) + '</b>') +
                    '<span>' + escapeHtml(task || '赛道任务待补充') + '</span>' +
                    '<small class="track-node">' + escapeHtml(scheduleText) +
                    (summary ? ' · ' + escapeHtml(summary) : '') + '</small>' +
                    '</div><span class="portal-state ' + escapeHtml(state.tone || 'done') + '">' +
                    escapeHtml(displayStateLabel) + '</span>' +
                    (links ? '<div class="track-links">' + links + '</div>' : '') +
                    '</div>' + timeline + '</div>';
            }
            var regularRows = regularEntries.map(function (entry) {
                return trackRow(entry, false);
            }).join('');
            var placeholderRows = placeholderEntries.map(function (entry) {
                return trackRow(entry, true);
            }).join('');
            var placeholderDetails = placeholderRows
                ? '<details class="track-placeholder-details"><summary>' +
                    placeholderEntries.length + ' 个赛道安排待补充</summary>' +
                    '<div class="track-list placeholder-track-list">' + placeholderRows + '</div></details>'
                : '';
            var commonModules = Array.isArray(contest.modules) ? contest.modules : [];
            var commonMarkup = commonModules.length
                ? '<div class="common-resources"><h4>通用备战资料</h4><div class="contest-link-list">' +
                    commonModules.map(moduleMarkup).join('') + '</div></div>'
                : '';
            var stateTime = groupState.nextAt
                ? formatDate(groupState.nextAt) + ' · ' + (groupState.nextLabel || '下一节点')
                : (groupState.label || '时间待补充');
            var latestText = latestNotice && noticeMetadataDate(latestNotice)
                ? '最近公告 ' + formatDateTime(noticeMetadataDate(latestNotice))
                : '尚无已采集公告';
            var datedTrackCount = group.entries.filter(function (entry) {
                return entry.track && !entry.placeholder && entryHasDatedSchedule(entry);
            }).length;
            var trackCount = group.entries.filter(function (entry) {
                return entry.track && !entry.placeholder;
            }).length;
            var trackTimeText = trackCount
                ? datedTrackCount + '/' + trackCount + ' 有赛程'
                : '赛道时间待补';
            var groupKey = contestGroupKey(group);
            var openKey = 'contest:' + groupKey;
            var isOpen = Object.prototype.hasOwnProperty.call(contestDirectoryState.open, openKey)
                ? contestDirectoryState.open[openKey]
                : (!contestDirectoryState.initialized && groupIndex === 0);
            if (!Object.prototype.hasOwnProperty.call(contestDirectoryState.open, openKey) &&
                !contestDirectoryState.initialized) {
                contestDirectoryState.open[openKey] = isOpen;
            }
            return '<details class="contest-entry" data-state-key="' + escapeHtml(openKey) +
                '" data-contest-key="' + escapeHtml(groupKey) + '"' + (isOpen ? ' open' : '') + '>' +
                '<summary class="contest-entry-summary"><span class="contest-entry-name"><h3>' +
                headTitle + '</h3><small>' + escapeHtml(contest.domain || '赛事') + ' · ' +
                group.entries.length + ' 个赛道 · ' + trackTimeText +
                ' · ' + notices.length + ' 条公告</small></span>' +
                '<span class="contest-entry-now"><small>最近节点</small><b>' +
                escapeHtml(stateTime) + '</b></span>' +
                '<span class="portal-state ' + escapeHtml(groupState.tone || 'done') + '">' +
                escapeHtml(groupState.label || '时间待补充') + '</span>' +
                '<span class="contest-entry-updated">' + escapeHtml(latestText) + '</span></summary>' +
                '<div class="contest-entry-body"><div class="contest-entry-head"><div><p>' +
                escapeHtml(contest.summary || '赛事说明待补充。') + '</p>' +
                '<span class="contest-entry-stats">' + escapeHtml((contest.stats || []).join(' · ') ||
                    '赛道与资料持续补充') + '</span></div><span class="contest-entry-audit">' +
                escapeHtml(noticeCounts.active + ' 条已确认' +
                    (noticeCounts.pending ? ' · ' + noticeCounts.pending + ' 条待审核' : '')) +
                '</span></div>' +
                (regularRows ? '<div class="track-list">' + regularRows + '</div>' : '') +
                placeholderDetails +
                '<section class="contest-notices"><div class="contest-notices-head"><h4>最近公告</h4>' +
                '<span>' + escapeHtml(notices.length ? '显示最近 ' + Math.min(4, notices.length) +
                    ' / ' + notices.length + ' 条' : '等待采集') + '</span></div>' +
                contestNoticesMarkup(notices) + '</section>' +
                commonMarkup + '<p class="contest-source">赛事来源：' + sourceHtml(contest.source) +
                (groupState.detail ? ' · ' + escapeHtml(groupState.detail) : '') +
                (latestNotice && noticeMetadataDate(latestNotice)
                    ? ' · 索引快照 ' + escapeHtml(formatDateTime(noticeMetadataDate(latestNotice)))
                    : '') + '</p></div></details>';
        }).join('');
        if (!contestDirectoryState.initialized) contestDirectoryState.initialized = true;
        setHtmlIfChanged(target, markup);
        locateInitialTrackHash();
    }

    function renderContestBadges(now) {
        var nodes = document.querySelectorAll('[data-contest-badge]');
        if (!nodes.length) return;
        var entries = flattenContests(window.ZYYC_CONTESTS || [], now);
        nodes.forEach(function (node) {
            var id = node.getAttribute('data-contest-badge');
            var entry = entries.filter(function (item) {
                return item.contest && item.contest.id === id;
            })[0];
            if (!entry) return;
            var state = getState(entry, now);
            var className = 'portal-state ' + (state.tone || 'done');
            if (node.className !== className) node.className = className;
            setTextIfChanged(node, state.label || '时间待补充');
            if (node.getAttribute('title') !== (state.detail || '')) {
                node.setAttribute('title', state.detail || '');
            }
        });
    }

    function renderSeason() {
        var contests = flattenContests(window.ZYYC_CONTESTS || [], new Date());
        var seasons = contests.map(function (entry) {
            return entry.schedule && entry.schedule.season;
        }).filter(Boolean);
        if (!seasons.length) return;
        var value = String(seasons[0]).replace('-', '–');
        document.querySelectorAll('[data-current-season]').forEach(function (node) {
            setTextIfChanged(node, value);
        });
    }


    function setupAllNoticeLinks() {
        if (!document.getElementById) return;
        var links = Array.prototype.slice.call(document.querySelectorAll('[data-all-notices-link]'));
        if (!links.length) return;

        function targetForLink(link) {
            var id = link.getAttribute && link.getAttribute('aria-controls');
            if (!id) {
                var href = link.getAttribute && link.getAttribute('href') || '';
                id = href.charAt(0) === '#' ? href.slice(1) : '';
            }
            return id ? document.getElementById(id) : null;
        }

        function updateLink(link, expanded) {
            link.setAttribute('aria-expanded', expanded ? 'true' : 'false');
            setTextIfChanged(link, expanded ? '隐藏部分近期赛事' : '显示全部近期赛事');
        }

        function setExpanded(target, expanded) {
            target.setAttribute('data-notices-expanded', expanded ? 'true' : 'false');
            links.forEach(function (link) {
                if (targetForLink(link) !== target) return;
                updateLink(link, expanded);
            });
            renderRecentEvents(new Date());
        }

        function expanded(target) {
            return target.getAttribute('data-notices-expanded') === 'true';
        }

        function openFromHash() {
            if (window.location && window.location.hash === '#all-notices') {
                var target = document.getElementById('all-notices');
                if (target) setExpanded(target, true);
            }
        }

        links.forEach(function (link) {
            link.addEventListener('click', function (event) {
                var target = targetForLink(link);
                if (!target) return;
                if (event && event.preventDefault) event.preventDefault();
                setExpanded(target, !expanded(target));
            });
        });

        if (window.addEventListener) {
            window.addEventListener('hashchange', openFromHash);
            window.addEventListener('load', openFromHash, { once: true });
        }
        openFromHash();
        if (window.setTimeout) window.setTimeout(openFromHash, 0);
    }

    var noticeBlurRefreshPending = false;
    function setupNoticeBlurRefresh() {
        document.querySelectorAll('[data-recent-events]').forEach(function (target) {
            target.addEventListener('focusout', function (event) {
                if (event && event.relatedTarget && target.contains(event.relatedTarget)) return;
                if (target.getAttribute('data-notice-deferred') !== 'true') return;
                if (noticeBlurRefreshPending) return;
                noticeBlurRefreshPending = true;
                window.setTimeout(function () {
                    noticeBlurRefreshPending = false;
                    refresh(new Date());
                }, 0);
            });
        });
    }


    var boundaryTimer = null;
    var relativeTimer = null;
    var started = false;

    function shanghaiDateBoundary(value, dayOffset) {
        var match = String(value || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
        if (!match) return null;
        var utc = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + (dayOffset || 0)) - 8 * 60 * 60 * 1000;
        return Number.isNaN(utc) ? null : utc;
    }

    function exactBoundary(value) {
        if (typeof value !== 'string' || !value.trim()) return null;
        var date = Date.parse(value);
        return Number.isNaN(date) ? null : date;
    }

    function endOfShanghaiDay(value) {
        return shanghaiDateBoundary(value, 1);
    }

    function addBoundary(list, value, endSemantics) {
        if (!value) return;
        var boundary = /^\d{4}-\d{2}-\d{2}$/.test(String(value).trim())
            ? (endSemantics ? endOfShanghaiDay(value) : shanghaiDateBoundary(value, 0))
            : exactBoundary(value);
        if (boundary != null && Number.isFinite(boundary)) list.push(boundary + 1);
    }

    function nextShanghaiMidnight(now) {
        var parts = new Intl.DateTimeFormat('en-CA', {
            timeZone: 'Asia/Shanghai',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit'
        }).formatToParts(now);
        var values = {};
        parts.forEach(function (part) { values[part.type] = part.value; });
        return Date.UTC(
            Number(values.year),
            Number(values.month) - 1,
            Number(values.day) + 1
        ) - 8 * 60 * 60 * 1000 + 1;
    }

    function nextRotationBoundary(now) {
        var bucket = 6 * 60 * 60 * 1000;
        return Math.floor((now.getTime() + 8 * 60 * 60 * 1000) / bucket) * bucket + bucket - 8 * 60 * 60 * 1000 + 1;
    }

    function nextNoticeBoundary(nowValue) {
        var now = nowValue instanceof Date ? nowValue : new Date(nowValue || Date.now());
        var boundaries = [nextShanghaiMidnight(now), nextRotationBoundary(now)];
        var schedule = getScheduleApi();
        var entries = schedule && typeof schedule.flatten === 'function'
            ? schedule.flatten(window.ZYYC_CONTESTS || [])
            : [];
        entries.forEach(function (entry) {
            var data = entry && entry.schedule || {};
            addBoundary(boundaries, data.registrationStart, false);
            addBoundary(boundaries, data.registrationEnd, true);
            addBoundary(boundaries, data.submissionStart, false);
            addBoundary(boundaries, data.submissionEnd, true);
            addBoundary(boundaries, data.examStart, false);
            addBoundary(boundaries, data.examEnd, true);
            addBoundary(boundaries, data.examDate, true);
            (Array.isArray(data.events) ? data.events : []).forEach(function (event) {
                if (!event || event.status === 'withdrawn' || event.countdownEligible === false) return;
                var deadline = event.phase === 'registration' || event.phase === 'submission';
                addBoundary(boundaries, event.start, false);
                addBoundary(boundaries, event.end, true);
                addBoundary(boundaries, event.at, deadline);
                addBoundary(boundaries, event.date, deadline);
            });
        });
        var next = boundaries.filter(function (value) {
            return value > now.getTime();
        }).sort(function (left, right) { return left - right; })[0];
        return next ? new Date(next) : null;
    }

    function scheduleBoundary() {
        if (boundaryTimer != null) window.clearTimeout(boundaryTimer);
        var now = new Date();
        var boundary = nextNoticeBoundary(now);
        if (!boundary) return;
        var delay = Math.max(0, Math.min(boundary.getTime() - now.getTime(), 2147483647));
        boundaryTimer = window.setTimeout(function () {
            boundaryTimer = null;
            render(new Date());
        }, delay);
    }

    function render(now) {
        var current = now instanceof Date ? now : new Date();
        renderNoticeIndexStatus();
        renderIndexBrief();
        renderSeason();
        renderRecentEvents(current);
        renderNextActions(current);
        renderContestModules(current);
        renderContestBadges(current);
        updateNextActionTime(current);
        scheduleBoundary();
    }

    function refresh(now) {
        render(now || new Date());
    }

    function start() {
        if (started) return;
        started = true;
        setupAllNoticeLinks();
        setupNoticeBlurRefresh();
        setupContestDirectory();
        render(new Date());
        relativeTimer = window.setInterval(function () {
            updateNextActionTime(new Date());
        }, MINUTE);
        document.addEventListener('visibilitychange', function () {
            if (!document.hidden) refresh(new Date());
        });
        document.addEventListener('notices-index-updated', function () { refresh(new Date()); });
        document.addEventListener('notices-index-failed', function () { refresh(new Date()); });
        window.addEventListener('pageshow', function () { refresh(new Date()); });
        window.addEventListener('focus', function () { refresh(new Date()); });
        window.addEventListener('hashchange', function () {});
    }

    window.NoticesPortal = {
        start: start,
        render: render,
        refresh: refresh,
        nextBoundary: nextNoticeBoundary,
        getState: getState,
        sortContests: sortContests,
        flattenContests: flattenContests,
        formatDate: formatDate,
        setHtmlIfChanged: setHtmlIfChanged,
        primaryAction: primaryAction,
        firstActionItem: firstActionItem,
        trackAnchorId: trackAnchorId,
        locateInitialTrackHash: locateInitialTrackHash,
        setupAllNoticeLinks: setupAllNoticeLinks,
        setupNoticeBlurRefresh: setupNoticeBlurRefresh,
        recentNoticeEntries: recentNoticeEntries,
        noticeReminderEntries: noticeReminderEntries,
        renderRecentEvents: renderRecentEvents
    };
})();
