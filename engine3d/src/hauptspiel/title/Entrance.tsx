// Die Knöpfe des Titels, bis das Hauptmenü sie ersetzt. Sie gelten, sobald alles geladen ist, auch solange der Raum noch zu sehen ist: Eingabe
// beginnt sofort. Zu sehen sind sie erst mit `shown`. Was der Titel zum Stand zeigt, legt docs/vertrag/spielstand.md fest.
import { graphicsMenu } from "../../ui/grafik/open.ts";
import { FreshGame } from "../../ui/saving/FreshGame.tsx";
import type { TitleGate, TitlePhase } from "../../ui/title/gate.ts";
import type { SavedOffer } from "../../world/gameExtras.ts";

/** `onResume`: statt `saved.resume()`, der Titel sieht dabei nach, ob die Seite neu lädt */
export type EntranceProps = { gate: TitleGate; phase: TitlePhase; shown: boolean; saved: SavedOffer | undefined; chosen: boolean | undefined; onResume(): void };

const Reason = ({ saved, busy }: { saved: Extract<SavedOffer, { problem: string }>; busy: boolean }) => (
  <><p className="dusk__saved" role="alert" data-testid="title-problem">{saved.problem}</p><FreshGame fresh={saved.fresh} ask={false} autoFocus disabled={busy} /></>
);

/** Mit Stand steht „Fortsetzen“ vorn. Lädt er nicht, sagt der Titel es und bietet nur das neue Spiel an. */
function Ways({ gate, phase, saved, onResume }: EntranceProps) {
  const busy = phase !== "ready";
  if (!saved) return <button type="button" autoFocus data-testid="title-enter" disabled={busy} onClick={() => gate.enter()}>Beginnen</button>;
  if ("problem" in saved) return <Reason saved={saved} busy={busy} />;
  return (
    <>
      <button type="button" autoFocus data-testid="title-resume" disabled={busy} onClick={() => { onResume(); gate.enter(); }}>Fortsetzen</button>
      <p className="dusk__saved">{[saved.chapter, saved.place].filter(Boolean).join(" · ")}</p>
      {saved.note && <p className="dusk__saved" role="status" data-testid="title-changed">{saved.note}</p>}
      <FreshGame fresh={saved.fresh} className="load__more" disabled={busy} />
    </>
  );
}

export function Entrance(props: EntranceProps) {
  const { phase, shown, saved, chosen } = props, ready = phase === "ready";
  return (
    <nav className="load__menu" data-shown={(ready && shown) || undefined} data-saved={saved !== undefined || undefined}>
      {phase !== "loading" && <Ways {...props} />}
      {ready && !chosen && <button type="button" className="load__more" data-testid="title-graphics" title="Grafik (G)" onClick={() => graphicsMenu.set(true)}>Grafik</button>}
    </nav>
  );
}
