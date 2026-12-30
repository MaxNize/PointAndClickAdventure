// Womit die Seite beginnt: mit dem gespeicherten Stand oder von vorn (docs/vertrag/spielstand.md, FA-E-57). Ein Auftrag überlebt genau ein
// Neuladen. So geht jeder Anfang denselben Weg: Die Welt entsteht gleich im richtigen Raum, nichts baut sich vor den Augen um.
import type { ContentIndex } from "@engine/core/content/load.ts";
import type { RuntimeError } from "@engine/core/runtime/events.ts";
import type { SavedState } from "@engine/core/schema/state.ts";
import { fitState } from "./fit.ts";
import type { RecordResult, SaveRecord } from "./record.ts";
import { SLOTS, type Slot, type Slots } from "./slots.ts";

/** `neu`: von vorn, der Stand bleibt liegen. Ein Platz: diesen Stand laden */
export type Order = "neu" | Slot;
export type Orders = { /** Liegt einer bereit? Er bleibt liegen. */ waiting(): boolean; /** Gibt den Auftrag und löscht ihn. */ take(): Order | undefined; give(order: Order): void };
type OrderStorage = { getItem(key: string): string | null; setItem(key: string, value: string): void; removeItem(key: string): void };

/** `storage`: gilt nur für diesen Tab (`sessionStorage`) */
export function createOrders(storage: OrderStorage | undefined, game: string): Orders {
  const key = `kabinett3d.auftrag.${game}`;
  const read = () => { const text = storage?.getItem(key); return (["neu", ...SLOTS] as const).find((order) => order === text); };
  return {
    waiting() { try { return read() !== undefined; } catch { return false; } },
    take() {
      try {
        const order = read();
        storage?.removeItem(key);
        return order;
      } catch { return undefined; }
    },
    give(order) { try { storage?.setItem(key, order); } catch { /* Dann beginnt die Seite wie ohne Auftrag */ } },
  };
}

export type Resumed = { /** `undefined`: ein mitgegebener Stand, der auf keinem Platz liegt */ slot: Slot | undefined; record: SaveRecord; /** an den heutigen Inhalt angepasst */ state: SavedState; /** Ein Kapitel fängt an, `onEnter` läuft noch. */ opens: boolean; /** was dabei wegfiel */ lost: string[] };
export type Start = {
  resumed?: Resumed;
  /** Der Stand ist da, lädt aber nicht. Die Welt beginnt von vorn. */ problem?: RuntimeError;
  /** Der gewählte Stand fehlt oder lädt nicht, es gilt der automatische. Der Titel nennt den Grund. */ setback?: RuntimeError;
  /** Der Spieler hat seine Wahl schon vor dem Neuladen getroffen. */ chosen: boolean;
};
type Deps = {
  slots: Pick<Slots, "read">; order: Order | undefined;
  /** Ein Stand, der auf keinem Platz liegt, etwa aus einer Datei (src/dev). Ein Auftrag geht vor. */ given?: RecordResult | undefined;
  /** Inhalt für diese Spielfigur, `undefined`, wenn das Spiel gar nicht lädt */ contentOf(figure: string): ContentIndex | undefined;
  /** Spielt man mehrere Kapitel hintereinander (docs/vertrag/kapitelwechsel.md)? */ chained?: boolean;
};

type Outcome = Omit<Start, "chosen">;
/** Ein Raum ohne Hotspot und Figur führt nur über sein `onEnter` weiter, etwa ein Vorspann. Fehlt `opens` dort, säße man fest. */
function leadsNowhere(content: ContentIndex | undefined, room: string): boolean {
  const { hotspots = {}, characters = {} } = content?.rooms.get(room)?.def ?? {};
  return content !== undefined && !Object.keys(hotspots).length && !Object.keys(characters).length;
}
function resume({ contentOf, chained = false }: Pick<Deps, "contentOf" | "chained">, slot: Slot | undefined, read: RecordResult | undefined): Outcome {
  if (!read) return slot === "auto" ? {} : { problem: { code: "stand.empty", message: "Auf dem gewählten Platz liegt kein Spielstand." } };
  if (!read.ok) return { problem: read.error };
  const { record } = read, content = contentOf(record.figure), fitted = content ? fitState(content, record.state) : { ok: true as const, state: record.state, lost: [] };
  const opens = record.opens === true || (chained && leadsNowhere(content, record.state.room));
  return fitted.ok ? { resumed: { slot, record, state: fitted.state, lost: fitted.lost, opens } } : { problem: fitted.error };
}

/** Ein Stand, an dem das Anpassen selbst scheitert, darf die Seite nicht festhalten. */
export function attempt(deps: Pick<Deps, "slots" | "contentOf" | "chained">, slot: Slot | undefined, read = slot && deps.slots.read(slot)): Outcome {
  try { return resume(deps, slot, read); } catch (e) { return { problem: { code: "stand.unreadable", message: `Der Spielstand lässt sich nicht laden: ${String(e)}` } }; }
}

export function chooseStart(deps: Deps): Start {
  const { order, given } = deps;
  if (order === "neu") return { chosen: true };
  if (order === "auto" || (!order && !given)) return { ...attempt(deps, "auto"), chosen: order !== undefined };
  const wanted = order ? attempt(deps, order) : attempt(deps, undefined, given), { problem } = wanted;
  if (!problem) return { ...wanted, chosen: true };
  // Der gewählte Stand lädt nicht oder sein Platz ist leer: Mit dem automatischen geht es trotzdem weiter, aber nicht ungefragt.
  const { resumed } = attempt(deps, "auto");
  return resumed ? { resumed, setback: problem, chosen: false } : { problem, chosen: true };
}

/**
 * Öffnet sich der Titel nach dem Neuladen von selbst? Wer schon gewählt hat, soll nicht noch einmal klicken. Lädt der gewählte Stand aber
 * nicht, begänne sonst ungefragt ein neues Spiel und niemand läse den Grund. Zu wählen gibt es nur bei mehreren Spielfiguren etwas.
 */
export const opensItself = ({ chosen, problem, resumed }: Start, players: number): boolean => chosen && !problem && (resumed !== undefined || players < 2);
