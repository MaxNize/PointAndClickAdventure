// Lösungsweg-Rekorder im Entwicklungs-Build (FA-DEV-11): „Lösungsweg speichern“ schreibt die Aufnahme seit dem
// Spielstart über den Schreibweg nach content/walkthrough.json, „Checkpoint“ markiert den letzten Schritt.
// render/DevRecorder.tsx lädt dieses Modul nur im Entwicklungs-Build nach (FA-DEV-06). Die Aufnahme selbst läuft im
// Kern (core/walkthrough/recorder.ts), angehängt mit dem DEV-Testzugang beim Spielstart.
import { useEffect, useState } from "react";
import type { Runtime } from "../../core/runtime/runtime.ts";
import { recordWalkthrough } from "../../core/walkthrough/recorder.ts";
import { WALKTHROUGH_FILE } from "../../core/walkthrough/steps.ts";
import { writeContentJson } from "../schreibweg/devContent.ts";
import "./recorderPanel.css";

type Status = { kind: "idle" | "saving" | "saved" | "error"; text: string };
const IDLE: Status = { kind: "idle", text: "Spielen, dann speichern. Die Aufnahme beginnt beim Spielstart." };

export default function RecorderPanel({ runtime }: { runtime: Runtime }) {
  const recorder = recordWalkthrough(runtime);
  const [open, setOpen] = useState(false);
  const [checkpoint, setCheckpoint] = useState("");
  const [status, setStatus] = useState<Status>(IDLE);
  const count = recorder.recording().walkthrough.steps.length;
  // Neue Befehle melden sich nicht beim Panel: Solange es offen ist, zählt es zweimal je Sekunde neu.
  const [, refresh] = useState(0);
  useEffect(() => {
    if (!open) return;
    const timer = setInterval(() => refresh((n) => n + 1), 500);
    return () => clearInterval(timer);
  }, [open]);

  async function save() {
    const rec = recorder.recording();
    // Nur in Ruhe stimmt der Zustand mit dem Ende des Abspielens überein (Asset-Vertrag: Lösungsweg, Rekorder).
    if (!rec.atRest)
      return setStatus({ kind: "error", text: "walkthrough.not-at-rest: Erst speichern, wenn die Figur steht und kein Skript läuft." });
    if (rec.untracked.length > 0) {
      const what = rec.untracked.join(", ");
      return setStatus({ kind: "error", text: `walkthrough.untracked: Zustand am Rekorder vorbei geändert (${what}). Seite neu laden und neu aufnehmen.` });
    }
    setStatus({ kind: "saving", text: "Speichert …" });
    try {
      await writeContentJson(WALKTHROUGH_FILE, rec.walkthrough);
      setStatus({ kind: "saved", text: `Gespeichert: ${WALKTHROUGH_FILE} (${rec.walkthrough.steps.length} Schritte)` });
    } catch (e) {
      setStatus({ kind: "error", text: e instanceof Error ? e.message : String(e) });
    }
  }

  function mark() {
    const result = recorder.checkpoint(checkpoint);
    if (!result.ok) return setStatus({ kind: "error", text: `${result.error.code}: ${result.error.message}` });
    setStatus({ kind: "idle", text: `Checkpoint „${checkpoint}“ am Schritt ${count}` });
    setCheckpoint("");
  }

  return (
    <div className="recorder-panel" data-testid="recorder-panel">
      <button type="button" onClick={() => setOpen(!open)} data-testid="recorder-toggle" aria-pressed={open}>
        Rekorder
      </button>
      {open && (
        <>
          <span data-testid="recorder-count">{count} Schritte</span>
          <button type="button" onClick={save} disabled={status.kind === "saving"} data-testid="recorder-save">
            Lösungsweg speichern
          </button>
          <input value={checkpoint} onChange={(e) => setCheckpoint(e.target.value)} placeholder="checkpoint-id"
            aria-label="Checkpoint-ID" data-testid="recorder-checkpoint-id" />
          <button type="button" onClick={mark} disabled={checkpoint === ""} data-testid="recorder-checkpoint">Checkpoint</button>
          <p className={`recorder-status ${status.kind}`} data-testid="recorder-status" role="status">{status.text}</p>
        </>
      )}
    </div>
  );
}
