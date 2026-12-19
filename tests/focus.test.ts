import "fake-indexeddb/auto";
import { test, expect } from "vitest";
import { topics } from "../src/lib/course";
import { empty, watchKey } from "../src/lib/state";
import { initialSchedule, minute } from "../src/reminders/engine";
import {
  initial,
  begin,
  interrupt,
  eligible,
  elapsed,
  streak,
  assessment,
  gradeWeek,
  locked,
  daily,
  settle,
  end,
  report,
} from "../src/focus/logic";
const now = Date.parse("2026-03-07T12:00Z");
const plan = { ...initialSchedule(), enabled: true, zone: "America/New_York" };
const t = topics[0];
test("calendar streak survives midnight and resets after a missed day", () => {
  const dates = ["2026-03-07", "2026-03-08", "2026-03-08"];
  expect(streak(dates, "2026-03-09")).toBe(2);
  expect(streak(dates, "2026-03-10")).toBe(0);
});
test("weekly threshold and direct access", () => {
  const t2 = topics.find((t) => t.week === 2)!;
  const answers = assessment(1).map((q) => q.answer);
  const score = (n: number) =>
    gradeWeek(
      1,
      answers.map((a, i) => (i < n ? a : (a + 1) % 4)),
    );
  expect(score(6)).toBe(60);
  expect(locked(t2, { 1: score(6) })).toBe(true);
  expect(locked(t2, { 1: score(7) })).toBe(false);
  const j = initial(plan, now);
  begin(j, t2, "tab", now);
  expect(j.active).toBeUndefined();
});
test("missed slots across DST count once and require distinct topics", () => {
  const j = initial(plan, now),
    next = now + 1440 * minute;
  settle(j, plan, next);
  settle(j, plan, next);
  expect(daily(j, next)).toMatchObject({ base: 2, debt: 1 });
  for (const topic of [t, t, topics[1]]) {
    begin(j, topic, "tab", next);
    end(j, "passed", next);
  }
  expect(daily(j, next).remaining).toBe(1);
  begin(j, topics[2], "tab", next);
  end(j, "passed", next);
  expect(daily(j, next).remaining).toBe(0);
  settle(j, { ...plan, enabled: false }, next);
  settle(j, j.schedule, next + 2880 * minute);
  expect(daily(j, next + 2880 * minute).debt).toBe(0);
});
test("hidden time excluded, three interruptions fail and preserve pledge privately", () => {
  const j = initial(plan, now);
  j.rules.pledge = "Skip gaming";
  begin(j, t, "tab", now);
  for (let i = 1; i <= 3; i++) {
    j.active!.last = now + i * minute;
    interrupt(j, now + i * minute + 1000);
    interrupt(j, now + i * minute + 1500);
  }
  expect(j.active).toBeUndefined();
  expect(j.history[0]).toMatchObject({
    pledge: "Skip gaming",
    elapsed: 3000,
    outcome: "distracted",
  });
  expect(report(j, now + 4 * minute)).not.toContain("Skip gaming");
  expect(daily(j, now).streak).toBe(0);
});
test("finish requires active time, 90% coverage, notes, 80% quiz and distinct evidence", () => {
  const j = initial(plan, now),
    p = empty(t.id);
  begin(j, t, "tab", now);
  const r = j.active!,
    at = now + r.target;
  p.watch[watchKey(t, p)] = { duration: 100, ranges: [[0, 90]] };
  p.read = [0, 1, 2];
  p.score = 80;
  p.solutions[t.problems[0].id] = "return 1;";
  p.solutions[t.problems[1].id] = "return 1;";
  expect(eligible(r, p, t, at)).toBe(false);
  p.solutions[t.problems[1].id] = "return 2;";
  expect(eligible(r, p, t, at - 1)).toBe(false);
  expect(eligible(r, p, t, at)).toBe(true);
  expect(eligible(r, { ...p, score: 60 }, t, at)).toBe(false);
  expect(eligible(r, { ...p, read: [0, 1] }, t, at)).toBe(false);
  p.watch[watchKey(t, p)].ranges = [[0, 89]];
  expect(eligible(r, p, t, at)).toBe(false);
  interrupt(j, at);
  expect(elapsed(r, at + minute)).toBe(r.target);
});

test("every assessment covers its week and unlocks only the following week", () => {
  const gates: Record<number, number> = {};
  for (const w of [1, 2, 3, 4, 5]) {
    const group = topics.filter((t) => t.week === w);
    expect(group.length).toBeGreaterThan(0);
    expect(group.every((t) => !locked(t, gates))).toBe(true);
    const questions = assessment(w);
    expect(new Set(questions.map((q) => q.question)).size).toBe(10);
    expect(new Set(questions.map((q) => q.topic))).toEqual(
      new Set(group.map((t) => t.title)),
    );
    gates[w] = 60;
    expect(
      topics.filter((t) => t.week > w).every((t) => locked(t, gates)),
    ).toBe(true);
    gates[w] = gradeWeek(
      w,
      questions.map((q) => q.answer),
    );
    expect(gates[w]).toBe(100);
  }
});
