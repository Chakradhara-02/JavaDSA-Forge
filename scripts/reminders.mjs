import { chromium } from "playwright";
import assert from "node:assert/strict";
const origin = process.env.BASE_URL || "http://127.0.0.1:3187";
const browser = await chromium.launch({
  channel: process.env.CHANNEL || "chrome",
});
try {
  const ctx = await browser.newContext({
    timezoneId: "Asia/Kolkata",
    viewport: { width: 390, height: 840 },
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(5500);
  page.on("pageerror", (e) => console.log(e.message));
  const button = (name) => page.getByRole("button", { name, exact: true });
  const click = (name) => button(name).click();
  await page.clock.install({ time: new Date("2026-12-14T05:59:40+05:30") });
  await page.goto(origin);
  await click("Not now");
  await page.getByRole("link", { name: "Schedule" }).click();
  await page.getByRole("switch").click();
  await click("Weekdays");
  await click("Longer session");
  await click("Add time");
  await page.getByLabel("Study time 3").fill("20:00");
  assert.equal(await button("Save schedule").isDisabled(), true);
  await click("Remove time 3");
  await click("Save schedule");
  await page.getByText("Schedule saved.").waitFor();
  await click("Test notification");
  await page.getByText(/Test alarm ·/).waitFor();
  await page.reload();
  await page.getByRole("switch", { checked: true }).waitFor();
  assert.equal(await page.locator("#minutes").inputValue(), "50");
  await page.screenshot({
    path: "test-results/schedule390.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 1300, height: 940 });
  await page.screenshot({ path: "test-results/schedule.png" });
  await page.clock.fastForward(22000);
  await click("Snooze 5 min (2 left)");
  await page.clock.fastForward(301000);
  await click("Snooze 5 min (1 left)");
  await page.reload();
  await page.getByRole("switch", { checked: true }).waitFor();
  await page.clock.fastForward(301000);
  await button("No snoozes left").waitFor();
  assert.equal(await button("No snoozes left").isDisabled(), true);
  await page.clock.fastForward(300000);
  await page.getByText("Start your practice now").waitFor();
  await page.clock.fastForward(900000);
  await page.getByText("Final study reminder").waitFor();
  await click("Start studying");
  await page.waitForURL("**/topic/oop");
  await page.reload({ waitUntil: "domcontentloaded" });
  await page
    .getByRole("heading", { name: "Object-oriented programming" })
    .waitFor();
  assert.equal(await button("Start studying").count(), 0);
  console.log("In-app reminders, snoozes, reload and start passed");
} finally {
  await browser.close();
}
