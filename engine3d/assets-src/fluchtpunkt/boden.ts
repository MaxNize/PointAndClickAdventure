// Boden: Feld mit Furchen zum Fluchtpunkt, der Weg mit zwei Spuren und einem schmalen Grasrücken, dazu Gras, Feldsteine und Blüten.
import { IcosahedronGeometry } from "three";
import type { V3 } from "../kit/solid.ts";
import { clamp, mix, onto, rgb, shade, type Canvas, type RGB } from "../kit/pinsel.ts";
import { haze, meadow, smooth, sunlight, sunOn, track, under, unit } from "./licht.ts";
import { EYE, GROUND, PATH, POPLARS, ROW } from "./masse.ts";

const flat = (lift: number) => (x: number, d: number): V3 => [x, GROUND + lift, -d];
/** Der Rand des Wegs ist getreten, nicht gezogen. */
const verge = (side: number, d: number) => PATH + 0.07 * Math.sin(d * 1.3 + side) + 0.045 * Math.sin(d * 3.7 + side * 2.4);
const tone = (x: number, d: number): RGB => mix(track(x, -d), meadow(x, -d), smooth(-0.09, 0.09, Math.abs(x) - verge(Math.sign(x) || 1, d)));

export function ground(canvas: Canvas, random: () => number): void {
  const spread = (by: number) => (random() - 0.5) * 2 * by;
  const half = [0, 0.14, 0.46, 0.74, 0.86, 0.94, 1.08, 1.6, 2.2, 2.8, 3.4, 4.2, 5.2, 7, 10.5, 16, 30], deep = [0.05, 0.4, 0.8, 1.3, 1.8, 2.4, 3, 3.7, 4.4, 5.1, 5.8, 6.6, 7.5, 8.4, 9.4, 10.5, 11.7, 13, 14.5, 16.2, 18.2, 20.5, 23.5, 27, 31, 35, 38.7];
  canvas.cover = 1;
  canvas.grid([...half.slice(1).reverse().map((x) => -x), ...half], deep, flat(0), tone);
  // Untermalung dort, wo Lio läuft und die Kamera steht: dichte, leise Tupfer. Ohne sie wirkt die große Fläche neben Gras und Steinen verschwommen.
  for (let i = 0; i < 3000; i++) {
    const path = i % 5 === 0, d = 0.35 + 14 * random() ** 0.8, x = path ? spread(PATH) : (random() < 0.5 ? -1 : 1) * (0.86 + random() ** 1.35 * (5 + d * 0.2)), long = Math.min((d - 0.08) * 1.9, path ? 0.4 + random() * 0.5 : 0.28 + random() * 0.42), base = tone(x, d), mood = random();
    const c = mood < 0.16 ? mix(base, rgb("#b57a48"), 0.16) : mood < 0.34 ? mix(base, rgb("#33233f"), 0.26) : shade(base, spread(path ? 0.06 : 0.075));
    canvas.dab([x, d], long, (path ? 0.02 : 0.03) + random() * 0.028, Math.PI / 2 + spread(path ? 0.06 : 0.3) - Math.atan2(x, 40 - d) * 0.9, flat(0.0012 + i * 0.0000025), c);
  }
  // Furchen im Feld. Striche werden mit der Tiefe länger, im Bild bleiben sie gleich.
  for (let i = 0; i < 470; i++) {
    const d = 0.4 + 37 * random() ** 1.9, near = i % 4 !== 0, x = (random() < 0.5 ? -1 : 1) * (1.05 + random() ** 1.3 * (near ? 5.5 + d * 0.1 : 6 + d * 0.5)), base = tone(x, d), sun = sunlight([x, GROUND, -d]);
    const c = random() < 0.24 ? mix(base, rgb("#b57a48"), 0.06 + 0.18 * sun) : random() < 0.3 ? mix(base, rgb("#3b2a45"), 0.4) : shade(base, spread(0.08));
    canvas.bristle([x, d], Math.min((38.4 - d) * 1.9, (d - 0.08) * 1.9, (0.4 + random() * 0.6) * (1 + d * 0.13)), (0.035 + random() * 0.045) * (1 + d * 0.07), Math.PI / 2 + spread(0.16) - Math.atan2(x, 40 - d) * 0.9, flat(0.009 + i * 0.000006), c, random, { thick: 0.04, end: tone(x, d + 0.3) });
  }
  // Der Weg: lange Züge im Staub, in den Spuren dunkler
  for (let i = 0; i < 400; i++) {
    const d = 0.25 + 37 * random() ** 1.75, x = spread(PATH - 0.02), base = tone(x, d);
    canvas.bristle([x, d], Math.min((38.4 - d) * 1.9, (d - 0.08) * 1.9, (0.55 + random() * 0.8) * (1 + d * 0.12)), (0.03 + random() * 0.04) * (1 + d * 0.05), Math.PI / 2 + spread(0.07) - (x * 0.9) / (44 - d), flat(0.009 + i * 0.000007), random() < 0.2 ? mix(base, rgb("#5a3546"), 0.3) : shade(base, spread(0.07)), random, { thick: 0.045, end: base });
  }
  // Aus dem Mittelstrich der Zeichnung wird ein Grasrücken: je Strich ein Bündel feiner, sonniger Züge
  for (const [a, b] of [[498, 481], [471, 459], [449, 440], [431, 425]] as const) {
    const at = (y: number) => (114 / (y - 392)) * EYE.z - EYE.z, from = Math.max(0.3, at(a)), to = Math.min(38, at(b)), long = to - from;
    for (let i = 0; i < 16; i++) {
      const t = (i + random()) / 16, l = long * (0.16 + random() * 0.14), d = Math.max(from + long * t, 0.08 + l / 2), wide = 1 + d * 0.045;
      canvas.bristle([spread(0.02) * wide, d], l, (0.013 + random() * 0.014) * wide, Math.PI / 2 + spread(0.02), flat(0.0125 + i * 0.0002), mix(mix(tone(0, d), rgb("#e2a868"), 0.62), rgb("#ffe2a6"), clamp(d / 34) + spread(0.1)), random, { thick: 0.05, end: tone(0, d) });
    }
  }
  canvas.cover = 0;
  plants(canvas, random, spread);
}

/** Büschel aus spitzen Halmen, von beiden Seiten gemalt. Gegen die Sonne glühen die Spitzen. */
export function tuft(canvas: Canvas, random: () => number, x: number, d: number, height: number, blades: number, dark = 0): void {
  const foot = haze(mix(rgb("#261a20"), rgb("#3a3026"), random() * 0.7), d), sun = sunlight([x, GROUND + 0.15, -d]) * (1 - dark);
  for (let i = 0; i < blades; i++) {
    const a = random() * Math.PI * 2, r = height * 0.35 * random(), h = height * (0.55 + random() * 0.6), w = 0.007 + height * 0.035, bend = height * (0.15 + random() * 0.4), [c, s] = [Math.cos(a), Math.sin(a)], p: V3 = [x + r * c, GROUND - 0.005, -d + r * s], t = random() * Math.PI;
    const tip = haze(mix(rgb("#4d3f2c"), rgb("#e0a258"), sun * (0.25 + random() * 0.6)), d * 0.6);
    canvas.facet([[p[0] - w * Math.cos(t), p[1], p[2] - w * Math.sin(t)], [p[0] + w * Math.cos(t), p[1], p[2] + w * Math.sin(t)], [p[0] + bend * c, p[1] + h, p[2] + bend * s]], [foot, foot, tip], true);
  }
}

function plants(canvas: Canvas, random: () => number, spread: (by: number) => number): void {
  for (let i = 0; i < 210; i++) { const side = i % 2 ? 1 : -1, d = 0.4 + 19 * random() ** 1.25; tuft(canvas, random, side * (verge(side, d) + 0.07 + random() ** 2 * 0.5), d, 0.09 + random() * 0.15, d < 14 ? 5 : 4); }
  for (let i = 0; i < 120; i++) { const d = 0.5 + 20 * random(), side = i % 2 ? 1 : -1; tuft(canvas, random, side * (1.6 + random() * 5), d, 0.12 + random() * 0.17, d < 12 ? 5 : 4); }
  for (const d of POPLARS.slice(0, 4)) for (const s of [-1, 1]) for (let i = 0; i < 6; i++) tuft(canvas, random, s * ROW + spread(0.24), d + spread(0.24), 0.16 + random() * 0.14, 6);
  // Feldsteine, einst vom Weg gelesen
  for (let i = 0; i < 21; i++) {
    const side = i % 2 ? 1 : -1, d = 0.9 + 15 * random(), x = side * (verge(side, d) + 0.16 + random() ** 2 * 1.6), r = 0.05 + random() * 0.1, turn = random() * 6, at: V3 = [x, GROUND + r * 0.2, -d];
    const paint = (p: V3, n: V3): RGB => haze(mix(mix(rgb("#2b1f2c"), rgb("#54404a"), clamp(n[1]) * 0.8), rgb("#cf9058"), sunOn(p, n, 0.1) * 0.85), d);
    const stone = new IcosahedronGeometry(r, 0).rotateY(turn).scale(1.35, 0.75, 1).translate(...at);
    canvas.body(stone, paint);
    for (let k = 0; k < 7; k++) { const n = unit([spread(1), 0.25 + random(), spread(1)]), p: V3 = [at[0] + n[0] * r * 1.12, at[1] + n[1] * r * 0.72, at[2] + n[2] * r * 0.9]; canvas.bristle([0, 0], r * 1.1, r * 0.4, spread(0.5), onto(p, n, [1, 0, 0.2], 0.004), shade(paint(p, n), spread(0.1)), random); }
  }
  // Mohn und Schafgarbe, nur Tupfer und in gedämpften Farben: Leuchtfarbe gehört dem Spiel.
  for (let i = 0; i < 60; i++) {
    const side = random() < 0.5 ? 1 : -1, patch = [2.2, 4.6, 7.4, 11, 14.5][i % 5]!, d = patch + spread(0.9), x = side * (1.35 + (i % 3) * 0.3 + spread(0.35)), y = GROUND + 0.14 + random() * 0.15, sun = sunlight([x, y, -d]), c = haze(mix(rgb("#3f1d28"), i % 5 < 3 ? rgb("#a8452f") : rgb("#a07a5c"), 0.3 + 0.5 * sun), d);
    for (const z of [-1, 1]) for (let k = 0; k < 2; k++) canvas.dab([0, 0], 0.045, 0.02, k * 1.4 + spread(0.4), onto([x, y, -d], [spread(0.4), 0.7, z], [1, 0, 0], 0.003 + k * 0.002), shade(c, spread(0.1)));
  }
}
/** Für die Mauer: Farbe des Felds an ihrem Fuß */
export const foot = (x: number): RGB => shade(meadow(x, -0.4), -0.2 * under(-0.4));
