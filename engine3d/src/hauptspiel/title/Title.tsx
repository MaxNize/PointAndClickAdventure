// Titel des Hauptspiels, noch ohne Namen: Dunkel und eine Linie aus Licht. Ihre Länge ist der Ladebalken. Nach „Beginnen“
// bleibt sie stehen und wird zur Kante, auf der das Gefährt läuft (opening/).
import { useSyncExternalStore, type CSSProperties } from "react";
import { graphicsMenu } from "../../ui/grafik/open.ts";
import type { TitleProps } from "../../world/gameExtras.ts";
import "./title.css";

export function Title({ gate }: TitleProps) {
  const { phase, progress, text, note } = useSyncExternalStore(gate.subscribe, () => gate.view), percent = Math.round(progress * 100);
  if (phase === "gone") return null;
  return (
    <section className="dusk" data-testid="title" data-phase={phase} style={{ "--share": progress } as CSSProperties} aria-label="Titel">
      <div className="dusk__line" {...(phase === "loading" && { role: "progressbar", "aria-label": text, "aria-valuenow": percent, "aria-valuemin": 0, "aria-valuemax": 100 })} />
      {phase === "failed" ? <div className="dusk__failed" role="alert"><p>Das Spiel startet nicht: {text}</p></div> : (
        <nav className="dusk__menu" data-shown={phase === "ready" || undefined}>
          {phase !== "loading" && <button type="button" autoFocus data-testid="title-enter" disabled={phase !== "ready"} onClick={() => gate.enter()}>Beginnen</button>}
          {phase === "ready" && <button type="button" className="dusk__more" data-testid="title-graphics" title="Grafik (G)" onClick={() => graphicsMenu.set(true)}>Grafik</button>}
        </nav>
      )}
      {note && phase !== "failed" && <p className="dusk__note">{note}</p>}
    </section>
  );
}
