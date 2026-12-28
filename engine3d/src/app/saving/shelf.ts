// Was das Spiel an Ständen vorzeigt und was der Spieler damit tun kann (docs/vertrag/spielstand.md, FA-E-59): Liste zum Laden, drei Plätze
// zum Speichern, der Weg zurück zum Hauptmenü. Gezeichnet wird das in ui/pause.
import type { RuntimeError } from "@engine/core/runtime/events.ts";
import type { Runtime } from "@engine/core/runtime/runtime.ts";
import { checkSavedState } from "@engine/core/save/checkState.ts";
import { atRest, toSavedState } from "@engine/core/save/saveState.ts";
import type { SavedState } from "@engine/core/schema/state.ts";
import { worldOf } from "./autosave.ts";
import type { SaveRecord } from "./record.ts";
import { OWN, type OwnSlot, type Slot, type Slots } from "./slots.ts";
import type { Orders, Start } from "./start.ts";

/** Reihenfolge der Liste: erst, was das Spiel von selbst aufhebt, dann die Plätze */
const NAMES: readonly (readonly [Slot, string])[] = [
  ["auto", "Automatischer Stand"], ["raum", "Vor dem letzten Raumwechsel"], ["vorher", "Vorheriges Spiel"], ...OWN.map((slot) => [slot, `Platz ${slot}`] as const),
];
export type Stand = {
  slot: Slot; name: string;
  /** Kapitel und Ort, wann gesichert (ISO) und wie lange gespielt. Fehlt es, ist der Platz leer oder unlesbar. */ about?: { where: string; savedAt: string; playedMs: number };
  /** Warum er nicht lädt */ problem?: string;
};
/** Was beim Laden oder Neubeginnen mit dem jetzigen Stand geschieht: Er bleibt als `vorher`, ist dafür zu kurz oder gar nicht gesichert. */
export type Fate = "kept" | "short" | "lost";

export type Shelf = {
  list(): readonly Stand[];
  /** Gibt den Auftrag und lädt die Seite neu. */ load(slot: Slot): void;
  /** Warum man gerade nicht speichern kann, `undefined`: Es geht */ blocked(): string | undefined;
  /** Speichert dieses Spiel auf einem Platz. */ keep(slot: OwnSlot): RuntimeError | undefined;
  /** `playing`: Das Spiel hat begonnen. `undefined`: Es gibt nichts zu verlieren. */ fate(playing: boolean): Fate | undefined;
  /** Zurück zum Hauptmenü */ leave(): void;
};

type Seen = Pick<Runtime, "state" | "busy" | "approaching">;
/** Gespeichert wird nur in Ruhe, sonst fehlte beim Laden die halbe Szene. */
export function whyNot({ state, busy, approaching }: Seen): string | undefined {
  if (state.ended) return "Das Spiel ist zu Ende.";
  if (state.dialog) return "Speichern geht nach dem Gespräch.";
  if (state.cutscenes.length) return "Speichern geht nach der Szene.";
  if (atRest(busy, state, approaching)) return undefined;
  if (state.speech) return "Speichern geht nach dem Satz.";
  return approaching || state.player.path.length ? "Speichern geht, sobald du stehst." : "Speichern geht gleich wieder.";
}

type Shown = { slots: Pick<Slots, "read">; /** Lädt der Stand auf diesem Platz? Ohne Problem ja */ loads(slot: Slot): Pick<Start, "problem"> };
export function standsOf({ slots, loads }: Shown): readonly Stand[] {
  const recordOf = (slot: Slot) => { const read = slots.read(slot); return read?.ok ? read.record : undefined; };
  const run = recordOf("auto")?.run;
  // Gehört `raum` noch zum Spiel davor, führte der Name in die Irre. Ohne Nummer lässt es sich nicht sagen.
  const shows = (slot: Slot) => slot !== "raum" || (!!run && recordOf(slot)?.run === run);
  return NAMES.filter(([slot]) => shows(slot)).map(([slot, name]) => {
    if (!slots.read(slot)) return { slot, name };
    const record = recordOf(slot), { problem } = loads(slot);
    return {
      slot, name,
      ...(record && { about: { where: [record.label.chapter, record.label.place].filter(Boolean).join(", "), savedAt: record.savedAt, playedMs: record.playedMs } }),
      ...(problem && { problem: problem.message }),
    };
  });
}
export const isLoadable = ({ about, problem }: Stand): boolean => about !== undefined && problem === undefined;

type Deps = Shown & {
  slots: Pick<Slots, "read" | "put" | "keeps">; orders: Pick<Orders, "give">; reload(): void;
  runtime: Runtime; wrap(state: SavedState): SaveRecord; /** Der automatische Stand, wenn er zu diesem Durchgang gehört */ latest(): SaveRecord | undefined;
};
export function createShelf({ slots, loads, orders, reload, runtime, wrap, latest }: Deps): Shelf {
  /** Steht alles, was sich in diesem Spiel sichern lässt, in `auto`? Mitten in einer Szene genügt der Stand davor. */
  const isSafe = () => { const last = latest(); return last !== undefined && (whyNot(runtime) !== undefined || worldOf(last.state) === worldOf(toSavedState(runtime.state))); };
  return {
    list: () => standsOf({ slots, loads }),
    load(slot) { orders.give(slot); reload(); },
    blocked: () => whyNot(runtime),
    keep(slot) {
      const why = whyNot(runtime);
      if (why) return { code: "save.busy", message: why };
      // Wie beim automatischen Sichern: Was das Laden ablehnte, ersetzt keinen guten Stand.
      const now = toSavedState(runtime.state), wrong = checkSavedState(runtime.content, now);
      return wrong ? { code: wrong.code, message: wrong.message } : slots.put(slot, wrap(now));
    },
    fate(playing) {
      if (playing && !isSafe()) return "lost";
      if (!slots.read("auto")?.ok) return undefined;
      return slots.keeps() ? "kept" : "short";
    },
    leave: reload,
  };
}
