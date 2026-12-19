import express from "express";
import { rateLimit } from "express-rate-limit";
import { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import { alarms, minute } from "../src/reminders/engine.ts";

const unique = (a) => new Set(a).size === a.length;
const schedule = z.object({
  enabled: z.boolean(),
  days: z.array(z.number().int().min(1).max(7)).min(1).max(7).refine(unique),
  times: z
    .array(z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/))
    .min(1)
    .max(12)
    .refine(unique),
  minutes: z.number().int().min(5).max(240),
  zone: z
    .string()
    .max(80)
    .refine((x) => {
      try {
        new Intl.DateTimeFormat("en", { timeZone: x });
        return true;
      } catch {
        return false;
      }
    }),
  since: z.number().int().nonnegative(),
});
const device = z.uuid();
const endpoint = z
  .url()
  .max(3072)
  .refine((input) => {
    const url = new URL(input);
    const allowed = [
      "fcm.googleapis.com",
      "updates.push.services.mozilla.com",
      "web.push.apple.com",
      "push.services.mozilla.com",
    ];
    return (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      !url.port &&
      (allowed.includes(url.hostname) ||
        url.hostname.endsWith(".notify.windows.com") ||
        url.hostname.endsWith(".push.apple.com"))
    );
  });
const subscription = z.object({
  endpoint,
  keys: z.object({
    auth: z.string().regex(/^[\w-]{22}$/),
    p256dh: z.string().regex(/^[\w-]{87}$/),
  }),
});
const revision = z.number().int().nonnegative();
const schema = z.object({
  device,
  revision,
  schedule,
  subscription: subscription.nullable(),
  responses: z.record(
    z.string().regex(/^\d{13}$/),
    z.object({
      snoozes: z.number().int().min(0).max(2),
      until: z.number().int().nonnegative(),
      acknowledged: z.boolean(),
    }),
  ),
});

export function createApp(path, publicKey, send, now = Date.now) {
  const db = new DatabaseSync(path);
  db.exec(
    "CREATE TABLE IF NOT EXISTS devices(id TEXT PRIMARY KEY, rev INTEGER NOT NULL, config TEXT, sent TEXT NOT NULL)",
  );
  const get = db.prepare("SELECT * FROM devices WHERE id=?");
  const remove = db.prepare(
    "UPDATE devices SET config=NULL WHERE id=? AND rev=?",
  );
  const api = express();
  api.disable("x-powered-by");
  api.use(
    "/api",
    rateLimit({ windowMs: 60000, limit: 100 }),
    express.json({ limit: "32kb" }),
    (req, res, next) => {
      res.set("Cache-Control", "no-store");
      if (
        req.method !== "GET" &&
        (!req.is("application/json") ||
          req.get("sec-fetch-site") === "cross-site")
      )
        return res.sendStatus(403);
      next();
    },
  );
  api.get("/api/reminders/key", (_req, res) => res.json({ publicKey }));
  api.post("/api/reminders/sync", (req, res) => {
    const data = schema.safeParse(req.body);
    if (!data.success) return res.sendStatus(400);
    const { device: id, revision: rev, ...config } = data.data;
    const old = get.get(id);
    if (old && old.rev > rev) return res.sendStatus(409);
    const sent = JSON.parse(old?.sent ?? "{}");
    db.prepare("INSERT OR REPLACE INTO devices VALUES(?,?,?,?)").run(
      id,
      rev,
      config.subscription ? JSON.stringify(config) : null,
      JSON.stringify(sent),
    );
    res.sendStatus(204);
  });
  async function deliver(row, payload) {
    try {
      await send(JSON.parse(row.config).subscription, JSON.stringify(payload), {
        TTL: 90,
        urgency: "high",
        timeout: 10000,
      });
      return 204;
    } catch (error) {
      if (error.statusCode === 404 || error.statusCode === 410) {
        remove.run(row.id, row.rev);
        return 410;
      }
      return 502;
    }
  }
  api.post(
    "/api/reminders/test",
    rateLimit({ windowMs: 60000, limit: 6 }),
    async (req, res) => {
      if (!device.safeParse(req.body?.device).success)
        return res.sendStatus(400);
      const row = get.get(req.body.device);
      if (!row?.config) return res.sendStatus(410);
      res.sendStatus(
        await deliver(row, {
          test: true,
          title: "JavaDSA Forge",
          body: "Test received. Study reminders are connected.",
        }),
      );
    },
  );
  api.use("/api", (_req, res) => res.sendStatus(404));
  let running = false;
  async function tick() {
    if (running) return;
    running = true;
    try {
      for (const row of db
        .prepare("SELECT * FROM devices WHERE config IS NOT NULL")
        .all()) {
        const { schedule, responses } = JSON.parse(row.config);
        if (!schedule.enabled) continue;
        const sent = JSON.parse(row.sent);
        for (const alarm of alarms(schedule, responses, now())) {
          if (sent[alarm.key] || now() - alarm.due > 2 * minute) continue;
          const current = get.get(row.id);
          if (!current?.config || current.rev !== row.rev) break;
          const code = await deliver(row, alarm);
          if (code === 410) break;
          if (code !== 204) continue;
          sent[alarm.key] = now();
          for (const key in sent)
            if (sent[key] < now() - 24 * 60 * minute) delete sent[key];
          db.prepare("UPDATE devices SET sent=? WHERE id=?").run(
            JSON.stringify(sent),
            row.id,
          );
        }
      }
    } finally {
      running = false;
    }
  }
  return { api, tick, close: () => db.close() };
}
