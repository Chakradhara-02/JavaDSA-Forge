import express from "express";
import cron from "node-cron";
import * as push from "web-push";
import { resolve } from "node:path";
import { mkdirSync } from "node:fs";
import { keys, dir } from "./keys.mjs";
import { createApp } from "./api.mjs";
mkdirSync(dir, { recursive: true, mode: 0o700 });
const { publicKey, privateKey } = keys();
push.setVapidDetails(
  process.env.VAPID_SUBJECT || "mailto:local@example.com",
  publicKey,
  privateKey,
);
const { api, tick } = createApp(
  resolve(dir, "devices.sqlite"),
  publicKey,
  push.sendNotification,
);
const dist = resolve("dist");
api.use(
  express.static(dist, {
    setHeaders(res, file) {
      if (file.endsWith("sw.js")) res.set("Cache-Control", "no-cache");
    },
  }),
);
api.get("/{*path}", (_req, res) => res.sendFile(resolve(dist, "index.html")));
const port = Number(process.env.PORT || 3187);
api.listen(port, "127.0.0.1", () => {
  console.log("JavaDSA Forge listening on http://127.0.0.1:" + port);
  const run = () =>
    tick().catch(() =>
      console.error("Reminder dispatch failed. Retrying next tick."),
    );
  cron.schedule("*/10 * * * * *", run, { noOverlap: true });
  void run();
});
