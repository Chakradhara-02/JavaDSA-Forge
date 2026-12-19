import { FocusBar, Lock } from "../focus/Session";
import { owner, useFocus } from "../focus/store";
import { locked } from "../focus/logic";
import { DeviceVideo } from "../focus/DeviceVideo";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ExternalLink,
  Flag,
  Settings2,
  Video,
  CodeXml,
  BookOpen,
  GraduationCap,
} from "lucide-react";
import {
  duration,
  number,
  phases,
  topics,
  videoId,
  type Topic,
} from "../lib/course";
import {
  empty,
  proof,
  selected,
  useStore,
  status,
  watchKey,
} from "../lib/state";
import { percent } from "../lib/watch";
import { Player } from "./Player";
import { Save, Summary } from "./Roadmap";

type Settings = (id: string) => void;
export function Lesson({ settings }: { settings: Settings }) {
  const { id } = useParams();
  const gates = useFocus((s) => s.journal.gates);
  const t = topics.find((t) => t.id === id);
  if (t && locked(t, gates)) return <Lock t={t} />;
  return !t ? (
    <div className="empty">
      <h2>{t ? "Topic locked" : "Topic not found"}</h2>
      <Link to="/">Return to roadmap</Link>
    </div>
  ) : (
    <Detail key={t.id} t={t} settings={settings} />
  );
}
function Detail({ t, settings }: { t: Topic; settings: Settings }) {
  const [tab, setTab] = useState(0),
    [level, pick] = useState(0);
  const p = useStore((s) => s.records[t.id]) ?? empty(t.id);
  const j = useFocus((s) => s.journal);
  const run = j.active?.topic === t.id ? j.active : undefined;
  const paused = run?.last === null || (!!run && run.owner !== owner);
  const required = run?.required ?? j.rules.required;
  const patch = useStore((s) => s.patch);
  useEffect(() => {
    patch(t.id, { opened: Date.now() });
  }, [t.id, patch]);
  const video = selected(t, p),
    key = videoId(video.videoUrl)!,
    pct = percent(p.watch[watchKey(t, p)]);
  const note = t.notes[level],
    i = topics.indexOf(t),
    next = topics[i + 1];
  const [answers, answer] = useState<number[]>(Array(5).fill(-1)),
    [result, grade] = useState<number>();
  const [edit, editId] = useState(0),
    [snippet, write] = useState("");
  return (
    <>
      <FocusBar topic={t} />
      <div inert={paused} className="lessonContent">
        <Link className="back" to="/">
          <ArrowLeft />
          Roadmap
        </Link>
        <div className="eyebrow">
          {phases[t.phase - 1]} / TOPIC {number(i + 1)}
        </div>
        <div className="spread title">
          <h1>{t.title}</h1>
          <Save topic={t} />
        </div>
        <p className="muted">
          {t.summary} · {duration(t.estMinutes)}
        </p>
        <div className="layout details">
          <div className="min-w-0">
            <div className="tabs">
              {[Video, BookOpen, CodeXml, GraduationCap].map((Icon, j) => (
                <button
                  key={j}
                  aria-pressed={tab === j}
                  onClick={() => setTab(j)}
                >
                  <Icon />
                  {["Video", "Notes", "Practice", "Quiz"][j]}
                </button>
              ))}
            </div>
            {tab === 0 && (
              <section className="panel video">
                {!p.local && (
                  <Player key={key} id={key} topic={t.id} paused={paused} />
                )}
                <DeviceVideo topic={t.id} paused={paused} />
                <div className="pad">
                  <div className="spread">
                    <div className="flex gap-2">
                      {(["primary", "backup"] as const).map((s) => (
                        <button
                          key={s}
                          className="chip capitalize"
                          aria-pressed={!p.local && s === p.source}
                          onClick={() =>
                            patch(t.id, { source: s, local: undefined })
                          }
                        >
                          {s === "primary" ? "Primary" : "Backup"}
                        </button>
                      ))}
                    </div>
                    <button
                      className="icon"
                      title="Change video"
                      aria-label="Change video"
                      onClick={() => settings(t.id)}
                    >
                      <Settings2 />
                    </button>
                  </div>
                  {p.local ? (
                    <h3 className="mt-3">On-device lesson</h3>
                  ) : (
                    <>
                      <a
                        href={video.videoUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="videoLink"
                      >
                        {video.videoTitle} <ExternalLink />
                      </a>
                      <p className="muted">
                        {video.channel}
                        {!video.verified || p.reports[key] ? (
                          <b className="verify">Verify link</b>
                        ) : null}
                      </p>
                    </>
                  )}
                  <div className="spread mt-5">
                    <span>{pct >= 90 ? "Watched" : "Playback progress"}</span>
                    <strong>{pct}%</strong>
                  </div>
                  <progress
                    max="100"
                    value={pct}
                    aria-label="Playback progress"
                  />
                  <p className="muted text-sm mt-2">
                    Watch 90% here. Seeking, replaying the same section and
                    hidden tabs don’t add credit.
                  </p>
                  {!p.local && (
                    <button
                      className="report"
                      disabled={!!p.reports[key]}
                      onClick={() =>
                        patch(t.id, {
                          reports: { ...p.reports, [key]: Date.now() },
                        })
                      }
                    >
                      <Flag />
                      {p.reports[key]
                        ? "Reported on this device"
                        : "Report broken video"}
                    </button>
                  )}
                </div>
              </section>
            )}
            {tab === 1 && (
              <section className="panel pad">
                <div className="flex flex-wrap gap-2">
                  {t.notes.map((n, j) => (
                    <button
                      key={n.level}
                      className="chip"
                      aria-pressed={level === j}
                      onClick={() => pick(j)}
                    >
                      {n.level}
                      {p.read.includes(j) && <Check />}
                    </button>
                  ))}
                </div>
                <h2 className="mt-6">{note.title}</h2>
                <p className="body">{note.body}</p>
                <pre tabIndex={0}>
                  <code>{note.code}</code>
                </pre>
                <p className="body">
                  <strong>Try it. </strong>
                  {note.task}
                </p>
                <label className="review">
                  <input
                    type="checkbox"
                    checked={p.read.includes(level)}
                    onChange={(e) =>
                      patch(t.id, {
                        read: e.target.checked
                          ? [...p.read, level]
                          : p.read.filter((v) => v !== level),
                      })
                    }
                  />
                  I reviewed this section
                </label>
              </section>
            )}
            {tab === 2 && (
              <section className="panel pad">
                <h2>Practice problems</h2>
                <p className="body">{t.practiceHint}</p>
                <p className="notice">
                  Save {required} distinct solution{required === 1 ? "" : "s"}.
                  Switching tabs during focus counts as a distraction.
                </p>
                {t.problems.map((b) => (
                  <div className="problem" key={b.id}>
                    <div className="spread">
                      <div>
                        <a href={b.url} target="_blank" rel="noreferrer">
                          {b.title} <ExternalLink />
                        </a>
                        <p className="muted text-xs mt-2">
                          <b className={b.difficulty}>{b.difficulty}</b> ·
                          LeetCode #{b.id}{" "}
                          {!b.verified && <b className="verify">Verify link</b>}
                        </p>
                      </div>
                      <button
                        className="chip"
                        aria-expanded={edit === b.id}
                        onClick={() => {
                          editId(edit === b.id ? 0 : b.id);
                          write(p.solutions[b.id] ?? "");
                        }}
                      >
                        {p.solutions[b.id] ? (
                          <>
                            <Check />
                            Solved
                          </>
                        ) : (
                          "Add solution"
                        )}
                      </button>
                    </div>
                    {edit === b.id && (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (!proof(snippet)) return;
                          patch(t.id, {
                            solutions: {
                              ...p.solutions,
                              [b.id]: snippet.trim(),
                            },
                          });
                          editId(0);
                        }}
                      >
                        <label>
                          Solution URL or Java code
                          <textarea
                            rows={4}
                            value={snippet}
                            placeholder="Paste your solution here"
                            onChange={(e) => write(e.target.value)}
                          />
                        </label>
                        <p className="muted text-xs mb-4">
                          Use an HTTP(S) URL or a snippet with 8+ characters and
                          Java punctuation. Saved locally without execution.
                        </p>
                        <div className="flex gap-3">
                          <button
                            className="primary"
                            disabled={
                              !proof(snippet) ||
                              Object.entries(p.solutions).some(
                                ([id, s]) =>
                                  Number(id) !== b.id && s === snippet.trim(),
                              )
                            }
                          >
                            Mark solved
                          </button>
                          {p.solutions[b.id] && (
                            <button
                              type="button"
                              onClick={() => {
                                const copy = { ...p.solutions };
                                delete copy[b.id];
                                patch(t.id, { solutions: copy });
                                editId(0);
                              }}
                            >
                              Remove
                            </button>
                          )}
                        </div>
                      </form>
                    )}
                  </div>
                ))}
              </section>
            )}
            {tab === 3 && (
              <form
                className="panel pad"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (answers.includes(-1) || result !== undefined) return;
                  const score = t.quiz.reduce(
                    (s, q, j) => s + Number(q.answer === answers[j]) * 20,
                    0,
                  );
                  grade(score);
                  patch(t.id, { score: Math.max(score, p.score ?? 0) });
                }}
              >
                <div className="spread">
                  <h2>Knowledge check</h2>
                  <small>
                    {p.score === undefined
                      ? "Pass at 80%"
                      : "Best " + p.score + "%"}
                  </small>
                </div>
                {t.quiz.map((q, j) => (
                  <fieldset key={j} disabled={result !== undefined}>
                    <legend>
                      {j + 1}. {q.question}
                    </legend>
                    {q.choices.map((a, k) => (
                      <label
                        key={k}
                        className={
                          result === undefined
                            ? ""
                            : k === q.answer
                              ? "good"
                              : answers[j] === k
                                ? "bad"
                                : ""
                        }
                      >
                        <input
                          type="radio"
                          name={"q" + j}
                          checked={answers[j] === k}
                          onChange={() =>
                            answer(answers.map((v, l) => (l === j ? k : v)))
                          }
                        />
                        {a}
                      </label>
                    ))}
                    {result !== undefined && (
                      <p className="body">{q.explanation}</p>
                    )}
                  </fieldset>
                ))}
                {result === undefined ? (
                  <button className="primary" disabled={answers.includes(-1)}>
                    Submit quiz
                  </button>
                ) : (
                  <div className="spread">
                    <strong role="status">
                      {result}% · {result >= 80 ? "Passed" : "Review and retry"}
                    </strong>
                    <button
                      type="button"
                      className="chip"
                      onClick={() => {
                        answer(Array(5).fill(-1));
                        grade(undefined);
                      }}
                    >
                      Try again
                    </button>
                  </div>
                )}
              </form>
            )}
          </div>
          <aside>
            <div className="panel pad">
              <div className="spread mb-4">
                <h3>Topic checklist</h3>
                <small>{status(t, p, required)}</small>
              </div>
              <Summary t={t} />
            </div>
            {!run && (
              <Link
                className="outlineBtn w-full"
                to={next ? "/topic/" + next.id : "/"}
              >
                {next ? "Next topic" : "Back to roadmap"}
                <ArrowRight />
              </Link>
            )}
          </aside>
        </div>
      </div>
    </>
  );
}
