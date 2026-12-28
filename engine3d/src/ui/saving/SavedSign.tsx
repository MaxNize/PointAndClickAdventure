// Zeichen am Rand, dass gerade gesichert wurde, und ein Satz, wenn das nicht geht (app/saving/autosave.ts).
import { useEffect, useState, useSyncExternalStore } from "react";
import type { Runtime } from "@engine/core/runtime/runtime.ts";
import type { Autosave } from "../../app/saving/autosave.ts";

export function SavedSign({ autosave, runtime }: { autosave: Autosave; runtime: Runtime }) {
  const { saved, problem } = useSyncExternalStore(autosave.subscribe, () => autosave.view);
  /** So viele Zeichen sind vorbei. Beginnt eine Szene, verschwindet auch das letzte. */
  const [over, setOver] = useState(0);
  useEffect(() => runtime.events.on("cutsceneStarted", () => setOver(autosave.view.saved)), [autosave, runtime]);
  return (
    <>
      {saved > over && <span key={saved} className="saved-sign" data-testid="saved-sign" aria-hidden="true" onAnimationEnd={() => setOver(saved)} />}
      <p className="saving-problem" role="status" data-testid="saving-problem">{problem?.message ?? ""}</p>
    </>
  );
}
