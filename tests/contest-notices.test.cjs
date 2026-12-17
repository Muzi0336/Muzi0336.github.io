'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const schedule = require(path.resolve(
  __dirname,
  '..',
  'assets',
  'notices',
  'contest-schedule.js'
));
const indexPath = path.resolve(
  __dirname,
  '..',
  'assets',
  'notices',
  'index.json'
);

function loadCatalog() {
  return require('../assets/notices/_build/index-files.cjs').readIndex(indexPath).contests;
}

function track(id, phase, date, extra) {
  const event = Object.assign({
    type: phase === 'competition' || phase === 'national' ? 'exam' : phase,
    phase,
    label: phase,
    at: date
  }, extra || {});
  return {
    id,
    name: id,
    schedule: { events: [event] },
    override: ''
  };
}

function parent(id, tracks) {
  return { id, name: id, tracks };
}

function phases(result) {
  return result.all.map((item) => item.phase);
}

test('phase priority stays submission > competition > registration > national > announcement', () => {
  const now = new Date('2026-12-01T10:00:00+08:00');
  const tracks = [
    track('submission', 'submission', '2026-12-01T11:00:00+08:00'),
    track('competition', 'competition', '2026-12-01T11:00:00+08:00', {
      start: '2026-12-01T11:00:00+08:00',
      end: '2026-12-01T12:00:00+08:00'
    }),
    track('registration', 'registration', '2026-12-01T11:00:00+08:00'),
    track('national', 'national', '2026-12-01T11:00:00+08:00'),
    track('announcement', 'announcement', '2026-12-01T11:00:00+08:00'),
    track('finished', 'finished', '2026-12-01T11:00:00+08:00')
  ];
  const result = schedule.recentNoticeEntries(
    [parent('priority-parent', tracks)],
    now,
    10
  );

  assert.deepEqual(phases(result), [
    'submission',
    'competition',
    'registration',
    'national',
    'announcement'
  ]);
  assert.deepEqual(result.visible.map((item) => item.phase), phases(result));
  assert.equal(result.all.every((item) => item.state.urgent === true), true);
});

test('same-time notices retain parent and track identity', () => {
  const now = new Date('2026-12-01T10:00:00+08:00');
  const item = parent('same-time-parent', [
    track('track-a', 'submission', '2026-12-02T10:00:00+08:00'),
    track('track-b', 'submission', '2026-12-02T10:00:00+08:00')
  ]);
  const result = schedule.recentNoticeEntries([item], now, 10);

  assert.equal(result.all.length, 2);
  assert.deepEqual(
    result.all.map((notice) => notice.entry.trackId),
    ['track-a', 'track-b']
  );
  assert.equal(result.all.every((notice) => notice.entry.contest === item), true);
  assert.equal(
    result.all[0].state.nextAt.getTime(),
    result.all[1].state.nextAt.getTime()
  );
});

test('notice keys are stable and unique for two events in one track and phase', () => {
  const now = new Date('2026-12-01T10:00:00+08:00');
  const item = parent('key-parent', [{
    id: 'key-track',
    name: 'key-track',
    schedule: {
      events: [
        {
          type: 'announcement',
          phase: 'announcement',
          label: 'first',
          at: '2026-12-05T10:00:00+08:00'
        },
        {
          type: 'announcement',
          phase: 'announcement',
          label: 'second',
          at: '2026-12-10T10:00:00+08:00'
        }
      ]
    }
  }]);
  const first = schedule.recentNoticeEntries([item], now, 10);
  const second = schedule.recentNoticeEntries([item], now, 10);
  const keys = first.all.map((notice) => notice.key);

  assert.equal(first.all.length, 2);
  assert.equal(new Set(keys).size, 2);
  assert.deepEqual(second.all.map((notice) => notice.key), keys);
  assert.equal(first.all.every((notice) => (
    notice.entry.trackId === 'key-track' && notice.phase === 'announcement'
  )), true);
});

test('events and schedule fields carry exact notice detail anchors', () => {
  const now = new Date('2026-12-01T10:00:00+08:00');
  const item = parent('notice-link-parent', [{
    id: 'notice-link-track',
    name: 'notice-link-track',
    schedule: {
      noticeHref: 'assets/notices/detail.html?id=track-notice#schedule',
      events: [
        {
          id: 'registration-stage',
          type: 'registration',
          phase: 'registration',
          label: '报名截止',
          at: '2026-12-05T10:00:00+08:00',
          noticeHref: 'assets/notices/detail.html?id=registration-notice#registration-stage'
        },
        {
          id: 'exam-stage',
          type: 'exam',
          phase: 'competition',
          label: '省赛',
          at: '2026-12-10T10:00:00+08:00',
          noticeHref: 'assets/notices/detail.html?id=exam-notice#exam-stage'
        }
      ]
    }
  }]);
  const result = schedule.recentNoticeEntries([item], now, 10);
  const byPhase = Object.fromEntries(result.all.map((entry) => [entry.phase, entry]));

  assert.equal(
    byPhase.registration.noticeHref,
    'assets/notices/detail.html?id=registration-notice#registration-stage'
  );
  assert.equal(byPhase.registration.noticeId, 'registration-notice');
  assert.equal(byPhase.registration.stageId, 'registration-stage');
  assert.equal(
    byPhase.competition.noticeHref,
    'assets/notices/detail.html?id=exam-notice#exam-stage'
  );
  assert.equal(
    result.all.every((entry) => entry.state.noticeHref === entry.noticeHref),
    true
  );
});

test('unsafe notice links never become candidate hrefs', () => {
  const now = new Date('2026-12-01T10:00:00+08:00');
  const result = schedule.recentNoticeEntries([parent('unsafe-parent', [{
    id: 'unsafe-track',
    name: 'unsafe-track',
    schedule: {
      noticeHref: 'javascript:alert(1)',
      events: [{
        type: 'registration',
        phase: 'registration',
        label: '报名',
        at: '2026-12-05T10:00:00+08:00',
        noticeHref: 'data:text/html,<script>alert(1)</script>'
      }]
    }
  }])], now, 10);

  assert.equal(result.all.length, 1);
  assert.equal(result.all[0].noticeHref, '');
  assert.equal(result.all[0].state.noticeHref, '');
});

test('non-eligible and withdrawn stages stay out of countdown candidates', () => {
  const now = new Date('2026-12-01T10:00:00+08:00');
  const result = schedule.recentNoticeEntries([parent('eligibility-parent', [{
    id: 'eligibility-track',
    name: 'eligibility-track',
    schedule: {
      registrationEnd: '2026-12-03T10:00:00+08:00',
      examStart: '2026-12-04T10:00:00+08:00',
      events: [
        {
          type: 'registration',
          phase: 'registration',
          label: '待审核报名',
          at: '2026-12-03T10:00:00+08:00',
          status: 'needs-review',
          countdownEligible: false,
          noticeHref: 'assets/notices/detail.html?id=review-note#registration'
        },
        {
          type: 'exam',
          phase: 'competition',
          label: '已撤回比赛',
          at: '2026-12-04T10:00:00+08:00',
          status: 'withdrawn',
          countdownEligible: false,
          noticeHref: 'assets/notices/detail.html?id=withdrawn-note#exam'
        }
      ]
    }
  }])], now, 10);

  assert.equal(result.all.length, 0);
  assert.equal(result.visible.length, 0);
});

test('24 hour urgency, 30 day primary window and 180 day fallback boundary', () => {
  const now = new Date('2026-12-01T10:00:00+08:00');
  const nowMs = now.getTime();
  const items = [
    {
      id: 'urgent-exact',
      schedule: {
        events: [{
          type: 'submission',
          phase: 'submission',
          label: '24h',
          at: new Date(nowMs + 24 * 60 * 60 * 1000).toISOString()
        }]
      }
    },
    {
      id: 'urgent-over',
      schedule: {
        events: [{
          type: 'submission',
          phase: 'submission',
          label: '24h+1ms',
          at: new Date(nowMs + 24 * 60 * 60 * 1000 + 1).toISOString()
        }]
      }
    },
    {
      id: 'primary-exact',
      schedule: {
        events: [{
          type: 'announcement',
          phase: 'announcement',
          label: '30d',
          at: new Date(nowMs + 30 * 24 * 60 * 60 * 1000).toISOString()
        }]
      }
    },
    {
      id: 'fallback-over',
      schedule: {
        events: [{
          type: 'announcement',
          phase: 'announcement',
          label: '30d+1ms',
          at: new Date(nowMs + 30 * 24 * 60 * 60 * 1000 + 1).toISOString()
        }]
      }
    },
    {
      id: 'fallback-exact',
      schedule: {
        events: [{
          type: 'announcement',
          phase: 'announcement',
          label: '180d',
          at: new Date(nowMs + 180 * 24 * 60 * 60 * 1000).toISOString()
        }]
      }
    },
    {
      id: 'past-hard-limit',
      schedule: {
        events: [{
          type: 'announcement',
          phase: 'announcement',
          label: '180d+1ms',
          at: new Date(nowMs + 180 * 24 * 60 * 60 * 1000 + 1).toISOString()
        }]
      }
    }
  ];
  const result = schedule.recentNoticeEntries(items, now, 20);
  const byId = Object.fromEntries(result.all.map((notice) => [notice.entry.id, notice]));

  assert.equal(byId['urgent-exact'].state.urgent, true);
  assert.equal(byId['urgent-over'].state.urgent, false);
  assert.ok(byId['primary-exact']);
  assert.equal(byId['fallback-over'], undefined);
  assert.equal(byId['fallback-exact'], undefined);
  assert.equal(byId['past-hard-limit'], undefined);

  const fallbackResult = schedule.recentNoticeEntries(items.slice(3), now, 20);
  const fallbackIds = fallbackResult.all.map((notice) => notice.entry.id);
  assert.deepEqual(fallbackIds, ['fallback-over', 'fallback-exact']);

  const primaryOnly = schedule.recentNoticeEntries([
    items[2],
    items[3],
    items[5]
  ], now, 1);
  assert.deepEqual(
    primaryOnly.visible.map((notice) => notice.entry.id),
    ['primary-exact']
  );
  assert.deepEqual(
    primaryOnly.all.map((notice) => notice.entry.id),
    ['primary-exact']
  );
});

test('fallback activates only when the primary cohort is empty', () => {
  const now = new Date('2026-12-01T10:00:00+08:00');
  const nowMs = now.getTime();
  const distant = (id, days) => ({
    id,
    schedule: {
      events: [{
        type: 'announcement',
        phase: 'announcement',
        label: id,
        at: new Date(nowMs + days * 24 * 60 * 60 * 1000).toISOString()
      }]
    }
  });
  const items = [distant('forty-days', 40), distant('thirty-days', 30)];
  const oneSlot = schedule.recentNoticeEntries(items, now, 1);
  const twoSlots = schedule.recentNoticeEntries(items, now, 2);
  const fallbackOnly = schedule.recentNoticeEntries([items[0]], now, 1);

  assert.deepEqual(oneSlot.visible.map((notice) => notice.entry.id), ['thirty-days']);
  assert.deepEqual(twoSlots.visible.map((notice) => notice.entry.id), ['thirty-days']);
  assert.deepEqual(twoSlots.all.map((notice) => notice.entry.id), ['thirty-days']);
  assert.deepEqual(
    fallbackOnly.visible.map((notice) => notice.entry.id),
    ['forty-days']
  );
  assert.deepEqual(
    fallbackOnly.all.map((notice) => notice.entry.id),
    ['forty-days']
  );
});

test('urgent visible entries do not duplicate their track in regular slots', () => {
  const now = new Date('2026-12-01T10:00:00+08:00');
  const itemA = parent('parent-a', [{
    id: 'track-a',
    name: 'track-a',
    schedule: {
      events: [
        {
          type: 'submission',
          phase: 'submission',
          label: 'urgent',
          at: '2026-12-01T11:00:00+08:00'
        },
        {
          type: 'announcement',
          phase: 'announcement',
          label: 'later',
          at: '2026-12-10T10:00:00+08:00'
        }
      ]
    }
  }]);
  const itemB = parent('parent-b', [
    track('track-b', 'announcement', '2026-12-10T10:00:00+08:00')
  ]);
  const withAlternative = schedule.recentNoticeEntries([itemA, itemB], now, 2);
  const alternativeExhausted = schedule.recentNoticeEntries([itemA, itemB], now, 3);
  const withoutAlternative = schedule.recentNoticeEntries([itemA], now, 2);

  assert.deepEqual(
    withAlternative.visible.map((notice) => notice.entry.trackId),
    ['track-a', 'track-b']
  );
  assert.deepEqual(
    withoutAlternative.visible.map((notice) => notice.entry.trackId),
    ['track-a', 'track-a']
  );
  assert.deepEqual(
    alternativeExhausted.visible.map((notice) => notice.entry.trackId),
    ['track-a', 'track-a', 'track-b']
  );
});

test('rotation is deterministic across Beijing clock buckets and never displaces priority', () => {
  const start = Date.parse('2026-12-01T00:00:00+08:00');
  const fairItems = ['p1', 'p2', 'p3'].map((id) => parent(id, [
    track(id + '-a', 'announcement', '2026-12-10T10:00:00+08:00'),
    track(id + '-b', 'announcement', '2026-12-10T10:00:00+08:00')
  ]));
  const seenParents = new Set();
  const seenTracks = new Set();
  for (let bucket = 0; bucket < 18; bucket += 1) {
    const result = schedule.recentNoticeEntries(
      fairItems,
      new Date(start + bucket * 6 * 60 * 60 * 1000),
      1
    );
    assert.equal(result.visible.length, 1);
    seenParents.add(result.visible[0].entry.parentId);
    seenTracks.add(result.visible[0].entry.trackId);
  }
  assert.deepEqual(Array.from(seenParents).sort(), ['p1', 'p2', 'p3']);
  assert.deepEqual(Array.from(seenTracks).sort(), [
    'p1-a', 'p1-b', 'p2-a', 'p2-b', 'p3-a', 'p3-b'
  ]);

  const prioritized = [
    parent('submission-parent', [
      track('submission-a', 'submission', '2026-12-10T10:00:00+08:00'),
      track('submission-b', 'submission', '2026-12-10T10:00:00+08:00')
    ]),
    parent('announcement-parent', [
      track('announcement-a', 'announcement', '2026-12-05T10:00:00+08:00'),
      track('announcement-b', 'announcement', '2026-12-05T10:00:00+08:00')
    ])
  ];
  for (let bucket = 0; bucket < 6; bucket += 1) {
    const visible = schedule.recentNoticeEntries(
      prioritized,
      new Date(start + bucket * 6 * 60 * 60 * 1000),
      2
    ).visible;
    assert.deepEqual(visible.map((notice) => notice.phase), [
      'submission',
      'submission'
    ]);
  }
});

test('same-phase notices prefer the nearest node before fairness rotation', () => {
  const start = Date.parse('2026-12-01T00:00:00+08:00');
  const items = [
    parent('z-parent', [
      track('tonight', 'registration', '2026-12-01T20:00:00+08:00')
    ]),
    parent('a-parent', [
      track('tomorrow', 'registration', '2026-12-02T20:00:00+08:00')
    ])
  ];

  for (let bucket = 0; bucket < 4; bucket += 1) {
    const result = schedule.recentNoticeEntries(
      items,
      new Date(start + bucket * 6 * 60 * 60 * 1000),
      1
    );
    assert.equal(result.visible[0].entry.trackId, 'tonight');
  }
});

test('override, pending text and passed month ranges stay deterministic', () => {
  const now = new Date('2026-12-01T10:00:00+08:00');
  const item = parent('text-parent', [
    Object.assign(track('override', 'registration', '2026-12-20T10:00:00+08:00'), {
      override: 'postponed'
    }),
    {
      id: 'current-month',
      name: 'current-month',
      schedule: {
        events: [{
          type: 'announcement',
          phase: 'announcement',
          label: '月份',
          text: '2026 年 12 月中下旬'
        }]
      }
    },
    {
      id: 'pending',
      name: 'pending',
      schedule: {
        events: [{
          type: 'announcement',
          phase: 'national',
          label: '总决赛',
          text: '具体时间待官网通知'
        }]
      }
    },
    {
      id: 'passed',
      name: 'passed',
      schedule: {
        events: [{
          type: 'announcement',
          phase: 'announcement',
          label: '过期月份',
          text: '2026 年 1 月—2026 年 2 月'
        }]
      }
    },
    {
      id: 'too-far',
      name: 'too-far',
      schedule: {
        events: [{
          type: 'announcement',
          phase: 'announcement',
          label: '远期月份',
          text: '2027 年 12 月'
        }]
      }
    }
  ]);
  const result = schedule.recentNoticeEntries([item], now, 20);
  const trackIds = result.all.map((notice) => notice.entry.trackId);

  assert.equal(result.all[0].entry.trackId, 'override');
  assert.equal(result.all[0].state.urgent, true);
  assert.ok(trackIds.includes('current-month'));
  assert.ok(trackIds.includes('pending'));
  assert.equal(trackIds.includes('passed'), false);
  assert.equal(trackIds.includes('too-far'), false);
  const pending = result.all.find((notice) => notice.entry.trackId === 'pending');
  assert.equal(pending.state.awaiting, true);
  assert.equal(pending.state.label, '全国总决赛待公布');
  assert.equal(pending.state.nextAt, null);
});

test('reached finished hides earlier pending text but keeps later phases', () => {
  const item = parent('finished-parent', [{
    id: 'finished-track',
    name: 'finished-track',
    schedule: {
      events: [
        {
          type: 'announcement',
          phase: 'announcement',
          label: '此前待公布',
          text: '具体时间待官网通知'
        },
        {
          type: 'finished',
          phase: 'finished',
          label: '阶段结束',
          start: '2026-12-05T09:00:00+08:00',
          end: '2026-12-05T18:00:00+08:00'
        },
        {
          type: 'exam',
          phase: 'competition',
          label: '后续阶段',
          start: '2026-12-20T09:00:00+08:00',
          end: '2026-12-20T12:00:00+08:00'
        }
      ]
    }
  }]);
  const before = schedule.recentNoticeEntries(
    [item],
    new Date('2026-12-04T10:00:00+08:00'),
    20
  );
  const after = schedule.recentNoticeEntries(
    [item],
    new Date('2026-12-06T10:00:00+08:00'),
    20
  );

  assert.equal(
    before.all.some((notice) => notice.phase === 'announcement'),
    true
  );
  assert.equal(
    after.all.some((notice) => notice.phase === 'announcement'),
    false
  );
  assert.equal(
    after.all.some((notice) => notice.phase === 'competition'),
    true
  );
  assert.equal(
    after.all.some((notice) => notice.phase === 'finished'),
    false
  );
});

test('active bounded finished notice is lowest priority and stops after its window', () => {
  const item = parent('finished-window-parent', [{
    id: 'finished-window-track',
    name: 'finished-window-track',
    schedule: {
      events: [
        {
          type: 'finished',
          phase: 'finished',
          label: '赛期结束公告',
          start: '2026-12-01T10:00:00+08:00',
          end: '2026-12-01T12:00:00+08:00'
        },
        {
          type: 'announcement',
          phase: 'announcement',
          label: '成绩公示',
          at: '2026-12-10T10:00:00+08:00'
        }
      ]
    }
  }]);
  const during = schedule.recentNoticeEntries(
    [item],
    new Date('2026-12-01T11:00:00+08:00'),
    10
  );
  const after = schedule.recentNoticeEntries(
    [item],
    new Date('2026-12-01T12:00:00+08:00'),
    10
  );
  const finishedOnly = schedule.recentNoticeEntries(
    [parent('only-finished', [{
      id: 'only-finished-track',
      name: 'only-finished-track',
      schedule: {
        events: [{
          type: 'finished',
          phase: 'finished',
          label: '明确结束窗口',
          start: '2026-12-01T10:00:00+08:00',
          end: '2026-12-01T12:00:00+08:00'
        }]
      }
    }])],
    new Date('2026-12-01T11:00:00+08:00'),
    10
  );
  const archiveOnly = schedule.recentNoticeEntries(
    [parent('archive-only', [{
      id: 'archive-only-track',
      name: 'archive-only-track',
      schedule: {
        events: [{
          type: 'finished',
          phase: 'finished',
          label: '旧赛季结束',
          start: '2025-01-01',
          end: '2025-01-02'
        }, {
          type: 'finished',
          phase: 'finished',
          label: '仅归档结束',
          text: '赛事已结束'
        }]
      }
    }])],
    new Date('2026-12-01T11:00:00+08:00'),
    10
  );

  assert.deepEqual(during.all.map((notice) => notice.phase), [
    'announcement',
    'finished'
  ]);
  assert.equal(after.all.some((notice) => notice.phase === 'finished'), false);
  assert.deepEqual(
    finishedOnly.visible.map((notice) => notice.phase),
    ['finished']
  );
  assert.equal(archiveOnly.all.some((notice) => notice.phase === 'finished'), false);
});

test('Lanqiao software registration switches at 2026-12-18 14:00 Beijing time', () => {
  const contests = loadCatalog();
  const before = schedule.recentNoticeEntries(
    contests,
    new Date('2026-12-18T13:59:59.999+08:00'),
    100
  );
  const atDeadline = schedule.recentNoticeEntries(
    contests,
    new Date('2026-12-18T14:00:00+08:00'),
    100
  );
  const beforeRegistration = before.all.find((notice) => (
    notice.entry.trackId === 'lanqiao-software' &&
    notice.phase === 'registration'
  ));
  const afterRegistration = atDeadline.all.find((notice) => (
    notice.entry.trackId === 'lanqiao-software' &&
    notice.phase === 'registration'
  ));

  assert.ok(beforeRegistration);
  assert.equal(beforeRegistration.state.urgent, true);
  assert.equal(
    beforeRegistration.state.nextAt.toISOString(),
    '2026-12-18T06:00:00.000Z'
  );
  assert.equal(afterRegistration, undefined);
  assert.equal(
    schedule.getState(
      schedule.flatten(contests).find((entry) => entry.trackId === 'lanqiao-software'),
      new Date('2026-12-18T14:00:00+08:00')
    ).key,
    'ended'
  );
});

test('2026-11-29 Chromium cohort excludes April and May 2027 fallback dates', () => {
  const contests = loadCatalog();
  const now = new Date('2026-11-29T12:00:00+08:00');
  const cutoff = now.getTime() + 30 * 24 * 60 * 60 * 1000;
  const result = schedule.recentNoticeEntries(contests, now, 100);

  assert.equal(result.all.length > 0, true);
  assert.equal(result.all.every((notice) => (
    !notice.state.nextAt ||
    notice.state.key === 'competing' ||
    notice.state.nextAt.getTime() <= cutoff
  )), true);
  assert.equal(result.all.some((notice) => (
    notice.state.nextAt &&
    notice.state.nextAt.getTime() >= Date.parse('2027-04-01T00:00:00+08:00')
  )), false);
  assert.equal(result.all.some((notice) => (
    /2027 年 (5|6) 月/.test(notice.state.detail)
  )), false);
  assert.equal(result.all.some((notice) => (
    notice.entry.trackId === 'lanqiao-software' &&
    notice.phase === 'registration'
  )), true);
  assert.equal(result.visible.length, result.all.length);
});

test('all remains stable while visible obeys limit boundaries', () => {
  const now = new Date('2026-12-01T10:00:00+08:00');
  const items = ['a', 'b', 'c'].map((id) => (
    track(id, 'announcement', '2026-12-10T10:00:00+08:00')
  ));
  const first = schedule.recentNoticeEntries(items, now, 1.9);
  const second = schedule.recentNoticeEntries(items, now, 1.9);
  const zero = schedule.recentNoticeEntries(items, now, 0);
  const many = schedule.recentNoticeEntries(items, now, 99);

  assert.equal(zero.visible.length, 0);
  assert.equal(zero.all.length, 3);
  assert.equal(first.visible.length, 1);
  assert.equal(many.visible.length, many.all.length);
  assert.deepEqual(
    first.all.map((notice) => notice.entry.trackId),
    second.all.map((notice) => notice.entry.trackId)
  );
  assert.deepEqual(
    first.visible.map((notice) => notice.entry.trackId),
    second.visible.map((notice) => notice.entry.trackId)
  );
});

test('reminder feed keeps registration opening and deadline warnings short-lived and deduplicated', () => {
  const contest = parent('reminder-contest', [{
    id: 'reminder-track',
    name: '报名赛道',
    schedule: {
      events: [{
        type: 'registration',
        phase: 'registration',
        label: '报名',
        start: '2026-12-01T09:00:00+08:00',
        end: '2026-12-20T23:59:00+08:00',
        status: 'active',
        countdownEligible: true,
        noticeHref: 'assets/notices/detail.html?id=reminder#registration'
      }]
    }
  }]);
  assert.deepEqual(
    schedule.noticeReminderFeed([contest], new Date('2026-12-01T10:00:00+08:00')).visible
      .map((item) => item.kind),
    ['opening']
  );
  assert.deepEqual(
    schedule.noticeReminderFeed([contest], new Date('2026-12-10T10:00:00+08:00')).visible
      .map((item) => item.kind),
    ['ongoing']
  );
  assert.deepEqual(
    schedule.noticeReminderFeed([contest], new Date('2026-12-14T10:00:00+08:00')).visible
      .map((item) => item.kind),
    ['deadline-soon']
  );
  assert.deepEqual(
    schedule.noticeReminderFeed([contest], new Date('2026-12-20T12:00:00+08:00')).visible
      .map((item) => item.kind),
    ['deadline-urgent']
  );
  assert.equal(
    schedule.noticeReminderFeed([contest], new Date('2026-12-21T00:00:00+08:00')).visible.length,
    0
  );
});

test('reminder feed includes ongoing competitions and schedule nodes within 30 days in date order', () => {
  const contest = parent('schedule-feed', [{
    id: 'active-competition',
    name: '比赛赛道',
    schedule: {
      events: [{
        type: 'exam',
        phase: 'national',
        label: '全国总决赛',
        start: '2026-12-01T09:00:00+08:00',
        end: '2026-12-07T18:00:00+08:00',
        status: 'active',
        countdownEligible: true
      }]
    }
  }, {
    id: 'registration-window',
    name: '报名赛道',
    schedule: {
      events: [{
        type: 'registration',
        phase: 'registration',
        label: '报名',
        start: '2026-11-01T09:00:00+08:00',
        end: '2026-12-18T14:00:00+08:00',
        status: 'active',
        countdownEligible: true
      }]
    }
  }, {
    id: 'upcoming-competition',
    name: '备赛赛道',
    schedule: {
      events: [{
        type: 'exam',
        phase: 'national',
        label: '全国总决赛',
        start: '2026-12-19T08:30:00+08:00',
        end: '2026-12-20T18:00:00+08:00',
        status: 'active',
        countdownEligible: true
      }]
    }
  }]);
  const feed = schedule.noticeReminderFeed(
    [contest],
    new Date('2026-12-02T12:00:00+08:00'),
    10
  );
  assert.deepEqual(feed.all.map((item) => item.trackName), [
    '比赛赛道',
    '报名赛道',
    '备赛赛道'
  ]);
  assert.deepEqual(feed.visible.map((item) => item.trackName), [
    '比赛赛道',
    '报名赛道'
  ]);
  assert.deepEqual(feed.extended.map((item) => item.trackName), ['备赛赛道']);
  assert.match(feed.visible[0].title, /比赛中/);
  assert.equal(feed.visible[1].kind, 'ongoing');
  assert.equal(feed.extended[0].kind, 'scheduled');
});

test('reminder feed prefers the precise same-day event and ignores far-future text', () => {
  const contest = parent('precise-reminder', [{
    id: 'precise-track',
    name: '决赛赛道',
    schedule: {
      events: [{
        type: 'exam',
        phase: 'competition',
        label: '决赛',
        date: '2026-12-19',
        status: 'active',
        countdownEligible: true,
        noticeHref: 'assets/notices/detail.html?id=precise#date'
      }, {
        type: 'exam',
        phase: 'competition',
        label: '决赛',
        start: '2026-12-19T08:30:00+08:00',
        status: 'active',
        countdownEligible: true,
        noticeHref: 'assets/notices/detail.html?id=precise#time'
      }, {
        type: 'national',
        phase: 'national',
        label: '总决赛',
        text: '2027 年 5 月下旬或 6 月上旬，具体时间待通知',
        status: 'needs-review',
        countdownEligible: false
      }]
    }
  }]);
  const feed = schedule.noticeReminderFeed(
    [contest],
    new Date('2026-12-18T09:00:00+08:00')
  );
  assert.equal(feed.visible.length, 1);
  assert.equal(feed.visible[0].at, '2026-12-19T00:30:00.000Z');
  assert.match(feed.visible[0].noticeHref, /precise#time/);
  assert.equal(
    schedule.noticeReminderFeed(
      [contest],
      new Date('2026-12-19T09:00:00+08:00')
    ).visible.length,
    1,
    '只有开始时刻的节点在比赛日当天继续显示'
  );
  assert.equal(
    schedule.noticeReminderFeed(
      [contest],
      new Date('2026-12-20T00:00:00+08:00')
    ).visible.length,
    0,
    '比赛日结束后不再提示'
  );
  assert.equal(
    schedule.noticeReminderFeed(
      [contest],
      new Date('2026-11-30T12:00:00+08:00')
    ).visible.some((item) => /2027/.test(item.title)),
    false
  );
});

test('notice index documents phases, exact anchors and route contracts', () => {
  const contests = loadCatalog();
  const allowedPhases = new Set([
    'submission',
    'competition',
    'registration',
    'national',
    'announcement',
    'finished'
  ]);
  const lanqiao = contests.find((item) => item.id === 'lanqiao');
  const computer = contests.find((item) => item.id === 'computer-challenge');
  const software = lanqiao.tracks.find((item) => item.id === 'lanqiao-software');
  const electronics = lanqiao.tracks.find((item) => item.id === 'lanqiao-electronics');
  const programming = computer.tracks.find(
    (item) => item.id === 'computer-challenge-programming'
  );

  assert.equal(software.practice.href, 'problems/lanqiao/index.html');
  assert.equal(electronics.practice, undefined);
  assert.ok(electronics.detail.href);
  assert.equal(computer.source.href, 'https://www.ncccu.org.cn/');
  assert.equal(programming.practice.href, 'problems/contest/languages.html#languages');
  assert.equal(programming.practice.label, '进入程序设计题库');
  computer.tracks.forEach((item) => {
    assert.match(item.source.label, /计算机.*挑战赛官网/);
    assert.equal(item.source.href, 'https://www.ncccu.org.cn/');
    assert.equal(
      item.detail.href,
      'problems/contest/languages.html#' + item.id
    );
  });
  lanqiao.tracks.forEach((item) => {
    assert.equal(
      Boolean(item.practice) !== Boolean(item.detail),
      true,
      item.id + ' must expose exactly one primary route contract'
    );
  });
  computer.tracks.forEach((item) => {
    assert.ok(item.detail.href, item.id);
    if (item.id === 'computer-challenge-programming') {
      assert.ok(item.practice.href, item.id);
    } else {
      assert.equal(item.practice, undefined, item.id);
    }
  });
  contests.forEach((contest) => {
    (contest.tracks || []).forEach((item) => {
      const schedule = item.schedule || {};
      const events = Array.isArray(schedule.events) ? schedule.events : [];
      if (events.length) assert.ok(schedule.noticeHref, item.id);
      events.forEach((event) => {
        assert.equal(allowedPhases.has(event.phase), true, item.id);
        assert.match(event.noticeHref, /assets\/notices\/detail\.html\?id=.*#.+/);
      });
    });
  });

  const flat = schedule.flatten([lanqiao]);
  const softwareEntry = flat.find((entry) => entry.trackId === 'lanqiao-software');
  const programmingEntry = schedule.flatten([computer]).find(
    (entry) => entry.trackId === 'computer-challenge-programming'
  );
  assert.ok(softwareEntry.track.practice.href);
  assert.ok(softwareEntry.contest.entry.href);
  assert.ok(programmingEntry.track.practice.href);
  assert.ok(programmingEntry.track.detail.href);
  const scheduledLanqiaoTracks = lanqiao.tracks.filter((track) =>
    track.schedule && Array.isArray(track.schedule.events) && track.schedule.events.length
  );
  assert.ok(scheduledLanqiaoTracks.length > 0);
  scheduledLanqiaoTracks.forEach((track) => {
    track.schedule.events.forEach((event) => {
      assert.ok(event.noticeId, track.id + ' event noticeId');
      assert.ok(event.phaseId, track.id + ' event phaseId');
      assert.match(event.noticeHref, /assets\/notices\/detail\.html\?id=.*#.+/);
    });
  });
});
