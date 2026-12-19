import {
  createContext,
  useContext,
  useEffect,
  useState,
  useRef,
  type ReactNode,
} from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { liveQuery } from "dexie";
import { DateTime } from "luxon";
import {
  AlarmClock,
  ArrowRight,
  Bell,
  BellRing,
  CalendarDays,
  Check,
  Clock3,
  Globe2,
  Minus,
  Plus,
  Sunrise,
  Moon,
  Sun,
  Trash2,
  Volume2,
  X,
} from "lucide-react";
import { useFocus } from "../focus/store";
import { locked } from "../focus/logic";
import { topics } from "../lib/course";
import { useStore, status, empty } from "../lib/state";
import {
  alarms,
  initialSchedule,
  nextTime,
  offsets,
  type Alarm,
  type Schedule,
} from "./engine";
import {
  read,
  sync,
  act,
  change,
  claimSound,
  saveSchedule,
  type Preferences,
} from "./store";
import {
  connect,
  disconnect,
  testPush,
  permission,
  chime,
  unlock,
} from "./push";
import "./schedule.css";

const pages = import.meta.env.MODE === "pages";
const Context = createContext<Preferences | undefined>(undefined);
const weekdays = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];
const human = (at: number, zone: string) =>
  DateTime.fromMillis(at, { zone }).toFormat("ccc, d LLL · h:mm a");
const pending = (p: Preferences) => p.synced !== p.revision;
const fallback = "In-app alarms still work while this tab is open.";
function useTime() {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return now;
}
export function Study() {
  const j = useFocus((s) => s.journal);
  const available = topics.filter((t) => !locked(t, j.gates));
  const records = useStore((s) => s.records);
  const current = available
    .filter(
      (t) =>
        !t.locked &&
        status(t, records[t.id] ?? empty(t.id), j.rules.required) ===
          "In progress",
    )
    .sort(
      (a, b) => (records[b.id]?.opened ?? 0) - (records[a.id]?.opened ?? 0),
    )[0];
  const next =
    current ??
    available.find(
      (t) =>
        !t.locked &&
        status(t, records[t.id] ?? empty(t.id), j.rules.required) !== "Done",
    ) ??
    topics[0];
  return <Navigate replace to={"/topic/" + (j.active?.topic ?? next.id)} />;
}
function Prompt() {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function enable() {
    setBusy(true);
    try {
      await connect();
      navigate("/schedule");
    } catch (e) {
      setError(
        e instanceof Error && e.message.includes("Notifications are off")
          ? e.message
          : "Could not enable Web Push. Use in-app reminders or retry in Schedule.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="welcome">
      <BellRing />
      <div className="grow">
        <strong>Get reminders even when the tab is closed</strong>
        <p>
          {error ||
            "Allow Web Push for your chosen study times. Only your schedule, subscription and reminder actions sync to the server."}
        </p>
      </div>
      <div className="actions">
        <button
          disabled={busy}
          onClick={() =>
            void change((p) => {
              p.prompted = true;
            })
          }
        >
          Not now
        </button>
        {permission() === "unsupported" ? (
          <Link
            to="/schedule"
            className="chip"
            onClick={() =>
              void change((p) => {
                p.prompted = true;
              })
            }
          >
            Set up in-app alerts
          </Link>
        ) : (
          <button className="chip" disabled={busy} onClick={enable}>
            {busy ? "Connecting…" : "Enable notifications"}
          </button>
        )}
      </div>
    </section>
  );
}
export function Reminders({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<Preferences>();
  const [failed, setFailed] = useState(false);
  const navigate = useNavigate();
  useEffect(() => {
    const sub = liveQuery(read).subscribe({
      next: setPrefs,
      error: () => setFailed(true),
    });
    void read()
      .then((p) => p ?? change(() => {}))
      .catch(() => setFailed(true));
    function onMessage(e: MessageEvent) {
      if (
        e.data?.kind === "forge-open" &&
        ["/schedule", "/study"].includes(e.data.path)
      )
        navigate(e.data.path);
    }
    navigator.serviceWorker?.addEventListener("message", onMessage);
    const retry = () => {
      void sync().catch(() => {});
    };
    const timer = setInterval(retry, 30000);
    window.addEventListener("online", retry);
    document.addEventListener("pointerdown", unlock);
    document.addEventListener("keydown", unlock);
    retry();
    return () => {
      sub.unsubscribe();
      clearInterval(timer);
      window.removeEventListener("online", retry);
      document.removeEventListener("pointerdown", unlock);
      document.removeEventListener("keydown", unlock);
      navigator.serviceWorker?.removeEventListener("message", onMessage);
    };
  }, [navigate]);
  return (
    <Context.Provider value={prefs}>
      {failed && (
        <p role="alert">
          Reminder storage unavailable. Check browser storage permissions.
        </p>
      )}
      {prefs &&
        !pages &&
        !prefs.prompted &&
        !prefs.subscription &&
        location.pathname !== "/schedule" && <Prompt />}
      {prefs && prefs.schedule.enabled && <Active prefs={prefs} />}
      {children}
    </Context.Provider>
  );
}
function Active({ prefs }: { prefs: Preferences }) {
  const navigate = useNavigate(),
    now = useTime();

  const [notice, notify] = useState("");
  const active = alarms(prefs.schedule, prefs.responses, now);
  const first = active.find(
    (a) =>
      !prefs.sounded[a.key] &&
      !prefs.delivered[a.key] &&
      (!prefs.subscription ||
        permission() !== "granted" ||
        now - a.due >= 12000),
  );
  useEffect(() => {
    if (!first) return;
    const play = () => {
      if (!document.hidden)
        void claimSound(first.key).then((ok) => {
          if (ok) chime();
        });
    };
    play();
    document.addEventListener("visibilitychange", play);
    return () => document.removeEventListener("visibilitychange", play);
  }, [first?.key]);
  async function respond(a: Alarm, action: "start" | "snooze") {
    if (!(await act(a, action))) return;
    const reg = await navigator.serviceWorker
      ?.getRegistration()
      .catch(() => undefined);
    if (reg?.getNotifications)
      void reg
        .getNotifications({ tag: "forge-" + a.start })
        .then((list) => list.forEach((n) => n.close()))
        .catch(() => {});
    void sync();
    if (action === "start") {
      notify("");
      navigate("/study");
    } else
      notify(
        "Snoozed for 5 minutes. " +
          (1 - a.snoozes) +
          " snoozes left for this session.",
      );
  }
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => notify(""), 6000);
    return () => clearTimeout(t);
  }, [notice]);
  return (
    <>
      {notice && (
        <div role="status" className="notice">
          {notice}
        </div>
      )}
      {active.map((a) => (
        <section key={a.key} className="alarm welcome" role="alert">
          <AlarmClock />
          <div className="grow">
            <strong>{a.title}</strong>
            <p>{a.body}</p>
          </div>
          <div className="actions">
            <button
              disabled={a.snoozes >= 2}
              onClick={() => void respond(a, "snooze")}
            >
              {a.snoozes === 2
                ? "No snoozes left"
                : "Snooze 5 min (" + (2 - a.snoozes) + " left)"}
            </button>
            <button
              className="primary"
              onClick={() => void respond(a, "start")}
            >
              Start studying <ArrowRight />
            </button>
          </div>
        </section>
      ))}
    </>
  );
}
function countdownTo(next: number | undefined | null, now: number) {
  const remaining = next ? Math.ceil((next - now) / 1000) : 0;
  const countdown = [
    Math.floor(remaining / 3600),
    Math.floor(remaining / 60) % 60,
    remaining % 60,
  ]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
  return countdown;
}
export function NextReminder() {
  const p = useContext(Context),
    now = useTime();
  if (!p?.schedule.enabled) return null;
  const next = nextTime(p.schedule, p.responses, now);
  return (
    <Link to="/schedule" className="panel nextSlot">
      <CalendarDays />
      <div className="grow">
        <small>Next reminder {next && " · " + countdownTo(next, now)}</small>
        <strong>{next ? human(next, p.schedule.zone) : "Schedule"}</strong>
      </div>
      <ArrowRight />
    </Link>
  );
}
export function SchedulePage() {
  const prefs = useContext(Context);
  return prefs ? <Editor p={prefs} /> : <p role="status">Loading schedule…</p>;
}
function Editor({ p }: { p: Preferences }) {
  const [s, set] = useState(p.schedule);
  const [msg, message] = useState(""),
    [info, show] = useState(""),
    [busy, working] = useState(false);
  const [testing, test] = useState(false);
  const [grant, setGrant] = useState(permission);
  const now = useTime();
  const firstInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const update = () => setGrant(permission());
    window.addEventListener("focus", update);
    return () => window.removeEventListener("focus", update);
  }, []);
  function update(changes: Partial<Schedule>) {
    message("");
    set({ ...s, ...changes });
  }
  const validTime = s.times.every((t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t));
  const error = !s.days.length
    ? "Choose at least one day."
    : !validTime
      ? "Enter a time for each slot."
      : new Set(s.times).size !== s.times.length
        ? "Each study time must be different."
        : !Number.isInteger(s.minutes) || s.minutes < 5 || s.minutes > 240
          ? "Choose a whole number of minutes from 5 to 240."
          : "";
  const next = nextTime(p.schedule, p.responses, now);
  const countdown = countdownTo(next, now);
  const connected = !!p.subscription && grant === "granted";
  const zone = initialSchedule().zone;
  async function notification(action: "connect" | "off" | "test") {
    working(true);
    show("");
    test(false);
    try {
      unlock();
      if (action === "connect") {
        await connect();
        show("Web Push connected. Send a test to check delivery.");
      }
      if (action === "off") {
        await disconnect();
        show("Web Push turned off. " + fallback);
      }
      if (action === "test") {
        if (await testPush())
          show(
            "Test sent to the push service. Check your device for the notification.",
          );
        else {
          chime();
          test(true);
          show(
            "Test alarm · In-app alerts are working. Your browser may mute sound.",
          );
        }
      }
    } catch (e) {
      if (action === "test") {
        chime();
        test(true);
      }
      const m = e instanceof Error ? e.message : "";
      show(
        (/Notifications are off|Web Push is unavailable|Subscription expired|Test push|pending|server offline/.test(
          m,
        )
          ? m
          : "Push connection failed. Check your browser and server.") +
          " " +
          fallback,
      );
    } finally {
      setGrant(permission());
      working(false);
    }
  }
  async function save() {
    if (error) return;
    try {
      const sorted = {
        ...s,
        times: [...s.times].sort(),
        days: [...s.days].sort(),
      };
      set(sorted);
      await saveSchedule(sorted);
      message(sorted.enabled ? "Schedule saved." : "Schedule paused.");
    } catch {
      message("Could not save. Check local storage permissions.");
    }
  }
  return (
    <div className="schedule">
      <div className="eyebrow">
        <i />
        STUDY ROUTINE
      </div>
      <h1>Study schedule</h1>
      <p className="muted">Choose when to study and how long to set aside.</p>
      <div className="layout">
        <form
          className="panel planner"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <div className="spread">
            <h2>Weekly plan</h2>
            <button
              type="button"
              className="switch"
              role="switch"
              aria-label="Scheduled reminders"
              aria-checked={s.enabled}
              onClick={() => update({ enabled: !s.enabled })}
            >
              {s.enabled ? "On" : "Off"}
              <i />
            </button>
          </div>
          <div className="zone">
            <Globe2 /> {s.zone.replaceAll("_", " ")}
            {s.zone !== zone && (
              <button type="button" onClick={() => update({ zone })}>
                Use {zone}
              </button>
            )}
          </div>
          <fieldset>
            <legend>Study days</legend>
            <div className="days">
              {weekdays.map((day, i) => (
                <button
                  key={day}
                  type="button"
                  aria-label={day}
                  aria-pressed={s.days.includes(i + 1)}
                  onClick={() =>
                    update({
                      days: s.days.includes(i + 1)
                        ? s.days.filter((d) => d !== i + 1)
                        : [...s.days, i + 1],
                    })
                  }
                >
                  {day.slice(0, 3)}
                </button>
              ))}
            </div>
            <div className="presets">
              <button
                type="button"
                onClick={() => update({ days: [1, 2, 3, 4, 5, 6, 7] })}
              >
                Every day
              </button>
              <button
                type="button"
                onClick={() => update({ days: [1, 2, 3, 4, 5] })}
              >
                Weekdays
              </button>
              <button type="button" onClick={() => update({ days: [6, 7] })}>
                Weekends
              </button>
            </div>
          </fieldset>
          <div className="spread">
            <h3>Daily slots</h3>
            <button
              type="button"
              className="add"
              disabled={s.times.length >= 12}
              onClick={() => {
                const t = Array.from(
                  { length: 24 },
                  (_, i) => String((i + 12) % 24).padStart(2, "0") + ":00",
                ).find((t) => !s.times.includes(t))!;
                update({ times: [...s.times, t] });
                requestAnimationFrame(() => firstInput.current?.focus());
              }}
            >
              <Plus />
              Add time
            </button>
          </div>
          <div className="slots">
            {s.times.map((t, i) => {
              const h = Number(t.slice(0, 2));
              const Icon = h < 6 || h >= 18 ? Moon : h < 12 ? Sunrise : Sun;
              return (
                <div key={i}>
                  <Icon />
                  <input
                    ref={i === s.times.length - 1 ? firstInput : null}
                    aria-label={"Study time " + (i + 1)}
                    type="time"
                    required
                    value={t}
                    onChange={(e) =>
                      update({
                        times: s.times.map((v, j) =>
                          j === i ? e.target.value : v,
                        ),
                      })
                    }
                  />
                  <button
                    type="button"
                    className="icon"
                    disabled={s.times.length === 1}
                    aria-label={"Remove time " + (i + 1)}
                    onClick={() =>
                      update({ times: s.times.filter((_, j) => j !== i) })
                    }
                  >
                    <Trash2 />
                  </button>
                </div>
              );
            })}
          </div>
          <div className="spread length">
            <label htmlFor="minutes">Session length</label>
            <div>
              <button
                type="button"
                aria-label="Shorter session"
                disabled={s.minutes <= 5}
                onClick={() => update({ minutes: Math.max(5, s.minutes - 5) })}
              >
                <Minus />
              </button>
              <input
                id="minutes"
                type="number"
                min="5"
                max="240"
                required
                value={s.minutes || ""}
                onChange={(e) => update({ minutes: Number(e.target.value) })}
              />{" "}
              min
              <button
                type="button"
                aria-label="Longer session"
                disabled={s.minutes >= 240}
                onClick={() =>
                  update({ minutes: Math.min(240, s.minutes + 5) })
                }
              >
                <Plus />
              </button>
            </div>
          </div>
          {error && <p role="alert">{error}</p>}
          <div className="spread saveLine">
            <p role="status">
              {msg ||
                (!s.enabled
                  ? "Turn on reminders to activate this plan."
                  : s.days.length * s.times.length + " sessions per week")}
            </p>
            <button className="primary" disabled={!!error}>
              <Check />
              Save schedule
            </button>
          </div>
        </form>
        <aside>
          <section className="panel pad upcoming">
            <div className="eyebrow">
              <Clock3 />
              NEXT REMINDER
            </div>
            {next ? (
              <>
                <strong>{countdown}</strong>
                <p>
                  {human(next, p.schedule.zone)} · {p.schedule.minutes} min
                </p>
              </>
            ) : (
              <>
                <h3>Schedule paused</h3>
                <p>
                  Turn on your weekly plan and save it to see the countdown.
                </p>
              </>
            )}
          </section>
          <section className="panel pad delivery">
            <h3>
              <Bell /> Notifications
            </h3>
            <p>
              {pages
                ? "This GitHub Pages version supports in-app reminders only. Closed-tab notifications require a running push server."
                : connected
                  ? "Web Push is enabled for this device."
                  : grant === "denied"
                    ? "Blocked by your browser. Allow notifications in site settings to receive closed-tab alerts."
                    : grant === "unsupported"
                      ? "Web Push is unavailable in this browser."
                      : "Enable Web Push to receive reminders with the tab closed. Your schedule, push subscription and reminder actions sync to the server."}
            </p>
            {!connected && <p>{fallback} Tap the page once to enable sound.</p>}
            {pending(p) && (
              <p className="syncWarning">
                Waiting for server sync. Closed-tab reminders may be delayed.
              </p>
            )}
            {pages ? null : connected || p.subscription ? (
              <button
                disabled={busy}
                className="outlineBtn w-full"
                onClick={() => void notification("off")}
              >
                Turn off Web Push
              </button>
            ) : (
              <button
                disabled={busy || grant === "unsupported" || grant === "denied"}
                className="outlineBtn w-full"
                onClick={() => void notification("connect")}
              >
                Enable notifications
              </button>
            )}
            <button
              className="add"
              disabled={busy}
              onClick={() => void notification("test")}
            >
              <Volume2 />
              Test notification
            </button>
            {info && (
              <div role="status" className="testResponse">
                {testing && <BellRing />}
                {info}
                <button aria-label="Dismiss message" onClick={() => show("")}>
                  <X />
                </button>
              </div>
            )}
          </section>
        </aside>
        <section className="panel pad sequence">
          <h3>Reminder sequence</h3>
          <div>
            {offsets.map((m, i) => (
              <span key={m}>
                <b>{m ? "+" + m + " min" : "On time"}</b>
                {["Study time", "Follow-up", "Firm reminder", "Final call"][i]}
              </span>
            ))}
          </div>
          <p>
            Start studying to stop reminders for that slot. You can snooze twice
            for five minutes each. A snooze replaces any reminder that falls
            inside those five minutes.
          </p>
        </section>
      </div>
    </div>
  );
}
