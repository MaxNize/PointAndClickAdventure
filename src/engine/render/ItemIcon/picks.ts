// Gegenstands-Auswahl für die Menüs (FA-E-14, FA-E-15): die Einträge aus dem Kern (`itemPicks`) mit dem icon.svg aus
// dem aktuellen Inhalt.
import { itemPicks, type ItemPick } from "../../core/interaction/items/itemMenu.ts";
import type { Runtime } from "../../core/runtime/runtime.ts";

/** Auswahl-Eintrag mit Icon. Ohne icon.svg fehlt `iconSvg`. */
export type IconPick = ItemPick & { iconSvg?: string | undefined };

/** Alle Gegenstände im Inventar außer `except`, in Inventar-Reihenfolge. */
export function iconPicks(runtime: Pick<Runtime, "content" | "state">, except?: string): IconPick[] {
  return itemPicks(runtime.content, runtime.state, except).map((p) => ({ ...p, iconSvg: runtime.content.items.get(p.item)?.iconSvg }));
}
