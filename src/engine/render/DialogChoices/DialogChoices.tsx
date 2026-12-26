// Dialogauswahl (FA-E-19, Engine-Konzept: Darstellung „Dialogauswahl“): zeigt die Optionen, die der Kern gerade anbietet,
// als Liste am unteren Rand der Bühne. Ein Klick schickt `choose`. Was angeboten wird und was danach passiert, entscheidet
// der Kern. Gesperrte Antworten (FA-E-46) bleiben mit `aria-disabled` für Tastatur und Vorleseprogramm erreichbar, ein
// Klick darauf tut nichts. Die Liste erscheint erst nach den Zeilen eines Knotens und verdeckt so nie eine Textblase. `data-dialog` und
// `data-node` nennen Dialog und Knoten, z. B. für den Start über `?dialog=<id>&node=<knoten>` (FA-DEV-13).
import { useMemo, useSyncExternalStore } from "react";
import type { DialogChoice } from "../../core/dialog/session.ts";
import type { Runtime } from "../../core/runtime/runtime.ts";
import { choicesSource } from "./choicesSource.ts";
import "./dialogChoices.css";

type Props = {
  /** Ohne Laufzeit (Startraum nie betretbar, NF-V-04) zeigt die Auswahl nichts. */
  runtime?: Runtime | undefined;
};

export function DialogChoices({ runtime }: Props) {
  return runtime ? <ChoiceList runtime={runtime} /> : null;
}

function ChoiceList({ runtime }: { runtime: Runtime }) {
  const source = useMemo(() => choicesSource(runtime), [runtime]);
  const options = useSyncExternalStore(source.subscribe, source.getSnapshot);
  if (options.length === 0) return null;
  // Nach dem Spielende schickt die Darstellung nichts mehr (FA-E-22). Die Liste ist dann schon leer, das hier ist die Absicherung.
  const choose = ({ id, locked }: DialogChoice) => void (locked || runtime.state.ended || runtime.dispatch({ type: "choose", option: id }));
  return (
    <ol
      className="dialog-choices"
      aria-label="Dialogauswahl"
      data-testid="dialog-choices"
      data-dialog={runtime.state.dialog?.dialog}
      data-node={runtime.state.dialog?.node}
      onContextMenu={(event) => event.preventDefault()}
    >
      {options.map((o) => (
        <li key={o.id}>
          <button type="button" data-option={o.id} data-locked={o.locked} aria-disabled={o.locked} onClick={() => choose(o)}>
            {o.text}
          </button>
        </li>
      ))}
    </ol>
  );
}
