import "fake-indexeddb/auto";
import { test, expect } from "vitest";
import { summarize } from "../src/lib/analytics";
import { initial, begin, end } from "../src/focus/logic";
import { initialSchedule } from "../src/reminders/engine";
import { topics } from "../src/lib/course";
import { empty } from "../src/lib/state";
import { backup } from "../src/lib/backup";
const now = Date.now();
const j = initial(initialSchedule(), now);
begin(j, topics[0], "tab", now);
end(j, "abandoned", now + 1000);
const progress = { ...empty("oop"), score: 0 };
const data = {
  format: "JavaDSA-Forge/1",
  created: now,
  progress: [progress],
  journal: j,
};
test("period boundaries include the first day and keep previous months in the calendar", () => {
  const h = j.history[0];
  const summary = summarize(
    [
      { ...h, date: "2026-04-30" },
      { ...h, date: "2026-05-01", outcome: "passed" },
      { ...h, date: "2026-05-07" },
    ],
    { oop: progress },
    "2026-05-07",
    7,
  );
  expect(summary).toMatchObject({ total: 2000, count: 2, passed: 1 });
  expect(summary.rows[0].ms).toBe(2000);
  expect(summary.calendar.size).toBe(3);
  expect(summary.weak.map((r) => r.t.id)).toEqual(["oop"]);
});
test("backup retains results and strips transient data", () => {
  const restored = backup.parse(data);
  expect(restored.journal.history).toEqual(j.history);
  expect(restored.journal).not.toHaveProperty("notice");
  expect(restored.progress[0].score).toBe(0);
});
test("reject malformed backups before writes", () => {
  for (const patch of [
    { format: "other" },
    { progress: [progress, progress] },
    { progress: [{ ...progress, score: 101 }] },
    { journal: { ...j, schedule: { ...j.schedule, zone: "unknown" } } },
    { journal: { ...j, active: j.history[0] } },
  ]) {
    expect(backup.safeParse({ ...data, ...patch }).success).toBe(false);
  }
});
