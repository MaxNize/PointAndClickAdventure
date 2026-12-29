// Welche nahe Ansicht (`near` in cameras.json, FA-E-41) gerade gelten soll. Reine Rechnung: Bedingung, Weg und Ort der Spielfigur im Kern.
import type { GameState } from "@engine/core/runtime/state.ts";
import { placementsOf } from "@engine/core/scene/placement.ts";
import type { Point, Room } from "@engine/core/schema/index.ts";
import { evalCondition } from "@engine/core/state/conditions.ts";
import { METERS_PER_UNIT } from "../../world/roomFrame.ts";
import type { Room3D } from "../../world/schema.ts";

/** So weit (m) neben einem Laufziel aus `at` zählt ein Ziel oder Standort als dort */
export const BESIDE = 0.45;
/** So weit (m) darf die Spielfigur nach einem Klick auf den Boden vom Tisch weg sein, bevor die Kamera ihr folgt. Nach einem Fehlklick bleibt so etwa 1 s, um zurückzuklicken. */
export const AWAY = 1;
/** So genau (m) endet der Weg am Laufziel, wenn etwas angeklickt wurde. Daneben war es der Boden. */
const SAME = 0.02;

type Where = Pick<GameState, "player" | "flags" | "inventory">;
type Spots = Pick<Room, "hotspots" | "characters">;
const gap = ([ax, ay]: Point, [bx, by]: Point) => Math.hypot(ax - bx, ay - by) * METERS_PER_UNIT;

/** Laufziele der Hotspots aus `at` */
export const spotsOf = (at: readonly string[], { hotspots = {} }: Spots): Point[] => at.flatMap((h) => { const to = hotspots[h]?.walkTo; return to ? [[to.x, to.y] as Point] : []; });

/** Wurde etwas angeklickt oder nur der Boden? */
function aimed(goal: Point, def: Spots, state: Where): boolean {
  const people = placementsOf(def, state).map((c) => c.walkTo ?? c), things = Object.values(def.hotspots ?? {}).map((h) => h.walkTo);
  return [...people, ...things].some(({ x, y }) => gap([x, y], goal) < SAME);
}

/**
 * Name der nahen Ansicht. Es zählt, wohin die Spielfigur geht, sonst wo sie steht. `shown`: die Ansicht, die schon gilt. Sie bleibt, bis die
 * Figur woandershin geschickt wird oder sich nach einem Klick auf den Boden mehr als `AWAY` entfernt hat. `loaded`: Es ist noch nichts zu sehen,
 * dann gilt sie auch bis dorthin.
 */
export function nearWanted({ cameras }: Pick<Room3D, "cameras">, def: Spots, state: Where, shown?: string, loaded = false): string | undefined {
  const { x, y, path } = state.player, here: Point = [x, y], goal = path.at(-1) ?? here;
  return Object.entries(cameras).find(([name, { near }]) => {
    if (!near || !evalCondition(near.when, state)) return false;
    if (!near.at) return true;
    const spots = spotsOf(near.at, def), off = (p: Point) => Math.min(...spots.map((s) => gap(s, p)));
    if (off(goal) <= BESIDE) return true;
    return (loaded || name === shown) && off(here) <= AWAY && (path.length === 0 || !aimed(goal, def, state));
  })?.[0];
}
