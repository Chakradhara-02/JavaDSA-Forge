import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronRight,
  Flame,
  LockKeyhole,
  Mail,
  MessageCircle,
  Timer,
} from "lucide-react";
import { topics } from "../lib/course";
import { empty, status, useStore } from "../lib/state";
import {
  assessment,
  daily,
  gradeWeek,
  locked,
  report,
  requirements,
  weeks,
  type Mode,
} from "./logic";
import { update, useFocus } from "./store";
import { path } from "./Session";

export function FocusPage() {
  const j = useFocus((s) => s.journal);
  const records = useStore((s) => s.records);
  const [rules, setRules] = useState(j.rules);
  const [saved, setSaved] = useState(false);
  const now = Date.now(),
    stats = daily(j, now),
    summary = report(j, now);
  const remaining = Math.max(
    0,
    Math.max(1, stats.base + stats.debt) - stats.completed.size,
  );
  const available = topics.filter(
    (t) => !locked(t, j.gates) && !stats.completed.has(t.id),
  );
  const completed = (t: (typeof topics)[number]) =>
    Number(
      status(t, records[t.id] ?? empty(t.id), j.rules.required) === "Done",
    );
  const plan = available
    .sort((a, b) => completed(a) - completed(b))
    .slice(0, remaining);
  const body = encodeURIComponent(summary);
  return (
    <div className="discipline">
      <div className="eyebrow">
        <i /> STUDY ROUTINE
      </div>
      <h1>Focus & accountability</h1>
      <p className="muted">
        Stay on the lesson, finish the timer and meet every checkpoint.
      </p>
      <div className="layout">
        <div className="grid gap-5 min-w-0">
          <section className="panel pad">
            <div className="spread">
              <h2>Today’s plan</h2>
              <span className="streak">
                <Flame />
                {stats.streak}-day streak
              </span>
            </div>
            <p className="body">
              {stats.base} scheduled · {stats.completed.size} distinct topics
              completed · {stats.remaining} extra topics due
            </p>
            {plan.map((t, i) => (
              <Link key={t.id} className="planItem" to={path(t.id)}>
                <Timer />
                <span>{t.title}</span>
                <small>
                  {stats.base + stats.debt === 0
                    ? "Daily goal"
                    : stats.completed.size + i >= stats.base
                      ? "Debt"
                      : "Study"}
                </small>
                <ChevronRight />
              </Link>
            ))}
            {!remaining && (
              <p className="complete">Today's goal is complete.</p>
            )}
            {plan.length < remaining && (
              <p className="body">
                Unlock more topics or carry the remaining debt into tomorrow.
              </p>
            )}
            <p className="muted text-sm mt-4">
              Complete at least one session every day to keep your streak. Each
              missed scheduled slot adds one extra topic tomorrow. Finish
              different topics to pay down debt.
            </p>
          </section>
          <section className="panel pad">
            <h2>Session rules</h2>
            <div className="modes">
              {(Object.keys(requirements) as Mode[]).map((mode) => (
                <button
                  key={mode}
                  aria-pressed={mode === rules.mode}
                  onClick={() => {
                    setRules({ ...rules, mode, required: requirements[mode] });
                    setSaved(false);
                  }}
                >
                  {mode}
                  <small>{requirements[mode]} solved</small>
                </button>
              ))}
            </div>
            <div className="spread">
              <label htmlFor="count">Required solutions per topic</label>
              <select
                id="count"
                value={rules.required}
                onChange={(e) => {
                  setRules({ ...rules, required: Number(e.target.value) });
                  setSaved(false);
                }}
              >
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </div>
            <div className="spread mt-3">
              <span>Session length</span>
              <Link className="chip" to="/schedule">
                {j.schedule.minutes} min <ChevronRight />
              </Link>
            </div>
            <p className="body">
              Every mode requires 90% video coverage, all notes, 80% on the quiz
              and distinct solution links or code. Three distractions fail the
              session. Open external problems before starting focus.
            </p>
            <label htmlFor="penalty">
              Commitment if I fail <small> · optional</small>
            </label>
            <input
              id="penalty"
              maxLength={180}
              placeholder="No gaming this weekend"
              value={rules.pledge}
              onChange={(e) => {
                setRules({ ...rules, pledge: e.target.value });
                setSaved(false);
              }}
            />
            <div className="spread mt-4">
              <small role="status">
                {saved
                  ? "Rules saved."
                  : j.active
                    ? "Changes apply next session."
                    : "Applies to future sessions."}
              </small>
              <button
                className="primary"
                onClick={async () => {
                  await update((d) => {
                    d.rules = { ...rules, pledge: rules.pledge.trim() };
                  });
                  setSaved(true);
                }}
              >
                <Check />
                Save rules
              </button>
            </div>
          </section>
          <section className="panel pad">
            <h2>Session log</h2>
            {!j.history.length && (
              <p className="muted mt-3">
                Your finished and failed sessions will appear here.
              </p>
            )}
            {j.history
              .slice()
              .reverse()
              .map((r) => (
                <details key={r.id}>
                  <summary>
                    {topics.find((t) => t.id === r.topic)?.title} ·{" "}
                    <span
                      className={r.outcome === "passed" ? "complete" : "Hard"}
                    >
                      {r.outcome === "passed" ? "Passed" : "Failed"}
                    </span>{" "}
                    · {r.date}
                  </summary>
                  <p>
                    {r.mode} · {Math.floor(r.elapsed / 60000)} min ·{" "}
                    {r.strikes.length} distractions
                  </p>
                  {r.strikes.map((v, i) => (
                    <small className="block" key={i}>
                      Distraction {i + 1} · {new Date(v).toLocaleString()}
                    </small>
                  ))}
                  {r.outcome !== "passed" && r.pledge && (
                    <p>Commitment: {r.pledge}</p>
                  )}
                </details>
              ))}
          </section>
        </div>
        <aside>
          <section className="panel pad">
            <h3>Weekly assessments</h3>
            <p className="body">Get 7 of 10 correct to unlock the next week.</p>
            {weeks.map((w) => {
              const blocked = locked(
                topics.find((t) => t.week === w)!,
                j.gates,
              );
              return (
                <Link
                  key={w}
                  className="planItem"
                  to={
                    blocked
                      ? "/topic/" + topics.find((t) => t.week === w)!.id
                      : "/review/" + w
                  }
                >
                  <span>Week {w}</span>
                  <small>
                    {blocked
                      ? "Locked"
                      : j.gates[w] !== undefined
                        ? "Best " + j.gates[w] + "%"
                        : "Take quiz"}
                  </small>
                  {blocked ? <LockKeyhole /> : <ArrowRight />}
                </Link>
              );
            })}
          </section>
          <section className="panel pad">
            <h3>Weekly report</h3>
            <p className="body whitespace-pre-line">{summary}</p>
            <a
              className="outlineBtn"
              href={
                "mailto:?subject=JavaDSA%20Forge%20weekly%20report&body=" + body
              }
            >
              <Mail />
              Email report
            </a>
            <a
              className="outlineBtn mt-3"
              href={"https://wa.me/?text=" + body}
              target="_blank"
              rel="noreferrer"
            >
              <MessageCircle />
              Share on WhatsApp
            </a>
            <p className="muted mt-3 text-xs">
              Choose your recipient and send it yourself. Code and commitments
              stay private.
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}

export function Weekly() {
  const { week } = useParams();
  return <Quiz key={week} w={Number(week)} />;
}
function Quiz({ w }: { w: number }) {
  const j = useFocus((s) => s.journal);
  const [choices, set] = useState<number[]>(Array(10).fill(-1));
  const [score, show] = useState<number>();
  if (
    !weeks.includes(w) ||
    locked(
      topics.find((t) => t.week === w)!,
      j.gates,
    )
  )
    return (
      <section className="empty">
        <LockKeyhole />
        <h2>Assessment unavailable</h2>
        <Link to="/focus">View weekly assessments</Link>
      </section>
    );
  const questions = assessment(w);
  const next = topics.find((t) => t.week === w + 1);
  return (
    <div className="weekly">
      <Link to="/focus" className="back">
        <ArrowLeft />
        Focus & accountability
      </Link>
      <h1>Week {w} assessment</h1>
      <p className="body">
        10 questions · 70% to pass
        {j.gates[w] !== undefined ? " · Best " + j.gates[w] + "%" : ""}
      </p>
      <form
        className="panel pad"
        onSubmit={(e) => {
          e.preventDefault();
          if (choices.includes(-1) || score !== undefined) return;
          const result = gradeWeek(w, choices);
          void update((d) => {
            d.gates[w] = Math.max(d.gates[w] ?? 0, result);
          });
          show(result);
        }}
      >
        {questions.map((q, i) => (
          <fieldset disabled={score !== undefined} key={i}>
            <legend>
              {i + 1}. {q.question}
            </legend>
            {q.choices.map((a, k) => (
              <label
                key={k}
                className={
                  score === undefined
                    ? ""
                    : q.answer === k
                      ? "good"
                      : choices[i] === k
                        ? "bad"
                        : ""
                }
              >
                <input
                  name={"weekly" + i}
                  type="radio"
                  checked={choices[i] === k}
                  onChange={() => set(choices.map((v, n) => (i === n ? k : v)))}
                />
                {a}
              </label>
            ))}
            {score !== undefined && <p className="body">{q.explanation}</p>}
          </fieldset>
        ))}
        {score === undefined ? (
          <button className="primary" disabled={choices.includes(-1)}>
            Submit assessment
          </button>
        ) : (
          <div className="flex flex-wrap items-center gap-4">
            <strong role="status">
              {score}% ·{" "}
              {score >= 70
                ? next
                  ? "Week " + (w + 1) + " unlocked"
                  : "Passed"
                : "Try again"}
            </strong>
            {score >= 70 && (
              <Link className="primary" to={next ? path(next.id) : "/"}>
                Continue <ArrowRight />
              </Link>
            )}
            <button
              className="chip"
              type="button"
              onClick={() => {
                show(undefined);
                set(Array(10).fill(-1));
                window.scrollTo(0, 0);
              }}
            >
              Retry assessment
            </button>
          </div>
        )}
      </form>
    </div>
  );
}
