import { generateVAPIDKeys } from "web-push";
import { mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { homedir } from "node:os";
export const dir = resolve(
  process.env.FORGE_DATA_DIR || resolve(homedir(), ".javadsa-forge"),
);
export function keys() {
  const { VAPID_PUBLIC_KEY: publicKey, VAPID_PRIVATE_KEY: privateKey } =
    process.env;
  if (publicKey || privateKey) {
    if (!publicKey || !privateKey)
      throw Error("Supply both VAPID keys or neither.");
    return { publicKey, privateKey };
  }
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const path = resolve(dir, "vapid.json");
  if (!existsSync(path))
    writeFileSync(path, JSON.stringify(generateVAPIDKeys()), {
      mode: 0o600,
      flag: "wx",
    });
  return JSON.parse(readFileSync(path, "utf8"));
}
if (import.meta.main) {
  keys();
  console.log(
    "VAPID ready. Existing key pairs are preserved. Local data directory:",
    dir,
  );
}
