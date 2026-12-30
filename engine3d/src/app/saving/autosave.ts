// Sichert von selbst, sobald das Spiel ruht (docs/vertrag/spielstand.md, FA-E-56). Mitten in Szene, Gespräch oder Weg entsteht kein Stand,
// dann gilt der letzte davor. Geschrieben wird am Kernbefehl `save` vorbei: Er gälte sonst als Eingabe des Spielers (runtimeHost.ts).
import type { RuntimeError } from "@engine/core/runtime/events.ts";
import { PLAYER } from "@engine/core/runtime/runtime.ts";
import { checkSavedState } from "@engine/core/save/checkState.ts";
import { atRest, toSavedState } from "@engine/core/save/saveState.ts";
import type { SavedState } from "@engine/core/schema/state.ts";
import type { RuntimeHost } from "../runtimeHost.ts";
import type { SaveRecord } from "./record.ts";
import type { KeepAs, Slots } from "./slots.ts";

/** So oft schreibt es höchstens (s), nach einer Störung seltener */
export const EVERY = 1, RETRY = 10;

export type AutosaveView = {
  /** Zählt Sicherungen, die der Spieler sehen soll. Ändern sich nur sein Standort oder der Sand einer Sanduhr, wäre das Zeichen lästig. */ readonly saved: number;
  /** Es geht gerade nicht. Kommt höchstens einmal je Sitzung. */ readonly problem?: RuntimeError;
};
export type Autosave = {
  readonly view: AutosaveView;
  /** Hat dieses Spiel schon etwas gesichert? */ readonly wrote: boolean;
  /** Ist der letzte Versuch gescheitert? Dann fehlt etwas, auch wenn gerade keine Ruhe ist. */ readonly failed: boolean;
  /** Hat dieses Spiel den Stand in `auto` selbst geschrieben oder fortgesetzt? Sonst gehört er einem anderen. */ readonly owns: boolean;
  subscribe(listener: () => void): () => void;
  /** Erst nach `runtime.start()`: Im Titel und in der Eröffnung ruht der Kern auch, sein Zustand ist dort aber noch kein Spiel. */
  arm(): void;
  /** Einmal je Bild, mit echter Zeit: Auch bei angehaltener Uhr ändert sich etwas, etwa im Rezeptbuch. */
  update(dtSec: number): void;
  /** Die Seite wird verlassen oder verdeckt: sofort, falls Ruhe ist */
  flush(): void;
};

type Deps = {
  host: Pick<RuntimeHost, "runtime" | "onCommand">;
  slots: Pick<Slots, "save" | "read">;
  /** Packt den Zustand in die Hülle */
  wrap(state: SavedState): SaveRecord;
  /** Stand, mit dem das Spiel beginnt. `continues`: Er liegt genau so in `auto`. Sonst geht der dortige zuerst nach `vorher`.
   *  `opens`: Es ist der Anfang eines Kapitels, sein `onEnter` läuft jetzt. */
  from?: { state: SavedState; continues: boolean; opens?: boolean } | undefined;
};

/** Alles außer dem Standort */
export const worldOf = ({ room, flags, inventory }: SavedState) => JSON.stringify([room, flags, inventory]);
/** Was eine laufende Sanduhr von selbst ändert: ihre Zehntel, und ob gerade Sand rinnt */
const TICKING = /^clock\.[^.]+\.(\d+|runs)$/;
/** Nur was der Spieler getan hat, ist ein Zeichen wert. Geschrieben und verglichen wird trotzdem alles. */
const deedsOf = (state: SavedState) => worldOf({ ...state, flags: state.flags.filter((f) => !TICKING.test(f)) });

export function createAutosave({ host: { runtime, onCommand }, slots, wrap, from }: Deps): Autosave {
  const { state, events } = runtime, listeners = new Set<() => void>();
  let view: AutosaveView = { saved: 0 }, armed = false, changed = false, wait = 0, told = false, wrote = false, broken = false;
  let last = from?.state, continues = from?.continues ?? false, opens = from?.opens ?? false;
  /** Ersetzt das Spiel einen anderen Stand, wartet es damit, bis der Spieler etwas tut. Eine erste Szene läuft von selbst, wegklicken zählt nicht. */
  let idle = !continues && slots.read("auto") !== undefined;
  onCommand(({ type }, { ok }) => { if (armed && ok && type !== "skip") idle = false; });
  const show = (next: AutosaveView) => { view = next; for (const l of [...listeners]) l(); };
  const mark = () => { changed = armed; };
  events.on("flagChanged", mark);
  events.on("inventoryChanged", mark);
  events.on("roomEntered", mark);
  events.on("actorMoved", ({ actor }) => { if (actor === PLAYER) mark(); });
  const resting = () => !idle && !state.ended && atRest(runtime.busy, state, runtime.approaching);

  function failed(error: RuntimeError) {
    changed = broken = true;
    wait = RETRY;
    if (told) return;
    told = true;
    console.warn(`${error.code}: ${error.message}`);
    show({ ...view, problem: error });
  }
  /** Wohin der bisherige Stand geht. `raum` hält nach einem Kapitelanfang noch das Ende des Kapitels davor, bis zum nächsten Raumwechsel. */
  function keepAs(now: SavedState): KeepAs | undefined {
    if (!continues) return "vorher";
    return !opens && last && last.room !== now.room ? "raum" : undefined;
  }
  function write() {
    const now = toSavedState(state), before = last;
    changed = broken = false;
    // Nach einem Kapitelanfang auf jeden Fall: Bliebe `opens` stehen, liefe `onEnter` beim nächsten Mal noch einmal.
    if (before && !opens && JSON.stringify(now) === JSON.stringify(before)) return;
    // Einen Stand, den das Laden ablehnen würde, gibt es nicht: Er ersetzte einen guten.
    const wrong = checkSavedState(runtime.content, now);
    if (wrong) { broken = true; console.warn(`${wrong.code}: Dieser Stand wird nicht gesichert: ${wrong.message}`); return; }
    const error = slots.save(wrap(now), keepAs(now));
    if (error) { failed(error); return; }
    last = now;
    continues = wrote = true;
    opens = false;
    wait = EVERY;
    if (!before || deedsOf(before) !== deedsOf(now)) show({ saved: view.saved + 1 });
  }
  return {
    get view() { return view; },
    get wrote() { return wrote; },
    get failed() { return broken; },
    get owns() { return continues; },
    subscribe(listener) { listeners.add(listener); return () => void listeners.delete(listener); },
    arm() { armed = true; changed ||= opens; },
    update(dtSec) {
      if (!armed) return;
      wait -= dtSec;
      if (!resting()) changed = true;
      else if (changed && wait <= 0) write();
    },
    flush() { if (armed && changed && resting()) write(); },
  };
}
