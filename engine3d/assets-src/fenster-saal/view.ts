// Was man durch das große Fenster vor dem Himmel sieht: der Kraterrand, das Incendium vor der untergehenden Sonne, davor die
// Pilgerstadt und die Dächer der Akademie.
import type { BufferGeometry } from "three";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { coat, DEPTH, depthOf, type Face, type Light, ring, rock, unitOf } from "../aussicht-korridor/ring.ts";
import { academy } from "./academy.ts";
import { clamp, EYE, HORIZON, HOURS, mix, rgb, scaleAt, seen, STONE, SUNK_AT, type Tone } from "./painting.ts";
import { LIGHT, Scenery, type Tint } from "./scenery.ts";
import { skyTone, SUNK } from "./sky.ts";
import { town } from "./town.ts";

const HILL = rgb(0x6e342f), DEEP = rgb(0x24141c), ROCK = rgb(0x4e262a), NIGHT = rgb(0x1c121e);
const late = (hour: number) => hour / (HOURS - 1);
type Ridge = { z: number; y: number; rough: number; fog: number; edge: number };
/** Höhenzug: Oberkante `y` in der Öffnung, unten löst er sich im Dunst auf. Darunter der Kratergrund für den Blick von oben. */
function ridge(kit: Kit, s: Scenery, { z, y, rough, fog, edge }: Ridge): void {
  const at = (x: number) => y + (kit.noise(x * 3.4 + z, z, 1) - 0.5) * rough + (kit.noise(x * 12, z, 4) - 0.5) * rough * 0.3 + (kit.noise(x * 41, z, 6) - 0.5) * rough * 0.12;
  const haze: Tint = (h) => LIGHT[h].haze, tone = (x: number): Tint => { const own = mix(HILL, NIGHT, 0.35 * kit.noise(x * 9, z, 8)); return (h) => mix(own.map((v, i) => v * LIGHT[h].dim[i]) as unknown as Tone, LIGHT[h].haze, fog); };
  const rim: Tint = (h) => mix(LIGHT[h].rim, LIGHT[h].haze, edge + 0.2 * late(h)), deep: Tint = (h) => DEEP.map((v, i) => v * LIGHT[h].dim[i]) as unknown as Tone;
  for (let x = -13, step = 0.15; x < 13; x += step) {
    step = Math.abs(x) < 2.6 ? 0.02 : 0.15;
    const [a, b, q] = [at(x), at(x + step), x + step], up = (u: number, v: number, dz = 0) => seen(u, v, z + dz);
    s.sheet([up(x, a - 0.32), up(q, b - 0.32), up(q, b), up(x, a)], [haze, haze, tone(q), tone(x)]);
    s.sheet([up(x, a, 0.02), up(q, b, 0.02), up(q, b + 0.004, 0.02), up(x, a + 0.004, 0.02)], [rim, rim, rim, rim]);
    s.sheet([up(x, -0.45), up(q, -0.45), up(q, b - 0.32), up(x, a - 0.32)], [deep, deep, haze, haze]);
    s.sheet([up(x, -8), up(q, -8), up(q, -0.45), up(x, -0.45)], [deep, deep, deep, deep]);
  }
}

/** Halbmesser des Steins im Bild */
const SIZE = 0.275;
/** Farben des Rings je Stand. Die Feuer der Wachen werden mit der Dämmerung kräftiger. */
const RING: readonly Light[] = LIGHT.map((l, h) => ({ wall: mix(rgb(0x38181f), rgb(0x120b1a), late(h)), haze: l.haze, edge: l.rim, ember: mix(rgb(0xffac64), rgb(0xd0563c), late(h)), lamp: mix(l.lamp, rgb(0xffb450), late(h)), fire: 0.25 + 0.75 * late(h), fog: 0.07 }));
/** Der Ring aus Bogengängen. Vom Fuß des Steins aus in Metern gerechnet, hier in den Maßstab des Fensters gebracht. */
function arena(s: Scenery, faces: readonly Face[]): void {
  const unit = unitOf(SIZE);
  for (const f of faces) s.sheet(f.corners.map(([x, y, near]) => seen(STONE[0] + x * unit, STONE[1] + y * unit, -depthOf(near))), f.corners.map((_, i): Tint => (h) => coat(f, i, RING[h])));
}

/** Das Incendium: ein halb versunkener, gespaltener Stein, seine Risse glimmen */
function stone(kit: Kit, s: Scenery): BufferGeometry[] {
  const z = -DEPTH, r = SIZE, n = 48, scale = r / 0.25, own = (h: number) => mix(ROCK, NIGHT, late(h));
  const outline = Array.from({ length: n + 1 }, (_, i): V2 => { const a = (Math.PI * i) / n, k = r * (1 + 0.13 * (kit.noise(a * 1.7, 2, 7) - 0.5) + 0.04 * (kit.noise(a * 7, 1, 3) - 0.5)); return [STONE[0] + Math.cos(a) * k * 1.12, STONE[1] + Math.sin(a) * k]; });
  // Der Fuß steht im Dunst, von unten glimmt es: Davor heben sich die Bögen des Rings ab.
  for (const [low, high] of [[0, 0.3], [0.3, 0.55], [0.55, 1]] as const) for (let i = 0; i < n; i++) {
    const on = (k: number, j: number): V2 => [STONE[0] + (outline[j][0] - STONE[0]) * k, STONE[1] + (outline[j][1] - STONE[1]) * k], four = [on(low, i), on(high, i), on(high, i + 1), on(low, i + 1)], all = low ? four : four.slice(0, 3);
    s.sheet(all.map(([x, y]) => seen(x, y, z)), all.map(([, y]): Tint => (h) => rock(own(h), RING[h], (y - STONE[1]) / r)));
  }
  // Die Sonne steht rechts dahinter: schmaler Saum auf dieser Seite
  const rim: Tint = (h) => LIGHT[h].rim;
  for (let i = 0; i < n * 0.55; i++) { const [a, b] = [outline[i], outline[i + 1]], thick = 0.009 * (1 - i / (n * 0.55)); s.sheet([[a[0] - thick, a[1]], [b[0] - thick, b[1] - thick * 0.4], b, a].map(([x, y]) => seen(x, y, z + 0.03)), [rim, rim, rim, rim]); }
  const cracks: V2[][] = [[[-0.03, 0.243], [0.02, 0.165], [-0.03, 0.113], [0.023, 0.05], [0.007, 0]], [[0.02, 0.165], [0.092, 0.117], [0.117, 0.05]], [[-0.03, 0.113], [-0.1, 0.083], [-0.125, 0.025]], [[0.092, 0.117], [0.15, 0.13]]];
  return cracks.map((line) => kit.tube(line.map(([x, y]) => seen(STONE[0] + x * scale, STONE[1] + y * scale, z + 0.1)), 0.0024 * scaleAt(z), { radial: 5, bend: 0.01 }));
}

/** Rauchfahne vor freiem Himmel. Der Rand hat die Farbe, die der Himmel dahinter in diesem Stand hat, deshalb läuft er weich aus. */
function smoke(kit: Kit, s: Scenery, [x, y]: V2, z: number, tall: number, lean: number, dense: number): void {
  const rows = 22, across = [-1, -0.6, -0.2, 0.2, 0.6, 1], k = scaleAt(z), far = scaleAt(-45) / k;
  const line = Array.from({ length: rows + 1 }, (_, j) => {
    const t = j / rows, half = 0.008 + 0.075 * t ** 0.8, mid = x + lean * t ** 1.4 + 0.035 * t * Math.sin(t * 9 + x * 20), v = y + tall * t;
    return across.map((u): [V3, Tint] => {
      const p = seen(mid + u * half, v, z), back: V3 = [p[0] * far, EYE[1] + (p[1] - EYE[1]) * far, 0], puff = clamp((1 - u * u) * (0.55 + 0.9 * (kit.noise(mid * 14, v * 11 - u, 9) - 0.3))) * dense * (1 - t) ** 0.8 * Math.min(1, t * 8 + 0.4);
      return [p, (h) => mix(skyTone(kit, back[0], back[1] - SUNK[h]), mix(LIGHT[h].haze, DEEP, 0.55), puff)];
    });
  });
  for (let j = 0; j < rows; j++) for (let i = 0; i < across.length - 1; i++) { const four = [line[j][i], line[j][i + 1], line[j + 1][i + 1], line[j + 1][i]]; s.sheet(four.map(([p]) => p), four.map(([, t]) => t)); }
}

export const disc = (kit: Kit): BufferGeometry => kit.place(kit.lathe([[0, 0], [0.075 * scaleAt(SUNK_AT), 0], [0, 0.02]], { segments: 48, bevel: 0 }), { rotate: [90, 0, 0] });

/** Je Stand ein Bild, dazu die Risse im Incendium */
export function view(kit: Kit): { hours: BufferGeometry[]; cracks: BufferGeometry } {
  const s = new Scenery();
  ridge(kit, s, { z: -43.5, y: HORIZON + 0.03, rough: 0.1, fog: 0.72, edge: 0.35 });
  const { back, front } = ring(kit.rng("ring-saal"));
  arena(s, back);
  const cracks = stone(kit, s);
  arena(s, front);
  ridge(kit, s, { z: -37.6, y: HORIZON - 0.07, rough: 0.05, fog: 0.55, edge: 0.5 });
  town(kit, s);
  academy(kit, s);
  smoke(kit, s, [-0.36, 0.72], -30, 0.95, -0.22, 0.75);
  return { hours: s.hours(), cracks: kit.merge(cracks) };
}
