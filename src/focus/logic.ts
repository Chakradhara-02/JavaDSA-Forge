import { DateTime } from "luxon";
import { type Topic, topics } from "../lib/course";
import { checklist, type Progress } from "../lib/state";
import { type Schedule, slots, minute } from "../reminders/engine";

export const requirements = { Chill: 1, Strict: 2, Hardcore: 3 };
export type Mode = keyof typeof requirements;
export type Rules = { mode: Mode; required: number; pledge: string };
export interface Run extends Rules {
  id: string;
  topic: string;
  started: number;
  target: number;
  elapsed: number;
  last: number | null;
  strikes: number[];
  owner: string;
  zone: string;
}
export type History = Run & {
  end: number;
  date: string;
  outcome: "passed" | "abandoned" | "distracted";
};
export interface Journal {
  rules: Rules;
  active?: Run;
  history: History[];
  gates: Record<number, number>;
  notice?: string;
  schedule: Schedule;
  checked: number;
  planned: Record<string, number>;
}
export const initial = (schedule: Schedule, now: number): Journal => ({
  rules: { mode: "Strict", required: 2, pledge: "" },
  history: [],
  gates: {},
  planned: {},
  schedule,
  checked: now,
});
export const day = (ms: number, zone: string) =>
  DateTime.fromMillis(ms, { zone }).toISODate()!;
export function locked(t: Topic, gates: Journal["gates"]) {
  if (t.locked) return true;
  for (let i = 1; i < t.week; i++) if ((gates[i] ?? 0) < 70) return true;
  return false;
}
export const weeks = [...new Set(topics.map((t) => t.week))];
export function assessment(week: number) {
  const bank = topics.filter((t) => t.week === week);
  return Array.from({ length: 10 }, (_, i) => {
    const t = bank[i % bank.length];
    return {
      ...t.quiz[
        (Math.floor(i / bank.length) + (i % bank.length)) % t.quiz.length
      ],
      topic: t.title,
    };
  });
}
export function gradeWeek(week: number, answers: number[]) {
  const questions = assessment(week);
  if (
    answers.length !== 10 ||
    answers.some((a) => !Number.isInteger(a) || a < 0 || a > 3)
  )
    return 0;
  return questions.filter((q, i) => q.answer === answers[i]).length * 10;
}
// Charge only slots that have actually arrived since installation. Settle the old
// timetable before switching to a new one, including days the PWA was closed.
export function settle(j: Journal, schedule: Schedule, now: number) {
  if (now < j.checked) return;
  const old = j.schedule;
  if (old.enabled) {
    let cursor = DateTime.fromMillis(j.checked, { zone: old.zone }).startOf(
      "day",
    );
    const end = DateTime.fromMillis(now, { zone: old.zone });
    while (cursor <= end) {
      const date = cursor.toISODate()!;
      const due = slots(old, cursor.toMillis()).filter(
        (t) => t > j.checked && t <= now && day(t, old.zone) === date,
      );
      if (due.length) j.planned[date] = (j.planned[date] ?? 0) + due.length;
      cursor = cursor.plus({ days: 1 });
    }
  }
  j.checked = now;
  j.schedule = schedule;
}
export function streak(dates: string[], today: string) {
  const done = new Set(dates);
  let cursor = DateTime.fromISO(today, { zone: "UTC" });
  if (!done.has(today)) cursor = cursor.minus({ days: 1 });
  let total = 0;
  while (done.has(cursor.toISODate()!)) {
    total++;
    cursor = cursor.minus({ days: 1 });
  }
  return total;
}
export function daily(j: Journal, now: number) {
  const today = day(now, j.schedule.zone);
  const passed = j.history.filter((h) => h.outcome === "passed");
  const counts = new Map<string, Set<string>>();
  for (const h of passed) {
    const set = counts.get(h.date) ?? new Set<string>();
    set.add(h.topic);
    counts.set(h.date, set);
  }
  const dates = new Set([...Object.keys(j.planned), ...counts.keys()]);
  let debt = 0;
  for (const date of [...dates].sort()) {
    if (date >= today) continue;
    debt = Math.max(
      0,
      debt + (j.planned[date] ?? 0) - (counts.get(date)?.size ?? 0),
    );
  }
  const future = slots(j.schedule, now).filter(
    (t) => t > j.checked && day(t, j.schedule.zone) === today,
  ).length;
  const base = (j.planned[today] ?? 0) + future;
  const completed = counts.get(today) ?? new Set<string>();
  return {
    today,
    base,
    debt,
    remaining: Math.max(0, debt - Math.max(0, completed.size - base)),
    completed,
    streak: streak([...counts.keys()], today),
  };
}
export function elapsed(run: Run, now: number) {
  return run.elapsed + (run.last === null ? 0 : Math.max(0, now - run.last));
}
export function eligible(r: Run, p: Progress, t: Topic, now: number) {
  return (
    r.topic === t.id &&
    r.last !== null &&
    r.strikes.length < 3 &&
    elapsed(r, now) >= r.target &&
    checklist(t, p, r.required).every(Boolean)
  );
}
export function end(j: Journal, outcome: History["outcome"], now: number) {
  const r = j.active!;
  j.history.push({
    ...r,
    last: null,
    elapsed: elapsed(r, now),
    end: now,
    outcome,
    date: day(now, r.zone),
  });
  j.notice = r.id;
  delete j.active;
}
export function interrupt(j: Journal, now: number) {
  const r = j.active;
  if (!r || r.last === null) return;
  r.elapsed = elapsed(r, now);
  r.last = null;
  r.strikes.push(now);
  if (r.strikes.length >= 3) end(j, "distracted", now);
}
export function begin(j: Journal, t: Topic, owner: string, now: number) {
  if (j.active || locked(t, j.gates)) return;
  j.active = {
    ...j.rules,
    owner,
    topic: t.id,
    id: crypto.randomUUID(),
    started: now,
    last: now,
    elapsed: 0,
    target: j.schedule.minutes * minute,
    strikes: [],
    zone: j.schedule.zone,
  };
  delete j.notice;
}
export function report(j: Journal, now: number) {
  const date = DateTime.fromMillis(now, { zone: j.schedule.zone });
  const first = date.startOf("week").toISODate()!,
    last = date.toISODate()!;
  const runs = j.history.filter((h) => h.date >= first && h.date <= last);
  const passed = runs.filter((h) => h.outcome === "passed");
  const stats = daily(j, now);
  return [
    "JavaDSA Forge · " + first + " to " + last,
    passed.length +
      " sessions passed · " +
      (runs.length - passed.length) +
      " failed",
    Math.floor(runs.reduce((n, h) => n + h.elapsed, 0) / minute) +
      " focus minutes · " +
      runs.reduce((n, h) => n + h.strikes.length, 0) +
      " distractions",
    stats.streak + "-day streak · " + stats.remaining + " extra topics due",
    "Topics: " +
      ([
        ...new Set(
          passed.map((h) => topics.find((t) => t.id === h.topic)?.title),
        ),
      ].join(", ") || "None yet"),
  ].join("\n");
}
