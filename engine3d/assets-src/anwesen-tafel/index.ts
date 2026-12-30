// Die Tafel des Salons: weißes Leinen bis auf den Boden, frisch gemangelt. Die Bügelfalten laufen in gleichen Abständen über die Platte und
// die Seiten hinunter, an den Ecken liegt das Tuch in spitzen Taschen. Ursprung: Tischmitte am Boden. Unter das Tuch sieht keine Kamera.
import type { BufferGeometry } from "three";
import { TABLE } from "../anwesen-gedeck/plan.ts";
import { finer } from "../kit/finer.ts";
import { defineAsset, type Kit } from "../kit/index.ts";
import { finish, type V2, type V3 } from "../kit/solid.ts";
import { linen } from "../krankenfluegel-bett-1/bedding.ts";

/** Felder zwischen den Bügelfalten längs und quer, Höhe, Tiefe und halbe Breite einer Falte, Rundung der Tischkante, Saum über dem Boden */
const FOLDS = { x: 8, z: 4, high: 0.0022, deep: 0.005, half: 0.012 } as const, R = 0.011, FLOOR = 0.004, HEM = 0.055;
const IN: V2 = [TABLE.x - R - 0.004, TABLE.z - R - 0.004];

/** Falten abwechselnd nach oben und nach unten geknickt, die mittlere steht hoch */
const lines = (half: number, n: number): number[] => Array.from({ length: n - 1 }, (_, i) => -half + ((i + 1) * 2 * half) / n);
const crease = (s: number, half: number, n: number): number => lines(half, n).reduce((sum, c, i) => sum + (i % 2 === (n / 2 - 1) % 2 ? FOLDS.high : -FOLDS.deep) * Math.max(0, 1 - Math.abs(s - c) / FOLDS.half) ** 1.4, 0);
/** Wo sich zwei Falten kreuzen, gilt die stärkere: Das Tuch bleibt unter Tellern und Besteck, keine Falte sticht hindurch. */
const stronger = (a: number, b: number): number => (Math.abs(a) > Math.abs(b) ? a : b);
/** Zwischen zwei Falten steht das Tuch einen Hauch höher */
const puff = (s: number, half: number, n: number): number => Math.sin(((s + half) / (2 * half)) * n * Math.PI) ** 2;
/** Stützstellen: eng an jeder Falte, dazwischen `per` Punkte je Feld */
function stops(half: number, n: number, per: number): number[] {
  const folds = lines(half, n), wide = (2 * half) / n, between = Array.from({ length: n }, (_, i) => Array.from({ length: per }, (_, k) => -half + wide * (i + (k + 1) / (per + 1)))).flat();
  return [...new Set([-half, half, ...between, ...folds.flatMap((c) => [-1, -0.4, 0, 0.4, 1].map((k) => c + k * FOLDS.half))])].sort((a, b) => a - b);
}
/** Netz aus Zeilen und Spalten, Vorderseite dort, wo Spalte × Zeile hinzeigt */
function grid(cols: number, rows: number, at: (i: number, j: number) => V3): BufferGeometry {
  const points: number[] = [], index: number[] = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) points.push(...at(i, j));
  for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cols - 1; i++) { const a = j * cols + i, b = a + 1, c = a + cols, d = c + 1; index.push(...((i + j) % 2 ? [a, c, b, b, c, d] : [a, c, d, a, d, b])); }
  return finish({ points, index }, { crease: 70 });
}
function top(): BufferGeometry {
  const X = stops(IN[0], FOLDS.x, 4), Z = stops(IN[1], FOLDS.z, 3), y = (x: number, z: number) => TABLE.y + stronger(crease(x, IN[0], FOLDS.x), crease(z, IN[1], FOLDS.z)) + 0.0016 * puff(x, IN[0], FOLDS.x) * puff(z, IN[1], FOLDS.z);
  return grid(X.length, Z.length, (i, j) => [X[i]!, y(X[i]!, Z[j]!), Z[j]!]);
}
/** Wie weit das Tuch bei `low` (0 Kante, 1 Boden) vor der Tischkante hängt: unten in flachen, überall gleichen Wellen */
const hang = (s: number, half: number, n: number, low: number): number => 0.9 * crease(s, half, n) * (1 - 0.4 * low) + 0.013 * low ** 1.3 * (puff(s, half, n) - 0.35) + 0.004 * low;
/** Eine Seite von der Tischkante bis zum Boden, außen ist +Z. `half` ist ihre halbe Länge, `out` der Abstand der Kante von der Mitte. */
function side(half: number, n: number, out: number, per: number): BufferGeometry {
  const S = stops(half, n, per), bend = [0, 0.25, 0.5, 0.75, 1].map((t) => (t * Math.PI) / 2), drop = [0.03, 0.09, 0.2, 0.34, 0.48, 0.6, TABLE.y - R - HEM - 0.005, TABLE.y - R - HEM, TABLE.y - R - HEM + 0.004, TABLE.y - R - 0.004, TABLE.y - R - FLOOR];
  const tall = TABLE.y - R - FLOOR, at = (s: number, j: number): V3 => {
    const e = Math.abs(s) > half - 1e-6 ? Math.sign(s) : 0, a = bend[j];
    if (a !== undefined) return [s + e * R * Math.sin(a), TABLE.y - R + Math.cos(a) * R + crease(s, half, n) * Math.cos(a), out + Math.sin(a) * R + hang(s, half, n, 0) * Math.sin(a)];
    const d = drop[j - bend.length]!, low = d / tall, seam = d > TABLE.y - R - HEM ? 0.0016 : 0;
    return [s + e * (R + 0.006 * low), TABLE.y - R - d, out + R + hang(s, half, n, low) + seam];
  };
  return grid(S.length, bend.length + drop.length, (i, j) => at(S[i]!, j));
}
/** Im Knick ist das Leinen grauer. `of` ist die Achse, über die die Falten laufen. */
const pressed = (kit: Kit, g: BufferGeometry, axes: readonly { of: 0 | 2; half: number; n: number }[]): BufferGeometry =>
  kit.paint(linen(kit, g, 0.04), { tone: 0.2, dirt: 0.82, where: (p) => 0.75 * axes.reduce((most, { of, half, n }) => Math.max(most, ...lines(half, n).map((c) => Math.max(0, 1 - Math.abs(p[of] - c) / (FOLDS.half * 0.6)))), 0) });
/** Tasche an der Ecke: ein Dreieck, oben spitz, unten 15 cm breit, das flach auf der Längsseite liegt. `s` ist die Seite der Ecke. */
function pocket(kit: Kit, s: 1 | -1): BufferGeometry {
  const high = TABLE.y - R - 0.012 - FLOOR, flap = kit.extrude(s > 0 ? [[0, high], [-0.15, 0], [0, 0]] : [[0, high], [0, 0], [0.15, 0]], { depth: 0.004, bevel: 0.0014, segments: 2, rim: 0 });
  // Unten hängt das Tuch weiter vor, die Tasche liegt immer obenauf
  return kit.place(kit.deform(kit.refine(flap, 0.12), (p) => { const low = 1 - p.y / high; p.z += 0.0115 * low ** 1.3; p.x += s * 0.006 * low; }), { at: [s * (IN[0] + R), FLOOR, IN[1] + R + 0.001] });
}
export default defineAsset({
  id: "anwesen-tafel",
  budget: { triangles: 16000, size: [5.64, 0.77, 1.35], tolerance: 0.05 },
  build(kit) {
    kit.ambient({ growth: 0.05, distance: 0.12, wall: false });
    const X = { of: 0, half: IN[0], n: FOLDS.x } as const, Z = { of: 0, half: IN[1], n: FOLDS.z } as const, turn = (g: BufferGeometry, deg: number) => kit.place(g, { rotate: [0, deg, 0] });
    const long = pressed(kit, side(IN[0], FOLDS.x, IN[1], 4), [X]), short = pressed(kit, side(IN[1], FOLDS.z, IN[0], 3), [Z]), corners = ([1, -1] as const).map((s) => linen(kit, pocket(kit, s), 0.04));
    const cloth = [pressed(kit, top(), [X, { ...Z, of: 2 }]), long, turn(long, 180), turn(short, 90), turn(short, -90), ...corners.flatMap((g) => [g, turn(g, 180)])];
    // Das Korn von `stein` ist für Wände gemacht. Dreimal so fein liest es sich als Gewebe statt als Frottee.
    return kit.group(finer(kit, "leinen", 3, ...cloth.map((g) => { g.userData.painted = true; return kit.mesh(g, "stein"); })), kit.hotspot("hotspot-tisch", kit.place(kit.bevelBox(TABLE.x * 2, TABLE.y, TABLE.z * 2, { bevel: 0 }), { at: [0, TABLE.y / 2, 0] })));
  },
});
