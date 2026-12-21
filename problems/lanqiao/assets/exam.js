/* 蓝桥真题 · 公共脚本：题库目录、来源与题号口径。 */
(function () {
    'use strict';

    var LQ = window.LQ = {};

    /* ---------- 基础 ---------- */
    LQ.esc = function (s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;')
            .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    };

    LQ.qs = function (k) {
        return new URLSearchParams(location.search).get(k) || '';
    };

    LQ.STORE = {
        get: function (k, d) {
            try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; }
        },
        set: function (k, v) {
            try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { }
        }
    };

    /* ---------- 目录 ---------- */
    LQ.CAT = null;

    LQ.catalog = function () {
        if (!LQ.CAT) LQ.CAT = window.LQ_CATALOG || { years: [], papers: [], problems: [] };
        return LQ.CAT;
    };

    LQ.paper = function (id) {
        return LQ.catalog().papers.filter(function (p) { return p.id === id; })[0] || null;
    };

    LQ.labels = {
        diff: function (d) {
            var cls = { '入门': 'd0', '简单': 'd1', '中等': 'd2', '困难': 'd3' }[d] || 'd0';
            return '<span class="diff-tag ' + cls + '">' + LQ.esc(d || '未评定') + '</span>';
        },
        src: function (s) {
            if (s === 'luogu') return '<span class="src-tag lg">洛谷</span>';
            if (s === 'lanqiao') return '<span class="src-tag lq">云课</span>';
            return '<span class="src-tag">Dotcpp</span>';
        }
    };

    // 来源与通过率口径的中文名，页面文案统一走这里
    LQ.srcName = function (s) {
        return s === 'luogu' ? '洛谷题单' : (s === 'lanqiao' ? '蓝桥云课' : 'Dotcpp');
    };
    LQ.pctName = function (from) {
        return from === 'luogu' ? '洛谷口径' : (from === 'lanqiao' ? '云课口径' : '站点口径');
    };

    LQ.pct = function (p) {
        if (p == null) return '—';
        return p.toFixed(2).replace(/\.?0+$/, '') + '%';
    };

    // 把 "C/C++ 大学A组" 拆成科目与组别
    LQ.trackParts = function (tracks) {
        var subs = [], groups = [];
        (tracks || []).forEach(function (t) {
            var m = String(t).match(/^(C\/C\+\+|C\+\+|Python|Java)\s*(.*)$/);
            if (m) {
                if (m[1]) subs.push(m[1]);
                if (m[2]) groups.push(m[2]);
            } else if (t) {
                subs.push(t);
            }
        });
        function uniq(a) {
            var out = [];
            a.forEach(function (x) { if (out.indexOf(x) < 0) out.push(x); });
            return out;
        }
        return {
            subject: uniq(subs).join(' / ') || '未标注',
            group: uniq(groups).join(' / ') || '—'
        };
    };

    // 题号写法：Dotcpp 加 #，洛谷保留 P 号，云课加 #
    LQ.numText = function (p) {
        if (p.src === 'luogu') return String(p.id);
        if (p.src === 'lanqiao') return '#' + (p.num || String(p.id).replace(/^lqt?/, ''));
        return '#' + p.id;
    };
})();
