// Die Zeichnung als Papiermodell: Jeder Punkt kennt seinen Ort im Blatt (Einheiten des SVG) und seinen Ort in der Rotunde.
// Dazwischen biegt sich die Wand mit fester Bogenlänge, der Boden klappt, die Kuppelblätter wachsen und neigen sich, was
// ausgeschnitten ist, tritt hervor. Gerechnet auf der CPU (rund 8.000 Punkte), damit Tests jede Lage prüfen können.
import { MathUtils } from "three";
import { EYE, FLOOR_LINE, SCALE, type Pose, type V3 } from "./timeline.ts";

/** Rund, knapp vor der Wand der GLB (Radius 6 um x 6, z 6), Kuppel darüber (assets-src/foyer-huelle/plan.ts) */
const MIDDLE = 6, RADIUS = 5.95, SPRING = 5.44, RISE = 5.0;
/** Länge eines Kuppelblatts vom Gesims bis zum Scheitel (m) */
const MERIDIAN = 8.6;
export const GORES = 16;
export const FOUNTAIN = { x: 6, z: 5.3, radius: 1.0, rim: 0.46 };

/** Türen der Zeichnung und ihre Winkel im Rund (Grad). Dahinter geht es in wahrer Länge weiter. */
const STOPS: readonly (readonly [number, number])[] = [[290, -62], [670, -32], [960, 0], [1250, 32], [1630, 62]];
const DEG_PER_UNIT = (SCALE / RADIUS) * MathUtils.RAD2DEG;
export function angleOf(x: number): number {
  const first = STOPS[0]!, last = STOPS.at(-1)!;
  if (x <= first[0]) return first[1] - (first[0] - x) * DEG_PER_UNIT;
  if (x >= last[0]) return last[1] + (x - last[0]) * DEG_PER_UNIT;
  const i = STOPS.findIndex((_, n) => x < STOPS[n + 1]![0]), [x0, a0] = STOPS[i]!, [x1, a1] = STOPS[i + 1]!;
  return a0 + ((a1 - a0) * (x - x0)) / (x1 - x0);
}
export function unitOf(deg: number): number {
  const first = STOPS[0]!, last = STOPS.at(-1)!;
  if (deg <= first[1]) return first[0] - (first[1] - deg) / DEG_PER_UNIT;
  if (deg >= last[1]) return last[0] + (deg - last[1]) / DEG_PER_UNIT;
  const i = STOPS.findIndex((_, n) => deg < STOPS[n + 1]![1]), [x0, a0] = STOPS[i]!, [x1, a1] = STOPS[i + 1]!;
  return x0 + ((x1 - x0) * (deg - a0)) / (a1 - a0);
}
/** Oberkante des gezeichneten Gesimses, im Original eine Kurve */
export const corniceAt = (x: number) => { const u = MathUtils.clamp(x / 1920, 0, 1); return 150 - 240 * u * (1 - u); };

const lerp = MathUtils.lerp, smoothstep = MathUtils.smoothstep;
/** Halbe Länge des Blatts und des ganzen Umfangs (m) */
const HALF_SHEET = 960 * SCALE, HALF_ROUND = (unitOf(180) - 960) * SCALE;

/** Fußpunkt der Wand an der Stelle `x` und die Richtung, in die sie dort zeigt */
function footAt(x: number, pose: Pose) {
  const reach = lerp(HALF_SHEET, HALF_ROUND, pose.spread), flat = MathUtils.clamp((x - 960) * SCALE, -reach, reach);
  // Was noch nicht ausgerollt ist, liegt auf der Kante des Blatts.
  const from = 960 + flat / SCALE, arc = lerp(flat, angleOf(from) * MathUtils.DEG2RAD * RADIUS, pose.bend), k = pose.bend / RADIUS;
  const turn = arc * k, wide = k < 1e-4 ? arc : Math.sin(turn) / k, deep = k < 1e-4 ? 0 : (1 - Math.cos(turn)) / k;
  return { x: MIDDLE + wide, z: (MIDDLE - RADIUS) * pose.bend + deep, turn, from };
}

export function wallPoint(x: number, y: number, pose: Pose): V3 {
  const foot = footAt(x, pose), top = corniceAt(foot.from), flat = (FLOOR_LINE - y) * SCALE, solid = (SPRING * (FLOOR_LINE - y)) / (FLOOR_LINE - top);
  return [foot.x, lerp(flat, solid, pose.bend), foot.z];
}

/** Blatt `k`, `side` −1 bis 1 quer, `m` Meter ab dem Gesims */
export function domePoint(k: number, side: number, m: number, pose: Pose): V3 {
  const middle = unitOf((k * 360) / GORES), x = unitOf(((k + side / 2) * 360) / GORES), base = footAt(x, pose), center = footAt(middle, pose), top = corniceAt(base.from);
  // Am Anfang endet das Blatt an der Oberkante der Zeichnung.
  const drawn = top * SCALE, along = Math.min(m, lerp(drawn, MERIDIAN, pose.grow(k))), closed = pose.close(k);
  const lift = (along / MERIDIAN) * (Math.PI / 2), slim = lerp(1, Math.cos(lift), Math.max(closed, smoothstep(along, 1.5, 2.8)));
  // Mitte des Blatts neigt sich nach innen, die Ränder folgen ihr.
  const reach = lift * closed, arc = MERIDIAN / (Math.PI / 2);
  const inward = closed < 1e-3 ? 0 : lerp((arc * (1 - Math.cos(reach))) / closed, RADIUS * (1 - Math.cos(lift)), closed);
  const up = closed < 1e-3 ? along : lerp((arc * Math.sin(reach)) / closed, RISE * Math.sin(lift), closed);
  const foot = lerp((FLOOR_LINE - top) * SCALE, SPRING, pose.bend);
  const bx = lerp(center.x, base.x, slim), bz = lerp(center.z, base.z, slim), turn = center.turn;
  // Im fertigen Rund liegt jeder Punkt auf der Kuppel, auch zwischen Mitte und Rand.
  const sx = MIDDLE + (base.x - MIDDLE) * Math.cos(lift), sz = MIDDLE + (base.z - MIDDLE) * Math.cos(lift), exact = closed * pose.bend;
  return [lerp(bx - Math.sin(turn) * inward, sx, exact), foot + up, lerp(bz + Math.cos(turn) * inward, sz, exact)];
}

/** Punkt des Blatts unterhalb der Bodenlinie. Liegt der Boden, deckt er sich aus `EYE` gesehen mit der Zeichnung. */
export function floorPoint(x: number, y: number, pose: Pose): V3 {
  const low = lerp(1080, 2600, pose.spread), side = lerp(960, 4000, pose.spread);
  const flatY = (Math.min(y, low) - FLOOR_LINE) * SCALE, flatX = MathUtils.clamp((x - 960), -side, side) * SCALE;
  const t = EYE[1] / (EYE[1] + flatY), depth = EYE[2] * (1 - t), a = pose.fold * (Math.PI / 2), len = lerp(flatY, depth, pose.fold);
  return [MIDDLE + flatX * lerp(1, t, pose.fold), -len * Math.cos(a), len * Math.sin(a)];
}

/** Stelle der Zeichnung, wie sie auf Wand und Boden gemalt ist */
const painted = (x: number, y: number, pose: Pose): V3 => (y < FLOOR_LINE ? wallPoint(x, y, pose) : floorPoint(x, y, pose));

export type Sheet = "wall" | "dome" | "floor" | "pillarLeft" | "pillarRight" | "railLeft" | "railRight" | "chandelier" | "fountain" | "putto" | "water";
/** Netz eines Teils: `draw` sind Einheiten der Zeichnung, `tile` 0 bis 1 im Muster außerhalb des Originals */
export type Piece = { name: Sheet; count: number; draw: Float32Array; tile: Float32Array; index: Uint32Array; /** Teile mit Rückseite */ double: boolean; place(pose: Pose, out: Float32Array): void };

function piece(name: Sheet, double: boolean, cols: number, rows: number, at: (u: number, v: number) => { draw: readonly [number, number]; tile?: readonly [number, number]; place(pose: Pose): V3 }): Piece {
  const points = Array.from({ length: (rows + 1) * (cols + 1) }, (_, i) => at((i % (cols + 1)) / cols, Math.floor(i / (cols + 1)) / rows));
  const index: number[] = [];
  // Umlauf so, dass die Vorderseite zum Betrachter zeigt: `u` nach rechts, `v` nach oben
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const a = r * (cols + 1) + c, b = a + cols + 1; index.push(a, a + 1, b + 1, a, b + 1, b); }
  return {
    name, double, count: points.length, index: new Uint32Array(index), draw: new Float32Array(points.flatMap((p) => [...p.draw])), tile: new Float32Array(points.flatMap((p) => [...(p.tile ?? [0, 0])])),
    place(pose, out) { points.forEach((p, i) => out.set(p.place(pose), i * 3)); },
  };
}

const mix = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
/** Etwas vor dem Blatt, sonst flimmert es */
const nearer = (p: V3, by = 0.02): V3 => [p[0], p[1], p[2] + by];

type Box = readonly [x0: number, y0: number, x1: number, y1: number];
/** Ausschnitte der Zeichnung je Teil, auch für die Bilder in drawing.ts */
export const BOXES = {
  pillarLeft: [436, 114, 564, 832], pillarRight: [1356, 114, 1484, 832], railLeft: [0, 810, 126, 1080], railRight: [1794, 810, 1920, 1080],
  chandelier: [852, 0, 1068, 190], fountain: [772, 840, 1148, 944], putto: [876, 664, 1044, 880], water: [872, 736, 1048, 878],
} satisfies Partial<Record<Sheet, Box>>;

/** Ausschnitt, der aus dem Blatt tritt. `stand`: Ort in der Rotunde zu einem Punkt der Zeichnung */
function cutout(name: keyof typeof BOXES, cols: number, rows: number, amount: (p: Pose) => number, stand: (x: number, y: number, pose: Pose) => V3, by = 0.02): Piece {
  const [x0, y0, x1, y1] = BOXES[name];
  return piece(name, true, cols, rows, (u, v) => {
    const x = lerp(x0, x1, u), y = lerp(y1, y0, v);
    return { draw: [x, y], place: (pose) => mix(nearer(painted(x, y, pose), by), stand(x, y, pose), amount(pose)) };
  });
}

const pillar = (name: "pillarLeft" | "pillarRight", middle: number, x: number) => {
  const size = SPRING / (828 - 122);
  return cutout(name, 14, 12, (p) => p.columns, (px, py) => {
    // Rund wie eine halbe Walze, damit die Kante beim Vorbeifahren nicht verschwindet
    const across = (px - middle) * size;
    return [x + across, Math.max(0, (828 - py) * size), 2.76 + Math.sqrt(Math.max(0, 0.42 ** 2 - across ** 2)) * 0.8];
  });
};
const rail = (name: "railLeft" | "railRight") => cutout(name, 2, 2, (p) => p.railings, (x, y) => {
  // Pfosten am Treppenrand, 1,3 m hoch
  const side = name === "railLeft" ? -1 : 1, post = 960 + side * 882, size = 0.005;
  return [MIDDLE + side * 4.3 + (x - post) * size, Math.max(0, (1080 - y) * size), 9.6];
}, 0.03);

/** Zwei gekreuzte Scheiben wie im Aufklappbuch. Die zweite dreht sich aus der ersten heraus. */
function crossed(name: "chandelier" | "putto" | "water", cols: number, rows: number, amount: (p: Pose) => number, middle: number, at: V3, height: (y: number, pose: Pose) => number, size: number, by: number): Piece[] {
  return [0, Math.PI / 2].map((turn) => cutout(name, cols, rows, amount, (x, y, pose) => {
    const a = turn * smoothstep(amount(pose), 0.35, 1), across = (x - middle) * size;
    return [at[0] + across * Math.cos(a), height(y, pose), at[2] - across * Math.sin(a)];
  }, by));
}

export function buildPaper(): Piece[] {
  const wall = piece("wall", false, 160, 14, (u, v) => {
    const x = unitOf(lerp(-180, 180, u)), y = lerp(FLOOR_LINE, corniceAt(x), v);
    return { draw: [x, y], tile: [x / 160, v], place: (pose) => wallPoint(x, y, pose) };
  });
  const domes = Array.from({ length: GORES }, (_, i) => i - GORES / 2 + 1).map((k) => piece("dome", false, 6, 22, (u, v) => {
    const x = unitOf(((k + u - 0.5) * 360) / GORES), m = MERIDIAN * v ** 1.15;
    return { draw: [x, corniceAt(x) - m / SCALE], tile: [u, m / MERIDIAN], place: (pose) => domePoint(k, u * 2 - 1, m, pose) };
  }));
  const floor = piece("floor", false, 60, 36, (u, v) => {
    // Gleichmäßig in der Rotunde, das Blatt ergibt sich aus der Sicht von EYE. `v` läuft von vorn nach hinten.
    const z = 12.1 * (1 - v ** 0.8), wide = (u * 2 - 1) * 9, k = EYE[2] / (EYE[2] - z), x = 960 + (wide * k) / SCALE, y = FLOOR_LINE + (EYE[1] * (k - 1)) / SCALE;
    return { draw: [x, y], place: (pose) => floorPoint(x, y, pose) };
  });
  const basinSize = FOUNTAIN.radius / 180, onRim = (y: number) => FOUNTAIN.rim + (872 - y) * basinSize;
  const shell = piece("fountain", true, 32, 4, (u, v) => {
    const a = lerp(-Math.PI / 2, Math.PI / 2, u), x = 960 + 181 * Math.sin(a), y = lerp(902.5 + 32.5 * Math.cos(a), 869 + 22 * Math.cos(a), v);
    return { draw: [x, y], place: (pose) => mix(nearer(painted(x, y, pose)), [FOUNTAIN.x + FOUNTAIN.radius * Math.sin(a), v * FOUNTAIN.rim, FOUNTAIN.z + FOUNTAIN.radius * Math.cos(a)], pose.basin) };
  });
  const pool = piece("fountain", true, 32, 4, (u, v) => {
    const a = u * Math.PI * 2, r = 1 - v, x = 960 + 181 * r * Math.sin(a), y = 869 + 23 * r * Math.cos(a);
    return { draw: [x, y], place: (pose) => mix(nearer(painted(x, y, pose)), [FOUNTAIN.x + FOUNTAIN.radius * r * Math.sin(a), FOUNTAIN.rim, FOUNTAIN.z + FOUNTAIN.radius * r * Math.cos(a)], pose.basin) };
  });
  const lampSize = 0.0085, lampBottom = 4.35;
  return [
    wall, ...domes, floor,
    pillar("pillarLeft", 500, 2.525), pillar("pillarRight", 1420, 9.475),
    ...crossed("chandelier", 4, 8, (p) => p.chandelier, 960, [6, 0, 4.5], (y, p) => lampBottom + (185 - y) * lampSize + p.hoist, lampSize, 0.03),
    pool, ...crossed("putto", 4, 8, (p) => p.putto, 960, [FOUNTAIN.x, 0, FOUNTAIN.z], onRim, basinSize, 0.03),
    ...crossed("water", 6, 6, (p) => p.water, 960, [FOUNTAIN.x, 0, FOUNTAIN.z], (y, p) => FOUNTAIN.rim + Math.max(0, 872 - y) * basinSize * p.splash, basinSize, 0.035),
    shell, rail("railLeft"), rail("railRight"),
  ];
}
