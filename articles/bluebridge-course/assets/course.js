/* 学院蓝桥课程：总览页（index.html）与知识点页（topic/）共用 */
(function () {
    'use strict';
    var C = window.LQ_COURSE;
    if (!C) return;

    var VENDOR = '/assets/vendor/docviewer/';
    var PROB = '/articles/bluebridge-course/data/problems/';
    var TOPIC = '/articles/bluebridge-course/topic/?k=';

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

    function topicHref(g, t) {
        return TOPIC + encodeURIComponent(g.dir + '/' + t.dir);
    }

    /* ---------------- 资源加载 ---------------- */
    var loading = {};
    function loadScript(src) {
        if (loading[src]) return loading[src];
        loading[src] = new Promise(function (resolve, reject) {
            var el = document.createElement('script');
            el.src = src;
            el.async = true;
            el.onload = function () { resolve(); };
            el.onerror = function () { reject(new Error(src)); };
            document.head.appendChild(el);
        });
        return loading[src];
    }
    function loadStyle(href) {
        if (loading[href]) return loading[href];
        loading[href] = new Promise(function (resolve) {
            var el = document.createElement('link');
            el.rel = 'stylesheet';
            el.href = href;
            el.onload = function () { resolve(); };
            el.onerror = function () { resolve(); };
            document.head.appendChild(el);
        });
        return loading[href];
    }

    function sanitize(html) {
        var box = document.createElement('div');
        box.innerHTML = html;
        box.querySelectorAll('script,style,iframe,object,embed,form,input,button,link,meta').forEach(function (el) {
            el.remove();
        });
        box.querySelectorAll('*').forEach(function (el) {
            Array.prototype.slice.call(el.attributes).forEach(function (attr) {
                var name = attr.name.toLowerCase();
                if (name.indexOf('on') === 0) el.removeAttribute(attr.name);
                else if ((name === 'href' || name === 'src') && /^\s*javascript:/i.test(attr.value)) {
                    el.removeAttribute(attr.name);
                }
            });
        });
        return box.innerHTML;
    }

    var mdReady = null;
    function toHtml(text) {
        if (!mdReady) mdReady = loadScript(VENDOR + 'marked.umd.js');
        return mdReady.then(function () {
            var marked = window.marked;
            if (marked && typeof marked.parse !== 'function' && typeof marked.marked === 'function') marked = marked.marked;
            return sanitize(marked.parse(String(text || ''), { gfm: true, breaks: false }));
        });
    }

    /* 题面里的 $10^9$ 这类公式交给 KaTeX，与站内其他翻页阅读一致 */
    var mathReady = null;
    function applyMath(root) {
        if (!/\$[^$\n]+\$|\\\(|\\\[/.test(root.textContent || '')) return Promise.resolve();
        if (!mathReady) {
            mathReady = loadStyle(VENDOR + 'katex/katex.min.css')
                .then(function () { return loadScript(VENDOR + 'katex/katex.min.js'); })
                .then(function () { return loadScript(VENDOR + 'katex/auto-render.min.js'); });
        }
        return mathReady.then(function () {
            if (typeof window.renderMathInElement !== 'function') return;
            window.renderMathInElement(root, {
                delimiters: [
                    { left: '$$', right: '$$', display: true },
                    { left: '\\[', right: '\\]', display: true },
                    { left: '$', right: '$', display: false },
                    { left: '\\(', right: '\\)', display: false }
                ],
                throwOnError: false,
                ignoredTags: ['script', 'noscript', 'style', 'textarea', 'pre', 'code']
            });
        }).catch(function () {});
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
            ccProblems: C.stats.problems || C.stats.c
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
        if (!host) return;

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
                    '<p>' + g.topics.length + ' 个知识点 · ' + slideCount + ' 套课件 · ' + noteCount + ' 份讲义 · ' + exCount + ' 道练习</p>' +
                '</div>' +
                '<div class="cc-list">' + g.topics.map(function (t) {
                    return '<a class="cc-item" href="' + topicHref(g, t) + '">' +
                        '<span class="cc-item-no">' + esc(t.id.slice(0, 2)) + '</span>' +
                        '<span class="cc-item-main">' +
                            '<h3>' + esc(t.title) +
                                (t.slides.length || t.notes.length ? '' : '<span class="cc-badge">仅练习</span>') +
                            '</h3>' +
                            '<p>' + esc(t.desc || '讲义与练习') + '</p>' +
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

    /* ---------------- 列表行 ---------------- */
    function outLink(item, bankText, plainText) {
        if (!item.link) return '';
        var bank = !!item.bank;
        return '<a class="cc-out' + (bank ? ' is-bank' : '') + '" href="' + esc(item.link) + '"' +
            ' target="_blank" rel="noopener" title="' + esc(bank ? '题库同题：' + item.bank : '到洛谷看原题') + '">' +
            esc(bank ? bankText : plainText) + '</a>';
    }

    function problemRow(item, lang) {
        return '<div class="cc-row">' +
            '<button type="button" data-no="' + esc(item.no) + '" data-lang="' + lang + '">' +
                '<span class="cc-no">' + esc(item.no) + '</span>' +
                '<span class="cc-ptitle">' + esc(item.t) + '</span>' +
                (item.d ? '<span class="cc-ext">' + esc(item.d) + '</span>' : '') +
            '</button>' + outLink(item, '题库 ↗', '洛谷 ↗') +
        '</div>';
    }

    function fileRow(item) {
        return '<button type="button" data-url="' + esc(item.u) + '" data-name="' + esc(item.n || item.t) + '">' +
            esc(item.n || item.t) +
            '<span class="cc-ext">' + esc(item.k || '') + '</span>' +
        '</button>';
    }

    /* ---------------- 题目卡（与蓝桥题库题目页同一套版式） ---------------- */
    var LANG_NAME = { c: 'C 语言', py: 'Python' };

    function secTitle(en, cn, right) {
        return '<div class="cc-sec"><span>' + esc(en) + '</span><b>' + esc(cn) + '</b>' +
            '<i class="sp"></i>' + (right ? '<em>' + esc(right) + '</em>' : '') + '</div>';
    }

    function ioCard(en, cn, md) {
        return '<div class="cc-io-card"><div class="cap"><span>' + esc(en) + '</span><b>' + esc(cn) + '</b></div>' +
            '<div class="cc-md" data-md>' + esc(md) + '</div></div>';
    }

    function samplesBlock(samples) {
        if (!samples || !samples.length) return '';
        var tabs = samples.length > 1
            ? '<div class="cc-stabs">' + samples.map(function (s, i) {
                return '<button type="button" data-sample="' + i + '"' + (i === 0 ? ' class="on"' : '') + '>样例 ' + (i + 1) + '</button>';
            }).join('') + '</div>'
            : '';
        var boxes = samples.map(function (s, i) {
            return '<div class="cc-sample' + (i === 0 ? ' on' : '') + '" data-sample="' + i + '">' +
                '<div class="box"><div class="cap">输入</div><pre>' + esc(s['in'] || '') + '</pre></div>' +
                '<div class="box"><div class="cap">输出</div><pre>' + esc(s.out || '') + '</pre></div>' +
            '</div>';
        }).join('');
        return tabs + '<div class="cc-samples">' + boxes + '</div>';
    }

    function problemCard(p, lang, topicId) {
        var other = lang === 'c' ? 'py' : 'c';
        var hasOther = p.code && p.code[other];
        var code = (p.code && p.code[lang]) || '';
        var practiceHref = '/articles/bluebridge-course/practice.html?k=' + encodeURIComponent(topicId) +
            '&no=' + encodeURIComponent(p.no) + '&lang=' + (lang === 'c' ? 'c' : 'python');
        var html = '<article class="cc-prob">' +
            '<div class="cc-prob-top">' +
                '<span class="cc-prob-no">' + esc(p.no) + '</span>' +
                (p.d ? '<span class="cc-prob-diff">' + esc(p.d) + '</span>' : '') +
                '<span class="cc-prob-lang">' + esc(LANG_NAME[lang]) + '题解</span>' +
                '<i class="sp"></i>' +
                outLink({ link: p.link, bank: p.bank }, '题库原题 ↗', '洛谷原题 ↗') +
            '</div>' +
            '<h2 class="cc-prob-title">' + esc(p.t) + '</h2>' +
            '<p class="cc-prob-actions"><a class="cc-do" href="' + esc(practiceHref) + '">去做这道题 →' +
                '<span>站内编辑器，' + esc(LANG_NAME[lang]) + ' 起步，样例可核对</span></a></p>';

        if (p.in || p.out) {
            html += '<div class="cc-io">' +
                (p.in ? ioCard('Input', '输入格式', p.in) : '') +
                (p.out ? ioCard('Output', '输出格式', p.out) : '') +
            '</div>';
        }
        if (p.desc) {
            html += secTitle('Statement', '题目描述') + '<div class="cc-md" data-md>' + esc(p.desc) + '</div>';
        }
        if (p.hint) {
            html += secTitle('Hint', '提示') + '<div class="cc-md" data-md>' + esc(p.hint) + '</div>';
        }
        if (p.samples && p.samples.length) {
            html += secTitle('Samples', '样例', p.samples.length + ' 组') + samplesBlock(p.samples);
        }
        if (p.idea) {
            html += secTitle('Approach', '解题思路') + '<div class="cc-md" data-md>' + esc(p.idea) + '</div>';
        }
        if (code) {
            html += secTitle('Code', LANG_NAME[lang] + '实现', '可直接提交') +
                '<pre class="cc-code"><code>' + esc(code) + '</code></pre>' +
                (hasOther ? '<p class="cc-switch"><button type="button" data-switch="' + other + '">看 ' +
                    esc(LANG_NAME[other]) + ' 版本 →</button></p>' : '');
        }
        if (p.cplx || p.trap) {
            html += secTitle('Review', '复杂度与易错点');
            if (p.cplx) html += '<div class="cc-md" data-md>' + esc(p.cplx) + '</div>';
            if (p.trap) html += '<div class="cc-md cc-md-trap" data-md>' + esc(p.trap) + '</div>';
        }
        return html + '</article>';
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
        var boot = document.getElementById('boot');
        if (!cur) {
            if (boot) boot.hidden = true;
            var emptyEarly = document.getElementById('empty');
            if (emptyEarly) emptyEarly.hidden = false;
            return;
        }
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
                '<span>练习 ' + t.c.length + ' 道 · C / Python 分栏</span>' +
            '</div>';

        var tree = document.getElementById('tree');
        var sections = [
            { slot: 'slides', title: '课件 · PPT', note: '课堂讲解，逐页翻读', items: t.slides },
            { slot: 'notes', title: '讲义 · 文档', note: 'PDF / Word / Markdown', items: t.notes },
            { slot: 'c', title: '练习 · C 语言', note: '题面 + C 代码，可按语言切换', items: t.c },
            { slot: 'py', title: '练习 · Python', note: '题面 + Python 代码，可按语言切换', items: t.py }
        ];
        tree.innerHTML = sections.filter(function (s) { return s.items.length; }).map(function (s) {
            var isProblem = s.slot === 'c' || s.slot === 'py';
            return '<div class="cc-tgroup" data-slot="' + s.slot + '">' +
                '<h3>' + esc(s.title) + '<b>' + s.items.length + '</b></h3>' +
                '<p class="cc-tnote">' + esc(s.note) + '</p>' +
                s.items.map(function (item) { return isProblem ? problemRow(item, s.slot) : fileRow(item); }).join('') +
            '</div>';
        }).join('');

        var viewerHost = document.getElementById('viewer');
        var empty = document.getElementById('empty');
        var dvHost = null, pcHost = null, viewer = null;
        var probData = null, probLoading = null;
        var prefetchSeq = 0;

        /* 当前这份 PPT/PDF 真正加载完之后，再按顺序低优先级预取同一分类里的其他资料 */
        function prefetchSameCategory(btn) {
            if (!btn || !window.DocViewer || !window.DocViewer.prefetch) return;
            var group = btn.closest('.cc-tgroup');
            var slot = group && group.getAttribute('data-slot');
            if (slot !== 'slides' && slot !== 'notes') return;
            var current = btn.getAttribute('data-url');
            var queue = [];
            tree.querySelectorAll('.cc-tgroup[data-slot="' + slot + '"] button[data-url]').forEach(function (b) {
                var u = b.getAttribute('data-url');
                if (!u || u === current) return;
                var ext = (String(u).split('#')[0].split('?')[0].match(/\.([a-z0-9]+)$/i) || [])[1];
                ext = ext ? ext.toLowerCase() : '';
                var target = '';
                if (ext === 'pptx' || ext === 'ppt' || ext === 'docx') target = window.DocViewer.previewOf(u);
                else if (ext === 'pdf') target = u;
                if (target && queue.indexOf(target) < 0) queue.push(target);
            });
            if (!queue.length) return;
            var seq = ++prefetchSeq;
            setTimeout(function () {
                (function next(i) {
                    if (seq !== prefetchSeq || i >= queue.length) return;
                    window.DocViewer.prefetch(queue[i]).then(function () { next(i + 1); });
                })(0);
            }, 500);
        }

        function ensureProbData() {
            if (probData) return Promise.resolve(probData);
            if (probLoading) return probLoading;
            probLoading = loadScript(PROB + encodeURIComponent(t.id) + '.js').then(function () {
                var store = window.LQ_COURSE_P || {};
                probData = store[t.id] || [];
                return probData;
            }).catch(function () {
                probData = [];
                return probData;
            });
            return probLoading;
        }

        function mark(btn) {
            tree.querySelectorAll('button.on').forEach(function (b) { b.classList.remove('on'); });
            if (btn) btn.classList.add('on');
        }

        function showPanel(which) {
            if (!dvHost) {
                dvHost = document.createElement('div');
                pcHost = document.createElement('div');
                viewerHost.appendChild(dvHost);
                viewerHost.appendChild(pcHost);
            }
            dvHost.hidden = which !== 'doc';
            pcHost.hidden = which !== 'prob';
            viewerHost.classList.toggle('is-prob', which === 'prob');
            viewerHost.hidden = false;
            if (boot) boot.hidden = true;
            if (empty) empty.hidden = true;
        }

        function pushQuery(patch) {
            var next = new URLSearchParams(location.search);
            Object.keys(patch).forEach(function (k) {
                if (patch[k]) next.set(k, patch[k]); else next.delete(k);
            });
            history.replaceState(null, '', location.pathname + '?' + next.toString());
        }

        function openFile(btn, push) {
            var url = btn.getAttribute('data-url');
            var name = btn.getAttribute('data-name');
            prefetchSeq += 1;
            mark(btn);
            showPanel('doc');
            var opts = {
                title: name,
                preview: window.DocViewer.previewOf(url),
                onReady: function () { prefetchSameCategory(btn); }
            };
            if (!viewer) viewer = window.DocViewer.mount(dvHost, Object.assign({ url: url }, opts));
            else viewer.load(url, opts);
            if (push !== false) pushQuery({ f: url, p: '', l: '' });
            if (window.innerWidth <= 980 && push !== false) viewerHost.scrollIntoView({ block: 'start', behavior: 'smooth' });
        }

        function openProblem(no, lang, push) {
            prefetchSeq += 1;
            ensureProbData().then(function (list) {
                var p = null;
                for (var i = 0; i < list.length; i++) if (list[i].no === no) { p = list[i]; break; }
                if (!p) {
                    // 链接里的题号不属于本知识点：退回到第一份能打开的资料
                    if (push === false) initialOpen();
                    return;
                }
                mark(tree.querySelector('button[data-no="' + no + '"][data-lang="' + lang + '"]'));
                showPanel('prob');
                pcHost.innerHTML = problemCard(p, lang, t.id);
                pcHost.querySelectorAll('[data-md]').forEach(function (el) {
                    var raw = el.textContent;
                    el.textContent = '';
                    toHtml(raw).then(function (html) { el.innerHTML = html; return applyMath(el); });
                });
                pcHost.querySelectorAll('.cc-stabs button').forEach(function (b) {
                    b.addEventListener('click', function () {
                        var idx = b.getAttribute('data-sample');
                        pcHost.querySelectorAll('.cc-stabs button').forEach(function (x) { x.classList.toggle('on', x === b); });
                        pcHost.querySelectorAll('.cc-sample').forEach(function (s) {
                            s.classList.toggle('on', s.getAttribute('data-sample') === idx);
                        });
                    });
                });
                var sw = pcHost.querySelector('[data-switch]');
                if (sw) sw.addEventListener('click', function () {
                    var to = sw.getAttribute('data-switch');
                    var exists = false;
                    tree.querySelectorAll('button[data-no]').forEach(function (b) {
                        if (b.getAttribute('data-no') === no && b.getAttribute('data-lang') === to) exists = true;
                    });
                    openProblem(no, exists ? to : lang, push);
                });
                if (push !== false) pushQuery({ p: no, l: lang, f: '' });
                if (window.innerWidth <= 980 && push !== false) viewerHost.scrollIntoView({ block: 'start', behavior: 'smooth' });
            });
        }

        tree.addEventListener('click', function (ev) {
            var btn = ev.target.closest('button[data-no]');
            if (btn) { openProblem(btn.getAttribute('data-no'), btn.getAttribute('data-lang'), true); return; }
            var fbtn = ev.target.closest('button[data-url]');
            if (fbtn) openFile(fbtn, true);
        });

        /* 链接还原：?p=<题号>&l=<语言> 优先，其次 ?f=<文档地址> */
        var qNo = params.get('p'), qLang = params.get('l'), qUrl = params.get('f');
        function initialOpen() {
            var firstFile = tree.querySelector('button[data-url]');
            var firstProb = tree.querySelector('button[data-no]');
            if (firstFile) openFile(firstFile, false);
            else if (firstProb) openProblem(firstProb.getAttribute('data-no'), firstProb.getAttribute('data-lang'), false);
            else {
                if (boot) boot.hidden = true;
                if (empty) empty.hidden = false;
                viewerHost.hidden = true;
            }
        }
        if (qNo && (qLang === 'c' || qLang === 'py')) {
            openProblem(qNo, qLang, false);
        } else if (qUrl) {
            var target = null;
            tree.querySelectorAll('button[data-url]').forEach(function (b) {
                if (!target && b.getAttribute('data-url') === qUrl) target = b;
            });
            if (target) openFile(target, false);
            else initialOpen();
        } else {
            initialOpen();
        }

        var prev = topics[cursor - 1], next = topics[cursor + 1];
        document.getElementById('pager').innerHTML =
            '<a href="' + (prev ? topicHref(prev.group, prev.topic) : '#') + '" class="prev"' + (prev ? '' : ' hidden') + '>' +
                '<small>← 上一节</small><span>' + (prev ? esc(prev.topic.title) : '') + '</span></a>' +
            '<a href="' + (next ? topicHref(next.group, next.topic) : '#') + '" class="next"' + (next ? '' : ' hidden') + '>' +
                '<small>下一节 →</small><span>' + (next ? esc(next.topic.title) : '') + '</span></a>';
    }

    if (document.getElementById('groups')) renderIndex();
    if (document.getElementById('viewer')) renderLesson();

    // 移动端课程页悬浮回顶：详情页文档/PPT 自然展开后，提供单手可达的回顶入口。
    (function injectCourseToTop() {
        if (!document.getElementById('viewer') && !document.getElementById('groups')) return;
        if (document.querySelector('.cc-to-top')) return;
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'cc-to-top';
        btn.setAttribute('aria-label', '回到顶部');
        btn.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
        document.body.appendChild(btn);
        var ticking = false;
        function onScroll() {
            if (ticking) return;
            ticking = true;
            requestAnimationFrame(function () {
                btn.classList.toggle('show', window.scrollY > 560);
                ticking = false;
            });
        }
        window.addEventListener('scroll', onScroll, { passive: true });
        onScroll();
        btn.addEventListener('click', function () {
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });
    })();
})();
