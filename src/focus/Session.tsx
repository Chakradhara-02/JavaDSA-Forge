import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  ArrowRight,
  Check,
  Crosshair,
  Flame,
  Maximize,
  ShieldAlert,
  Timer,
  X,
} from "lucide-react";
import { topics, type Topic } from "../lib/course";
import { empty, useStore } from "../lib/state";
import {
  begin,
  daily,
  elapsed,
  eligible,
  end,
  interrupt,
  locked,
  type Journal,
} from "./logic";
import { owner, update, useFocus } from "./store";

function requestScreen() {
  if (!document.fullscreenElement && document.documentElement.requestFullscreen)
    void document.documentElement.requestFullscreen().catch(() => {});
}
function exit() {
  if (document.fullscreenElement)
    void document.exitFullscreen().catch(() => {});
}
export const path = (id: string) => "/topic/" + id;
export const clock = (ms: number) => {
  const s = Math.ceil(Math.max(ms, 0) / 1000);
  return [Math.floor(s / 60), s % 60]
    .map((x) => String(x).padStart(2, "0"))
    .join(":");
};
export function Monitor() {
  const { pathname } = useLocation();
  const j = useFocus((s) => s.journal);
  const a = j.active;
  const activeHere = a?.owner === owner && pathname === path(a.topic);
  useEffect(() => {
    const pause = () => {
      const id = useFocus.getState().journal.active?.id;
      if (!id) return;
      const now = Date.now();
      void update((j) => {
        if (j.active?.id === id && j.active.owner === owner) interrupt(j, now);
      });
    };
    const hidden = () => {
      if (document.hidden) pause();
    };
    document.addEventListener("visibilitychange", hidden);
    window.addEventListener("pagehide", pause);
    const pulse = setInterval(() => {
      const active = useFocus.getState().journal.active;
      if (!active || active.last === null) return;
      const now = Date.now();
      if (active.owner !== owner && now - active.last < 15000) return;
      void update((j) => {
        const r = j.active;
        if (!r || r.last === null) return;
        if (now - r.last > 15000) {
          interrupt(j, r.last);
          return;
        }
        if (r.owner !== owner) return;
        if (document.hidden) {
          interrupt(j, now);
          return;
        }
        r.elapsed = elapsed(r, now);
        r.last = now;
      });
    }, 4000);
    return () => {
      clearInterval(pulse);
      document.removeEventListener("visibilitychange", hidden);
      window.removeEventListener("pagehide", pause);
    };
  }, []);
  useEffect(() => {
    if (a?.owner === owner && !activeHere && a.last !== null)
      void update((j) => {
        if (j.active?.id === a.id) interrupt(j, Date.now());
      });
  }, [activeHere, a?.id, a?.owner, a?.last === null]);
  useEffect(() => {
    if (!activeHere) return;
    document.body.classList.add("focusing");
    return () => {
      document.body.classList.remove("focusing");
      exit();
    };
  }, [activeHere]);
  const last = j.history.find((h) => h.id === j.notice);
  if (last)
    return (
      <div
        className={"resultBar " + (last.outcome === "passed" ? "won" : "")}
        role="alert"
      >
        <div>
          <strong>
            {last.outcome === "passed"
              ? "Focus session complete"
              : last.outcome === "distracted"
                ? "Session failed · Three distractions"
                : "Session failed · Ended early"}
          </strong>
          <p>
            {topics.find((t) => t.id === last.topic)?.title} ·{" "}
            {Math.floor(last.elapsed / 60000)} min · {last.strikes.length}{" "}
            distractions
          </p>
          {last.outcome !== "passed" && last.pledge && (
            <p>Your commitment: {last.pledge}</p>
          )}
        </div>
        <button
          className="icon"
          aria-label="Dismiss session result"
          onClick={() =>
            void update((d) => {
              delete d.notice;
            })
          }
        >
          <X />
        </button>
      </div>
    );
  if (a && !activeHere)
    return (
      <div className="resultBar">
        <strong>
          {a.last === null ? "Focus paused" : "Session open in another tab"} ·{" "}
          {topics.find((t) => t.id === a.topic)?.title}
        </strong>
        <Link className="chip" to={path(a.topic)}>
          View session
        </Link>
      </div>
    );
  return null;
}
export function FocusBar({ topic: t }: { topic: Topic }) {
  const j = useFocus((s) => s.journal),
    a = j.active;
  const p = useStore((s) => s.records[t.id]) ?? empty(t.id);
  const [now, setNow] = useState(Date.now);
  const [confirm, setConfirm] = useState(false);
  useEffect(() => {
    if (!a) return;
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, [a?.id]);
  useEffect(() => {
    setConfirm(false);
  }, [a?.id, a?.last === null]);
  if (!a)
    return (
      <div className="launchFocus">
        <div>
          <strong>
            <Crosshair /> {j.rules.mode} focus
          </strong>
          <small>
            {j.schedule.minutes} min · {j.rules.required} solution
            {j.rules.required === 1 ? "" : "s"} · 3 distractions fail the
            session
          </small>
        </div>
        <div>
          <Link to="/focus">Rules</Link>
          <button
            className="primary"
            onClick={() => {
              requestScreen();
              setNow(Date.now());
              window.scrollTo(0, 0);
              void update((d) => begin(d, t, owner, Date.now()));
            }}
          >
            Start focus <ArrowRight />
          </button>
        </div>
      </div>
    );
  if (a.topic !== t.id || (a.last !== null && a.owner !== owner)) return null;
  const change = (fn: (j: Journal) => void) =>
    void update((d) => {
      if (d.active?.id === a.id) fn(d);
    });
  const finish = () => {
    if (document.hidden) return;
    change((d) => {
      if (
        d.active?.owner === owner &&
        eligible(
          d.active,
          useStore.getState().records[t.id] ?? empty(t.id),
          t,
          Date.now(),
        )
      )
        end(d, "passed", Date.now());
    });
  };
  const remaining = a.target - elapsed(a, now);
  const ready = eligible(a, p, t, now);
  const modal = a.last === null || confirm;
  return (
    <>
      <section className="focusbar" aria-label="Focus timer">
        <div>
          <Timer />
          <b role="timer">{clock(remaining)}</b>
          <span>
            {a.mode} · {a.strikes.length}/3 distractions
          </span>
        </div>
        <div>
          <button
            className="icon"
            title="Full screen"
            aria-label="Full screen"
            onClick={requestScreen}
          >
            <Maximize />
          </button>
          <button className="textBtn" onClick={() => setConfirm(true)}>
            End
          </button>
          <button className="primary" disabled={!ready} onClick={finish}>
            Finish <Check />
          </button>
        </div>
        <progress
          max={a.target}
          value={Math.min(a.target, elapsed(a, now))}
          aria-label="Focus time"
        />
        {remaining <= 0 && !ready && a.last !== null && (
          <small>
            Time met. Complete the remaining checklist items to finish.
          </small>
        )}
      </section>
      {modal && (
        <div className="pauseScreen">
          <section
            className="panel pad"
            role="alertdialog"
            aria-modal="true"
            aria-label={confirm ? "End session" : "Focus paused"}
          >
            <ShieldAlert />
            <h2>{confirm ? "End this session early?" : "Focus paused"}</h2>
            <p>
              {confirm
                ? "Ending early records a failed session. Your lesson work stays saved."
                : "You left the lesson. The timer paused and a distraction was logged."}
            </p>
            <strong>
              {a.strikes.length} of 3 distractions · {clock(remaining)} left
            </strong>
            <p>
              {a.strikes.length === 2
                ? "One more distraction will fail the session."
                : "Three distractions fail the session."}
            </p>
            <div>
              <button
                className="outlineBtn"
                onClick={() => change((d) => end(d, "abandoned", Date.now()))}
              >
                End and fail
              </button>
              <button
                autoFocus
                className="primary"
                onClick={() => {
                  setConfirm(false);
                  requestScreen();
                  if (a.last === null)
                    change((d) => {
                      if (d.active?.last === null) {
                        d.active.owner = owner;
                        d.active.last = Date.now();
                      }
                    });
                }}
              >
                {a.last === null ? "Resume focus" : "Keep studying"}
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
export function Routine() {
  const j = useFocus((s) => s.journal),
    stats = daily(j, Date.now());
  return (
    <Link className="routine panel" to="/focus">
      <span>
        <Flame />
        {stats.streak} day{stats.streak === 1 ? "" : "s"}
      </span>
      <span>
        {stats.completed.size} of {Math.max(1, stats.base + stats.debt)} topics
        today
      </span>
      <span>{stats.remaining} debt</span>
      <strong>
        {j.rules.mode} focus <ArrowRight />
      </strong>
    </Link>
  );
}
export function Lock({ t }: { t: Topic }) {
  const j = useFocus((s) => s.journal);
  const week =
    [
      ...new Set(
        topics
          .filter((topic) => topic.week <= t.week && !locked(topic, j.gates))
          .map((topic) => topic.week),
      ),
    ].at(-1) ?? 1;
  return (
    <div className="panel empty">
      <ShieldAlert />
      <h2>Week {t.week} is locked</h2>
      <p>Score at least 70% on the Week {week} assessment to continue.</p>
      <Link className="outlineBtn" to={"/review/" + week}>
        Take the assessment
      </Link>
      <Link to="/">Return to roadmap</Link>
    </div>
  );
}
