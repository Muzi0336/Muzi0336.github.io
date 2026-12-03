/* Notice detail renderer for ?id=<noticeId>#<stageId>. */
(function () {
  'use strict';

  var main = document.querySelector('[data-notice-detail]');
  if (!main) return;
  var dataApi = window.NoticesData;
  var scheduleApi = window.ContestSchedule;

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

  function href(value) {
    var raw = String(value || '').trim();
    if (!raw) return '';
    if (dataApi && dataApi.resolveHref) return dataApi.resolveHref(raw);
    if (/^(?:javascript|data|vbscript|file|blob):/i.test(raw) ||
        /^[\\/]{2}/.test(raw) || raw.indexOf('\\') >= 0) return '';
    if (/^(?:https?:|#)/i.test(raw)) return raw;
    return /^[a-z][a-z0-9+.-]*:/i.test(raw) ? '' : raw;
  }

  function formatDate(value) {
    if (!value) return '';
    if (scheduleApi && scheduleApi.formatDate) {
      try {
        return scheduleApi.formatDate(value);
      } catch (error) {
        /* Fall through. */
      }
    }
    var date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);
    return new Intl.DateTimeFormat('zh-CN', {
      timeZone: 'Asia/Shanghai',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: /T|\d{2}:\d{2}/.test(String(value)) ? '2-digit' : undefined,
      minute: /T|\d{2}:\d{2}/.test(String(value)) ? '2-digit' : undefined,
      hour12: false
    }).format(date).replace(/\//g, '.');
  }

  function stageDate(stage) {
    var start = stage.start || stage.at;
    var end = stage.end;
    if (start && end && String(start).slice(0, 10) !== String(end).slice(0, 10)) {
      return formatDate(start) + ' 至 ' + formatDate(end);
    }
    if (start) {
      var time = String(end || '').match(/T(\d{2}:\d{2})/);
      return formatDate(start) + (time ? '—' + time[1] : '');
    }
    return stage.text || '时间待公布';
  }

  function queryNoticeId() {
    try {
      return new URL(window.location.href).searchParams.get('id') || '';
    } catch (error) {
      var match = String(window.location.search || '').match(/[?&]id=([^&#]+)/);
      return match ? decodeURIComponent(match[1]) : '';
    }
  }

  function currentStageId() {
    var raw = String(window.location.hash || '').slice(1);
    if (!raw) return '';
    try {
      return decodeURIComponent(raw);
    } catch (error) {
      return raw;
    }
  }

  function recordFromHistory(id) {
    if (!dataApi || typeof dataApi.historyEntries !== 'function') return null;
    var records = dataApi.historyEntries().filter(function (entry) {
      return entry.noticeId === id;
    });
    if (!records.length) return null;
    return {
      id: id,
      title: records[0].title,
      summary: records[0].summary || '',
      contestName: records[0].contestName,
      trackName: records[0].trackName,
      source: records[0].source,
      noticeHref: records[0].noticeHref,
      stages: records.map(function (entry) {
        return {
          id: entry.stageId,
          label: entry.label,
          phase: entry.phase,
          start: entry.start,
          end: entry.end,
          at: entry.at,
          text: entry.text,
          detail: entry.summary,
          noticeHref: entry.noticeHref,
          source: entry.source,
          contest: entry.contest,
          track: entry.track
        };
      })
    };
  }

  function practiceHref(notice, stage) {
    var contestId = stage.contestId || notice.contestId;
    var trackId = stage.trackId || notice.trackId;
    var track = stage.track || (dataApi && dataApi.trackFor &&
      dataApi.trackFor(contestId, trackId)) || notice.track;
    var contest = stage.contest || notice.contest ||
      (dataApi && dataApi.contestById && dataApi.contestById(contestId));
    var links = [
      track && track.practice,
      contest && contest.practice,
      track && track.detail,
      contest && contest.detail,
      track && track.entry,
      contest && contest.entry
    ];
    for (var index = 0; index < links.length; index += 1) {
      var link = links[index];
      if (link && link.href) return { href: href(link.href), label: link.label || '查看赛事资料' };
    }
    return null;
  }

  function statusLabel(status) {
    return dataApi && dataApi.statusLabel
      ? dataApi.statusLabel(status)
      : (status || '状态待确认');
  }

  function relationLabel(type) {
    var labels = {
      supersedes: '替代',
      amends: '更正',
      corrects: '更正',
      withdraws: '撤回',
      'relates-to': '关联'
    };
    return labels[String(type || '')] || '关联';
  }

  function evidenceMarkup(evidence) {
    if (!evidence || typeof evidence !== 'object') return '';
    var locator = href(evidence.locator);
    var location = [];
    if (evidence.page) location.push('第 ' + escapeHtml(String(evidence.page)) + ' 页');
    if (evidence.paragraph) location.push('第 ' + escapeHtml(String(evidence.paragraph)) + ' 段');
    if (evidence.image) location.push('图片 ' + escapeHtml(String(evidence.image)));
    var verification = evidence.verification && evidence.verification.status
      ? '<span>核验：' + escapeHtml(evidence.verification.status) + '</span>'
      : '';
    return '<details class="verify-note"><summary>字段依据</summary>' +
      '<p>' + escapeHtml(evidence.label || evidence.kind || '官方来源') +
      (location.length ? ' · ' + location.join(' · ') : '') + '</p>' +
      (evidence.excerpt ? '<blockquote>' + escapeHtml(evidence.excerpt) + '</blockquote>' : '') +
      '<p>' + (locator
        ? '<a href="' + escapeHtml(locator) + '" target="_blank" rel="noopener noreferrer">' +
          escapeHtml(evidence.locator) + '</a>'
        : escapeHtml(evidence.locator || '未提供定位')) + verification + '</p></details>';
  }

  function stageMarkup(notice, stage, activeId) {
    var active = activeId === stage.id;
    var detailLink = href(stage.noticeHref || notice.noticeHref) ||
      (dataApi && dataApi.detailHref(notice.id, stage.id));
    var practice = practiceHref(notice, stage);
    var contest = dataApi && dataApi.contestById && dataApi.contestById(stage.contestId);
    var track = dataApi && dataApi.trackFor && dataApi.trackFor(stage.contestId, stage.trackId);
    var context = [contest && contest.name, track && track.name].filter(Boolean).join(' · ');
    return '<section class="notice-detail-stage' + (active ? ' is-current' : '') +
      '" id="' + escapeHtml(stage.id) + '" data-stage-id="' + escapeHtml(stage.id) + '">' +
      '<header><span>' + escapeHtml(context || '赛事阶段') + ' · ' +
      escapeHtml(dataApi && dataApi.phaseLabel
        ? dataApi.phaseLabel(stage.phase)
        : (stage.phase || '赛事节点')) + '</span><h3>' + escapeHtml(stage.label) +
      '</h3><time>' + escapeHtml(stageDate(stage)) + '</time><b>' +
      escapeHtml(statusLabel(stage.status)) + '</b></header>' +
      (stage.detail ? '<p>' + escapeHtml(stage.detail) + '</p>' : '') +
      '<div class="notice-detail-stage-links">' +
      (detailLink ? '<a href="' + escapeHtml(detailLink) + '">本节点链接</a>' : '') +
      (practice ? '<a href="' + escapeHtml(practice.href) + '">' +
        escapeHtml(practice.label) + '</a>' : '') + '</div>' +
      evidenceMarkup(stage.evidence) + '</section>';
  }

  function renderError(message) {
    main.innerHTML = '<div class="portal-empty" role="alert"><b>通知详情暂不可用</b><span>' +
      escapeHtml(message || '通知索引尚未读取成功，请稍后重试。') + '</span>' +
      '<a href="' + escapeHtml(href('contests.html#notice-archive')) + '">返回通知档案</a></div>';
  }

  function materialMarkup(notice) {
    return (notice.materials || []).map(function (ref, index) {
      return '<details class="notice-detail-material" data-material-index="' + index + '">' +
        '<summary>' + escapeHtml(ref.label || '采集正文') + '</summary>' +
        '<div data-material-body></div></details>';
    }).join('');
  }

  function bindMaterials(notice) {
    if (!(notice.materials || []).length) return;
    main.querySelectorAll('[data-material-index]').forEach(function (element) {
      element.addEventListener('toggle', function () {
        if (!element.open || element.dataset.loading === '1') return;
        element.dataset.loading = '1';
        var target = element.querySelector('[data-material-body]');
        var ref = notice.materials[Number(element.dataset.materialIndex)];
        var controller = new AbortController();
        var timer = setTimeout(function () { controller.abort(); }, 15000);
        target.textContent = '正在读取正文…';
        fetch(new URL(ref.path, window.location.href).href, { signal: controller.signal, cache: 'no-store' })
          .then(function (response) {
            if (!response.ok) throw new Error('正文读取失败');
            return response.text();
          }).then(function (text) {
            return window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text.replace(/\r\n?/g, '\n')))
              .then(function (bytes) {
                var hash = Array.from(new Uint8Array(bytes)).map(function (value) {
                  return value.toString(16).padStart(2, '0');
                }).join('');
                if (hash !== ref.sha256) throw new Error('正文校验失败');
                return JSON.parse(text);
              });
          }).then(function (material) {
            if (material.schemaVersion !== 1 || !Array.isArray(material.blocks)) throw new Error('正文格式无效');
            target.replaceChildren();
            material.blocks.forEach(function (block) {
              var paragraph = document.createElement('p');
              paragraph.style.whiteSpace = 'pre-wrap';
              paragraph.textContent = (block.page ? '第 ' + block.page + ' 页\n' : '') + block.text;
              target.appendChild(paragraph);
            });
          }).catch(function (error) {
            target.textContent = error.message + '，可重新展开重试或查看官方原文。';
            element.dataset.loading = '0';
          }).finally(function () { clearTimeout(timer); });
      });
    });
  }

  function render() {
    var id = queryNoticeId();
    if (!id) {
      renderError('链接缺少通知编号。');
      return;
    }
    var notice = dataApi && dataApi.noticeById ? dataApi.noticeById(id) : null;
    if (!notice) notice = recordFromHistory(id);
    if (!notice) {
      var current = dataApi && dataApi.get ? dataApi.get() : null;
      renderError(current && current.error
        ? current.error.message
        : '没有找到这条通知，可能已被移动或索引尚未更新。');
      return;
    }
    var activeId = currentStageId();
    var contest = notice.contest || (dataApi && dataApi.contestById && dataApi.contestById(notice.contestId));
    var track = notice.track || (dataApi && dataApi.trackFor &&
      dataApi.trackFor(notice.contestId, notice.trackId));
    var source = notice.source;
    var sourceMarkup = '';
    if (source && source.label) {
      sourceMarkup = source.href
        ? '<a href="' + escapeHtml(href(source.href)) + '" target="_blank" ' +
          'rel="noopener noreferrer">' + escapeHtml(source.label) + '</a>'
        : escapeHtml(source.label);
    }
    var officialUrl = href(notice.url);
    if (officialUrl && (!source || !source.href ||
        href(source.href) !== officialUrl)) {
      sourceMarkup += (sourceMarkup ? ' · ' : '') + '<a href="' +
        escapeHtml(officialUrl) + '" target="_blank" rel="noopener noreferrer">官方原文</a>';
    }
    var archiveHref = href('assets/notices/archive/' + encodeURIComponent(id) + '.md');
    var attachments = Array.isArray(notice.attachments) ? notice.attachments : [];
    var attachmentMarkup = attachments.map(function (attachment) {
      var attachmentHref = href(attachment.href);
      return attachmentHref
        ? '<a href="' + escapeHtml(attachmentHref) + '" target="_blank" ' +
          'rel="noopener noreferrer">' + escapeHtml(attachment.label) + '</a>'
        : '';
    }).join('');
    var related = Array.isArray(notice.related) ? notice.related : [];
    var relatedMarkup = related.map(function (link) {
      var relatedHref = href(link.href);
      return relatedHref
        ? '<a href="' + escapeHtml(relatedHref) + '">' + escapeHtml(link.label) + '</a>'
        : '';
    }).join('');
    var relations = Array.isArray(notice.relations) ? notice.relations : [];
    var relationMarkup = relations.map(function (relation) {
      var relationHref = href(relation.href);
      var label = relation.targetTitle || relation.label || relation.noticeId || '相关通知';
      return relationHref
        ? '<a href="' + escapeHtml(relationHref) + '">' +
          escapeHtml(relationLabel(relation.type) + ' · ' + label) + '</a>'
        : '';
    }).join('');
    var revisions = Array.isArray(notice.revisions) ? notice.revisions : [];
    var history = Array.isArray(notice.history) ? notice.history : [];
    var historyByRevision = {};
    history.forEach(function (entry) {
      historyByRevision[String(entry.revision)] = Array.isArray(entry.changes)
        ? entry.changes
        : [];
    });
    function historyValue(value) {
      return value === null || value === undefined || value === ''
        ? '未设置'
        : String(value);
    }
    var revisionMarkup = revisions.map(function (revision) {
      var changes = historyByRevision[String(revision.revision)] || [];
      return '<li><b>修订 ' + escapeHtml(String(revision.revision)) + '</b>' +
        '<span>' + escapeHtml(statusLabel(revision.status)) + '</span>' +
        (revision.recordedAt ? '<time>' + escapeHtml(formatDate(revision.recordedAt)) +
          '</time>' : revision.archivedAt ? '<time>本站收录/迁入 · ' +
          escapeHtml(formatDate(revision.archivedAt)) + '</time>' : '') +
        (changes.length ? '<ul class="notice-detail-history">' + changes.map(function (change) {
          return '<li><code>' + escapeHtml(change.field) + '</code><del>' +
            escapeHtml(historyValue(change.from)) + '</del><ins>' +
            escapeHtml(historyValue(change.to)) + '</ins></li>';
        }).join('') + '</ul>' : '') + '</li>';
    }).join('');
    var stages = Array.isArray(notice.stages) ? notice.stages : [];
    main.innerHTML = '<article class="notice-detail-article"><header class="notice-detail-head">' +
      '<p class="notice-detail-kicker">' + escapeHtml(notice.contestName || contest && contest.name ||
        '赛事通知') + (notice.trackName || track && track.name
        ? ' · ' + escapeHtml(notice.trackName || track.name)
        : '') + '</p><h1>' + escapeHtml(notice.title || '赛事通知') + '</h1>' +
      (notice.summary ? '<p class="notice-detail-summary">' + escapeHtml(notice.summary) + '</p>' : '') +
      '<p class="notice-detail-revision">修订 ' + escapeHtml(String(notice.revision || 1)) +
      ' · ' + escapeHtml(statusLabel(notice.status)) + '</p>' +
      '<div class="notice-detail-actions"><a class="portal-button secondary" href="' +
      escapeHtml(href('contests.html#notice-archive')) + '">返回通知档案</a>' +
      (officialUrl ? '<a class="text-link" href="' +
        escapeHtml(officialUrl) + '" target="_blank" rel="noopener noreferrer">官方原文</a>' : '') +
      (archiveHref ? '<a class="text-link" href="' +
        escapeHtml(archiveHref) + '">本站归档 Markdown</a>' : '') + '</div>' +
      '<p class="notice-detail-source">来源：' + (sourceMarkup || '待补充') +
      (notice.archivedAt ? ' · 本站收录/迁入：' +
        escapeHtml(formatDate(notice.archivedAt)) + '（非官方发布时间）' : '') +
      '</p></header>' +
      (attachmentMarkup ? '<div class="notice-detail-attachments"><b>附件</b>' +
        attachmentMarkup + '</div>' : '') +
      materialMarkup(notice) +
      (revisionMarkup ? '<section class="notice-detail-revisions"><h2>修订记录</h2><ol>' +
        revisionMarkup + '</ol></section>' : '') +
      '<nav class="notice-detail-stage-nav" aria-label="通知阶段">' +
      stages.map(function (stage) {
        return '<a href="#' + escapeHtml(encodeURIComponent(stage.id)) + '">' +
          escapeHtml(stage.label) + '</a>';
      }).join('') + '</nav><div class="notice-detail-stages">' +
      stages.map(function (stage) {
        return stageMarkup(notice, stage, activeId);
      }).join('') + '</div>' +
      '<aside class="notice-detail-related"><h2>关联入口</h2><div class="notice-detail-related-links">' +
      '<a href="' + escapeHtml(href('contests.html#practice')) + '">赛事与内容目录</a>' +
      '<a href="' + escapeHtml(href('contests.html#notice-archive')) + '">历史通知筛选</a>' +
      (contest && contest.entry && contest.entry.href
        ? '<a href="' + escapeHtml(href(contest.entry.href)) + '">' +
          escapeHtml(contest.entry.label || '赛事主页') + '</a>'
        : '') + relationMarkup + relatedMarkup + '</div></aside></article>';
    document.title = notice.title + '｜朝云暮辞';
    bindMaterials(notice);
    var current = activeId ? document.getElementById(activeId) : null;
    if (current && typeof current.scrollIntoView === 'function') {
      current.scrollIntoView({ block: 'start' });
    }
  }

  document.addEventListener('notices-index-updated', render);
  document.addEventListener('notices-index-failed', render);
  window.addEventListener('hashchange', render);
  window.addEventListener('pageshow', render);
  if (dataApi && dataApi.get && dataApi.get().loaded) render();
})();
