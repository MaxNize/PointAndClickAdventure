// Bedienfeld neben dem Bild: Figur, Bewegung, Licht, Aussehen, Vergleich.
import type { ReactNode } from "react";
import type { LookId, RoomId, View } from "../address.ts";
import type { Delivery } from "../lieferung.ts";
import { bodyFor, chooseFigure, chooseOther, type Entry } from "../roster.ts";
import type { Show } from "../show.ts";
import { Choice } from "./Choice.tsx";
import { Clips } from "./Clips.tsx";
import { Deliveries } from "./Deliveries.tsx";
import { Versions } from "./Versions.tsx";

export const ROOM_NAMES: readonly (readonly [RoomId, string])[] = [["studio", "Studio"], ["werkstatt", "Werkstatt"], ["foyer", "Rotunde"], ["galerie", "Galerie"], ["maschinenraum", "Maschinenraum"], ["buehne", "Bühne"]];
const LOOK_NAMES: readonly (readonly [LookId, string])[] = [["fremd", "Fremd"], ["angesprochen", "Angesprochen"], ["bekannt", "Bekannt"], ["farbig", "Farbig"]];
const LOOK_HINTS: Record<LookId, string> = {
  fremd: "Dunkel wie im Spiel. So sieht man jemanden, den Vita noch nie gesprochen hat.", angesprochen: "Dunkel wie im Spiel, nach dem ersten Gespräch.",
  bekannt: "Dunkel wie im Spiel, wenn Vita die Figur gut kennt.", farbig: "In den Farben der Vorlage. Figuren ohne farbige Fassung bleiben dunkel.",
};

type Props = {
  entries: readonly Entry[]; view: View; show: Show | undefined; deliveries: readonly Delivery[]; busy: boolean;
  change(part: Partial<View>): void; onFiles(files: readonly File[]): void; children?: ReactNode;
};

const Options = ({ entries }: { entries: readonly Entry[] }) => <>{entries.map((e) => <option key={e.key} value={e.key}>{e.name}</option>)}</>;

export function Panel({ entries, view, show, deliveries, busy, change, onFiles }: Props) {
  const shown = chooseFigure(entries, view.figure), other = chooseOther(entries, view.other, shown.key), staged = show ? bodyFor(show, shown.key).staged : true;
  return (
    <aside className="panel">
      <section>
        <h1>Figurenraum</h1>
        <select aria-label="Figur" value={shown.key} onChange={(e) => change({ figure: e.target.value, hold: undefined })} data-testid="figur"><Options entries={entries} /></select>
        {show && <Versions entry={shown} loaded={show.versions(shown.key)} view={view} change={change} />}
        <Deliveries deliveries={deliveries} busy={busy} onFiles={onFiles} />
      </section>
      {show && <Clips show={show} figure={shown.key} view={view} change={change} />}
      <section>
        <h2>Licht</h2>
        <Choice label="Licht" value={view.room} options={ROOM_NAMES} onPick={(room) => change({ room, at: undefined })} />
      </section>
      <section>
        <h2>Aussehen</h2>
        <Choice label="Aussehen" value={view.look} options={LOOK_NAMES} onPick={(look) => change({ look })} />
        <p className="hint">{staged || view.look === "farbig" ? LOOK_HINTS[view.look] : "Diese Figur sieht in allen drei dunklen Stufen gleich aus."}</p>
      </section>
      <section>
        <h2>Größenvergleich</h2>
        <select aria-label="Zweite Figur" value={other?.key ?? ""} onChange={(e) => change({ other: e.target.value })} data-testid="neben"><option value="">Niemand daneben</option><Options entries={entries.filter((e) => e.key !== shown.key)} /></select>
        <label className="check"><input type="checkbox" checked={view.ruler} onChange={(e) => change({ ruler: e.target.checked })} data-testid="messlatte" /> Messlatte und Größen zeigen</label>
      </section>
    </aside>
  );
}
