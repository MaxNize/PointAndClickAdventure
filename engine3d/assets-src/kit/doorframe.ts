// Was die Türen des Lehrgangs gemeinsam haben: Futter, Schwelle, Griffspuren und der Schritt auf die Rückseite des Blatts.
// Maße und Angeln stehen in `doorway.ts`. Kein Teil von `kit`, wird direkt eingebunden.
import type { BufferGeometry, Mesh } from "three";
import type { MaterialName } from "../../src/materials/names.ts";
import { fromHall, LEAF, near, own } from "./doorway.ts";
import { walnut } from "./joinery.ts";
import type { V2, V3 } from "./solid.ts";
import type { Goods } from "./stores.ts";
import type { Kit } from "./types.ts";

export type Opening = { /** halbe Breite des Türlochs */ half: number; high: number; /** wie weit das Futter in die Wand reicht */ deep: number };

/** Futter mit Falzleiste hinter dem Blatt */
export function framed(kit: Kit, { half, high, deep }: Opening, tone = 0.1): BufferGeometry[] {
  const stop = LEAF.back - 0.036, at = (g: BufferGeometry, p: V3) => kit.place(g, { at: p });
  const sides = [-1, 1].flatMap((s) => [
    at(kit.refine(kit.board(0.022, high, deep, { bevel: 0.003 }), 0.3), [s * (half - 0.004), high / 2, 0.01 - deep / 2]),
    at(kit.refine(kit.board(0.04, high - 0.02, 0.06, { bevel: 0.006 }), 0.3), [s * (half - 0.034), high / 2 - 0.01, stop]),
  ]);
  const top = [at(kit.board(2 * half, 0.022, deep, { bevel: 0.003 }), [0, high - 0.004, 0.01 - deep / 2]), at(kit.board(2 * half - 0.04, 0.04, 0.06, { bevel: 0.006 }), [0, high - 0.034, stop])];
  return [...sides, ...top].map((g) => walnut(kit, g, tone));
}

/** Steinschwelle, in der Mitte ausgetreten. `putz`, nicht `stein`: Dessen helle Adern glühen im warmen Licht. */
export function doorstep(kit: Kit, { half, deep }: Opening, worn = 0.01): BufferGeometry {
  const slab = kit.refine(kit.board(2 * half - 0.03, 0.03, deep + 0.02, { bevel: 0.006 }), 0.14);
  const g = kit.place(kit.deform(slab, (p) => { if (p.y > 0) p.y -= worn * Math.exp(-((p.x / 0.28) ** 2)); }), { at: [0, -0.003, 0.015 - deep / 2] });
  kit.paint(g, { tone: -0.65, dirt: 0.5 });
  return own(kit.paint(g, { tone: 0.1, wear: 0.4, where: ([x, y]) => (y > 0 ? Math.exp(-((x / 0.3) ** 2)) : 0) }));
}

/** Holz eines Blatts: Fasern, blanke Stelle um den Griff, unten dunkel von Stiefeln */
export function handled(kit: Kit, g: BufferGeometry, tone: number, grip: V2, scuffed = 0.5): BufferGeometry {
  kit.paintWear(kit.paint(g, { tone }), { amount: 0.5, dirt: scuffed, radius: 0.014 });
  kit.paint(g, { wear: 0.4, where: ([x, y, z]) => 0.35 + 0.75 * kit.noise(x * 6 + z * 20, y * 2.2, 4) });
  kit.paint(g, { tone: tone + 0.45, wear: 0.65, where: ([x, y]) => Math.max(0, 1 - Math.hypot(x - grip[0], (y - grip[1]) * 0.6) / 0.22) });
  return own(kit.paint(g, { tone: -0.35, dirt: scuffed, where: ([x, y]) => near(y, 0.03, 0.32) * (0.4 + 0.8 * kit.noise(x * 9, y * 14, 7)) }));
}

/** Baut etwas für beide Seiten des Blatts. `side` spiegelt eine Lage der Vorderseite, damit der Griff hinten an derselben Kante sitzt. */
export function bothFaces(kit: Kit, build: (side: (x: number) => number, front: boolean) => BufferGeometry[]): BufferGeometry[] {
  const put = (g: BufferGeometry, front: boolean): BufferGeometry => {
    const o = kit.place(g, front ? { at: [0, 0, LEAF.front] } : { at: [0, 0, LEAF.back], rotate: [0, 180, 0] });
    return g.userData.painted ? own(o) : o;
  };
  return [...build((x) => x, true).map((g) => put(g, true)), ...build((x) => -x, false).map((g) => put(g, false))];
}

const WOODEN: readonly MaterialName[] = ["holz", "holz-dunkel", "dielen", "putz", "samt", "stoff"];
/** Je Material ein Mesh. Holz, Stein und Stoff sind schon von Hand gemalt, Metall bekommt seine blanken Kanten vom Kit. */
export const meshes = (kit: Kit, goods: Goods): Mesh[] =>
  (Object.entries(goods) as [MaterialName, BufferGeometry[]][]).filter(([, list]) => list.length > 0).map(([name, list]) => { const g = kit.merge(list); return kit.mesh(WOODEN.includes(name) ? own(g) : g, name); });
/** Dieselbe Ware auf der Rückseite der Wand */
export const behind = (kit: Kit, goods: Goods): Goods => Object.fromEntries((Object.entries(goods) as [MaterialName, BufferGeometry[]][]).map(([name, list]) => [name, list.map((g) => fromHall(kit, g))]));
