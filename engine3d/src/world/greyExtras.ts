// Nur für Tests: Beigaben eines Kapitels, die im Raum noch als Graukasten zu sehen sind oder deren Klickkörper nicht zum Kasten passt.
import { existsSync } from "node:fs";
import type { Condition } from "../../../src/engine/core/schema/index.ts";
import { evalCondition, initialState, subConditions } from "../../../src/engine/core/state/conditions.ts";
import type { AssetDef } from "../../assets-src/kit/index.ts";
import { shell } from "../../assets-src/professorenzimmer-huelle/box.ts";
import type { loadGame } from "./loadGame.ts";
import type { AssetPlacement } from "./schema.ts";

type Loaded = ReturnType<typeof loadGame>;
const source = (id: string) => new URL(`../../assets-src/${id}/index.ts`, import.meta.url);
export const hasModel = (id: string) => existsSync(source(id));
const flagsOf = (cond: Condition): string[] => ("flag" in cond ? [cond.flag] : subConditions(cond).flatMap(flagsOf));

/** Unsichtbar bei jeder Mischung der Merker, die seine Bedingung liest. So stehen reine Klickkörper im Raum. */
function neverShown({ content }: Loaded, room: string, part: string): boolean {
  const cond = content.rooms.get(room)!.def.parts?.[part]?.visibleIf;
  if (cond === undefined) return false;
  const flags = [...new Set(flagsOf(cond))], mixes = Array.from({ length: 2 ** flags.length }, (_, n) => new Set(flags.filter((_, i) => n & (2 ** i))));
  return mixes.every((mix) => !evalCondition(cond, { ...initialState(), flags: mix }));
}

/** Dinge aus Beigaben eines Raums, sortiert, für die es nur einen sichtbaren Graukasten gibt */
export function greyExtras(game: Loaded, room: string): string[] {
  const things = game.worlds.get(room)!.assets.filter(({ grey }) => grey?.some(({ part }) => part !== undefined));
  if (!things.length) throw new Error(`Raum „${room}“: keine Beigaben gefunden`);
  return things.filter(({ id, grey }) => !hasModel(id) && !grey!.every(({ part }) => part !== undefined && neverShown(game, room, part))).map(({ id }) => id).sort();
}

/**
 * Klickkörper eines Modells, die ihren Graukasten nicht decken oder um mehr als 8 cm überragen. Andere Tests rechnen mit den Kästen.
 * Ein Klickziel hat genau einen Körper: Teilen sich mehrere Kästen ein Ziel, zählt ihr gemeinsamer Umriss.
 */
export async function looseBodies(things: readonly AssetPlacement[]): Promise<string[]> {
  const found: string[] = [];
  for (const { id, grey } of things) for (const target of new Set(grey!.flatMap(({ hotspot }) => hotspot ?? []))) {
    const { default: def } = (await import(source(id).href)) as { default: AssetDef }, body = shell(def, `hotspot:${target}`), boxes = grey!.filter(({ hotspot }) => hotspot === target);
    for (const k of [0, 1, 2] as const) {
      const low = Math.min(...boxes.map(({ box, at }) => at[k] - box[k] / 2)) - body.min[k], high = body.max[k] - Math.max(...boxes.map(({ box, at }) => at[k] + box[k] / 2));
      if (low < -1e-6 || high < -1e-6 || low + high > 0.08 + 1e-6) found.push(`${id}, Achse ${k}: ${low.toFixed(3)} und ${high.toFixed(3)} m`);
    }
  }
  return found;
}
