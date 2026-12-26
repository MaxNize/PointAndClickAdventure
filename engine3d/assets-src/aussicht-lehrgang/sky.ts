// Himmel und Farben hinter dem Fenster des Lehrgangs, je Tageszeit eine Fassung. Die Farbwelt der Aussicht steht nur hier.
import { clamp, mix, rgb, type Tone } from "../aussicht-korridor/brush.ts";
import type { V2 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { NOON } from "../lehrgang-huelle/measures.ts";
import type { Panorama } from "./project.ts";

export type Hour = "herbst" | "schnee" | "abend";
type Look = {
  /** Grad über dem Horizont → Farbe */ stops: readonly (readonly [number, number])[];
  cloud: number; lit: number; glow: number; wide: number; strong: number; /** Licht am Himmel: Sonne oder Mond */ at: V2;
  wall: number; roof: number; haze: number; rim: number; ground: number; lamp: number; /** Anteil heller Fenster */ on: number; snow: boolean;
};
export const LOOK: Record<Hour, Look> = {
  herbst: {
    stops: [[-10, 0xffd890], [0, 0xffd894], [7, 0xffc878], [16, 0xf6b468], [30, 0xe8a068], [48, 0xb88078], [70, 0x80688a]],
    cloud: 0xc07a58, lit: 0xffe8b8, glow: 0xfff4cc, wide: 0.055, strong: 0.95, at: [0, NOON.herbst],
    wall: 0x6e3a30, roof: 0x46232a, haze: 0xf4b070, rim: 0xffd890, ground: 0x9a5a34, lamp: 0xffe0a0, on: 0.08, snow: false,
  },
  schnee: {
    stops: [[-10, 0xe8dcd4], [0, 0xeee0d4], [6, 0xe4d8d6], [14, 0xcdd0dc], [26, 0xa9b8d2], [45, 0x8097bd], [70, 0x5f78a6]],
    cloud: 0x92a2c0, lit: 0xfff4e4, glow: 0xfff6e2, wide: 0.11, strong: 0.95, at: [0, NOON.winter],
    wall: 0x4e5068, roof: 0x3c4058, haze: 0xc8cddb, rim: 0xffffff, ground: 0xdde6f4, lamp: 0xffd48a, on: 0.22, snow: true,
  },
  abend: {
    stops: [[-10, 0x4a4470], [0, 0x4c4674], [5, 0x3a3c6c], [14, 0x282f60], [30, 0x1a2250], [70, 0x10163a]],
    cloud: 0x1a1d40, lit: 0x8a98d8, glow: 0xaab8f0, wide: 0.13, strong: 0.6, at: [-7, 17],
    wall: 0x171a38, roof: 0x0f1128, haze: 0x3a3c6a, rim: 0x7484c8, ground: 0x1b2042, lamp: 0xffb958, on: 0.5, snow: false,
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
  if (hour !== "abend") return;
  const random = kit.rng("sterne-lehrgang"), [ma, me] = LOOK.abend.at;
  for (let i = 0; i < 260; i++) { const a = -70 + random() * 140, e = 9 + random() * 50, r = 0.05 + random() ** 4 * 0.12, t = mix(skyTone(kit, hour, a, e), rgb(0xe8ecff), 0.35 + random() * 0.5); p.shape([[a - r, e], [a, e - r], [a + r, e], [a, e + r]], 0.4, t); }
  const disc = (r: number, da: number, shade: Tone, near: number) => p.shape(Array.from({ length: 40 }, (_, i): V2 => { const t = (i * Math.PI) / 20; return [ma + da + Math.cos(t) * r, me + Math.sin(t) * r]; }), near, shade);
  disc(1.25, 0, rgb(0xf2f0ff), 0.5);
}
