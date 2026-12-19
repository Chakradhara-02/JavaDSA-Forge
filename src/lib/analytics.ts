import { DateTime } from "luxon";
import { type History } from "../focus/logic";
import { topics, duration } from "./course";
import type { Progress } from "./state";

export const timeLabel = (ms: number) =>
  ms < 60000 ? (ms > 0 ? "<1m" : "0m") : duration(Math.floor(ms / 60000));
export function summarize(
  history: History[],
  records: Record<string, Progress>,
  today: string,
  days: number,
) {
  const date = DateTime.fromISO(today, { zone: "utc" });
  const from = days ? date.minus({ days: days - 1 }).toISODate()! : "";
  const times = new Map<string, number>();
  const calendar = new Map<
    string,
    { ms: number; passed: number; count: number }
  >();
  let total = 0,
    passed = 0,
    count = 0;
  for (const h of history) {
    if (h.date > today) continue;
    const cell = calendar.get(h.date) ?? { ms: 0, passed: 0, count: 0 };
    cell.ms += h.elapsed;
    cell.count++;
    if (h.outcome === "passed") cell.passed++;
    calendar.set(h.date, cell);
    if (h.date < from) continue;
    total += h.elapsed;
    count++;
    if (h.outcome === "passed") passed++;
    times.set(h.topic, (times.get(h.topic) ?? 0) + h.elapsed);
  }
  const rows = topics
    .map((t) => ({ t, ms: times.get(t.id) ?? 0, score: records[t.id]?.score }))
    .sort((a, b) => b.ms - a.ms);
  const weak = rows
    .filter((r) => r.score !== undefined && r.score < 80)
    .sort((a, b) => a.score! - b.score!);
  return { total, passed, count, rows, weak, calendar };
}
