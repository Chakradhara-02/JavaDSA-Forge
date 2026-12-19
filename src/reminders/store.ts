import Dexie, { type Table } from "dexie";
import {
  alarmAt,
  blank,
  initialSchedule,
  minute,
  respond,
  slots,
  type Alarm,
  type Responses,
  type Schedule,
} from "./engine";

export interface Preferences {
  device: string;
  revision: number;
  synced: number;
  prompted: boolean;
  schedule: Schedule;
  subscription: PushSubscriptionJSON | null;
  responses: Responses;
  sounded: Record<string, number>;
  delivered: Record<string, number>;
}
const db = new Dexie("JavaDSAForgeReminders") as Dexie & {
  settings: Table<Preferences, number>;
};
db.version(1).stores({ settings: "" });
export const read = () => db.settings.get(1);
export async function change(update: (p: Preferences) => void, sync = false) {
  return db.transaction("rw", db.settings, async () => {
    const p: Preferences = (await read()) ?? {
      device: crypto.randomUUID(),
      revision: 0,
      synced: 0,
      prompted: false,
      schedule: initialSchedule(),
      subscription: null,
      responses: {},
      sounded: {},
      delivered: {},
    };
    update(p);
    if (sync) {
      p.revision++;
    }
    for (const key in p.responses)
      if (Number(key) < Date.now() - 24 * 60 * minute) delete p.responses[key];
    for (const map of [p.sounded, p.delivered])
      for (const key in map)
        if (map[key] < Date.now() - 24 * 60 * minute) delete map[key];
    await db.settings.put(p, 1);
    return p;
  });
}
export async function api(path: string, data?: unknown) {
  const res = await fetch("/api/reminders/" + path, {
    method: data ? "POST" : "GET",
    body: data ? JSON.stringify(data) : undefined,
    headers: { "Content-Type": "application/json" },
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok || (data && res.status !== 204)) throw Error(String(res.status));
  return res;
}
export async function sync() {
  const p = await read();
  if (!p || p.synced === p.revision) return true;
  const { device, revision, subscription, schedule, responses } = p;
  try {
    await api("sync", { device, revision, subscription, schedule, responses });
    await change((current) => {
      current.synced = Math.max(current.synced, revision);
    });
    return true;
  } catch {
    return false;
  }
}
export async function saveSchedule(schedule: Schedule) {
  const p = await change((p) => {
    const resume = schedule.enabled && !p.schedule.enabled;
    p.schedule = { ...schedule, since: resume ? Date.now() : p.schedule.since };
    if (p.subscription) p.revision++;
  });
  return p.synced === p.revision || sync();
}
export async function act(alarm: Alarm, action: "start" | "snooze") {
  const now = Date.now();
  let changed = false;
  await change((p) => {
    const prev = p.responses[alarm.start] ?? blank();
    const current = alarmAt(p.schedule, alarm.start, p.responses, now);
    if (
      !current ||
      current.key !== alarm.key ||
      !slots(p.schedule, now).includes(alarm.start)
    )
      return;
    const state = respond(prev, action, now);
    if (state === prev) return;
    changed = true;
    p.responses[alarm.start] = state;
    if (p.subscription) p.revision++;
  });
  return changed;
}
export async function claimSound(key: string) {
  let claimed = false;
  await change((p) => {
    if (!p.sounded[key] && !p.delivered[key]) {
      p.sounded[key] = Date.now();
      claimed = true;
    }
  });
  return claimed;
}
