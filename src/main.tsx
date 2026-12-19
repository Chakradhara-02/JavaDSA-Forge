import { lazy, Suspense, StrictMode, useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  HashRouter,
  Route,
  Routes,
  NavLink,
  Link,
  useLocation,
} from "react-router-dom";
import {
  Bookmark,
  CalendarDays,
  Crosshair,
  Map,
  Settings2,
  ChartNoAxesColumn,
  HardDrive,
  Flame,
  X,
  Check,
  ArrowLeft,
} from "lucide-react";
import { topics, videoId } from "./lib/course";
import { empty, hydrate, useStore } from "./lib/state";
import { Roadmap } from "./components/Roadmap";
const Lesson = lazy(() =>
  import("./components/Lesson").then((m) => ({ default: m.Lesson })),
);
import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import "./style.css";
import "./focus/focus.css";
import "./analytics.css";
import { Analytics } from "./components/Analytics";
import { Settings } from "./components/Settings";
import { startLedger, useFocus } from "./focus/store";
import { Monitor } from "./focus/Session";
import { FocusPage, Weekly } from "./focus/FocusPage";
import { locked } from "./focus/logic";
import { Reminders, SchedulePage, Study } from "./reminders/Reminders";

function Preferences({
  initial,
  close,
}: {
  initial: string;
  close: () => void;
}) {
  const gates = useFocus((s) => s.journal.gates);
  const dialog = useRef<HTMLDialogElement>(null);
  const [id, setId] = useState(initial);
  const topic = topics.find((t) => t.id === id) ?? topics[0];
  const p = useStore((s) => s.records[topic.id]) ?? empty(topic.id);
  const patch = useStore((s) => s.patch);
  const [url, setUrl] = useState(p.custom?.videoUrl ?? "");
  const [err, setErr] = useState("");
  useEffect(() => {
    const d = dialog.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog aria-labelledby="settings-heading" ref={dialog} onCancel={close}>
      <div className="spread">
        <h2 id="settings-heading">Video settings</h2>
        <button className="icon" aria-label="Close" onClick={close}>
          <X />
        </button>
      </div>
      <label>
        Topic
        <select
          value={topic.id}
          onChange={(e) => {
            const next = e.target.value;
            setId(next);
            setUrl(useStore.getState().records[next]?.custom?.videoUrl ?? "");
            setErr("");
          }}
        >
          {topics.map((t) => (
            <option key={t.id} value={t.id} disabled={locked(t, gates)}>
              {t.title}
            </option>
          ))}
        </select>
      </label>
      <div className="grid gap-2 mt-4">
        {(["primary", "backup", "custom"] as const).map((s) => {
          const v =
            s === "primary" ? topic : s === "backup" ? topic.backup : p.custom;
          if (!v) return null;
          return (
            <button
              key={s}
              className="source"
              aria-pressed={p.source === s}
              onClick={() => {
                patch(topic.id, { source: s, local: undefined });
                close();
              }}
            >
              <span>
                <strong className="capitalize">
                  {s} · {v.channel}
                </strong>
                {!v.verified || p.reports[videoId(v.videoUrl)!] ? (
                  <b className="verify">Verify link</b>
                ) : null}
                <small>{v.videoTitle}</small>
              </span>
              {p.source === s && <Check />}
            </button>
          );
        })}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const key = videoId(url.trim());
          if (!key) {
            setErr("Enter an HTTPS YouTube watch or youtu.be URL.");
            return;
          }
          patch(topic.id, {
            source: "custom",
            local: undefined,
            custom: {
              videoTitle: "Custom lesson",
              channel: "Your link",
              videoUrl: "https://www.youtube.com/watch?v=" + key,
              verified: false,
            },
          });
          close();
        }}
      >
        <label>
          Replace with a YouTube link
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="Paste video URL"
            required
          />
        </label>
        {err && <p role="alert">{err}</p>}
        <p className="muted my-4 text-sm">
          Each video keeps its own progress. Reports and replacements stay on
          this device.
        </p>
        <button className="primary w-full">Use replacement</button>
      </form>
    </dialog>
  );
}
import { Install } from "./components/Install";
const Router = import.meta.env.MODE === "pages" ? HashRouter : BrowserRouter;
function App() {
  const ledger = useFocus((s) => s.ready);
  const ledgerError = useFocus((s) => s.error);
  useEffect(startLedger, []);
  const { pathname } = useLocation();
  const ready = useStore((s) => s.ready),
    error = useStore((s) => s.error);
  const [settings, setSettings] = useState("");
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  useEffect(() => {
    window.scrollTo(0, 0);
    document.title =
      (topics.find((t) => pathname === "/topic/" + t.id)?.title ??
        (pathname === "/analytics"
          ? "Analytics"
          : pathname === "/settings"
            ? "Settings"
            : pathname === "/focus"
              ? "Focus"
              : pathname.startsWith("/review/")
                ? "Weekly assessment"
                : pathname === "/schedule"
                  ? "Schedule"
                  : pathname === "/saved"
                    ? "Saved topics"
                    : "Roadmap")) + " · JavaDSA Forge";
  }, [pathname]);
  if (!ready || (!ledger && !ledgerError))
    return (
      <div role="status" className="p-10">
        Loading your roadmap…
      </div>
    );
  return (
    <>
      <a
        className="skip"
        href="#main"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById("main")?.focus();
        }}
      >
        Skip to content
      </a>
      <header>
        <div className="shell top">
          <Link to="/" className="brand">
            <img src={import.meta.env.BASE_URL + "forge.svg"} alt="" />
            JavaDSA<span>Forge</span>
          </Link>
          <nav>
            <NavLink
              to="/"
              className={pathname.startsWith("/topic/") ? "active" : undefined}
            >
              <Map />
              Roadmap
            </NavLink>
            <NavLink to="/schedule">
              <CalendarDays />
              Schedule
            </NavLink>
            <NavLink to="/focus">
              <Crosshair />
              Focus
            </NavLink>
            <NavLink to="/analytics">
              <ChartNoAxesColumn />
              Analytics
            </NavLink>
            <NavLink to="/saved">
              <Bookmark />
              Saved
            </NavLink>
          </nav>
          <div className="grow" />
          <Install />
          <span className="local">
            <HardDrive />
            {error
              ? "Storage unavailable"
              : online
                ? "Saved locally"
                : "Offline"}
          </span>
          <Link
            className="icon settings"
            aria-label="Settings"
            title="Settings"
            to="/settings"
          >
            <Settings2 />
          </Link>
        </div>
      </header>
      <main className="shell" id="main" tabIndex={-1}>
        {error && (
          <p role="alert">
            Browser storage unavailable. Changes may be lost after reload.
          </p>
        )}
        {!online && (
          <p role="status" className="notice">
            You’re offline. YouTube videos and external problems require a
            connection.
          </p>
        )}
        {ledgerError && (
          <p role="alert">
            Focus history could not be saved. Check browser storage.
          </p>
        )}
        <Monitor />
        <Reminders>
          <Routes>
            <Route path="/analytics" element={<Analytics />} />
            <Route
              path="/settings"
              element={<Settings videos={() => setSettings(topics[0].id)} />}
            />
            <Route path="/focus" element={<FocusPage />} />
            <Route path="/review/:week" element={<Weekly />} />
            <Route path="/study" element={<Study />} />
            <Route path="/schedule" element={<SchedulePage />} />
            <Route path="/" element={<Roadmap key="roadmap" />} />
            <Route path="/saved" element={<Roadmap key="saved" saved />} />
            <Route
              path="/topic/:id"
              element={
                <Suspense fallback={<p role="status">Opening topic…</p>}>
                  <Lesson settings={setSettings} />
                </Suspense>
              }
            />
            <Route
              path="*"
              element={
                <Link to="/" className="back">
                  <ArrowLeft />
                  Return to roadmap
                </Link>
              }
            />
          </Routes>
        </Reminders>
      </main>
      <footer className="shell flex items-center gap-2">
        <Flame size={15} />
        JavaDSA Forge
        <span className="grow" />
        Local-first · No account required
      </footer>
      {settings && (
        <Preferences initial={settings} close={() => setSettings("")} />
      )}
    </>
  );
}
void hydrate();
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Router>
      <App />
    </Router>
  </StrictMode>,
);

if ("serviceWorker" in navigator)
  void navigator.serviceWorker
    .register(import.meta.env.BASE_URL + "sw.js")
    .catch(() => console.warn("Offline cache unavailable"));
