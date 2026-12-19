import Dexie, { liveQuery, type Table } from "dexie";
import { create } from "zustand";
import { initial, settle, type Journal } from "./logic";
import { initialSchedule, type Schedule } from "../reminders/engine";
import { read } from "../reminders/store";

export const owner = crypto.randomUUID();
export const db = new Dexie("JavaDSAForgeFocus") as Dexie & {
  journal: Table<Journal, number>;
};
db.version(1).stores({ journal: "" });
export const useFocus = create<{
  journal: Journal;
  ready: boolean;
  error: boolean;
}>(() => ({
  journal: initial(initialSchedule(), Date.now()),
  ready: false,
  error: false,
}));
function fail() {
  useFocus.setState({ error: true, ready: true });
}
export async function update(fn: (j: Journal) => void) {
  try {
    await db.transaction("rw", db.journal, async () => {
      const j = await db.journal.get(1);
      if (!j) return;
      fn(j);
      await db.journal.put(j, 1);
    });
  } catch {
    fail();
  }
}
export function startLedger() {
  const state = liveQuery(() => db.journal.get(1)).subscribe({
    next: (j) => {
      if (j) useFocus.setState({ journal: j, ready: true });
    },
    error: fail,
  });
  async function reconcile(schedule?: Schedule) {
    const plan = schedule ?? (await read())?.schedule ?? initialSchedule();
    const now = Date.now();
    await db.transaction("rw", db.journal, async () => {
      const j = (await db.journal.get(1)) ?? initial(plan, now);
      settle(j, plan, now);
      await db.journal.put(j, 1);
    });
  }
  let lastPlan = "";
  const prefs = liveQuery(read).subscribe({
    next: (p) => {
      const key = JSON.stringify(p?.schedule ?? initialSchedule());
      if (key !== lastPlan) {
        lastPlan = key;
        void reconcile(p?.schedule).catch(fail);
      }
    },
    error: fail,
  });
  const refresh = () => {
    if (!document.hidden) void reconcile().catch(fail);
  };
  const interval = setInterval(refresh, 30000);
  document.addEventListener("visibilitychange", refresh);
  return () => {
    clearInterval(interval);
    prefs.unsubscribe();
    state.unsubscribe();
    document.removeEventListener("visibilitychange", refresh);
  };
}
