import { useEffect, useRef, useState } from "react";
import { useStore } from "../lib/state";
import { record, type Sample } from "../lib/watch";
import { FolderOpen } from "lucide-react";
export function DeviceVideo({
  topic,
  paused,
}: {
  topic: string;
  paused: boolean;
}) {
  const local = useStore((s) => s.records[topic]?.local);
  const [source, setSource] = useState("");
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(
    () => () => {
      if (source) URL.revokeObjectURL(source);
    },
    [source],
  );
  useEffect(() => {
    if (paused) ref.current?.pause();
  }, [paused]);
  useEffect(() => {
    const v = ref.current;
    if (!v || !local || !source) return;
    let prev: Sample | undefined;
    const reset = () => {
      prev = undefined;
    };
    const sample = () => {
      if (v.seeking || document.hidden || v.paused || paused) {
        reset();
        return;
      }
      const next = {
        pos: v.currentTime,
        at: performance.now(),
        rate: v.playbackRate,
      };
      const state = useStore.getState(),
        watch = state.records[topic]?.watch ?? {};
      const coverage = record(watch[local], prev, next, v.duration);
      prev = next;
      if (coverage)
        state.patch(topic, { watch: { ...watch, [local]: coverage } });
    };
    const events = ["pause", "seeking", "ratechange", "waiting"];
    events.forEach((e) => v.addEventListener(e, reset));
    const hide = () => {
      if (document.hidden) v.pause();
      reset();
    };
    document.addEventListener("visibilitychange", hide);
    v.addEventListener("playing", sample);
    const timer = setInterval(sample, 150);
    return () => {
      v.removeEventListener("playing", sample);
      events.forEach((e) => v.removeEventListener(e, reset));
      document.removeEventListener("visibilitychange", hide);
      clearInterval(timer);
    };
  }, [source, local, topic, paused]);
  return (
    <div className="device">
      {source && local && (
        <video
          ref={ref}
          controls
          playsInline
          src={source}
          aria-label="Local lesson"
        />
      )}
      <div>
        <label className="chip">
          <FolderOpen />
          {source && local ? "Change file" : "Choose video"}
          <input
            aria-label="Choose local video"
            type="file"
            accept="video/*"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              e.target.value = "";
              useStore
                .getState()
                .patch(topic, {
                  local:
                    "file:" + JSON.stringify([f.name, f.size, f.lastModified]),
                });
              setSource(URL.createObjectURL(f));
            }}
          />
        </label>
        <small>
          {local && !source
            ? "Reselect the same file to continue."
            : "Ad-free local playback. Your video stays on this device."}
        </small>
      </div>
    </div>
  );
}
