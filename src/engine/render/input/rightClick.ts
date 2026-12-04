// Was ein Rechtsklick in den Raum auslöst (FA-E-06, FA-E-18, FA-E-19, FA-E-22). Eine reine Entscheidung auf dem Stand
// der Laufzeit, damit sie ohne Browser testbar ist. `useContextMenu` setzt sie um, für Inventar-Einträge
// `useItemActions` über `inventoryRightClick` (FA-E-14, FA-E-15).
import { inventoryMenu, type InventoryMenu } from "../../core/interaction/items/itemMenu.ts";
import type { Runtime } from "../../core/runtime/runtime.ts";

/** `menu`: Kontextmenü des Ziels öffnen. `skip`: laufenden Sprechtext überspringen. `none`: nichts tun. */
export type RightClickAction = "menu" | "skip" | "none";

/**
 * Nach dem Spielende nichts (FA-E-22). Während eines Sprechtexts `skip` wie der Linksklick (FA-E-18). Solange sonst
 * ein Skript läuft (`runtime.busy`, z. B. ein Dialog wartet auf die Auswahl, FA-E-19), kein Menü: Der Kern würde die
 * Auswahl ohnehin mit `command.busy` ablehnen.
 */
export function rightClickAction(runtime: Pick<Runtime, "state" | "busy"> | undefined): RightClickAction {
  if (!runtime || runtime.state.ended) return "none";
  if (runtime.state.speech) return "skip";
  return runtime.busy ? "none" : "menu";
}

/**
 * Rechtsklick auf den Inventar-Eintrag `item`: dieselbe Regel wie im Raum. Nur bei `menu` gibt es das Inventar-Menü,
 * und nur, wenn der Gegenstand im Inventar liegt.
 */
export function inventoryRightClick(
  runtime: Pick<Runtime, "state" | "busy" | "content"> | undefined,
  item: string,
): { action: RightClickAction; menu?: InventoryMenu | undefined } {
  const action = rightClickAction(runtime);
  if (action !== "menu" || !runtime) return { action };
  return { action, menu: inventoryMenu(runtime.content, runtime.state, item) };
}
