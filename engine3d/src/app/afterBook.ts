// Was im aufgeschlagenen Rezeptbuch entsteht, zeigt der Raum erst, wenn das Buch zu ist (FA-G-01): Dahinter sieht es niemand.
// Der Kern hat den Gegenstand sofort, nur die Antriebe des Raums (world/drives.ts) erfahren es später. Dann füllt sich das Glas
// auf dem Tisch vor den Augen des Spielers, mehrere nacheinander. Wer den Raum erst danach betritt, findet sie voll vor, denn dort
// steht alles sofort.
import type { GameState } from "@engine/core/runtime/state.ts";
import type { RuntimeHost } from "./runtimeHost.ts";

/** Grund, aus dem das offene Buch die Uhr hält (`host.hold`) */
export const BOOK = "rezeptbuch";
/** Atemzug zwischen dem Zuklappen und dem, was dann geschieht (s): Das Auge muss den Tisch erst wiederfinden. */
export const BREATH = 0.5;
/** Entstand in einem Zug mehreres zum ersten Mal, folgt eins dem anderen in diesem Abstand (s). */
export const APART = 0.8;

export type AfterBook = {
  /** Der Spielstand hat sich geändert. Ohne Buch gleicht sich der Raum sofort ab. */
  changed(): void;
  /** Einmal je Bild, vor dem Raum */
  update(dtSec: number): void;
};

/** `sync` gleicht den Raum mit diesem Spielstand ab. Mehrfach gerufen schadet es nicht. */
export function createAfterBook({ heldBy, runtime }: Pick<RuntimeHost, "heldBy" | "runtime">, sync: (state: GameState) => void): AfterBook {
  const { state, events } = runtime;
  /** Sekunden, bis Aufgeschobenes dran ist */
  let wait: number | undefined;
  /** Im offenen Buch zum ersten Mal Hergestelltes, das der Raum noch nicht kennt, der Reihe nach */
  let coming: string[] = [];
  events.on("crafted", ({ item }) => { if (heldBy(BOOK) && state.inventory.get(item) === 1) coming.push(item); });
  // Im neuen Raum steht alles sofort.
  events.on("roomEntered", () => { coming = []; });
  const without = (items: readonly string[]): GameState =>
    (items.length ? { ...state, inventory: new Map([...state.inventory].filter(([item]) => !items.includes(item))) } : state);
  return {
    changed() {
      if (heldBy(BOOK)) { wait = BREATH; return; }
      // Kommt im Atemzug etwas dazu, etwa ein Schritt des Spiels, bleibt das Bild im Takt mit dem Kern.
      wait = undefined;
      coming = [];
      sync(state);
    },
    update(dtSec) {
      if (wait === undefined || heldBy(BOOK)) return;
      wait -= dtSec;
      if (wait > 0) return;
      coming.shift();
      wait = coming.length ? wait + APART : undefined;
      sync(without(coming));
    },
  };
}
