// Außenhaut und Höhlung. Außen laufen dieselben Risse wie am alten Stein, aber leer: tiefe Spalten, auf dem Grund nur noch ein Faden Glut.
// Innen ist der Stein glatt ausgezehrt, Schale neben Schale, und auf manchem Grat dazwischen glimmt es noch.
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { clamp, smooth } from "../platz-huelle/plan.ts";
import { Heap, type Skin } from "../platz-mulde/body.ts";
import { cracks, CUT, profile } from "../platz-stein/cracks.ts";
import { along, type Cells, cells, overlay, pieces } from "../platz-stein/facets.ts";
import { veins } from "../platz-stein/veins.ts";
import { angleOf, AREA, around, closed, FLOOR, heightOf, HOME, inner, type P2, rimAt, ROUND, SCALE, SMOOTH, wallAt } from "./plan.ts";
import { type Sheet, spread, thread } from "./sheet.ts";

/** So tief (m am alten Stein) reicht der tiefste Abschlag, sonst bräche er durch die Wand. Grate bleiben, wo sie sind. */
const DEEPEST = 2.2, held = (v: number) => (v < 0 ? DEEPEST * (Math.exp(v / DEEPEST) - 1) : v);
/** Kein Riss reicht näher als `THIN` Meter an die Höhlung */
const THIN = 0.025;
const LEVELS = [CUT.chip, CUT.rim, CUT.foot] as const, over = (x: number, y: number) => heightOf(y) - rimAt(angleOf(x));
const middle = (c: readonly P2[]): P2 => [c.reduce((s, p) => s + p[0], 0) / c.length, c.reduce((s, p) => s + p[1], 0) / c.length];

/** `old` ist das Werkzeug von `platz-stein`: Nur damit kommen dieselben Risse heraus. */
export function outside(kit: Kit, old: Kit) {
  const { lines, near } = cracks(old, old.rng("incendium-nah")), roll = kit.rng("schale"), box = AREA as unknown as Cells["box"];
  const big = cells(roll, box, 9, 0.8, 4.4, along(0.05, [0.9, -0.44], 0.35)), small = cells(roll, box, 3, 0.45, 1.3, along(0.09, [0.95, 0.3], 0.4)), tiny = cells(roll, box, 1.35, 0.62, 0.35, along(0.42, [0.93, -0.36], 0.5));
  const calm = (x: number, y: number) => smooth(SMOOTH.wide, SMOOTH.wide * 0.45, Math.hypot(x - SMOOTH.x, y - SMOOTH.y)), seen = (x: number) => Math.abs(x - HOME.x) < 34;
  const broken = (x: number, y: number) => (seen(x) ? smooth(1.3, 0.2, big.gap(x, y)) * smooth(0.4, 0.55, kit.noise(x * 0.3, y * 0.3, 33)) * (1 - calm(x, y)) : 0);
  /** Oberfläche ohne Risse, in Metern über dem Mantel */
  const height = (x: number, y: number) => { const b = broken(x, y), k = calm(x, y); return ((held(big.at(x, y)) * (1 - 0.55 * k) + held(small.at(x, y)) * (1 - 0.94 * k) + (b ? b * tiny.at(x, y) : 0)) * closed(angleOf(x))) / SCALE; };
  const at = (lift = 0) => (x: number, y: number): V3 => { const s = near(x, y), h = heightOf(y), off = height(x, y) - Math.min(0.1, profile(s.n, s.w) / SCALE); return around(angleOf(x), h, 1, Math.max(off, THIN - wallAt(h)) + lift); };
  const patches = overlay(big, small).flatMap(({ corners, one, two }) => {
    const mid = middle(corners), own = 0.6 * one.own + 0.4 * two.own;
    if (corners.every(([x, y]) => over(x, y) > 0) || corners.every(([x]) => Math.abs(angleOf(x)) > Math.PI)) return [];
    return [mid, ...corners].some(([x, y]) => broken(x, y) > 0.1) ? pieces(corners, tiny).map((p) => ({ corners: p.corners, own: 0.6 * own + 0.4 * p.flake.own })) : [{ corners, own }];
  });
  const value = (x: number, y: number) => near(x, y).n;
  const rock = (own: number, x: number, y: number, zone: number): Skin => {
    const low = smooth(0.35, 0, heightOf(y));
    if (zone === 0) return { tone: -0.72 + 1.15 * own + 0.12 * calm(x, y), dirt: 0.08 + 0.4 * low, wear: 0.22 * calm(x, y) };
    return zone === 1 ? { tone: 0.1 + 0.5 * own, dirt: 0, wear: 0.5 } : { tone: -1, dirt: zone === 2 ? 0.75 : 1 };
  };
  const body = new Heap(), size = (coarse: number) => (x: number, y: number) => Math.min(5.5, Math.max(0.6, coarse * near(x, y).mesh) + (seen(x) ? 0 : 2));
  for (const { corners, own } of patches) spread(body, corners, { at: at(), size: size(5), over, zones: { value, levels: LEVELS }, look: (x, y, zone) => rock(own, x, y, zone) });
  // Haarrisse: dieselben feinen Äste, alle erkaltet
  const hair: { x: number; y: number }[] = [], first = new Map<number, number>();
  veins(old, lines, near, (x, y) => height(x, y) * SCALE, ([x, y], _, __, triangles) => {
    const i = hair.push({ x, y }) - 1, keep = Math.abs(x - HOME.x) < 48 && over(x, y) < -0.02 && heightOf(y) > 0;
    if (keep) first.set(i, body.corner(around(angleOf(x), heightOf(y), 1, height(x, y) + 0.0025), around(angleOf(x), 0, 0, 1), { tone: -1, dirt: 1 }));
    for (let k = 0; triangles && k < triangles.length; k += 3) { const t = [0, 1, 2].map((j) => first.get(i + triangles[k + j]!)); if (t.every((v) => v !== undefined)) body.triangle(t[0]!, t[1]!, t[2]!); }
  });
  /** Grund der Risse bis `level` halbe Breiten, wo `where` es zulässt. `fine`: Maschen, kleiner ist feiner */
  const core = (level: number, fine: number, where: (x: number, y: number) => boolean, skin: Skin): Heap => {
    const heap = new Heap(), sheet: Sheet = { at: at(0.004), size: size(fine), over: (x, y) => over(x, y) + 0.02, zones: { value, levels: [level] }, look: (x, y, zone) => (zone && where(x, y) ? skin : undefined) };
    for (const { corners } of patches) if (corners.some(([x, y]) => near(x, y).d < 2)) spread(heap, corners, sheet);
    return heap;
  };
  return { body, core, at: at(), /** Haut ohne Risse */ skin: (x: number, y: number) => around(angleOf(x), heightOf(y), 1, height(x, y)) };
}

/** Höhlung in Metern: x ist der Weg um die Achse ab der Rückwand, y die Höhe. Die Naht liegt vorn, dort sieht niemand hin. */
const TURN = 0.55, back = (x: number) => Math.PI - x / TURN;
export function inside(kit: Kit) {
  const roll = kit.rng("hoehlung"), wide = Math.PI * TURN, scoops = cells(roll, [-wide, FLOOR - 0.05, wide, 2.2], 0.19, 0.28, 0.03, along(2.6, [0.5, 1], 0.6));
  const at = (lift: number) => (x: number, y: number): V3 => { const deep = Math.min(0.05, scoops.at(x, y)) * smooth(wide, wide - 0.15, Math.abs(x)); return around(back(x), y, inner(y), -lift - 0.9 * deep); };
  const tiles: P2[][] = [], side = 0.4;
  for (let y = FLOOR - 0.05; y < 2.2; y += side) for (let x = -wide; x < wide - 1e-6; x += (2 * wide) / 9) tiles.push([[x, y], [x + (2 * wide) / 9, y], [x + (2 * wide) / 9, y + side], [x, y + side]]);
  const patches = tiles.flatMap((t) => pieces(t, scoops)), top = (x: number, y: number) => y - rimAt(back(x)), wall = new Heap();
  // Von x aus läuft der Winkel rückwärts: Die Fläche zeigt damit schon zur Achse.
  for (const { corners, flake } of patches) spread(wall, corners, { at: at(0), size: () => 0.12, over: top, look: (_, y) => ({ tone: -1 + 0.35 * flake.own + 0.25 * smooth(0.3, 0, -top(_, y)), dirt: 0.55 - 0.3 * flake.own }) });
  /** Kein Grat glimmt schnurgerade */
  const stray = (x: number, y: number): P2 => [x + 0.035 * (kit.noise(x * 14, y * 14, 71) - 0.5), y + 0.035 * (kit.noise(x * 14, y * 14, 72) - 0.5)];
  /** Glut auf den Graten zwischen den Schalen. `much`: wie viele davon, `half`: halbe Breite */
  const net = (much: number, half: number, skin: Skin): Heap => {
    const heap = new Heap(), wideAt = (x: number, y: number) => { const w = smooth(1 - much, 1.12 - much, kit.noise(x * 3.1, y * 3.1, 61)) * smooth(0.02, 0.16, -top(x, y)); return w > 0.12 ? half * w * Math.max(0.12, 2.6 * kit.noise(x * 19, y * 19, 5) - 0.6) : 0; };
    for (const { corners } of patches) corners.forEach((a, i) => {
      const b = corners[(i + 1) % corners.length]!, long = Math.hypot(b[0] - a[0], b[1] - a[1]), many = Math.max(2, Math.round(long / 0.025));
      // Jeder Grat gehört zu zwei Schalen, eine genügt. Kanten entlang der Achsen sind nur Nähte des Rasters.
      if (long < 0.03 || a[0] > b[0] || Math.abs(a[1] - b[1]) < 1e-6 || Math.abs(a[0] - b[0]) < 1e-6) return;
      thread(heap, Array.from({ length: many + 1 }, (_, k) => stray(a[0] + ((b[0] - a[0]) * k) / many, a[1] + ((b[1] - a[1]) * k) / many)), wideAt, { at: at(0.004), look: () => skin });
    });
    return heap;
  };
  return { wall, net, at: at(0) };
}

/** Bruchkante zwischen außen und innen: grob, kantig, etwas heller als die Haut */
export function rim(kit: Kit, outer: (x: number, y: number) => V3, hollow: (x: number, y: number) => V3): Heap {
  const heap = new Heap(), roll = kit.rng("bruchkante"), many = 170, mix = (a: V3, b: V3, t: number, y: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + y, a[2] + (b[2] - a[2]) * t];
  const rows = Array.from({ length: many }, (_, i): V3[] => {
    const a = ((i + 0.6 * roll()) / many) * 2 * Math.PI - Math.PI, y = rimAt(a), o = outer(a * ROUND * SCALE + HOME.x, y * SCALE + HOME.y), n = hollow((Math.PI - ((a + 2 * Math.PI) % (2 * Math.PI))) * TURN, y);
    return [mix(o, n, 0.02, -0.05), mix(o, n, -0.02, 0.002), mix(o, n, 0.25 + 0.2 * roll(), 0.015 - 0.05 * roll()), mix(o, n, 0.6 + 0.2 * roll(), 0.02 - 0.06 * roll()), mix(o, n, 1.015, 0.001), mix(o, n, 0.99, -0.05)];
  });
  rows.forEach((p, i) => {
    const q = rows[(i + 1) % many]!, tone = -0.3 + 0.7 * roll();
    for (let k = 0; k < p.length - 1; k++) for (const t of [[p[k]!, q[k]!, q[k + 1]!], [p[k]!, q[k + 1]!, p[k + 1]!]]) {
      const [u, v] = [1, 2].map((j) => t[j]!.map((c, d) => c - t[0]![d]!)) as [number[], number[]], n = [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!], l = Math.hypot(...n) || 1;
      const ids = t.map((c) => heap.corner(c, n.map((v) => v / l) as unknown as V3, { tone: tone + 0.15 * roll(), dirt: 0.05, wear: 0.3 }));
      heap.triangle(ids[0]!, ids[1]!, ids[2]!);
    }
  });
  return heap;
}
/** Asche auf dem Grund der Höhlung */
export function ash(kit: Kit): Heap {
  const heap = new Heap(), rings = 9, round = 40, ids: number[][] = [];
  for (let r = 0; r <= rings; r++) ids.push(Array.from({ length: round }, (_, i) => {
    const a = (i / round) * 2 * Math.PI, [x, , z] = around(a, FLOOR, inner(FLOOR) * 1.12 * (r / rings), 0), y = FLOOR + 0.05 + 0.05 * (r / rings) ** 2 + 0.035 * (kit.noise(x * 7, z * 7, 3) - 0.5);
    return heap.corner([x, y, z], [0, 1, 0], { tone: clamp(-0.5 + 0.7 * kit.noise(x * 9, z * 9, 8), -1, 1), dirt: 0.2 });
  }));
  for (let r = 0; r < rings; r++) for (let i = 0; i < round; i++) { const j = (i + 1) % round, [a, b, c, d] = [ids[r]![i]!, ids[r]![j]!, ids[r + 1]![i]!, ids[r + 1]![j]!]; heap.triangle(a, c, d); heap.triangle(a, d, b); }
  return heap;
}
