// Die Knöpfe des Titels, bis das Hauptmenü sie ersetzt. Sie gelten, sobald alles geladen ist, auch solange der Raum noch zu sehen ist: Eingabe
// beginnt sofort. Zu sehen sind sie erst mit `shown`.
import { graphicsMenu } from "../../ui/grafik/open.ts";
import type { TitleGate, TitlePhase } from "../../ui/title/gate.ts";

export function Entrance({ gate, phase, shown }: { gate: TitleGate; phase: TitlePhase; shown: boolean }) {
  const ready = phase === "ready";
  return (
    <nav className="load__menu" data-shown={(ready && shown) || undefined}>
      {phase !== "loading" && <button type="button" autoFocus data-testid="title-enter" disabled={!ready} onClick={() => gate.enter()}>Beginnen</button>}
      {ready && <button type="button" className="load__more" data-testid="title-graphics" title="Grafik (G)" onClick={() => graphicsMenu.set(true)}>Grafik</button>}
    </nav>
  );
}
