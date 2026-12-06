// Angebotene Dialogoptionen für die Anzeige (FA-E-19): liest `state.dialog` der Laufzeit und meldet Änderungen über
// `dialogOptions`, `dialogClosed` und `gameEnded`. Für `useSyncExternalStore`, React hält keine eigene Kopie.
import type { DialogChoice } from "../../core/dialog/session.ts";
import type { Runtime } from "../../core/runtime/runtime.ts";

const NONE: readonly DialogChoice[] = Object.freeze([]);

export type ChoicesSource = {
  subscribe(onChange: () => void): () => void;
  /** Dieselbe Liste, solange sich das Angebot nicht ändert. Leer ohne Dialog, während Zeilen laufen und nach dem Spielende. */
  getSnapshot(): readonly DialogChoice[];
};

export function choicesSource(runtime: Pick<Runtime, "state" | "events">): ChoicesSource {
  return {
    subscribe(onChange) {
      const offs = [
        runtime.events.on("dialogOptions", onChange),
        runtime.events.on("dialogClosed", onChange),
        runtime.events.on("gameEnded", onChange),
      ];
      return () => offs.forEach((off) => off());
    },
    getSnapshot: () => (runtime.state.ended ? NONE : (runtime.state.dialog?.options ?? NONE)),
  };
}
