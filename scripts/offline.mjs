import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { build } from "esbuild";
import { createHash } from "node:crypto";
const pages = process.argv.includes("--pages");
const folder = pages ? "docs" : "dist";
const files = readdirSync(folder, { recursive: true, withFileTypes: true })
  .filter((e) => e.isFile() && !["sw.js", ".nojekyll"].includes(e.name))
  .map((e) =>
    (e.parentPath + "/" + e.name).replaceAll("\\", "/").slice(folder.length),
  );
const hash = createHash("sha256");
for (const path of files) hash.update(path).update(readFileSync(folder + path));
const push = pages
  ? ""
  : (
      await build({
        entryPoints: ["src/reminders/worker.ts"],
        bundle: true,
        minify: true,
        write: false,
        format: "iife",
      })
    ).outputFiles[0].text;
const worker = readFileSync("src/sw.js", "utf8") + "\n" + push;
hash.update(worker);
writeFileSync(
  folder + "/sw.js",
  'const cacheName="forge-' +
    hash.digest("hex").slice(0, 14) +
    '", files=' +
    JSON.stringify(files) +
    ";\n" +
    worker,
);
if (pages) writeFileSync(folder + "/.nojekyll", "");
