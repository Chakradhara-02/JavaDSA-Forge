import { it, expect } from "vitest";
import {
  alarms,
  blank,
  minute,
  initialSchedule,
  nextTime,
  respond,
  slots,
} from "../src/reminders/engine";
const s = {
  ...initialSchedule(),
  enabled: true,
  zone: "Asia/Kolkata",
  days: [1, 3],
  times: ["06:00", "20:00"],
};
const at = Date.parse("2026-12-14T06:00:00+05:30");
it("respects weekdays, multiple slots and activation dates", () => {
  expect(nextTime(s, {}, at - 1)).toBe(at);
  expect(nextTime(s, {}, at)).toBe(at + 14 * 60 * minute);
  expect(nextTime(s, {}, at + 15 * 60 * minute)).toBe(at + 48 * 60 * minute);
  expect(alarms({ ...s, since: at + 1 }, {}, at + 1000)).toEqual([]);
  expect(nextTime({ ...s, enabled: false }, {}, at)).toBeUndefined();
});
it("skips DST gaps and fires once in a repeated hour", () => {
  const ny = { ...s, days: [7], zone: "America/New_York", times: ["02:30"] };
  expect(slots(ny, Date.parse("2026-03-08T18:00Z"))).toEqual([]);
  expect(
    slots({ ...ny, times: ["01:30"] }, Date.parse("2026-11-01T18:00Z")),
  ).toEqual([Date.parse("2026-11-01T05:30Z")]);
});
it("carries an evening slot across midnight", () => {
  const evening = { ...s, times: ["23:55"] };
  expect(
    alarms(evening, {}, Date.parse("2026-12-15T00:10:00+05:30"))[0].step,
  ).toBe(2);
});
it("increments at zero, five, fifteen and thirty minutes", () => {
  for (const [m, step] of [
    [0, 0],
    [4, 0],
    [5, 1],
    [14, 1],
    [15, 2],
    [29, 2],
    [30, 3],
  ])
    expect(alarms(s, {}, at + m * minute)[0].step).toBe(step);
  expect(alarms(s, {}, at + 45 * minute)).toEqual([]);
});
it("caps snoozes per slot and preserves later escalation", () => {
  const one = respond(blank(), "snooze", at + minute);
  expect(respond(one, "snooze", at + 2 * minute)).toBe(one);
  expect(alarms(s, { [at]: one }, at + 5 * minute)).toEqual([]);
  expect(alarms(s, { [at]: one }, at + 6 * minute)[0].due).toBe(
    at + 6 * minute,
  );
  const two = respond(one, "snooze", at + 6 * minute);
  expect(alarms(s, { [at]: two }, at + 11 * minute)[0].snoozes).toBe(2);
  expect(respond(two, "snooze", at + 12 * minute)).toBe(two);
  expect(alarms(s, { [at]: two }, at + 15 * minute)[0].step).toBe(2);
  const started = respond(two, "start", at + 12 * minute);
  expect(alarms(s, { [at]: started }, at + 30 * minute)).toEqual([]);
  expect(alarms(s, { [at]: started }, at + 14 * 60 * minute)[0].snoozes).toBe(
    0,
  );
});
