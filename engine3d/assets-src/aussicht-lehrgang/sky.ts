// Himmel und Farben hinter dem Fenster des Lehrgangs, je Tageszeit eine Fassung. Die Farbwelt der Aussicht steht nur hier.
import { clamp, mix, rgb, type Tone } from "../aussicht-korridor/brush.ts";
import type { V2 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { MOON, NOON } from "../lehrgang-huelle/measures.ts";
import type { Panorama } from "./project.ts";

export type Hour = "herbst" | "regen" | "abend" | "schnee" | "schneeabend" | "fruehling" | "sommernacht";
type Look = {
  /** Grad über dem Horizont → Farbe */ stops: readonly (readonly [number, number])[];
  cloud: number; lit: number; glow: number; wide: number; strong: number; /** Licht am Himmel: Sonne oder Mond */ at: V2;
  wall: number; roof: number; haze: number; rim: number; ground: number; lamp: number; /** Anteil heller Fenster */ on: number; snow: boolean;
  /** Mond: Halbmesser in Grad. Nur wo einer steht, sind auch Sterne. */ moon?: number;
};
const EVENING: Look = {
  stops: [[-10, 0x4a4470], [0, 0x4c4674], [5, 0x3a3c6c], [14, 0x282f60], [30, 0x1a2250], [70, 0x10163a]],
  cloud: 0x1a1d40, lit: 0x8a98d8, glow: 0xaab8f0, wide: 0.13, strong: 0.6, at: [-7, 17],
  wall: 0x171a38, roof: 0x0f1128, haze: 0x3a3c6a, rim: 0x7484c8, ground: 0x1b2042, lamp: 0xffb958, on: 0.5, snow: false, moon: 1.25,
};
/** Frühling, Regen und Sommernacht folgen der Farbwelt von Kapitel 1: Silber vom Himmel, Schatten blauviolett, warm nur die Lampen in den Fenstern. */
export const LOOK: Record<Hour, Look> = {
  herbst: {
    stops: [[-10, 0xffd890], [0, 0xffd894], [7, 0xffc878], [16, 0xf6b468], [30, 0xe8a068], [48, 0xb88078], [70, 0x80688a]],
    cloud: 0xc07a58, lit: 0xffe8b8, glow: 0xfff4cc, wide: 0.055, strong: 0.95, at: [0, NOON.herbst],
    wall: 0x6e3a30, roof: 0x46232a, haze: 0xf4b070, rim: 0xffd890, ground: 0x9a5a34, lamp: 0xffe0a0, on: 0.08, snow: false,
  },
  schnee: {
    stops: [[-10, 0xc4c0cc], [0, 0xccc6ce], [6, 0xb4b8cc], [14, 0x94a2c2], [26, 0x7084ae], [45, 0x506696], [70, 0x3c5080]],
    cloud: 0x5c6c94, lit: 0xe8ecf4, glow: 0xfffaf0, wide: 0.24, strong: 0.95, at: [0, NOON.winter],
    wall: 0x343a58, roof: 0x282e4a, haze: 0x98a4c4, rim: 0xe4ecfa, ground: 0xaab8d6, lamp: 0xffd48a, on: 0.22, snow: true,
  },
  regen: {
    stops: [[-10, 0x8e98b4], [0, 0x929cb8], [6, 0x8691b0], [14, 0x7682a6], [28, 0x626d96], [48, 0x525c86], [70, 0x464f78]],
    cloud: 0x485078, lit: 0xaab6d0, glow: 0xb8c4dc, wide: 0.05, strong: 0.25, at: [0, NOON.herbst],
    wall: 0x30344e, roof: 0x262840, haze: 0x8490ae, rim: 0x98a6c6, ground: 0x484e6a, lamp: 0xffd08a, on: 0.3, snow: false,
  },
  abend: EVENING,
  schneeabend: { ...EVENING, ground: 0x4c5688, rim: 0x8c9ad4, snow: true },
  fruehling: {
    stops: [[-10, 0xe0eaf6], [0, 0xe4eef8], [7, 0xcfdff4], [16, 0xb0c8ea], [30, 0x8caada], [48, 0x708eca], [70, 0x5c78b4]],
    cloud: 0xa4b4d6, lit: 0xffffff, glow: 0xffffff, wide: 0.07, strong: 0.7, at: [0, NOON.fruehling],
    wall: 0x505478, roof: 0x3c4060, haze: 0xc0d0ea, rim: 0xf0f6ff, ground: 0x78909c, lamp: 0xffe0a8, on: 0.06, snow: false,
  },
  sommernacht: {
    stops: [[-10, 0x4a5aa0], [0, 0x4a5aa0], [5, 0x3a4890], [14, 0x2a367c], [30, 0x1c2464], [70, 0x12164a]],
    cloud: 0x20285e, lit: 0x9cacec, glow: 0xb4c4ff, wide: 0.1, strong: 0.6, at: [MOON.around, MOON.up],
    wall: 0x1a1d44, roof: 0x121432, haze: 0x3c4a8c, rim: 0x8c9ee8, ground: 0x222c56, lamp: 0xffb958, on: 0.3, snow: false, moon: 1.6,
  },
};
export function skyTone(kit: Kit, hour: Hour, a: number, e: number): Tone {
  const look = LOOK[hour], { stops } = look, k = Math.max(1, stops.findIndex(([at]) => at > e)), [from, low] = stops[k - 1], [to, high] = stops[k], away = Math.hypot(a - look.at[0], e - look.at[1]);
  const tone = mix(rgb(low), rgb(high), (e - from) / (to - from)), at = (q: number) => kit.noise(a * 0.05 + stops[1][1] * 1e-6, q * 0.16, 2) * 0.7 + kit.noise(a * 0.17, q * 0.5, 6) * 0.3;
  const cloud = clamp((at(e) - 0.46) * 3.2) * clamp(e / 4), edge = clamp((at(e) - at(e - 1.8)) * 4) * clamp(1.2 - away / 45);
  return mix(mix(tone, mix(rgb(look.cloud), rgb(look.lit), edge), cloud * 0.6), rgb(look.glow), Math.exp(-away * look.wide * 1.6) * look.strong);
}
export function sky(kit: Kit, p: Panorama, hour: Hour): void {
  const column = (a: number, w: number) => { for (let e = -6; e < 66; e += e < 34 ? 1.2 : 4) { const h = e < 34 ? 1.2 : 4; p.box(a, a + w, e, Math.min(66, e + h), 0, ([x, y]) => skyTone(kit, hour, x, y)); } };
  for (let a = -84; a < 80; a += 2) column(a, 2);
  const { moon, at: [ma, me] } = LOOK[hour];
  if (moon === undefined) return;
  const random = kit.rng("sterne-lehrgang");
  for (let i = 0; i < 260; i++) { const a = -70 + random() * 140, e = 9 + random() * 50, r = 0.05 + random() ** 4 * 0.12, t = mix(skyTone(kit, hour, a, e), rgb(0xe8ecff), 0.35 + random() * 0.5); p.shape([[a - r, e], [a, e - r], [a + r, e], [a, e + r]], 0.4, t); }
  const disc = (r: number, da: number, shade: Tone, near: number) => p.shape(Array.from({ length: 40 }, (_, i): V2 => { const t = (i * Math.PI) / 20; return [ma + da + Math.cos(t) * r, me + Math.sin(t) * r]; }), near, shade);
  disc(moon, 0, rgb(0xf2f0ff), 0.5);
}
