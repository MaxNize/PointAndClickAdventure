// Was man durch das große Fenster vor dem Himmel sieht: der Kraterrand, das Incendium vor der untergehenden Sonne, die Pilgerstadt.
import type { BufferGeometry } from "three";
import type { V2 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { behind, heightAt, HORIZON, mix, Painting, paletteAt, rgb, scaleAt, seen, STONE, SUNK_AT, type Tone } from "./painting.ts";
import { roofs } from "./roofs.ts";

type Ridge = { z: number; y: number; rough: number; tone: Tone; haze: Tone; rim: Tone; ground: Tone };
/** Höhenzug: Oberkante `y` in der Öffnung, unten löst er sich im Dunst auf. Darunter der Kratergrund für den Blick von oben. */
function ridge(kit: Kit, p: Painting, { z, y, rough, tone, haze, rim, ground }: Ridge): void {
  const at = (x: number) => y + (kit.noise(x * 3.4 + z, z, 1) - 0.5) * rough + (kit.noise(x * 12, z, 4) - 0.5) * rough * 0.3;
  // Weit nach den Seiten für schräge Blicke, dort gröber
  for (let x = -13, step = 0.15; x < 13; x += step) {
    step = Math.abs(x) < 2.6 ? 0.03 : 0.15;
    const a = at(x), b = at(x + step);
    p.shape([[x, a - 0.7], [x + step, b - 0.7], [x + step, b], [x, a]], z, (q) => mix(haze, tone, (q[1] - heightAt(y - 0.4, z)) / (0.4 * scaleAt(z))));
    p.shape([[x, a], [x + step, b], [x + step, b + 0.004], [x, a + 0.004]], z + 0.02, rim);
    p.shape([[x, -0.45], [x + step, -0.45], [x + step, b - 0.7], [x, a - 0.7]], z, (q) => (q[1] < heightAt(-0.4, z) ? ground : haze));
    p.box(x, x + step, -8, -0.45, z, ground);
  }
}

/** Die Pilgerstadt im Krater, drei Tiefen Häuser mit Giebeln und einzelnen Lichtern */
function town(kit: Kit, p: Painting, hour: number): void {
  const c = paletteAt(hour), haze = rgb(c.haze), random = kit.rng("pilgerstadt-saal");
  for (const [z, y, size, fog] of [[-36, 0.5, 0.045, 0.62], [-31, 0.4, 0.062, 0.45], [-26, 0.28, 0.085, 0.26]] as const) {
    const tone = mix(rgb(c.town), haze, fog);
    for (let x = -4.8; x < 4.8; x += size * (0.7 + random() * 0.6)) {
      const tower = random() < 0.08, w = size * (tower ? 0.4 : 0.7 + random() * 0.7), h = size * (tower ? 2 : 0.5 + random() * 0.6), foot = y + (random() - 0.5) * size * 0.7, d = z - random();
      const own = mix(tone, rgb(0x100a14), random() * 0.18), low = seen(0, foot - 0.15, d)[1], high = seen(0, foot + h, d)[1];
      p.box(x, x + w, foot - 0.15, foot + h, d, (q) => mix(mix(haze, tone, 0.3), own, (q[1] - low) / (high - low)));
      p.shape([[x - 0.004, foot + h], [x + w + 0.004, foot + h], [x + w / 2, foot + h + size * (tower ? 1.3 : 0.45)]], d, mix(own, rgb(0x120a10), 0.3));
      if (random() < c.lit) p.box(x + w * 0.4, x + w * 0.4 + 0.009, foot + h * 0.35, foot + h * 0.35 + 0.013, d + 0.05, mix(rgb(c.lamp), haze, fog * 0.45));
    }
  }
}

/** Das Incendium: ein halb versunkener, gespaltener Stein, seine Risse glimmen */
function stone(kit: Kit, p: Painting, hour: number): BufferGeometry[] {
  const c = paletteAt(hour), z = -39, r = 0.25, n = 48;
  const ring = Array.from({ length: n + 1 }, (_, i): V2 => { const a = (Math.PI * i) / n, k = r * (1 + 0.13 * (kit.noise(a * 1.7, 2, 7) - 0.5) + 0.04 * (kit.noise(a * 7, 1, 3) - 0.5)); return [STONE[0] + Math.cos(a) * k * 1.12, STONE[1] + Math.sin(a) * k]; });
  const foot = seen(0, STONE[1] - 0.05, z)[1];
  p.shape([STONE, ...ring], z, (q) => mix(mix(rgb(c.stone), rgb(c.haze), 0.4), rgb(c.stone), (q[1] - foot) / (r * scaleAt(z))));
  // Die Sonne steht rechts dahinter: schmaler Saum auf dieser Seite
  for (let i = 0; i < n * 0.55; i++) { const [a, b] = [ring[i], ring[i + 1]], thick = 0.009 * (1 - i / (n * 0.55)); p.shape([a, b, [b[0] - thick, b[1] - thick * 0.4], [a[0] - thick, a[1]]].reverse() as V2[], z + 0.03, rgb(c.rim)); }
  const cracks: V2[][] = [[[-0.03, 0.243], [0.02, 0.165], [-0.03, 0.113], [0.023, 0.05], [0.007, 0]], [[0.02, 0.165], [0.092, 0.117], [0.117, 0.05]], [[-0.03, 0.113], [-0.1, 0.083], [-0.125, 0.025]], [[0.092, 0.117], [0.15, 0.13]]];
  return cracks.map((line) => kit.tube(line.map(([x, y]) => seen(STONE[0] + x, STONE[1] + y, z + p.back + 0.1)), 0.0024 * scaleAt(z), { radial: 5, bend: 0.01 }));
}

export const disc = (kit: Kit): BufferGeometry => kit.place(kit.lathe([[0, 0], [0.075 * scaleAt(SUNK_AT), 0], [0, 0.02]], { segments: 48, bevel: 0 }), { rotate: [90, 0, 0] });

export function view(kit: Kit, hour: number): { painting: BufferGeometry; cracks: BufferGeometry[] } {
  const p = new Painting(behind(hour)), c = paletteAt(hour), haze = rgb(c.haze), far = (fog: number) => ({ tone: mix(rgb(c.town), haze, fog), haze, ground: rgb(c.near) });
  ridge(kit, p, { z: -43.5, y: HORIZON + 0.03, rough: 0.1, ...far(0.72), rim: mix(rgb(c.rim), haze, 0.35) });
  const cracks = stone(kit, p, hour);
  ridge(kit, p, { z: -37.5, y: HORIZON - 0.07, rough: 0.05, ...far(0.55), rim: mix(rgb(c.rim), haze, 0.5) });
  town(kit, p, hour);
  roofs(kit, p, hour);
  return { painting: p.done(), cracks };
}
