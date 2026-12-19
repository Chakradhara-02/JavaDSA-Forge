import { chromium } from "playwright";
const browser = await chromium.launch({ channel: "chrome" });
const p = await browser.newPage();
p.on("pageerror", (e) => console.log(e.message));
await p.goto("http://127.0.0.1:5177/", { waitUntil: "networkidle" });
for (const width of [1366, 390, 320, 768]) {
  await p.setViewportSize({ width, height: 840 });
  await p.waitForTimeout(120);
  console.log(
    width,
    await p.evaluate(() => document.documentElement.scrollWidth),
  );
  await p.screenshot({ path: "test-results/home" + width + ".png" });
}
await browser.close();
