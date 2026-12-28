// Menüs für Inventar-Gegenstände (FA-E-14, FA-E-15, Engine-Konzept: Eingabe und Kontextmenü). Reine Funktionen wie
// `menuFor`: Die Darstellung fragt hier, was das Inventar-Menü und die Gegenstands-Auswahl zeigen und was ein Klick mit
// einem Gegenstand „in der Hand“ bedeutet, und schickt danach Befehle. Die Einträge hängen nicht davon ab, ob es eine
// passende Aktion gibt, damit das Menü keine Lösung verrät (P-02).
import type { ContentIndex } from "../../content/load.ts";
import { findTarget, type TargetState } from "../targets.ts";
import { isHeld, isSplitter, itemName } from "./held.ts";

/** Beschriftung im Inventar-Menü (Engine-Konzept: Eingabe, Rechtsklick auf Gegenstand im Inventar). */
export const INVENTORY_LABELS = { inspect: "Ansehen", combine: "Kombinieren mit …", read: "Lesen", hold: "Benutzen mit …" } as const;
export type InventoryAction = keyof typeof INVENTORY_LABELS;

/** Eintrag im Inventar-Menü */
export type InventoryMenuEntry = { kind: "inventory"; action: InventoryAction; label: string };
export type InventoryMenu = { item: string; title: string; entries: InventoryMenuEntry[] };

/** Ein Gegenstand zur Auswahl: Gegenstands-ID und Anzeigename (ohne item.json die ID). */
export type ItemPick = { kind: "pick"; item: string; label: string };

/**
 * Alle Gegenstände im Inventar in der Reihenfolge, in der sie hineinkamen (FA-G-10), für „Benutzen“ am Ziel. Mit `except`
 * die Partner zum Kombinieren: ohne `except` selbst und ohne Splitter (FA-G-16).
 */
export function itemPicks(content: ContentIndex, state: Pick<TargetState, "inventory">, except?: string): ItemPick[] {
  return [...state.inventory]
    .filter(([item, count]) => count > 0 && (except === undefined || (item !== except && !isSplitter(content, item))))
    .map(([item]) => ({ kind: "pick", item, label: itemName(content, item) }));
}

/**
 * Menü eines Inventar-Gegenstands: „Ansehen“ (`inspect`), „Lesen“ bei einem Buch (`read`, FA-E-78), „Kombinieren mit …“, sobald ein anderer Gegenstand im
 * Inventar liegt (`combine`, nie beim Splitter), und „Benutzen mit …“ (Gegenstand in die Hand, der nächste Klick auf ein Ziel schickt
 * `useItem`). `undefined`, wenn der Gegenstand nicht im Inventar liegt.
 */
export function inventoryMenu(content: ContentIndex, state: Pick<TargetState, "inventory">, item: string): InventoryMenu | undefined {
  if (!isHeld(state, item)) return undefined;
  const others = !isSplitter(content, item) && itemPicks(content, state, item).length > 0;
  const readable = content.items.get(item)?.def.book !== undefined;
  const actions: InventoryAction[] = ["inspect", ...(readable ? ["read" as const] : []), ...(others ? ["combine" as const] : []), "hold"];
  return { item, title: itemName(content, item), entries: actions.map((action) => ({ kind: "inventory", action, label: INVENTORY_LABELS[action] })) };
}

/**
 * Befehl für einen Linksklick, während `held` in der Hand ist: auf ein sichtbares Interaktionsziel `useItem`, sonst
 * `undefined` (Klick ins Leere bricht ab, die Figur läuft nicht).
 */
export function heldClickCommand(content: ContentIndex, state: TargetState, held: string, id: string | undefined) {
  if (id === undefined || !findTarget(content, state, id)) return undefined;
  return { type: "useItem", item: held, target: id } as const;
}
