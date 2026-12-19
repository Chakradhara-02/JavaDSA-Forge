import { useEffect, useRef, useState } from "react";
import { Download, X } from "lucide-react";
interface InstallEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}
const display = window.matchMedia("(display-mode: standalone)");
let install: InstallEvent | undefined;
window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  install = event as InstallEvent;
});
export function Install() {
  const modal = useRef<HTMLDialogElement>(null);
  const [installed, setInstalled] = useState(
    display.matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true,
  );
  useEffect(() => {
    const done = () => setInstalled(true);
    window.addEventListener("appinstalled", done);
    return () => window.removeEventListener("appinstalled", done);
  }, []);
  async function request() {
    const prompt = install;
    if (prompt) {
      install = undefined;
      try {
        await prompt.prompt();
        if ((await prompt.userChoice).outcome === "accepted")
          setInstalled(true);
        return;
      } catch {
        /* Fall through to the manual instructions. */
      }
    }
    modal.current?.showModal();
  }
  if (installed) return null;
  return (
    <>
      <button type="button" className="chip install" onClick={request}>
        <Download />
        Install app
      </button>
      <dialog ref={modal} aria-labelledby="installTitle">
        <div className="spread">
          <h2 id="installTitle">Install JavaDSA Forge</h2>
          <button
            aria-label="Close install guide"
            className="icon"
            onClick={() => modal.current?.close()}
          >
            <X />
          </button>
        </div>
        <h3 className="mt-4">Android · Chrome</h3>
        <p className="body">
          Open the ⋮ menu and choose <strong>Install app</strong> or{" "}
          <strong>Add to Home screen</strong>. Select Install when prompted.
        </p>
        <h3>iPhone · Safari</h3>
        <p className="body">
          Tap <strong>Share</strong>, then <strong>Add to Home Screen</strong>.
          Turn on Open as Web App if shown, then tap Add.
        </p>
        <p className="muted text-sm">
          Open the link in your phone’s main browser. Lessons and quizzes work
          offline after the first online load. Your progress stays on this
          device.
        </p>
      </dialog>
    </>
  );
}
