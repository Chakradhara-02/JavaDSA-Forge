import { NextReminder } from "../reminders/Reminders";
import { Routine } from "../focus/Session";
import { useFocus } from "../focus/store";
import { locked, weeks } from "../focus/logic";
import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Bookmark,
  ChevronRight,
  ChevronDown,
  Clock3,
  Search,
  LockKeyhole,
  Layers3,
  Braces,
  Boxes,
  ShieldAlert,
  Workflow,
  ChartNoAxesCombined,
  Grid2x2,
  TextCursorInput,
  Hash,
  ArrowLeftRight,
  CodeXml,
  Check,
  BookOpen,
  Clapperboard,
  ListChecks,
  GraduationCap,
  Circle,
  SlidersHorizontal,
  ScanLine,
  Repeat2,
  GitBranch,
  Link2,
  ListOrdered,
  Binary,
  ArrowUpDown,
  Network,
  TreePine,
  Pyramid,
  Share2,
  Table2,
  Zap,
  TreeDeciduous,
} from "lucide-react";
import { duration, number, phases, topics, type Topic } from "../lib/course";
import { empty, status, useStore, checklist } from "../lib/state";
import { Landscape } from "./Landscape";
const icons = [
  Boxes,
  Layers3,
  Braces,
  ShieldAlert,
  Workflow,
  ChartNoAxesCombined,
  Grid2x2,
  TextCursorInput,
  Hash,
  ArrowLeftRight,
  ScanLine,
  Repeat2,
  GitBranch,
  Link2,
  ListOrdered,
  Binary,
  ArrowUpDown,
  Network,
  TreePine,
  Pyramid,
  Share2,
  Table2,
  Zap,
  TreeDeciduous,
];
export function Save({ topic: t }: { topic: Topic }) {
  const saved = !!useStore((s) => s.records[t.id]?.saved);
  const label = (saved ? "Unsave " : "Save ") + t.title;
  return (
    <button
      className="icon bookmark"
      title={label}
      aria-label={label}
      aria-pressed={saved}
      onClick={() => useStore.getState().patch(t.id, { saved: !saved })}
    >
      <Bookmark fill={saved ? "currentColor" : "none"} />
    </button>
  );
}
export function Summary({ t }: { t: Topic }) {
  const p = useStore((s) => s.records[t.id]) ?? empty(t.id);
  const j = useFocus((s) => s.journal);
  const n = j.active?.topic === t.id ? j.active.required : j.rules.required;
  const items = checklist(t, p, n);
  return (
    <div className="checks">
      {[Clapperboard, BookOpen, CodeXml, GraduationCap].map((Icon, i) => (
        <div
          key={i}
          className={"flex items-center gap-3 " + (items[i] ? "complete" : "")}
        >
          <Icon />
          <span className="grow">
            {
              [
                "Watch 90% of the video",
                "Review all three note levels",
                "Solve " + n + " practice problem" + (n === 1 ? "" : "s"),
                "Score 80% on the quiz",
              ][i]
            }
          </span>
          {items[i] ? <Check /> : <Circle />}
        </div>
      ))}
    </div>
  );
}
export function Roadmap({ saved = false }: { saved?: boolean }) {
  const records = useStore((s) => s.records);
  const [q, query] = useState(""),
    [filter, setFilter] = useState("All topics"),
    [collapsed, collapse] = useState<number[]>([]);
  const entry = (t: Topic) => records[t.id] ?? empty(t.id);
  const j = useFocus((s) => s.journal);
  const state = (t: Topic) =>
    locked(t, j.gates) ? "Locked" : status(t, entry(t), j.rules.required);
  const done = topics.filter((t) => state(t) === "Done").length;
  const solved = topics.reduce(
    (sum, t) => sum + Object.keys(entry(t).solutions).length,
    0,
  );
  const quizzes = topics.filter((t) => (entry(t).score ?? 0) >= 80).length;
  const count = topics.reduce((sum, t) => sum + t.problems.length, 0);
  const next =
    topics
      .filter((t) => state(t) === "In progress")
      .sort((a, b) => (entry(b).opened ?? 0) - (entry(a).opened ?? 0))[0] ??
    topics.find((t) => state(t) === "Not started");
  const visible = topics.filter(
    (t) =>
      (!saved || entry(t).saved) &&
      (filter === "All topics" || state(t) === filter) &&
      [t.title, t.summary, phases[t.phase - 1], t.id]
        .join(" ")
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );
  const pct = Math.round((100 * done) / topics.length);
  return (
    <>
      {!saved ? (
        <section className="hero">
          <Landscape />
          <div className="heroText">
            <div className="eyebrow">
              <i /> LEARNING PATH
            </div>
            <h1>Java DSA Roadmap</h1>
            <div className="metadata">
              <span>
                <Layers3 />2 phases
              </span>
              <b>·</b>
              <span>
                <BookOpen />
                {topics.length} topics
              </span>
              <b>·</b>
              <span>
                <Clock3 />
                {duration(topics.reduce((a, t) => a + t.estMinutes, 0))}
              </span>
            </div>
            <Link
              className="primary"
              to={
                next
                  ? "/topic/" + next.id
                  : topics.some((t) => state(t) === "Locked")
                    ? "/review/" +
                      (topics.find((t) => state(t) === "Locked")!.week - 1)
                    : "/topic/" + topics[0].id
              }
            >
              {!next
                ? topics.some((t) => state(t) === "Locked")
                  ? "Unlock next week"
                  : "Review lessons"
                : state(next) === "In progress"
                  ? "Continue learning"
                  : "Start learning"}{" "}
              <ArrowRight />
            </Link>
          </div>
        </section>
      ) : (
        <div className="savedTitle">
          <h1>Saved topics</h1>
          <p>Bookmarks stored on this device.</p>
        </div>
      )}
      {!saved && <Routine />}
      <div className="layout">
        <div className="min-w-0">
          <div className="toolbar flex items-center gap-3">
            <h2>{saved ? "Bookmarks" : "Curriculum"}</h2>
            <div className="grow" />
            <div className="search">
              <Search />
              <input
                aria-label="Search topics"
                type="search"
                placeholder="Search topics"
                value={q}
                onChange={(e) => {
                  query(e.target.value);
                  collapse([]);
                }}
              />
            </div>
            <div className="filter">
              <SlidersHorizontal />
              <select
                aria-label="Filter topics by status"
                value={filter}
                onChange={(e) => {
                  setFilter(e.target.value);
                  collapse([]);
                }}
              >
                {[
                  "All topics",
                  "Not started",
                  "In progress",
                  "Done",
                  "Locked",
                ].map((f) => (
                  <option key={f}>{f}</option>
                ))}
              </select>
              <ChevronDown />
            </div>
          </div>
          {!visible.length && (
            <div className="panel empty">
              <Bookmark />
              <h3>
                {saved && !q && filter === "All topics"
                  ? "No bookmarks yet"
                  : "No matching topics"}
              </h3>
              {!q && filter === "All topics" ? (
                <Link to="/">Explore the roadmap</Link>
              ) : (
                <button
                  onClick={() => {
                    query("");
                    setFilter("All topics");
                  }}
                >
                  Clear filters
                </button>
              )}
            </div>
          )}
          {weeks.map((week, i) => {
            const group = visible.filter((t) => t.week === week);
            if (!group.length) return null;
            const hidden = collapsed.includes(i);
            const all = topics.filter((t) => t.week === week);
            return (
              <section key={week} className="phase panel">
                <button
                  aria-expanded={!hidden}
                  className="phaseHead"
                  onClick={() =>
                    collapse(
                      hidden
                        ? collapsed.filter((j) => j !== i)
                        : [...collapsed, i],
                    )
                  }
                >
                  <span className="phaseTag">PHASE {number(all[0].phase)}</span>
                  <strong>
                    {[
                      phases[0],
                      "Arrays, strings & hashing",
                      "Windows, recursion & lists",
                      "Search, sorting & trees",
                      "Graphs, DP, greedy & tries",
                    ][i] ?? phases[all[0].phase - 1]}
                  </strong>
                  <span className="grow" />
                  <small>
                    {all.filter((t) => state(t) === "Done").length}/{all.length}
                  </small>
                  <ChevronDown className={hidden ? "-rotate-90" : ""} />
                </button>
                {!hidden && (
                  <Link
                    className="gateLine"
                    to={
                      locked(all[0], j.gates)
                        ? "/topic/" + all[0].id
                        : "/review/" + week
                    }
                  >
                    <span>
                      Week {all[0].week} ·{" "}
                      {locked(all[0], j.gates)
                        ? "Locked"
                        : (j.gates[all[0].week] ?? 0) >= 70
                          ? "Passed"
                          : "70% to pass"}
                    </span>
                    <strong>
                      {locked(all[0], j.gates)
                        ? "View requirements"
                        : "Weekly assessment"}{" "}
                      <ArrowRight />
                    </strong>
                  </Link>
                )}
                {!hidden &&
                  group.map((t) => {
                    const j = topics.indexOf(t),
                      Icon = icons[j] ?? Braces,
                      s = state(t);
                    return (
                      <div
                        key={t.id}
                        className={
                          "topicRow " + (s === "Locked" ? "weekLocked" : "")
                        }
                      >
                        <Link
                          to={"/topic/" + t.id}
                          className="rowLink"
                          aria-label={t.title}
                        >
                          <span className="index">{number(j + 1)}</span>
                          <span className={"tile color" + (j % 10)}>
                            <Icon />
                          </span>
                          <div className="grow">
                            <h3>{t.title}</h3>
                            <div className="metadata">
                              <span>
                                <Clock3 />
                                {duration(t.estMinutes)}
                              </span>
                              <b>·</b>
                              <span>
                                <CodeXml />
                                {t.problems.length} problems
                              </span>
                            </div>
                          </div>
                          <span className={"status status" + s.split(" ")[0]}>
                            {s === "Locked" ? (
                              <LockKeyhole />
                            ) : s === "Done" ? (
                              <Check />
                            ) : (
                              <i />
                            )}
                            {s}
                          </span>
                        </Link>
                        <Save topic={t} />
                        <ChevronRight className="arrow" aria-hidden />
                      </div>
                    );
                  })}
              </section>
            );
          })}
        </div>
        <aside>
          <NextReminder />
          <section className="panel stats">
            <div className="spread">
              <h3>Your progress</h3>
              <Link className="textBtn" to="/analytics">
                View details <ArrowRight />
              </Link>
            </div>
            <div className="statMain">
              <div className="progressDial">
                <svg viewBox="0 0 96 96" aria-hidden>
                  <circle cx="48" cy="48" r="42" />
                  <circle
                    cx="48"
                    cy="48"
                    r="42"
                    pathLength="100"
                    strokeDasharray={pct + " 100"}
                  />
                </svg>
                <strong>{pct}%</strong>
              </div>
              <div>
                <strong>
                  {done} <span>/ {topics.length}</span>
                </strong>
                <p>Topics completed</p>
              </div>
            </div>
            <div className="spread">
              <span>
                <CodeXml />
                Problems solved
              </span>
              <b>
                {solved} <em>/ {count}</em>
              </b>
            </div>
            <div className="spread">
              <span>
                <GraduationCap />
                Quizzes passed
              </span>
              <b>
                {quizzes} <em>/ {topics.length}</em>
              </b>
            </div>
          </section>
          {next && (
            <section className="panel upnext">
              <div className="eyebrow">
                <ListChecks />{" "}
                {state(next) === "In progress" ? "RESUME TOPIC" : "UP NEXT"}
              </div>
              <Link to={"/topic/" + next.id} className="spread">
                <h3>{next.title}</h3>
                <ArrowRight />
              </Link>
              <Summary t={next} />
            </section>
          )}
        </aside>
      </div>
    </>
  );
}
