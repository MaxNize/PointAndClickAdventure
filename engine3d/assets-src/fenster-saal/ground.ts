// Der Krater unter der Akademie: Am Hang fällt die Stadt ab, unten führt der Pilgerweg in Bögen zum Incendium, links und rechts
// klettert sie wieder die Wände hinauf. Am Weg und in den Gassen stehen Laternen, ihr Schein liegt am Boden.
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { bend, clamp, mix, rgb, scaleAt, type Tone } from "./painting.ts";
import { lamp, LIGHT, lit, onGround, type Scenery, type Tint } from "./scenery.ts";

export const smooth = (a: number, b: number, v: number): number => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const NEAR = 16.5, FAR = 37.3;
/** Seitenlage des Pilgerwegs in der Öffnung */
export const wayAt = (depth: number): number => { const u = (36 - depth) / 18; return 0.05 + 0.27 * Math.sin(u * 4.2) * (0.35 + u); };
/** Höhe des Bodens: `x` in der Öffnung, Tiefe in Metern */
export function floorAt(x: number, depth: number): number {
  const v = clamp((depth - NEAR) / (FAR - NEAR));
  // Weiter außen welliger Hang, dazwischen sieht man bis zum Kraterrand
  const hill = 1.75 - 1.5 * smooth(1.1, 1.7, Math.abs(x)) * (0.5 + 0.5 * Math.sin(x * 2.6 + 0.7 + depth * 0.14));
  return -3.15 - 1.5 * v ** 0.75 + hill * smooth(0.3, 1.05, Math.abs(x - 0.05)) * smooth(23, 35, depth);
}
/** Dunst: Je tiefer im Krater, desto dichter */
export const fogAt = (depth: number, y = 0): number => clamp(0.03 + 0.62 * clamp((depth - NEAR) / (FAR - NEAR)) ** 1.05 - y * 0.16);

type Post = { x: number; depth: number; from: number };
export function lanterns(kit: Kit): Post[] {
  const random = kit.rng("laternen-saal"), out: Post[] = [];
  // Zu beiden Seiten des Pilgerwegs, vorn weiter auseinander. Die ersten brennen schon bei Sonne.
  for (let d = 18.6, n = 0; d < 36.4; d += 0.62, n++) out.push({ x: wayAt(d) + (n % 2 ? 0.17 : -0.17) / scaleAt(-d), depth: d, from: n % 5 === 0 ? 0 : 1 + (n % 3) });
  for (let i = 0; i < 130; i++) out.push({ x: (random() - 0.5) * (i % 2 ? 3 : 7.4), depth: 18 + random() * 17.5, from: 2 + Math.floor(random() * 6) });
  return out;
}

const EARTH: Tone = rgb(0x4c2a2a), WAY: Tone = rgb(0x8a5644), GLOW: Tone = rgb(0xff9a48);
export function ground(kit: Kit, s: Scenery, posts: readonly Post[]): void {
  const xs: number[] = [], ds: number[] = [];
  for (let x = -5.6; x <= 5.6; x += Math.abs(x) < 1.5 ? 0.035 : 0.3) xs.push(x);
  for (let d = NEAR - 2; d < FAR; d += 0.36) ds.push(d);
  const at = (x: number, d: number): V3 => bend(x * scaleAt(-d), floorAt(x, d), d);
  const tint = (x: number, d: number): Tint => {
    const k = scaleAt(-d), way = 1 - smooth(0.1, 0.19, Math.abs(x - wayAt(d)) * k), own = mix(mix(EARTH, rgb(0x2a1820), kit.noise(x * 5, d * 0.8, 3)), WAY, way), base = lit(own, [0, 1, 0], fogAt(d));
    const near = posts.map((p) => ({ from: p.from, light: Math.exp(-(((p.x - x) * k) ** 2 + ((p.depth - d) * 0.6) ** 2) * 9) })).filter((p) => p.light > 0.02);
    return (hour) => mix(base(hour), mix(GLOW, LIGHT[hour].haze, fogAt(d) * 0.5), Math.min(0.8, near.reduce((sum, p) => sum + (hour >= p.from ? p.light * (0.25 + 0.08 * hour) : 0), 0)));
  };
  const tints = xs.map((x) => ds.map((d) => tint(x, d)));
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < ds.length - 1; j++) s.sheet([at(xs[i], ds[j]), at(xs[i + 1], ds[j]), at(xs[i + 1], ds[j + 1]), at(xs[i], ds[j + 1])], [tints[i][j], tints[i + 1][j], tints[i + 1][j + 1], tints[i][j + 1]]);
  for (const { x, depth, from } of posts) {
    const place = onGround(x, floorAt(x, depth), depth), fog = fogAt(depth);
    s.box(place, [0, 0, 0], [0.012, 0.2, 0.012], lit(rgb(0x24161c), [0, 0, 1], fog));
    s.pane(place, 0, 0.19, 0.01, 0.04, 0.055, lamp(from, 1, fog));
  }
  // Unter dem Hang der Akademie ist es dunkel. Zu sehen nur von oben.
  for (let x = -5.6; x < 5.6; x += 0.4) { const deep = lit(rgb(0x1a0f16), [0, 0, 1], 0.05), p = (q: number, d: number, y: number): V3 => bend(q * scaleAt(-d), y, d); s.sheet([p(x, 7.5, -4.6), p(x + 0.4, 7.5, -4.6), p(x + 0.4, NEAR - 2, floorAt(x, NEAR - 2)), p(x, NEAR - 2, floorAt(x, NEAR - 2))], [deep, deep, deep, deep]); }
}
