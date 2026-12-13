// Spielstand-Knöpfe (FA-E-21, NF-V-03): „Speichern“ schickt den Befehl `save`, „Laden“ den Befehl `load` an den Kern. Ob
// gespeichert oder geladen werden darf, entscheidet der Kern (Ruhezustand). Die Rückmeldung zeigt das Ergebnis, bei
// Fehlern mit Code wie in der Fehlerliste, z. B. `save.busy` während eines Dialogs. Ein Speicherplatz, den hält der
// Adapter (adapters/localStorageSave.ts). Nach dem Laden baut die Darstellung den Raum über `roomEntered` neu auf.
import { useEffect, useState } from "react";
import type { Command } from "../../core/runtime/commands.ts";
import type { Runtime } from "../../core/runtime/runtime.ts";
import "./saveControls.css";

/** So lange bleibt die Rückmeldung stehen. */
const FEEDBACK_MS = 5000;

type Feedback = { text: string; code?: string };

type Props = {
  /** Ohne Laufzeit (Startraum nie betretbar, NF-V-04) zeigt die Leiste nichts. */
  runtime?: Runtime | undefined;
};

export function SaveControls({ runtime }: Props) {
  return runtime ? <Controls runtime={runtime} /> : null;
}

function Controls({ runtime }: { runtime: Runtime }) {
  const [feedback, setFeedback] = useState<Feedback>();
  useEffect(() => {
    if (!feedback) return;
    const timer = setTimeout(() => setFeedback(undefined), FEEDBACK_MS);
    return () => clearTimeout(timer);
  }, [feedback]);
  const run = (command: Command, done: string) => {
    if (runtime.state.ended) return; // Nach dem Spielende schickt die Darstellung nichts mehr (FA-E-22).
    const result = runtime.dispatch(command);
    setFeedback(result.ok ? { text: done } : { text: result.error.message, code: result.error.code });
  };
  return (
    <div className="save-controls" data-testid="save-controls" onContextMenu={(event) => event.preventDefault()}>
      <button type="button" onClick={() => run({ type: "save" }, "Gespeichert.")}>
        Speichern
      </button>
      <button type="button" onClick={() => run({ type: "load" }, "Geladen.")}>
        Laden
      </button>
      {feedback && (
        <p className="save-controls__feedback" role="status" data-code={feedback.code} data-testid="save-feedback">
          {feedback.code && <code>{feedback.code}</code>} {feedback.text}
        </p>
      )}
    </div>
  );
}
