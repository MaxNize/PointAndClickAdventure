// Womit die Seite beginnt: mit dem gespeicherten Stand oder von vorn (docs/vertrag/spielstand.md, FA-E-57). Ein Auftrag überlebt genau ein
// Neuladen. So geht jeder Anfang denselben Weg: Die Welt entsteht gleich im richtigen Raum, nichts baut sich vor den Augen um.
import type { ContentIndex } from "@engine/core/content/load.ts";
import type { RuntimeError } from "@engine/core/runtime/events.ts";
import type { SavedState } from "@engine/core/schema/state.ts";
import { fitState } from "./fit.ts";
import type { SaveRecord } from "./record.ts";
import { SLOTS, type Slot, type Slots } from "./slots.ts";

/** `neu`: von vorn, der Stand bleibt liegen. Ein Platz: diesen Stand laden */
export type Order = "neu" | Slot;
export type Orders = { /** Gibt den Auftrag und löscht ihn. */ take(): Order | undefined; give(order: Order): void };
type OrderStorage = { getItem(key: string): string | null; setItem(key: string, value: string): void; removeItem(key: string): void };

/** `storage`: gilt nur für diesen Tab (`sessionStorage`) */
export function createOrders(storage: OrderStorage | undefined, game: string): Orders {
  const key = `kabinett3d.auftrag.${game}`;
  return {
    take() {
      try {
        const text = storage?.getItem(key);
        storage?.removeItem(key);
        return (["neu", ...SLOTS] as const).find((order) => order === text);
      } catch { return undefined; }
    },
    give(order) { try { storage?.setItem(key, order); } catch { /* Dann beginnt die Seite wie ohne Auftrag */ } },
  };
}

export type Resumed = { slot: Slot; record: SaveRecord; /** an den heutigen Inhalt angepasst */ state: SavedState; /** was dabei wegfiel */ lost: string[] };
export type Start = {
  resumed?: Resumed;
  /** Der Stand ist da, lädt aber nicht. Die Welt beginnt von vorn. */ problem?: RuntimeError;
  /** Der Spieler hat seine Wahl schon vor dem Neuladen getroffen. */ chosen: boolean;
};
type Deps = {
  slots: Pick<Slots, "read">; order: Order | undefined;
  /** Inhalt für diese Spielfigur, `undefined`, wenn das Spiel gar nicht lädt */ contentOf(figure: string): ContentIndex | undefined;
};

function resume({ slots, contentOf }: Deps, slot: Slot): Omit<Start, "chosen"> {
  const read = slots.read(slot);
  if (!read) return {};
  if (!read.ok) return { problem: read.error };
  const { record } = read, content = contentOf(record.figure), fitted = content ? fitState(content, record.state) : { ok: true as const, state: record.state, lost: [] };
  return fitted.ok ? { resumed: { slot, record, state: fitted.state, lost: fitted.lost } } : { problem: fitted.error };
}

export function chooseStart(deps: Deps): Start {
  const { order } = deps, chosen = order !== undefined;
  if (order === "neu") return { chosen };
  // Ein Stand, an dem das Anpassen selbst scheitert, darf die Seite nicht festhalten.
  try { return { ...resume(deps, order ?? "auto"), chosen }; } catch (e) { return { problem: { code: "stand.unreadable", message: `Der Spielstand lässt sich nicht laden: ${String(e)}` }, chosen }; }
}

/**
 * Öffnet sich der Titel nach dem Neuladen von selbst? Wer schon gewählt hat, soll nicht noch einmal klicken. Lädt der gewählte Stand aber
 * nicht, begänne sonst ungefragt ein neues Spiel und niemand läse den Grund. Zu wählen gibt es nur bei mehreren Spielfiguren etwas.
 */
export const opensItself = ({ chosen, problem, resumed }: Start, players: number): boolean => chosen && !problem && (resumed !== undefined || players < 2);
