// Ringsum gemalter Horizont: im Westen Sonne, Wolken und Hügel aus der Zeichnung (galerie/room.svg, Zeile 148 bis 171), an den Seiten
// geht der Himmel in die Dämmerung über, im Osten steht über der Gartenmauer der erste Stern.
import { outlines } from "../kit/path.ts";
import type { V2, V3 } from "../kit/solid.ts";
import { clamp, mix, rgb, shade, type Canvas, type RGB } from "../kit/pinsel.ts";
import { dusk, meadow, sky, smooth, track } from "./licht.ts";
import { BACK, EAST, EYE, GROUND, NEAR, OPENING, PATH, WALL } from "./masse.ts";

/** Ein Bildpunkt der Zeichnung an der Rückwand der Landschaft. */
const FAR = (2 * OPENING.half * (EYE.z - BACK.z)) / EYE.z / 212;
const HILLS = "M854,392 L854,382 Q878,372 902,380 Q924,370 944,385 L960,392 L976,385 Q998,368 1024,380 Q1046,372 1066,381 L1066,392 Z";
/** Dunkles Land am Horizont neben der Mauer, hier treffen sich West und Ost */
const SIDE = rgb("#37242f"), RIDGE = rgb("#35263d");
const STAR: V2 = [5.9, 4.15];

/** Rundhorizont: `x` läuft an der Wand entlang, außen biegt sie nach vorn. Auch schräg aus nächster Nähe sieht man keinen Rand. */
const back = (z: number) => (x: number, y: number): V3 => {
  const r = BACK.side - BACK.half, over = Math.abs(x) - BACK.half, a = Math.min(Math.PI / 2, over / r), inner = z - BACK.z;
  if (over <= 0) return [x, y, z];
  return [Math.sign(x) * (BACK.half + (r - inner) * Math.sin(a)), y, BACK.z + r - (r - inner) * Math.cos(a) + Math.max(0, over - (r * Math.PI) / 2)];
};
/** Gegenüber: `u` läuft von innen gesehen nach rechts, also gegen x. */
const EDGE = BACK.side - 8;
const east = (lift: number) => (u: number, y: number): V3 => {
  const over = Math.abs(u) - EDGE, a = Math.min(Math.PI / 2, over / 8);
  return over <= 0 ? [-u, y, EAST - lift] : [-Math.sign(u) * (EDGE + (8 - lift) * Math.sin(a)), y, EAST - 8 + (8 - lift) * Math.cos(a)];
};
/** Wie weit man schon um die Ecke ist: 0 im Westen, 1 in der Dämmerung */
const around = (x: number, y: number): RGB => mix(sky(x, y), dusk(y), smooth(13, 48, Math.abs(x)));

export function west(canvas: Canvas, random: () => number): void {
  const spread = (by: number) => (random() - 0.5) * 2 * by, beyond = (y: number) => EYE.z - (EYE.z - BACK.z) * ((EYE.y - GROUND) / Math.max(0.012, EYE.y - y));
  // Unter dem Horizont geht der Boden gemalt weiter, der Weg läuft auf den Punkt zu.
  const distant = (x: number, y: number): RGB => { const z = beyond(y), at = (x * (EYE.z - z)) / (EYE.z - BACK.z); return mix(Math.abs(at) < PATH ? track(at, z) : meadow(at, z), SIDE, smooth(15, 50, Math.abs(x))); };
  const xs = Array.from({ length: 25 }, (_, i) => { const t = i / 12 - 1; return BACK.half * Math.sign(t) * Math.abs(t) ** 1.5; }), round = [...[-56, -44, -37, -31, -26, -21], ...xs, ...[21, 26, 31, 37, 44, 56]];
  canvas.grid(round, [EYE.y, 2.5, 2.8, 3.2, 3.7, 4.3, 5, 6, 7.5, 10, 15, BACK.top], back(BACK.z), around);
  canvas.grid(round, [GROUND - 0.3, GROUND, 1.5, 1.75, 1.95, 2.1, 2.17, EYE.y], back(NEAR), distant);
  canvas.shape([[-PATH, GROUND], [PATH, GROUND], [0, EYE.y]], back(NEAR + 0.05), (x, y) => track(x * 0.5, beyond(y)));
  // Pinselstriche waagerecht, um die Sonne herum gebogen. Jeder liegt etwas vor dem vorigen, sonst flimmert es.
  let z = BACK.z + 0.02;
  for (let i = 0; i < 400; i++) {
    const wide = i % 3 === 0, x = spread(wide ? 17 : 8), y = 2.3 + (random() ** 1.35) * (wide ? 6.5 : 4.4), away = Math.hypot(x, y - 2.2);
    canvas.bristle([x, y], 0.7 + random() * 1.0, 0.11 + random() * 0.13, spread(0.1) - Math.atan2(x, 9) * 0.35 * Math.exp(-away / 5), back((z += 0.0013)), shade(sky(x + spread(0.3), y + spread(0.4)), spread(0.08)), random, { thick: 0.07 });
  }
  for (let i = 0; i < 130; i++) { const x = (i % 2 ? 1 : -1) * (15 + random() * 38), y = 2.4 + random() ** 1.3 * 9; canvas.dab([x, y], 1.2 + random() * 1.9, 0.13 + random() * 0.14, spread(0.14), back((z += 0.0013)), shade(around(x, y + spread(0.5)), spread(0.09))); }
  // Hoch oben breite Striche. Man sieht sie nur in schmalen Fenstern (4:3).
  for (let i = 0; i < 40; i++) { const x = spread(26), y = 8 + random() * 15; canvas.dab([x, y], 2.4 + random() * 3, 0.18 + random() * 0.2, spread(0.16), back((z += 0.0013)), shade(around(x, y + spread(0.8)), spread(0.045))); }
  // Strahlen um die Sonne: kurze Striche in Ringen, nach außen dunkler
  for (let ring = 0; ring < 3; ring++) for (let i = 0; i < 15 + ring * 6; i++) {
    const r = 1.2 + ring * 0.34 + spread(0.06), a = ((i + random() * 0.6) / (15 + ring * 6)) * Math.PI * 1.04 - 0.06, x = r * Math.cos(a), y = 2.3 + r * Math.sin(a);
    canvas.bristle([x, y], 0.34 + random() * 0.24, 0.07 + random() * 0.04, a + Math.PI / 2, back((z += 0.0013)), shade(mix(rgb("#ffedbb"), sky(x, y), 0.25 + ring * 0.3), spread(0.03)), random, { thick: 0.05 });
  }
  canvas.shape(Array.from({ length: 30 }, (_, i): V2 => [1.02 * Math.cos((i / 30) * 2 * Math.PI), 2.3 + 1.02 * Math.sin((i / 30) * 2 * Math.PI)]), back((z += 0.01)), rgb("#fff6da"));
  // Wolkenbänke: violetter Bauch, unten von der Sonne beschienen
  for (const [cx, cy, w] of [[-2.9, 4.35, 2.6], [2.2, 5.05, 3.4], [3.6, 3.65, 1.7], [-1.0, 5.75, 2.2], [-7.4, 3.9, 3.6], [-11.5, 5.0, 4.2], [8.2, 4.3, 3.8], [12.6, 3.5, 3.2], [-5.4, 6.6, 3.4], [7.0, 6.9, 4], [-19, 4.4, 5], [21, 5, 5.5], [-28, 5.8, 5], [30, 4.2, 5]] as const) for (let i = 0; i < 10; i++) {
    const t = spread(1), v = random(), low = v < 0.4, x = cx + t * w * 0.5, y = cy + (v - 0.4) * 0.46 * (1 - t * t), c = around(x, y);
    canvas.bristle([x, y], 0.6 + random() * 0.8, 0.08 + random() * 0.08, spread(0.07), back((z += 0.0013)), low ? mix(around(x, y - 0.6), rgb("#ffd79a"), 0.45 * (1 - smooth(14, 30, Math.abs(x)))) : mix(c, rgb("#7a4358"), 0.42 + random() * 0.2), random, { thick: 0.06, end: c });
  }
  hills(canvas, random, spread);
}

/** Hügel aus der Zeichnung. Nach außen geht der Kamm gespiegelt und höher weiter, damit man auch gedreht nie seinen Rand sieht. */
function hills(canvas: Canvas, random: () => number, spread: (by: number) => number): void {
  const crest = outlines(HILLS, { steps: 5 })[0]!.slice(1, -1).map(([x, y]): V2 => [(x - 960) * FAR, (392 - y) * FAR]), wide = 212 * FAR;
  for (const tile of [-1, 0, 1, -2, 2, -3, 3, -4, 4]) {
    const flip = tile % 2 !== 0, line = crest.map(([x, y]): V2 => { const at = tile * wide + (flip ? -x : x), a = Math.abs(at); return [at, EYE.y + y * (1 + 0.7 * smooth(6, 24, a) - 1.1 * smooth(30, 55, a)) + 0.24 * smooth(5, 9, a) - 0.14 * smooth(34, 55, a)]; }).sort((a, b) => a[0] - b[0]);
    const tone = (x: number, y: number): RGB => mix(mix(mix(rgb("#8a4642"), rgb("#6d3844"), clamp((Math.abs(x) - 4) / 9)), rgb("#e79a60"), 0.75 * Math.exp(-((x / 2.2) ** 2)) + 0.12 * clamp((2.8 - y) / 0.6)), RIDGE, smooth(14, 48, Math.abs(x)));
    canvas.shape([[line[0]![0], EYE.y - 0.02], ...line, [line[line.length - 1]![0], EYE.y - 0.02]], back(NEAR + 0.1 + Math.abs(tile) * 0.02), tone);
    for (let i = 0; i < (Math.abs(tile) < 3 ? 18 : 6); i++) {
      const k = Math.floor(random() * (line.length - 1)), [a, b] = [line[k]!, line[k + 1]!], s = random(), h = (a[1] + (b[1] - a[1]) * s - EYE.y) * (0.25 + random() * 0.6), x = a[0] + (b[0] - a[0]) * s, slope = Math.atan2(b[1] - a[1], b[0] - a[0]);
      if (h > 0.12) canvas.bristle([x, EYE.y + h], 0.5 + random() * 0.6, 0.08 + random() * 0.06, slope * 0.8 + spread(0.1), back(NEAR + 0.2 + i * 0.002), shade(tone(x, EYE.y + h), spread(0.1)), random, { thick: 0.07 });
    }
  }
}

/** Über und neben der Gartenmauer. In der Mitte bleibt die Öffnung zum Saal frei. */
export function eastSky(canvas: Canvas, random: () => number): void {
  const spread = (by: number) => (random() - 0.5) * 2 * by, [ox, oy] = [OPENING.half, OPENING.top];
  const ridge = (u: number) => 2.28 + 0.24 * Math.sin(u * 0.31 + 0.8) + 0.13 * Math.sin(u * 0.83) + 0.05 * Math.sin(u * 2.3);
  const tone = (_: number, y: number): RGB => (y < 2 ? SIDE : dusk(y));
  const high = [GROUND - 0.3, 1.99, 2.01, 2.3, oy, 4, 4.6, 5.5, 6.4, 8, 9.5, 12, 16, 24, BACK.top], out = [ox, 3, WALL.pillar, 6, 8, 11, 15, 19, EDGE, EDGE + 3, EDGE + 6, EDGE + 9.4, EDGE + 12.57];
  canvas.grid(out, high, east(0), tone);
  canvas.grid([...out].reverse().map((v) => -v), high, east(0), tone);
  canvas.grid([-ox, 0, ox], high.filter((v) => v >= oy), east(0), tone);
  // Dicht an der Mauer liegen die Striche ganz hinten, sonst stießen sie durch die Steine.
  const wall = (u: number, y: number) => Math.abs(u) < WALL.pillar + 0.2 && y < WALL.edge - 0.9, close = (u: number, y: number) => Math.abs(u) < WALL.pillar + 1.6 && y < WALL.top + 0.6;
  const swirl = (u: number, y: number): number => {
    const [du, dy] = [u - STAR[0], y - STAR[1]], near = Math.hypot(du, dy) < 0.6, flow = 0.2 * Math.sin(u * 0.42 + y * 0.7) + 0.14 * Math.cos(u * 0.19 - y * 1.1);
    return near ? Math.atan2(dy, du) + Math.PI / 2 : flow;
  };
  const strokes = Array.from({ length: 1380 }, (_, i): V2 => [spread(i % 4 ? 13 : 30), 1.9 + random() ** 1.25 * (i % 4 ? 7.5 : 13)]).filter(([u, y]) => !wall(u, y)).sort((a, b) => Number(close(...b)) - Number(close(...a)));
  strokes.forEach(([u, y], i) => {
    const glow = Math.exp(-((Math.hypot(u - STAR[0], y - STAR[1]) / 0.62) ** 2)), c = mix(shade(dusk(y + spread(0.55)), spread(0.075)), rgb("#8f6b7c"), glow * 0.4);
    const long = (0.55 + random() * 0.9) * (1 - glow * 0.72), wide = (0.075 + random() * 0.1) * (1 - glow * 0.45), turn = swirl(u, y) + spread(0.12), at = east(0.0006 + i * 0.00013);
    if (i % 3) canvas.dab([u, y], long * 1.1, wide * 0.8, turn, at, c); else canvas.bristle([u, y], long, wide, turn, at, c, random, { thick: 0.055 });
  });
  // Hügel und Hecken der Ferne, sie schauen über die niedrige Mauer
  for (const side of [-1, 1]) {
    const us = Array.from({ length: 22 }, (_, i) => (4.2 + i * 1.42)), order = side > 0 ? us : [...us].reverse();
    canvas.grid(order.map((u) => side * u), [0, 1], (u, t) => east(0.27)(u, t ? ridge(u) : 1.9), (u, t) => (t ? mix(rgb("#46314a"), RIDGE, clamp((Math.abs(u) - 5) / 16)) : SIDE));
    for (let i = 0; i < 90; i++) { const u = side * (4.6 + random() * 26), y = 1.95 + random() * (ridge(u) - 1.92); canvas.bristle([u, y], 0.5 + random() * 0.6, 0.05 + random() * 0.05, 0.08 * Math.cos(u * 0.31) + spread(0.09), east(0.275 + i * 0.0002), shade(mix(rgb("#4b3446"), rgb("#2f2338"), random() * 0.8), spread(0.05)), random); }
  }
  // Der erste Stern: warmer Kern, darum ein Strahlenkranz aus kurzen Strichen
  for (let i = 0; i < 4; i++) { const a = (i / 4) * 2 * Math.PI + 0.12, r = 0.06; canvas.stroke([STAR[0] + r * Math.cos(a), STAR[1] + r * Math.sin(a)], i % 2 ? 0.2 : 0.13, 0.024, a, east(0.28 + i * 0.0003), rgb("#d9bd9c")); }
  canvas.shape(Array.from({ length: 9 }, (_, i): V2 => [STAR[0] + 0.036 * Math.cos((i / 9) * 2 * Math.PI), STAR[1] + 0.036 * Math.sin((i / 9) * 2 * Math.PI)]), east(0.285), rgb("#fff8e0"));
}
