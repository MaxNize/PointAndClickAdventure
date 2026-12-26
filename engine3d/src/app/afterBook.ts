// Was im aufgeschlagenen Rezeptbuch entsteht, zeigt der Raum erst, wenn das Buch zu ist (FA-G-01): Dahinter sieht es niemand.
// Der Kern hat den Gegenstand sofort, nur die Antriebe des Raums (world/drives.ts) erfahren es später. Dann füllt sich das Glas
// auf dem Tisch vor den Augen des Spielers. Wer den Raum erst danach betritt, findet es voll vor, denn dort steht alles sofort.
import type { RuntimeHost } from "./runtimeHost.ts";

/** Grund, aus dem das offene Buch die Uhr hält (`host.hold`) */
export const BOOK = "rezeptbuch";
/** Atemzug zwischen dem Zuklappen und dem, was dann geschieht (s): Das Auge muss den Tisch erst wiederfinden. */
export const BREATH = 0.35;

export type AfterBook = {
  /** Der Spielstand hat sich geändert. Ohne Buch gleicht sich der Raum sofort ab. */
  changed(): void;
  /** Einmal je Bild, vor dem Raum */
  update(dtSec: number): void;
};

/** `sync` gleicht den Raum mit dem Spielstand ab. Mehrfach gerufen schadet es nicht. */
export function createAfterBook(host: Pick<RuntimeHost, "heldBy">, sync: () => void): AfterBook {
  /** Sekunden, bis Aufgeschobenes dran ist */
  let wait: number | undefined;
  return {
    changed() {
      if (host.heldBy(BOOK)) { wait = BREATH; return; }
      // Kommt im Atemzug etwas dazu, etwa ein Schritt des Spiels, bleibt das Bild im Takt mit dem Kern.
      wait = undefined;
      sync();
    },
    update(dtSec) {
      if (wait === undefined || host.heldBy(BOOK)) return;
      wait -= dtSec;
      if (wait > 0) return;
      wait = undefined;
      sync();
    },
  };
}
