import { chromium } from "playwright";
import assert from "node:assert/strict";
const origin = process.env.BASE_URL || "http://127.0.0.1:3187";
const browser = await chromium.launch({
  channel: process.env.CHANNEL || "chrome",
});
try {
  const ctx = await browser.newContext({ permissions: ["notifications"] });
  // Simulated subscription stays inside the isolated browser context.
  await ctx.addInitScript(() => {
    const fake = {
      endpoint: "https://fcm.googleapis.com/mock",
      keys: { auth: "a".repeat(22), p256dh: "b".repeat(87) },
    };
    PushManager.prototype.getSubscription = async () => null;
    PushManager.prototype.subscribe = async () => ({ toJSON: () => fake });
  });
  const sync = [];
  await ctx.route("**/api/reminders/sync", (r) => {
    sync.push(r.request().postDataJSON());
    return r.fulfill({ status: 204 });
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(7000);
  await page.goto(origin + "/schedule");
  await page.getByRole("button", { name: "Enable notifications" }).click();
  await page.getByText(/Web Push connected/).waitFor();
  assert.equal(sync.length, 1);
  const worker = ctx.serviceWorkers()[0];
  const other = await ctx.newPage();
  await page.close();
  assert.equal(ctx.pages().length, 1);
  const note = await worker.evaluate(async () => {
    const payload = JSON.stringify({ test: true });
    let sent, shown;
    const original = self.registration.showNotification.bind(self.registration);
    self.registration.showNotification = async (title, opts) => {
      shown = title;
      await original(title, opts);
    };
    const event = new PushEvent("push", { data: payload });
    Object.defineProperty(event, "waitUntil", {
      value: (p) => {
        sent = p;
      },
    });
    self.dispatchEvent(event);
    await sent;
    const notifications = await self.registration.getNotifications();
    const title = notifications[0]?.title;
    notifications.forEach((n) => n.close());
    return { title, shown, waited: !!sent };
  });
  assert.equal(note.shown, "JavaDSA Forge");
  console.log(
    "Synthetic push reached the production worker with no app tab open.",
  );
  await other.close();
} finally {
  await browser.close();
}
