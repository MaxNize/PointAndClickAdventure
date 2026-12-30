// Der alte Platz, wie Vita ihn für 2,5 Sekunden vor sich sieht, raumfest in Metern. Alles ist auf eine Kamera hin gebaut: `standard` bei der
// Ankunft. Die Bühne ist nur 50 m tief, deshalb stehen Stein, Ring und Wachen verkleinert, aber so weit weg, dass die Größen im Bild stimmen.
import type { V3 } from "../kit/solid.ts";
import { type Bay, LEFT as STUMP, POSTS } from "../platz-abend-ring/plan.ts";
import { STONE } from "../platz-huelle/plan.ts";

/** Von hier sieht man die Erinnerung, halbes Blickfeld als Steigung (quer, hoch) und Neigung der Kamera nach oben */
export const EYE: V3 = [4.75, 1.35, 13.6];
export const VIEW = { wide: 0.5435, tall: 0.3057, lean: 0.0375, more: 1.1 } as const;
/** Der Stein aus Kapitel 1 im Maßstab `by`. `at` ist die Stelle, die dort auf Platzhöhe unter seiner Mitte liegt. */
export const OLD = { by: 0.325, at: [5.1, 0.3, -26] as V3 } as const;
/** Umriss des Steins ab seiner Mitte (m im alten Maß) */
export const EDGE = { half: [55, 47.5], mid: STONE.at[1] } as const;
/** Stelle auf dem alten Stein, x ab der Mitte, z wie in Kapitel 1 */
export const onStage = ([x, y, z]: V3): V3 => [OLD.at[0] + x * OLD.by, OLD.at[1] + y * OLD.by, OLD.at[2] + (z - STONE.at[2]) * OLD.by];

/** Der Ring steht ganz, drei Geschosse. Rechts sind es dieselben Pfeiler, von denen heute noch vier Joche übrig sind. */
const WHOLE: Bay["rise"] = [[99, 40]], chain = (posts: readonly (readonly [number, number])[]): Bay[] => posts.slice(1).map((to, i) => ({ from: posts[i]!, to, rise: WHOLE }));
export const RIGHT: readonly Bay[] = chain(POSTS);
export const LEFT: readonly Bay[] = chain([STUMP[0]!.to, STUMP[1]!.to, [-12.5, -28.8], [-7.8, -30]]);

/** Brüstung quer durchs Bild. Ein Stück davon steht heute noch bei x 9,5. */
export const WALL = { from: -4.6, to: 15, z: 0.6 } as const;
/** Aufgeworfene Erde am Fuß des Steins: verdeckt den Krater von heute und trägt die Wachen */
export const BANK = { z: -18.6, high: 0.3 } as const;
/** Vier Wachen auf der Erde, zwei vor dem Fuß des Steins, zwei außen vor dem Himmel in den Bögen. `GUARD`: Maßstab zum Menschen, `rests`: auf die Lanze gestützt */
export const GUARD = 0.46;
export const GUARDS: readonly { x: number; rests: boolean; side: 1 | -1 }[] = [
  { x: -10.6, rests: false, side: -1 }, { x: 0.35, rests: true, side: 1 }, { x: 10.4, rests: false, side: -1 }, { x: 20.9, rests: true, side: 1 },
];
