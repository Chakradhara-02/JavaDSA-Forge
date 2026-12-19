/// <reference lib="webworker" />
import { act, read, change, sync } from "./store";
import { alarmAt, slots, type Alarm } from "./engine";
const sw = globalThis as unknown as ServiceWorkerGlobalScope;
sw.addEventListener("install", (e) => e.waitUntil(sw.skipWaiting()));
sw.addEventListener("activate", (e) => e.waitUntil(sw.clients.claim()));
sw.addEventListener("push", (event) => {
  event.waitUntil(
    (async () => {
      if (!event.data) return;
      const message = event.data.json();
      const p = await read();
      if (!p?.subscription) return;
      let alarm: Alarm | undefined;
      if (!message.test) {
        const now = Date.now();
        if (!slots(p.schedule, now).includes(message.start)) return;
        alarm = alarmAt(p.schedule, message.start, p.responses, now);
        if (!alarm || alarm.key !== message.key) return;
      }
      const options: NotificationOptions & {
        actions: { action: string; title: string }[];
        renotify: boolean;
      } = {
        body: alarm?.body ?? "Test received. Study reminders are connected.",
        tag: alarm ? "forge-" + alarm.start : "forge-test",
        icon: "/icon-192.png",
        renotify: true,
        data: alarm,
        actions: alarm
          ? [
              { action: "start", title: "Start studying" },
              ...(alarm.snoozes < 2
                ? [{ action: "snooze", title: "Snooze 5 min" }]
                : []),
            ]
          : [],
      };
      await sw.registration.showNotification(
        alarm?.title ?? "JavaDSA Forge",
        options,
      );
      if (alarm)
        await change((p) => {
          p.delivered[alarm!.key] = Date.now();
        });
    })(),
  );
});
sw.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const alarm = event.notification.data as Alarm | undefined;
  event.waitUntil(
    (async () => {
      const action = event.action;
      if (alarm && (action === "start" || action === "snooze")) {
        const accepted = await act(alarm, action);
        if (accepted) {
          const ok = await sync();
          if (!ok)
            await (
              sw.registration as ServiceWorkerRegistration & {
                sync?: { register: (t: string) => Promise<void> };
              }
            ).sync
              ?.register("forge-sync")
              .catch(() => {});
          if (action === "snooze") return;
        }
      }
      const url = new URL(
        alarm && action === "start" ? "/study" : "/schedule",
        sw.location.origin,
      );
      const windows = await sw.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      const target = windows.find((w) => new URL(w.url).origin === url.origin);
      if (target) {
        await target.focus();
        target.postMessage({ kind: "forge-open", path: url.pathname });
      } else await sw.clients.openWindow(url.href);
    })(),
  );
});
sw.addEventListener("sync", (e) => {
  const event = e as ExtendableEvent & { tag: string };
  if (event.tag === "forge-sync")
    event.waitUntil(
      sync().then((ok) => {
        if (!ok) throw Error("Waiting for reminder server");
      }),
    );
});
