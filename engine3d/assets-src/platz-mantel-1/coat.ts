// Betende am Platz: ein Kapuzenmantel mit Schulterkragen und Rückengurt, stehend und kniend. Alle Assets `platz-mantel-*` nehmen dieselben zwei
// Netze, nur leicht gedreht und in der Größe versetzt. Gebaut mit Blick nach +Z, im Raum schauen alle zur Brüstung (−Z). In der Kapuze liegt nur Schatten.
import type { BufferGeometry } from "three";
import type { V3 } from "../kit/index.ts";
import { noise } from "../kit/paint.ts";
import type { SculptPart } from "../kit/sculpt.ts";
import type { Shape } from "../kit/shapes.ts";
import type { Kit } from "../kit/types.ts";

export type Pose = "steht" | "kniet";
export type Coat = { cloth: BufferGeometry; hide: BufferGeometry; brass: BufferGeometry };
type Cut = {
  /** Rumpf bis zum Saum, dann Kragen */ body: Shape; cape: Shape; /** Arme von der Schulter bis in den anderen Ärmel */ arms: V3[]; /** Halsansatz und Neigung des Kopfes */ neck: V3; bow: number;
  /** Zahl der Falten im Schoß, Tiefe am Ort */ pleats: number; deep: Shape; /** Unterkante von Mantel und Kragen */ hem: Shape; rim: Shape;
  /** Gurt: Höhe und Achse, um die er läuft */ belt: V3; box: { min: V3; max: V3 };
};
const TAU = Math.PI * 2, clamp = (v: number) => Math.min(1, Math.max(0, v)), step = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Winkel um die Hochachse in Umdrehungen, ungleich verteilt: Keine zwei Falten sind gleich breit. */
const turn = (x: number, z: number, seed: number) => { const a = Math.atan2(x, z); return a / TAU + 0.014 * Math.sin(3 * a + seed) + 0.007 * Math.sin(5 * a + seed * 2.3); };

const standing = ({ sculpt }: Kit): Cut => ({
  body: sculpt.column([{ y: 0.02, x: 0.232, front: 0.175, back: 0.225 }, { y: 0.35, x: 0.212, front: 0.155, back: 0.195 }, { y: 0.7, x: 0.183, front: 0.138, back: 0.158 }, { y: 0.92, x: 0.16, front: 0.122, back: 0.13 }, { y: 1.1, x: 0.176, front: 0.128, back: 0.142 }, { y: 1.25, x: 0.182, front: 0.112, back: 0.13 }, { y: 1.34, x: 0.12, front: 0.08, back: 0.095 }, { y: 1.4, x: 0.07, front: 0.05, back: 0.06 }], 0.012),
  cape: sculpt.column([{ y: 0.96, x: 0.272, front: 0.17, back: 0.196 }, { y: 1.12, x: 0.256, front: 0.158, back: 0.178 }, { y: 1.25, x: 0.218, front: 0.13, back: 0.15 }, { y: 1.34, x: 0.135, front: 0.095, back: 0.112 }, { y: 1.4, x: 0.08, front: 0.06, back: 0.07 }], 0.012),
  arms: [[0.13, 1.2, -0.005], [0.204, 1.02, -0.02], [0.196, 0.965, 0.045], [0.1, 1.0, 0.16], [0, 1.03, 0.19]], neck: [0, 1.345, 0.005], bow: 15,
  pleats: 11, deep: (_x, y) => 0.046 * step(0.9, 0.3, y) + 0.004, hem: (x, _y, z) => 0.062 + 0.01 * Math.sin(turn(x, z, 0.4) * TAU * 4), rim: (x, _y, z) => 1.035 + 0.012 * Math.cos(turn(x, z, 0.4) * TAU * 3),
  belt: [0, 0.905, 0], box: { min: [-0.33, 0, -0.3], max: [0.33, 1.5, 0.32] },
});
// Auf den Fersen sitzend, Rücken rund, der Schoß liegt rundum auf dem Boden
const kneeling = ({ sculpt }: Kit): Cut => ({
  body: sculpt.column([{ y: -0.02, x: 0.24, front: 0.265, back: 0.3 }, { y: 0.06, x: 0.224, front: 0.255, back: 0.278 }, { y: 0.17, x: 0.194, front: 0.225, back: 0.235, at: [0, 0.005] }, { y: 0.28, x: 0.158, front: 0.145, back: 0.165, at: [0, -0.025] }, { y: 0.43, x: 0.158, front: 0.12, back: 0.145, at: [0, -0.02] }, { y: 0.59, x: 0.17, front: 0.112, back: 0.14, at: [0, 0.015] }, { y: 0.7, x: 0.122, front: 0.082, back: 0.11, at: [0, 0.055] }, { y: 0.765, x: 0.07, front: 0.05, back: 0.065, at: [0, 0.08] }], 0.012),
  cape: sculpt.column([{ y: 0.25, x: 0.247, front: 0.162, back: 0.19, at: [0, -0.032] }, { y: 0.43, x: 0.238, front: 0.152, back: 0.178, at: [0, -0.012] }, { y: 0.59, x: 0.204, front: 0.126, back: 0.152, at: [0, 0.022] }, { y: 0.7, x: 0.13, front: 0.092, back: 0.12, at: [0, 0.056] }, { y: 0.765, x: 0.078, front: 0.058, back: 0.075, at: [0, 0.08] }], 0.012),
  arms: [[0.125, 0.55, 0.0], [0.196, 0.38, 0.015], [0.18, 0.335, 0.09], [0.088, 0.38, 0.185], [0, 0.41, 0.21]], neck: [0, 0.7, 0.07], bow: 33,
  pleats: 13, deep: (_x, y) => 0.045 * step(0.27, 0.08, y) + 0.004, hem: () => 0.004, rim: (x, _y, z) => 0.345 - 0.16 * z + 0.01 * Math.cos(turn(x, z, 0.4) * TAU * 3),
  belt: [0, 0.275, -0.02], box: { min: [-0.33, -0.03, -0.36], max: [0.33, 0.88, 0.34] },
});

const HOLE: { at: V3; half: V3 } = { at: [0, 0.095, 0.15], half: [0.082, 0.108, 0.125] };
/** Kapuze um den Halsansatz: hinten hängt der Zipfel, vorn ist sie offen. */
function hood({ sdf, sculpt }: Kit): Shape {
  const round = sculpt.join([{ shape: sdf.egg([0, 0.112, 0.004], [0.122, 0.144, 0.136]) }, { shape: sdf.egg([0, 0.104, 0.075], [0.112, 0.138, 0.11]), k: 0.05 }, { shape: sdf.limb([[0, 0.185, -0.05], [0, 0.125, -0.135], [0, 0.045, -0.155]], [0.085, 0.056, 0.03], 0.03), k: 0.07 }, { shape: sdf.egg([0, 0.0, -0.012], [0.138, 0.05, 0.128]), k: 0.045 }]);
  // Vorn gerade abgeschnitten: Der Rand läuft von der Stirn schräg zum Kinn, im Profil steht nichts vor
  const shell: Shape = (x, y, z) => Math.max(round(x, y, z), z - 0.118 - 0.16 * (y - 0.1) + 0.5 * x * x);
  const pull: Shape = (x, y, z) => (Math.atan2(x, y - 0.1) / TAU) * 6 + 0.35 * Math.sin(z * 9);
  return sculpt.join([{ shape: sculpt.drapery(shell, pull, (_x, _y, z) => 0.0065 * step(0.11, 0.03, z) * step(-0.12, -0.03, z)) }, { shape: sdf.egg(HOLE.at, HOLE.half), cut: true, k: 0.01 }]);
}

/** Sucht die Oberfläche von außen: Abstand von der Achse in Richtung `way`. */
const reach = (shape: Shape, [x, y, z]: V3, way: V3): number => { let r = 0.5; for (let i = 0; i < 60; i++) { const d = shape(x + way[0] * r, y + way[1] * r, z + way[2] * r); if (d < 2e-4) break; r -= Math.min(d * 0.7, 0.02); } return r; };

function build(kit: Kit, pose: Pose): Coat {
  const { sdf, sculpt } = kit, cut = pose === "steht" ? standing(kit) : kneeling(kit), folds: Shape = (x, y, z) => cut.pleats * turn(x, z - cut.belt[2], 1.3) + 0.5 + 0.22 * Math.sin(y * 5 + 4 * x);
  const skirt = sculpt.drapery(cut.body, folds, cut.deep), body: Shape = (x, y, z) => Math.max(skirt(x, y, z), cut.hem(x, y, z) - y);
  const ripple: Shape = (x, y, z) => 9 * turn(x, z - cut.neck[2] * 0.5, 3.1) + 0.15 * Math.sin(y * 9), over = sculpt.drapery(cut.cape, ripple, (_x, y) => 0.016 * step(cut.neck[1] - 0.03, cut.neck[1] - 0.28, y)), cape: Shape = (x, y, z) => Math.max(over(x, y, z), cut.rim(x, y, z) - y);
  const sleeve = (s: number): SculptPart => ({ shape: sculpt.drapery(sdf.limb(cut.arms.map(([x, y, z]): V3 => [s * x, y, z]), [0.05, 0.062, 0.062, 0.058, 0.056], 0.03), (x, y, z) => (y - 0.6 * z + s * 0.3 * x) / 0.052 + 0.3 * Math.sin(x * 21 + z * 9), () => 0.009), k: 0.018 });
  const cap = sculpt.posed(hood(kit), cut.neck, [cut.bow, 0, 0]), { min, max } = cut.box, mesh = (parts: SculptPart[], lo: V3, hi: V3, triangles: number, cell: number, weight?: (x: number, y: number, z: number) => number) => sculpt.mesh(sculpt.join(parts), { min: lo, max: hi, triangles, cell, ...(weight && { weight }) });
  const coat = mesh([{ shape: body }, sleeve(1), sleeve(-1)], min, max, 4300, 0.015, (_x, _y, z) => (z > 0.1 ? 0.5 : 1)), collar = mesh([{ shape: cape }], min, max, 2400, 0.011, (x, y, z) => (y < cut.rim(x, y, z) + 0.03 ? 3 : 1) * (z > 0.1 ? 0.5 : 1));
  const [, ny, nz] = cut.neck, top = mesh([{ shape: cap }], [-0.18, ny - 0.1, nz - 0.27], [0.18, ny + 0.31, nz + 0.28], 2600, 0.011);
  // Malen: Täler dunkel, Rücken hell, Saum staubig, in der Kapuze schwarz
  const shade = (g: BufferGeometry, at: Shape, depth: Shape) => { kit.paint(g, { tone: -0.85, where: ([x, y, z]) => (1 - sculpt.pleat(at(x, y, z))) * clamp(depth(x, y, z) / 0.03) }); kit.paint(g, { tone: 0.35, where: ([x, y, z]) => 0.6 * noise(x * 9, y * 5, z * 9) }); g.userData.painted = true; return g; };
  shade(coat, folds, cut.deep); kit.paint(coat, { dirt: 0.5, tone: -0.4, where: ([x, y, z]) => step(0.14, 0.02, y - cut.hem(x, y, z)) * (0.4 + 0.6 * noise(x * 14, 3, z * 14)) });
  shade(collar, ripple, () => 0.016); kit.paint(collar, { wear: 0.5, tone: 0.4, where: ([x, y, z]) => step(0.022, 0.006, y - cut.rim(x, y, z)) });
  const lean = (cut.bow * Math.PI) / 180, local = ([x, y, z]: V3): V3 => { const v = y - ny, w = z - nz; return [x, v * Math.cos(lean) + w * Math.sin(lean), w * Math.cos(lean) - v * Math.sin(lean)]; };
  shade(top, () => 0, () => 0); kit.paint(top, { tone: -1, dirt: 0.3, where: (p) => { const [x, y, z] = local(p), d = Math.hypot((x - HOLE.at[0]) / HOLE.half[0], (y - HOLE.at[1]) / HOLE.half[1], (z - HOLE.at[2]) / HOLE.half[2]); return step(1.1, 1.0, d); } });
  const face = kit.place(kit.paint(kit.lathe([[0, -0.02], [0.045, 0.005], [0.066, 0.07], [0.068, 0.12], [0, 0.18]], { segments: 14, bevel: 0 }), { tone: -1, dirt: 0.2 }), { at: [0, ny + (cut.bow > 20 ? 0.005 : 0), nz - 0.012], rotate: [cut.bow, 0, 0] });
  // Das Licht kommt am Platz von links: Diese Seite wird heller, die abgewandte fast schwarz. Die Reihen stehen fest, also gilt das immer.
  const lit = (n: readonly number[]) => n[0]! * 0.86 + n[1]! * 0.42 + n[2]! * 0.16;
  for (const g of [coat, collar, top]) { kit.paint(g, { tone: -1, where: (_p, n) => step(0.2, -0.4, lit(n)) }); kit.paint(g, { tone: 1, where: (_p, n) => 0.95 * step(0.25, 0.8, lit(n)) }); }
  // Rückengurt, auf dem Mantel gebogen, mit zwei Knöpfen
  const wrap = (long: number, x: number): { way: V3; r: number } => { const a = Math.PI + x / long, way: V3 = [Math.sin(a), 0, Math.cos(a)]; return { way, r: reach(cut.body, cut.belt, way) }; }, LONG = 0.15;
  const strap = kit.paintWear(kit.deform(kit.refine(kit.bevelBox(0.29, 0.03, 0.006, { bevel: 0.002, segments: 1, rim: 0 }), 0.02), (p) => { const { way, r } = wrap(LONG, p.x), z = r + 0.006 + p.z; p.set(cut.belt[0] + way[0] * z, cut.belt[1] + p.y, cut.belt[2] + way[2] * z); }), { amount: 0.4, radius: 0.004, dirt: 0.2 });
  const knob = kit.lathe([[0, 0], [0.012, 0], [0.012, 0.003], [0.009, 0.005], [0, 0.004]], { segments: 12, bevel: 0 }), buttons = [-1, 1].map((s) => { const { way, r } = wrap(LONG, s * 0.125), z = r + 0.0085; return kit.place(knob.clone(), { at: [way[0] * z, cut.belt[1], cut.belt[2] + way[2] * z], up: way }); });
  const shoe = kit.paint(kit.bevelBox(0.082, 0.07, 0.24, { bevel: 0.02, segments: 1, rim: 0 }), { tone: -0.6, dirt: 0.3 }), shoes = [-1, 1].map((s) => (pose === "steht" ? kit.place(shoe.clone(), { at: [s * 0.078, 0.035, -0.005], rotate: [0, s * 7, 0] }) : kit.place(shoe.clone(), { at: [s * 0.07, 0.03, -0.215], rotate: [8, s * -9, 0], scale: 0.8 })));
  // Von Hand abgenutzt: Von selbst bekäme jeder Platz andere Knöpfe
  const brass = kit.paint(kit.merge(...buttons), { wear: 0.35 });
  brass.userData.painted = true;
  return { cloth: kit.merge(coat, collar, top), hide: kit.merge(face, strap, ...shoes), brass };
}

/** Drehung in Grad und Größe je Platz. Nur so viel, dass die Reihen nicht wie gestempelt stehen. */
export const PLACES: readonly { turn: number; size: number }[] = [
  { turn: 2, size: 1.01 }, { turn: -3, size: 0.99 }, { turn: 3, size: 1 }, { turn: -2, size: 1.01 }, { turn: 3, size: 0.99 }, { turn: -2, size: 1 }, { turn: 2, size: 0.99 }, { turn: 3, size: 1.01 }, { turn: -3, size: 1 },
];
const PADDING = 0.04;
const made = new Map<Pose, Coat>();
/** Beide Haltungen sind in Lebensgröße gebaut, die Betenden etwas kleiner: nicht größer als die Spielfigur mit Mütze. */
const TALL = 0.95;
/** Ein Platz in der Menge. `poses`: welche Haltungen es dort gibt. */
export function worshipper(kit: Kit, number: number, poses: readonly Pose[]) {
  kit.ambient({ distance: 0.25, detail: 0 });
  const { turn: rotate, size } = PLACES[number - 1]!;
  return kit.group(
    ...poses.map((pose) => {
      const coat = made.get(pose) ?? build(kit, pose), set = (g: BufferGeometry) => kit.place(g, { rotate: [0, 180 + rotate, 0], scale: size * TALL });
      made.set(pose, coat);
      return kit.part(`${pose}-${number}`, kit.mesh(set(coat.cloth), "stoff"), kit.mesh(set(coat.hide), "gummi"), kit.mesh(set(coat.brass), "messing"));
    }),
    kit.hotspot(`hotspot-mantel-${number}`, kit.place(kit.bevelBox(0.46 + PADDING, 1.58 + PADDING, 0.34 + PADDING, { bevel: 0 }), { at: [0, 0.79 + PADDING / 2, 0] })),
  );
}
