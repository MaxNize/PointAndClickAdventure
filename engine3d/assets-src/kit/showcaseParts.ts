// Einzelteile der Vitrinen: Füße, Schürze, Samtpolster, Messingbeschläge, Schlösser, Schild, Leuchtleiste. Kein Teil von
// `kit`. Nichts hier kennt eine einzelne Vitrine, den Zusammenbau macht showcase.ts.
import type { BufferGeometry } from "three";
import { studs } from "./fittings.ts";
import { border, onSide, sides, spindle, type Plan, type Side } from "./joinery.ts";
import { finish, type Soup, type V2, type V3 } from "./solid.ts";
import { facesFront } from "./statue.ts";
import type { Kit } from "./types.ts";

/** Blech: gefaster Umriss mit 28 Dreiecken beim Rechteck. */
export const sheet = (kit: Kit, outline: readonly V2[], depth: number, bevel = 0.0012): BufferGeometry => kit.extrude(outline, { depth, bevel, segments: 1, rim: 0 });
export const oblong = (w: number, h: number): V2[] => [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];
const ngon = (r: number, n: number, start = 0): V2[] => Array.from({ length: n }, (_, i): V2 => { const a = start + (i / n) * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r]; });

export type FootStyle = "kugel" | "kreisel" | "sabot";
/** Oberkante der Füße, Unterkante der Fußleiste. */
export const FOOT = 0.142;
const FEET: Record<FootStyle, { wood: V2[]; brass: V2[] }> = {
  // Gedrückte Kugel auf Teller, Messingring im Hals
  kugel: { wood: [[0, 0], [0.036, 0], [0.042, 0.007], [0.034, 0.016], [0.05, 0.027], [0.063, 0.046], [0.065, 0.062], [0.057, 0.083], [0.036, 0.099], [0.034, 0.112], [0.047, 0.118], [0.05, 0.127], [0.046, 0.134], [0.052, FOOT], [0, FOOT]], brass: [[0.03, 0.099], [0.0385, 0.1], [0.041, 0.1055], [0.0385, 0.111], [0.03, 0.112]] },
  // Kreisel auf Messingkugel, wie eine Kompassdose von unten
  kreisel: { wood: [[0, 0.036], [0.017, 0.036], [0.023, 0.043], [0.02, 0.051], [0.031, 0.068], [0.048, 0.092], [0.05, 0.103], [0.044, 0.111], [0.031, 0.115], [0.031, 0.12], [0.046, 0.126], [0.049, 0.134], [0.047, FOOT], [0, FOOT]], brass: [[0, 0], [0.018, 0.001], [0.029, 0.01], [0.031, 0.02], [0.025, 0.032], [0.014, 0.038], [0, 0.038]] },
  // Schlanker Kegel im Messingschuh
  sabot: { wood: [[0, 0.036], [0.019, 0.036], [0.028, 0.094], [0.0285, 0.101], [0.021, 0.106], [0.021, 0.11], [0.035, 0.117], [0.0375, 0.125], [0.034, 0.132], [0.041, FOOT], [0, FOOT]], brass: [[0, 0], [0.015, 0], [0.0195, 0.005], [0.0215, 0.032], [0.0245, 0.034], [0.0245, 0.04], [0, 0.04]] },
};
export const foot = (kit: Kit, style: FootStyle, at: V2): { wood: BufferGeometry; brass: BufferGeometry } => {
  const put = (g: BufferGeometry) => kit.place(g, { at: [at[0], 0, at[1]] }), { wood, brass } = FEET[style];
  return { wood: put(spindle(kit, wood, style === "sabot" ? 9 : 12)), brass: put(kit.lathe(brass, { segments: 9, bevel: 0, crease: 44 })) };
};

/** Geschweifte Schürze unter der Fußleiste. `line` gibt je Anteil 0 bis 1 von der Mitte zum Ende, wie tief sie hängt. */
export function apron(kit: Kit, s: Side, line: readonly V2[]): BufferGeometry {
  const half = s.length / 2, low = [...line].map(([t, drop]): V2 => [t * half, -drop]), outline: V2[] = [...[...low].reverse().map(([x, y]): V2 => [-x, y]), ...low.filter(([x]) => x > 0), [half, 0.004], [-half, 0.004]];
  return onSide(kit, s, kit.extrude(outline, { depth: 0.018, bevel: 0.003, segments: 1, rim: 0, along: "x" }), 0, FOOT, -0.018);
}

/**
 * Samtpolster über den ganzen Grundriss: gerollter Rand, Oberkante `top`. `shape(x, z)` drückt Falten, Knöpfe oder Mulden hinein
 * (Meter nach unten). `cell` ist die Maschenweite, höchstens ein Viertel der Faltenbreite.
 */
export function cushion(plan: Plan, top: number, low: number, shape: (x: number, z: number) => number, cell = 0.05): BufferGeometry {
  const roll = [0, 0.006, 0.022, 0.055], b = plan.d / 2, cut = plan.cut ?? 0, soup: Soup = { points: [], index: [] };
  const lines = (half: number, count: number) => { const inner = half - roll[3]; return [...roll.map((r) => -half + r), ...Array.from({ length: count - 1 }, (_, i) => -inner + (2 * inner * (i + 1)) / count), ...[...roll].reverse().map((r) => half - r)]; };
  const nx = Math.round((plan.w - 0.11) / cell), zs = lines(b, Math.round((plan.d - 0.11) / cell)), wide = (z: number) => plan.w / 2 - Math.max(0, Math.abs(z) - (b - cut));
  const cols = lines(plan.w / 2, nx).length;
  for (const z of zs) lines(wide(z), nx).forEach((x) => {
    const edge = Math.min(wide(z) - Math.abs(x), b - Math.abs(z)), t = 1 - Math.min(1, Math.max(0, edge) / roll[3]), ease = Math.min(1, edge / 0.09);
    soup.points.push(x, low + (top - low) * Math.sqrt(Math.max(0, 1 - t * t)) - shape(x, z) * ease, z);
  });
  for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < cols - 1; i++) { const a = j * cols + i, c = a + cols; soup.index.push(...((i + j) % 2 ? [a, c, c + 1, a, c + 1, a + 1] : [a, c, a + 1, a + 1, c, c + 1])); }
  return finish(soup, { crease: 80 });
}

/** Samtpolster in Strahlen: Falten laufen von `inner` Metern um die Mitte bis zum gerollten Rand. Zwei Spalten je Falte. */
export function sunburst(plan: Plan, top: number, low: number, inner: number, folds = 44): BufferGeometry {
  const soup: Soup = { points: [], index: [] }, edges = sides(plan), n = folds * 2, rows = 7;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, dx = Math.sin(a), dz = Math.cos(a), far = Math.min(...edges.map((s) => { const v = dx * s.out[0] + dz * s.out[1]; return v > 1e-6 ? (s.a[0] * s.out[0] + s.a[1] * s.out[1]) / v : Infinity; }));
    const line: V2[] = [[inner, 0], [inner + (far - 0.05 - inner) * 0.3, 0.6], [inner + (far - 0.05 - inner) * 0.68, 1], [far - 0.05, 0.8], [far - 0.018, 0.35], [far - 0.004, 0], [far, 0]], drop = [0, 0, 0, 0, 0.18, 0.6, 1];
    line.forEach(([r, deep], k) => soup.points.push(dx * r, top - (top - low) * drop[k] - (i % 2 ? 0.0105 * deep : 0), dz * r));
  }
  for (let i = 0; i < n; i++) for (let k = 0; k < rows - 1; k++) { const a = i * rows + k, b = ((i + 1) % n) * rows + k; soup.index.push(a, a + 1, b + 1, a, b + 1, b); }
  return finish(soup, { crease: 80 });
}

/** Eckwinkel auf dem Deckelrahmen: folgt jeder Ecke des Grundrisses. Liegt in XZ auf y = 0. */
export function corners(kit: Kit, plan: Plan, arm: number, wide = 0.021): { plates: BufferGeometry[]; screws: V3[] } {
  const outer = sides(plan, 0.0085), inner = sides(plan, 0.0085 + wide), n = outer.length, plates: BufferGeometry[] = [], screws: V3[] = [];
  outer.forEach((s, i) => {
    const before = outer[(i + n - 1) % n], o = s.a, k = inner[i].a, to = (p: V2, d: V2, l: number): V2 => [p[0] + d[0] * l, p[1] + d[1] * l], back: V2 = [-before.dir[0], -before.dir[1]], mid = (p: V2, q: V2): V2 => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    const tip = (d: V2) => to(mid(to(o, d, arm), to(k, d, arm)), d, 0.011), ring = [o, to(o, s.dir, arm), tip(s.dir), to(k, s.dir, arm), k, to(k, back, arm), tip(back), to(o, back, arm)];
    plates.push(kit.place(sheet(kit, ring.map(([x, z]): V2 => [x, -z]), 0.0022, 0.0008), { rotate: [-90, 0, 0] }));
    for (const d of [s.dir, back]) { const p = to(mid(o, k), d, arm * 0.78); screws.push([p[0], 0.0022, p[1]]); }
  });
  return { plates, screws };
}

/** Säulchen in den Glaskanten: Basis, Schaft, Kapitell. */
export const post = (kit: Kit, h: number): BufferGeometry => kit.lathe([[0, 0], [0.0125, 0], [0.0125, 0.007], [0.0085, 0.012], [0.0075, 0.03], [0.0075, h - 0.026], [0.0105, h - 0.017], [0.0125, h - 0.008], [0.0125, h], [0, h]], { segments: 6, bevel: 0, crease: 64 });

/** Scharnier um X, Bolzen bei y = 0, z = 0: drei Gewerbe, zwei Lappen nach vorn (+Z). */
export function hinge(kit: Kit): BufferGeometry[] {
  const r = 0.0072, line: V2[] = [[0, -0.054], [0.0046, -0.05], [r, -0.0455], [r, -0.017], [0.0052, -0.0155], [r, -0.014], [r, 0.014], [0.0052, 0.0155], [r, 0.017], [r, 0.0455], [0.0046, 0.05], [0, 0.054]];
  return [kit.place(kit.lathe(line, { segments: 7, bevel: 0, crease: 62 }), { rotate: [0, 0, 90] }), kit.place(sheet(kit, oblong(0.082, 0.02), 0.0022), { rotate: [0, 180, 0], at: [0, -0.0145, 0.005] })];
}

export type LockStyle = "vorhang" | "dose" | "kasten";
/** Schloss am Deckelrand, Blick nach +Z, y = 0 ist die Fuge zwischen Deckel und Glas. */
export function lock(kit: Kit, style: LockStyle): { brass: BufferGeometry[]; ink: BufferGeometry[] } {
  // Schlüsselloch: Kreis und Bart in einem Umriss
  const slot: V2[] = [...ngon(0.0052, 8, -0.95).slice(0, 7), [-0.0034, -0.017], [0.0034, -0.017]];
  const keyhole = (y: number, z: number, s = 1): BufferGeometry[] => [kit.place(facesFront(sheet(kit, slot.map(([a, b]): V2 => [a * s, b * s]), 0.0008, 0)), { at: [0, y, z] })];
  if (style === "vorhang") {
    // Überfalle vom Deckel über den Kloben, darin das Vorhängeschloss
    const strap = sheet(kit, kit.roundCorners([[-0.015, -0.034], [0.015, -0.034], [0.019, 0.012], [-0.019, 0.012]], 0.006), 0.0035), bow = kit.tube([[-0.0125, -0.052, 0.012], [-0.0125, -0.034, 0.012], [0, -0.0215, 0.012], [0.0125, -0.034, 0.012], [0.0125, -0.052, 0.012]], 0.0032, { bend: 0.01, bendSegments: 2, radial: 6 });
    const body = kit.place(sheet(kit, kit.roundCorners([[-0.024, -0.03], [0.024, -0.03], [0.027, 0.014], [-0.027, 0.014]], 0.009), 0.017, 0.003), { rotate: [0, 0, 4], at: [0, -0.062, 0.0035] });
    return { brass: [strap, bow, body, kit.place(border(0.034, 0.03, 0.003, 0.0016), { rotate: [0, 0, 4], at: [0.0005, -0.069, 0.0205] })], ink: keyhole(-0.066, 0.0208) };
  }
  if (style === "dose") return { brass: [kit.place(kit.lathe([[0, 0], [0.034, 0], [0.034, 0.003], [0.029, 0.0055], [0.0265, 0.0035], [0.0205, 0.0035], [0.0185, 0.006], [0, 0.0066]], { segments: 22, bevel: 0, crease: 30 }), { rotate: [90, 0, 0], at: [0, -0.016, 0] }), kit.place(sheet(kit, kit.roundCorners([[-0.007, -0.006], [0.007, -0.006], [0.0035, 0.034], [-0.0035, 0.034]], 0.004), 0.0028), { rotate: [0, 0, 152], at: [0.002, -0.012, 0.0062] })], ink: keyhole(-0.015, 0.0068) };
  return { brass: [kit.place(sheet(kit, kit.roundCorners([[-0.045, -0.052], [-0.02, -0.046], [0, -0.058], [0.02, -0.046], [0.045, -0.052], [0.04, 0.01], [-0.04, 0.01]], 0.005), 0.004), { at: [0, 0, 0] }), kit.place(studs([-1, 1].flatMap((x) => [-0.04, -0.001].map((y): readonly [V3, V3] => [[x * 0.032, y, 0.004], [0, 0, 1]])), 0.0035), { at: [0, 0, 0] })], ink: keyhole(-0.018, 0.0043, 1.15) };
}

/** Schild: Messingplatte mit Rand, dunkel eingelegtes Feld, darauf die Schrift aus Messing. Dunkel auf Messing war auf dem angelaufenen Blech nicht zu lesen. Mitte im Ursprung, Rücken bei z = 0. */
export function plate(kit: Kit, label: readonly string[], letter = 0.027): { brass: BufferGeometry[]; ink: BufferGeometry[] } {
  const text = label.map((t, i) => kit.place(facesFront(kit.text7(t, { height: letter, depth: 0.0016, weight: 0.17, bevel: 0 })), { at: [0, -letter / 2 + ((label.length - 1) / 2 - i) * letter * 1.62, 0.0052] }));
  text.forEach((g) => g.computeBoundingBox());
  const w = Math.max(...text.map((g) => g.boundingBox!.max.x - g.boundingBox!.min.x)) + letter * 2.6, h = letter * (1.62 * label.length + 1.35), c = 0.014;
  const outline: V2[] = [[-w / 2 + c, -h / 2], [w / 2 - c, -h / 2], [w / 2, -h / 2 + c], [w / 2, h / 2 - c], [w / 2 - c, h / 2], [-w / 2 + c, h / 2], [-w / 2, h / 2 - c], [-w / 2, -h / 2 + c]];
  return { brass: [sheet(kit, outline, 0.004), kit.place(border(w - 0.012, h - 0.012, 0.0036, 0.0016), { at: [0, 0, 0.0039] }), studs([-1, 1].map((s): readonly [V3, V3] => [[s * (w / 2 - 0.019), 0, 0.005], [0, 0, 1]]), 0.0055), ...text], ink: [kit.place(facesFront(sheet(kit, outline.map(([x, y]): V2 => [x * (1 - 0.021 / w), y * (1 - 0.021 / h)]), 0.001, 0)), { at: [0, 0, 0.0042] })] };
}

/** Leuchtleiste: Milchglasstab in einer Messingrinne, entlang X. Unterkante bei y = 0, von vorn und hinten gleich zu sehen. */
export function strip(kit: Kit, length: number): { brass: BufferGeometry[]; glow: BufferGeometry } {
  const rail = kit.place(kit.extrude([[-0.013, 0], [0.013, 0], [0.011, 0.007], [-0.011, 0.007]], { depth: length, bevel: 0, rim: 0, center: true }), { rotate: [0, 90, 0] });
  const end = (x: number) => kit.place(sheet(kit, [[-0.015, 0], [0.015, 0], [0.013, 0.014], [0.007, 0.0215], [-0.007, 0.0215], [-0.013, 0.014]], 0.009), { rotate: [0, 90, 0], at: [x - 0.0045, 0, 0] });
  const rod = kit.tube([[-length / 2, 0.0105, 0], [length / 2, 0.0105, 0]], 0.0078, { radial: 10 });
  return { brass: [rail, end(length / 2), end(-length / 2), ...(length > 1 ? [end(0)] : [])], glow: rod };
}

/** Muschelgriff: halbe Schale mit Rand, offen nach unten, Mitte im Ursprung, Blick nach +Z. */
export function cup(w = 0.078, h = 0.03, out = 0.02): BufferGeometry {
  const soup: Soup = { points: [], index: [] }, n = 7, m = 3;
  for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI, r = j === 0 ? 1.13 : Math.cos(((j - 1) / (m - 1)) * Math.PI * 0.5) * 0.95 + 0.05, z = j === 0 ? 0 : 0.002 + out * Math.sin(((j - 1) / (m - 1)) * Math.PI * 0.5); soup.points.push(Math.cos(a) * r * (w / 2), Math.sin(a) * r * h, z); }
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; soup.index.push(a, a + 1, b + 1, a, b + 1, b); }
  return finish(soup, { crease: 40 });
}

/** Stern mit Graten, Blick nach +Z: `points` lange Spitzen, dazwischen kurze. Jede Spitze hat eine helle und eine dunkle Flanke. */
export function star(points: number, long: number, short: number, inner: number, high: number): BufferGeometry {
  const soup: Soup = { points: [], index: [] }, n = points * 2, at = (a: number, r: number, z: number): V3 => [Math.sin(a) * r, Math.cos(a) * r, z];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, half = Math.PI / n, tip = at(a, i % 2 ? short : long, 0.0004), l = at(a - half, inner, 0.0004), r = at(a + half, inner, 0.0004), k = soup.points.length / 3;
    soup.points.push(0, 0, high, ...tip, ...l, ...r); soup.index.push(k, k + 1, k + 2, k, k + 3, k + 1);
  }
  return finish(soup, { crease: 3 });
}
