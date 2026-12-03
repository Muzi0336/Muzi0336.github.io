import { builtAt, contests, reminders, type Reminder } from "./contests";

// Compute future snapshots with the archive's own scheduler; never ship its raw evidence to the homepage.
const day = 86400000;
const boundaries = new Set<number>([builtAt]);
function addDate(value: unknown) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}/.test(value)) return;
  const dateOnly = value.length === 10;
  const zoned = /(?:Z|[+-]\d\d:?\d\d)$/i.test(value);
  const epoch = Date.parse(
    dateOnly
      ? value + "T00:00:00+08:00"
      : zoned
        ? value
        : value.replace(" ", "T") + "+08:00",
  );
  for (const edge of dateOnly ? [epoch, epoch + day] : [epoch]) {
    for (const shift of [-180, -30, -7, -3, -1, 0, 3]) {
      const t = edge + shift * day;
      if (t > builtAt) boundaries.add(t);
    }
  }
}
for (const c of contests)
  for (const t of c.tracks ?? []) {
    Object.values(t.schedule ?? {}).forEach(addDate);
    for (const ev of t.schedule?.events ?? [])
      [ev.start, ev.end, ev.at].forEach(addDate);
  }
const snapshots: { from: number; items: Reminder[] }[] = [];
let previous: string | undefined;
for (const from of [...boundaries].sort((a, b) => a - b)) {
  const items = reminders(from);
  const signature = JSON.stringify(items);
  if (signature !== previous) snapshots.push({ from, items });
  previous = signature;
}
export const timeline = snapshots;
