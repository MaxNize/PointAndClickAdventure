// Vom Ende eines Kapitels ins nächste (docs/vertrag/kapitelwechsel.md, FA-E-94): Der neue Anfang ist gesichert, bevor die Seite neu lädt.
// Geschrieben wird sofort bei `gameEnded`, ohne React: So geschieht es genau einmal, und wer die Seite im Schleier schließt, verliert nichts.
import type { RuntimeError } from "@engine/core/runtime/events.ts";
import type { Runtime } from "@engine/core/runtime/runtime.ts";
import { toSavedState } from "@engine/core/save/saveState.ts";
import type { SavedState } from "@engine/core/schema/state.ts";
import { nextStart, type Chapter } from "../../world/chapters.ts";
import type { SaveRecord } from "./record.ts";
import type { Slots } from "./slots.ts";

/** `playing`: Es läuft, oder es war das letzte Kapitel. `leaving`: gesichert, gleich lädt die Seite neu. `failed`: Es geht nicht weiter. */
export type HandOverView = { readonly phase: "playing" | "leaving" } | { readonly phase: "failed"; readonly error: RuntimeError };
export type HandOver = { readonly view: HandOverView; subscribe(listener: () => void): () => void; /** Nach `failed` noch einmal */ retry(): void };

type Deps = {
  runtime: Pick<Runtime, "state" | "events" | "content">; chapters: readonly Chapter[]; slots: Pick<Slots, "save" | "put">;
  wrap(state: SavedState): SaveRecord;
  /** Gehört der Stand in `auto` zu diesem Spiel? */ owns(): boolean;
  /** Lädt die Seite mit dem neuen Anfang. */ leave(): void;
  /** So lange dauert der Schleier davor. */ veilMs(): number;
};

export function createHandOver({ runtime, chapters, slots, wrap, owns, leave, veilMs }: Deps): HandOver {
  const listeners = new Set<() => void>();
  let view: HandOverView = { phase: "playing" };
  const show = (next: HandOverView) => { view = next; for (const l of [...listeners]) l(); };

  /** Ein fremdes Spiel in `auto` geht nach `vorher`, das eigene nach `raum`: die letzte Ruhe vor dem Ende. */
  function write(state: SavedState): RuntimeError | undefined {
    // Der Startraum ist oft nur ein Vorspann, deshalb heißt der Ort hier wie das Kapitel.
    const made = wrap(state), record: SaveRecord = { ...made, label: { ...made.label, place: made.label.chapter }, opens: true }, error = slots.save(record, owns() ? "raum" : "vorher");
    // Eine Zugabe: Fehlt dafür der Platz, geht es ohne sie weiter.
    if (!error) slots.put("anfang", record);
    return error;
  }
  function handOver() {
    if (view.phase === "leaving" || !runtime.state.ended) return;
    const next = nextStart(runtime.content, chapters, toSavedState(runtime.state));
    if (!next) return;
    const error = next.ok ? write(next.state) : next.error;
    if (error) { console.warn(`${error.code}: ${error.message}`); show({ phase: "failed", error }); return; }
    show({ phase: "leaving" });
    setTimeout(leave, veilMs());
  }
  runtime.events.on("gameEnded", handOver);
  return {
    get view() { return view; },
    subscribe(listener) { listeners.add(listener); return () => void listeners.delete(listener); },
    retry: handOver,
  };
}
