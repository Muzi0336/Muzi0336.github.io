/* 学院蓝桥课程：总览页（index.html）与知识点页（lesson.html）共用 */
(function () {
    'use strict';
    var C = window.LQ_COURSE;
    if (!C) return;

    function esc(s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;')
            .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    function flatTopics() {
        var list = [];
        C.groups.forEach(function (g) {
            g.topics.forEach(function (t) { list.push({ group: g, topic: t }); });
        });
        return list;
    }

    var TOPIC = '/articles/bluebridge-course/topic/?k=';

    function topicHref(g, t) {
        return TOPIC + encodeURIComponent(g.dir + '/' + t.dir);
    }

    function countLabel(n, unit) {
        return n ? n + ' ' + unit : '';
    }

    /* 题解文件名形如 B2002-Hello,World!-C，拆成题号 + 题名 + 语言 */
    function splitProblem(item) {
        var raw = item.t || item.n || '';
        var no = item.no || (raw.match(/^[BP]\d{4}/) || [''])[0];
        var title = raw.replace(/^[BP]\d{4}-?/, '').replace(/-(C|Python)$/, '');
        return { no: no, title: title || raw };
    }

    function problemRow(item) {
        var p = splitProblem(item);
        var out = '';
        if (item.link) {
            var bank = !!item.bank;
            out = '<a class="cc-out' + (bank ? ' is-bank' : '') + '" href="' + esc(item.link) + '"' +
                ' target="_blank" rel="noopener" title="' +
                esc(bank ? '在蓝桥题库练习：' + item.bank : '洛谷原题') + '">' +
                (bank ? '题库 ↗' : '洛谷 ↗') + '</a>';
        }
        return '<div class="cc-row' + (item.link ? '' : ' is-solo') + '">' +
            '<button type="button" data-url="' + esc(item.u) + '" data-name="' + esc(item.n || item.t) + '">' +
                (p.no ? '<span class="cc-no">' + esc(p.no) + '</span>' : '') +
                '<span class="cc-ptitle">' + esc(p.title) + '</span>' +
                '<span class="cc-ext">' + esc(item.k || '') + '</span>' +
            '</button>' + out +
        '</div>';
    }

    function fileRow(item) {
        return '<button type="button" data-url="' + esc(item.u) + '" data-name="' + esc(item.n || item.t) + '">' +
            esc(item.n || item.t) +
            '<span class="cc-ext">' + esc(item.k || '') + '</span>' +
        '</button>';
    }

    /* ---------------- 总览 ---------------- */
    function renderIndex() {
        var host = document.getElementById('groups');
        var topics = flatTopics();

        var stat = {
            ccTopics: C.stats.topics,
            ccGroups: C.groups.length,
            ccSlides: C.stats.slides,
            ccNotes: C.stats.notes,
            ccC: C.stats.c,
            ccPy: C.stats.py
        };
        Object.keys(stat).forEach(function (id) {
            var el = document.getElementById(id);
            if (el && stat[id]) el.textContent = stat[id];
        });
        var firstEl = document.getElementById('ccFirst');
        if (firstEl && topics.length) {
            firstEl.href = topicHref(topics[0].group, topics[0].topic);
            firstEl.innerHTML = '从《' + esc(topics[0].topic.title) + '》开始 →';
        }

        host.innerHTML = C.groups.map(function (g) {
            var slideCount = 0, noteCount = 0, exCount = 0;
            g.topics.forEach(function (t) {
                slideCount += t.slides.length;
                noteCount += t.notes.length;
                exCount += t.c.length;
            });
            return '<section class="cc-group" aria-labelledby="g' + esc(g.id) + '">' +
                '<div class="cc-ghead">' +
                    '<h2 id="g' + esc(g.id) + '"><span>' + String(g.id).padStart(2, '0') + '</span>' + esc(g.title) + '</h2>' +
                    '<p>' + g.topics.length + ' 个知识点 · ' + slideCount + ' 套课件 · ' + noteCount + ' 份讲义 · ' + exCount + ' 组双语言题解</p>' +
                '</div>' +
                '<div class="cc-list">' + g.topics.map(function (t) {
                    return '<a class="cc-item" href="' + topicHref(g, t) + '">' +
                        '<span class="cc-item-no">' + esc(t.id.slice(0, 2)) + '</span>' +
                        '<span class="cc-item-main">' +
                            '<h3>' + esc(t.title) +
                                (t.slides.length || t.notes.length ? '' : '<span class="cc-badge">仅题解</span>') +
                            '</h3>' +
                            '<p>' + esc(t.desc || '讲义与题解') + '</p>' +
                        '</span>' +
                        '<span class="cc-item-side">' +
                            '<span><b>' + t.slides.length + '</b> 课件</span>' +
                            '<span><b>' + t.notes.length + '</b> 讲义</span>' +
                            '<span><b>' + t.c.length + '</b> C</span>' +
                            '<span><b>' + t.py.length + '</b> Py</span>' +
                            '<span class="cc-item-go">进入 →</span>' +
                        '</span>' +
                    '</a>';
                }).join('') + '</div>' +
            '</section>';
        }).join('');
    }

    /* ---------------- 知识点页 ---------------- */
    function renderLesson() {
        var params = new URLSearchParams(location.search);
        var key = params.get('k') || '';
        var topics = flatTopics();
        var cursor = 0;

        for (var i = 0; i < topics.length; i++) {
            if (topics[i].group.dir + '/' + topics[i].topic.dir === decodeURIComponent(key)) { cursor = i; break; }
        }
        var cur = topics[cursor];
        if (!cur) return;
        var g = cur.group, t = cur.topic;
        document.title = t.title + ' · 学院蓝桥课程｜朝云暮辞';

        document.getElementById('crumbs').innerHTML =
            '<a href="/knowledge.html#tutorials">研习录</a><i>/</i>' +
            '<a href="/articles/bluebridge-course/index.html">学院蓝桥课程</a><i>/</i>' +
            '<span>' + esc(g.title) + '</span><i>/</i><span>' + esc(t.title) + '</span>';

        document.getElementById('lhead').innerHTML =
            '<h1>' + esc(t.title) + '</h1>' +
            '<p>' + esc(t.desc || '本知识点的讲义与练习。') + '</p>' +
            '<div class="cc-lmeta">' +
                '<span>' + esc(g.title) + ' · ' + esc(t.id) + '</span>' +
                '<span>课件 ' + t.slides.length + ' 套</span>' +
                '<span>讲义 ' + t.notes.length + ' 份</span>' +
                '<span>C 题解 ' + t.c.length + ' 份</span>' +
                '<span>Python 题解 ' + t.py.length + ' 份</span>' +
            '</div>';

        var tree = document.getElementById('tree');
        var sections = [
            { slot: 'slides', title: '课件 · PPT', note: '课堂讲解，逐页翻读', items: t.slides, row: fileRow },
            { slot: 'notes', title: '讲义 · 文档', note: 'PDF / Word / Markdown', items: t.notes, row: fileRow },
            { slot: 'c', title: '练习 · C 语言', note: '题解带可交代码', items: t.c, row: problemRow },
            { slot: 'py', title: '练习 · Python', note: '题解带可交代码', items: t.py, row: problemRow }
        ];
        tree.innerHTML = sections.filter(function (s) { return s.items.length; }).map(function (s) {
            return '<div class="cc-tgroup" data-slot="' + s.slot + '">' +
                '<h3>' + esc(s.title) + '<b>' + s.items.length + '</b></h3>' +
                '<p class="cc-tnote">' + esc(s.note) + '</p>' +
                s.items.map(s.row).join('') +
            '</div>';
        }).join('');

        var viewerHost = document.getElementById('viewer');
        var empty = document.getElementById('empty');
        var viewer = null;

        function openFile(btn, push) {
            var url = btn.getAttribute('data-url');
            var name = btn.getAttribute('data-name');
            tree.querySelectorAll('button.on').forEach(function (b) { b.classList.remove('on'); });
            btn.classList.add('on');
            if (empty) empty.hidden = true;
            viewerHost.hidden = false;
            var opts = { title: name, preview: window.DocViewer.previewOf(url) };
            if (!viewer) {
                viewer = window.DocViewer.mount(viewerHost, Object.assign({ url: url }, opts));
            } else {
                viewer.load(url, opts);
            }
            if (push !== false) {
                var next = new URLSearchParams(location.search);
                next.set('f', url);
                history.replaceState(null, '', location.pathname + '?' + next.toString());
            }
            if (window.innerWidth <= 980 && push !== false) {
                viewerHost.scrollIntoView({ block: 'start', behavior: 'smooth' });
            }
        }

        tree.addEventListener('click', function (ev) {
            var btn = ev.target.closest('button[data-url]');
            if (btn) openFile(btn, true);
        });

        var wanted = params.get('f');
        var target = null;
        if (wanted) {
            tree.querySelectorAll('button[data-url]').forEach(function (b) {
                if (!target && b.getAttribute('data-url') === wanted) target = b;
            });
        }
        if (!target) target = tree.querySelector('button[data-url]');
        if (target) {
            openFile(target, false);
        } else {
            if (empty) empty.hidden = false;
            viewerHost.hidden = true;
        }

        var prev = topics[cursor - 1], next = topics[cursor + 1];
        var pager = document.getElementById('pager');
        pager.innerHTML =
            '<a href="' + (prev ? topicHref(prev.group, prev.topic) : '#') + '" class="prev"' + (prev ? '' : ' hidden') + '>' +
                '<small>← 上一节</small><span>' + (prev ? esc(prev.topic.title) : '') + '</span></a>' +
            '<a href="' + (next ? topicHref(next.group, next.topic) : '#') + '" class="next"' + (next ? '' : ' hidden') + '>' +
                '<small>下一节 →</small><span>' + (next ? esc(next.topic.title) : '') + '</span></a>';
    }

    if (document.getElementById('groups')) renderIndex();
    if (document.getElementById('viewer')) renderLesson();
})();
