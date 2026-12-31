// Was vor dem Himmel steht: Kraterrand, Incendium und Pilgerstadt in der Ferne, davor die Akademie selbst: der Uhrturm, der
// Gang auf Bögen hinüber zum Glashaus. Jedes Fenster hat damit sein eigenes Bild, und alle vier gehören zusammen.
import type { BufferGeometry } from "three";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { heightAt, HORIZON, type Hour, isDay, mix, Painting, PALETTE, rgb, scaleAt, seen, STONE, type Tone } from "./brush.ts";
import { coat, DEPTH, depthOf, type Face, type Light, ring, rock, unitOf } from "./ring.ts";
import { ember, sky, streaks } from "./sky.ts";
import { banked, capped, domeSnow, housesIn, slopes } from "./snow.ts";

type Ridge = { r: number; y: number; rough: number; tone: Tone; haze: Tone; rim: Tone; ground: Tone; white?: Tone | undefined };
function ridge(kit: Kit, p: Painting, { r, y, rough, tone, haze, rim, ground, white }: Ridge): void {
  const at = (x: number) => y + (kit.noise(x * 1.9 + r, r, 1) - 0.5) * rough + (kit.noise(x * 9, r, 4) - 0.5) * rough * 0.3;
  for (let x = -12, step = 0.2; x < 12; x += step) {
    step = Math.abs(x) < 4.4 ? 0.04 : 0.2;
    const a = at(x), b = at(x + step), low = heightAt(y - 0.5, r);
    p.shape([[x, a - 0.7], [x + step, b - 0.7], [x + step, b], [x, a]], r, (q) => mix(haze, white ? slopes(kit, tone, white, q) : tone, (q[1] - low) / (0.5 * scaleAt(r))));
    p.shape([[x, a], [x + step, b], [x + step, b + 0.005], [x, a + 0.005]], r - 0.02, rim);
    p.shape([[x, -7], [x + step, -7], [x + step, b - 0.7], [x, a - 0.7]], r, (q) => (q[1] < heightAt(-0.5, r) ? ground : haze));
  }
}

/** Die Pilgerstadt im Krater, drei Tiefen Häuser mit Giebeln und einzelnen Lichtern */
function town(kit: Kit, p: Painting, hour: Hour, white?: Tone): void {
  const c = PALETTE[hour], haze = rgb(c.haze), random = kit.rng("pilgerstadt-korridor"), houses = housesIn(rgb(c.near), haze, white);
  for (const [r, y, size, fog] of [[36, 2.02, 0.045, 0.62], [31, 1.79, 0.065, 0.44], [26, 1.54, 0.09, 0.25]] as const) {
    // Dunst nach der Höhe, für alle Häuser einer Tiefe gleich: Unten gehen sie ineinander über und hängen nicht in der Luft
    const tone = mix(rgb(c.town), haze, fog), low = heightAt(y - 0.35, r), high = heightAt(y + size * 0.5, r), fade = (own: Tone) => (q: V3) => mix(mix(haze, tone, 0.45), own, (q[1] - low) / (high - low));
    for (let x = -12; x < 12; x += 0.5) p.box(x, x + 0.5, y - 0.9, y + size * 0.1, r + 1.2, fade(houses.ground(tone)));
    for (let x = -5.6; x < 5.6; x += size * (0.7 + random() * 0.7)) {
      const tower = random() < 0.08, w = size * (tower ? 0.4 : 0.7 + random() * 0.7), h = size * (tower ? 2.1 : 0.5 + random() * 0.6), foot = y + (random() - 0.5) * size * 0.8, d = r + random(), plain = mix(tone, rgb(0x100a14), random() * 0.2), own = houses.wall(plain);
      p.box(x, x + w, y - 0.35, foot + h, d, fade(own));
      p.shape([[x - 0.004, foot + h], [x + w + 0.004, foot + h], [x + w / 2, foot + h + size * (tower ? 1.4 : houses.gable)]], d, houses.roof(own, fog));
      if (random() < c.lit) p.box(x + w * 0.4, x + w * 0.4 + 0.01, foot + h * 0.35, foot + h * 0.35 + 0.014, d - 0.05, mix(rgb(c.lamp), haze, fog * 0.45));
    }
  }
}

/** Halbmesser des Steins im Bild */
const SIZE = 0.295;
export const LIGHT: Record<Hour, Light> = {
  tag: { wall: rgb(0x43202a), haze: rgb(PALETTE.tag.haze), edge: rgb(PALETTE.tag.rim), ember: rgb(0xffa860), lamp: rgb(PALETTE.tag.lamp), fire: 0.25, fog: 0.12 },
  glut: { wall: rgb(0x180a14), haze: rgb(PALETTE.glut.haze), edge: rgb(PALETTE.glut.rim), ember: rgb(0xd8602c), lamp: rgb(0xffb450), fire: 0.8, fog: 0.14 },
  abend: { wall: rgb(0x0a0812), haze: rgb(PALETTE.abend.haze), edge: rgb(PALETTE.abend.rim), ember: rgb(0xc05a3c), lamp: rgb(0xffb450), fire: 1, fog: 0.1 },
  silber: { wall: rgb(0x4a5769), haze: rgb(PALETTE.silber.haze), edge: rgb(PALETTE.silber.rim), ember: rgb(0xffa860), lamp: rgb(PALETTE.silber.lamp), fire: 0.25, fog: 0.12 },
  silbernacht: { wall: rgb(0x1a2336), haze: rgb(PALETTE.silbernacht.haze), edge: rgb(PALETTE.silbernacht.rim), ember: rgb(0xc8744c), lamp: rgb(0xffc070), fire: 0.8, fog: 0.12 },
  schwefel: { wall: rgb(0x5a5450), haze: rgb(PALETTE.schwefel.haze), edge: rgb(PALETTE.schwefel.rim), ember: rgb(0xffa860), lamp: rgb(PALETTE.schwefel.lamp), fire: 0.25, fog: 0.12 },
  schwefelnacht: { wall: rgb(0x24212c), haze: rgb(PALETTE.schwefelnacht.haze), edge: rgb(PALETTE.schwefelnacht.rim), ember: rgb(0xc8744c), lamp: rgb(0xffc070), fire: 0.8, fog: 0.12 },
  kupfer: { wall: rgb(0x4c2a28), haze: rgb(PALETTE.kupfer.haze), edge: rgb(PALETTE.kupfer.rim), ember: rgb(0xffa860), lamp: rgb(PALETTE.kupfer.lamp), fire: 0.4, fog: 0.12 },
  kupfernacht: { wall: rgb(0x22181a), haze: rgb(PALETTE.kupfernacht.haze), edge: rgb(PALETTE.kupfernacht.rim), ember: rgb(0xc8744c), lamp: rgb(0xffc070), fire: 0.8, fog: 0.12 },
};
/** Der Ring aus Bogengängen. Vom Fuß des Steins aus in Metern gerechnet, hier in den Maßstab des Fensters gebracht. */
function arena(p: Painting, faces: readonly Face[], light: Light): void {
  const unit = unitOf(SIZE);
  for (const f of faces) { const spots = f.corners.map(([x, y, near]) => seen([STONE[0] + x * unit, STONE[1] + y * unit], depthOf(near))); p.poly(spots, (q) => coat(f, spots.indexOf(q), light)); }
}

/** Das Incendium: ein halb versunkener, gespaltener Stein, seine Risse glimmen */
function stone(kit: Kit, p: Painting, hour: Hour, white?: Tone): BufferGeometry[] {
  const c = PALETTE[hour], r = DEPTH, size = SIZE, n = 48, l = LIGHT[hour];
  const rim = Array.from({ length: n + 1 }, (_, i): V2 => { const a = (Math.PI * i) / n, k = size * (1 + 0.13 * (kit.noise(a * 1.7, 2, 7) - 0.5) + 0.04 * (kit.noise(a * 7, 1, 3) - 0.5)); return [STONE[0] + Math.cos(a) * k * 1.12, STONE[1] + Math.sin(a) * k]; });
  // Der Fuß steht im Dunst, von unten glimmt es: Davor heben sich die Bögen des Rings ab.
  for (const [low, high] of [[0, 0.3], [0.3, 0.55], [0.55, 1]] as const) for (let i = 0; i < n; i++) {
    const on = (k: number, j: number): V2 => [STONE[0] + (rim[j][0] - STONE[0]) * k, STONE[1] + (rim[j][1] - STONE[1]) * k], four = [on(low, i), on(high, i), on(high, i + 1), on(low, i + 1)];
    p.poly((low ? four : four.slice(0, 3)).map((q) => seen(q, r)), (q) => { const up = (q[1] - seen(STONE, r)[1]) / (size * scaleAt(r)), own = rock(rgb(c.stone), l, up); return white ? capped(kit, own, white, up, q) : own; });
  }
  for (let i = 0; i < n * 0.55; i++) { const [a, b] = [rim[i], rim[i + 1]], t = 0.01 * (1 - i / (n * 0.55)); p.shape([[a[0] - t, a[1]], [b[0] - t, b[1] - t * 0.4], b, a].reverse() as V2[], r - 0.03, rgb(c.rim)); }
  const k = size / 0.27, lines: V2[][] = [[[-0.03, 0.26], [0.02, 0.18], [-0.03, 0.12], [0.025, 0.05], [0.007, 0]], [[0.02, 0.18], [0.1, 0.126], [0.126, 0.05]], [[-0.03, 0.12], [-0.11, 0.09], [-0.135, 0.027]], [[0.1, 0.126], [0.16, 0.14]]];
  return lines.map((line) => kit.tube(line.map(([x, y]) => seen([STONE[0] + x * k, STONE[1] + y * k], r - 0.1)), 0.0026 * scaleAt(r), { radial: 5, bend: 0.01 }));
}

type Brush = { p: Painting; dark: Tone; soft: Tone; rim: Tone; lamp: Tone; white?: Tone | undefined };
/** Spitzbogenfenster mit Licht */
const lamp = (b: Brush, x: number, y: number, r: number, w = 0.03, h = 0.09) => b.p.shape([[x, y], [x + w, y], [x + w, y + h * 0.7], [x + w / 2, y + h], [x, y + h * 0.7]], r, b.lamp);

/** Uhrturm im zweiten Fenster, zum Greifen nah. Er gibt der Ferne ihren Maßstab. */
function clockTower(b: Brush): void {
  const { p, dark, soft, rim } = b, r = 13, x0 = -0.98, x1 = -0.66, m = (x0 + x1) / 2;
  p.box(x0, x1, -6, 2.78, r, dark);
  p.box(x0 - 0.035, x1 + 0.035, 2.76, 2.82, r - 0.03, soft);
  p.box(x0 + 0.015, x1 - 0.015, 2.82, 3.02, r - 0.01, dark);
  p.shape([[x0 - 0.05, 3.02], [x1 + 0.05, 3.02], [m, 3.9]], r - 0.02, dark);
  p.shape([[x0 - 0.05, 3.02], [x0 - 0.036, 3.02], [m + 0.003, 3.88], [m, 3.92]], r - 0.04, rim);
  if (b.white) { p.shape([[x0 - 0.05, 3.02], [m - 0.03, 3.02], [m, 3.9]], r - 0.03, b.white); p.box(x0 - 0.035, x1 + 0.035, 2.82, 2.85, r - 0.05, b.white); }
  p.box(x0, x0 + 0.01, -6, 2.76, r - 0.02, rim);
  p.shape(Array.from({ length: 28 }, (_, i): V2 => [m + Math.cos((i / 14) * Math.PI) * 0.095, 2.58 + Math.sin((i / 14) * Math.PI) * 0.095]), r - 0.04, b.lamp);
  for (const [a, l] of [[1.9, 0.075], [0.35, 0.05]] as const) { const dx = Math.cos(a), dy = Math.sin(a), t = 0.006; p.shape([[m + dy * t, 2.58 - dx * t], [m + dx * l + dy * t * 0.4, 2.58 + dy * l - dx * t * 0.4], [m + dx * l - dy * t * 0.4, 2.58 + dy * l + dx * t * 0.4], [m - dy * t, 2.58 + dx * t]], r - 0.06, dark); }
  for (const y of [2.2, 1.72, 1.24]) lamp(b, m - 0.015, y, r - 0.04);
}

/** Gang auf hohen Bögen vom Uhrturm zum Glashaus, im dritten Fenster ganz zu sehen */
function viaduct(kit: Kit, b: Brush): void {
  const { p, dark, soft, rim } = b, r = 17, top = (x: number) => 1.74 + x * 0.05, wide = 0.3;
  for (let i = 0; i < 12; i++) {
    const x = -0.7 + i * wide, y = top(x + wide / 2) - 0.13, arch = Array.from({ length: 9 }, (_, k): V2 => { const a = Math.PI - (Math.PI * k) / 8; return [x + wide / 2 + Math.cos(a) * 0.115, y - 0.12 + Math.sin(a) * 0.115]; });
    p.box(x - 0.035, x + 0.035, -6, y - 0.12, r, dark);
    for (let k = 0; k < 8; k++) p.shape([arch[k], arch[k + 1], [arch[k + 1][0], top(arch[k + 1][0])], [arch[k][0], top(arch[k][0])]], r, dark);
    p.shape([[x - 0.035, y - 0.12], [x + 0.035, y - 0.12], [x + 0.035, top(x)], [x - 0.035, top(x)]], r, dark);
    p.shape([[x, top(x)], [x + wide, top(x + wide)], [x + wide, top(x + wide) + 0.07], [x, top(x) + 0.07]], r - 0.02, soft);
    p.shape([[x, top(x) + 0.07], [x + wide, top(x + wide) + 0.07], [x + wide, top(x + wide) + (b.white ? 0.105 : 0.077)], [x, top(x) + (b.white ? 0.105 : 0.077)]], r - 0.04, b.white ?? rim);
    if (kit.noise(i * 3.7, 1, 1) > 0.42) lamp(b, x + wide / 2, top(x) + 0.012, r - 0.05, 0.022, 0.05);
  }
}

const PANES: Record<Hour, number> = { tag: 0xe09a68, glut: 0xa8402c, abend: 0x3f6f58, silber: 0xb1c0d0, silbernacht: 0x7c96b8, schwefel: 0xd8c08a, schwefelnacht: 0x9a8462, kupfer: 0xd08860, kupfernacht: 0x8c6048 };
/** Glashaus mit Rippenkuppel im vierten Fenster, von innen schwach erleuchtet */
function glasshouse(kit: Kit, b: Brush, hour: Hour): void {
  const { p, dark, soft, rim } = b, r = 15, cx = 3.02, y = 1.96, size = 0.46, glow = mix(rgb(PANES[hour]), dark, isDay(hour) ? 0.35 : 0.42), on = (a: number, k = 1): V2 => [cx + Math.cos(a) * size * k, y + Math.sin(a) * size * 0.92 * k];
  p.box(cx - size, cx + size, -6, 1.6, r, dark);
  p.box(cx - size, cx + size, 1.6, y, r, (q) => mix(glow, dark, (q[1] - heightAt(1.6, r)) / (0.5 * scaleAt(r))));
  p.shape([[cx, y], ...Array.from({ length: 31 }, (_, i) => on((Math.PI * i) / 30))], r, (q) => mix(glow, dark, 0.2 + (q[1] - heightAt(y, r)) / (size * 1.3 * scaleAt(r))));
  for (let i = 0; i <= 8; i++) { const x = cx - size + (i * size) / 4; p.box(x - 0.007, x + 0.007, 1.6, y, r - 0.02, dark); }
  for (const k of [-0.86, -0.6, -0.3, 0, 0.3, 0.6, 0.86]) for (let i = 0; i < 10; i++) { const at = (t: number): V2 => { const a = (Math.PI / 2) * t; return [cx + k * size * Math.cos(a), y + Math.sin(a) * size * 0.92 * Math.sqrt(1 - 0.02 * k * k)]; }, [u, v] = [at(i / 10), at((i + 1) / 10)]; p.shape([[u[0] - 0.005, u[1]], [u[0] + 0.005, u[1]], [v[0] + 0.005, v[1]], [v[0] - 0.005, v[1]]], r - 0.03, dark); }
  p.box(cx - size - 0.03, cx + size + 0.03, y - 0.02, y + 0.025, r - 0.05, soft);
  for (let i = 15; i < 30; i++) { const a = (Math.PI * i) / 30, c = a + Math.PI / 30; p.shape([on(a, 0.978), on(a), on(c), on(c, 0.978)], r - 0.05, rim); }
  if (b.white) domeSnow(kit, p, on, r - 0.06, b.white);
  p.box(cx - 0.035, cx + 0.035, y + size * 0.9, y + size * 0.9 + 0.12, r - 0.04, dark);
  p.shape([[cx - 0.05, y + size * 0.9 + 0.12], [cx + 0.05, y + size * 0.9 + 0.12], [cx, y + size * 0.9 + 0.3]], r - 0.04, dark);
}

/** Dächer unter den Fenstern und ein Vogelschwarm. Zu den Seiten hin nur für schräge Blicke, rechts höchstens bis 7: Dahinter liegt das Zimmer. */
function roofs(kit: Kit, b: Brush, hour: Hour): void {
  const { p, dark, soft, rim } = b, random = kit.rng("daecher-korridor");
  for (const [x0, x1, y0, y1, r] of [[-3.9, -2.75, 1.3, 1.12, 10], [-2.75, -1.9, 1.12, 1.34, 10.2], [-1.9, 0.6, 1.2, 1.28, 11], [0.6, 2.4, 1.3, 1.16, 11], [2.4, 4.6, 1.24, 1.42, 10], [-6.5, -3.9, 1.8, 1.34, 12], [4.6, 7, 1.3, 1.8, 12]] as const) {
    p.shape([[x0, -6], [x1, -6], [x1, y1], [x0, y0]], r, dark);
    p.shape([[x0, y0], [x1, y1], [x1, y1 + 0.009], [x0, y0 + 0.009]], r - 0.02, rim);
    if (b.white) banked(kit, p, [[x0, y0], [x1, y1]], r - 0.03, b.white, mix(b.white, dark, 0.2));
  }
  for (const [x, h] of [[-3.32, 1.56], [-2.6, 1.42], [-1.34, 1.52], [0.86, 1.55], [1.36, 1.48], [2.56, 1.56]] as const) { p.box(x, x + 0.06, 0, h, 9.8, dark); p.box(x - 0.01, x + 0.07, h, h + 0.02, 9.78, soft); if (b.white) p.box(x - 0.008, x + 0.068, h + 0.02, h + 0.05, 9.76, b.white); }
  if (isDay(hour)) for (let i = 0; i < 17; i++) { const x = 1.02 + i * 0.035 + random() * 0.16 + (i > 11 ? 1.5 : 0), y = 2.72 + (i % 7) * 0.06 + random() * 0.12, w = 0.016 + random() * 0.012, up = 0.006 + random() * 0.012; for (const s of [-1, 1]) p.shape(s > 0 ? [[x, y], [x + w, y + up], [x + w * 0.4, y + up + 0.004]] : [[x, y], [x - w * 0.4, y + up + 0.004], [x - w, y + up]], 21, dark); }
}

/** `snow`: Farbe des Schnees auf Dächern, Kuppeln und Hängen, ohne sie liegt keiner */
export function view(kit: Kit, hour: Hour, snow?: number): { painting: BufferGeometry; cracks: BufferGeometry[] } {
  const p = new Painting(), c = PALETTE[hour], haze = rgb(c.haze), near = rgb(c.near), day = isDay(hour), white = snow === undefined ? undefined : rgb(snow), far = (fog: number) => ({ tone: mix(rgb(c.town), haze, fog), haze, ground: near, white });
  const light = white ? { ...LIGHT[hour], edge: white } : LIGHT[hour];
  const b: Brush = { p, dark: near, soft: mix(near, haze, 0.16), rim: mix(rgb(c.rim), near, day ? 0.2 : 0.45), lamp: mix(rgb(c.lamp), near, day ? 0.15 : 0.02), white };
  sky(kit, p, hour);
  if (hour === "glut") { ember(p); streaks(kit, p); }
  ridge(kit, p, { r: 43.5, y: HORIZON - 0.03, rough: 0.14, ...far(0.72), rim: mix(rgb(c.rim), haze, 0.35) });
  const { back, front } = ring(kit.rng("ring-korridor"));
  arena(p, back, light);
  const cracks = stone(kit, p, hour, white);
  arena(p, front, light);
  ridge(kit, p, { r: 37.5, y: HORIZON - 0.1, rough: 0.1, ...far(0.55), rim: mix(rgb(c.rim), haze, 0.5) });
  town(kit, p, hour, white);
  viaduct(kit, b);
  clockTower(b);
  glasshouse(kit, b, hour);
  roofs(kit, b, hour);
  return { painting: p.done(), cracks };
}
