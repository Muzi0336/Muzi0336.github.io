/* Portal entry orchestration and non-notice modules. */
(function () {
    'use strict';

    var API = window.ContestSchedule || null;
    var MINUTE = 60000;
    var HOME_AI_STREAM_MS = 28;
    var HOME_AI_HOLD_MS = 3000;
    var HOME_AI_SCENES = [
        {
            icon: 'code',
            label: '失败代码',
            sample: 'Igopt]vzun → HelloWorld',
            code: 'for i, ch in enumerate(s):\n    out.append(chr(ord(ch) - i))',
            question: '“为什么第一位出来是 I，不是 H？”',
            answer: '密文 I 的 ASCII 是 73，明文 H 是 72。enumerate 从 0 开始，第一轮 i=0，所以只减了 0；题面第 1 位应减 1。改成 i + 1，或 enumerate(s, start=1)。'
        },
        {
            icon: 'chat',
            label: '问 AI · 位置基准',
            sample: 'BDF → ABC',
            code: 'for i, ch in enumerate(s, start=1):\n    out.append(chr(ord(ch) - i))',
            question: '“第二组样例 BDF，这样写能还原成 ABC 吗？”',
            answer: '能。B=66 减 1 得 A=65，D 减 2 得 B，F 减 3 得 C。start=1 与题面位置一致，每一位都减去自己的 1-based 位置。'
        }
    ];
    var HOME_ARCHIVE_ROTATE_MS = 6000;
    var HOME_ARCHIVE_LIMIT = 5;
    var HOME_ARCHIVE_DATA = window.ZYYC_HOME_ARCHIVES || { courses: [], contests: [] };
    var homeArchiveController = null;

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

    function readStorageObject(storage, key, fallback) {
        try {
            var raw = storage.getItem(key);
            if (raw == null || raw === '') return { ok: true, value: fallback };
            var parsed = JSON.parse(raw);
            if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
                return { ok: false, value: fallback };
            }
            return { ok: true, value: parsed };
        } catch (error) {
            return { ok: false, value: fallback };
        }
    }

    function reviewKey(category, bank, id) {
        return category + ':' + (bank || '') + ':' + id;
    }

    function reviewStatus(review, key, now) {
        var record = review[key] || {};
        var due = Number(record.due || 0);
        var mastered = !!record.mastered;
        if (mastered) return 'mastered';
        if (due && due > now.getTime()) return 'later';
        return 'due';
    }

    function localReviewSummary(now) {
        var storage;
        try {
            storage = window.localStorage;
            storage.length;
        } catch (error) {
            return { available: false, complete: false };
        }

        var complete = true;
        var reviewRead = readStorageObject(storage, 'mistakes.review.v1', {});
        complete = complete && reviewRead.ok;
        var review = reviewRead.value;
        var keys = [];
        var answerKeys = [
            ['c', 'cquiz.ans.v1'],
            ['cpp', 'contest.ans.cpp.v1'],
            ['java', 'contest.ans.java.v1'],
            ['python', 'contest.ans.python.v1']
        ];

        answerKeys.forEach(function (pair) {
            var result = readStorageObject(storage, pair[1], {});
            complete = complete && result.ok;
            Object.keys(result.value).forEach(function (id) {
                var answer = result.value[id];
                if (answer && answer.ok === false) {
                    keys.push(reviewKey('contest', pair[0], id));
                }
            });
        });

        var lanqiaoRead = readStorageObject(storage, 'lq.wrong', {});
        complete = complete && lanqiaoRead.ok;
        Object.keys(lanqiaoRead.value).forEach(function (id) {
            keys.push(reviewKey('lq', '', id));
        });

        var arenaRead = readStorageObject(storage, 'arena.v1', {});
        complete = complete && arenaRead.ok;
        var arenaWrong = arenaRead.value.wrong && typeof arenaRead.value.wrong === 'object'
            ? arenaRead.value.wrong
            : {};
        Object.keys(arenaWrong).forEach(function (id) {
            if (arenaWrong[id]) keys.push(reviewKey('a', '', id));
        });

        if (!complete) {
            return { available: true, complete: false };
        }

        var counts = { due: 0, later: 0, mastered: 0 };
        keys.forEach(function (key) {
            counts[reviewStatus(review, key, now)] += 1;
        });
        return {
            available: true,
            complete: true,
            total: keys.length,
            due: counts.due,
            later: counts.later,
            mastered: counts.mastered
        };
    }

    function renderReviewSummary(now) {
        var target = document.querySelector('[data-review-summary]');
        if (!target) return;
        var message = target.querySelector('[data-review-message]');
        var metrics = target.querySelector('[data-review-metrics]');
        var summary = localReviewSummary(now);

        if (!summary.available) {
            setTextIfChanged(message, '当前浏览器禁止读取本地存储，无法统计复习记录。');
            setHtmlIfChanged(metrics, '<div class="review-metric"><b>—</b><span>本地存储不可用</span></div>');
            return;
        }
        if (!summary.complete) {
            setTextIfChanged(message, '本地记录暂未完整读取，请进入温故集核对。');
            setHtmlIfChanged(metrics, '<div class="review-metric"><b>—</b><span>请进入错题本核对</span></div>');
            return;
        }
        if (!summary.total) {
            setHtmlIfChanged(message, '当前浏览器还没有错题记录。答错单选题，或在题目页点“加入错题本”，记录就会出现在这里。<a href="problems/algorithm/index.html">去算法题库做一题</a>');
            setHtmlIfChanged(metrics, '<div class="review-metric"><b>0</b><span>本地错题</span></div>' +
                '<div class="review-metric"><b>0</b><span>今天复习</span></div>' +
                '<div class="review-metric"><b>0</b><span>已掌握</span></div>');
            return;
        }
        var reviewMessage;
        if (summary.due > 0) {
            reviewMessage = '今天有 ' + summary.due + ' 道错题到期' +
                (summary.later > 0 ? '，另有 ' + summary.later + ' 道稍后复习' : '') +
                (summary.mastered > 0 ? '，已掌握 ' + summary.mastered + ' 道' : '') + '。';
        } else if (summary.later > 0) {
            reviewMessage = '今天没有到期错题；' + summary.later + ' 道稍后复习' +
                (summary.mastered > 0 ? '，已掌握 ' + summary.mastered + ' 道' : '') + '。';
        } else {
            reviewMessage = '当前记录的 ' + summary.total + ' 道题都已掌握；想巩固时，可以从温故集重新排期。';
        }
        setTextIfChanged(message, reviewMessage);
        setHtmlIfChanged(metrics,
            '<div class="review-metric"><b>' + summary.total + '</b><span>本地错题</span></div>' +
            '<div class="review-metric"><b>' + summary.due + '</b><span>今天复习</span></div>' +
            '<div class="review-metric"><b>' + summary.mastered + '</b><span>已掌握</span></div>');
    }

    function normalizeHomeArchiveData(source) {
        var data = source && typeof source === 'object' ? source : {};
        function validItems(items) {
            return Array.isArray(items) ? items.filter(function (item) {
                return item && typeof item === 'object' && (item.id || item.title);
            }) : [];
        }
        return {
            courses: validItems(data.courses),
            contests: validItems(data.contests)
        };
    }

    function courseArchiveCategory(item) {
        var raw = String(item && item.semester || '').trim();
        if (!raw) return '__unknown';
        var lower = raw.toLowerCase();
        if (lower === 'upper' || /上学期/.test(raw) || /(^|[-_ ])upper($|[-_ ])/.test(lower)) return 'upper';
        if (lower === 'lower' || /下学期/.test(raw) || /(^|[-_ ])lower($|[-_ ])/.test(lower)) return 'lower';
        return raw;
    }

    function contestArchiveMonth(item) {
        var raw = String(item && (item.month || item.date || item.eventDate) || '').trim();
        var match = /^(\d{4})[-/.年](\d{1,2})/.exec(raw);
        if (!match) return '__unknown';
        var month = Number(match[2]);
        if (month < 1 || month > 12) return '__unknown';
        return match[1] + '-' + String(month).padStart(2, '0');
    }

    function normalizeArchiveDate(value) {
        var match = String(value || '').match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
        if (!match) return '';
        return match[1] + '-' + String(Number(match[2])).padStart(2, '0') + '-' +
            String(Number(match[3])).padStart(2, '0');
    }

    function archiveMonthRange(items) {
        var months = [];
        items.forEach(function (item) {
            if (item.month && months.indexOf(item.month) < 0) months.push(item.month);
        });
        months.sort();
        if (!months.length) return '月份待更新';
        var firstMonth = Number(months[0].slice(5));
        var lastMonth = Number(months[months.length - 1].slice(5));
        var crossesYear = months[0].slice(0, 4) !== months[months.length - 1].slice(0, 4);
        return firstMonth + ' 月到' + (crossesYear ? '次年 ' : '') + lastMonth + ' 月';
    }

    function contestArchiveItems(contests, now) {
        var scheduleApi = window.ContestSchedule;
        var groups = [];
        var groupIndex = {};
        var items = [];
        scheduleApi.flatten(contests).forEach(function (entry) {
            if (entry.placeholder || (entry.contest && entry.contest.placeholder)) return;
            var contest = entry.contest || {};
            var title = contest.name || entry.parentName || entry.name;
            if (!title) return;
            var key = String(contest.id || entry.parentId || entry.id || title);
            var group = groupIndex[key];
            if (!group) {
                group = groupIndex[key] = {
                    title: title,
                    contest: contest,
                    entries: []
                };
                groups.push(group);
            }
            group.entries.push(entry);
        });

        groups.forEach(function (group) {
            var candidates = [];
            group.entries.forEach(function (entry) {
                var schedule = entry.schedule || {};
                var events = Array.isArray(schedule.events) ? schedule.events : [];
                var href = 'contests.html#contest';
                var override = entry.parentOverride || schedule.override || entry.override;
                if (override) return;
                events.forEach(function (event, index) {
                    if (!event || event.type !== 'exam' ||
                        (event.status && event.status !== 'active')) return;
                    var date = normalizeArchiveDate(
                        scheduleApi.formatDate(event.start || event.at || event.date)
                    );
                    if (!date) return;
                    var end = normalizeArchiveDate(scheduleApi.formatDate(event.end));
                    candidates.push({
                        id: entry.id + ':' + (event.phaseId || index),
                        startDay: date,
                        endDay: end || date,
                        month: date.slice(0, 7),
                        dateText: date.replace(/-/g, '.') +
                            (end && end !== date ? ' 至 ' + end.replace(/-/g, '.') : ''),
                        label: event.label || '比赛',
                        trackName: entry.track && entry.track.name || '',
                        href: safeHref(event.noticeHref) || href
                    });
                });
            });
            if (!candidates.length) return;
            candidates.sort(function (left, right) {
                return left.startDay.localeCompare(right.startDay);
            });
            var selected = candidates[0];
            var summary = [
                selected.trackName,
                selected.label,
                selected.dateText
            ].filter(function (value) {
                return !!value;
            }).filter(function (value, index, list) {
                return list.indexOf(value) === index;
            }).join(' · ');
            items.push({
                id: group.title + ':' + selected.startDay,
                title: group.title,
                month: selected.month,
                sortDay: selected.startDay,
                summary: summary,
                href: selected.href
            });
        });
        return items.sort(function (left, right) {
            return String(left.month || '').localeCompare(String(right.month || ''));
        });
    }

    function setupHomeArchives() {
        var root = document.querySelector('[data-home-archives]');
        if (!root) return null;
        var contestMonths = root.querySelector('[data-contest-months]');
        var motionQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
        var reduceMotion = !!(motionQuery && motionQuery.matches);

        function categoryLabel(kind, key) {
            if (key === '__unknown') return kind === 'courses' ? '学期待补' : '月份待确认';
            if (kind === 'courses' && key === 'upper') return '上学期';
            if (kind === 'courses' && key === 'lower') return '下学期';
            if (kind === 'contests' && /^\d{4}-\d{2}$/.test(key)) {
                return Number(key.slice(5)) + ' 月';
            }
            return key;
        }

        function profileStatus() {
            var target = root.querySelector('[data-course-major]');
            if (!target) return;
            var major = '';
            try {
                var profile = JSON.parse(localStorage.getItem('zyyc.profile.v1') || '{}');
                major = profile && typeof profile.major === 'string' ? profile.major.trim() : '';
            } catch (error) {
                major = '';
            }
            if (major) {
                target.textContent = '专业已设置 · ' + major;
            } else {
                target.innerHTML = '专业待设置 · <a href="tools/settings/index.html#profile">前往设置</a>';
            }
        }

        function emptyMarkup(kind) {
            if (kind === 'courses') {
                return '<div class="home-archive-empty home-archive-empty--invite">' +
                    '<span class="home-archive-symbol" aria-hidden="true">' +
                    '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.4">' +
                    '<path d="M7 5.5h14l4 4V26.5H7z"/>' +
                    '<path d="M21 5.5v4h4M11 14h10M11 18h10M11 22h6"/></svg></span>' +
                    '<div><p>课程资料暂未归档。</p>' +
                    '<span>填写专业后，整理进度会显示在这里。</span></div>' +
                    '<a class="home-archive-link" href="tools/settings/index.html#profile">设置专业</a></div>';
            }
            var isLoaded = Array.isArray(window.ZYYC_CONTESTS);
            var message = Array.isArray(window.ZYYC_CONTESTS)
                ? '暂无已核实比赛，完整赛事请查看竞赛志。'
                :
                (contestIndexFailed ? '暂时无法加载赛事档案。' : '正在加载赛事档案…');
            var stateClass = contestIndexFailed ? ' is-error' : (isLoaded ? ' is-empty' : ' is-loading');
            return '<div class="home-archive-empty home-archive-empty--contest' + stateClass + '" role="status">' +
                '<span class="home-archive-symbol" aria-hidden="true">' +
                '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.4">' +
                '<path d="M6 8.5h20M8.5 8.5v17h15v-17M12 5.5v6M20 5.5v6M12 15h8M12 20h5"/></svg></span>' +
                '<div><p>' + message + '</p>' +
                (isLoaded || contestIndexFailed
                    ? ''
                    : '<span class="home-archive-skeleton" aria-hidden="true"><i></i><i></i></span>') +
                '</div><a class="home-archive-link" href="contests.html#contest">' +
                (contestIndexFailed ? '查看赛事目录' : '先看赛事目录') + '</a></div>';
        }

        function createPanel(kind, categoryOf) {
            var panel = root.querySelector('[data-archive-panel="' + kind + '"]');
            if (!panel) return null;
            var filters = panel.querySelector('[data-archive-filters]');
            var preview = panel.querySelector('[data-archive-preview]');
            var controls = panel.querySelector('[data-archive-controls]');
            var previous = panel.querySelector('[data-archive-prev]');
            var next = panel.querySelector('[data-archive-next]');
            var count = panel.querySelector('[data-archive-count]');
            var status = panel.querySelector('[data-archive-status]');
            var announcer = panel.querySelector('[data-archive-announcer]');
            if (!filters || !preview || !controls || !previous || !next || !count || !status || !announcer) return null;
            var state = { category: 'all', index: 0, items: [] };
            var allItems = [];
            var timer = null;

            function categories() {
                var seen = {};
                allItems.forEach(function (item) {
                    seen[categoryOf(item)] = (seen[categoryOf(item)] || 0) + 1;
                });
                return Object.keys(seen).sort(function (left, right) {
                    if (left === '__unknown') return 1;
                    if (right === '__unknown') return -1;
                    if (kind === 'courses' && left === 'upper' && right === 'lower') return -1;
                    if (kind === 'courses' && left === 'lower' && right === 'upper') return 1;
                    return left.localeCompare(right, 'zh-CN');
                }).map(function (key) {
                    return { key: key, label: categoryLabel(kind, key), count: seen[key] };
                });
            }

            function clearRotation() {
                if (timer != null) {
                    window.clearInterval(timer);
                    timer = null;
                }
            }

            function scheduleRotation() {
                clearRotation();
                if (reduceMotion || state.items.length < 2) return;
                timer = window.setInterval(function () {
                    if (document.hidden) return;
                    state.index = (state.index + 1) % state.items.length;
                    paintPreview();
                }, HOME_ARCHIVE_ROTATE_MS);
            }

            function paintPreview() {
                if (!state.items.length) {
                    preview.innerHTML = emptyMarkup(kind);
                    controls.hidden = true;
                    count.textContent = '';
                    return;
                }
                state.index = state.index % state.items.length;
                var item = state.items[state.index];
                var category = categoryLabel(kind, categoryOf(item));
                var href = item.placeholder ? '' : safeHref(item.href);
                var action = href
                    ? '<a class="home-archive-link" href="' + escapeHtml(href) + '">' +
                        (kind === 'courses' ? '查看资料' : (href === 'contests.html#contest' ? '查看赛事目录' : '查看赛事公告')) + '</a>'
                    : '<span class="home-archive-pending">' +
                        (kind === 'courses' ? '资料待补充' : '来源与赛程待核实') + '</span>';
                preview.innerHTML = '<article class="home-archive-item" data-archive-item-id="' +
                    escapeHtml(item.id || '') + '"><p class="home-archive-meta">' + escapeHtml(category) +
                    '</p><h4>' + escapeHtml(item.title || '未命名资料') + '</h4><p>' +
                    escapeHtml(item.summary || '说明待补充。') + '</p>' + action + '</article>';
                count.textContent = (state.index + 1) + ' / ' + state.items.length;
                controls.hidden = state.items.length <= 1;
            }

            function announceManual() {
                var current = state.items[state.index];
                announcer.textContent = current && current.title
                    ? '当前预览：' + current.title
                    : '当前分类暂无资料';
            }

            function paintFilters(items) {
                if (kind === 'contests') {
                    filters.hidden = true;
                    filters.innerHTML = '';
                    return;
                }
                if (items.length <= 1) {
                    filters.hidden = true;
                    filters.innerHTML = '';
                    return;
                }
                filters.hidden = false;
                filters.innerHTML = '<button type="button" data-archive-category="all" aria-pressed="' +
                    (state.category === 'all' ? 'true' : 'false') + '">全部</button>' +
                    items.map(function (item) {
                        return '<button type="button" data-archive-category="' + escapeHtml(item.key) +
                            '" aria-pressed="' + (state.category === item.key ? 'true' : 'false') + '">' +
                            escapeHtml(item.label) + '</button>';
                    }).join('');
            }

            function paint() {
                var items = categories();
                var keys = items.map(function (item) { return item.key; });
                if (state.category !== 'all' && keys.indexOf(state.category) < 0) state.category = 'all';
                paintFilters(items);
                var filtered = allItems.filter(function (item) {
                    return state.category === 'all' || categoryOf(item) === state.category;
                });
                state.items = kind === 'courses' ? filtered.slice(0, HOME_ARCHIVE_LIMIT) : filtered;
                state.index = 0;
                status.textContent = filtered.length
                    ? filtered.length + (kind === 'contests' ? ' 项' : ' 条')
                    :
                    (kind === 'courses' ? '待补充' : (Array.isArray(window.ZYYC_CONTESTS) ? '暂无近期比赛' :
                        (contestIndexFailed ? '加载失败' : '加载中')));
                paintPreview();
                scheduleRotation();
            }

            filters.addEventListener('click', function (event) {
                var button = event.target.closest('[data-archive-category]');
                if (!button) return;
                state.category = button.getAttribute('data-archive-category') || 'all';
                paint();
                announceManual();
            });
            previous.addEventListener('click', function () {
                if (state.items.length < 2) return;
                state.index = (state.index - 1 + state.items.length) % state.items.length;
                paintPreview();
                announceManual();
                scheduleRotation();
            });
            next.addEventListener('click', function () {
                if (state.items.length < 2) return;
                state.index = (state.index + 1) % state.items.length;
                paintPreview();
                announceManual();
                scheduleRotation();
            });

            return {
                setItems: function (items) {
                    allItems = items.slice();
                    state.category = 'all';
                    paint();
                },
                stop: clearRotation
            };
        }

        var coursePanel = createPanel('courses', courseArchiveCategory);
        var contestPanel = createPanel('contests', contestArchiveMonth);
        var contestIndexFailed = false;
        function refreshContests(fallback) {
            if (!contestPanel) return;
            var contests = window.ZYYC_CONTESTS;
            var items = Array.isArray(contests) && window.ContestSchedule
                ? contestArchiveItems(contests, new Date()) : fallback;
            if (contestMonths) contestMonths.textContent = archiveMonthRange(items);
            contestPanel.setItems(items);
        }

        function refresh(source) {
            var data = normalizeHomeArchiveData(source);
            profileStatus();
            if (coursePanel) coursePanel.setItems(data.courses);
            refreshContests(data.contests);
        }

        refresh(HOME_ARCHIVE_DATA);
        document.addEventListener('notices-index-updated', function () {
            contestIndexFailed = false;
            refreshContests(normalizeHomeArchiveData(HOME_ARCHIVE_DATA).contests);
        });
        document.addEventListener('notices-index-failed', function () {
            contestIndexFailed = true;
            if (!Array.isArray(window.ZYYC_CONTESTS)) {
                refreshContests(normalizeHomeArchiveData(HOME_ARCHIVE_DATA).contests);
            }
        });
        window.addEventListener('storage', function (event) {
            if (event.key === 'zyyc.profile.v1') profileStatus();
        });
        document.addEventListener('visibilitychange', function () {
            if (document.hidden) {
                if (coursePanel) coursePanel.stop();
                if (contestPanel) contestPanel.stop();
            } else {
                refresh(HOME_ARCHIVE_DATA);
            }
        });
        return { refresh: refresh };
    }

    function renderHomeCode(target, source) {
        if (!target) return;
        target.innerHTML = String(source || '').split('\n').map(function (line, index) {
            return '<span class="home-ai-code-line">' +
                '<span class="home-ai-line-number" aria-hidden="true">' + (index + 1) + '</span>' +
                '<span class="home-ai-code-text">' + escapeHtml(line) + '</span></span>';
        }).join('');
    }

    function setupHomeAiLoop() {
        var root = document.querySelector('[data-home-ai-stage]');
        if (!root) return;
        var question = root.querySelector('[data-home-ai-question]');
        var answer = root.querySelector('[data-home-ai-answer]');
        var answerFull = root.querySelector('[data-home-ai-answer-full]');
        var action = root.querySelector('[data-home-ai-action]');
        var pointer = root.querySelector('[data-home-ai-pointer]');
        var count = root.querySelector('[data-home-ai-count]');
        var label = root.querySelector('[data-home-ai-code-label]');
        var sample = root.querySelector('[data-home-ai-sample]');
        var code = root.querySelector('[data-home-ai-code]');
        if (!question || !answer || !action || !pointer || !count || !label || !sample || !code) return;

        var sceneIndex = 0;
        var timers = [];
        var streamTimer = null;
        var runId = 0;
        var paused = false;
        var inView = true;
        var pageVisible = !document.hidden;
        var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        function setPhase(phase) {
            root.setAttribute('data-phase', phase);
        }

        function clearTimers() {
            timers.forEach(function (timer) { window.clearTimeout(timer); });
            timers = [];
            if (streamTimer != null) {
                window.clearInterval(streamTimer);
                streamTimer = null;
            }
        }

        function later(callback, delay) {
            var timer = window.setTimeout(function () {
                timers = timers.filter(function (item) { return item !== timer; });
                callback();
            }, delay);
            timers.push(timer);
        }

        function applyScene(index) {
            var scene = HOME_AI_SCENES[index];
            root.setAttribute('data-scene', String(index));
            count.textContent = (index + 1) + ' / ' + HOME_AI_SCENES.length;
            label.textContent = scene.label;
            sample.textContent = scene.sample;
            renderHomeCode(code, scene.code);
            question.textContent = scene.question;
            answer.textContent = '';
            if (answerFull) answerFull.textContent = scene.answer;
            action.setAttribute('data-icon', scene.icon);
        }

        function renderStatic() {
            clearTimers();
            applyScene(0);
            root.classList.remove('is-enhanced');
            root.removeAttribute('data-phase');
            root.setAttribute('data-phase', 'static');
            question.classList.remove('is-visible');
            answer.classList.remove('is-visible', 'is-streaming');
            action.classList.remove('is-gone', 'is-pressed');
            pointer.classList.remove('is-approaching', 'is-gone');
            answer.textContent = HOME_AI_SCENES[0].answer;
        }

        function streamAnswer(scene) {
            var offset = 0;
            var text = scene.answer;
            answer.classList.add('is-visible', 'is-streaming');
            setPhase('streaming');
            streamTimer = window.setInterval(function () {
                offset += 1;
                answer.textContent = text.slice(0, offset);
                if (offset < text.length) return;
                window.clearInterval(streamTimer);
                streamTimer = null;
                answer.textContent = text;
                answer.classList.remove('is-streaming');
                setPhase('hold');
                later(function () {
                    startScene((sceneIndex + 1) % HOME_AI_SCENES.length);
                }, HOME_AI_HOLD_MS);
            }, HOME_AI_STREAM_MS);
        }

        function startScene(index) {
            if (paused || reduceMotion) return;
            clearTimers();
            var startId = ++runId;
            sceneIndex = index;
            applyScene(sceneIndex);
            root.classList.add('is-enhanced');
            question.classList.remove('is-visible');
            answer.classList.remove('is-visible', 'is-streaming');
            action.classList.remove('is-gone', 'is-pressed');
            pointer.classList.remove('is-approaching', 'is-gone');
            setPhase('approach');

            window.requestAnimationFrame(function () {
                if (paused || startId !== runId) return;
                pointer.classList.add('is-approaching');
                later(function () {
                    if (paused || startId !== runId) return;
                    action.classList.add('is-pressed');
                    later(function () {
                        if (paused || startId !== runId) return;
                        action.classList.add('is-gone');
                        pointer.classList.add('is-gone');
                        question.classList.add('is-visible');
                        setPhase('question');
                        later(function () {
                            if (paused || startId !== runId) return;
                            streamAnswer(HOME_AI_SCENES[sceneIndex]);
                        }, 300);
                    }, 150);
                }, 680);
            });
        }

        function syncPauseState() {
            var nextPaused = !pageVisible || !inView;
            if (nextPaused === paused) return;
            paused = nextPaused;
            if (paused) {
                runId += 1;
                clearTimers();
                setPhase('paused');
            } else {
                startScene(sceneIndex);
            }
        }

        if (reduceMotion) {
            renderStatic();
            return;
        }

        startScene(0);
        document.addEventListener('visibilitychange', function () {
            pageVisible = !document.hidden;
            syncPauseState();
        });
        if ('IntersectionObserver' in window) {
            var observer = new IntersectionObserver(function (entries) {
                inView = !!(entries[0] && entries[0].isIntersecting);
                syncPauseState();
            }, { threshold: .15 });
            observer.observe(root);
        }
    }

    function setupAiDemo() {
        var root = document.querySelector('[data-ai-demo]');
        if (!root) return;
        var tabs = Array.prototype.slice.call(root.querySelectorAll('[role="tab"][data-demo-key]'));
        var panels = Array.prototype.slice.call(root.querySelectorAll('[data-demo-panel]'));
        if (!tabs.length || !panels.length) return;

        function clearTargets() {
            root.querySelectorAll('.is-demo-focus').forEach(function (node) {
                node.classList.remove('is-demo-focus');
            });
        }

        function markTargets(key) {
            clearTargets();
            var map = {
                hint: ['demo-index', 'demo-sample'],
                why: ['demo-index'],
                check: ['demo-sample']
            };
            (map[key] || []).forEach(function (name) {
                root.querySelectorAll('[data-demo-target="' + name + '"]').forEach(function (node) {
                    node.classList.add('is-demo-focus');
                });
            });
        }

        function selectTab(key, focusTab) {
            tabs.forEach(function (tab) {
                var selected = tab.getAttribute('data-demo-key') === key;
                tab.setAttribute('aria-selected', selected ? 'true' : 'false');
                tab.setAttribute('tabindex', selected ? '0' : '-1');
                if (selected && focusTab) tab.focus();
            });
            panels.forEach(function (panel) {
                var active = panel.getAttribute('data-demo-panel') === key;
                if (active) {
                    panel.hidden = false;
                    panel.classList.add('is-entering');
                    window.requestAnimationFrame(function () {
                        window.requestAnimationFrame(function () {
                            panel.classList.remove('is-entering');
                        });
                    });
                    var more = panel.querySelector('[data-demo-more]');
                    var morePanel = panel.querySelector('[data-demo-more-panel]');
                    if (more) {
                        more.setAttribute('aria-expanded', 'false');
                        more.textContent = '再提示一步';
                    }
                    if (morePanel) morePanel.hidden = true;
                } else {
                    panel.hidden = true;
                }
            });
            markTargets(key);
        }

        tabs.forEach(function (tab, index) {
            tab.addEventListener('click', function () {
                selectTab(tab.getAttribute('data-demo-key'), false);
            });
            tab.addEventListener('keydown', function (event) {
                var next = null;
                if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
                if (event.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length;
                if (event.key === 'Home') next = 0;
                if (event.key === 'End') next = tabs.length - 1;
                if (next == null) return;
                event.preventDefault();
                selectTab(tabs[next].getAttribute('data-demo-key'), true);
            });
        });

        root.querySelectorAll('[data-demo-more]').forEach(function (button) {
            button.addEventListener('click', function () {
                var panel = button.closest('[data-demo-panel]');
                var morePanel = panel && panel.querySelector('[data-demo-more-panel]');
                if (!morePanel) return;
                var open = morePanel.hidden;
                morePanel.hidden = !open;
                button.setAttribute('aria-expanded', open ? 'true' : 'false');
                button.textContent = open ? '收起这一步' : '再提示一步';
            });
        });

        selectTab('hint', false);
    }


    function render(now) {
        var current = now instanceof Date ? now : new Date();
        renderReviewSummary(current);
    }

    function boot() {
        homeArchiveController = setupHomeArchives();
        setupHomeAiLoop();
        setupAiDemo();
        if (window.NoticesPortal && typeof window.NoticesPortal.start === 'function') {
            window.NoticesPortal.start();
        }
        render(new Date());
        window.setInterval(function () {
            render(new Date());
        }, MINUTE);
    }

    function delegate(name) {
        return function () {
            var api = window.NoticesPortal;
            return api && typeof api[name] === 'function'
                ? api[name].apply(api, arguments)
                : null;
        };
    }

    window.ZYYCPortal = {
        getState: delegate('getState'),
        sortContests: delegate('sortContests'),
        flattenContests: delegate('flattenContests'),
        formatDate: delegate('formatDate'),
        setHtmlIfChanged: setHtmlIfChanged,
        primaryAction: delegate('primaryAction'),
        firstActionItem: delegate('firstActionItem'),
        trackAnchorId: delegate('trackAnchorId'),
        locateInitialTrackHash: delegate('locateInitialTrackHash'),
        setupAllNoticeLinks: delegate('setupAllNoticeLinks'),
        setupNoticeBlurRefresh: delegate('setupNoticeBlurRefresh'),
        recentNoticeEntries: delegate('recentNoticeEntries'),
        renderNoticeHistory: delegate('renderNoticeHistory'),
        renderRecentEvents: delegate('renderRecentEvents'),
        reviewStatus: reviewStatus,
        localReviewSummary: localReviewSummary,
        refreshHomeArchives: function (data) {
            if (data) HOME_ARCHIVE_DATA = data;
            if (homeArchiveController) homeArchiveController.refresh(HOME_ARCHIVE_DATA);
        },
        refresh: function (now) {
            render(now);
            if (window.NoticesPortal && typeof window.NoticesPortal.refresh === 'function') {
                window.NoticesPortal.refresh(now);
            }
        }
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', boot, { once: true });
    } else {
        boot();
    }
})();
