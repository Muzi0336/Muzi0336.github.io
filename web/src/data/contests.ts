import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createRequire } from "node:module";

const root = resolve("../assets/notices");
const json = <T>(path: string): T => JSON.parse(readFileSync(resolve(root, path), "utf8"));
type Link = { href: string; label: string };
type Event = {
  phase?: string;
  status?: string;
  countdownEligible?: boolean;
  label: string;
  noticeId?: string;
  noticeHref?: string;
  at?: string;
  start?: string;
  end?: string;
};
type Track = {
  id: string;
  name: string;
  task?: string;
  entry?: Link;
  practice?: Link;
  source?: Link;
  schedule?: { events?: Event[]; noticeHref?: string };
};
type Contest = {
  id: string;
  name: string;
  domain: string;
  category?: string;
  summary: string;
  status?: string;
  stats?: string[];
  tracks?: Track[];
  entry?: Link;
};
type Notice = {
  title: string;
  contestId: string;
  archivedAt: string;
  publishedAt?: string;
  status: string;
};
type NoticeRecord = Notice & { id: string };
type Ref = { id: string; path: string };
const index = json<{ contests: Ref[]; notices: Ref[] }>("index.json");
export const contests = index.contests.map((ref) => json<Contest>(ref.path));
export const notices: NoticeRecord[] = index.notices.map((ref) => ({
  ...json<Notice>(ref.path),
  id: ref.id,
}));

export function href(value?: string) {
  if (!value) return undefined;
  if (/^https?:\/\//i.test(value)) return value;
  if (/^[\w%\u0080-\uFFFF./-]+(?:[?#].*)?$/.test(value) && !value.startsWith("//")) {
    return "/" + value.replace(/^\/+/, "");
  }
  return undefined;
}

const phaseLabels: Record<string, string> = {
  registration: "报名",
  submission: "提交",
  competition: "比赛",
  announcement: "公示",
  award: "颁奖",
  review: "评审",
};
const formatDateTime = (value: string) =>
  value.replace("T", " ").replace(/:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/, "").replace(/-/g, ".");
const eventTime = (event: Event) => Date.parse(event.start || event.at || event.end || "");
const eventEnd = (event: Event) => Date.parse(event.end || event.start || event.at || "");

function trackDirectory(track: Track, now: number) {
  const events = (track.schedule?.events ?? [])
    .filter((event) => Number.isFinite(eventTime(event)))
    .sort((left, right) => eventTime(left) - eventTime(right));
  const current = events.find((event) => eventTime(event) <= now && eventEnd(event) >= now);
  const future = events.find((event) => eventTime(event) > now);
  const past = [...events].reverse().find((event) => eventEnd(event) < now);
  const focus = current ?? future ?? past;
  const deadline = events
    .filter((event) => event.phase === 'registration' && event.status === 'active' &&
      event.countdownEligible !== false && (event.end || /截止/.test(event.label)) && eventEnd(event) >= now)
    .sort((a, b) => eventEnd(a) - eventEnd(b))[0];
  const deadlineLabel = deadline
    ? `${formatDateTime(deadline.end || deadline.at || deadline.start || '')} · 报名截止`
    : '截止待补充';
  const phase = phaseLabels[focus?.phase ?? ""] ?? focus?.phase ?? "公示";
  const statusLabel = !focus
    ? "时间待公布"
    : current
      ? `${phase}中`
      : future
        ? now >= eventTime(future) - 30 * 86400000
          ? "备赛中"
          : "等待公示"
        : "已结束";
  const tone = !focus ? "neutral" : !current && !future ? "ended" : current ? "open" : "urgent";
  return {
    id: track.id,
    name: track.name,
    task: track.task ?? "",
    href: href(track.entry?.href),
    entryLabel: track.entry?.label ?? "赛事入口",
    sourceLabel: track.source?.label ?? "",
    sourceHref: href(track.source?.href),
    statusLabel,
    tone,
    nextNode:
      current && current === deadline ? deadlineLabel : focus && (current || future)
        ? `${formatDateTime(focus.start || focus.at || focus.end || "")} · ${focus.label}`
        : "该赛道时间待补充",
    deadlineTime: deadline ? eventEnd(deadline) : Number.POSITIVE_INFINITY,
    deadlineLabel,
    timeline: events.map((event) => {
      const when = event.start || event.at || event.end || "";
      return {
        time: when ? formatDateTime(when) : "待定",
        phase: phaseLabels[event.phase ?? ""] ?? event.phase ?? "公示",
        label: event.label,
        status: event.status === "active" ? "已确认" : "待审核",
        tone: event.status === "active" ? "open" : "upcoming",
        href:
          href(event.noticeHref) ??
          href(track.schedule?.noticeHref) ??
          `/assets/notices/detail.html?id=${encodeURIComponent(event.noticeId ?? track.id)}`,
      };
    }),
  };
}

const now = Date.now();
export const contestCategories = [
  { key: "national", label: "全国榜" },
  { key: "observation", label: "观察目录" },
  { key: "international", label: "国际赛事" },
  { key: "provincial", label: "河北省级" },
  { key: "regional", label: "区域赛事" },
] as const;
function categoryOf(contest: Contest) {
  if (contest.category) return contest.category;
  if (/河北/.test(contest.domain) || /河北/.test(contest.name)) return "provincial";
  if (/国际/.test(contest.domain) || /国际大学生程序设计/.test(contest.name)) return "international";
  if (/观察/.test(contest.domain) || contest.id.includes("observation")) return "observation";
  if (/区域|华北|赛区/.test(contest.domain)) return "regional";
  return "national";
}
const noticesByContest = new Map<string, NoticeRecord[]>();
for (const notice of notices) {
  const list = noticesByContest.get(notice.contestId) ?? [];
  list.push(notice);
  noticesByContest.set(notice.contestId, list);
}
const ranked = contests
  .map((contest) => {
    const tracks = (contest.tracks ?? []).map((track) => trackDirectory(track, now));
    const focus =
      tracks.find((track) => track.tone === "urgent") ??
      tracks.find((track) => track.tone === "open") ??
      tracks[0];
    const contestNotices = (noticesByContest.get(contest.id) ?? []).sort(
      (left, right) => Date.parse(right.archivedAt) - Date.parse(left.archivedAt),
    );
    const nextTime = Math.min(
      ...(contest.tracks ?? []).flatMap((track) =>
        (track.schedule?.events ?? [])
          .map(eventTime)
          .filter((time) => Number.isFinite(time) && time >= now),
      ),
      Number.POSITIVE_INFINITY,
    );
    const deadlineTrack = tracks
      .filter((track) => Number.isFinite(track.deadlineTime))
      .sort((left, right) => left.deadlineTime - right.deadlineTime)[0];
    return {
      id: contest.id,
      name: contest.name,
      domain: contest.domain,
      category: categoryOf(contest),
      summary: contest.summary,
      stats: contest.stats ?? [],
      statusLabel: focus?.statusLabel ?? "时间待公布",
      tone: focus?.tone ?? "neutral",
      nextNode: deadlineTrack?.nextNode ?? focus?.nextNode ?? "该赛事时间待补充",
      deadlineTime: deadlineTrack?.deadlineTime ?? Number.POSITIVE_INFINITY,
      deadlineLabel: deadlineTrack?.deadlineLabel ?? "截止待补充",
      sourceLabel: contest.entry?.label ?? tracks.find((track) => track.sourceLabel)?.sourceLabel ?? "来源待补充",
      noticedAt: contestNotices[0]?.archivedAt
        ? `最近公告 ${formatDateTime(contestNotices[0].archivedAt)}`
        : "最近公告待补充",
      audit: `${contestNotices.filter((notice) => notice.status === "active").length} 条已确认 · ${
        contestNotices.filter((notice) => notice.status === "needs-review").length
      } 条待审核`,
      entryHref: href(contest.entry?.href) ?? `/contests/${contest.id}.html`,
      entryLabel: contest.entry?.label ?? "查看赛事入口",
      tracks,
      notices: contestNotices.slice(0, 2).map((notice) => ({
        id: notice.id,
        title: notice.title,
        status: notice.status === "active" ? "已确认" : "待审核",
        tone: notice.status === "active" ? "open" : "urgent",
        time: formatDateTime(notice.archivedAt),
        href: `/assets/notices/detail.html?id=${encodeURIComponent(notice.id)}`,
      })),
      nextTime,
    };
  })
  .sort((left, right) => left.nextTime - right.nextTime || left.name.localeCompare(right.name, "zh-CN"));

export const directory = ranked;
// Keep totals stable across paginated views without sending the full index on first load.
export const directoryStats = {
  categories: contestCategories.map((item) => ({
    ...item, count: directory.filter((row) => row.category === item.key).length,
  })),
  active: directory.filter((row) => row.tone === 'open' || row.tone === 'urgent').length,
  deadline: directory.filter((row) => Number.isFinite(row.deadlineTime)).length,
  pending: directory.filter((row) => row.tone === 'neutral').length,
  ended: directory.filter((row) => row.tone === 'ended').length,
};
export type Row = (typeof directory)[number];
export type Reminder = {
  name: string;
  title: string;
  when: string;
  link: string;
  until: number;
};
type RawReminder = {
  contestName: string;
  title: string;
  displayAt: string;
  noticeHref: string;
  expiresAt: string;
  entry: { parentId: string };
};
const rules = createRequire(resolve("../index.html"))("./assets/notices/contest-schedule.js") as {
  noticeReminderFeed(c: Contest[], date: Date, limit: number): { all: RawReminder[] };
};
export const builtAt = Date.now();
export function reminders(at: number): Reminder[] {
  return rules.noticeReminderFeed(contests, new Date(at), 8).all.map((reminder) => ({
    name: reminder.contestName,
    title: reminder.title,
    when: reminder.displayAt.replace("T", " ").replace(/(:\d\d)?\+08:00$/, ""),
    link: href(reminder.noticeHref) ?? `/contests/${reminder.entry.parentId}.html`,
    until: Date.parse(reminder.expiresAt),
  }));
}
