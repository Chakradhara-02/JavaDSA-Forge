import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  CalendarDays,
  Crosshair,
  Video,
  ChevronRight,
  Download,
  Upload,
} from "lucide-react";
import { backup, snapshot, restore, type Backup } from "../lib/backup";
import { useFocus } from "../focus/store";
export function Settings({ videos }: { videos: () => void }) {
  const j = useFocus((s) => s.journal);
  const [pending, set] = useState<Backup>();
  const [msg, show] = useState("");
  const [busy, working] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  async function download() {
    working(true);
    try {
      const data = await snapshot();
      const href = URL.createObjectURL(
        new Blob([JSON.stringify(data)], { type: "application/json" }),
      );
      const a = document.createElement("a");
      a.download =
        "JavaDSA-Forge-" + new Date().toISOString().slice(0, 10) + ".json";
      a.href = href;
      a.click();
      setTimeout(() => URL.revokeObjectURL(href), 60000);
      show("Backup prepared. Keep this file private.");
    } catch {
      show(
        "Unable to export. Check browser storage and finish any open session.",
      );
    } finally {
      working(false);
    }
  }
  async function inspect(file: File) {
    set(undefined);
    show("");
    working(true);
    try {
      set(backup.parse(JSON.parse(await file.text())));
    } catch {
      show("Invalid or incompatible backup. Your data is unchanged.");
    } finally {
      working(false);
    }
  }
  async function apply() {
    if (!pending) return;
    working(true);
    try {
      await restore(pending);
      set(undefined);
      show("Backup restored. Review your schedule on this device.");
    } catch {
      show("Restore failed. Check browser storage and close other study tabs.");
    } finally {
      working(false);
    }
  }
  return (
    <div className="preferences">
      <div className="eyebrow">
        <i /> THIS DEVICE
      </div>
      <h1>Settings</h1>
      <div className="insightGrid">
        <section className="panel pad">
          <h2>Study preferences</h2>
          <Link className="reviewRow" to="/schedule">
            <CalendarDays />
            <span>
              Schedule & notifications
              <small>Study slots, duration and test alarm</small>
            </span>
            <ChevronRight />
          </Link>
          <Link className="reviewRow" to="/focus">
            <Crosshair />
            <span>
              Focus rules
              <small>
                {j.rules.mode} · {j.rules.required} required · Commitment
              </small>
            </span>
            <ChevronRight />
          </Link>
          <button className="reviewRow" onClick={videos}>
            <Video />
            <span>
              Video settings<small>Choose or replace a lesson</small>
            </span>
            <ChevronRight />
          </button>
        </section>
        <section className="panel pad">
          <h2>Backup & restore</h2>
          <p className="muted">
            Save progress, solutions, quiz scores, focus history, rules and
            schedule as a private JSON file. Video files and push subscriptions
            stay on this device.
          </p>
          {j.active && <p>Finish your session before transferring data.</p>}
          <div className="flex gap-3 flex-wrap my-5">
            <button
              disabled={busy || !!j.active}
              className="primary"
              onClick={download}
            >
              <Download />
              Export data
            </button>
            <input
              hidden
              ref={input}
              aria-label="Backup file"
              type="file"
              accept=".json,application/json"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) void inspect(f);
              }}
            />
            <button
              className="outlineBtn"
              disabled={busy || !!j.active}
              onClick={() => input.current?.click()}
            >
              <Upload />
              Import data
            </button>
          </div>
          {pending && (
            <div className="restore">
              <strong>{new Date(pending.created).toLocaleString()}</strong>
              <p>
                {pending.progress.length} topics ·{" "}
                {pending.journal.history.length} sessions ·{" "}
                {pending.journal.rules.mode}
              </p>
              <p>
                This replaces your progress, history and settings. Close other
                study tabs and export a copy first. Missed scheduled slots since
                the backup can add debt.
              </p>
              <div className="flex gap-3 flex-wrap">
                <button
                  className="textBtn"
                  disabled={busy}
                  onClick={() => set(undefined)}
                >
                  Cancel
                </button>
                <button
                  className="primary"
                  disabled={busy || !!j.active}
                  onClick={apply}
                >
                  Replace local data
                </button>
              </div>
            </div>
          )}
          <p role="status">{msg}</p>
        </section>
      </div>
    </div>
  );
}
