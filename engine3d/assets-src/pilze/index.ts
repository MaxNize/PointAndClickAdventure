// Gegenstand „Pilze“ (K1-R06): flache Dose aus dem Materiallager, darin dicht an dicht kleine graue Pilze.
// Zettel wörtlich aus item.json, Schauseite +Z. Ursprung: Mitte der Standfläche.
import type { BufferGeometry } from "three";
import { feather } from "../kit/feather.ts";
import { defineAsset } from "../kit/index.ts";
import { sheet, wrapAround } from "../kit/ink.ts";
import type { V2 } from "../kit/solid.ts";
import { tin } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";

export const NOTE = ["Brauchen Zeit.", "Früh hinein, nie kochen."] as const;
const R = 0.07, HIGH = 0.045, LABEL = 0.0228;
type Heads = { caps: BufferGeometry[]; dark: BufferGeometry[]; crumbs: BufferGeometry[]; stems: BufferGeometry[]; gills: BufferGeometry[] };

/** Ein Pilz: Hut mit eingerolltem Rand und Buckel, darunter Lamellen, Stiel mit dickem Fuß */
function mushroom(kit: Kit, into: Heads, { r, long, at, lean, turn, seed }: { r: number; long: number; at: readonly [number, number, number]; lean: number; turn: number; seed: number }): void {
  const cap: V2[] = kit.curve([[0, r * 0.86], [r * 0.22, r * 0.8], [r * 0.55, r * 0.6], [r * 0.88, r * 0.25], [r, -r * 0.02], [r * 0.93, -r * 0.14], [r * 0.82, -r * 0.06]], 3), under: V2[] = [[r * 0.84, -r * 0.05], [r * 0.45, r * 0.09], [r * 0.16, r * 0.02], [0, r * 0.02]];
  const put = (g: BufferGeometry) => kit.place(kit.place(g, { at: [0, long, 0] }), { at, rotate: [Math.sin(turn) * lean, 0, -Math.cos(turn) * lean] });
  const uneven = (g: BufferGeometry) => kit.deform(g, (p) => { const a = Math.atan2(p.z, p.x), k = Math.hypot(p.x, p.z) / r; p.y += r * 0.09 * k * Math.sin(a * 2 + seed) + r * 0.05 * k * k * Math.sin(a * 5 + seed * 2); });
  const ribs = Array.from({ length: 22 }, (_, i) => { const a = (i / 22) * 360; return kit.place(kit.bevelBox(r * 0.62, r * 0.13, r * 0.03, { bevel: 0 }), { at: [Math.cos((a * Math.PI) / 180) * r * 0.5, -r * 0.0, -Math.sin((a * Math.PI) / 180) * r * 0.5], rotate: [0, a, 0] }); });
  (seed % 3 < 1.2 ? into.dark : into.caps).push(put(uneven(kit.lathe([...cap], { segments: 26, bevel: 0, crease: 70 }))));
  // Schüppchen vom Aufreißen der Haut, zur Mitte hin dichter
  const random = kit.rng(`haut-${seed}`), top = kit.curve([[0, 0.86], [0.22, 0.8], [0.55, 0.6], [0.88, 0.25]], 3), skin = (q: number) => { const i = Math.max(1, top.findIndex(([x]) => x >= q)), [x0, y0] = top[i - 1]!, [x1, y1] = top[i]!; return y0 + ((y1 - y0) * (q - x0)) / (x1 - x0); };
  into.crumbs.push(put(uneven(kit.merge(...Array.from({ length: Math.round(10 + r * 900) }, (_, i) => { const q = 0.8 * random() ** 0.8, a = i * 2.4 + random(), s = r * (0.045 + 0.05 * random()); return kit.place(kit.lathe([[0, -s * 0.5], [s, 0], [0, s * 0.45]], { segments: 5, bevel: 0, crease: 80 }), { at: [Math.cos(a) * q * r, skin(q) * r, Math.sin(a) * q * r], rotate: [Math.sin(a) * q * 45, 0, -Math.cos(a) * q * 45] }); })))));
  into.gills.push(put(uneven(kit.merge(kit.lathe([...under].reverse(), { segments: 20, bevel: 0, crease: 70 }), ...ribs))));
  into.stems.push(kit.place(kit.lathe(kit.curve([[0, 0], [r * 0.3, 0.001], [r * 0.32, long * 0.2], [r * 0.2, long * 0.6], [r * 0.23, long + r * 0.04], [0, long + r * 0.05]], 2), { segments: 12, bevel: 0, crease: 60 }), { at, rotate: [Math.sin(turn) * lean, 0, -Math.cos(turn) * lean] }));
}

/** Große in der Mitte, kleine am Rand, zwei wachsen über den Rand hinaus */
function crowd(kit: Kit): Heads {
  const all: Heads = { caps: [], dark: [], crumbs: [], stems: [], gills: [] }, random = kit.rng("pilze");
  const place = [[0.004, -0.006, 0.0235, 0.05], [-0.037, 0.002, 0.0195, 0.04], [0.04, 0.004, 0.0185, 0.043], [0.012, 0.035, 0.0175, 0.034], [-0.02, 0.037, 0.0155, 0.03], [-0.02, -0.04, 0.0185, 0.051], [0.026, -0.04, 0.0195, 0.052], [0.043, 0.034, 0.0125, 0.027], [-0.05, 0.031, 0.0115, 0.028], [-0.054, -0.026, 0.0125, 0.042], [0.057, -0.021, 0.0125, 0.041]];
  place.forEach(([x, z, r, long], i) => mushroom(kit, all, { r: r!, long: long!, at: [x! * 0.82, 0.013, z! * 0.82], lean: 5 + 260 * Math.hypot(x!, z!) * (0.8 + 0.3 * random()), turn: Math.atan2(z!, x!), seed: i * 1.7 }));
  return all;
}

export default defineAsset({
  id: "pilze",
  budget: { triangles: 30000, size: [0.146, 0.088, 0.146], tolerance: 0.012 },
  build(kit) {
    kit.ambient({ distance: 0.03, dirt: 0.2, ground: false, wall: false });
    const { caps, dark, crumbs, stems, gills } = crowd(kit), can = tin(kit, { r: R, h: HIGH, lid: "open", segments: 56, tone: -0.1, material: "messing" }), metal = kit.paint(kit.merge(...can.messing!), { dirt: 0.75, where: ([x, y, z]) => 0.35 + kit.noise(x * 40, y * 40, z * 40) * 0.8 });
    metal.userData.painted = true;
    const lay = (g: BufferGeometry) => kit.deform(kit.place(g, { at: [0, LABEL, 0] }), wrapAround(R + 0.0008)), paper = kit.paint(lay(sheet(0.112, 0.033, 0.0007, 20, 3)), { tone: 0.6, dirt: 0.15 });
    kit.paint(paper, { tone: -0.3, dirt: 0.7, where: ([x, y, z]) => Math.max(0, kit.noise(x * 55, y * 55, z * 55) - 0.5) * 1.5 });
    paper.userData.painted = true;
    const text = NOTE.flatMap((line, i) => feather(kit, line, [0, 0.0035 - i * 0.0115], { size: 0.0053, wide: 0.00047, seed: `pilz-${i}`, align: "center", narrow: 0.76 }).map((g) => lay(kit.place(g, { at: [0, 0, 0.0009] }))));
    // Gedämpfte Leuchtfarben sind hier nur Farbe: Ein mattes Grau ohne Metall gibt es sonst nicht
    const grey = kit.mesh(kit.merge(...caps), "leuchten-eisen"), pale = kit.mesh(kit.merge(...stems, ...gills), "leuchten-mond");
    const shade = kit.mesh(kit.merge(...dark), "leuchten-eisen"), scales = kit.mesh(kit.merge(...crumbs), "leuchten-erde");
    grey.userData.glow = 0.1; shade.userData.glow = 0.015; scales.userData.glow = 0.02; pale.userData.glow = 0.05;
    return kit.group(kit.mesh(metal, "messing"), grey, shade, scales, pale, kit.mesh(paper, "papier"), kit.pivot("schrift", [0, 0, 0], kit.mesh(kit.merge(...text), "tafel", { castShadow: false })));
  },
});
