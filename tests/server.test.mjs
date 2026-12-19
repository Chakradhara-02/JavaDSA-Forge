import { test, expect } from "vitest";
import { createApp } from "../server/api.mjs";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import { initialSchedule, minute } from "../src/reminders/engine";
const start = Date.parse("2026-12-14T06:00Z");
const base = {
  device: randomUUID(),
  revision: 1,
  schedule: { ...initialSchedule(), enabled: true, zone: "UTC" },
  responses: {},
  subscription: {
    endpoint: "https://fcm.googleapis.com/fake",
    keys: { auth: "a".repeat(22), p256dh: "b".repeat(87) },
  },
};
test("server validates input, deduplicates and honors offline actions", async () => {
  const sent = [];
  let clock = start,
    expired = false;
  const app = createApp(
    ":memory:",
    "test",
    async (_, payload) => {
      if (expired) throw { statusCode: 410 };
      sent.push(JSON.parse(payload));
    },
    () => clock,
  );
  const http = app.api.listen(0, "127.0.0.1");
  await once(http, "listening");
  async function post(body, path = "sync") {
    const res = await fetch(
      "http://127.0.0.1:" + http.address().port + "/api/reminders/" + path,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      },
    );
    return res.status;
  }
  try {
    expect(
      await post({
        ...base,
        subscription: { ...base.subscription, endpoint: "http://127.0.0.1/" },
      }),
    ).toBe(400);
    expect(
      await post({ ...base, schedule: { ...base.schedule, times: ["25:00"] } }),
    ).toBe(400);
    expect(await post(base)).toBe(204);
    await app.tick();
    await app.tick();
    expect(sent.map((x) => x.step)).toEqual([0]);
    for (const m of [5, 15, 30]) {
      clock = start + m * minute;
      await app.tick();
    }
    expect(sent.map((x) => x.step)).toEqual([0, 1, 2, 3]);
    const snooze = {
      ...base,
      revision: 2,
      responses: {
        [start]: { snoozes: 1, until: clock + 5 * minute, acknowledged: false },
      },
    };
    expect(await post(snooze)).toBe(204);
    expect(await post(base)).toBe(409);
    clock += 4 * minute;
    await app.tick();
    expect(sent.length).toBe(4);
    clock += minute;
    await app.tick();
    expect(sent.at(-1).snoozes).toBe(1);
    clock = start + 14 * 60 * minute;
    expect(
      await post({
        ...base,
        revision: 3,
        responses: { [clock]: { acknowledged: true, until: 0, snoozes: 0 } },
      }),
    ).toBe(204);
    await app.tick();
    expect(sent.length).toBe(5);
    expect(await post({ device: base.device }, "test")).toBe(204);
    expect(sent.at(-1).test).toBe(true);
    expired = true;
    expect(await post({ device: base.device }, "test")).toBe(410);
    expired = false;
    expect(await post({ device: base.device }, "test")).toBe(410);
  } finally {
    http.close();
    app.close();
  }
});
