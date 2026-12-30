// Was man durch das runde Fenster sieht: die Pilgerstadt im Krater, das Incendium, einen Turm der Akademie. Unbeleuchtet
// (`bild`), Dunst und Gegenlicht sind gemalt, je Farbwelt für Tag und Abend. Himmel und Farben sind die des Korridors: Beide
// Räume sehen dieselbe Landschaft. Die Standardkamera schaut von oben durch das Fenster, der Horizont liegt deshalb tief.
import { BufferAttribute, BufferGeometry } from "three";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import * as far from "../aussicht-korridor/brush.ts";
import { clamp, isDay, mix, PALETTE, rgb, type Tone } from "../aussicht-korridor/brush.ts";
import { LIGHT } from "../aussicht-korridor/land.ts";
import { coat, DEPTH, depthOf, type Face, type Light, ring, rock, unitOf } from "../aussicht-korridor/ring.ts";
import { skyTone } from "../aussicht-korridor/sky.ts";
import { WINDOW } from "./measures.ts";

/** Standardkamera, vom Ursprung des Fensters aus gesehen (base.json) */
const EYE: V3 = [3 - WINDOW.x, 2.75 - WINDOW.sill, 8.8];
/** Ort in der Tiefe `z`, den die Standardkamera an der Stelle x, y der Fensteröffnung sieht */
export const seen = (x: number, y: number, z: number): V3 => {
  const t = (EYE[2] - z) / EYE[2];
  return [EYE[0] + (x - EYE[0]) * t, EYE[1] + (y - EYE[1]) * t, z];
};
/** Größe in der Öffnung → Größe in der Tiefe z */
export const scaleAt = (z: number) => (EYE[2] - z) / EYE[2];
/** Die Kamera reicht 60 m weit (startGame.ts), deshalb endet die Kulisse hier. */
export const SKY = -46, HORIZON = 0.4, SUN: V2 = [0.23, 0.62], MOON: V2 = [0.29, 1.2], STONE: V2 = [-0.135, 0.36];

/** `glut` und `abend`: Prolog. `silber` und `silbernacht`: Kapitel 1. `schwefel` und `schwefelnacht`: Kapitel 2 */
export type Hour = Exclude<far.Hour, "tag">;

/** Sammelt gemalte Vielecke. RGB der Vertexfarbe ist die sichtbare Farbe, A = 0: keine Umgebungsverdeckung. */
class Painting {
  points: number[] = []; colors: number[] = []; index: number[] = [];
  poly(corners: readonly V3[], paint: Tone | ((p: V3) => Tone)): void {
    const k = this.points.length / 3;
    for (const p of corners) {
      this.points.push(...p);
      this.colors.push(...(typeof paint === "function" ? paint(p) : paint).map(Math.round), 0);
    }
    for (let i = 1; i < corners.length - 1; i++) this.index.push(k, k + i, k + i + 1);
  }
  done(): BufferGeometry {
    const g = new BufferGeometry(), n = this.points.length / 3;
    g.setAttribute("position", new BufferAttribute(Float32Array.from(this.points), 3));
    g.setAttribute("normal", new BufferAttribute(Float32Array.from({ length: n * 3 }, (_, i) => (i % 3 === 2 ? 1 : 0)), 3));
    g.setAttribute("uv", new BufferAttribute(Float32Array.from({ length: n * 2 }, (_, i) => this.points[Math.floor(i / 2) * 3 + (i % 2)]), 2));
    g.setAttribute("color", new BufferAttribute(Uint8Array.from(this.colors), 4, true));
    g.setIndex(this.index);
    g.userData.painted = true;
    return g;
  }
}

/** Derselbe Himmel wie im Korridor, so verschoben, dass Sonne und Mond an ihrem Platz in diesem Fenster stehen */
const [, BASE] = seen(0, HORIZON, SKY), FAR_BASE = far.heightAt(far.HORIZON, far.SKY);
const DRIFT: Record<Hour, number> = { glut: 14, abend: 0, silber: 0, silbernacht: 0, schwefel: 0, schwefelnacht: 0, kupfer: 0, kupfernacht: 0 };
function toneAt(kit: Kit, hour: Hour, x: number, y: number): Tone {
  const [here, there] = isDay(hour) ? [SUN, far.SUN] : [MOON, far.MOON];
  return skyTone(kit, hour, x - seen(...here, SKY)[0] + there[0] * far.scaleAt(far.SKY), y - BASE + FAR_BASE, DRIFT[hour]);
}

const steps = (from: number, to: number, by: (at: number) => number): number[] => { const out = [from]; while (out.at(-1)! < to) out.push(out.at(-1)! + by(out.at(-1)!)); return out; };
/** Eng gemalt, wo man den Himmel durchs Fenster sieht, sonst grob */
function sky(kit: Kit, p: Painting, hour: Hour): void {
  const xs = steps(-46, 62, (x) => (x >= -2 && x < 11 ? 0.32 : x > -14 && x < 24 ? 1.2 : 4)), ys = steps(-13, 42, (y) => (y >= -5 && y < 6 ? 0.26 : y < 12 ? 0.8 : 5));
  const tone = xs.map((x) => ys.map((y) => toneAt(kit, hour, x, y)));
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < ys.length - 1; j++) {
    const corners = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]] as const, spots = corners.map(([a, b]): V3 => [xs[a], ys[b], SKY]);
    p.poly(spots, (q) => { const [a, b] = corners[spots.indexOf(q)]; return tone[a][b]; });
  }
}

/** Die Sonne im Prolog ist gemalt statt leuchtend, so bleibt sie tiefrot. Davor hängen schmale Wolkenbänke, die unten glühen. */
const EMBER = 0.09, STREAKS: readonly (readonly [x: number, y: number, wide: number, high: number])[] = [[0.27, 0.652, 0.42, 0.022], [0.14, 0.604, 0.34, 0.016], [0.36, 0.69, 0.24, 0.009], [0.31, 0.572, 0.22, 0.008]], PARTS = 28;
function ember(kit: Kit, p: Painting): void {
  const z = SKY + 0.6, low = seen(0, SUN[1] - EMBER, z)[1], high = seen(0, SUN[1] + EMBER, z)[1];
  p.poly(Array.from({ length: 48 }, (_, i) => { const a = (i / 48) * Math.PI * 2; return seen(SUN[0] + Math.cos(a) * EMBER, SUN[1] + Math.sin(a) * EMBER, z); }), (q) => mix(rgb(0xff5426), rgb(0xffa660), (q[1] - low) / (high - low)));
  for (const [k, [x, y, wide, high]] of STREAKS.entries()) for (const [up, tone] of [[1, rgb(0x1c0b18)], [-1, rgb(0x8c2a20)]] as const) {
    const spot = (i: number, out: number): readonly [V3, number] => { const t = (i / PARTS) * 2 - 1, lump = 0.45 + 1.1 * kit.noise(t * 3.4 + k * 7, up, 9); return [seen(x + t * wide, y + kit.noise(t * 1.6, k, 5) * 0.01 + out * up * high * (1 - t * t) * lump * (up > 0 ? 1 : 0.5), z + 0.3), t]; };
    for (let i = 0; i < PARTS; i++) {
      const four = [spot(i, 0), spot(i + 1, 0), spot(i + 1, 1), spot(i, 1)], order = up > 0 ? four : four.reverse(), spots = order.map(([at]) => at);
      p.poly(spots, (q) => { const [, t] = order[spots.indexOf(q)]; return mix(tone, toneAt(kit, "glut", q[0], q[1]), Math.abs(t) ** 2.2); });
    }
  }
}

/** Höhenzug: Oberkante `y` in der Öffnung, unten löst er sich im Dunst auf */
function ridge(kit: Kit, p: Painting, z: number, y: number, rough: number, tone: Tone, haze: Tone, rimTone: Tone): void {
  const at = (x: number) => y + (kit.noise(x * 5 + z, z, 1) - 0.5) * rough + (kit.noise(x * 17, z, 4) - 0.5) * rough * 0.3;
  for (let x = -5, step = 0.1; x < 6; x += step) {
    step = Math.abs(x) < 2.4 ? 0.02 : 0.1;
    const a = at(x), b = at(x + step);
    p.poly([seen(x, a - 0.5, z), seen(x + step, b - 0.5, z), seen(x + step, b, z), seen(x, a, z)], (q) => mix(haze, tone, (q[1] - seen(0, y - 0.3, z)[1]) / (0.3 * scaleAt(z))));
    p.poly([seen(x, a, z + 0.02), seen(x + step, b, z + 0.02), seen(x + step, b + 0.003, z + 0.02), seen(x, a + 0.003, z + 0.02)], rimTone);
  }
}

/** Haus der Pilgerstadt: Wand, Giebel, Fenster mit Licht */
function house(p: Painting, z: number, [x, y]: V2, w: number, h: number, roof: number, tone: Tone, haze: Tone, dark: Tone, light: Tone | undefined): void {
  const low = seen(0, y - 0.12, z)[1], high = seen(0, y + h, z)[1], fog = (q: V3) => mix(haze, tone, (q[1] - low) / (high - low));
  p.poly([seen(x, y - 0.12, z), seen(x + w, y - 0.12, z), seen(x + w, y + h, z), seen(x, y + h, z)], fog);
  p.poly([seen(x - 0.003, y + h, z), seen(x + w + 0.003, y + h, z), seen(x + w / 2, y + h + roof, z)], mix(tone, dark, 0.3));
  if (light) p.poly([seen(x + w * 0.35, y + h * 0.35, z + 0.05), seen(x + w * 0.35 + 0.006, y + h * 0.35, z + 0.05), seen(x + w * 0.35 + 0.006, y + h * 0.35 + 0.009, z + 0.05), seen(x + w * 0.35, y + h * 0.35 + 0.009, z + 0.05)], light);
}

function town(kit: Kit, p: Painting, hour: Hour): void {
  const c = PALETTE[hour], haze = rgb(c.haze), random = kit.rng("pilgerstadt");
  for (const [z, y, size, fog] of [[-35, 0.3, 0.032, 0.62], [-29, 0.23, 0.045, 0.42], [-22, 0.14, 0.065, 0.2]] as const) {
    const tone = mix(rgb(c.town), haze, fog);
    for (let x = -2.4; x < 3; x += size * (0.7 + random() * 0.7)) {
      const tower = random() < 0.09, w = size * (tower ? 0.4 : 0.7 + random() * 0.7), h = size * (tower ? 2 : 0.5 + random() * 0.7);
      house(p, z - random(), [x, y + (random() - 0.5) * size * 0.7], w, h, size * (tower ? 1.3 : 0.45), mix(tone, rgb(c.near), random() * 0.18), mix(haze, tone, 0.3), rgb(c.near), random() < c.lit ? mix(rgb(c.lamp), haze, fog * 0.5) : undefined);
    }
  }
}

/** Halbmesser des Steins im Bild */
const SIZE = 0.165;
/** Der Ring aus Bogengängen. Vom Fuß des Steins aus in Metern gerechnet, hier in den Maßstab des Fensters gebracht. */
function arena(p: Painting, faces: readonly Face[], light: Light): void {
  const unit = unitOf(SIZE);
  for (const f of faces) { const spots = f.corners.map(([x, y, near]) => seen(STONE[0] + x * unit, STONE[1] + y * unit, -depthOf(near))); p.poly(spots, (q) => coat(f, spots.indexOf(q), light)); }
}

/** Das Incendium: ein halb versunkener, gespaltener Stein vor dem Horizont */
function stone(kit: Kit, p: Painting, hour: Hour): BufferGeometry[] {
  const c = PALETTE[hour], z = -DEPTH, r = SIZE, edge = (a: number): V2 => { const k = r * (1 + 0.12 * (kit.noise(a * 1.7, 2, 7) - 0.5)); return [STONE[0] + Math.cos(a) * k * 1.12, STONE[1] + Math.sin(a) * k]; }, n = 40;
  const rim = Array.from({ length: n + 1 }, (_, i) => edge((Math.PI * i) / n)), foot = seen(...STONE, z)[1], scale = r / 0.15;
  // Der Fuß steht im Dunst, von unten glimmt es: Davor heben sich die Bögen des Rings ab.
  for (const [low, high] of [[0, 0.3], [0.3, 0.55], [0.55, 1]] as const) for (let i = 0; i < n; i++) {
    const on = (k: number, j: number): V3 => seen(STONE[0] + (rim[j][0] - STONE[0]) * k, STONE[1] + (rim[j][1] - STONE[1]) * k, z), four = [on(low, i), on(high, i), on(high, i + 1), on(low, i + 1)];
    p.poly(low ? four : four.slice(0, 3), (q) => rock(rgb(c.stone), LIGHT[hour], (q[1] - foot) / (r * scaleAt(z))));
  }
  const cracks: V2[][] = [[[-0.02, 0.146], [0.012, 0.1], [-0.018, 0.068], [0.014, 0.03], [0.004, 0]], [[0.012, 0.1], [0.055, 0.07], [0.07, 0.03]], [[-0.018, 0.068], [-0.06, 0.05], [-0.075, 0.015]]];
  return cracks.map((line) => kit.tube(line.map(([x, y]) => seen(STONE[0] + x * scale, STONE[1] + y * scale, z + 0.1)), 0.0016 * scaleAt(z), { radial: 5, bend: 0.01 }));
}

/** Turm der Akademie, zum Greifen nah am linken Rand. Er gibt der Ferne ihren Maßstab. */
function tower(p: Painting, hour: Hour): void {
  const c = PALETTE[hour], dark = rgb(c.near), haze = rgb(c.haze), z = -13, x0 = -0.57, x1 = -0.41, fog = (q: V3) => mix(dark, haze, 0.22 * clamp((q[1] - seen(0, 0, z)[1]) / 2));
  p.poly([seen(x0, -0.7, z), seen(x1, -0.7, z), seen(x1, 0.78, z), seen(x0, 0.78, z)], fog);
  p.poly([seen(x0 - 0.02, 0.77, z + 0.1), seen(x1 + 0.02, 0.77, z + 0.1), seen(x1 + 0.02, 0.8, z + 0.1), seen(x0 - 0.02, 0.8, z + 0.1)], dark);
  p.poly([seen(x0 - 0.03, 0.8, z), seen(x1 + 0.03, 0.8, z), seen((x0 + x1) / 2, 1.42, z)], mix(dark, haze, 0.12));
  p.poly([seen(x1 + 0.024, 0.8, z + 0.02), seen(x1 + 0.03, 0.8, z + 0.02), seen((x0 + x1) / 2, 1.43, z + 0.02), seen((x0 + x1) / 2, 1.42, z + 0.02)], mix(rgb(c.rim), haze, 0.3));
  p.poly([seen(x1 - 0.005, -0.7, z + 0.02), seen(x1, -0.7, z + 0.02), seen(x1, 0.77, z + 0.02), seen(x1 - 0.005, 0.77, z + 0.02)], mix(rgb(c.rim), dark, 0.35));
  for (const [x, y] of [[-0.505, 0.55], [-0.505, 0.2]] as const) p.poly([seen(x, y, z + 0.05), seen(x + 0.028, y, z + 0.05), seen(x + 0.028, y + 0.055, z + 0.05), seen(x + 0.014, y + 0.075, z + 0.05), seen(x, y + 0.055, z + 0.05)], mix(rgb(c.lamp), dark, isDay(hour) ? 0.25 : 0));
}

function stars(kit: Kit, p: Painting): void {
  const random = kit.rng("sterne");
  for (let i = 0; i < 260; i++) {
    const x = -14 + random() * 36, y = -3 + random() * 24, s = 0.035 + random() ** 4 * 0.09, z = SKY + 0.3;
    p.poly([[x - s, y, z], [x, y - s, z], [x + s, y, z], [x, y + s, z]], mix(rgb(0xfff0d0), rgb(0x6a6a98), random() * 0.8));
  }
}

/** Mond als Scheibe, zur Kamera gedreht */
export const moon = (kit: Kit): BufferGeometry => kit.place(kit.lathe([[0, 0], [0.135 * scaleAt(SKY + 1), 0], [0, 0.02]], { segments: 48, bevel: 0 }), { at: seen(...MOON, SKY + 1), rotate: [90, 0, 0] });

export function view(kit: Kit, hour: Hour): { painting: BufferGeometry; cracks: BufferGeometry[] } {
  const p = new Painting(), c = PALETTE[hour], haze = rgb(c.haze);
  sky(kit, p, hour);
  if (hour === "glut") ember(kit, p);
  if (!isDay(hour)) stars(kit, p);
  ridge(kit, p, -44, HORIZON + 0.015, 0.05, mix(rgb(c.town), haze, 0.72), haze, mix(rgb(c.rim), haze, 0.4));
  const { back, front } = ring(kit.rng("ring-zimmer"));
  arena(p, back, LIGHT[hour]);
  const cracks = stone(kit, p, hour);
  arena(p, front, LIGHT[hour]);
  ridge(kit, p, -37, HORIZON - 0.045, 0.03, mix(rgb(c.town), haze, 0.55), haze, mix(rgb(c.rim), haze, 0.5));
  town(kit, p, hour);
  tower(p, hour);
  return { painting: p.done(), cracks };
}
