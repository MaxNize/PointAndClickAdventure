// Suppenwagen: Eisengestell auf vier Rollen, zwei Emailletabletts, oben der Topf mit Kelle und vier Schalen. Steht nur am Tag da.
// Ursprung: Mitte am Boden, geschoben wird er an der Stange bei +Z.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";
import { type Goods, put, shelve, stack } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { bowlLine, broth, chips, enamel, folded, own, pale, spoon, vessel } from "../krankenfluegel-schreibtisch/things.ts";

const W = 0.46, D = 0.7, X = W / 2 - 0.02, Z = D / 2 - 0.02, SHELF = [0.28, 0.72] as const;

function wheel(kit: Kit, x: number, z: number, turn: number): BufferGeometry[] {
  const at = (g: BufferGeometry) => kit.place(kit.place(g, { rotate: [0, turn, 0] }), { at: [x, 0, z] }), r = 0.045;
  const tyre = kit.place(kit.lathe([[0.012, -0.009], [r - 0.012, -0.007], [r - 0.01, -0.012], [r - 0.002, -0.011], [r, -0.006], [r, 0.006], [r - 0.002, 0.011], [r - 0.01, 0.012], [r - 0.012, 0.007], [0.012, 0.009]], { segments: 24, bevel: 0, crease: 35 }), { at: [0, r, 0.012], rotate: [0, 0, 90] });
  const fork = [-1, 1].map((s) => kit.tube([[s * 0.017, r, 0.012], [s * 0.017, r * 1.6, 0.008], [s * 0.008, r * 2.25, 0]], 0.0042, { radial: 6 })), pin = kit.tube([[-0.021, r, 0.012], [0.021, r, 0.012]], 0.0055, { radial: 8 });
  return [own(kit.paint(at(tyre), { tone: -0.85, dirt: 0 })), ...[...fork, pin].map((g) => enamel(kit, at(g)))];
}
function frame(kit: Kit): BufferGeometry[] {
  const tube = (points: V3[], r = 0.0095) => kit.tube(points, r, { radial: 9, bend: 0.045, bendSegments: 4 }), out: BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    out.push(tube([[s * X, 0.1, -Z], [s * X, 0.86, -Z]]), kit.place(kit.lathe([[0, 0], [0.0125, 0], [0.0135, 0.008], [0.009, 0.018], [0, 0.021]], { segments: 14, bevel: 0 }), { at: [s * X, 0.858, -Z] }));
    for (const z of [-Z, Z]) out.push(...wheel(kit, s * X, z, s * 18 + z * 60));
    for (const y of SHELF) out.push(tube([[s * X, y - 0.012, -Z], [s * X, y - 0.012, Z]], 0.007));
    out.push(tube([[s * X, 0.8, -Z], [s * X, 0.8, Z]], 0.0055));
  }
  // Schiebestange aus einem Stück: hoch, nach hinten gebogen, quer hinüber
  out.push(tube([[-X, 0.1, Z], [-X, 0.8, Z], [-X, 0.905, Z + 0.055], [X, 0.905, Z + 0.055], [X, 0.8, Z], [X, 0.1, Z]]));
  for (const y of [...SHELF.map((s) => s - 0.012), 0.8]) out.push(tube([[-X, y, -Z], [X, y, -Z]], y === 0.8 ? 0.0055 : 0.007));
  return out.map((g) => (g.userData.painted ? g : enamel(kit, g)));
}
/** Tablett mit aufgebogenem Rand */
function tray(kit: Kit, y: number, seed: number): BufferGeometry {
  const w = W - 0.045, d = D - 0.045, slab = kit.place(kit.extrude(kit.roundCorners([[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]], 0.03, { segments: 5 }), { depth: 0.006, bevel: 0.002, segments: 1, rim: 0 }), { at: [0, y, 0], rotate: [-90, 0, 0] });
  const lip = kit.tube([[-w / 2, y + 0.012, -d / 2], [w / 2, y + 0.012, -d / 2], [w / 2, y + 0.012, d / 2], [-w / 2, y + 0.012, d / 2]], 0.0045, { closed: true, radial: 7, bend: 0.03, bendSegments: 4 });
  return kit.merge(enamel(kit, slab, { seed }), enamel(kit, lip, { rim: 0, seed }));
}
/** Topf mit zwei Griffen, der Deckel liegt schräg auf, darunter steht die Kelle heraus */
function pot(kit: Kit): Goods {
  const line: V2[] = [[0.128, 0], [0.138, 0.004], [0.143, 0.014], [0.146, 0.06], [0.147, 0.19], [0.1495, 0.2]], shell = enamel(kit, vessel(kit, line, { wall: 0.003, segments: 52 }), { rim: 0.1955, seed: 9 });
  const ears = [-1, 1].map((s) => enamel(kit, kit.tube(kit.curve([[0.144, 0.142], [0.176, 0.138], [0.183, 0.153], [0.176, 0.168], [0.144, 0.164]], 3).map(([x, y], i): V3 => [s * x, y, (i / 12 - 0.5) * 0.004]), 0.0055, { radial: 7, bend: 0 }), { rim: 0, seed: 2 }));
  const lid = kit.lathe([[0.152, 0], [0.1535, 0.003], [0.15, 0.007], [0.128, 0.016], [0.06, 0.032], [0, 0.036]], { segments: 48, bevel: 0, crease: 40 }), top = kit.lathe([[0, 0.034], [0.012, 0.035], [0.009, 0.045], [0.018, 0.054], [0.015, 0.062], [0, 0.064]], { segments: 18, bevel: 0, crease: 50 });
  const cover = kit.place(kit.merge(enamel(kit, lid, { seed: 5 }), enamel(kit, top, { rim: 0 })), { at: [-0.058, 0.2025, 0.03], rotate: [0, 0, 10.5] });
  const ladle = own(kit.paintWear(kit.paint(kit.tube([[0.03, 0.05, -0.04], [0.095, 0.25, -0.075], [0.118, 0.33, -0.09], [0.128, 0.345, -0.096], [0.137, 0.335, -0.101], [0.135, 0.322, -0.1]], 0.0042, { radial: 8, bend: 0.014 }), { tone: -0.1 }), { amount: 0.7 }));
  return stack({ stein: [shell, ...ears, cover, ...chips(kit, "topf", [[8, 0.03, 0.1445], [31, 0.022, 0.144], [64, 0.11, 0.1465], [-22, 0.165, 0.147], [-58, 0.05, 0.146], [112, 0.035, 0.145]])], "eisen-matt": [ladle] }, broth(kit, 0.143, 0.152, "topf", 14));
}
/** Plätze der vier Schalen auf dem oberen Tablett. Jede ist ein eigenes Teil, denn Vita trägt eine nach der anderen aus. */
const BOWLS = { 1: [-0.105, 0.115], 3: [0.1, 0.13], 4: [-0.095, 0.262], 6: [0.105, 0.268] } as const;
function serving(kit: Kit, nr: string, turn: number): Goods {
  const shell = enamel(kit, vessel(kit, bowlLine(0.07, 0.05), { wall: 0.0022, segments: 34 }), { rim: 0.0492, seed: Number(nr) });
  return put(kit, stack({ stein: [shell] }, broth(kit, 0.063, 0.033, `schale/${nr}`, 7), { "eisen-matt": [kit.place(spoon(kit), { at: [0.045, 0.029, 0], rotate: [0, 0, 16] })] }), { rotate: [0, turn, 0] });
}

export default defineAsset({
  id: "krankenfluegel-suppenwagen",
  budget: { triangles: 30000, size: [0.47, 1.06, 0.77], tolerance: 0.12 },
  build(kit) {
    kit.ambient({ distance: 0.18, growth: 0.06, ground: true, wall: false });
    const cloths = folded(kit, { w: 0.3, d: 0.22, pieces: 2, seed: "tuecher" }), crate = pale(kit, kit.place(kit.board(0.26, 0.09, 0.2, { bevel: 0.004, segments: 1, rim: 0 }), { at: [0, SHELF[0] + 0.052, 0.17] }), -0.2);
    const spare = Array.from({ length: 3 }, (_, i) => enamel(kit, kit.place(vessel(kit, bowlLine(0.07, 0.05), { segments: 26 }), { at: [0.004 * i, SHELF[0] + 0.098 + i * 0.013, 0.17] }), { seed: 20 + i }));
    const bowls = Object.entries(BOWLS).map(([nr, [x, z]], i) => kit.part(`schale-${nr}`, ...shelve(kit, put(kit, serving(kit, nr, 35 + i * 83), { at: [x, SHELF[1] + 0.0065, z] }))));
    return kit.group(kit.part("suppe-tag",
      ...shelve(kit, stack({ stein: [...frame(kit), tray(kit, SHELF[0], 1), tray(kit, SHELF[1], 6), ...spare, ...cloths.goods.map((g) => kit.place(g, { at: [0, SHELF[0] + 0.007, -0.14] }))], holz: [crate] }, put(kit, pot(kit), { at: [0, SHELF[1] + 0.0065, -0.15], rotate: [0, 28, 0] }))),
      ...bowls,
    ));
  },
});
