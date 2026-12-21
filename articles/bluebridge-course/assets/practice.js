/* 学院蓝桥课程做题台：把练习数据装成题库那套 practiceQuestion，交给 PracticeDesk。 */
(function () {
    'use strict';
    var VENDOR = '/assets/vendor/docviewer/';
    var PROB = '/articles/bluebridge-course/data/problems/';
    var params = new URLSearchParams(location.search);
    var no = (params.get('no') || '').toUpperCase();
    var lang = params.get('lang') === 'py' || params.get('lang') === 'python' ? 'python' : 'c';

    function esc(s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;')
            .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    var loading = {};
    function loadScript(src) {
        if (loading[src]) return loading[src];
        loading[src] = new Promise(function (resolve, reject) {
            var el = document.createElement('script');
            el.src = src;
            el.async = true;
            el.onload = resolve;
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
            el.onload = resolve;
            el.onerror = resolve;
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
            });
        });
        return box.innerHTML;
    }

    var katexReady = null;
    function ensureKatex() {
        if (!katexReady) {
            katexReady = loadStyle(VENDOR + 'katex/katex.min.css')
                .then(function () { return loadScript(VENDOR + 'katex/katex.min.js'); });
        }
        return katexReady;
    }

    /* $...$ / $$...$$ 就地换成 KaTeX，跳过代码块 */
    function renderMath(box) {
        var katex = window.katex;
        if (!katex) return;
        var walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT, null);
        var targets = [];
        var node;
        while ((node = walker.nextNode())) {
            var tag = node.parentNode && node.parentNode.nodeName;
            if (tag === 'CODE' || tag === 'PRE' || tag === 'SCRIPT' || tag === 'STYLE') continue;
            if (/\$[^$]+\$/.test(node.nodeValue)) targets.push(node);
        }
        targets.forEach(function (text) {
            var parts = String(text.nodeValue).split(/(\$\$[^$]+\$\$|\$[^$\n]+\$)/g);
            var frag = document.createDocumentFragment();
            parts.forEach(function (part) {
                if (!part) return;
                var display = part.slice(0, 2) === '$$' && part.slice(-2) === '$$';
                var inline = !display && part.charAt(0) === '$' && part.charAt(part.length - 1) === '$';
                if (!display && !inline) { frag.appendChild(document.createTextNode(part)); return; }
                try {
                    var span = document.createElement('span');
                    span.innerHTML = katex.renderToString(part.slice(display ? 2 : 1, display ? -2 : -1), {
                        displayMode: display, throwOnError: false
                    });
                    frag.appendChild(span);
                } catch (e) {
                    frag.appendChild(document.createTextNode(part));
                }
            });
            text.parentNode.replaceChild(frag, text);
        });
    }

    var mdReady = null;
    function toHtml(text) {
        if (!mdReady) mdReady = loadScript(VENDOR + 'marked.umd.js');
        return Promise.all([mdReady, ensureKatex().catch(function () {})]).then(function () {
            var marked = window.marked;
            if (marked && typeof marked.parse !== 'function' && typeof marked.marked === 'function') marked = marked.marked;
            var html = sanitize(marked.parse(String(text || ''), { gfm: true, breaks: false }));
            var box = document.createElement('div');
            box.innerHTML = html;
            renderMath(box);
            return box.innerHTML;
        });
    }

    function findProblem(list, target) {
        for (var i = 0; i < list.length; i++) if (list[i].no === target) return list[i];
        return null;
    }

    /* 把题目数据写成练习台认的旧页面节点：题面 / 输入输出 / 思路 / 来源 / 上下题 */
    function fillSource(p, topic, langName, list) {
        var stem = document.getElementById('stem');
        var extraTop = document.getElementById('extraTop');
        var extra = document.getElementById('extra');
        var src = document.getElementById('src');
        var crumb = document.getElementById('crumbYear');
        var base = '/articles/bluebridge-course/practice.html?k=' + encodeURIComponent(topic.id) +
            '&lang=' + (langName === 'python' ? 'python' : 'c') + '&no=';
        if (crumb) crumb.href = '/articles/bluebridge-course/topic/?k=' + encodeURIComponent(topic.id) +
            '&p=' + p.no + '&l=' + (langName === 'python' ? 'py' : 'c');

        var index = -1;
        (list || []).forEach(function (item, i) { if (item.no === p.no) index = i; });
        var prev = index > 0 ? base + (list[index - 1].no) : '';
        var next = index >= 0 && index < list.length - 1 ? base + (list[index + 1].no) : '';
        var qnav = document.querySelector('#cc-src .qnav');
        if (!qnav) {
            qnav = document.createElement('div');
            qnav.className = 'qnav';
            qnav.innerHTML = '<a></a><a></a>';
            document.getElementById('cc-src').appendChild(qnav);
        }
        qnav.children[0].setAttribute('href', prev);
        qnav.children[1].setAttribute('href', next);
        if (prev) qnav.children[0].textContent = '上一题';
        if (next) qnav.children[1].textContent = '下一题';

        var blocks = [
            { el: stem, md: p.desc || '' },
            { el: stem, md: p.hint || '' }
        ];
        return Promise.all(blocks.map(function (b) {
            return toHtml(b.md).then(function (html) {
                var box = document.createElement('div');
                box.className = 'prose';
                box.innerHTML = html;
                b.el.appendChild(box);
            });
        })).then(function () {
            if (p['in']) {
                var a = document.createElement('div');
                a.className = 'subblock';
                a.innerHTML = '<h3>输入格式</h3><div class="prose"><div class="md"></div></div>';
                extraTop.appendChild(a);
                return toHtml(p['in']).then(function (html) { a.querySelector('.md').innerHTML = html; });
            }
        }).then(function () {
            if (p.out) {
                var b = document.createElement('div');
                b.className = 'subblock';
                b.innerHTML = '<h3>输出格式</h3><div class="prose"><div class="md"></div></div>';
                extraTop.appendChild(b);
                return toHtml(p.out).then(function (html) { b.querySelector('.md').innerHTML = html; });
            }
        }).then(function () {
            return toHtml(p.idea || '').then(function (html) {
                var box = document.createElement('div');
                box.className = 'prose';
                box.innerHTML = '<div class="pd-subhead">解题思路</div>' + html;
                extra.appendChild(box);
            });
        }).then(function () {
            if (!p.cplx && !p.trap) return;
            return toHtml([p.cplx, p.trap].filter(Boolean).join('\n\n')).then(function (html) {
                var box = document.createElement('div');
                box.className = 'prose';
                box.innerHTML = '<div class="pd-subhead">复杂度与易错点</div>' + html;
                extra.appendChild(box);
            });
        }).then(function () {
            var link = p.bank ? '/problems/lanqiao/problem.html?id=' + encodeURIComponent(p.no) : p.link;
            src.innerHTML = '<p>题号 ' + esc(p.no) + '　·　' + esc(p.d || '') + '　·　' +
                '<a href="' + esc(link) + '" target="_blank" rel="noopener">' +
                (p.bank ? '题库原题' : '洛谷原题') + ' ↗</a></p>';
        });
    }

    function waitForDesk() {
        return new Promise(function (resolve) {
            var tries = 0;
            (function tick() {
                if (document.querySelector('#practice-host [data-slot="stem"]') || tries > 4) return resolve();
                tries++;
                setTimeout(tick, 50);
            })();
        });
    }

    function boot() {
        if (!no) return fail('缺少题号参数');
        var catalog = window.LQ_COURSE;
        if (!catalog) return fail('课程目录未加载');

        var key = params.get('k') || '';
        var topic = null;
        catalog.groups.forEach(function (g) {
            g.topics.forEach(function (t) {
                if (!topic && (t.id === key || (g.dir + '/' + t.dir) === decodeURIComponent(key))) {
                    topic = { id: t.id, dir: t.dir, title: t.title, group: g.dir, groupTitle: g.title };
                }
            });
        });
        if (!topic) return fail('没有找到这个知识点');

        loadScript(PROB + encodeURIComponent(topic.id) + '.js').then(function () {
            var store = window.LQ_COURSE_P || {};
            var p = findProblem(store[topic.id] || [], no);
            if (!p) return fail('这道练习不在本知识点里');
            var langName = lang === 'python' ? 'python' : 'c';
            document.title = p.no + ' ' + p.t + ' · 做题台｜朝云暮辞';
            // 先把旧页面节点填满，再让练习台读取，否则只搬到一半的题面
            return fillSource(p, topic, langName, store[topic.id] || []).then(function () {
                window.practiceQuestion = {
                    id: p.no,
                    title: p.no + '　' + p.t,
                    num: p.no,
                    diff: p.d,
                    src: 'luogu',
                    url: p.link,
                    sections: [
                        { h: '题目描述', md: p.desc || '' },
                        { h: '输入格式', md: p['in'] || '' },
                        { h: '输出格式', md: p.out || '' },
                        { h: '提示', md: p.hint || '' }
                    ].filter(function (s) { return s.md; }),
                    samples: (p.samples || []).map(function (s) {
                        return { in: s['in'] || '', out: s.out || '' };
                    })
                };
                var host = document.getElementById('practice-host');
                if (host) host.hidden = false;
                return waitForDesk();
            }).then(function () {
                window.dispatchEvent(new Event('practice-ready'));
            });
        }).catch(function (e) {
            fail('题目数据加载失败：' + (e && e.message ? e.message : e));
        });
    }

    function fail(message) {
        var missing = document.getElementById('cc-missing');
        if (missing) {
            missing.hidden = false;
            var p = missing.querySelector('p');
            if (p) p.textContent = message + '　';
            if (p) p.insertAdjacentHTML('beforeend', '<a href="/articles/bluebridge-course/index.html">回到课程总览</a>');
        }
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
})();
