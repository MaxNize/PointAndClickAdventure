// Drei gleich große Wanderer mit Hut, Umhang, Rucksack und Stock, als Körper gebaut und mit Pinselstrichen übermalt. Sie gehen auf die
// Sonne zu, kein Gesicht: Unter der Krempe bleibt Schatten.
import { CylinderGeometry, type BufferGeometry } from "three";
import type { Kit } from "../kit/types.ts";
import type { SculptPart } from "../kit/sculpt.ts";
import type { Shape } from "../kit/shapes.ts";
import type { V3 } from "../kit/solid.ts";
import { clamp, mix, onto, rgb, shade, type Canvas, type RGB } from "../kit/pinsel.ts";
import { haze, smooth, sunOn, unit } from "./licht.ts";
import { GROUND, MAN, WALKERS } from "./masse.ts";

/** Blick nach +Z, Sohlen auf y 0. `s` ist die Seite des Stocks. */
function figure(kit: Kit, s: number, triangles: number): { raw: BufferGeometry; shape: Shape } {
  const { sdf, sculpt } = kit, fold = (count: number, from: number, to: number, depth: number) => [(x: number, _: number, z: number) => (Math.atan2(x, z) / (2 * Math.PI)) * count, (_: number, y: number) => depth * clamp((from - y) / (from - to))] as const;
  const coat = sculpt.column([{ y: 0.38, x: 0.245, front: 0.205, back: 0.225 }, { y: 0.62, x: 0.222, front: 0.172, back: 0.19 }, { y: 0.95, x: 0.188, front: 0.128, back: 0.14 }, { y: 1.2, x: 0.2, front: 0.13, back: 0.135 }, { y: 1.4, x: 0.13, front: 0.09, back: 0.1 }], 0.03);
  const cape = sculpt.column([{ y: 0.98, x: 0.268, front: 0.2, back: 0.2 }, { y: 1.2, x: 0.243, front: 0.168, back: 0.17 }, { y: 1.36, x: 0.178, front: 0.12, back: 0.125 }, { y: 1.47, x: 0.075, front: 0.075, back: 0.075 }], 0.025);
  const leg = (x: number, knee: V3, ankle: V3, foot: SculptPart["shape"]): SculptPart[] => [{ shape: sdf.limb([[x, 0.66, 0], knee, ankle], [0.078, 0.06, 0.05], 0.02), k: 0.02 }, { shape: foot, k: 0.02 }];
  const parts: SculptPart[] = [
    { shape: sculpt.drapery(coat, ...fold(11, 1.05, 0.5, 0.024)) }, { shape: sculpt.drapery(cape, ...fold(9, 1.4, 1.02, 0.018)), k: 0.012 },
    ...leg(-s * 0.085, [-s * 0.09, 0.4, 0.13], [-s * 0.09, 0.12, 0.2], sdf.egg([-s * 0.09, 0.05, 0.255], [0.052, 0.05, 0.118])),
    ...leg(s * 0.085, [s * 0.09, 0.4, -0.06], [s * 0.09, 0.16, -0.21], sdf.egg([s * 0.09, 0.085, -0.175], [0.05, 0.048, 0.112], [32, 0, 0])),
    { shape: sdf.egg([0, 1.535, 0.022], [0.078, 0.1, 0.09]), k: 0.02 }, { shape: sdf.egg([0, 1.448, 0.014], [0.122, 0.056, 0.112]), k: 0.012 },
    { shape: sdf.egg([0, 1.592, 0.006], [0.222, 0.026, 0.236], [7, 0, s * 3]), k: 0.012 }, { shape: sdf.egg([0, 1.635, -0.008], [0.098, 0.088, 0.112]), k: 0.022 },
    { shape: sdf.limb([[s * 0.18, 1.3, 0.02], [s * 0.255, 1.12, 0.13], [s * 0.245, 1.05, 0.29]], [0.066, 0.056, 0.046], 0.02), k: 0.025 }, { shape: sdf.egg([s * 0.243, 1.045, 0.325], [0.036, 0.046, 0.04]), k: 0.012 },
    { shape: sdf.block([0, 1.13, -0.255], [0.3, 0.36, 0.17], 0.055), k: 0.02 }, { shape: sdf.capsule([-0.19, 1.355, -0.235], [0.19, 1.355, -0.235], 0.062), k: 0.01 },
  ];
  const shape = sculpt.join(parts);
  return { shape, raw: sculpt.mesh(shape, { min: [-0.42, -0.02, -0.46], max: [0.42, 1.78, 0.46], cell: 0.0165, triangles, weight: (_x: number, y: number) => (y > 1.42 ? 2 : 1) }) };
}

/** Farbe im Schatten und in der Sonne, nach dem Ort am Körper. */
function dress([x, y, z]: V3): readonly [string, string] {
  if (y > 1.575) return ["#150e11", "#79502b"];
  if (y > 1.488) return ["#120b0f", "#33201f"];
  if (y > 1.405 && z > -0.13) return ["#35161d", "#96392b"];
  if (z < -0.165 && y > 0.94 && Math.abs(x) < 0.26) return ["#1a1212", "#7a4d2b"];
  if (y < 0.36) return ["#150e12", "#4f3126"];
  return y > 0.96 ? ["#120c17", "#613730"] : ["#0f0a14", "#523035"];
}

export function walkers(canvas: Canvas, kit: Kit, random: () => number): void {
  const spread = (by: number) => (random() - 0.5) * 2 * by;
  WALKERS.forEach(({ d, x }, i) => {
    const far = d > 20, s = i === 1 ? -1 : 1, { raw, shape } = figure(kit, s, far ? 360 : 1050), turn = Math.PI + [0.1, -0.12, 0][i]!, [c, q] = [Math.cos(turn), Math.sin(turn)];
    raw.computeBoundingBox();
    const { min, max } = raw.boundingBox!, k = MAN / (max.y - min.y), world = ([a, b, e]: V3): V3 => [x + (a * c + e * q) * k, GROUND + (b - min.y) * k, -d + (e * c - a * q) * k], turned = ([a, b, e]: V3): V3 => [a * c + e * q, b, e * c - a * q];
    const paint = (local: V3, ln: V3, chance = 0.5): RGB => {
      const p = world(local), n = turned(ln), [dark, lit] = dress(local), sun = sunOn(p, n, far ? 0.12 : 0.24), shadow = mix(rgb(dark), rgb("#2f2236"), clamp(ln[1]) * 0.3 + (chance - 0.5) * 0.1);
      const rim = n[2] > -0.12 && n[2] < 0.5 && chance > 0.3 ? (0.6 + 0.35 * smooth(0.02, 0.2, sun)) * (1 - clamp(Math.abs(n[1]) * 1.5)) : 0;
      return haze(mix(mix(shadow, mix(rgb(lit), rgb("#cf8347"), clamp(sun * 1.7 - 1 + (chance - 0.5) * 0.3) * 0.6), clamp(sun * 1.25)), rgb("#e9a659"), rim), d * 0.6);
    };
    const pos = raw.getAttribute("position"), nor = raw.getAttribute("normal"), index = raw.index!.array, point = (v: number): V3 => [pos.getX(v), pos.getY(v), pos.getZ(v)], normal = (v: number): V3 => [nor.getX(v), nor.getY(v), nor.getZ(v)];
    const shell = raw.clone();
    canvas.cover = 0.35;
    // Farbe je Punkt im Ruhemaß, Ort im Bild
    for (let v = 0; v < pos.count; v++) shell.getAttribute("position").setXYZ(v, ...world(point(v)));
    let v = 0;
    canvas.body(shell, () => { const tone = shade(paint(point(v), normal(v), 0.25), -0.12); v++; return tone; });
    canvas.cover = 0;
    // Pinselstriche nach Fläche verteilt: am Stoff abwärts, um Hut und Schal herum
    const areas: number[] = [];
    let sum = 0;
    for (let f = 0; f < index.length; f += 3) { const [a, b, e] = [point(index[f]!), point(index[f + 1]!), point(index[f + 2]!)], u = b.map((t, j) => t - a[j]!) as unknown as V3, w = e.map((t, j) => t - a[j]!) as unknown as V3; areas.push((sum += Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) / 2)); }
    for (let m = 0; m < (far ? 40 : 560); m++) {
      const want = ((m + random()) / (far ? 40 : 560)) * sum, f = areas.findIndex((t) => t >= want) * 3, [r1, r2] = [Math.sqrt(random()), random()], w = [1 - r1, r1 * (1 - r2), r1 * r2], blend = (get: (v: number) => V3): V3 => [0, 1, 2].map((j) => w.reduce((t, wi, l) => t + wi * get(index[f + l]!)[j]!, 0)) as unknown as V3;
      const p = blend(point), n = unit(blend(normal)), round = p[1] > 1.4, pack = p[2] < -0.165 && p[1] > 0.94, limb = pack || p[1] < 0.36 || (Math.abs(p[0]) > 0.2 && p[2] > 0.1), along: V3 = round ? unit([n[2] + 1e-3, 0, -n[0]]) : unit([spread(0.22), -1, spread(0.22)]), length = (round || limb ? 0.06 + random() * 0.06 : 0.13 + random() * 0.15) * (far ? 1.6 : 1),
        // Der Umhang endet unter dem Schal
        long = round || limb ? length : Math.min(length, Math.max(0.05, 1.41 - p[1])), tone = paint(p, n, random());
      if (!round && Math.abs(n[1]) > 0.6) continue;
      // Am Stoff endet der Strich am Ort statt darüber hinaus, sonst franst der Saum aus.
      const middle = round || limb ? 0 : -long * 0.5, lean = along[0] * n[0] + along[1] * n[1] + along[2] * n[2], line = unit([along[0] - n[0] * lean, along[1] - n[1] * lean, along[2] - n[2] * lean]);
      // Wo der Körper wegbiegt, stünde ein gerader Strich in der Luft.
      if ([middle - long / 2, middle + long / 2].some((t) => shape(p[0] + line[0] * t, p[1] + line[1] * t, p[2] + line[2] * t) > 0.02)) continue;
      canvas.bristle([middle, 0], long, (0.022 + random() * 0.022) * (far ? 1.8 : 1), spread(0.18), onto(world(p), turned(n), turned(along), 0.0035 + random() * 0.003), shade(tone, spread(0.02)), random, { thick: 0.03 });
    }
    // Stock, steht außen neben dem Schritt
    const top = world([s * 0.243, 1.2, 0.33]), low = world([s * 0.262, min.y, 0.375]), axis = top.map((t, j) => t - low[j]!) as unknown as V3, long = Math.hypot(...axis), rod = new CylinderGeometry(0.013, 0.01, long, 6, 4, true).translate(0, long / 2, 0);
    rod.rotateX(Math.atan2(axis[2], axis[1])).rotateZ(-Math.asin(axis[0] / long)).translate(...low);
    canvas.body(rod, (p, n) => haze(mix(rgb("#1b1216"), rgb("#95612f"), sunOn(p, n, 0.3) * 0.8), d * 0.6));
  });
}
