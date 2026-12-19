import { chromium } from "playwright";
import express from "express";
import { once } from "node:events";
import assert from "node:assert/strict";
import data from "../data/curriculum.json" with { type: "json" };
const host = express()
  .use("/JavaDSA-Forge", express.static("docs"))
  .listen(0, "127.0.0.1");
await once(host, "listening");
const url =
  process.env.PAGES_URL ||
  "http://127.0.0.1:" + host.address().port + "/JavaDSA-Forge/";
const browser = await chromium.launch({
  channel: process.env.CHANNEL || "chrome",
});
const page = await browser.newPage({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
});
page.setDefaultTimeout(10000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const btn = (name) => page.getByRole("button", { name, exact: true });
const fits = async () =>
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
try {
  await page.route("**/iframe_api", (r) =>
    r.fulfill({
      contentType: "application/javascript",
      body: "window.YT={Player:class {destroy(){} pauseVideo(){} getPlayerState(){return 2}}};window.onYouTubeIframeAPIReady()",
    }),
  );
  await page.goto(url + "#/topic/arrays");
  await page.getByText("Week 2 is locked").waitFor();
  await page.getByText("Take the assessment").click();
  const bank = data.filter((t) => t.week === 1);
  for (let i = 0; i < 10; i++) {
    const n = i % bank.length,
      q = bank[n].quiz[(Math.floor(i / bank.length) + n) % 5];
    await page
      .locator("fieldset")
      .nth(i)
      .getByRole("radio")
      .nth(i < 7 ? q.answer : (q.answer + 1) % 4)
      .check();
  }
  await btn("Submit assessment").click();
  await page.getByText("70% · Week 2 unlocked").waitFor();
  await page.getByText("Continue", { exact: true }).click();
  await btn("Start focus").waitFor();
  await page.reload();
  await btn("Start focus").waitFor();
  await page.goto(url + "#/focus");
  await page.locator("#penalty").fill("No gaming");
  await btn("Save rules").click();
  await page.getByText("Rules saved.").waitFor();
  await fits();
  await page.screenshot({ path: "test-results/rules.png" });
  await page.goto(url + "#/topic/oop");
  await btn("Start focus").waitFor();
  const clip = await page.evaluate(async () => {
    const canvas = document.createElement("canvas");
    const stream = canvas.captureStream(20),
      ctx = canvas.getContext("2d");
    const rec = new MediaRecorder(stream, { mimeType: "video/mp4" });
    const data = new Promise(
      (resolve) => (rec.ondataavailable = (e) => resolve(e.data)),
    );
    rec.start();
    const tick = setInterval(() => {
      ctx.fillStyle = "hsl(" + (Date.now() % 360) + ",70%,40%)";
      ctx.fillRect(0, 0, 300, 150);
    }, 50);
    await new Promise((r) => setTimeout(r, 3800));
    clearInterval(tick);
    rec.stop();
    stream.getTracks().forEach((t) => t.stop());
    return [...new Uint8Array(await (await data).arrayBuffer())];
  });
  await page.locator("input[type=file]").setInputFiles({
    name: "lesson.mp4",
    mimeType: "video/mp4",
    buffer: Buffer.from(clip),
  });
  await page.locator("video").evaluate((v) => v.play());
  await page.getByText("Watched", { exact: true }).first().waitFor();
  await btn("Start focus").click();
  await page.getByRole("timer").waitFor();
  await fits();
  await page.screenshot({ path: "test-results/timer.png" });
  assert(await btn("Finish").isDisabled());
  for (let i = 1; i <= 3; i++) {
    await page.evaluate(() => {
      for (const value of [true, false]) {
        Object.defineProperty(document, "hidden", {
          configurable: true,
          value,
        });
        document.dispatchEvent(new Event("visibilitychange"));
      }
    });
    if (i < 3) {
      await page.getByText(new RegExp(i + " of 3 distractions")).waitFor();
      await btn("Resume focus").click();
      await page.getByRole("alertdialog").waitFor({ state: "hidden" });
    }
  }
  await page.getByText("Session failed · Three distractions").waitFor();
  await page.getByText("Your commitment: No gaming").waitFor();
  await page.reload();
  await page.getByText("Session failed · Three distractions").waitFor();
  await btn("Dismiss session result").click();
  const link = (name) => page.getByRole("link", { name, exact: true });
  await link("Settings").click();
  const download = page.waitForEvent("download");
  await btn("Export data").click();
  const file = await (await download).path();
  const input = page.locator("input[type=file]");
  await input.setInputFiles({
    name: "bad.json",
    mimeType: "application/json",
    buffer: Buffer.from("{}"),
  });
  await page.getByText(/Invalid or incompatible/).waitFor();
  await input.setInputFiles(file);
  await btn("Cancel").click();
  await link("Roadmap").click();
  await btn("Save Object-oriented programming").click();
  await link("Settings").click();
  await input.setInputFiles(file);
  await btn("Replace local data").click();
  await page.getByText(/Backup restored/).waitFor();
  await page.reload();
  await link("Roadmap").click();
  await btn("Save Object-oriented programming").waitFor();
  await link("Analytics").first().click();
  await page.getByText(/0 of 1 passed/).waitFor();
  await btn("Previous month").click();
  await btn("Next month").click();
  await page.getByLabel("Focus time range").selectOption("7");
  for (const width of [320, 390, 680, 890, 1024, 1280]) {
    await page.setViewportSize({ width, height: 880 });
    await fits();
    if (width === 390 || width === 1280)
      await page.screenshot({
        path: "test-results/analytics" + width + ".png",
      });
  }
  console.log("Backup validation, restore, analytics and calendar passed");
  assert.deepEqual(errors, []);
  console.log(
    "Weekly unlock, local playback, focus, failure and pledge passed at",
    url,
  );
} catch (e) {
  console.log((await page.locator("body").innerText()).slice(0, 650), errors);
  throw e;
} finally {
  await browser.close();
  host.close();
}
