// Was man durch das Tor sieht: Wintermorgen über dem Tal, der Stein silbern im ersten Licht, um ihn der Ring aus Bogengängen. Das Licht kommt
// von rechts: So trägt der Stein dieselbe Sichel wie das Tor, wenn es aufgeht. Alles ist gemalt (`bild`), in Schichten hintereinander.
// Umrisse stehen in den Maßen von `plan.ts` ab der Mitte des Tors. Entfernung entsteht aus Dunst: Je weiter weg, desto näher an `AIR`.
import { clamp, mix, Painting, rgb, type Tone } from "../aussicht-korridor/brush.ts";
import type { Kit, V2, V3 } from "../kit/index.ts";
import { AXIS, GATE, RING, TERRACE } from "../tore-huelle/plan.ts";
import { arcade } from "./arcade.ts";
import { boulder } from "./stone.ts";
import { AIR, BLUE, LIT, quad, ramp, sheet, SNOW } from "./tones.ts";

/** Himmel, von unten: Dunst, perlgraues Licht über dem Tal, darüber Stahlblau */
const SKY = [[-1, 0xa4b6dc], [0.5, 0xb4c6e8], [1.6, 0x91a8d6], [3.4, 0x6c86c0], [6, 0x5470ae], [14, 0x3f5896], [26, 0x2e427a]] as const;

const NEEDLE = rgb(0x2c3558), MIST = rgb(0xc3d2ec);
/** Verschneite Tanne: `size` in Metern der Ferne, `far` 0 nah bis 1 im Dunst. Vor ihr misst man, wie groß der Ring ist. */
function fir(kit: Kit, p: Painting, [u, v]: V2, size: number, z: number, far: number, seed: number) {
  const roll = kit.rng(`tanne-${seed}`), tiers = size > 0.16 ? 5 : 3, dark = mix(NEEDLE, AIR, far), white = mix(mix(SNOW, LIT, 0.4), AIR, far * 0.8);
  for (let i = 0; i < tiers; i++) {
    const low = v + (size * (0.08 + 0.72 * i)) / tiers, high = low + (size * 1.55) / tiers, wide = size * 0.24 * (1 - i / (tiers + 0.6)) * (0.85 + 0.3 * roll()), lean = 0.05 * size * (roll() - 0.5), tip: V2 = [u + lean, Math.min(high, v + size)];
    quad(p, [[u - wide, low], [u + wide, low + 0.02 * size], tip], z + 0.004 * i, dark);
    // Schnee auf den Ästen, rechts mehr: Von dort kommt das Licht.
    quad(p, [[u - wide * 0.25, low + size * 0.07], [u + wide * 0.86, low + size * 0.05], tip], z + 0.004 * i + 0.002, mix(white, dark, 0.15 + 0.3 * roll()));
  }
}
/** Wald in Rudeln: auf dem Hang vor dem Ring, je näher, desto größer und dunkler. Vor dem Ring und der Straße bleibt es frei. */
function forest(kit: Kit, p: Painting) {
  const roll = kit.rng("wald");
  /** Fuß, Größe, Dunst, Anzahl, Ebene, freie Mitte. Die letzten stehen am Hang unter der Terrasse, man sieht nur ihre Spitzen. */
  const rows = [[-1.75, 0.09, 0.7, 240, -26.5, 4.75], [-2.3, 0.15, 0.55, 190, -26.3, 3.9], [-2.72, 0.25, 0.36, 120, -26.1, 2.7], [-3.12, 0.62, 0.16, 74, -25.9, 3.7], [-3.4, 1.05, 0.02, 40, -25.7, 4.6]] as const;
  rows.forEach(([v, size, far, many, z, free], k) => Array.from({ length: many }, () => -15 + 28 * roll()).sort((a, b) => a - b).forEach((u, i) => {
    if (Math.abs(u) > free + 0.5 * roll() && kit.noise(u * 0.9, k * 5, 2, 3) > 0.44) fir(kit, p, [u, v + 0.14 * (roll() - 0.5) * (1 + k)], size * (0.6 + 0.65 * roll()), z + 0.0006 * i, far, k * 1000 + i);
  }));
}

export function distance(kit: Kit) {
  const p = new Painting(), hill = (seed: number, base: number, high: number, scale: number) => (u: number) => base + high * kit.noise(u * scale, seed, 1, 4);
  // Nach links weiter: Dorthin schaut die Kamera, wenn beide zum Gefährt gehen.
  sheet(p, [-68, 46], [-16, 34], [30, 60], -31.4, (_, v) => ramp(SKY, v));
  const back = hill(3, 0.25, 1.5, 0.32), front = hill(8, 0.05, 0.75, 0.55);
  sheet(p, [-66, 40], [-1.2, 2], [265, 4], -30.9, (u, v) => mix(ramp(SKY, v), mix(SNOW, BLUE, 0.35 + 0.5 * kit.noise(u * 1.9, v * 1.4, 7, 3)), 0.28 + 0.3 * clamp(v / 1.6)), back);
  sheet(p, [-66, 40], [-1.2, 1], [265, 3], -30.5, (u, v) => mix(ramp(SKY, v), mix(SNOW, BLUE, 0.8), 0.42 + 0.2 * kit.noise(u, v, 2, 3)), front);
  // Tal unter Schnee: Am Fuß des Rings steht der Dunst am dichtesten, zur Terrasse hin wird der Hang klar und dunkler.
  sheet(p, [-66, 40], [-9, 0.12], [212, 44], -30.2, (u, v) => { const near = clamp((-1.9 - v) / 2.6), swell = kit.noise(u * 0.5, v * 1.9, 4, 4) - 0.45 + 0.35 * (kit.noise(u * 1.6, v * 5, 4, 4) - 0.5); return mix(mix(BLUE, SNOW, clamp(0.62 - 0.32 * near + 1.1 * swell)), MIST, 0.86 * (1 - near) ** 1.5); });
  arcade(kit, p, false, -30);
  boulder(kit, p);
  // Schatten am Fuß des Rings, nach links geworfen, im Dunst nur schwach
  const foot = (i: number, s: number): V2 => { const t = (i * Math.PI) / 40; return [-RING.a * s * Math.cos(t) - 3 * (s - 0.98), -RING.tall - RING.b * s * Math.sin(t)]; };
  for (let i = 0; i < 40; i++) { let k = 0; const tones = [MIST, MIST, mix(BLUE, MIST, 0.55), mix(BLUE, MIST, 0.55)]; quad(p, [foot(i, 1.12), foot(i + 1, 1.12), foot(i + 1, 0.98), foot(i, 0.98)], -26.7, () => tones[k++]!); }
  arcade(kit, p, true, -26.6);
  const road = (v: number): V2 => { const t = (-2.5 - v) / 2, wide = 0.05 + 0.34 * clamp(t) ** 1.6; return [0.62 * Math.sin(clamp(t) * 4.4) * (1 - 0.5 * clamp(t)), wide]; };
  for (let i = 0; i < 22; i++) { const [v0, v1] = [-4.5 + (2 * i) / 22, -4.5 + (2 * (i + 1)) / 22], [c0, w0] = road(v0), [c1, w1] = road(v1); quad(p, [[c0 - w0, v0], [c0 + w0, v0], [c1 + w1, v1], [c1 - w1, v1]], -26.4, (_, v) => mix(rgb(0x6f7dac), MIST, clamp(0.2 + 0.7 * ((v + 4.5) / 2)))); }
  forest(kit, p);
  return p.done();
}

/** Boden vor dem Tor: festgetretener Schnee, zur Kante hin heller */
export function terrace(kit: Kit) {
  const p = new Painting(), N = 30, M = 22, at = (i: number, k: number): V3 => [AXIS - 15 + i, -0.03, TERRACE + ((-GATE.deep - TERRACE) * k) / M];
  const paint = ([x, , z]: V3): Tone => { const trod = Math.exp(-(((x - AXIS) / 1.1) ** 2)), far = clamp((z + 1.2) / (TERRACE + 1.2)); return mix(mix(mix(BLUE, SNOW, 0.25 + 0.6 * far), rgb(0x7382b4), 0.4 * trod), rgb(0x4b5488), 0.3 * (1 - far) + 0.18 * kit.noise(x * 1.3, z * 1.3, 3, 4)); };
  for (let i = 0; i < N; i++) for (let k = 0; k < M; k++) p.poly([at(i, k + 1), at(i + 1, k + 1), at(i + 1, k), at(i, k)], paint);
  return p.done();
}
