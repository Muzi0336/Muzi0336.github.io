/* 全站统一文档演示器（DocViewer）
 *
 * 分工：版式与字形交给成熟引擎，站点只负责外壳、配色与阅读节奏。
 *   Markdown  → marked + KaTeX
 *   PDF       → pdf.js（Firefox 内置阅读器同款引擎），画到 canvas，页面卡片由本站排版
 *   Word/PPT  → 构建期由 LibreOffice 转成 PDF（previews/），再用上面的 PDF 通道阅读
 *   图片      → <img>，点击切换适应宽度 / 原始尺寸
 *   纯文本    → <pre>
 * 其它格式给出原文件下载入口，不做假渲染。
 *
 * 用法一（脚本调用）：
 *   DocViewer.open('/articles/x/docs/a.pptx', { title: '课时 1' });
 *   DocViewer.mount(document.getElementById('view'), { url: 'a.md' });
 * 用法二（声明式）：
 *   <a href="a.pptx" data-doc-viewer>打开课件</a>
 *
 * 依赖（懒加载，不使用任何 CDN）：/assets/vendor/docviewer/{marked,katex,pdfjs}
 */
(function () {
    'use strict';
    if (window.DocViewer) return;

    var BASE = '/assets/vendor/docviewer/';

    /* GitHub Pages 直连在国内经常只有几十 KB/s。PDF 解析器与预览文件改为从本仓库的多个镜像里
     * 择优下载，并落到 Cache Storage 里，第二次打开直接命中本地缓存。 */
    var REPO = 'Muzi0336/Muzi0336.github.io';
    var REV = 'main';
    var SOURCES = [
        { id: 'site', label: '本站', base: '' },
        { id: 'raw', label: 'GitHub Raw', base: 'https://raw.githubusercontent.com/' + REPO + '/' + REV + '/' },
        { id: 'gcore', label: 'jsDelivr', base: 'https://gcore.jsdelivr.net/gh/' + REPO + '@' + REV + '/' }
    ];
    var ASSET_CACHE = 'zyyc-doc-assets-v1';
    var CACHE_MAX = 80;
    var PROBE_PATH = '/assets/vendor/docviewer/katex/katex.min.css';
    var PROBE_KEY = 'dv-src-rank-v1';
    var PROBE_TTL = 10 * 60 * 1000;

    function sourceUrl(src, path) {
        if (!src.base) return path;
        return src.base + String(path).replace(/^\/+/, '');
    }

    function cacheKeyOf(path) {
        try { return new URL(path, location.origin).href; } catch (e) { return String(path); }
    }

    function cacheGet(path) {
        if (!('caches' in window)) return Promise.resolve(null);
        return caches.open(ASSET_CACHE)
            .then(function (c) { return c.match(cacheKeyOf(path)); })
            .then(function (res) { return res ? res.arrayBuffer() : null; })
            .then(function (buf) { return buf && buf.byteLength ? buf : null; })
            .catch(function () { return null; });
    }

    function cachePut(path, buf, type) {
        if (!('caches' in window)) return Promise.resolve();
        try {
            var copy = new Blob([buf.slice(0)], { type: type || 'application/octet-stream' });
            return caches.open(ASSET_CACHE).then(function (c) {
                return c.put(cacheKeyOf(path), new Response(copy, {
                    headers: { 'Content-Type': type || 'application/octet-stream' }
                })).then(function () { return c.keys(); }).then(function (keys) {
                    return Promise.all(keys.slice(0, Math.max(0, keys.length - CACHE_MAX)).map(function (k) {
                        return c.delete(k);
                    }));
                });
            }).catch(function () { });
        } catch (e) { return Promise.resolve(); }
    }

    function probeSource(src) {
        return new Promise(function (resolve, reject) {
            var ctrl = typeof AbortController === 'function' ? new AbortController() : null;
            var timer = setTimeout(function () {
                if (ctrl) ctrl.abort();
                reject(new Error('probe timeout'));
            }, 5000);
            fetch(sourceUrl(src, PROBE_PATH), {
                cache: 'no-store',
                credentials: src.base ? 'omit' : 'same-origin',
                mode: src.base ? 'cors' : 'same-origin',
                signal: ctrl ? ctrl.signal : undefined
            }).then(function (res) {
                if (!res.ok) throw new Error('HTTP ' + res.status);
                return res.arrayBuffer();
            }).then(function (buf) {
                clearTimeout(timer);
                resolve({ src: src, bytes: buf.byteLength });
            }).catch(function (err) {
                clearTimeout(timer);
                reject(err);
            });
        });
    }

    var rankPromise = null;
    function rankSources() {
        if (rankPromise) return rankPromise;
        var cached = null;
        try { cached = JSON.parse(sessionStorage.getItem(PROBE_KEY) || 'null'); } catch (e) { }
        if (cached && cached.at && Date.now() - cached.at < PROBE_TTL && Array.isArray(cached.order)) {
            var mapped = cached.order.map(function (id) {
                for (var i = 0; i < SOURCES.length; i++) if (SOURCES[i].id === id) return SOURCES[i];
                return null;
            }).filter(Boolean);
            if (mapped.length === SOURCES.length) {
                rankPromise = Promise.resolve(mapped);
                return rankPromise;
            }
        }
        rankPromise = new Promise(function (resolve) {
            var settled = false;
            function finish(order) {
                if (settled) return;
                settled = true;
                try { sessionStorage.setItem(PROBE_KEY, JSON.stringify({ at: Date.now(), order: order.map(function (s) { return s.id; }) })); } catch (e) { }
                resolve(order);
            }
            SOURCES.forEach(function (src) {
                probeSource(src).then(function () {
                    var rest = SOURCES.filter(function (s) { return s.id !== src.id; });
                    finish([src].concat(rest));
                }, function () { });
            });
            setTimeout(function () {
                if (settled) return;
                finish(SOURCES.slice());
            }, 2600);
            /* 探测期间若全部失败，最多等 2.6 秒就按默认顺序先试，避免白屏。 */
        });
        return rankPromise;
    }

    function fetchFromSource(src, path, onProgress, priority) {
        return new Promise(function (resolve, reject) {
            var ctrl = typeof AbortController === 'function' ? new AbortController() : null;
            var settled = false;
            var connectTimer = 0, stallTimer = 0, lastReport = 0;
            function clearTimers() { clearTimeout(connectTimer); clearTimeout(stallTimer); }
            function abort(err) {
                if (settled) return;
                settled = true;
                clearTimers();
                if (ctrl) { try { ctrl.abort(); } catch (e) { } }
                reject(err);
            }
            function kickStall() {
                clearTimeout(stallTimer);
                stallTimer = setTimeout(function () { abort(new Error(src.label + ' 响应超时')); }, 10000);
            }
            connectTimer = setTimeout(function () { abort(new Error(src.label + ' 连接超时')); }, 7000);
            kickStall();
            var init = {
                cache: 'no-store',
                credentials: src.base ? 'omit' : 'same-origin',
                mode: src.base ? 'cors' : 'same-origin',
                signal: ctrl ? ctrl.signal : undefined
            };
            if (priority) init.priority = priority;
            fetch(sourceUrl(src, path), init).then(function (res) {
                clearTimeout(connectTimer);
                if (!res.ok) throw new Error('HTTP ' + res.status);
                var total = Number(res.headers.get('Content-Length')) || 0;
                if (!res.body || !res.body.getReader) {
                    return res.arrayBuffer().then(function (buf) {
                        if (onProgress) onProgress(buf.byteLength, buf.byteLength);
                        return buf;
                    });
                }
                var reader = res.body.getReader();
                var chunks = [], loaded = 0;
                function pump() {
                    kickStall();
                    return reader.read().then(function (r) {
                        if (settled) { try { reader.cancel(); } catch (e) { } return null; }
                        if (r.done) {
                            var out = new Uint8Array(loaded), off = 0;
                            for (var i = 0; i < chunks.length; i++) { out.set(chunks[i], off); off += chunks[i].byteLength; }
                            if (onProgress) onProgress(loaded, total);
                            return out.buffer;
                        }
                        if (r.value && r.value.byteLength) {
                            loaded += r.value.byteLength;
                            chunks.push(r.value);
                            var now = Date.now();
                            if (onProgress && (now - lastReport > 120 || (total && loaded >= total))) {
                                lastReport = now;
                                onProgress(loaded, total);
                            }
                        }
                        return pump();
                    });
                }
                return pump();
            }).then(function (buf) {
                if (settled || !buf) return;
                settled = true;
                clearTimers();
                resolve(buf);
            }).catch(function (err) { abort(err); });
        });
    }

    /* 取文件字节：Cache Storage → 最快镜像 → 失败自动换下一个镜像。 */
    function fetchAssetBytes(path, opts) {
        opts = opts || {};
        return cacheGet(path).then(function (cached) {
            if (cached) {
                if (opts.onCached) opts.onCached(cached.byteLength);
                return cached;
            }
            return rankSources().then(function (order) {
                function tryNext(i, lastErr) {
                    if (i >= order.length) throw lastErr || new Error('所有下载线路都不可用');
                    var src = order[i];
                    if (i > 0 && opts.onRetry) opts.onRetry(src);
                    return fetchFromSource(src, path, opts.onProgress, opts.priority).then(function (buf) {
                        return cachePut(path, buf, opts.type).then(function () { return buf; });
                    }, function (err) {
                        return tryNext(i + 1, err);
                    });
                }
                return tryNext(0, null);
            });
        });
    }
    var KIND_LABEL = {
        md: 'Markdown', pdf: 'PDF', docx: 'Word', pptx: '幻灯片', ppt: 'PPT',
        image: '图片', text: '文本', file: '文件'
    };
    var EXT_KIND = {
        md: 'md', markdown: 'md', mdx: 'md',
        pdf: 'pdf',
        docx: 'docx', doc: 'docx',
        pptx: 'pptx', ppt: 'ppt',
        png: 'image', jpg: 'image', jpeg: 'image', gif: 'image', svg: 'image',
        webp: 'image', bmp: 'image', avif: 'image',
        txt: 'text', json: 'text', csv: 'text', js: 'text', ts: 'text',
        c: 'text', cpp: 'text', h: 'text', py: 'text', java: 'text', log: 'text'
    };
    var OFFICE = { docx: 1, pptx: 1, ppt: 1 };

    var libs = {};
    var pending = {};

    function once(key, factory) {
        if (libs[key]) return Promise.resolve(libs[key]);
        if (pending[key]) return pending[key];
        pending[key] = Promise.resolve()
            .then(factory)
            .then(function (v) { libs[key] = v; delete pending[key]; return v; })
            .catch(function (e) { delete pending[key]; throw e; });
        return pending[key];
    }

    function loadScript(src) {
        return once('script:' + src, function () {
            return new Promise(function (resolve, reject) {
                var el = document.createElement('script');
                el.src = src;
                el.async = true;
                el.onload = function () { resolve(true); };
                el.onerror = function () { reject(new Error('脚本加载失败：' + src)); };
                document.head.appendChild(el);
            });
        });
    }

    function loadStyle(href) {
        return once('style:' + href, function () {
            return new Promise(function (resolve) {
                if (document.querySelector('link[data-dv-style="' + href + '"]')) return resolve(true);
                var el = document.createElement('link');
                el.rel = 'stylesheet';
                el.href = href;
                el.setAttribute('data-dv-style', href);
                el.onload = function () { resolve(true); };
                el.onerror = function () { resolve(false); };
                document.head.appendChild(el);
            });
        });
    }

    var PDF_LIB = '/assets/vendor/docviewer/pdfjs/pdf.min.mjs';
    var PDF_WORKER = '/assets/vendor/docviewer/pdfjs/pdf.worker.min.mjs';
    var pdfWorkerUrl = '';
    var libStatus = null;

    function blobUrlOf(buf) {
        return URL.createObjectURL(new Blob([buf], { type: 'text/javascript' }));
    }

    function loadPdfLib() {
        return once('pdfjs', function () {
            var got = { lib: 0, worker: 0 }, total = { lib: 0, worker: 0 };
            function report() {
                if (!libStatus) return;
                var t = total.lib && total.worker ? total.lib + total.worker : 0;
                libStatus(got.lib + got.worker, t);
            }
            return Promise.all([
                fetchAssetBytes(PDF_LIB, {
                    type: 'text/javascript',
                    onProgress: function (l, t) { got.lib = l; if (t) total.lib = t; report(); }
                }),
                fetchAssetBytes(PDF_WORKER, {
                    type: 'text/javascript',
                    onProgress: function (l, t) { got.worker = l; if (t) total.worker = t; report(); }
                })
            ]).then(function (bufs) {
                libStatus = null;
                var libUrl = blobUrlOf(bufs[0]);
                pdfWorkerUrl = blobUrlOf(bufs[1]);
                return import(libUrl).then(function (mod) {
                    try { URL.revokeObjectURL(libUrl); } catch (e) { }
                    var lib = mod.getDocument ? mod : (mod.default || mod);
                    if (lib.GlobalWorkerOptions) {
                        lib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
                    }
                    return lib;
                }, function (err) {
                    try { URL.revokeObjectURL(libUrl); } catch (e) { }
                    throw err;
                });
            });
        });
    }

    function ensureViewerStyle() {
        if (document.querySelector('link[data-dv-core]')) return;
        var existing = document.querySelector('link[href*="doc-viewer.css"]');
        if (existing) { existing.setAttribute('data-dv-core', '1'); return; }
        var el = document.createElement('link');
        el.rel = 'stylesheet';
        el.href = '/assets/css/doc-viewer.css';
        el.setAttribute('data-dv-core', '1');
        document.head.appendChild(el);
    }

    function extOf(url) {
        var path = String(url || '').split('#')[0].split('?')[0];
        var m = /\.([a-z0-9]+)$/i.exec(path);
        return m ? m[1].toLowerCase() : '';
    }

    function kindOf(url) { return EXT_KIND[extOf(url)] || 'file'; }

    function esc(s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;')
            .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    function fmtSize(bytes) {
        if (!bytes) return '';
        if (bytes < 1024 * 1024) return Math.max(1, Math.round(bytes / 1024)) + ' KB';
        return (bytes / 1048576).toFixed(1) + ' MB';
    }

    /* 课件目录约定：docs/<路径>/<原文件名> 的预览版是同路径的 previews/<原文件名>.pdf */
    function previewOf(url) {
        var path = String(url || '').split('#')[0].split('?')[0];
        if (path.indexOf('/docs/') < 0) return '';
        return path.replace('/docs/', '/previews/').replace(/\.[^./]+$/, '.pdf');
    }

    function debounce(fn, ms) {
        var t = 0;
        return function () {
            var args = arguments;
            clearTimeout(t);
            t = setTimeout(function () { fn.apply(null, args); }, ms);
        };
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

    function renderMarkdown(text) {
        return loadScript(BASE + 'marked.umd.js').then(function () {
            var marked = window.marked;
            if (!marked) throw new Error('Markdown 解析器未就绪');
            if (typeof marked.parse !== 'function' && typeof marked.marked === 'function') marked = marked.marked;
            var html = marked.parse(text, { gfm: true, breaks: false, mangle: false, headerIds: false });
            if (typeof html !== 'string') throw new Error('Markdown 解析失败');
            return sanitize(html);
        });
    }

    function applyMath(root) {
        if (!/\$[^$\n]+\$|\\\(|\\\[/.test(root.textContent || '')) return Promise.resolve(false);
        return loadStyle(BASE + 'katex/katex.min.css')
            .then(function () { return loadScript(BASE + 'katex/katex.min.js'); })
            .then(function () { return loadScript(BASE + 'katex/auto-render.min.js'); })
            .then(function () {
                if (typeof window.renderMathInElement !== 'function') return false;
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
                return true;
            })
            .catch(function () { return false; });
    }

    function fetchText(url) {
        return fetch(url, { credentials: 'same-origin' }).then(function (res) {
            if (!res.ok) throw new Error('HTTP ' + res.status);
            return res.text();
        });
    }

    /* ---------------- Viewer ---------------- */

    function Viewer(host, opts) {
        opts = opts || {};
        var self = this;
        ensureViewerStyle();

        this.host = host;
        this.kind = 'md';
        this.url = '';
        this.original = '';
        this.preview = '';
        this.destroyed = false;
        this.doc = null;
        this.pages = [];
        this.zoom = 1;
        this.baseScale = 1;
        this.token = 0;

        host.classList.add('dv');
        host.innerHTML =
            '<div class="dv-bar">' +
                '<div class="dv-head"><span class="dv-name" data-role="name">—</span>' +
                '<span class="dv-tag" data-role="tag"></span></div>' +
                '<div class="dv-tools" data-role="tools">' +
                    '<span class="dv-note" data-role="note"></span>' +
                    '<a class="dv-btn" data-act="download" href="#" download>下载原件</a>' +
                    '<a class="dv-btn" data-act="newtab" href="#" target="_blank" rel="noopener">新窗口</a>' +
                    '<button type="button" class="dv-btn" data-act="full" title="全屏">全屏</button>' +
                '</div>' +
            '</div>' +
            '<div class="dv-stage" data-kind=""></div>' +
            '<div class="dv-status"><span class="dv-spin"></span><span data-role="msg">正在载入…</span></div>';

        this.stage = host.querySelector('.dv-stage');
        this.status = host.querySelector('.dv-status');
        this.tools = host.querySelector('[data-role="tools"]');
        this.nameEl = host.querySelector('[data-role="name"]');
        this.tagEl = host.querySelector('[data-role="tag"]');
        this.noteEl = host.querySelector('[data-role="note"]');
        this.dlEl = host.querySelector('[data-act="download"]');
        this.tabEl = host.querySelector('[data-act="newtab"]');

        host.addEventListener('click', function (ev) {
            var btn = ev.target.closest('[data-act]');
            if (!btn) return;
            var act = btn.getAttribute('data-act');
            if (act === 'full') self.toggleFull();
            else if (act === 'refresh') self.reload();
            else if (act === 'zoom-out') self.setZoom(self.zoom / 1.25);
            else if (act === 'zoom-in') self.setZoom(self.zoom * 1.25);
            else if (act === 'zoom-fit') self.setZoom(1);
        });

        this._onKey = function (ev) {
            if (ev.key === 'Escape' && self.overlay) {
                ev.preventDefault();
                DocViewer.close();
            }
        };
        document.addEventListener('keydown', this._onKey);

        this._onResize = debounce(function () { self.relayout(); }, 180);
        if (window.ResizeObserver) {
            this._ro = new ResizeObserver(this._onResize);
            this._ro.observe(this.stage);
        } else {
            window.addEventListener('resize', this._onResize);
        }

        if (opts.url) this.load(opts.url, opts);
    }

    Viewer.prototype.destroy = function () {
        this.destroyed = true;
        document.removeEventListener('keydown', this._onKey);
        if (this._ro) { this._ro.disconnect(); this._ro = null; }
        else window.removeEventListener('resize', this._onResize);
        if (this._io) { this._io.disconnect(); this._io = null; }
        if (this.doc) { try { this.doc.destroy(); } catch (e) { } this.doc = null; }
        this.pages = [];
        this.host.innerHTML = '';
        this.host.classList.remove('dv', 'dv-maximized');
    };

    Viewer.prototype.toggleFull = function () {
        if (document.fullscreenElement) {
            document.exitFullscreen && document.exitFullscreen();
            return;
        }
        if (this.host.requestFullscreen) this.host.requestFullscreen().catch(function () { });
        else this.host.classList.toggle('dv-maximized');
    };

    Viewer.prototype.setLoading = function (msg, pct) {
        this.status.hidden = false;
        var bar = '';
        if (typeof pct === 'number' && isFinite(pct)) {
            var w = Math.max(0, Math.min(100, pct));
            bar = '<span class="dv-progress"><i style="width:' + w.toFixed(1) + '%"></i></span>';
        }
        this.status.innerHTML = '<span class="dv-spin"></span><span data-role="msg">' + esc(msg || '正在载入…') + '</span>' + bar;
    };

    Viewer.prototype.setProgress = function (label, loaded, total) {
        var kb = function (n) {
            if (n < 1048576) return Math.max(1, Math.round(n / 1024)) + ' KB';
            return (n / 1048576).toFixed(1) + ' MB';
        };
        if (total && loaded <= total * 1.03) {
            var pct = Math.min(100, loaded / total * 100);
            this.setLoading(label + ' · ' + kb(loaded) + ' / ' + kb(total) + '（' + Math.round(pct) + '%）', pct);
        } else {
            this.setLoading(label + ' · 已下载 ' + kb(loaded));
        }
    };

    Viewer.prototype.reload = function () {
        if (!this._last) return;
        this.load(this._last.url, this._last.opts);
    };

    Viewer.prototype.ready = function () {
        this.status.hidden = true;
        this.status.innerHTML = '';
    };

    Viewer.prototype.fireReady = function () {
        if (this.destroyed) return;
        var cb = this.onReady;
        if (typeof cb === 'function') {
            this.onReady = null;
            try { cb(); } catch (e) { }
        }
    };

    Viewer.prototype.setChrome = function (kind, tag, note) {
        this.kind = kind;
        this.stage.setAttribute('data-kind', kind);
        this.tagEl.textContent = tag || KIND_LABEL[kind] || '';
        this.noteEl.textContent = note || '';
    };

    Viewer.prototype.setFiles = function (original, openUrl) {
        this.original = original || '';
        this.url = openUrl || original || '';
        if (this.dlEl) this.dlEl.setAttribute('href', this.original || '#');
        if (this.tabEl) this.tabEl.setAttribute('href', this.url || '#');
    };

    Viewer.prototype.fail = function (err, hint, showRetry) {
        this.stage.innerHTML =
            '<div class="dv-fallback">' +
                '<b>' + esc(hint || '这个文件没能显示') + '</b>' +
                '<span>' + esc((err && err.message) || '') + '</span>' +
                '<span>可以先下载原文件，用本机 Office / WPS 打开。' +
                (this.original ? ' <a href="' + esc(this.original) + '" download>下载 ' + esc(this.original.split('/').pop()) + '</a>' : '') +
                '</span>' +
                (showRetry !== false ? '<button type="button" class="dv-btn dv-retry" data-act="refresh">重新加载</button>' : '') +
            '</div>';
        this.ready();
    };

    /* ---------------- PDF（pdf.js 引擎 + 本站页面卡片） ---------------- */

    Viewer.prototype.renderPdf = function (url, tag, failHint) {
        var self = this;
        var token = ++this.token;
        this.pages = [];
        this.clearPdf();
        this.setChrome('pdf', tag || 'PDF', '');
        var libReady = false;
        var libGot = { loaded: 0, total: 0 };
        var fileState = { loaded: 0, total: 0, cached: false };
        var parsing = false;

        function paint() {
            if (self.destroyed || token !== self.token) return;
            if (!libReady) {
                if (libGot.loaded) self.setProgress('正在并行加载 · 解析器', libGot.loaded, libGot.total);
                else self.setLoading('正在并行加载解析器与文档…');
                return;
            }
            if (parsing) return;
            if (fileState.cached) {
                self.setLoading('正在从本地缓存打开（' + (fileState.loaded / 1048576).toFixed(1) + ' MB）…');
            } else if (fileState.loaded) {
                self.setProgress('正在下载 PDF', fileState.loaded, fileState.total);
            } else {
                self.setLoading('正在连接文档…');
            }
        }

        libStatus = function (loaded, total) {
            libGot.loaded = loaded;
            libGot.total = total;
            paint();
        };
        this.setLoading('正在并行加载解析器与文档…');

        /* 解析器（主程序 + Worker）与当前 PPT / PDF 预览同时开始下载，耗时取最慢的一项而不是相加。 */
        var libPromise = loadPdfLib().then(function (lib) {
            libReady = true;
            paint();
            return lib;
        });
        var filePromise = fetchAssetBytes(url, {
            type: 'application/pdf',
            onCached: function (bytes) {
                fileState.cached = true;
                fileState.loaded = bytes;
                fileState.total = bytes;
                paint();
            },
            onProgress: function (loaded, total) {
                fileState.loaded = loaded;
                fileState.total = total;
                paint();
            },
            onRetry: function (src) {
                if (self.destroyed || token !== self.token) return;
                if (libReady && !parsing) self.setLoading('当前线路不通，正在切换「' + src.label + '」…');
            }
        });

        Promise.all([libPromise, filePromise])
            .then(function (results) {
                var lib = results[0], buf = results[1];
                if (self.destroyed || token !== self.token) return null;
                parsing = true;
                self.setLoading('正在解析 PDF（' + (buf.byteLength / 1048576).toFixed(1) + ' MB）…');
                return lib.getDocument({
                    data: new Uint8Array(buf),
                    cMapUrl: BASE + 'pdfjs/cmaps/',
                    cMapPacked: true,
                    standardFontDataUrl: BASE + 'pdfjs/standard_fonts/'
                }).promise;
            })
            .then(function (doc) {
                if (!doc) return;
                if (self.destroyed || token !== self.token) { try { doc.destroy(); } catch (e) { } return; }
                self.doc = doc;
                return self.buildPages(token);
            })
            .catch(function (err) {
                if (self.destroyed || token !== self.token) return;
                self.fail(err, failHint || 'PDF 载入失败');
            });
    };

    Viewer.prototype.clearPdf = function () {
        if (this._io) { this._io.disconnect(); this._io = null; }
        this.stage.innerHTML = '';
        this.stage.classList.remove('dv-pdf-scroll');
    };

    Viewer.prototype.buildPages = function (token) {
        var self = this;
        var doc = this.doc;
        if (!doc) return Promise.resolve();
        var total = doc.numPages;
        var first = null;

        return doc.getPage(1).then(function (page) {
            first = page;
            var vp = page.getViewport({ scale: 1 });
            self.pageRatio = vp.width / vp.height;
            self.baseScale = self.fitScale(vp.width);

            var frag = document.createDocumentFragment();
            var chain = Promise.resolve();
            var index = 0;

            function next() {
                index += 1;
                if (index > total) return Promise.resolve();
                if (self.destroyed || token !== self.token) return Promise.resolve();
                if (index === 1 || index % 8 === 0 || index === total) {
                    self.setLoading('正在排版页面 ' + index + ' / ' + total + '…', index / total * 100);
                }
                return doc.getPage(index).then(function (p) {
                    var v = p.getViewport({ scale: self.baseScale * self.zoom });
                    var shell = document.createElement('div');
                    shell.className = 'dv-page';
                    shell.setAttribute('data-page', String(index));
                    shell.style.width = Math.round(v.width) + 'px';
                    var canvas = document.createElement('canvas');
                    canvas.className = 'dv-page-canvas';
                    shell.appendChild(canvas);
                    var num = document.createElement('span');
                    num.className = 'dv-page-num';
                    num.textContent = index + ' / ' + total;
                    shell.appendChild(num);
                    frag.appendChild(shell);
                    self.pages.push({ el: shell, canvas: canvas, num: index, rendered: 0, task: null });
                    return next();
                });
            }

            return chain.then(next).then(function () {
                if (self.destroyed || token !== self.token) return;
                self.stage.appendChild(frag);
                self.stage.classList.add('dv-pdf-scroll');
                self.noteEl.textContent = '共 ' + total + ' 页';
                self.mountZoom();
                self.observePages();
                self.relayout();
                self.ready();
                self.fireReady();
            });
        });
    };

    Viewer.prototype.fitScale = function (pageWidth) {
        var pad = this.kind === 'pdf' ? 0 : 0;
        var avail = Math.max(240, this.stage.clientWidth - pad - 4);
        var scale = avail / pageWidth;
        return Math.min(scale, 2.2);
    };

    Viewer.prototype.mountZoom = function () {
        if (this.host.querySelector('[data-act="zoom-out"]')) return;
        var box = document.createElement('div');
        box.className = 'dv-zoom';
        box.innerHTML =
            '<button type="button" class="dv-btn" data-act="zoom-out" title="缩小">−</button>' +
            '<button type="button" class="dv-btn dv-zoom-val" data-act="zoom-fit" title="适应宽度">100%</button>' +
            '<button type="button" class="dv-btn" data-act="zoom-in" title="放大">+</button>';
        this.tools.insertBefore(box, this.noteEl);
    };

    Viewer.prototype.setZoom = function (next) {
        if (this.kind !== 'pdf' || !this.doc) return;
        var clamped = Math.min(3, Math.max(0.5, next));
        if (Math.abs(clamped - this.zoom) < 0.01) return;
        this.zoom = clamped;
        this.relayout();
    };

    Viewer.prototype.updateZoomLabel = function () {
        var val = this.host.querySelector('.dv-zoom-val');
        if (val) val.textContent = Math.round(this.zoom * 100) + '%';
        if (this.noteEl && this.doc) {
            this.noteEl.textContent = '共 ' + this.doc.numPages + ' 页';
        }
    };

    /* 缩放 / 容器尺寸变化：重排页面卡片，已渲染的按新尺度重画 */
    Viewer.prototype.relayout = function () {
        var self = this;
        if (this.kind !== 'pdf' || !this.doc || !this.pages.length) return;
        var token = this.token;
        var first = this.pages[0];
        this.doc.getPage(1).then(function (p) {
            if (self.destroyed || token !== self.token) return;
            var vp = p.getViewport({ scale: 1 });
            self.baseScale = self.fitScale(vp.width);
            var scale = self.baseScale * self.zoom;
            var w = Math.round(vp.width * scale);
            var h = Math.round(vp.height * scale);
            self.pages.forEach(function (rec) {
                rec.el.style.width = w + 'px';
                rec.el.style.height = h + 'px';
                if (rec.rendered !== scale) {
                    rec.rendered = 0;
                    rec.pending = 0;
                    if (rec.task) { try { rec.task.cancel(); } catch (e) { } rec.task = null; }
                    rec.el.classList.remove('is-rendered');
                }
            });
            self.updateZoomLabel();
            self.renderVisible();
        });
    };

    Viewer.prototype.observePages = function () {
        var self = this;
        if (this._io) this._io.disconnect();
        if (!('IntersectionObserver' in window)) {
            this.pages.forEach(function (rec) { self.renderPage(rec); });
            return;
        }
        this._io = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (!entry.isIntersecting) return;
                var rec = self.pages[Number(entry.target.getAttribute('data-page')) - 1];
                if (rec) self.renderPage(rec);
            });
        }, { root: this.stage, rootMargin: '600px 0px' });
        this.pages.forEach(function (rec) { self._io.observe(rec.el); });
    };

    Viewer.prototype.renderVisible = function () {
        var self = this;
        var top = this.stage.scrollTop;
        var bottom = top + this.stage.clientHeight + 600;
        this.pages.forEach(function (rec) {
            var y = rec.el.offsetTop;
            if (y + rec.el.offsetHeight < top - 600 || y > bottom) return;
            self.renderPage(rec);
        });
    };

    Viewer.prototype.renderPage = function (rec) {
        var self = this;
        if (!this.doc || !rec) return;
        var scale = this.baseScale * this.zoom;
        if (rec.rendered === scale && rec.canvas.width) return;
        if (rec.pending === scale) return;
        if (rec.task) { try { rec.task.cancel(); } catch (e) { } rec.task = null; }
        rec.pending = scale;
        var token = this.token;

        this.doc.getPage(rec.num).then(function (page) {
            if (self.destroyed || token !== self.token) { rec.pending = 0; return; }
            /* 一次只画一遍：先在内存里按 dpr 分辨率出图，再交给 CSS 缩放，避免半像素模糊 */
            var dpr = Math.min(window.devicePixelRatio || 1, 2);
            var vp = page.getViewport({ scale: scale * dpr });
            var canvas = rec.canvas;
            canvas.width = Math.floor(vp.width);
            canvas.height = Math.floor(vp.height);
            canvas.style.width = Math.round(vp.width / dpr) + 'px';
            canvas.style.height = Math.round(vp.height / dpr) + 'px';
            rec.el.style.width = Math.round(vp.width / dpr) + 'px';
            rec.el.style.height = Math.round(vp.height / dpr) + 'px';
            var ctx = canvas.getContext('2d');
            var task = page.render({ canvasContext: ctx, viewport: vp });
            rec.task = task;
            return task.promise.then(function () {
                rec.task = null;
                rec.pending = 0;
                if (self.destroyed || token !== self.token) return;
                rec.rendered = scale;
                rec.el.classList.add('is-rendered');
            }, function () {
                rec.task = null;
                rec.pending = 0;
            });
        }).catch(function () { rec.pending = 0; });
    };

    /* ---------------- 其它格式 ---------------- */

    Viewer.prototype.renderMarkdown = function (url) {
        var self = this;
        this.setChrome('md', 'Markdown', '');
        this.setLoading('正在排版 Markdown…');
        fetchText(url)
            .then(renderMarkdown)
            .then(function (html) {
                if (self.destroyed) return;
                self.stage.innerHTML = '<article class="dv-md">' + html + '</article>';
                return applyMath(self.stage.querySelector('.dv-md')).then(function () { self.ready(); self.fireReady(); });
            })
            .catch(function (err) { self.fail(err, 'Markdown 载入失败'); });
    };

    Viewer.prototype.renderImage = function (url) {
        var self = this;
        this.setChrome('image', '图片', '');
        this.setLoading('正在载入图片…');
        this.stage.innerHTML = '<div class="dv-image" data-zoom="fit"><img src="' + esc(url) + '" alt=""></div>';
        var img = this.stage.querySelector('img');
        var box = this.stage.querySelector('.dv-image');
        img.addEventListener('load', function () {
            var wide = img.naturalWidth > box.clientWidth;
            box.setAttribute('data-zoom', wide ? 'fit' : 'actual');
            self.noteEl.textContent = img.naturalWidth + ' × ' + img.naturalHeight;
            self.ready();
            self.fireReady();
        });
        img.addEventListener('error', function () { self.fail(null, '图片载入失败'); });
        box.addEventListener('click', function () {
            box.setAttribute('data-zoom', box.getAttribute('data-zoom') === 'fit' ? 'actual' : 'fit');
        });
    };

    Viewer.prototype.renderText = function (url) {
        var self = this;
        this.setChrome('text', '文本', '');
        this.setLoading('正在载入文本…');
        fetchText(url)
            .then(function (text) {
                if (self.destroyed) return;
                self.stage.innerHTML = '<pre class="dv-text">' + esc(text) + '</pre>';
                self.ready();
                self.fireReady();
            })
            .catch(function (err) { self.fail(err, '文本载入失败'); });
    };

    Viewer.prototype.renderOffice = function (url, kind) {
        var self = this;
        var label = KIND_LABEL[kind] || '文件';
        this.setChrome(kind, label + ' · PDF 预览', '');
        if (!this.preview) {
            this.fail(new Error('这里没有 ' + label + ' 的 PDF 预览。'), '这份 ' + label + ' 需要下载后查看');
            return;
        }
        /* 不再先发 HEAD 探测预览是否存在：多一次跨洋往返就多几秒，缺文件时下载阶段会报错。 */
        this.renderPdf(self.preview, label + ' · PDF 预览', '这份 ' + label + ' 的预览没能载入，可下载原件查看');
    };

    Viewer.prototype.renderFile = function (url, kind) {
        this.setChrome(kind || 'file', KIND_LABEL[kind] || '文件', '');
        this.fail(new Error('浏览器无法直接排版 .' + extOf(url) + ' 文件。'), '这个格式需要下载后查看');
    };

    Viewer.prototype.load = function (url, opts) {
        opts = opts || {};
        url = String(url || '');
        this._last = { url: url, opts: opts };
        this.onReady = typeof opts.onReady === 'function' ? opts.onReady : null;
        var kind = opts.kind || kindOf(url);
        if (this.doc) { try { this.doc.destroy(); } catch (e) { } this.doc = null; }
        this.token += 1;
        this.destroyed = false;
        this.pages = [];
        this.zoom = 1;
        this.nameEl.textContent = opts.title || decodeURIComponent(url.split('/').pop() || url);
        this.nameEl.title = this.nameEl.textContent;
        this.preview = (!opts.preview && OFFICE[kind]) ? previewOf(url) : (opts.preview || '');
        if (OFFICE[kind]) this.setFiles(url, this.preview || url);
        else this.setFiles(url, url);
        var zoomBox = this.host.querySelector('.dv-zoom');
        if (zoomBox) zoomBox.remove();

        if (kind === 'md') return this.renderMarkdown(url);
        if (kind === 'pdf') return this.renderPdf(url, 'PDF');
        if (kind === 'image') return this.renderImage(url);
        if (kind === 'text') return this.renderText(url);
        if (OFFICE[kind]) return this.renderOffice(url, kind);
        return this.renderFile(url, kind);
    };

    /* ---------------- 弹层 / 声明式绑定 ---------------- */

    var DocViewer = {
        mount: function (host, opts) { return new Viewer(host, opts || {}); },

        open: function (url, opts) {
            opts = opts || {};
            if (this._overlay && this._overlay.viewer) {
                this._overlay.viewer.load(url, opts);
                return this._overlay.viewer;
            }
            ensureViewerStyle();
            var el = document.createElement('div');
            el.className = 'dv-overlay';
            el.setAttribute('role', 'dialog');
            el.setAttribute('aria-modal', 'true');
            var box = document.createElement('div');
            box.className = 'dv dv-overlay-box';
            var close = document.createElement('button');
            close.type = 'button';
            close.className = 'dv-btn dv-close';
            close.textContent = '关闭';
            close.setAttribute('aria-label', '关闭');
            box.appendChild(close);
            el.appendChild(box);
            document.body.appendChild(el);
            document.documentElement.style.overflow = 'hidden';

            var viewer = new Viewer(box, { url: url, title: opts.title, preview: opts.preview, kind: opts.kind });
            viewer.overlay = true;
            this._overlay = { el: el, box: box, viewer: viewer };

            var self = this;
            close.addEventListener('click', function () { self.close(); });
            el.addEventListener('click', function (ev) { if (ev.target === el) self.close(); });
            return viewer;
        },

        close: function () {
            if (!this._overlay) return;
            var el = this._overlay.el;
            if (this._overlay.viewer) this._overlay.viewer.destroy();
            el.remove();
            document.documentElement.style.overflow = '';
            this._overlay = null;
        },

        bind: function (root) {
            (root || document).querySelectorAll('[data-doc-viewer]').forEach(function (a) {
                if (a.dataset.dvBound) return;
                a.dataset.dvBound = '1';
                a.addEventListener('click', function (ev) {
                    ev.preventDefault();
                    DocViewer.open(a.getAttribute('href'), {
                        title: a.getAttribute('data-title') || a.textContent.trim(),
                        preview: a.getAttribute('data-preview') || ''
                    });
                });
            });
        },

        detect: kindOf,
        label: function (kind) { return KIND_LABEL[kind] || ''; },
        previewOf: previewOf,
        /* 低优先级后台预取（当前文件加载完之后，再预热同分类的 PPT/PDF 预览） */
        prefetch: function (url) {
            if (!url) return Promise.resolve();
            return fetchAssetBytes(url, { type: 'application/pdf', priority: 'low' }).catch(function () { });
        },
        formatSize: fmtSize,
        escape: esc
    };

    window.DocViewer = DocViewer;

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function () { DocViewer.bind(); });
    } else {
        DocViewer.bind();
    }
})();
