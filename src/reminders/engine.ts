import { DateTime } from "luxon";

export interface Schedule {
  enabled: boolean;
  days: number[];
  times: string[];
  minutes: number;
  zone: string;
  since: number;
}
export interface ResponseState {
  snoozes: number;
  until: number;
  acknowledged: boolean;
}
export type Responses = Record<string, ResponseState>;
export const minute = 60000;
export const offsets = [0, 5, 15, 30];
export const maxSnoozes = 2;
export const blank = (): ResponseState => ({
  snoozes: 0,
  until: 0,
  acknowledged: false,
});
export const initialSchedule = (): Schedule => ({
  enabled: false,
  days: [1, 2, 3, 4, 5, 6, 7],
  times: ["06:00", "20:00"],
  minutes: 45,
  zone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
  since: 0,
});

// Wall-clock recurrences keep the chosen local hour across daylight-saving changes.
// Skip nonexistent hours, and fire only once for a repeated hour.
export function slots(s: Schedule, now: number, daysAhead = 0) {
  const result: number[] = [];
  if (!s.enabled) return result;
  const today = DateTime.fromMillis(now, { zone: s.zone }).startOf("day");
  for (let n = -1; n <= daysAhead; n++) {
    const day = today.plus({ days: n });
    if (!s.days.includes(day.weekday)) continue;
    for (const time of s.times) {
      const [hour, minute] = time.split(":").map(Number);
      const at = day.set({ hour, minute, second: 0, millisecond: 0 });
      if (!at.isValid || at.hour !== hour || at.minute !== minute) continue;
      const start = Math.min(
        ...at.getPossibleOffsets().map((d) => d.toMillis()),
      );
      if (start >= s.since) result.push(start);
    }
  }
  return result.sort((a, b) => a - b);
}
export function respond(
  r: ResponseState,
  action: "start" | "snooze",
  now: number,
): ResponseState {
  if (r.acknowledged) return r;
  if (action === "start") return { ...r, acknowledged: true };
  if (r.snoozes >= maxSnoozes || now < r.until) return r;
  return { ...r, snoozes: r.snoozes + 1, until: now + 5 * minute };
}
export interface Alarm {
  start: number;
  due: number;
  step: number;
  key: string;
  body: string;
  title: string;
  snoozes: number;
}
export function alarmAt(
  s: Schedule,
  start: number,
  responses: Responses,
  now: number,
): Alarm | undefined {
  const state = responses[start] ?? blank();
  if (
    !s.enabled ||
    now < start ||
    now < state.until ||
    state.acknowledged ||
    now >= start + 60 * minute
  )
    return;
  const step = offsets.filter((n) => start + n * minute <= now).length - 1;
  // A snooze replaces any intervening reminder. Later escalations keep the original clock.
  const due = Math.max(start + offsets[step] * minute, state.until);
  if (now >= due + 15 * minute) return;
  const time = DateTime.fromMillis(start, { zone: s.zone }).toFormat("h:mm a");
  const delay = Math.floor((now - start) / minute);
  const title = [
    "Time to study",
    "Your session is waiting",
    "Start your practice now",
    "Final study reminder",
  ][step];
  const body = [
    time +
      " · Your " +
      s.minutes +
      "-minute study block is ready. Open your next topic.",
    time + " · " + delay + " minutes have passed. Pick up where you left off.",
    time +
      " · You’re " +
      delay +
      " minutes late. Put distractions aside and start now.",
    time +
      " · " +
      delay +
      " minutes late. This is the last reminder for this study block.",
  ][step];
  return {
    start,
    due,
    key: start + "-" + due,
    step,
    title,
    body,
    snoozes: state.snoozes,
  };
}
export function alarms(s: Schedule, responses: Responses, now: number) {
  return slots(s, now)
    .map((start) => alarmAt(s, start, responses, now))
    .filter((a): a is Alarm => !!a);
}
export function nextTime(s: Schedule, responses: Responses, now: number) {
  const upcoming = slots(s, now, 7).flatMap((start) => {
    const r = responses[start];
    return r?.acknowledged
      ? []
      : start > now
        ? [start]
        : r?.until > now
          ? [r.until]
          : [];
  });
  return upcoming.sort((a, b) => a - b)[0];
}
