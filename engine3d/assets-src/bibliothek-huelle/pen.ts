// Feder und Pergament für die beiden Tafeln der Bibliothek und die Zettel auf den Lesetischen. Schauseite +Z, Tinte ist ein flaches Band.
import type { BufferGeometry } from "three";
import { visible } from "../kit/hidden.ts";
import { sheet } from "../kit/ink.ts";
import { script, type ScriptOptions, through } from "../kit/script.ts";
import { finish, type V2 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

export const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };

/** Lässt Punkte weg, die weniger als `slack` neben der Linie liegen: Kleine Schrift braucht keine 25 Stücke je Strich */
export function thin(line: readonly V2[], slack: number): V2[] {
  if (line.length < 3) return [...line];
  const [a, b] = [line[0]!, line.at(-1)!], long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const off = ([x, y]: V2) => (long < slack ? Math.hypot(x - a[0], y - a[1]) : Math.abs((b[0] - a[0]) * (a[1] - y) - (a[0] - x) * (b[1] - a[1])) / long);
  let far = 0;
  line.forEach((p, i) => { if (off(p) > off(line[far]!)) far = i; });
  return off(line[far]!) <= slack ? [a, b] : [...thin(line.slice(0, far + 1), slack), ...thin(line.slice(far), slack).slice(1)];
}
/** Ein Federstrich */
export function ribbon(stroke: readonly V2[], wide: number): BufferGeometry {
  // Punkte sind kürzer als der Strich breit ist: strecken, sonst verschwinden sie
  const [x0, y0] = stroke[0]!, [x1, y1] = stroke.at(-1)!, line: readonly V2[] = stroke.length === 2 && Math.hypot(x1 - x0, y1 - y0) < wide * 1.2 ? [[x0 - wide * 0.65, y0], [x0 + wide * 0.65, y0]] : stroke;
  const points: number[] = [], index: number[] = [];
  line.forEach(([u, v], k) => {
    const a = line[Math.max(0, k - 1)]!, b = line[Math.min(line.length - 1, k + 1)]!, len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    // An Knicken breiter, sonst schnürt sich der Strich dort ein
    const [p, q] = k ? [line[k - 1]!, [u, v]] : [[u, v], line[1]!], seg = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, straight = ((b[0] - a[0]) * (q[0] - p[0]) + (b[1] - a[1]) * (q[1] - p[1])) / (len * seg);
    const half = wide / 2 / Math.max(0.45, straight), nx = (-(b[1] - a[1]) / len) * half, ny = ((b[0] - a[0]) / len) * half;
    points.push(u - nx, v - ny, 0, u + nx, v + ny, 0);
    if (k) { const i = k * 2; index.push(i - 2, i, i - 1, i - 1, i, i + 1); }
  });
  return finish({ points, index });
}
export type Writing = Pick<ScriptOptions, "size" | "align" | "slant" | "hand"> & { /** So breit darf die Zeile höchstens werden */ max?: number; /** Strichstärke als Anteil von `size` */ wide?: number };
/** Eine Zeile Handschrift, `at` ist ihr Fuß. Zu lange werden kleiner statt breiter. */
export function write(kit: Kit, text: string, at: V2, { size, max = Infinity, wide = 0.15, ...rest }: Writing): BufferGeometry[] {
  const fit = Math.min(size, max / script(text, [0, 0], { size: 1 }).width);
  return script(text, at, { ...rest, size: fit, random: kit.rng(`feder-${text}`) }).strokes.map((s) => ribbon(thin(s, fit * 0.045), fit * wide));
}
/** Von Hand gezogene Linie: läuft leicht krumm */
export function drawn(kit: Kit, from: V2, to: V2, wide: number, seed: string): BufferGeometry {
  const random = kit.rng(seed), n = [-(to[1] - from[1]), to[0] - from[0]] as const, off = () => (random() - 0.5) * 0.014;
  const at = (t: number, k: number): V2 => [from[0] + (to[0] - from[0]) * t + n[0] * k, from[1] + (to[1] - from[1]) * t + n[1] * k];
  return ribbon(through([from, at(0.35, off()), at(0.7, off()), to]), wide);
}
/** Kreis, bei dem Anfang und Ende sich nicht ganz treffen */
export const loop = (kit: Kit, [x, y]: V2, r: number, wide: number, seed: string): BufferGeometry => {
  const random = kit.rng(seed), start = random() * 6;
  return ribbon(Array.from({ length: 23 }, (_, i): V2 => { const a = start + (i / 21) * Math.PI * 2, k = r * (1 + 0.03 * Math.sin(a * 2 + start) + i * 0.0015); return [x + Math.cos(a) * k, y + Math.sin(a) * k]; }), wide);
};

/** Wellen im Pergament. Tinte läuft durch dieselbe Funktion, sonst versinkt sie */
export const wavy = (kit: Kit, w: number, h: number, seed: number) => (x: number, y: number): number =>
  0.007 * (kit.noise(x * 4, y * 3.2, seed) - 0.5) + 0.012 * Math.max(0, Math.abs(x) / (w / 2) + Math.abs(y) / (h / 2) - 1.55) ** 2;
/** Bogen Pergament, Mitte im Ursprung: unruhiger Rand, nachgedunkelte Kanten, gleichmäßig fleckig. Ohne Rückseite. */
export function parchment(kit: Kit, w: number, h: number, seed: number, tone: number): BufferGeometry {
  const lift = wavy(kit, w, h, seed);
  const page = visible(kit.deform(sheet(w, h, 0.002, 20, 26), (p) => {
    const ex = Math.abs(p.x) / (w / 2), ey = Math.abs(p.y) / (h / 2), bite = 0.012 * kit.noise(p.x * 22, p.y * 22, seed + 4);
    if (ex > 0.99) p.x -= Math.sign(p.x) * bite;
    if (ey > 0.99) p.y -= Math.sign(p.y) * bite;
    p.z += lift(p.x, p.y);
  }), (_, n) => n[2] > -0.3);
  const rim = ([x, y]: readonly number[]) => Math.max(0, 1 - Math.min(w / 2 - Math.abs(x!), h / 2 - Math.abs(y!)) / 0.05);
  return own(kit.paint(kit.paint(kit.paint(page, { tone, dirt: 0.35 }), { tone: tone - 0.3, where: ([x, y]) => kit.noise(x * 5, y * 5, seed + 9) }), { dirt: 0.75, tone: tone - 0.6, where: (p) => rim(p) * 0.9 }));
}
/** Legt Tinte auf den gewellten Bogen */
export const onto = (kit: Kit, w: number, h: number, seed: number, inks: BufferGeometry[]): BufferGeometry => {
  const lift = wavy(kit, w, h, seed);
  return own(kit.paint(kit.deform(kit.merge(inks), (p) => { p.z += lift(p.x, p.y) + 0.0036; }), { tone: -0.5 }));
};
