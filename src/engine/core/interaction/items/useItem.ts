// Befehl `useItem(item, target)` (FA-E-14, Engine-Konzept: Befehle und Ereignisse, Asset-Vertrag: Aktionen). Ein
// Inventar-Gegenstand wird auf ein Interaktionsziel angewendet, bei Figuren gegeben. Die Spielfigur läuft wie bei
// `interact` zum `walkTo`-Punkt des Ziels (approach.ts), danach laufen die Effekte des Einsatzorts: `useItem` am Hotspot,
// `give` an der Figur. Ohne Eintrag kommt der Standardtext `defaults.useItem` bzw. `defaults.give` aus game.json.
// Ob der Gegenstand verbraucht wird, bestimmen allein die Effekte (`removeItem`).
import type { ContentIndex } from "../../content/load.ts";
import type { Effect } from "../../schema/index.ts";
import type { InteractContext } from "../interact.ts";
import { findTarget, type InteractionTarget } from "../targets.ts";
import { defaultSay, fail, heldError, type ItemCommandResult } from "./held.ts";

/**
 * Effekte, wenn `item` auf `target` angewendet wird: der Eintrag des Einsatzorts oder der Standardtext. `defaults.give`
 * spricht die Figur selbst, sie nimmt den Gegenstand nicht an (Asset-Vertrag: Spiel). `defaults.useItem` spricht die
 * Spielfigur. Platzierte Gegenstände haben keine Einsatzorte und bekommen immer `defaults.useItem`.
 */
export function useItemEffects(content: ContentIndex, target: InteractionTarget, item: string): readonly Effect[] {
  const own = target.itemEffects?.[item];
  if (own) return own;
  const defaults = content.game?.defaults;
  if (target.kind === "character") return defaultSay(defaults?.give, target.id);
  return defaultSay(defaults?.useItem);
}

/**
 * Prüft Gegenstand und Ziel, lässt die Spielfigur hinlaufen und merkt die Effekte vor. Gegenstand nicht im Inventar:
 * `item.not-in-inventory` (unbekannt: `item.unknown`). Unbekanntes oder unsichtbares Ziel: `command.target-unknown`.
 * In allen Fällen bleibt der Zustand, die Figur läuft nicht los.
 */
export function applyItem(ctx: InteractContext, cmd: { item: string; target: string }): ItemCommandResult {
  const notHeld = heldError(ctx.content, ctx.state, cmd.item);
  if (notHeld) return notHeld;
  const target = findTarget(ctx.content, ctx.state, cmd.target);
  if (!target) return fail("command.target-unknown", `Interaktionsziel „${cmd.target}“ gibt es in „${ctx.state.room}“ nicht oder es ist nicht sichtbar`);
  const effects = useItemEffects(ctx.content, target, cmd.item);
  const { x, y } = target.walkTo;
  return ctx.approach.start({ to: [x, y], facing: target.facing }, () => ctx.runEffects(effects));
}
