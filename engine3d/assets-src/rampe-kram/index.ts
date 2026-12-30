// Kleinteile am Ausgang: Fass, Fässchen und Bohlen an der linken Wand, Eimer unter der Fackel, Hakenleiste mit Seilen darüber, ein
// Flaschenzug am Unterzug. Raumfest wie die Hülle. Der begehbare Streifen (x 0,8 bis 6,3, z 1,1 bis 4,4) bleibt bis über Kopfhöhe frei,
// die rechte Wand auch: Dorthin fällt der Schatten der Wache.
import type { BufferGeometry } from "three";
import { cast } from "../kit/fittings.ts";
import { defineAsset } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";
import { cord } from "../kit/trimmings.ts";
import type { Kit } from "../kit/types.ts";
import { BENCH, ROOM } from "../rampe-huelle/plan.ts";
import { tub } from "./tub.ts";

const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
type Goods = { wood: BufferGeometry[]; dark: BufferGeometry[]; iron: BufferGeometry[]; rope: BufferGeometry[] };
const rope = (kit: Kit, path: readonly V3[], radius = 0.009): BufferGeometry => own(kit.paint(cord(path, { radius, lay: 13, steps: 4 }), { tone: -0.15, dirt: 0.35 }));

/** Aufgeschossenes Seil an einem Haken: Schlingen wie ein Tropfen, oben eng, mit drei festen Schlägen gebunden. Das Ende hängt frei. */
function coil(kit: Kit, [x, y, z]: V3, long: number, turns: number, seed: string): BufferGeometry[] {
  const roll = kit.rng(seed), path: V3[] = [], n = 12, wide = (t: number) => long * 0.24 * Math.sin(Math.PI * Math.min(1, t) ** 1.35) + 0.012;
  for (let i = 0; i <= turns * n; i++) { const a = (i / n) * 2 * Math.PI, lap = Math.floor(i / n), down = 0.5 - 0.5 * Math.cos(a), drop = long * (0.93 + 0.035 * ((lap * 2) % 3)); path.push([x + Math.sign(Math.sin(a)) * wide(down) * (0.86 + 0.09 * (lap % 3)) * (Math.abs(Math.sin(a)) > 0.01 ? 1 : 0) + 0.006 * (roll() - 0.5), y - drop * down, z + 0.011 * ((lap * 2) % 5) - 0.012 + 0.005 * roll()]); }
  const at = 0.3, r = wide(at) + 0.012, neck = Array.from({ length: 27 }, (_, i): V3 => { const a = (i / 8) * 2 * Math.PI; return [x + Math.sin(a) * r, y - long * at - 0.0185 * (i / 8), z + 0.012 + Math.cos(a) * 0.036]; });
  return [rope(kit, path), rope(kit, [...neck, [x + r * 0.7, y - long * 0.55, z + 0.05], [x + r * 0.5, y - long * 0.9, z + 0.052], [x + r * 0.62, y - long * 1.12, z + 0.045]])];
}
/** Hakenleiste rechts der Fackel: ein langes Seil, ein leerer Haken, ein kurzes Seil und eine Handkralle für Ballen */
function rail(kit: Kit): Goods {
  const y = 2.02, z = 0.045, xs = [1.62, 1.9, 2.16, 2.42], hook = (x: number) => own(cast(kit.tube([[x, y + 0.02, z + 0.01], [x, y - 0.03, z + 0.02], [x, y - 0.05, z + 0.05], [x, y - 0.03, z + 0.075], [x, y + 0.005, z + 0.08]], 0.0065, { bend: 0.012, bendSegments: 2, radial: 6 }), { wear: 0.6 }));
  const claw = kit.tube([[2.42, y - 0.02, z + 0.05], [2.42, y - 0.24, z + 0.045], [2.445, y - 0.31, z + 0.045], [2.5, y - 0.33, z + 0.045], [2.535, y - 0.29, z + 0.045]], 0.007, { bend: 0.03, bendSegments: 3, radial: 6 }), grip = kit.place(kit.board(0.12, 0.028, 0.028, { bevel: 0.007, segments: 1 }), { at: [2.42, y - 0.045, z + 0.05] });
  return { wood: [own(kit.paint(kit.place(kit.board(1.05, 0.1, 0.028, { bevel: 0.005, segments: 1 }), { at: [2.02, y, z - 0.004], rotate: [0, 0, 0.8] }), { tone: -0.35, wear: 0.4, dirt: 0.3 })), own(kit.paint(grip, { tone: 0, wear: 0.7 }))], dark: [], iron: [...xs.map(hook), own(cast(claw, { wear: 0.7 }))], rope: [...coil(kit, [1.62, y - 0.03, z + 0.055], 0.62, 5, "seil-1"), ...coil(kit, [2.16, y - 0.03, z + 0.055], 0.36, 3, "seil-2")] };
}
/** Bohlen, an die linke Wand gelehnt, dazu eine kurze, die schon gerutscht ist */
function planks(kit: Kit): Goods {
  const roll = kit.rng("bohlen"), lean = (z: number, long: number, foot: number, slip = 0) => { const deg = (Math.asin((foot - 0.05) / long) * 180) / Math.PI; return own(kit.paint(kit.place(kit.board(0.035, long, 0.19 + 0.05 * roll(), { bevel: 0.005, segments: 1 }), { at: [foot / 2 + 0.045, (Math.cos((deg * Math.PI) / 180) * long) / 2, z], rotate: [slip, 0, deg] }), { tone: -0.5 + 0.6 * roll(), dirt: 0.35, wear: 0.35 })); };
  return { wood: [lean(1.1, 2.35, 0.34, 1), lean(1.33, 2.5, 0.42, -1.5), lean(1.55, 2.1, 0.36, 2), lean(1.44, 1.55, 0.58, -4)], dark: [], iron: [], rope: [] };
}
/** Großes Fass mit Deckel, davor ein Fässchen. Auf der Bank unter der Fackel steht der Löscheimer. */
function tubs(kit: Kit): Goods {
  const big = tub(kit, { r: [0.25, 0.315, 0.255], h: 0.82, staves: 17, seed: "fass", hoops: [0.06, 0.22, 0.6, 0.76], inner: 0.03 }), small = tub(kit, { r: [0.15, 0.185, 0.15], h: 0.46, staves: 13, seed: "faesschen", hoops: [0.05, 0.14, 0.32, 0.41], inner: 0.02, tone: -0.2 }), pail = tub(kit, { r: [0.115, 0.136, 0.155], h: 0.27, staves: 13, seed: "eimer", hoops: [0.04, 0.2], inner: 0.16, tone: -0.1 });
  const at = { big: { at: [0.37, 0, 2.12] as V3, rotate: [0, 30, 0] as V3 }, small: { at: [0.3, 0, 2.72] as V3, rotate: [0, 70, 0] as V3 }, pail: { at: [0.62, BENCH.high, 0.52] as V3, rotate: [0, 35, 0] as V3 } }, put = (list: BufferGeometry[], where: { at: V3; rotate: V3 }) => list.map((g) => own(kit.place(g, where)));
  const bar = own(kit.paint(kit.place(kit.board(0.42, 0.022, 0.07, { bevel: 0.004, segments: 1 }), { at: [0.37, 0.806, 2.12], rotate: [0, 52, 0] }), { tone: -0.3, dirt: 0.3 }));
  const handle = own(cast(kit.tube(Array.from({ length: 11 }, (_, i): V3 => { const a = (i / 10) * Math.PI; return [Math.cos(a) * 0.158, 0.25 + Math.sin(a) * 0.03, Math.sin(a) * 0.155]; }), 0.0045, { radial: 5 }), { wear: 0.6 }));
  return { wood: [...put(small.wood, at.small), ...put(pail.wood, at.pail)], dark: [...put(big.wood, at.big), bar], iron: [...put(big.iron, at.big), ...put(small.iron, at.small), ...put([...pail.iron, handle], at.pail)], rope: [] };
}
/** Umlenkrolle am Unterzug bei z 2,6: Eine Schlinge um den Balken hält den Kloben, über die Rolle läuft ein Seil mit Lasthaken. Alles über 2,1 m. */
function hoist(kit: Kit): Goods {
  const x = 3.15, z = 2.6, beam = ROOM.h - 0.55, y = beam - 0.21, half = 0.13, R = 0.062, turn = (g: BufferGeometry): BufferGeometry => own(kit.place(g, { at: [x, y, z], rotate: [0, 24, 0] }));
  const sling: V3[] = [[0, beam + 0.25, half + 0.012], [0, beam, half + 0.012], [0, beam - 0.03, half * 0.7], [0, y + 0.1, 0.012], [0, y + 0.1, -0.012], [0, beam - 0.03, -half * 0.7], [0, beam, -half - 0.012], [0, beam + 0.25, -half - 0.012]].map(([a, b, c]): V3 => [x + a!, b!, z + c!]);
  const cheeks = [-0.036, 0.036].map((dz) => turn(kit.paint(kit.place(kit.extrude(kit.roundCorners([[-0.05, -0.1], [0.05, -0.1], [0.078, 0], [0.045, 0.12], [-0.045, 0.12], [-0.078, 0]], 0.02), { depth: 0.02, bevel: 0.004, segments: 1 }), { at: [0, 0, dz - 0.01] }), { tone: 0.1, wear: 0.6, dirt: 0.3 })));
  const wheel = turn(cast(kit.place(kit.lathe([[0, -0.02], [R, -0.02], [R - 0.012, 0], [R, 0.02], [0, 0.02]], { segments: 16, bevel: 0 }), { rotate: [90, 0, 0] }), { wear: 0.6 })), pin = turn(cast(kit.place(kit.lathe([[0, -0.056], [0.014, -0.056], [0.014, 0.056], [0, 0.056]], { segments: 8, bevel: 0 }), { rotate: [90, 0, 0] }), { wear: 0.6 }));
  const hook = turn(cast(kit.tube([[-R, -0.27, 0], [-R, -0.33, 0], [-R + 0.045, -0.36, 0], [-R + 0.05, -0.42, 0], [-R, -0.455, 0], [-R - 0.05, -0.425, 0], [-R - 0.055, -0.385, 0]], 0.011, { bend: 0.03, bendSegments: 3, radial: 7 }), { wear: 0.7 }));
  const over = Array.from({ length: 7 }, (_, i): V3 => { const a = Math.PI - (i / 6) * Math.PI; return [Math.cos(a) * R, Math.sin(a) * R, 0]; }), eye = Array.from({ length: 9 }, (_, i): V3 => { const a = (i / 8) * 2 * Math.PI; return [-R + Math.sin(a) * 0.02, -0.255 - Math.cos(a) * 0.022, 0.004]; });
  return { wood: cheeks, dark: [], iron: [wheel, pin, hook], rope: [rope(kit, sling, 0.011), turn(rope(kit, [...eye, [-R, -0.2, 0], ...over, [R, -0.15, 0], [R + 0.01, -0.34, 0.01], [R + 0.004, -0.47, 0]], 0.01))] };
}

export default defineAsset({
  id: "rampe-kram",
  budget: { triangles: 24000, size: [3.2, 3, 2.9], tolerance: 0.4 },
  build(kit) {
    kit.ambient({ distance: 0.25, growth: 0.05, detail: 0.15 });
    const goods = [rail(kit), planks(kit), tubs(kit), hoist(kit)], all = (key: keyof Goods) => kit.merge(goods.flatMap((g) => g[key]));
    return kit.group(kit.mesh(all("wood"), "holz"), kit.mesh(all("dark"), "holz-dunkel"), kit.mesh(all("iron"), "nietenstahl"), kit.mesh(all("rope"), "papier"));
  },
});
