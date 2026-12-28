// Solange der Titel steht und deckt, sieht niemand die Welt: Dann zeichnet die Engine nicht, und ihre Räume sind still. Alles andere läuft
// weiter, auch das Übersetzen der übrigen Räume. Mit dem Beginn (`opening`) kommt beides zurück, noch bevor der Titel ausblendet.
import { titleGate, type TitlePhase } from "../ui/title/gate.ts";
import type { Rebuild } from "./graphicsControl.ts";

/** `titled`: Dieses Spiel hat einen Titel. Ohne ihn (`title=0`) steht das Tor zwar auch auf `ready`, aber nichts verdeckt das Bild. */
export const covers = (titled: boolean, phase: TitlePhase): boolean => titled && (phase === "loading" || phase === "ready");

/** So viele Bilder zeichnet die Engine noch, nachdem der Titel deckt, die Oberfläche steht (`ready`: Ihre Schichten bauen das Ende der Bildkette neu), sich ein Grafikwert oder die Spielfigur geändert hat oder ein Umbau der Bildkette fertig ist: Was neu ist, übersetzt sich dabei hier und nicht im ersten Bild der Eröffnung. */
export const LEAD = 12;

type Asks = { covered(): boolean; /** Die Bildkette ändert sich gerade */ busy(): boolean; /** Ist einer der Werte ein anderer als im Bild davor, gibt es Neues zu zeichnen */ signs(): readonly unknown[] };
/** Fragt je Bild einmal: zeichnen? */
export function createRest({ covered, busy, signs }: Asks): () => boolean {
  let left = LEAD, seen = signs();
  return () => {
    const now = signs(), changed = now.some((v, i) => v !== seen[i]);
    seen = now;
    if (changed) left = LEAD;
    if (!covered() || busy()) { left = LEAD; return true; }
    if (left === 0) return false;
    left--;
    return true;
  };
}

/** Für die Bildschleife: `next` einmal je Bild, `draw` für jeden Schritt, den hinter dem Titel niemand sieht */
export function restBehindTitle(titled: boolean, rebuild: Pick<Rebuild, "state">, signs: Asks["signs"]): { next(): void; /** `unseen`: Niemand sieht dieses Bild. Dann soll es auch übersetzen, was gerade nichts zu tun hat */ draw(step: (unseen: boolean) => void): void } {
  const covered = () => covers(titled, titleGate.view.phase), draws = createRest({ covered, busy: () => rebuild.state === "umbau", signs: () => [...signs(), titleGate.view.phase] });
  let seen = true;
  return { next() { seen = draws(); }, draw(step) { if (seen) step(covered()); } };
}
