// Was man durch das runde Fenster sieht: die Pilgerstadt im Krater, das Incendium, einen Turm der Akademie. Unbeleuchtet
// (`bild`), Dunst und Gegenlicht sind gemalt, einmal für die Dämmerung und einmal für den Abend. Die Standardkamera schaut von
// oben durch das Fenster, der Horizont liegt deshalb tief: Er soll im unteren Viertel der Öffnung stehen.
import { BufferAttribute, BufferGeometry } from "three";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { coat, DEPTH, depthOf, type Face, type Light, ring, rock, unitOf } from "../aussicht-korridor/ring.ts";
import { WINDOW } from "./measures.ts";

export type Hour = "tag" | "abend";
type Tone = readonly [number, number, number];
const rgb = (hex: number): Tone => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
const clamp = (t: number) => Math.min(1, Math.max(0, t));
const mix = (a: Tone, b: Tone, t: number): Tone => a.map((v, i) => v + (b[i] - v) * clamp(t)) as unknown as Tone;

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
export const SKY = -46, HORIZON = 0.4, SUN: V2 = [0.23, 0.52], MOON: V2 = [0.29, 1.2], STONE: V2 = [-0.135, 0.36];

const PALETTE = {
  tag: { stops: [[-9, 0xffdfa6], [0, 0xffd592], [1.1, 0xf6b26e], [3, 0xd98058], [6, 0x9a4e4a], [11, 0x5c3044], [20, 0x3a2038]], haze: 0xf0a868, near: 0x2c1a20, town: 0x7a4038, stone: 0x5a2e30, lamp: 0xffd890, lit: 0.16, rim: 0xffcf88 },
  abend: { stops: [[-9, 0x7e4a58], [0, 0x74455a], [1.4, 0x5a3a5c], [3.6, 0x3c305c], [7, 0x2a2850], [12, 0x1c1c3e], [20, 0x14142e]], haze: 0x5c3e5a, near: 0x0e0c16, town: 0x241c30, stone: 0x18121e, lamp: 0xffc868, lit: 0.6, rim: 0x7c84b8 },
} as const;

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

function skyTone(kit: Kit, hour: Hour, [x, y]: V3): Tone {
  const { stops, rim } = PALETTE[hour], [, base] = seen(0, HORIZON, SKY), h = (y - base) * 1.25, k = Math.max(1, stops.findIndex(([at]) => at > h)), [a, from] = stops[k - 1], [b, to] = stops[k];
  let tone = mix(rgb(from), rgb(to), (h - a) / (b - a));
  // Lange Wolkenbänder, von unten beleuchtet
  const band = kit.noise(x * 0.13 + 3, h * 0.8, hour === "tag" ? 1 : 5), cloud = clamp((band - 0.5) * 4) * clamp(h / 1.2) * clamp((16 - h) / 8);
  tone = mix(tone, mix(rgb(hour === "tag" ? 0x8a3f48 : 0x1e1a38), rgb(rim), (kit.noise(x * 0.13 + 3, (h - 0.35) * 0.8, hour === "tag" ? 1 : 5) < band ? 0.5 : 0.1)), cloud * 0.62);
  const [sx, sy] = seen(...(hour === "tag" ? SUN : MOON), SKY), d = Math.hypot((x - sx) * 0.75, y - sy);
  return mix(tone, rgb(hour === "tag" ? 0xfff0c0 : 0x8f94c8), Math.exp(-d * (hour === "tag" ? 0.42 : 0.7)) * (hour === "tag" ? 0.85 : 0.5));
}

function sky(kit: Kit, p: Painting, hour: Hour): void {
  const xs = Array.from({ length: 81 }, (_, i) => -46 + i * 1.35), ys = [...Array.from({ length: 49 }, (_, i) => -13 + i * 0.4), 9, 12, 16, 22, 30, 42], tone = (q: V3) => skyTone(kit, hour, q);
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < ys.length - 1; j++) p.poly([[xs[i], ys[j], SKY], [xs[i + 1], ys[j], SKY], [xs[i + 1], ys[j + 1], SKY], [xs[i], ys[j + 1], SKY]], tone);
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
function house(p: Painting, z: number, [x, y]: V2, w: number, h: number, roof: number, tone: Tone, haze: Tone, light: Tone | undefined): void {
  const low = seen(0, y - 0.12, z)[1], high = seen(0, y + h, z)[1], fog = (q: V3) => mix(haze, tone, (q[1] - low) / (high - low));
  p.poly([seen(x, y - 0.12, z), seen(x + w, y - 0.12, z), seen(x + w, y + h, z), seen(x, y + h, z)], fog);
  p.poly([seen(x - 0.003, y + h, z), seen(x + w + 0.003, y + h, z), seen(x + w / 2, y + h + roof, z)], mix(tone, rgb(0x120a10), 0.3));
  if (light) p.poly([seen(x + w * 0.35, y + h * 0.35, z + 0.05), seen(x + w * 0.35 + 0.006, y + h * 0.35, z + 0.05), seen(x + w * 0.35 + 0.006, y + h * 0.35 + 0.009, z + 0.05), seen(x + w * 0.35, y + h * 0.35 + 0.009, z + 0.05)], light);
}

function town(kit: Kit, p: Painting, hour: Hour): void {
  const c = PALETTE[hour], haze = rgb(c.haze), random = kit.rng("pilgerstadt");
  for (const [z, y, size, fog] of [[-35, 0.3, 0.032, 0.62], [-29, 0.23, 0.045, 0.42], [-22, 0.14, 0.065, 0.2]] as const) {
    const tone = mix(rgb(c.town), haze, fog);
    for (let x = -2.4; x < 3; x += size * (0.7 + random() * 0.7)) {
      const tower = random() < 0.09, w = size * (tower ? 0.4 : 0.7 + random() * 0.7), h = size * (tower ? 2 : 0.5 + random() * 0.7);
      house(p, z - random(), [x, y + (random() - 0.5) * size * 0.7], w, h, size * (tower ? 1.3 : 0.45), mix(tone, rgb(0x100a14), random() * 0.18), mix(haze, tone, 0.3), random() < c.lit ? mix(rgb(c.lamp), haze, fog * 0.5) : undefined);
    }
  }
}

/** Halbmesser des Steins im Bild */
const SIZE = 0.165;
const LIGHT: Record<Hour, Light> = {
  tag: { wall: rgb(0x3e1c22), haze: rgb(PALETTE.tag.haze), edge: rgb(PALETTE.tag.rim), ember: rgb(0xffb068), lamp: rgb(PALETTE.tag.lamp), fire: 0.25, fog: 0.12 },
  abend: { wall: rgb(0x100c16), haze: rgb(PALETTE.abend.haze), edge: rgb(PALETTE.abend.rim), ember: rgb(0xc05a3c), lamp: rgb(0xffb450), fire: 1, fog: 0.1 },
};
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
  for (const [x, y] of [[-0.505, 0.55], [-0.505, 0.2]] as const) p.poly([seen(x, y, z + 0.05), seen(x + 0.028, y, z + 0.05), seen(x + 0.028, y + 0.055, z + 0.05), seen(x + 0.014, y + 0.075, z + 0.05), seen(x, y + 0.055, z + 0.05)], mix(rgb(c.lamp), dark, hour === "tag" ? 0.25 : 0));
}

function stars(kit: Kit, p: Painting): void {
  const random = kit.rng("sterne");
  for (let i = 0; i < 260; i++) {
    const x = -14 + random() * 36, y = -3 + random() * 24, s = 0.035 + random() ** 4 * 0.09, z = SKY + 0.3;
    p.poly([[x - s, y, z], [x, y - s, z], [x + s, y, z], [x, y + s, z]], mix(rgb(0xfff0d0), rgb(0x6a6a98), random() * 0.8));
  }
}

export const disc = (kit: Kit, at: V2, r: number): BufferGeometry => kit.place(kit.lathe([[0, 0], [r * scaleAt(SKY + 1), 0], [0, 0.02]], { segments: 48, bevel: 0 }), { at: seen(...at, SKY + 1), rotate: [90, 0, 0] });

export function view(kit: Kit, hour: Hour): { painting: BufferGeometry; cracks: BufferGeometry[] } {
  const p = new Painting(), c = PALETTE[hour], haze = rgb(c.haze);
  sky(kit, p, hour);
  if (hour === "abend") stars(kit, p);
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
