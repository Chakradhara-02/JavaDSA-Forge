import { chromium } from "playwright";
import assert from "node:assert/strict";
import data from "../data/curriculum.json" with { type: "json" };
const browser = await chromium.launch({
  channel: process.env.CHANNEL || "chrome",
});
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(5500);
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  const origin = process.env.BASE_URL || "http://127.0.0.1:5177";
  await page.route("**/iframe_api", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: "window.YT={Player:class {destroy(){} getPlayerState(){return 2}}};window.onYouTubeIframeAPIReady()",
    }),
  );
  const button = (name) => page.getByRole("button", { name, exact: true });
  const click = async (name) => button(name).click();
  const size = async () =>
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  await page.goto(origin);
  await click("Save Object-oriented programming");
  await page.getByRole("link", { name: "Saved", exact: true }).click();
  await page.waitForFunction(
    () => document.querySelectorAll(".rowLink").length === 1,
  );
  await page.locator(".rowLink").click();
  await click("Report broken video");
  await click("Backup");
  await click("Change video");
  await page.getByPlaceholder("Paste video URL").fill(data[1].videoUrl);
  await click("Use replacement");
  await page.getByText("Verify link").first().waitFor();
  await click("Primary");
  await size();
  await click("Notes");
  for (const note of data[0].notes) {
    await page.getByRole("button", { name: note.level }).click();
    await page.getByRole("checkbox").check();
    await size();
  }
  await click("Practice");
  await button("Add solution").first().click();
  await page.getByRole("textbox").fill("return true;");
  await click("Mark solved");
  await size();
  await click("Quiz");
  for (const [i, q] of data[0].quiz.entries())
    await page
      .locator("fieldset")
      .nth(i)
      .getByRole("radio")
      .nth(q.answer)
      .check();
  await click("Submit quiz");
  await page.getByText("100% · Passed").waitFor();
  await size();
  await click("Try again");
  assert.equal(await page.locator("input:checked").count(), 0);
  await page.reload();
  await page.getByText("In progress", { exact: true }).waitFor();
  await click("Practice");
  await button("Solved").waitFor();
  await click("Quiz");
  await page.getByText("Best 100%").waitFor();
  await page.getByRole("link", { name: "Next topic" }).click();
  await page.getByRole("heading", { name: data[1].title }).waitFor();
  await page.goto(origin);
  await page.getByLabel("Search topics").fill("generics");
  await page.waitForFunction(
    () => document.querySelectorAll(".rowLink").length === 1,
  );
  await page.getByLabel("Search topics").fill("");
  await page.getByLabel("Filter topics by status").selectOption("In progress");
  await page.waitForFunction(
    () => document.querySelectorAll(".rowLink").length === 2,
  );
  if (process.env.OFFLINE) {
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.context().setOffline(true);
    await page.goto(origin + "/topic/arrays");
    await click("Notes");
    await page.getByText("Zero-based indexing").waitFor();
  }
  assert.deepEqual(errors, []);
  console.log("Mobile smoke test passed");
} finally {
  await browser.close();
}
