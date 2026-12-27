// Gitter zwischen Bibliothek (vorn, +Z) und Magazin: geschmiedet, neun Stäbe, zwei Querbänder, ein Kastenschloss so groß wie ein Buch.
// Es sitzt tief in der Laibung, damit die Lampe `gitter` des Magazins davor Platz hat und die Stäbe als Fächer auf den Boden wirft.
import type { BufferGeometry, Mesh } from "three";
import { block, DOORWAY, doorTargets, heads } from "../kit/doorway.ts";
import { defineAsset } from "../kit/index.ts";
import type { V2 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { slab } from "../lehrsaal-huelle/slab.ts";
import { views } from "./view.ts";

/** Lichtes Maß der Laibung, Ebene des Gitters, Achse an der linken Laibung */
export const PLANE = -0.29;
const HALF = 0.49, HIGH = 2.29, STEM = -HALF + 0.022;
const BARS = Array.from({ length: 9 }, (_, i) => -0.4 + i * 0.1), BANDS = [0.62, 1.62] as const, LOCK: V2 = [0.36, 1.08];
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };

/** Laibung aus Quadern, 40 cm tief, und die Schwelle */
function reveal(kit: Kit): BufferGeometry[] {
  const random = kit.rng("laibung-gitter"), out: BufferGeometry[] = [], deep = DOORWAY.wall - 0.006, thick = DOORWAY.half - HALF, mid = -DOORWAY.wall / 2;
  const stone = (g: BufferGeometry, worn = 0) => out.push(own(kit.paint(kit.paint(g, { tone: -0.35 + random() * 0.5, wear: 0.15 }), { tone: -0.5, dirt: 0.5, wear: worn, where: ([, y]) => Math.max(0, 1 - y / 0.5) })));
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) stone(kit.place(slab(kit, deep, HIGH / 6 - 0.006, thick + 0.004, { bevel: 0.01, rows: 3 }), { at: [s * (HALF + thick / 2), (HIGH / 6) * (i + 0.5), mid], rotate: [0, -s * 90, 0] }));
  stone(kit.place(slab(kit, deep, HALF * 2 + 0.1, 0.07, { bevel: 0.01, rows: 4 }), { at: [0, HIGH + 0.033, mid], rotate: [90, 0, 90] }));
  stone(kit.place(slab(kit, HALF * 2 + 0.12, deep, 0.07, { bevel: 0.012, rows: 4 }), { at: [0, -0.027, mid], rotate: [-90, 0, 0] }), 0.5);
  return out;
}
/** Vierkantstab, in der Mitte einmal gedreht, unten eine Spitze */
function bar(kit: Kit, x: number, twist: boolean): BufferGeometry {
  const r = 0.0105, low = 0.045, high = HIGH - 0.075, g = kit.tube([[x, low, 0], [x, 0.9, 0], [x, 1.35, 0], [x, high, 0]], r, { bend: 0, profile: [[-r, -r], [r, -r], [r, r], [-r, r]], normal: [0, 0, 1] });
  if (!twist) return g;
  return kit.deform(kit.refine(g, 0.09), (p) => { const a = Math.min(1, Math.max(0, (p.y - 0.95) / 0.35)) * Math.PI * 2, dx = p.x - x, dz = p.z; p.x = x + dx * Math.cos(a) - dz * Math.sin(a); p.z = dx * Math.sin(a) + dz * Math.cos(a); });
}
/** Eisen des Flügels, gebaut um die Ebene z = 0 */
function iron(kit: Kit): BufferGeometry[] {
  const both = (g: BufferGeometry) => [g, kit.place(g, { rotate: [0, 180, 0] })], flat = (w: number, h: number, x: number, y: number, d = 0.016) => kit.place(block(w, h, d, 0.003), { at: [x, y, 0] });
  const out = BARS.map((x, i) => bar(kit, x, i % 2 === 1)), wide = HALF * 2 - 0.044;
  // Rahmen und Querbänder, je zwei Hälften Rücken an Rücken
  for (const [w, h, x, y] of [[wide, 0.05, 0, 0.045], [wide, 0.05, 0, HIGH - 0.055], [0.034, HIGH - 0.06, -wide / 2 + 0.017, HIGH / 2], [0.034, HIGH - 0.06, wide / 2 - 0.017, HIGH / 2], ...BANDS.map((v) => [wide, 0.058, 0, v] as const)] as const) out.push(...both(flat(w, h, x, y)));
  for (const y of BANDS) out.push(...both(heads(kit, BARS.map((x): V2 => [x, y]), 0.016, 0.0095)));
  // Schmuck: Ringe zwischen den Stäben über dem oberen Band, wie Seitenzahlen in einer Reihe
  for (let i = 0; i < 8; i++) out.push(kit.place(kit.lathe([[0.026, -0.006], [0.036, -0.006], [0.036, 0.006], [0.026, 0.006], [0.026, -0.006]], { segments: 18, bevel: 0 }), { at: [-0.35 + i * 0.1, BANDS[1] + 0.066, 0], rotate: [90, 0, 0] }));
  // Achse mit zwei Gewerben
  for (const y of [0.4, 1.85]) out.push(kit.place(kit.lathe([[0, 0], [0.017, 0], [0.017, 0.14], [0.01, 0.15], [0, 0.155]], { segments: 12, bevel: 0 }), { at: [STEM, y, 0] }));
  return out;
}
function lock(kit: Kit): { box: BufferGeometry[]; brass: BufferGeometry[] } {
  const [x, y] = LOCK, face = (turn: number): BufferGeometry[] => [kit.place(block(0.2, 0.28, 0.034, 0.006), { at: [x, y, 0], rotate: [0, turn, 0] }), kit.place(heads(kit, [[-0.08, -0.12], [0.08, -0.12], [-0.08, 0.12], [0.08, 0.12]], 0.034, 0.009), { at: [x, y, 0], rotate: [0, turn, 0] })];
  const plateAt = (turn: number) => kit.place(kit.extrude([[-0.018, -0.05], [0.018, -0.05], [0.026, 0], [0.018, 0.05], [-0.018, 0.05], [-0.026, 0]], { depth: 0.004, bevel: 0.001, segments: 1, rim: 0 }), { at: [x, y - 0.03, turn ? -0.033 : 0.033], rotate: [0, turn, 0] });
  const handle = (s: number) => kit.tube([[x - 0.05, y + 0.075, s * 0.03], [x - 0.05, y + 0.075, s * 0.07], [x - 0.13, y + 0.065, s * 0.075], [x - 0.165, y + 0.05, s * 0.075]], 0.009, { radial: 8, bend: 0.012 });
  return { box: [...face(0), ...face(180)], brass: [plateAt(0), plateAt(180), handle(1), handle(-1)] };
}

export default defineAsset({
  id: "tuer-magazin",
  budget: { triangles: 40000, size: [1.12, 2.44, 0.45], tolerance: 0.2 },
  build(kit) {
    kit.ambient({ distance: 0.2, growth: 0.05, detail: 0.15, ground: false, wall: false });
    const { box, brass } = lock(kit), keyholes = [1, -1].map((s) => kit.place(kit.bevelBox(0.008, 0.032, 0.002, { bevel: 0, rim: 0 }), { at: [LOCK[0], LOCK[1] - 0.034, s * 0.0385] }));
    const leaf = kit.group(kit.mesh(kit.merge([...iron(kit), ...box]), "gusseisen"), kit.mesh(kit.merge(brass), "messing"), kit.mesh(kit.merge(keyholes), "tafel", { castShadow: false }));
    const { ahead, back } = views(kit, HALF, HIGH), [sight, shine] = [ahead, back].map((g) => kit.mesh(g, "bild", { castShadow: false })) as [Mesh, Mesh];
    leaf.position.set(-STEM, 0, 0); sight.position.set(-STEM, 0.03, -0.03);
    shine.position.set(0, 0, -0.012);
    return kit.group(
      kit.mesh(kit.merge(reveal(kit)), "stein"), kit.pivot("tuerblatt", [STEM, 0, PLANE], leaf, sight), shine, ...doorTargets(kit, "hotspot-gitter", "hotspot-gitter-bibliothek"),
    );
  },
});
