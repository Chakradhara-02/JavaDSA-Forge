import { chromium } from "playwright";
import express from "express";
import assert from "node:assert/strict";
import { once } from "node:events";
const host = express()
  .use("/JavaDSA-Forge", express.static("docs"))
  .listen(0, "127.0.0.1");
await once(host, "listening");
const url =
  process.env.PAGES_URL ||
  "http://127.0.0.1:" + host.address().port + "/JavaDSA-Forge/";
const ctx = await chromium.launchPersistentContext("", {
  channel: process.env.CHANNEL || "chrome",
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
});
try {
  const page = await ctx.newPage();
  page.setDefaultTimeout(12000);
  const cdp = await ctx.newCDPSession(page);
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("response", (r) => {
    if (r.status() >= 400 && r.url().startsWith(url)) errors.push(r.url());
  });
  await page.goto(url, { waitUntil: "networkidle" });
  await page.getByRole("heading", { name: "Java DSA Roadmap" }).waitFor();
  const scope = await page.evaluate(async () =>
    Promise.race([
      navigator.serviceWorker.ready.then((r) => r.scope),
      new Promise((resolve) => setTimeout(() => resolve("timeout"), 20000)),
    ]),
  );
  assert.equal(scope, url);
  const manifest = await cdp.send("Page.getAppManifest");
  assert.equal(manifest.errors.length, 0);
  assert.equal(JSON.parse(manifest.data).display, "standalone");
  const { installabilityErrors } = await cdp.send(
    "Page.getInstallabilityErrors",
  );
  console.log("Chrome installability errors", installabilityErrors);
  assert.equal(installabilityErrors.length, 0);
  for (const width of [320, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 820 });
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    if (width === 390)
      await page.screenshot({ path: "test-results/pages-mobile.png" });
  }
  await page.getByRole("button", { name: "Install app" }).waitFor();
  await page.getByRole("link", { name: "Schedule" }).click();
  await page.getByText(/GitHub Pages version/).waitFor();
  await ctx.setOffline(true);
  await page.goto(url + "#/topic/arrays");
  await page.getByRole("heading", { name: "Week 2 is locked" }).waitFor();
  await page.goto(url + "#/topic/oop");
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Notes" }).click();
  await page.getByText("Objects own state").waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "Verified mobile widths, manifest, scoped worker, offline lesson and routing at",
    url,
  );
} finally {
  host.close();
  await ctx.close();
}
