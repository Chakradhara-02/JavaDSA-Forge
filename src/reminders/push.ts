import { change, api, sync, read } from "./store";
let audio: AudioContext | undefined;
export function unlock() {
  if (typeof AudioContext === "undefined") return;
  try {
    audio ??= new AudioContext();
    if (audio.state !== "running") void audio.resume().catch(() => {});
  } catch {
    /* Silent fallback on restricted devices. */
  }
}
export function chime() {
  unlock();
  if (!audio) return;
  const context = audio;
  for (const [i, freq] of [587.33, 739.99, 880].entries()) {
    const osc = context.createOscillator(),
      gain = context.createGain(),
      time = context.currentTime + i * 0.145;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(0.13, time + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.38);
    osc.connect(gain).connect(context.destination);
    osc.start(time);
    osc.stop(time + 0.4);
  }
}
export const supported = () =>
  window.isSecureContext &&
  "Notification" in window &&
  "serviceWorker" in navigator &&
  "PushManager" in window;
export const permission = () =>
  supported() ? Notification.permission : "unsupported";
export async function connect() {
  unlock();
  if (!supported())
    throw Error(
      "Web Push is unavailable here. Use in-app alerts or a supported browser over HTTPS.",
    );
  const result = await Notification.requestPermission();
  if (result !== "granted")
    throw Error(
      "Notifications are off. Use your browser’s site settings to allow them, or keep in-app alerts.",
    );
  const { publicKey } = await (await api("key")).json();
  const bytes = Uint8Array.from(
    atob(publicKey.replace(/-/g, "+").replace(/_/g, "/")),
    (c) => c.charCodeAt(0),
  );
  const reg = await Promise.race([
    navigator.serviceWorker.ready,
    new Promise<never>((_, reject) =>
      setTimeout(
        () =>
          reject(
            Error("The service worker is unavailable. Reload to try again."),
          ),
        10000,
      ),
    ),
  ]);
  let sub = await reg.pushManager.getSubscription();
  const current = sub?.options.applicationServerKey;
  if (
    sub &&
    current &&
    new Uint8Array(current).some((v, i) => v !== bytes[i])
  ) {
    await sub.unsubscribe();
    sub = null;
  }
  sub ??= await reg.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: bytes,
  });
  await change((p) => {
    p.subscription = sub!.toJSON();
    p.prompted = true;
  }, true);
  const ok = await sync();
  if (!ok)
    throw Error(
      "Push registration is pending. Keep this app open for in-app reminders.",
    );
}
export async function disconnect() {
  await change((p) => {
    p.subscription = null;
    p.prompted = true;
  }, true);
  const reg = await navigator.serviceWorker?.getRegistration();
  const existing = await reg?.pushManager?.getSubscription();
  await existing?.unsubscribe();
  return sync();
}
export async function testPush() {
  const p = await read();
  if (!p?.subscription || permission() !== "granted") return false;
  if (!(await sync())) throw Error("Reminder server offline.");
  try {
    await api("test", { device: p.device });
    return true;
  } catch (e) {
    if (e instanceof Error && e.message === "410") {
      await disconnect();
      throw Error("Subscription expired. Enable notifications again.");
    }
    throw Error("Test push could not be sent. Check the server and network.");
  }
}
