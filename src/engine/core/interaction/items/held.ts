// Gegenstände im Inventar für die Befehle `useItem`, `combine` und `inspect` (FA-E-14, FA-E-15, Engine-Konzept:
// Befehle und Ereignisse). Ein Befehl mit einem Gegenstand, der nicht im Inventar ist, ändert nichts. Gegenstände ohne
// item.json, die trotzdem im Inventar liegen (meldet der Validator als `content.ref-missing`), bleiben benutzbar und
// bekommen die Standardtexte, wie in der Inventar-Anzeige und bei „Ansehen“ im Kontextmenü (FA-E-06).
import type { ContentIndex } from "../../content/load.ts";
import type { RuntimeError } from "../../runtime/events.ts";
import type { Effect } from "../../schema/index.ts";
import type { TargetState } from "../targets.ts";

export type ItemCommandResult = { ok: true } | { ok: false; error: RuntimeError };

export const fail = (code: string, message: string): ItemCommandResult => ({ ok: false, error: { code, message } });

/** Anzeigename aus item.json, ohne item.json die ID. */
export const itemName = (content: ContentIndex, item: string) => content.items.get(item)?.def.name ?? item;

/** Splitter stehen in einer eigenen Anzeige statt im Inventar und lassen sich nicht kombinieren (FA-G-16). */
export const isSplitter = (content: ContentIndex, item: string) => content.items.get(item)?.def.type === "splitter";

/** true, wenn mindestens ein Exemplar im Inventar liegt. */
export const isHeld = (state: Pick<TargetState, "inventory">, item: string) => (state.inventory.get(item) ?? 0) > 0;

/**
 * Fehler, wenn `item` nicht im Inventar liegt: `item.unknown`, wenn es den Gegenstand gar nicht gibt (kein item.json,
 * z. B. ein Tippfehler im Lösungsweg), sonst `item.not-in-inventory`. Liegt er im Inventar: `undefined`.
 */
export function heldError(content: ContentIndex, state: Pick<TargetState, "inventory">, item: string): ItemCommandResult | undefined {
  if (isHeld(state, item)) return undefined;
  if (!content.items.has(item)) return fail("item.unknown", `Gegenstand „${item}“ gibt es nicht`);
  return fail("item.not-in-inventory", `Gegenstand „${item}“ ist nicht im Inventar`);
}

/** Standardtext aus game.json als Sprechtext der Spielfigur oder von `speaker`. Ohne game.json: nichts. */
export function defaultSay(text: string | undefined, speaker?: string): Effect[] {
  if (text === undefined) return [];
  return [speaker === undefined ? { type: "say", text } : { type: "say", text, speaker }];
}
