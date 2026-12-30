// Was das Spiel an Ständen vorzeigt und was der Spieler damit tun kann (docs/vertrag/spielstand.md, FA-E-59): Liste zum Laden, drei Plätze
// zum Speichern, der Weg zurück zum Hauptmenü. Gezeichnet wird das in ui/pause.
import type { RuntimeError } from "@engine/core/runtime/events.ts";
import type { Runtime } from "@engine/core/runtime/runtime.ts";
import { checkSavedState } from "@engine/core/save/checkState.ts";
import { atRest, toSavedState } from "@engine/core/save/saveState.ts";
import type { SavedState } from "@engine/core/schema/state.ts";
import { chapterOf, type Chapter } from "../../world/chapters.ts";
import { whereOf } from "../../world/gameExtras.ts";
import { worldOf } from "./autosave.ts";
import type { SaveRecord } from "./record.ts";
import { OWN, type OwnSlot, type Slot, type Slots } from "./slots.ts";
import type { Orders, Start } from "./start.ts";

/** Reihenfolge der Liste: erst, was das Spiel von selbst aufhebt, dann die Plätze */
const NAMES: readonly (readonly [Slot, string])[] = [
  ["auto", "Automatischer Stand"], ["raum", "Vor dem letzten Raumwechsel"], ["anfang", "Anfang des Kapitels"], ["vorher", "Vorheriges Spiel"], ...OWN.map((slot) => [slot, `Platz ${slot}`] as const),
];
export type Stand = {
  slot: Slot; name: string;
  /** Kapitel und Ort, wann gesichert (ISO) und wie lange gespielt. Fehlt es, ist der Platz leer oder unlesbar. */ about?: { where: string; savedAt: string; playedMs: number };
  /** Warum er nicht lädt */ problem?: string;
};
/** Was beim Laden mit dem jetzigen Stand geschieht: Er bleibt als `vorher`, ersetzt dabei den dortigen, ist zu kurz oder gar nicht gesichert. */
export type Fate = "kept" | "replaces" | "short" | "lost";
/** Was von diesem Durchgang gesichert ist */
export type Kept = {
  /** der gesicherte Zustand, solange dieses Spiel nichts geschrieben hat, der auf seinem Platz */ state?: SavedState | undefined;
  /** Er liegt noch unverändert auf dem Platz, von dem er kommt, nicht in `auto`. */ onSlot: boolean;
  /** Der letzte Versuch zu sichern ist gescheitert. */ failed: boolean;
};

export type Shelf = {
  list(): readonly Stand[];
  /** Gibt den Auftrag und lädt die Seite neu. */ load(slot: Slot): void;
  /** Warum man gerade nicht speichern kann, `undefined`: Es geht */ blocked(): string | undefined;
  /** Liegt auf diesem Platz etwas? Liest neu, denn ein anderer Tab kann ihn seit dem Öffnen der Liste belegt haben. */ taken(slot: OwnSlot): boolean;
  /** Speichert dieses Spiel auf einem Platz. */ keep(slot: OwnSlot): RuntimeError | undefined;
  /** `playing`: Das Spiel hat begonnen. `undefined`: Es gibt nichts zu verlieren. */ fate(playing: boolean): Fate | undefined;
  /** Zurück zum Hauptmenü */ leave(): void;
};

type Seen = Pick<Runtime, "state" | "busy" | "approaching">;
/** Was offen ist und erst enden muss */
function openNow({ state }: Pick<Seen, "state">): string | undefined {
  if (state.dialog) return "Speichern geht nach dem Gespräch.";
  if (state.cutscenes.length) return "Speichern geht nach der Szene.";
  if (state.epilog) return "Speichern geht nach den Bildern.";
  if (state.board) return "Speichern geht, sobald du das Brett weglegst.";
  return state.timing && "Speichern geht nach diesem Spiel.";
}
/** Gespeichert wird nur in Ruhe, sonst fehlte beim Laden die halbe Szene. */
export function whyNot(seen: Seen): string | undefined {
  const { state, busy, approaching } = seen, open = openNow(seen);
  if (state.ended) return "Das Spiel ist zu Ende.";
  if (open) return open;
  if (atRest(busy, state, approaching)) return undefined;
  if (state.speech) return "Speichern geht nach dem Satz.";
  return approaching || state.player.path.length ? "Speichern geht, sobald du stehst." : "Speichern geht gleich wieder.";
}

type Shown = { slots: Pick<Slots, "read">; /** Lädt der Stand auf diesem Platz? Ohne Problem ja */ loads(slot: Slot): Pick<Start, "problem">; /** nur in einem durchgehenden Spiel */ chapters?: readonly Chapter[] | undefined };
export function standsOf({ slots, loads, chapters }: Shown): readonly Stand[] {
  const recordOf = (slot: Slot) => { const read = slots.read(slot); return read?.ok ? read.record : undefined; };
  const auto = recordOf("auto");
  // Gehört `raum` oder `anfang` noch zum Spiel davor, führte der Name in die Irre. Ohne Nummer lässt es sich nicht sagen. Ist dort schon mehr gespielt als in
  // `auto`, wurde seither ein früherer Stand geladen: Dann stammt er aus einem Verlauf, den es hier noch gar nicht gab.
  const earlier = (then: SaveRecord | undefined) => !!auto?.run && then?.run === auto.run && then.playedMs <= auto.playedMs;
  // Wer einen Platz aus einem früheren Kapitel lädt, spielt vielleicht länger weiter, als `anfang` alt ist. Der gehört trotzdem nicht dazu.
  const chapterIn = (then: SaveRecord | undefined) => chapterOf(chapters ?? [], new Set(then?.state.flags));
  const shows = (slot: Slot) => (slot !== "raum" && slot !== "anfang") || (earlier(recordOf(slot)) && (slot === "raum" || (chapters !== undefined && chapterIn(recordOf(slot)) === chapterIn(auto))));
  return NAMES.filter(([slot]) => shows(slot)).map(([slot, name]) => {
    if (!slots.read(slot)) return { slot, name };
    const record = recordOf(slot), { problem } = loads(slot);
    return {
      slot, name,
      ...(record && { about: { where: whereOf(record.label), savedAt: record.savedAt, playedMs: record.playedMs } }),
      ...(problem && { problem: problem.message }),
    };
  });
}
export const isLoadable = ({ about, problem }: Stand): boolean => about !== undefined && problem === undefined;

type Deps = Shown & {
  slots: Pick<Slots, "read" | "put" | "keeps" | "replaces">; orders: Pick<Orders, "give">; reload(): void;
  runtime: Runtime; wrap(state: SavedState): SaveRecord; kept(): Kept;
};
export function createShelf({ slots, loads, chapters, orders, reload, runtime, wrap, kept }: Deps): Shelf {
  /** Ist alles gesichert, was sich in diesem Spiel sichern lässt? Mitten in einer Szene genügt der Stand davor, wenn das Sichern zuletzt ging. */
  function isSafe({ state, failed }: Kept): boolean {
    if (!state) return false;
    return whyNot(runtime) === undefined ? worldOf(state) === worldOf(toSavedState(runtime.state)) : !failed;
  }
  return {
    list: () => standsOf({ slots, loads, chapters }),
    load(slot) { orders.give(slot); reload(); },
    blocked: () => whyNot(runtime),
    taken: (slot) => slots.read(slot) !== undefined,
    keep(slot) {
      const why = whyNot(runtime);
      if (why) return { code: "save.busy", message: why };
      // Wie beim automatischen Sichern: Was das Laden ablehnte, ersetzt keinen guten Stand.
      const now = toSavedState(runtime.state), wrong = checkSavedState(runtime.content, now);
      return wrong ? { code: wrong.code, message: wrong.message } : slots.put(slot, wrap(now));
    },
    fate(playing) {
      const now = kept();
      if (playing && !isSafe(now)) return "lost";
      // Geladen und noch nichts getan: Der Stand liegt weiter auf seinem Platz.
      if ((playing && now.onSlot) || !slots.read("auto")?.ok) return undefined;
      return slots.keeps() ? (slots.replaces() ? "replaces" : "kept") : "short";
    },
    leave: reload,
  };
}
