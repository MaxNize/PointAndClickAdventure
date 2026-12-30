// Waschplatz am Fuß von Bett 1 und Kräuter am Balken. Ursprung: die Raumecke wie in base.json, alle Maße in Metern ab dort.
import type { BufferGeometry } from "three";
import { cloth } from "../bett-links/bedding.ts";
import { defineAsset } from "../kit/index.ts";
import { plank } from "../kit/joinery.ts";
import type { V2, V3 } from "../kit/solid.ts";
import { type Goods, put, shelve, stack } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { linen } from "../krankenfluegel-bett-1/bedding.ts";
import { VAULT } from "../krankenfluegel-huelle/measures.ts";
import { enamel, own, pale, vessel } from "../krankenfluegel-schreibtisch/things.ts";
import { herbs } from "./herbs.ts";

/** Unterkante des Zugbalkens in der Hülle */
const BEAM = VAULT.spring + 0.04 - 0.105, LATH = 3.79, SEAT = 0.5;

/** Schemel mit Fach, darauf Schüssel, Krug und Seife, vorn hängt das Handtuch */
function washstand(kit: Kit): Goods[] {
  const w = 0.42, d = 0.38, holz: BufferGeometry[] = [], add = (g: BufferGeometry, at: V3, tone: number, turn = 0) => holz.push(pale(kit, kit.place(kit.refine(g, 0.14), { at, rotate: [0, turn, 0] }), tone));
  for (const x of [-1, 1]) for (const z of [-1, 1]) add(kit.board(0.034, SEAT - 0.02, 0.034, { bevel: 0.003, segments: 1, rim: 0 }), [x * (w / 2 - 0.022), (SEAT - 0.02) / 2, z * (d / 2 - 0.022)], -0.1);
  add(kit.board(w + 0.02, 0.022, d + 0.02, { bevel: 0.005, segments: 2, rim: 0.01 }), [0, SEAT - 0.011, 0], 0.12);
  add(kit.board(w - 0.05, 0.016, d - 0.05, { bevel: 0.002, segments: 1, rim: 0 }), [0, 0.15, 0], -0.15);
  for (const s of [-1, 1]) { add(plank(kit, w - 0.07, 0.06, 0.016, `zarge/${s}`), [0, SEAT - 0.052, s * (d / 2 - 0.02)], -0.05, s < 0 ? 180 : 0); add(plank(kit, d - 0.07, 0.06, 0.016, `zarge/q${s}`), [s * (w / 2 - 0.02), SEAT - 0.052, 0], -0.05, s * 90); }
  const basin = enamel(kit, vessel(kit, [[0.075, 0], [0.08, 0.004], [0.115, 0.02], [0.145, 0.055], [0.156, 0.092], [0.172, 0.1], [0.176, 0.104]], { wall: 0.003, segments: 48 }), { rim: 0.1032, seed: 3 });
  const jug: V2[] = [[0.052, 0], [0.056, 0.004], [0.066, 0.03], [0.07, 0.08], [0.062, 0.135], [0.045, 0.17], [0.041, 0.19], [0.048, 0.21], [0.054, 0.217]], can = kit.deform(vessel(kit, jug, { wall: 0.0026, segments: 36 }), (p) => { const k = Math.max(0, (p.y - 0.18) / 0.037); if (p.x < 0) p.x *= 1 + 0.42 * k * Math.exp(-((p.z / 0.02) ** 2)); });
  const ear = kit.tube(kit.curve([[0.063, 0.06], [0.1, 0.07], [0.112, 0.12], [0.094, 0.175], [0.044, 0.18]], 4).map(([x, y]): V3 => [x, y, 0]), 0.0052, { radial: 8, bend: 0 });
  const jugged = [enamel(kit, can, { rim: 0.216, seed: 8 }), enamel(kit, ear, { rim: 0, seed: 1 })].map((g) => kit.place(g, { at: [-0.1, 0.158, 0.02], rotate: [0, 35, 0] })), water = own(kit.paint(kit.lathe([[0.15, 0.072], [0.148, 0.0715], [0, 0.0715]], { segments: 40, bevel: 0, crease: 80 }), { tone: 0.2, dirt: 0.72 }));
  const soap = own(kit.paint(kit.place(kit.bevelBox(0.062, 0.022, 0.04, { bevel: 0.008, segments: 3, rim: 0 }), { at: [0.168, SEAT + 0.0115, 0.16], rotate: [0, 28, 0] }), { tone: 0.6, dirt: 0.2 }));
  const towel = cloth(22, 30, (u, v): V3 => { const x = 0.075 + (0.5 - u) * 0.2 * (1 - 0.06 * v), s = v * 0.52, over = 0.13, wave = 0.007 * Math.sin(u * 15 + 2 * kit.noise(u * 3, v * 2, 4)) * v; return s < over ? [x, SEAT + 0.004, d / 2 + 0.012 - over + s] : [x + 0.004 * Math.sin(v * 9), SEAT + 0.003 - (s - over) * (1 - 0.05 * u), d / 2 + 0.0165 + wave + 0.004]; }, 0.004), stripe = own(kit.paint(linen(kit, towel, 0.04), { tone: -0.4, dirt: 0.5, where: ([, y]) => (Math.abs(y - (SEAT - 0.345)) < 0.013 || Math.abs(y - (SEAT - 0.31)) < 0.005 ? 1 : 0) }));
  return [{ holz, papier: [soap], stein: [stripe] }, put(kit, { stein: [basin, water] }, { at: [0, SEAT + 0.0004, -0.01] }), { stein: jugged }];
}
export default defineAsset({
  id: "krankenfluegel-kram",
  budget: { triangles: 22000, size: [6.45, 4.06, 1.2], tolerance: 0.35 },
  build(kit) {
    kit.ambient({ distance: 0.18, growth: 0.06, ground: true, wall: false });
    const stand = washstand(kit);
    return kit.group(
      kit.pivot("waschplatz", [0.42, 0, 2.36], ...shelve(kit, put(kit, stack(...stand), { rotate: [0, 8, 0] }))),
      kit.pivot("kraeuter", [6.1, LATH, 1.6], ...shelve(kit, stack(...herbs(kit, BEAM - LATH)))),
    );
  },
});
