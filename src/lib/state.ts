import Dexie, { type Table } from "dexie";
import { create } from "zustand";
import { videoId, type Topic, type Video } from "./course";
import { percent, type Coverage } from "./watch";
export type Progress = {
  id: string;
  opened?: number;
  local?: string;
  saved?: boolean;
  read: number[];
  solutions: Record<number, string>;
  score?: number;
  source: "primary" | "backup" | "custom";
  custom?: Video;
  watch: Record<string, Coverage>;
  reports: Record<string, number>;
};
export const empty = (id: string): Progress => ({
  id,
  source: "primary",
  read: [],
  solutions: {},
  watch: {},
  reports: {},
});
export const selected = (t: Topic, p: Progress): Video =>
  p.source === "backup"
    ? t.backup
    : p.source === "custom" && p.custom
      ? p.custom
      : t;
export function watchKey(t: Topic, p: Progress) {
  return p.local ?? videoId(selected(t, p).videoUrl)!;
}
export function checklist(t: Topic, p: Progress, required = 1) {
  return [
    percent(p.watch[watchKey(t, p)]) >= 90,
    p.read.length === 3,
    new Set(
      t.problems
        .map((b) => p.solutions[b.id]?.trim())
        .filter((v) => v && proof(v)),
    ).size >= required,
    (p.score ?? 0) >= 80,
  ];
}
export function status(t: Topic, p: Progress, required = 1) {
  if (t.locked) return "Locked";
  if (checklist(t, p, required).every(Boolean)) return "Done";
  return p.opened ||
    p.read.length ||
    p.score !== undefined ||
    Object.keys(p.solutions).length ||
    Object.keys(p.watch).length
    ? "In progress"
    : "Not started";
}
export function proof(s: string) {
  const v = s.trim();
  if (/^[a-z][a-z0-9+.-]*:/i.test(v)) {
    try {
      return /^https?:\/\//i.test(v) && !!new URL(v).hostname && !/\s/.test(v);
    } catch {
      return false;
    }
  }
  return v.length >= 8 && /[;{}()]/.test(v);
}
export const db = new Dexie("JavaDSAForge") as Dexie & {
  progress: Table<Progress, string>;
};
db.version(1).stores({ progress: "id" });
type Store = {
  records: Record<string, Progress>;
  ready: boolean;
  error: boolean;
  patch: (id: string, changes: Partial<Progress>) => void;
};
export const useStore = create<Store>((set, get) => ({
  records: {},
  ready: false,
  error: false,
  patch(id, changes) {
    const record = { ...(get().records[id] ?? empty(id)), ...changes, id };
    set((s) => ({ records: { ...s.records, [id]: record } }));
    db.progress.put(record).catch(() => set({ error: true }));
  },
}));
export const hydrate = async () => {
  try {
    const all = await db.progress.toArray();
    useStore.setState({
      records: Object.fromEntries(all.map((p) => [p.id, p])),
      ready: true,
    });
  } catch {
    useStore.setState({ ready: true, error: true });
  }
};
