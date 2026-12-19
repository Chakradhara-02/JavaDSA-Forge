import { z } from "zod";
import { DateTime } from "luxon";
import { topics, videoId } from "./course";
import { db as lessons, hydrate, proof } from "./state";
import { db as ledger } from "../focus/store";
import { change, sync } from "../reminders/store";

const stamp = z.number().nonnegative().max(8640000000000000);
const unique = <T>(a: T[]) => new Set(a).size === a.length;
const topic = z.string().refine((id) => topics.some((t) => t.id === id));
const score = z.int().min(0).max(100);
const zone = z.string().refine((v) => DateTime.now().setZone(v).isValid);
const key = z.string().regex(/^([\w-]{11}|file:.+)$/);
const coverage = z
  .object({
    duration: z.number().positive(),
    ranges: z.array(z.tuple([z.number().nonnegative(), z.number().positive()])),
  })
  .refine((c) =>
    c.ranges.every(
      ([a, b], i) =>
        a < b && b <= c.duration && (!i || a >= c.ranges[i - 1][1]),
    ),
  );
const progress = z
  .object({
    id: topic,
    opened: stamp.optional(),
    saved: z.boolean().optional(),
    local: z.string().startsWith("file:").optional(),
    read: z.array(z.int().min(0).max(2)).refine(unique),
    solutions: z.record(z.string(), z.string().refine(proof)),
    score: score.multipleOf(20).optional(),
    source: z.enum(["primary", "backup", "custom"]),
    custom: z
      .object({
        videoUrl: z.string().refine((s) => !!videoId(s)),
        videoTitle: z.string(),
        channel: z.string(),
        verified: z.literal(false),
      })
      .optional(),
    watch: z.record(key, coverage),
    reports: z.record(z.string().regex(/^[\w-]{11}$/), stamp),
  })
  .refine(
    (p) =>
      (p.source !== "custom" || p.custom) &&
      Object.keys(p.solutions).every((id) =>
        topics
          .find((t) => t.id === p.id)
          ?.problems.some((b) => String(b.id) === id),
      ),
  );
const rules = z.object({
  mode: z.enum(["Chill", "Strict", "Hardcore"]),
  required: z.int().min(1).max(5),
  pledge: z.string().max(180),
});
const schedule = z.object({
  enabled: z.boolean(),
  zone,
  since: stamp,
  minutes: z.int().min(5).max(240),
  days: z.array(z.int().min(1).max(7)).min(1).refine(unique),
  times: z
    .array(z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/))
    .min(1)
    .max(12)
    .refine(unique),
});
const history = rules.extend({
  id: z.string(),
  topic,
  started: stamp,
  target: z.number().positive(),
  elapsed: stamp,
  last: z.null(),
  strikes: z.array(stamp).max(3),
  owner: z.string(),
  zone,
  end: stamp,
  date: z.iso.date(),
  outcome: z.enum(["passed", "abandoned", "distracted"]),
});
export const backup = z.object({
  format: z.literal("JavaDSA-Forge/1"),
  created: stamp,
  progress: z.array(progress).refine((a) => unique(a.map((p) => p.id))),
  journal: z.object({
    rules,
    schedule,
    checked: stamp.refine(
      (v) => v >= Date.UTC(2025, 0) && v <= Date.now() + 86400000,
    ),
    planned: z.record(z.iso.date(), z.int().nonnegative()),
    gates: z.record(z.string().regex(/^\d+$/), score.multipleOf(10)),
    history: z.array(history).refine((a) => unique(a.map((h) => h.id))),
    active: z.never().optional(),
  }),
});
export type Backup = z.infer<typeof backup>;
export async function snapshot() {
  const journal = await ledger.journal.get(1);
  return backup.parse({
    format: "JavaDSA-Forge/1",
    created: Date.now(),
    progress: await lessons.progress.toArray(),
    journal,
  });
}
export async function restore(data: Backup) {
  const old = await snapshot();
  const replace = (rows: Backup["progress"]) =>
    lessons.transaction("rw", lessons.progress, async () => {
      await lessons.progress.clear();
      await lessons.progress.bulkPut(rows);
    });
  await replace(data.progress);
  try {
    await ledger.transaction("rw", ledger.journal, async () => {
      if ((await ledger.journal.get(1))?.active) throw Error("Session active");
      await ledger.journal.put(data.journal, 1);
    });
    try {
      await change((p) => {
        p.schedule = data.journal.schedule;
        p.responses = {};
        p.sounded = {};
        p.delivered = {};
        if (p.subscription) p.revision++;
      });
    } catch (e) {
      await ledger.journal.put(old.journal, 1);
      throw e;
    }
  } catch (e) {
    await replace(old.progress);
    throw e;
  }
  await hydrate();
  void sync().catch(() => {});
}
