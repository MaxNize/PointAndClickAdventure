// Der ganze Ring hinter dem Stein und die unversehrte Brüstung davor, aus denselben Steinen und im selben Licht wie der Rest von heute: Beim
// harten Schnitt zurück bleibt jeder Pfeiler, der noch steht, genau an seiner Stelle. Was die Kamera nicht sieht, fehlt.
import type { BufferGeometry } from "three";
import { visible } from "../kit/hidden.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { type Air, lightUp, type Stuff } from "../platz-abend-krater/light.ts";
import { wall } from "../platz-abend-ring/wall.ts";
import { RAIL } from "../platz-huelle/plan.ts";
import { solidOf } from "../platz-ring/daylight.ts";
import { type Frame, Masonry } from "../platz-ring/masonry.ts";
import { EDGE, EYE, LEFT, OLD, RIGHT, VIEW, WALL } from "./plan.ts";
import { edgeAt } from "./stone.ts";

/** Stein und Dunst wie in `platz-abend-ring/index.ts` */
const LIME: Stuff = { albedo: [0.17, 0.172, 0.185] }, NEAR: Stuff = { albedo: [0.3, 0.27, 0.27] }, AIR: Air = { from: 20, thick: 0.0042, pool: () => 0 };

/** Liegt die Stelle im Bild, mit etwas Rand zum Umsehen? */
export function framed([x, y, z]: V3): boolean {
  const far = EYE[2] - z;
  return Math.abs(x - EYE[0]) < far * VIEW.wide * VIEW.more && Math.abs(y - EYE[1] - far * VIEW.lean) < far * VIEW.tall * VIEW.more;
}
/** Verdeckt der Stein die Stelle ganz? */
function covered(kit: Kit, [x, y, z]: V3): boolean {
  const k = (EYE[2] - OLD.at[2]) / (EYE[2] - z), u = (EYE[0] + (x - EYE[0]) * k - OLD.at[0]) / OLD.by, v = (EYE[1] + (y - EYE[1]) * k - OLD.at[1]) / OLD.by;
  return z < OLD.at[2] - 1 && v > -3 && v < EDGE.mid + EDGE.half[1] && edgeAt(kit, u, v) < 0.88;
}
const faces = (mid: V3, n: V3) => n[0] * (EYE[0] - mid[0]) + n[1] * (EYE[1] - mid[1]) + n[2] * (EYE[2] - mid[2]) > -0.5;

/** Lagen wie am Stück, das heute noch steht: Sockel, zwei Lagen Quader, Deckplatte */
const COURSES: readonly { y: V2; deep: number; wide: V2 }[] = [
  { y: [0, 0.16], deep: 0.5, wide: [0.75, 0.5] }, { y: [0.16, 0.42], deep: 0.41, wide: [0.42, 0.4] }, { y: [0.42, 0.655], deep: 0.41, wide: [0.45, 0.45] }, { y: [0.655, RAIL.tall], deep: 0.52, wide: [0.8, 0.4] },
];
function rail(kit: Kit, m: Masonry): void {
  const roll = kit.rng("bruestung"), f: Frame = (u, v, w) => [u, v, WALL.z + w];
  for (const { y: [low, high], deep, wide } of COURSES) for (let x: number = WALL.from; x < WALL.to; ) {
    const w = wide[0] + wide[1] * roll(), out = deep / 2 + 0.014 * (roll() - 0.5);
    m.block(f, [x + 0.004, x + w - 0.004], [low, high - 0.006], { from: -deep / 2, to: out, edge: 0.02, rub: 1, tone: 1.3 * (roll() - 0.55), dirt: 0.3 * roll() });
    x += w;
  }
}
/** `stone` wirft seinen Schatten auf beides. */
export function masonry(kit: Kit, stone: BufferGeometry, stoneKit: Kit): BufferGeometry {
  const ring = new Masonry(), front = new Masonry();
  wall(kit, ring, LEFT, "links"); wall(kit, ring, RIGHT, "rechts"); rail(kit, front);
  const all = [visible(ring.done(), (mid, n) => framed(mid) && faces(mid, n) && !covered(stoneKit, mid)), visible(front.done(), (mid, n) => framed(mid) && faces(mid, n))];
  const solid = solidOf(stone, ...all);
  return kit.merge(...all.map((g, k) => { g.userData.rough = Array.from({ length: g.attributes.position!.count }, () => 0.3); return lightUp(g, solid, kit.noise, [k ? NEAR : LIME], AIR)[0]!; }));
}
