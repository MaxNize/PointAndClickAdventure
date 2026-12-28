// Gegenstand „Lagernotiz“ (K1-R01): Creare Creta reißt ein Stück von einem alten Blatt ab und schreibt quer darauf. Darunter klebt der Leim,
// mit dem Vita den Schlüssel geflickt hat. Schrift wörtlich aus item.json, sie steht nach +Z. Hinten blieb sein Gekritzel stehen.
// Quer und unregelmäßig gerissen, damit man sie im Fach nicht mit dem Leihzettel verwechselt. Ursprung unten in der Mitte.
import type { BufferGeometry } from "three";
import { feather } from "../kit/feather.ts";
import { finer } from "../kit/finer.ts";
import { defineAsset } from "../kit/index.ts";
import { scrawl } from "../kit/scrawl.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

export const HAND = ["Darf ins Lager.", "Creta."] as const;
const WIDE = 0.17, HIGH = 0.108, HALF = WIDE / 2, THICK = 0.0007, FACE = THICK + 0.00012, BLOB: V2 = [-0.036, 0.021];

/** Oben und links die glatte Kante des alten Blatts, rechts und unten von Hand gerissen */
function outline(kit: Kit): V2[] {
  const random = kit.rng("riss"), tear = (n: number, at: (t: number) => V2, deep: number, out: V2): V2[] => Array.from({ length: n }, (_, i): V2 => { const t = i / n, [x, y] = at(t), k = deep * (0.5 * Math.sin(t * 9 + deep * 900) + 0.35 * Math.sin(t * 23) + random() * 0.55); return [x + out[0] * k, y + out[1] * k]; });
  return [...tear(44, (t) => [-HALF + t * WIDE * 0.95, 0.006 + 0.005 * t], 0.0042, [0, -1]), ...tear(30, (t) => [HALF * 0.9 + 0.006 * t, 0.012 + (HIGH - 0.012) * t], 0.005, [1, 0]), [HALF * 0.93, HIGH], [-HALF, HIGH]];
}
/** Zweimal gefaltet und wieder geglättet, die Ecken stehen ab */
const curl = (p: { x: number; y: number; z: number }): void => {
  p.z += 0.0042 * Math.exp(-Math.abs(p.x - 0.018) / 0.011) - 0.0026 * Math.exp(-Math.abs(p.y - 0.056) / 0.009) + 0.9 * p.x * p.x + 30 * Math.max(0, p.x - 0.045) ** 2 * Math.max(0, p.y - 0.05) * 9 + 2.6 * Math.max(0, 0.03 - p.y) ** 2;
};

/** Leimfleck: flacher, dicker Klecks mit Wulst, zwei Spritzer und eine Nase über den Rand */
function glue(kit: Kit): BufferGeometry[] {
  const blob = (at: V2, r: number, high: number, seed: number) => {
    const line: V2[] = [[0, 0], [r, 0], [r * 0.94, high * 0.72], [r * 0.78, high], [r * 0.5, high * 0.7], [0, high * 0.72]], g = kit.lathe(line, { segments: 44, bevel: 0, crease: 80 });
    return kit.place(kit.deform(g, (p) => { const a = Math.atan2(p.z, p.x), k = 1 + 0.13 * Math.sin(a * 3 + seed) + 0.08 * Math.sin(a * 5 + seed * 2); p.x *= k * 1.18; p.z *= k; }), { at: [at[0], at[1], THICK - 0.0001], rotate: [90, 0, 0] });
  };
  const run = kit.tube(Array.from({ length: 12 }, (_, i): V3 => { const t = i / 11; return [BLOB[0] + 0.007 + 0.0015 * Math.sin(t * 5), BLOB[1] - 0.004 - 0.024 * t, THICK + 0.0012]; }), 0.0031, { radial: 10, bend: 0, taper: (t) => 0.95 - 0.35 * Math.sin(Math.PI * t * 0.85) + 0.5 * Math.exp(-(((t - 0.92) / 0.1) ** 2)) });
  return [blob(BLOB, 0.0165, 0.0034, 1), blob([BLOB[0] + 0.032, BLOB[1] + 0.004], 0.0042, 0.0018, 4), blob([BLOB[0] + 0.041, BLOB[1] - 0.004], 0.0023, 0.0012, 2), run];
}

export default defineAsset({
  id: "lagernotiz",
  budget: { triangles: 15000, size: [0.17, 0.112, 0.02], tolerance: 0.012 },
  build(kit) {
    kit.ambient({ distance: 0.02, dirt: 0, ground: false, wall: false });
    const bent = (list: BufferGeometry[]) => kit.deform(kit.merge(...list), curl), [order, name] = HAND, flat = { castShadow: false };
    const paper = kit.paint(bent([kit.refine(kit.extrude(outline(kit), { depth: THICK, bevel: 0, rim: 0 }), 0.007)]), { tone: 0.35 }), [bx, by] = BLOB;
    // Um den Leim ist das Papier durchgeweicht, in den Falten sitzt Schmutz
    kit.paint(paper, { tone: -0.75, dirt: 0.75, where: ([x, y]) => Math.max(0, 1 - Math.max(0, Math.hypot((x - bx) / 1.2, y - by) - 0.0155) / 0.009) * 0.85 });
    kit.paint(paper, { tone: -0.35, dirt: 0.6, where: ([x, y]) => 0.55 * Math.exp(-(((x - 0.018) / 0.0035) ** 2)) + 0.45 * Math.exp(-(((y - 0.056) / 0.003) ** 2)) });
    paper.userData.painted = true;
    const lift = (g: BufferGeometry) => kit.place(g, { at: [0, 0, FACE] });
    const writing = [...feather(kit, order, [-0.071, 0.0715], { size: 0.0122, wide: 0.00105, seed: "erlaubnis", hand: 0.13, narrow: 0.8 }), ...feather(kit, name, [0.002, 0.031], { size: 0.0142, wide: 0.0012, seed: "creta", hand: 0.12, narrow: 0.86 })].map(lift);
    const flourish = lift(kit.place(kit.tube([[0.004, 0.0235, 0], [0.034, 0.0215, 0], [0.058, 0.0265, 0], [0.05, 0.019, 0], [0.03, 0.0165, 0]] as V3[], 0.0009, { radial: 4, bend: 0.004, taper: (t) => 1.15 - 0.75 * t }), { scale: [1, 1, 0.2] }));
    // Hinten: verworfene Rechnung, unleserlich und durchgestrichen
    const back = [0, 1, 2, 3].flatMap((i) => scrawl(kit, `rechnung-${i}`, 0.1 - i * 0.014, 0.0056).map((g) => kit.place(g, { at: [-0.062, 0.084 - i * 0.017, 0] }))), strike = kit.tube([[-0.066, 0.03, 0], [0.012, 0.062, 0], [0.05, 0.092, 0]] as V3[], 0.0008, { radial: 4, bend: 0 });
    const behind = [...back, strike].map((g) => kit.place(kit.place(g, { scale: [1, 1, 0.2] }), { at: [0, 0, -0.00012], rotate: [0, 180, 0] }));
    const spill = kit.mesh(bent(glue(kit)), "leuchten-orange", flat);
    spill.userData.glow = 0.2;
    return kit.group(finer(kit, "blatt", 2.2, kit.mesh(paper, "papier")), kit.pivot("schrift", [0, 0, 0], kit.mesh(bent([...writing, flourish, ...behind]), "tafel", flat), spill));
  },
});
