import { useState } from "react";
import { DateTime } from "luxon";
import { Link } from "react-router-dom";
import {
  ChevronLeft,
  ChevronRight,
  ArrowUpRight,
  Clock3,
  Target,
  Flame,
  LockKeyhole,
} from "lucide-react";
import { useFocus } from "../focus/store";
import { daily, locked } from "../focus/logic";
import { useStore } from "../lib/state";
import { summarize, timeLabel } from "../lib/analytics";
export function Analytics() {
  const j = useFocus((s) => s.journal),
    records = useStore((s) => s.records);
  const { today, streak } = daily(j, Date.now());
  const [range, setRange] = useState(30);
  const [selection, select] = useState(today);
  const date = DateTime.fromISO(selection, { zone: "utc", locale: "en" });
  const month = date.startOf("month");
  const data = summarize(j.history, records, today, range);
  const selected = data.calendar.get(selection);
  const change = (n: number) => select(month.plus({ months: n }).toISODate()!);
  const max = Math.max(1, data.rows[0].ms);
  return (
    <div className="insights">
      <div className="eyebrow">
        <i /> STUDY LOG
      </div>
      <div className="spread">
        <h1>Analytics</h1>
        <select
          className="chip"
          aria-label="Focus time range"
          value={range}
          onChange={(e) => setRange(+e.target.value)}
        >
          <option value={7}>Last 7 days</option>
          <option value={30}>Last 30 days</option>
          <option value={0}>All time</option>
        </select>
      </div>
      <div className="metrics">
        <div>
          <Clock3 />
          Focus time<strong>{timeLabel(data.total)}</strong>
        </div>
        <div>
          <Target />
          Passed
          <strong>
            {data.passed} / {data.count}
          </strong>
        </div>
        <div>
          <Flame />
          Streak now<strong>{streak}d</strong>
        </div>
      </div>
      <div className="insightGrid">
        <div>
          <section className="panel pad">
            <div className="spread">
              <h2>Activity</h2>
              <div className="flex items-center">
                <button
                  className="icon"
                  aria-label="Previous month"
                  onClick={() => change(-1)}
                >
                  <ChevronLeft />
                </button>
                <strong>{month.toFormat("MMM yyyy")}</strong>
                <button
                  className="icon"
                  disabled={month.toFormat("yyyy-MM") >= today.slice(0, 7)}
                  aria-label="Next month"
                  onClick={() => change(1)}
                >
                  <ChevronRight />
                </button>
              </div>
            </div>
            <div className="heat">
              {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
                <span key={i}>{d}</span>
              ))}
              {Array.from({ length: month.daysInMonth! }, (_, i) => {
                const key = month.plus({ days: i }).toISODate()!,
                  entry = data.calendar.get(key);
                const minutes = (entry?.ms ?? 0) / 60000;
                const label =
                  key +
                  " · " +
                  timeLabel(minutes * 60000) +
                  " · " +
                  (entry?.passed ?? 0) +
                  " passed";
                return (
                  <button
                    key={key}
                    title={label}
                    aria-label={label}
                    aria-pressed={selection === key}
                    disabled={key > today}
                    onClick={() => select(key)}
                    style={
                      i === 0 ? { gridColumnStart: month.weekday } : undefined
                    }
                    data-level={
                      minutes >= 60
                        ? 3
                        : minutes >= 30
                          ? 2
                          : minutes > 0
                            ? 1
                            : 0
                    }
                  >
                    {i + 1}
                  </button>
                );
              })}
            </div>
            <div className="scale">
              Minutes <i />0<i data-level="1" />
              &lt;30
              <i data-level="2" />
              30–59
              <i data-level="3" />
              60+
            </div>
            <p role="status" className="dayDetail">
              {date.toFormat("MMM d")} ·{" "}
              {selected
                ? timeLabel(selected.ms) +
                  " focused · " +
                  selected.passed +
                  " of " +
                  selected.count +
                  " passed"
                : "No sessions logged"}
            </p>
          </section>
          <section className="panel pad">
            <h2>Weak topics</h2>
            <p className="muted">
              Best quiz score below 80% across all attempts.
            </p>
            {data.weak.map(({ t, score }) => (
              <Link className="reviewRow" key={t.id} to={"/topic/" + t.id}>
                <span>{t.title}</span>
                <b>{score}%</b>
                <ArrowUpRight />
              </Link>
            ))}
            {!data.weak.length && (
              <p className="dayDetail">
                {data.rows.some((r) => r.score !== undefined)
                  ? "All attempted quizzes passed."
                  : "Take a topic quiz to see what to review."}
              </p>
            )}
          </section>
        </div>
        <section className="panel pad">
          <h2>Time by topic</h2>
          <p className="muted">
            Focus time includes passed and failed sessions. Quiz scores show
            your best result across all dates.
          </p>
          <div className="timeRow labels">
            <span>Topic</span>
            <span>Time</span>
            <span>Quiz</span>
          </div>
          {data.rows.map(({ t, ms, score }) => (
            <Link to={"/topic/" + t.id} className="timeRow" key={t.id}>
              <span>
                {locked(t, j.gates) && (
                  <LockKeyhole size={13} className="inline mr-1" />
                )}
                {t.title}
                <span className="track">
                  <i style={{ width: (ms / max) * 100 + "%" }} />
                </span>
              </span>
              <span>{timeLabel(ms)}</span>
              <span
                className={
                  score === undefined
                    ? "muted"
                    : score >= 80
                      ? "goodScore"
                      : "lowScore"
                }
              >
                {score === undefined ? "—" : score + "%"}
              </span>
            </Link>
          ))}
        </section>
      </div>
    </div>
  );
}
