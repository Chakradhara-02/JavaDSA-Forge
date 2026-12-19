import { useEffect, useRef, useState } from "react";
import { useStore } from "../lib/state";
import { record, type Sample } from "../lib/watch";
declare global {
  interface Window {
    onYouTubeIframeAPIReady?: () => void;
  }
}
let api: Promise<void> | undefined;
function ready() {
  if (window.YT?.Player) return Promise.resolve();
  if (!api)
    api = new Promise<void>((resolve, reject) => {
      const s = document.createElement("script");
      const fail = () => {
        api = undefined;
        s.remove();
        reject(new Error("Player unavailable"));
      };
      const timer = setTimeout(fail, 16000);
      window.onYouTubeIframeAPIReady = () => {
        clearTimeout(timer);
        resolve();
      };
      s.src = "https://www.youtube.com/iframe_api";
      s.onerror = () => {
        clearTimeout(timer);
        fail();
      };
      document.head.appendChild(s);
    });
  return api;
}
export function Player({
  id,
  topic,
  paused,
}: {
  id: string;
  topic: string;
  paused: boolean;
}) {
  const instance = useRef<YT.Player | undefined>(undefined);
  const hold = useRef(paused);
  useEffect(() => {
    hold.current = paused;
    if (paused) instance.current?.pauseVideo?.();
  }, [paused]);
  const host = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true,
      player: YT.Player | undefined,
      prev: Sample | undefined;
    const reset = () => {
      prev = undefined;
    };
    function sample() {
      if (
        !active ||
        !player?.getPlayerState ||
        document.hidden ||
        hold.current ||
        player.getPlayerState() !== 1
      ) {
        reset();
        return;
      }
      const next = {
        pos: player.getCurrentTime(),
        at: performance.now(),
        rate: player.getPlaybackRate(),
      };
      const state = useStore.getState(),
        watch = state.records[topic]?.watch ?? {};
      const coverage = record(watch[id], prev, next, player.getDuration());
      prev = next;
      if (coverage) state.patch(topic, { watch: { ...watch, [id]: coverage } });
    }
    const timer = setInterval(sample, 500);
    document.addEventListener("visibilitychange", reset);
    ready()
      .then(() => {
        if (!host.current || !active) return;
        const div = document.createElement("div");
        host.current.replaceChildren(div);
        instance.current = player = new YT.Player(div, {
          videoId: id,
          width: "100%",
          height: "100%",
          playerVars: { playsinline: 1, rel: 0, origin: location.origin },
          events: {
            onError: () => {
              if (active) setFailed(true);
            },
            onPlaybackRateChange: reset,
            onStateChange: (e) => {
              reset();
              if (e.data === 1) sample();
            },
          },
        });
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", reset);
      instance.current = undefined;
      player?.destroy();
    };
  }, [id, topic, attempt]);
  return (
    <div className="player">
      <div className="size-full" ref={host} />
      {failed && (
        <div className="playerError" role="alert">
          <p>Video unavailable. Try the backup or check your connection.</p>
          <button
            className="outlineBtn"
            onClick={() => {
              setFailed(false);
              setAttempt((a) => a + 1);
            }}
          >
            Retry player
          </button>
        </div>
      )}
    </div>
  );
}
