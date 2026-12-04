// Was ein Rechtsklick in den Raum auslöst (FA-E-06, FA-E-18, FA-E-19, FA-E-20, FA-E-22). Eine reine Entscheidung auf dem Stand
// der Laufzeit, damit sie ohne Browser testbar ist. `useContextMenu` setzt sie um.
import { clickSkips } from "../../core/effects/cutscene/cutscene.ts";
import type { Runtime } from "../../core/runtime/runtime.ts";

/** `menu`: Kontextmenü des Ziels öffnen. `skip`: Sprechtext oder Zwischensequenz überspringen. `none`: nichts tun. */
export type RightClickAction = "menu" | "skip" | "none";

/**
 * Nach dem Spielende nichts (FA-E-22). Während eines Sprechtexts oder einer Zwischensequenz `skip` wie der Linksklick
 * (FA-E-18, FA-E-20, dieselbe Regel `clickSkips`). Solange sonst ein Skript läuft (`runtime.busy`, z. B. ein Dialog
 * wartet auf die Auswahl, FA-E-19), kein Menü: Der Kern würde die Auswahl ohnehin mit `command.busy` ablehnen.
 */
export function rightClickAction(runtime: Pick<Runtime, "state" | "busy"> | undefined): RightClickAction {
  if (!runtime || runtime.state.ended) return "none";
  if (clickSkips(runtime.state)) return "skip";
  return runtime.busy ? "none" : "menu";
}
