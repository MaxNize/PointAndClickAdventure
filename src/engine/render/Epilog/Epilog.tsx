// Text zum Epilog (FA-E-79) unter dem Bild. Was läuft, sagt der Kern (`state.epilog`), hier entstehen nur Befehle. Die Schatten selbst
// zeichnet die 3D-Fassung an die Wand des Raums. Ohne sie, etwa in 2D, läuft der Text allein.
import { useCallback, useSyncExternalStore } from "react";
import { readEpilog } from "../../core/epilogs/epilog.ts";
import type { Runtime } from "../../core/runtime/runtime.ts";
import "./epilog.css";

/** `whole`: Knopf zum Überspringen. In 3D fehlt er, dort überspringt Gedrückthalten wie in jeder Szene. */
export function Epilog({ runtime, whole = false }: { runtime?: Runtime | undefined; whole?: boolean }) {
  return runtime ? <Caption runtime={runtime} whole={whole} /> : null;
}

function Caption({ runtime, whole }: { runtime: Runtime; whole: boolean }) {
  const subscribe = useCallback((onChange: () => void) => {
    const offs = (["epilogStep", "epilogEnded"] as const).map((type) => runtime.events.on(type, onChange));
    return () => offs.forEach((off) => off());
  }, [runtime]);
  useSyncExternalStore(subscribe, () => runtime.state.epilog);
  const now = readEpilog(runtime.content, runtime.state);
  if (!now) return null;
  return (
    <div className="epilog" data-testid="epilog" data-epilog={now.def.id} data-step={now.step}>
      <p key={now.step} className="epilog__text" role="status">{now.text}</p>
      <div className="epilog__buttons">
        <button type="button" onClick={() => void runtime.dispatch({ type: "skip", line: true })}>Weiter</button>
        {whole && <button type="button" onClick={() => void runtime.dispatch({ type: "skip" })}>Überspringen</button>}
      </div>
    </div>
  );
}
