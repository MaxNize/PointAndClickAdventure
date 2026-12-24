// Pappeln, rundum gemalt: ein dunkler Kern, darüber Laub in flammenden Pinselstrichen, die am Kern liegen und nur mit der Spitze abstehen.
// Dem Saal zeigen sie die dunkle Seite mit goldenem Rand, von innen fällt die Sonne darauf.
import type { V3 } from "../kit/solid.ts";
import { clamp, mix, onto, ramp, rgb, shade, type Canvas, type RGB } from "../kit/pinsel.ts";
import { crown, dot, haze, sunlight, sunOn, unit } from "./licht.ts";
import { FIELD, GROUND, POPLARS, ROW, TREE } from "./masse.ts";

type Tree = { x: number; d: number; size?: number; strokes: number; around: number; rows: number; /** Halber Winkel zum Saal hin, der Laub bekommt: Hintere Bäume sieht niemand von hinten. */ arc?: number };

function poplar(canvas: Canvas, random: () => number, { x, d, size = 1, strokes, around, rows, arc = Math.PI }: Tree): void {
  const spread = (by: number) => (random() - 0.5) * 2 * by, phase = random() * 6, lobes = 3 + Math.floor(random() * 2);
  /** Äste bündeln das Laub: 1 auf dem Rücken eines Bündels, 0 in der Kehle dazwischen */
  const bundle = (a: number, v: number) => 0.5 + 0.5 * Math.sin(lobes * a + phase + v * 1.15 + 0.6 * Math.sin(v * 2.3 + phase));
  const radius = (a: number, v: number) => crown(v) * size * (v > 0.42 ? 0.8 + 0.24 * bundle(a, v) : 1), sway = (v: number) => 0.035 * size * Math.sin(v * 1.1 + phase);
  // Winkel 0 zeigt zum Saal (+z).
  const at = (a: number, v: number, k = 1): V3 => [x + sway(v) + Math.sin(a) * radius(a, v) * k, GROUND + v * size, -d + Math.cos(a) * radius(a, v) * k];
  const paint = (p: V3, n: V3, a: number, v: number, chance: number): RGB => {
    const deep = bundle(a, v), sun = sunOn(p, n, 0.22), shadow = mix(mix(rgb("#130c13"), rgb("#221a2c"), chance * 0.8), rgb("#28211c"), deep * 0.35);
    const lit = ramp([[0, "#1b151a"], [0.25, "#302922"], [0.5, "#4c3b26"], [0.78, "#734b2b"], [1, "#b8793d"]], clamp(sun * (0.45 + 0.6 * deep) + (chance - 0.5) * 0.16));
    return haze(mix(shadow, lit, clamp(sun * 3.2)), d * 1.3);
  };
  const vs = Array.from({ length: rows }, (_, i) => 0.38 + (TREE - 0.42) * (i / (rows - 1)) ** 0.9);
  canvas.grid(Array.from({ length: around + 1 }, (_, i) => (i / around) * 2 * Math.PI), [0, 0.34, ...vs], (a, v) => at(a, v, 0.86), (a, v) => shade(paint(at(a, v), [Math.sin(a), 0, Math.cos(a)], a, v, 0.3), -0.25));
  for (let i = 0; i < strokes; i++) {
    const t = (i + random()) / strokes, v = 0.36 + (TREE - 0.44) * t ** 0.86, a = arc === Math.PI ? i * 2.39996 + spread(0.3) : spread(arc), n0: V3 = [Math.sin(a), 0, Math.cos(a)], p = at(a, v, 0.9 + random() * 0.13);
    // Flamme: aufwärts, etwas zur Seite, die Spitze löst sich vom Baum, oben weniger
    const lean = (0.1 + random() * 0.26) * (v > 3.9 ? 0.35 : 1), swing = spread(0.32), along = unit([n0[0] * lean + n0[2] * swing, 1, n0[2] * lean - n0[0] * swing]), n = unit([n0[0], -lean + 0.04, n0[2]]), long = (0.18 + random() * 0.2) * size * (v > 3.7 ? 0.8 : 1) * (strokes < 100 ? 2.2 : strokes < 400 ? 1.6 : 1);
    // Goldener Rand, vom Saal aus gesehen: Zum Weg hin fängt jede Krone die Sonne, auch wenn eine andere davor steht.
    const face = dot(n0, unit([-p[0], 0, -39 - p[2]])), rim = face > -0.6 && face < 0.12 && random() > 0.3 ? (n0[0] * x < 0 ? 1 : 0.35) : 0, c = paint(p, n0, a, v, random()), tint = rim ? mix(c, haze(rgb("#efab5c"), d * 0.6), rim * (0.55 + random() * 0.45) * (0.45 + 0.55 * sunlight(p))) : c, place = onto(p, n, along, 0.002);
    // Jeder zweite Strich und alle ferneren Bäume: spitze Tupfer, halb so teuer
    if (i % 2 || arc < Math.PI) { canvas.dab([long * 0.3, 0], long, long * (0.1 + random() * 0.06), 0, place, tint); continue; }
    canvas.bristle([long * 0.3, 0], long, long * (0.13 + random() * 0.08), 0, place, tint, random, { thick: 0.045, end: shade(c, 0.06) });
  }
}

export function poplars(canvas: Canvas, random: () => number): void {
  POPLARS.forEach((d, i) => { for (const s of [-1, 1]) poplar(canvas, random, { x: s * ROW, d, strokes: [760, 680, 560, 330, 230, 170][i]!, around: i < 3 ? 10 : 7, rows: i < 3 ? 9 : 6, arc: i < 3 ? Math.PI : 1.9 }); });
  // Auf den Feldern, erst beim Drehen zu sehen: Sie ziehen verschieden schnell vorbei.
  for (const [x, d, size] of FIELD) poplar(canvas, random, { x, d, size, strokes: 46, around: 6, rows: 5, arc: 1.9 });
}
