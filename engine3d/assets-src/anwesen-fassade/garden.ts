// Vor der Front: unberührte Schneedecke, der Weg vom Tor zur Treppe, gleiche Eiben, zwei schwarze Torpfosten. Dahinter Himmel und Bäume.
import type { BufferGeometry } from "three";
import type { Kit } from "../kit/index.ts";
import { Canvas, mix, ramp, rgb } from "../kit/pinsel.ts";
import type { V2, V3 } from "../kit/solid.ts";
import { smooth } from "../tore-schnee/drift.ts";
import { lightUp, SNOW } from "./light.ts";
import { DRIVE, ease, POST, YEW } from "./plan.ts";
import { bonnet, pillow } from "./snow.ts";

/** Höhe der Schneedecke: flache Wellen, der Weg eingesunken mit einem Wall daneben, an der Mauer angeweht */
export function depth(kit: Kit, x: number, z: number): number {
  const side = Math.abs(x), way = ease(DRIVE + 0.25, DRIVE - 0.2, side), bank = Math.exp(-(((side - DRIVE - 0.4) / 0.28) ** 2));
  return 0.16 * kit.noise(x * 0.3, z * 0.3, 3, 2) * (1 - 0.7 * way) + 0.05 * kit.noise(x * 1.3, z * 1.3, 3, 3) - 0.1 * way + 0.09 * bank + 0.3 * ease(1.6, 0.4, z) * ease(1.9, 2.8, side) - 0.06;
}
/** Dunkler am Fuß der Eiben und Pfosten, zum Betrachter hin ruhiger */
function shade([x, , z]: V3): number {
  const at = Math.abs(x), foot = (cx: number, cz: number, r: number) => 0.6 * Math.exp(-((at - cx) ** 2 + (z - cz) ** 2) / (r * r));
  return (1 - 0.35 * ease(9, 19, z)) * (1 - Math.max(foot(POST.x, POST.z, 0.6), ...YEW.z.map((cz) => foot(YEW.x, cz, 0.62)))) * (1 - 0.12 * ease(DRIVE + 0.1, DRIVE - 0.3, at));
}
export function ground(kit: Kit): BufferGeometry {
  const cols = 84, rows = 56, points: V3[] = [], index: number[] = [], wide = 20;
  // Zur Mitte und zur Front hin enger: Dort liegen der Weg und der warme Schein.
  const xs = Array.from({ length: cols + 1 }, (_, i) => { const t = (i / cols) * 2 - 1; return wide * (0.45 * t + 0.55 * t ** 3); }), zs = Array.from({ length: rows + 1 }, (_, i) => 0.3 + 18.7 * (i / rows) ** 1.5);
  for (const z of zs) for (const x of xs) points.push([x, depth(kit, x, z), z]);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const p = j * (cols + 1) + i; index.push(p, p + cols + 1, p + cols + 2, p, p + cols + 2, p + 1); }
  const g = smooth(points, points.flatMap(() => [1, 0, 0.5, 0.5]), index);
  // Der Schein der Fenster bleibt vor der Front, sonst färbten zwanzig zusammen den ganzen Schnee rosa. Hänge zum Betrachter hin liegen im Schatten des Himmels, so liest man die Wellen.
  return lightUp(g, ([x, , z], n) => { const k = (0.86 + 0.28 * kit.noise(x * 2.2, z * 2.2, 5, 9)) * (1 - 1.1 * Math.max(-0.12, Math.min(0.4, n[2]))); return [SNOW[0] * k, SNOW[1] * k, SNOW[2] * k]; }, { sky: shade, warm: ([, , z]) => 2.4 - 2.37 * ease(0.9, 6.5, z) });
}

/** Zwei Torpfosten mit Platte und Kugel, daneben das Gitter der Mauer */
export function gate(kit: Kit): { iron: BufferGeometry[]; snow: BufferGeometry[] } {
  const { x: X, z: Z, half: H, high } = POST, iron: BufferGeometry[] = [], snow: BufferGeometry[] = [], block = (w: number, h: number, d: number, at: V3, bevel = 0.02) => kit.place(kit.bevelBox(w, h, d, { bevel, rim: 0 }), { at });
  for (const s of [-1, 1]) {
    const x = s * X;
    iron.push(block(2 * H + 0.12, 0.5, 2 * H + 0.12, [x, 0.2, Z]), block(2 * H, high - 0.4, 2 * H, [x, 0.45 + (high - 0.45) / 2, Z], 0.03), block(0.4, 1.4, 0.03, [x, 1.5, Z + H + 0.01], 0.012), block(2 * H + 0.2, 0.09, 2 * H + 0.2, [x, high + 0.03, Z]), block(2 * H + 0.1, 0.07, 2 * H + 0.1, [x, high - 0.06, Z]));
    iron.push(kit.place(kit.lathe([[0, 0], [0.16, 0], [0.16, 0.05], [0.07, 0.1], [0.12, 0.16], [0.21, 0.25], [0.24, 0.37], [0.21, 0.49], [0.12, 0.58], [0, 0.61]], { segments: 24 }), { at: [x, high + 0.07, Z] }));
    snow.push(pillow(kit, [x - H - 0.1, x + H + 0.1], high + 0.075, [Z - H - 0.1, Z + H + 0.12], 0.1, 0.04), bonnet(kit, [x, high + 0.5, Z], 0.225, 0.24, 0.05));
    for (let i = 0; i < 6; i++) iron.push(block(0.03, 1.75, 0.03, [s * (X + H + 0.16 + i * 0.15), 0.95, Z], 0), kit.place(kit.lathe([[0.03, 0], [0.035, 0.03], [0, 0.16]], { segments: 6 }), { at: [s * (X + H + 0.16 + i * 0.15), 1.82, Z] }));
    for (const y of [0.35, 1.62]) iron.push(block(1.1, 0.04, 0.05, [s * (X + H + 0.55), y, Z], 0));
    snow.push(pillow(kit, s > 0 ? [X + H, X + H + 1.1] : [-X - H - 1.1, -X - H], 1.64, [Z - 0.03, Z + 0.035], 0.035, 0.05));
  }
  return { iron, snow };
}
/** Eiben, als Kugel geschnitten: einmal gebaut, achtmal gesetzt */
export function yews(kit: Kit): { needle: BufferGeometry[]; snow: BufferGeometry[] } {
  const { r, high } = YEW, body = kit.deform(kit.lathe([[0, 0], ...[0.12, 0.26, 0.42, 0.58, 0.72, 0.84, 0.93].map((t): V2 => [r * Math.sin(Math.PI * (0.22 + 0.78 * t)) ** 0.8, high * (0.5 - 0.5 * Math.cos(Math.PI * t))]), [0, high]], { segments: 18 }), (p) => { const k = 0.94 + 0.12 * kit.noise(p.x * 11, p.y * 11, p.z * 11, 3); p.set(p.x * k, p.y, p.z * k); }), cap = bonnet(kit, [0, high * 0.7, 0], r * 0.93, high * 0.4, 0.12);
  const spots = YEW.z.flatMap((z) => [-1, 1].map((s): V3 => [s * YEW.x, 0, z]));
  return { needle: spots.map((at) => kit.place(body, { at })), snow: spots.map((at) => kit.place(cap, { at })) };
}
/** Himmel nach Sonnenuntergang und kahle Bäume im Dunst. Er steht 8 m hinter der Front. */
export function sky(kit: Kit): BufferGeometry {
  const c = new Canvas(), roll = kit.rng("park"), at = (z: number) => (x: number, y: number): V3 => [x, y, z], air = rgb("#2b3750");
  const tones = [[-1, "#39465f"], [5, "#35425c"], [10, "#29354d"], [15, "#1d273b"], [22, "#141b2b"]] as const;
  const steps = (a: number, b: number, n: number) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
  c.grid(steps(-24, 24, 40), steps(-1, 20, 22), at(-8), (x, y) => mix(ramp(tones, y), rgb("#465370"), 0.4 * kit.noise(x * 0.12, y * 0.3, 1, 6) ** 2));
  for (let i = 0; i < 26; i++) {
    // Links und rechts dieselbe Reihe, so bleibt das Bild streng
    const x = 11.4 + i * 0.42, tall = 5.6 + 2.6 * roll(), wide = 0.55 + 0.5 * roll(), deep = roll();
    for (const s of [-1, 1]) for (let k = 0; k < 9; k++) { const t = k / 8, lean = (t - 0.5) * 2, len = tall * (0.62 - 0.22 * Math.abs(lean)); c.stroke([s * (x + lean * wide * 0.8), tall * 0.38 + len * 0.5], len, 0.05 + 0.03 * deep, Math.PI / 2 - s * lean * 0.36, at(-7.6 + 0.3 * deep), mix(rgb("#161d2c"), air, 0.25 + 0.4 * deep)); }
    for (const s of [-1, 1]) c.stroke([s * x, tall * 0.25], tall * 0.6, 0.16, Math.PI / 2, at(-7.5), mix(rgb("#161d2c"), air, 0.2 + 0.4 * deep));
  }
  return c.geometry();
}
