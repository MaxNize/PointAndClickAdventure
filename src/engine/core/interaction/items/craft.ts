// Befehl `craft(recipe)` (FA-G-01, FA-G-06, Asset-Vertrag: Rezept). Stellt den Gegenstand eines freigeschalteten Rezepts
// her, überall und beliebig oft, ohne etwas zu verbrauchen. Er rührt die Spielfigur nicht an: Sie läuft weiter, und eine
// vorgemerkte Aktion bleibt (`KEEPS_APPROACH` in runtime/commands.ts).
import { isCraftable, isUnlocked } from "../../recipes/recipe.ts";
import type { EngineEvents, EventBus } from "../../runtime/events.ts";
import type { ItemCommandContext } from "./combine.ts";
import { fail, type ItemCommandResult } from "./held.ts";

export type CraftContext = ItemCommandContext & { events: EventBus<EngineEvents> };

/**
 * Legt das Ergebnis ins Inventar und meldet danach `crafted`. Unbekanntes oder nicht herstellbares Rezept:
 * `recipe.unknown`, Meilenstein nicht erreicht: `recipe.locked`. In beiden Fällen bleibt der Zustand.
 */
export function craft(ctx: CraftContext, cmd: { recipe: string }): ItemCommandResult {
  const recipe = ctx.content.recipes.get(cmd.recipe)?.def;
  if (!recipe || !isCraftable(ctx.content, recipe)) return fail("recipe.unknown", `Rezept „${cmd.recipe}“ gibt es nicht oder es ist nicht herstellbar`);
  if (!isUnlocked(ctx.state, recipe)) return fail("recipe.locked", `Rezept „${cmd.recipe}“ ist noch nicht freigeschaltet`);
  ctx.runEffects([{ type: "addItem", item: recipe.result }]);
  ctx.events.emit("crafted", { recipe: recipe.id, item: recipe.result });
  return { ok: true };
}
