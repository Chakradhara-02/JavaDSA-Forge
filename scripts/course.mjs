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
  await page.goto(url);
  await page.getByText("24 topics", { exact: true }).waitFor();
  assert.equal(await page.locator(".rowLink").count(), 24);
  for (const week of [1, 2, 3, 4, 5]) {
    const bank = data.filter((t) => t.week === week);
    const next = data.find((t) => t.week === week + 1);
    if (next) {
      await page.goto(url + "#/topic/" + next.id);
      await page.getByText("Week " + (week + 1) + " is locked").waitFor();
      await page.getByText("Take the assessment").click();
    } else await page.goto(url + "#/review/" + week);
    await page
      .getByRole("heading", { name: "Week " + week + " assessment" })
      .waitFor();
    for (let i = 0; i < 10; i++) {
      const n = i % bank.length,
        q = bank[n].quiz[(Math.floor(i / bank.length) + n) % 5];
      const field = page.locator("fieldset").nth(i);
      assert((await field.innerText()).includes(q.question));
      await field.getByRole("radio").nth(q.answer).check();
    }
    await btn("Submit assessment").click();
    await page.getByText(/^100% · /).waitFor();
    await page.getByText("Continue", { exact: true }).click();
    if (next) await btn("Start focus").waitFor();
    console.log("Passed assessment", week);
  }
  await page.reload();
  await page.getByText("24 topics", { exact: true }).waitFor();
  for (const t of data.slice(10)) {
    await page.goto(url + "#/topic/" + t.id);
    await page.getByRole("heading", { name: t.title, exact: true }).waitFor();
    await btn("Backup").click();
    await page
      .locator(".videoLink")
      .filter({ hasText: t.backup.videoTitle })
      .waitFor();
    await btn("Notes").click();
    for (const note of t.notes) {
      await btn(note.level).click();
      await page
        .getByRole("heading", { name: note.title, exact: true })
        .waitFor();
      await fits();
    }
    await btn("Practice").click();
    assert.equal(await page.locator(".problem").count(), 5);
    await btn("Quiz").click();
    assert.equal(await page.locator("fieldset").count(), 5);
    await fits();
  }
  assert.deepEqual(errors, []);
  console.log("All 14 added lessons passed", url);
} finally {
  await browser.close();
  host.close();
}
