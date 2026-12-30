// Der Hof der Akademie vor dem Fenster: ferne Hügel, ein Flügel mit Bogengang und steilen Dächern, ein Treppenturm, die Hofmauer mit Tor
// und der Boden. Alles in Winkeln vom Fenster aus.
import { mix, rgb, type Tone } from "../aussicht-korridor/brush.ts";
import type { V2 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import type { Panorama } from "./project.ts";
import { type Hour, LOOK } from "./sky.ts";

type Brush = { /** Schnee, bei Tag oder unter dem Mond */ white: Tone; kit: Kit; p: Panorama; wall: Tone; roof: Tone; haze: Tone; rim: Tone; ground: Tone; lamp: Tone; on: number; snow: boolean };
const DAY: Tone = [206, 218, 240], NIGHT: Tone = [112, 126, 184];
const arch = (a: number, e: number, w: number, h: number): V2[] => [[a - w / 2, e], [a + w / 2, e], ...Array.from({ length: 9 }, (_, i): V2 => { const t = (Math.PI * i) / 8; return [a + (Math.cos(t) * w) / 2, e + h - w / 2 + (Math.sin(t) * w) / 2]; })];

function hills(b: Brush): void {
  for (const [base, rough, fog, near] of [[3.4, 2.2, 0.72, 1], [2, 1.6, 0.5, 2]] as const) b.p.band(-84, 78, () => -4, (a) => base + b.kit.noise(a * 0.09, near, 3) * rough, near, ([, e]) => mix(b.haze, mix(b.wall, b.haze, fog), (e + 1) / 4), 1.5);
}
type House = { a: number; w: number; eaves: number; ridge: number; near: number; fog: number };
/** Steiles Dach mit Gauben und Schornsteinen, an der Traufe die helle Kante oder eine Lage Schnee */
function house(b: Brush, { a, w, eaves, ridge, near, fog }: House, random: () => number): void {
  const { p } = b, wall = mix(b.wall, b.haze, fog), roof = mix(b.roof, b.haze, fog), slope = (ridge - eaves) * 0.42, top = b.snow ? mix(b.white, b.haze, 0.25 + fog * 0.5) : b.rim;
  p.band(a, a + w, () => -3, () => eaves, near, ([, e]) => mix(mix(wall, b.haze, 0.35), wall, (e + 3) / (eaves + 3)), 2);
  p.band(a - 0.3, a + w + 0.3, () => eaves, (x) => Math.min(ridge, eaves + ((ridge - eaves) * Math.min(x - a + 0.3, a + w + 0.3 - x)) / slope), near + 0.2, b.snow ? ([, e]) => mix(roof, top, 0.55 + 0.35 * ((e - eaves) / (ridge - eaves))) : roof, 0.4);
  p.band(a - 0.3, a + w + 0.3, () => eaves - 0.12, () => eaves + (b.snow ? 0.22 : 0.05), near + 0.3, top, 2);
  p.band(a + slope, a + w - slope, () => ridge - 0.02, () => ridge + (b.snow ? 0.2 : 0.09), near + 0.3, top, 2);
  for (let x = a + slope + 0.4; x < a + w - slope - 0.5; x += 2.2 + random() * 1.6) {
    const h = 0.9 + random() * 0.8; p.box(x, x + 0.42, ridge - 0.5, ridge + h, near + 0.1, roof); p.box(x - 0.08, x + 0.5, ridge + h, ridge + h + (b.snow ? 0.24 : 0.12), near + 0.15, top);
    const d = x + 0.9; p.shape([[d, eaves + 0.35], [d + 0.9, eaves + 0.35], [d + 0.9, eaves + 1], [d + 0.45, eaves + 1.6], [d, eaves + 1]], near + 0.35, wall);
    p.box(d + 0.27, d + 0.63, eaves + 0.5, eaves + 1, near + 0.4, random() < b.on ? b.lamp : mix(roof, [0, 0, 0], 0.3));
  }
  for (let x = a + 0.9; x < a + w - 0.6; x += 1.45) for (let e = eaves - 1.5; e > 2.2; e -= 1.7) p.shape(arch(x, e, 0.46, 0.98), near + 0.25, random() < b.on ? mix(b.lamp, wall, random() * 0.3) : mix(wall, [10, 6, 18], 0.45));
}
/** Treppenturm mit spitzem Helm, er steht neben der Sonne und macht den Himmel zum Bild */
function tower(b: Brush, a: number, w: number, high: number, near: number): void {
  const { p } = b, wall = mix(b.wall, b.haze, 0.1), roof = mix(b.roof, b.haze, 0.05), rim = b.snow ? b.white : b.rim;
  p.box(a, a + w, -3, high, near, ([x]) => mix(wall, b.haze, 0.22 * (x - a) / w));
  p.box(a - 0.25, a + w + 0.25, high - 0.25, high + 0.1, near + 0.1, mix(wall, rim, 0.3));
  p.shape([[a - 0.45, high + 0.1], [a + w + 0.45, high + 0.1], [a + w / 2, high + w * 2.1]], near + 0.2, roof);
  p.shape([[a + w + 0.45, high + 0.1], [a + w / 2, high + w * 2.1], [a + w * (b.snow ? 0.62 : 0.86) + (b.snow ? 0 : 0.2), high + 0.1]], near + 0.3, rim);
  p.box(a + w - 0.12, a + w, 0, high - 0.25, near + 0.1, mix(wall, b.rim, 0.55));
  for (const e of [2.5, 5.2, 7.9]) if (e < high - 1.2) p.shape(arch(a + w / 2 + (e - 5) * 0.12, e, 0.42, 1), near + 0.25, e === 5.2 || b.on > 0.4 ? b.lamp : mix(wall, [0, 0, 0], 0.4));
}
/** Bogengang am Fuß des Flügels, Hofmauer mit Tor, Boden mit Laub oder Schnee */
function court(b: Brush, random: () => number): void {
  const { p, kit } = b, front = mix(b.wall, [0, 0, 0], 0.25), top = b.snow ? b.white : mix(b.rim, front, 0.3);
  for (let a = -24; a < 26; a += 1.7) p.shape(arch(a, -2.6, 1.15, 3.2), 5, mix(front, [0, 0, 0], 0.35));
  p.band(-84, 78, () => -34, () => -2.4, 5.4, ([a, e]) => { const far = Math.min(1, (e + 34) / 31.6) ** 3; return mix(mix(b.ground, [0, 0, 0], 0.45), b.ground, far * (0.6 + 0.4 * kit.noise(a * 0.4, e * 0.7, 2))); }, 2);
  for (const [a0, a1] of [[-60, -6.4], [-2.6, 40]] as const) { p.band(a0, a1, () => -4.6, (a) => -1.1 + 0.05 * kit.noise(a, 1, 1), 6, front, 2); p.band(a0, a1, () => -1.25, () => (b.snow ? -0.78 : -1), 6.1, top, 2); }
  for (const a of [-6.7, -2.9]) { p.box(a, a + 0.6, -4.8, 0.1, 6.3, mix(front, [0, 0, 0], 0.15)); p.box(a - 0.12, a + 0.72, 0.1, b.snow ? 0.48 : 0.28, 6.4, top); }
  for (let i = 0; i < 240; i++) { const a = -20 + random() * 44, e = -4.4 - random() ** 1.6 * 15, w = 0.12 - e * 0.014, tone = b.snow ? mix(b.ground, b.white, random()) : mix(b.ground, random() < 0.5 ? b.rim : b.roof, 0.2 + random() * 0.5); p.shape([[a - w, e], [a, e - w * 0.3], [a + w, e], [a, e + w * 0.3]], 6.6, tone); }
}
/** Kronen im Hof: Schatten und Licht. Nur in Frühling und Sommernacht stehen dort Bäume voll, sonst sind sie zu kahl, um aufzufallen. */
const CROWNS: Partial<Record<Hour, [Tone, Tone]>> = { fruehling: [[150, 146, 188], [246, 238, 248]], sommernacht: [[18, 24, 58], [66, 84, 150]], schwefelbluete: [[160, 136, 118], [252, 240, 212]] };
function orchard({ p, kit, roof }: Brush, shade: Tone, light: Tone): void {
  const random = kit.rng("obstbaeume"), puff = (a: number, e: number, r: number, near: number, tone: Tone) => p.shape(Array.from({ length: 11 }, (_, k): V2 => { const t = (k * 2 * Math.PI) / 11, wave = r * (0.86 + random() * 0.28); return [a + Math.cos(t) * wave, e + Math.sin(t) * wave * 0.86]; }), near, tone);
  for (const [a, foot, size] of [[-20, -4.6, 1], [-12.4, -5.6, 1.25], [1.6, -5, 1.1], [9.6, -6.2, 1.4], [18, -5, 1.1]] as const) {
    p.shape([[a - 0.16 * size, foot], [a + 0.16 * size, foot], [a + 0.09 * size, foot + 3 * size], [a - 0.09 * size, foot + 3 * size]], 7, roof);
    // Von hinten nach vorn und von unten nach oben heller: Das Licht kommt vom Himmel.
    for (let i = 0; i < 64; i++) { const t = i / 64, turn = random() * 6.28, far = Math.sqrt(random()) * 1.75 * size, up = Math.sin(turn) * far * 0.72; puff(a + Math.cos(turn) * far, foot + 3.5 * size + up, (0.55 - 0.33 * t) * size, 7.05 + t * 0.4, mix(shade, light, Math.min(1, Math.max(0, 0.12 + t * 0.5 + (up / size) * 0.3 + (random() - 0.5) * 0.25)))); }
  }
}
/** Pfützen im Hof halten den Himmel fest */
function puddles({ kit, p, haze, ground }: Brush): void {
  const random = kit.rng("pfuetzen"), bright = mix(haze, [200, 212, 234], 0.12);
  for (let i = 0; i < 26; i++) {
    const e = -5 - random() ** 1.3 * 13, a = -18 + random() * 38, w = 0.8 + random() * 2.2 - e * 0.09, h = 0.12 - e * 0.028;
    p.shape(Array.from({ length: 16 }, (_, k): V2 => { const t = (k * Math.PI) / 8, wave = 1 + 0.28 * Math.sin(t * 3 + i); return [a + Math.cos(t) * w * wave, e + Math.sin(t) * h * wave]; }), 6.8, ([, y]) => mix(ground, bright, 0.2 + 0.6 * Math.min(1, Math.max(0, (e + h - y) / (2 * h)))));
  }
}
export function yard(kit: Kit, p: Panorama, hour: Hour): void {
  const l = LOOK[hour], random = kit.rng(`hof-${l.snow ? "schnee" : "herbst"}`), b: Brush = { kit, p, white: l.moon ? NIGHT : DAY, wall: rgb(l.wall), roof: rgb(l.roof), haze: rgb(l.haze), rim: rgb(l.rim), ground: rgb(l.ground), lamp: rgb(l.lamp), on: l.on, snow: l.snow };
  hills(b);
  house(b, { a: -58, w: 30, eaves: 7, ridge: 12, near: 3, fog: 0.3 }, random);
  house(b, { a: 6.5, w: 34, eaves: 5.6, ridge: 9.6, near: 3, fog: 0.34 }, random);
  house(b, { a: -26, w: 33.5, eaves: 4, ridge: 7.2, near: 4, fog: 0.22 }, random);
  tower(b, -14.5, 2.7, 11.6, 4.6);
  court(b, random);
  if (hour === "regen") puddles(b);
  const grown = CROWNS[hour];
  if (grown) orchard(b, ...grown);
}
