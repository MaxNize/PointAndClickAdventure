// Was ein Klick in den Raum oder ins Inventar auslöst (FA-E-06, FA-E-14, FA-E-15, FA-E-18, FA-E-19, FA-E-20, FA-E-22).
// Reine Entscheidungen auf dem Stand der Laufzeit, damit sie ohne Browser testbar sind. Eine Skip-Regel für alle
// Klicks: `clickSkips` (Sprechtext oder Zwischensequenz). `useContextMenu` setzt den Rechtsklick um, `useItemActions`
// den Rechtsklick ins Inventar (`inventoryRightClick`), `bindRoom` und `useHeldItem` den Linksklick (`leftClickAction`).
import { clickSkips } from "../../core/effects/cutscene/cutscene.ts";
import { inventoryMenu, type InventoryMenu } from "../../core/interaction/items/itemMenu.ts";
import type { Runtime } from "../../core/runtime/runtime.ts";

/** `menu`: Kontextmenü des Ziels öffnen. `skip`: Sprechtext oder Zwischensequenz überspringen. `none`: nichts tun. */
export type RightClickAction = "menu" | "skip" | "none";

/**
 * Nach dem Spielende nichts (FA-E-22). Während eines Sprechtexts oder einer Zwischensequenz `skip` wie der Linksklick
 * (FA-E-18, FA-E-20, dieselbe Regel `clickSkips`). Solange sonst ein Skript läuft (`runtime.busy`, z. B. ein Dialog
 * wartet auf die Auswahl, FA-E-19), kein Menü: Der Kern würde die Auswahl ohnehin mit `command.busy` ablehnen.
 */
/** `command`: Befehl aus dem Klick (walkTo, exit, useItem …). `skip`: überspringen. `none`: nichts tun. */
export type LeftClickAction = "command" | "skip" | "none";

/**
 * Linksklick in den Raum: nach dem Spielende nichts (FA-E-22), während eines Sprechtexts oder einer Zwischensequenz
 * `skip` (FA-E-18, FA-E-20), auch mit einem Gegenstand in der Hand. Sonst ein Befehl, den der Kern während eines
 * anderen Skripts mit `command.busy` ablehnt.
 */
export function leftClickAction(runtime: Pick<Runtime, "state"> | undefined): LeftClickAction {
  if (!runtime || runtime.state.ended) return "none";
  return clickSkips(runtime.state) ? "skip" : "command";
}

export function rightClickAction(runtime: Pick<Runtime, "state" | "busy"> | undefined): RightClickAction {
  if (!runtime || runtime.state.ended) return "none";
  if (clickSkips(runtime.state)) return "skip";
  return runtime.busy ? "none" : "menu";
}

/**
 * Rechtsklick auf den Inventar-Eintrag `item`: dieselbe Regel wie im Raum, also auch `skip` in einer Zwischensequenz. Nur bei `menu` gibt es das Inventar-Menü,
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
