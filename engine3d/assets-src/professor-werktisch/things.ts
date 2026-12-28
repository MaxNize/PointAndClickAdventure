// Was auf dem Werktisch steht: der Leimtopf, eine halb geklebte Tasse, Leimringe, Spatel und Zwirn. Jede Funktion liegt um den Ursprung auf y = 0.
import type { BufferGeometry, Object3D } from "three";
import { crock, SHAPES } from "../kit/crocks.ts";
import { cast } from "../kit/fittings.ts";
import { bead, clamp } from "../kit/mend.ts";
import type { V2, V3 } from "../kit/solid.ts";
import { type Goods, put, stack } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";

export const POT = { r: 0.072, rim: 0.142, fill: 0.122 } as const;
const around = (a: number, r: number, y: number): V3 => [Math.cos(a) * r, y, Math.sin(a) * r];
const OUTSIDE: readonly V2[] = [[0.048, 0.03], [0.062, 0.036], [0.071, 0.052], [0.0735, 0.075], [0.069, 0.104], [0.0635, 0.124], [0.0665, 0.134], [0.072, 0.139], [0.0725, 0.142], [0.066, 0.1425]];
const wall = (y: number): number => { const i = Math.max(1, OUTSIDE.findIndex(([, at]) => at >= y)), [r0, y0] = OUTSIDE[i - 1]!, [r1, y1] = OUTSIDE[i]!; return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0); };

/** Nase aus Leim, die außen am Topf herunterlief */
const drip = (kit: Kit, a: number, long: number, k: number): BufferGeometry => {
  const path = Array.from({ length: 14 }, (_, i): V3 => { const y = POT.rim + 0.001 - (long * Math.max(0, i - 2)) / 11, turn = a + 0.05 * Math.sin(i * 0.5 + k); return around(turn, i < 2 ? 0.06 + i * 0.006 : wall(Math.min(0.1415, y)) + 0.0012, i < 2 ? POT.fill + 0.007 * (i + 1) : y); });
  return kit.tube(path, 0.0058, { radial: 9, taper: (t) => 0.75 + 0.35 * Math.exp(-((t / 0.2) ** 2)) + 0.6 * Math.exp(-(((t - 0.93) / 0.08) ** 2)) });
};
/** Topf auf drei Füßen. Nur sein Leim leuchtet, sonst nichts im Zimmer außer Lampen und Auge. */
export function gluePot(kit: Kit): Object3D[] {
  const shell = cast(kit.lathe([[0, 0.03], ...OUTSIDE, [0.0615, 0.136], [0.059, 0.12], [0.062, 0.06], [0, 0.045]], { segments: 44, bevel: 0.0008, crease: 45 }), { wear: 0.7, dirt: 0.35 });
  const feet = [30, 150, 270].map((deg) => { const a = (deg * Math.PI) / 180; return cast(kit.tube([around(a, 0.046, 0.045), around(a, 0.064, 0.026), around(a, 0.068, 0.004), around(a, 0.078, 0.003)], 0.0062, { radial: 8, bend: 0.012, bendSegments: 3 }), { wear: 0.4 }); });
  const ears = [-1, 1].map((s) => cast(kit.tube([[s * 0.064, 0.112, -0.014], [s * 0.084, 0.114, -0.012], [s * 0.084, 0.114, 0.012], [s * 0.064, 0.112, 0.014]], 0.004, { radial: 7, bend: 0.007, bendSegments: 3 }), { wear: 0.6 }));
  // Oberfläche des Leims: Der Pinsel hat ihn zu einem Wirbel gerührt. Glatt spiegelte sie die Lampe des Lagers als weißen Fleck.
  const pool = kit.deform(kit.lathe([[0, POT.fill - 0.02], [0.0602, POT.fill - 0.02], ...Array.from({ length: 15 }, (_, i): V2 => [0.0602 * (1 - i / 14), POT.fill])], { segments: 36, bevel: 0, crease: 70 }), (p) => { const r = Math.hypot(p.x, p.z); if (p.y > POT.fill - 0.01) p.y += 0.0032 * Math.sin((r / 0.019) * Math.PI * 2 + Math.atan2(p.z, p.x)) * Math.min(1, r / 0.012) * (0.5 + kit.noise(p.x * 40, p.z * 40, 3)) + 0.003 * (r / 0.06) ** 4; });
  const spill = [[1.15, 0.098], [1.62, 0.058], [2.25, 0.078], [0.45, 0.04]].map(([a, long], k) => drip(kit, a!, long!, k)), lip = kit.tube(Array.from({ length: 22 }, (_, i) => around(0.35 + i * 0.1, 0.0672, POT.rim + 0.0005)), 0.0042, { radial: 8, taper: (t) => 0.55 + 0.75 * kit.noise(t * 8, 4, 1) * Math.sin(Math.min(1, t * 1.02) * Math.PI) ** 0.4 });
  const glow = kit.mesh(kit.merge(pool, ...spill, lip), "leuchten-orange");
  glow.userData.glow = 0.42;
  // Pinsel lehnt am Rand, die Borsten stecken im Leim
  const lean = { at: [0.004, 0.066, 0.002] as V3, rotate: [-9, 0, -23] as V3 };
  const handle = kit.paintWear(kit.paint(kit.uv(kit.place(kit.lathe(kit.curve([[0, 0.05], [0.008, 0.052], [0.0085, 0.08], [0.0052, 0.115], [0.0062, 0.17], [0.0078, 0.205], [0.005, 0.222], [0, 0.224]], 3), { segments: 14, bevel: 0 }), lean), "grain", { along: "y" }), { tone: 0.5 }), { amount: 0.6, radius: 0.01 });
  const band = cast(kit.place(kit.lathe([[0, 0.034], [0.0098, 0.034], [0.0102, 0.052], [0, 0.052]], { segments: 14, bevel: 0 }), lean), { wear: 0.6 }), hair = kit.paint(kit.place(kit.lathe([[0, 0], [0.006, 0.004], [0.0112, 0.02], [0.0096, 0.036], [0, 0.036]], { segments: 14, bevel: 0 }), lean), { tone: -0.3 });
  return [kit.mesh(kit.merge(shell, ...feet, ...ears), "kupfer"), kit.mesh(handle, "holz"), kit.mesh(band, "messing"), kit.mesh(hair, "papier"), glow];
}
/** Tasse, an der noch zwei Scherben fehlen. Die losen Stücke liegen daneben. */
export function cup(kit: Kit): Goods {
  const line = SHAPES.tasse(0.056, 0.092), mug = crock(kit, { line, count: 11, seed: "werktisch", gone: 2, tone: 0.75, odd: { material: "stein", count: 1, tone: 0.6 }, handle: { low: 0.024, high: 0.07, out: 0.031 }, fine: 5 });
  const bit = (outline: V2[], at: V3, turn: number) => kit.paint(kit.place(kit.extrude(outline, { depth: 0.004, bevel: 0.0008, segments: 1, rim: 0 }), { at, rotate: [-90, 0, turn] }), { tone: 0.7, dirt: 0.1 });
  const loose = [bit([[0, 0], [0.034, 0.006], [0.02, 0.03]], [-0.088, 0.0002, 0.044], 20), bit([[0, 0], [0.026, -0.004], [0.03, 0.016], [0.008, 0.02]], [-0.058, 0.0002, 0.078], -34)];
  // Die Zwinge, die eben noch den Henkel hielt
  const { iron, wood } = clamp(kit, 0.07, 0.05), rest = { at: [-0.12, 0.0105, -0.05] as V3, rotate: [90, 0, 40] as V3 };
  return stack(put(kit, mug, { rotate: [0, -152, 0] }), { papier: loose, gusseisen: [cast(kit.place(iron, rest), { wear: 0.6 })], holz: [kit.paint(kit.place(wood, rest), { tone: 0.6, wear: 0.5 })] });
}
/** Ringe und Tropfen von altem Leim, flach auf der Platte */
export function rings(kit: Kit): BufferGeometry[] {
  const random = kit.rng("leimringe"), ring = ([x, z]: V2, r: number, from: number, to: number, k: number) => {
    const n = Math.round((to - from) * r * 90) + 6, line = Array.from({ length: n + 1 }, (_, i): V3 => { const a = from + ((to - from) * i) / n; return [x + Math.cos(a) * r, 0.0004, z + Math.sin(a) * r]; });
    return bead(kit, line, { r: 0.0042, normal: [0, 1, 0], step: 0.02, high: 0.32, low: 0.05, uneven: 0.75, seed: k, sides: 5 });
  };
  const marks = [ring([-0.2, 0.13], 0.066, 0.4, 6.1, 1), ring([-0.12, 0.2], 0.05, 2.2, 6.9, 2), ring([0.3, 0.17], 0.058, 0, 5.2, 3), ring([0.02, -0.16], 0.066, 1, 5.9, 4), ring([-0.4, 0.2], 0.044, 3, 8.4, 5)];
  const drops = Array.from({ length: 34 }, () => { const r = 0.003 + random() ** 2 * 0.009; return kit.place(kit.lathe([[0, 0], [r, 0], [r * 0.82, r * 0.22], [0, r * 0.34]], { segments: 8, bevel: 0, crease: 70 }), { at: [(random() - 0.5) * 0.92, 0, (random() - 0.5) * 0.52] }); });
  return [...marks, ...drops].map((g) => kit.paint(g, { tone: -0.35 + (random() - 0.5) * 0.5, wear: 0.3 }));
}
/** Rolle Zwirn, zwei Spatel und ein Messer */
export function tools(kit: Kit): Goods {
  const spool = [[0, 0], [0.024, 0], [0.024, 0.006], [0.011, 0.008], [0.011, 0.044], [0.024, 0.046], [0.024, 0.052], [0, 0.052]] as const, turns = 11, thread = Array.from({ length: turns * 9 }, (_, i): V3 => around((i / 9) * Math.PI * 2, 0.0165 + 0.0012 * Math.sin(i * 0.7), 0.0095 + (i / (turns * 9)) * 0.0335));
  const tail: V3[] = [[0.017, 0.03, 0.004], [0.03, 0.004, 0.02], [0.055, 0.0018, 0.014], [0.075, 0.0018, 0.034], [0.06, 0.0018, 0.05]];
  const blade = (w: number, long: number) => kit.place(kit.extrude([[-0.006, -0.005], [0.03, -0.005], [long, -w], [long + 0.012, 0], [long, w], [0.03, 0.005], [-0.006, 0.005]], { depth: 0.0022, bevel: 0.0006, segments: 1, rim: 0 }), { rotate: [-90, 0, 0], at: [0, 0.006, 0] });
  const grip = kit.place(kit.lathe(kit.curve([[0, 0], [0.0068, 0.002], [0.0082, 0.03], [0.0062, 0.075], [0.008, 0.095], [0, 0.1]], 3), { segments: 12, bevel: 0 }), { rotate: [0, 0, 90], at: [0, 0.0083, 0] });
  const spatula = (at: V3, turn: number, w: number, tone: number): Goods => put(kit, { holz: [kit.paint(grip.clone(), { tone, wear: 0.5 })], "stahl-blank": [cast(blade(w, 0.075), { wear: 0.3, dirt: 0.4 })] }, { at, rotate: [0, turn, 0] });
  return stack(put(kit, { holz: [kit.paint(kit.lathe(spool, { segments: 20, bevel: 0.0008, bevelSegments: 1 }), { tone: 0.7, wear: 0.4 })], papier: [kit.paint(kit.tube(thread, 0.0019, { radial: 4 }), { tone: 0.35 }), kit.paint(kit.tube(kit.curve(tail.map(([x, , z]): V2 => [x, z]), 4).map(([x, z], i): V3 => [x, i < 3 ? 0.028 - i * 0.012 : 0.0016, z]), 0.0011, { radial: 5 }), { tone: 0.35 })] }, { at: [-0.12, 0, -0.17] }),
    spatula([-0.27, 0, 0.215], 14, 0.012, 0.9), spatula([0.27, 0, 0.245], 173, 0.007, 0.2));
}
