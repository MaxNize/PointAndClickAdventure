// Bedienung beim Brauen (FA-E-66), ohne Browser: was die Leiste zeigt und welchen Befehl ein Druck auslöst. Gewertet wird nur im Kern.
import type { Command } from "../../core/runtime/commands.ts";
import type { Runtime } from "../../core/runtime/runtime.ts";
import type { HeatTiming } from "../../core/schema/index.ts";
import type { OpenHeat } from "../../core/timing/types.ts";

type Game = Pick<Runtime, "content" | "state">;
export type Ingredient = {
  readonly item: string; readonly name: string;
  /** Schon im Kessel oder nicht in der Tasche */ readonly gone: boolean;
  /** Bewirkt gerade nichts, auch weil der Kessel noch nichts annimmt */ readonly resting: boolean;
};

/** Die Zutaten in der Reihenfolge der Knöpfe */
export function trayOf({ content, state }: Game, { tray }: HeatTiming, { ready, used }: OpenHeat): Ingredient[] {
  return tray.map(({ item }) => {
    const gone = used.includes(item) || !state.inventory.has(item);
    return { item, name: content.items.get(item)?.def.name ?? item, gone, resting: gone || !ready };
  });
}

/** Der so vielte Knopf, ab 0. Ohne Befehl, was gerade nichts bewirkt */
export function dropOf(game: Game, def: HeatTiming, index: number): Command | undefined {
  const heat = game.state.timing?.heat, to = heat && trayOf(game, def, heat)[index];
  return to && !to.resting ? { type: "drop", item: to.item } : undefined;
}

/** Eine Stufe größer oder kleiner, am Ende der Stufen und in den Listen nichts */
export function flameOf({ state: { timing } }: Pick<Game, "state">, by: 1 | -1): Command | undefined {
  const heat = timing?.phase === "play" ? timing.heat : undefined, to = heat && heat.flame + by;
  return to !== undefined && to >= 0 && to < heat!.flames ? { type: "flame", to } : undefined;
}
