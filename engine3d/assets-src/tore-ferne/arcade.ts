// Der Ring um den Stein, gemalt: Bogengänge in drei Stockwerken, alt und verwittert. Rechts ist die Krone gebrochen. Schnee liegt auf Krone
// und Gesimsen, sonst nirgends. Unten steht er im Dunst des Tals.
import { Vector3 } from "three";
import { clamp, mix, type Painting, rgb, type Tone } from "../aussicht-korridor/brush.ts";
import type { Kit, V2 } from "../kit/index.ts";
import { RING } from "../tore-huelle/plan.ts";
import { AIR, HOLLOW, LIT, quad, SUN } from "./tones.ts";

const DARK = rgb(0x4a5480), GREY = rgb(0x8a98be), BRIGHT = rgb(0xcfdaee), BAYS = 56;
const wallTone = (light: number): Tone => (light < 0.5 ? mix(DARK, GREY, light / 0.5) : mix(GREY, BRIGHT, (light - 0.5) / 0.5));
/** Stockwerke: Oberkante des Bogens, sein Fuß, Gesims darunter. In Metern unter der Krone */
const FLOORS = [[0.16, 0.47, 0.53], [0.64, 1.0, 1.07], [1.18, RING.tall, 0]] as const;
/** Was vorn von der Krone fehlt, je Feld: ein Ausbruch rechts, ein kleiner links */
const breach = (kit: Kit, i: number): number => { const t = i / BAYS, right = clamp(1 - Math.abs(t - 0.86) / 0.085), left = clamp(1 - Math.abs(t - 0.2) / 0.03); return (0.84 * right ** 0.5 + 0.22 * left) * (0.55 + 0.9 * kit.noise(i * 1.7, 3, 1, 6)); };

/** Eine Hälfte des Rings. `near`: die Außenseite vor dem Stein. Sonst die Innenseite dahinter, man sieht sie links und rechts von ihm. */
export function arcade(kit: Kit, p: Painting, near: boolean, z: number): void {
  const { a, b, tall } = RING, side = near ? -1 : 1, roll = kit.rng(near ? "ring-vorn" : "ring-hinten"), rim = (t: number, s = 1): V2 => [-a * s * Math.cos(t), side * b * s * Math.sin(t)];
  for (let i = 0; i < BAYS; i++) {
    const [t0, t1] = [(i * Math.PI) / BAYS, ((i + 1) * Math.PI) / BAYS], [l, r] = [rim(t0), rim(t1)], tm = (t0 + t1) / 2;
    // Mauerwerk bricht in Stufen: Beide Ränder eines Felds liegen fast gleich hoch.
    const lost = near ? [breach(kit, i), breach(kit, i) + (breach(kit, i) && 0.05 * (roll() - 0.5))] as const : [0.28 * Math.max(0, kit.noise(i * 0.31, 2, 5, 8) - 0.45), 0.28 * Math.max(0, kit.noise((i + 1) * 0.31, 2, 5, 8) - 0.45)] as const;
    // Außen steht die rechte Seite im Licht, innen die linke.
    const light = clamp(0.2 + 0.85 * new Vector3(side * Math.cos(tm), 0, Math.sin(tm)).dot(SUN) + 0.14 * (roll() - 0.5)), haze = (h: number) => (near ? 0.06 : 0.3) + (near ? 0.62 : 0.5) * clamp((h - 0.55) / (tall - 0.55)) ** 1.6;
    const on = (x: number, h: number): V2 => [l[0] + (r[0] - l[0]) * x, l[1] + (r[1] - l[1]) * x - h], top = (x: number) => lost[0] + (lost[1] - lost[0]) * x, put = (corners: readonly (readonly [number, number])[], deep: number, tone: Tone | ((x: number, h: number) => Tone)) => { const fine = corners.map(([x, h]) => [x, Math.max(h, top(x))] as const); let k = 0; quad(p, fine.map(([x, h]) => on(x, h)), z + deep, () => { const [x, h] = fine[k++]!; return mix(typeof tone === "function" ? tone(x, h) : tone, AIR, haze(h)); }); };
    // Mauer in Feldern: Unter den Gesimsen läuft es dunkel herunter, jeder Stein ist anders ausgeblichen.
    const stain = (x: number, h: number) => 0.34 * kit.noise((i + x) * 1.7, h * 1.3, 2, 6) ** 1.5 + 0.2 * (kit.noise((i + x) * 5, h * 9, 7, 3) - 0.5), stone = (x: number, h: number): Tone => wallTone(clamp(light - stain(x, h)));
    for (let k = 0; k < 6; k++) { const [h0, h1] = [(k * tall) / 6, ((k + 1) * tall) / 6]; if (h1 > Math.min(...lost)) for (const [x0, x1] of [[0, 0.5], [0.5, 1]] as const) put([[x0, h1], [x1, h1], [x1, h0], [x0, h0]], 0, stone); }
    for (const [head, foot, ledge] of FLOORS) {
      if (Math.max(...lost) > head - 0.05) { if (Math.max(...lost) < foot && near) put([[0.26, foot], [0.74, foot], [0.74, Math.max(...lost)], [0.26, Math.max(...lost)]], 0.03, mix(HOLLOW, AIR, 0.3)); continue; }
      const arch = (dx: number, tone: Tone | ((x: number, h: number) => Tone), deep: number) => put([[0.23 + dx, foot], [0.77, foot], [0.77, head + 0.1], [0.67, head + 0.03], [0.5 + dx / 2, head], [0.33 + dx, head + 0.03], [0.23 + dx, head + 0.1]], deep, tone);
      // Zuerst die helle Laibung, davor die Tiefe: So steht links im Bogen ein schmaler Streifen Licht.
      arch(0, mix(wallTone(clamp(light + 0.25)), LIT, 0.2), 0.02);
      arch(near ? 0.1 : 0.06, (_, h) => mix(HOLLOW, wallTone(light), (near ? 0.04 : 0.3) + 0.3 * clamp((h - head) / (foot - head)) ** 2), 0.03);
      if (ledge && Math.max(...lost) < ledge) { put([[0, ledge + 0.045], [1, ledge + 0.045], [1, ledge + 0.012], [0, ledge + 0.012]], 0.04, mix(wallTone(light * 0.55), DARK, 0.5)); const [d0, d1] = [0.012 + 0.016 * kit.noise(i * 0.7, ledge * 9, 1, 2), 0.012 + 0.016 * kit.noise((i + 1) * 0.7, ledge * 9, 1, 2)]; put([[0, ledge + 0.014], [1, ledge + 0.014], [1, ledge - d1], [0, ledge - d0]], 0.05, mix(LIT, AIR, 0.5 - 0.45 * light)); }
    }
    // Krone: Schnee, wo sie noch steht, dünn auf den Bruchkanten
    if (near) { const deep = 0.955; quad(p, [on(0, lost[0]), on(1, lost[1]), [on(1, lost[1])[0] * deep, on(1, lost[1])[1] * deep], [on(0, lost[0])[0] * deep, on(0, lost[0])[1] * deep]], z + 0.05, mix(LIT, AIR, 0.4 - 0.36 * light)); }
    if (near) put([[0, lost[0] + 0.03 + 0.02 * kit.noise(i * 0.8, 1, 1, 3)], [1, lost[1] + 0.03 + 0.02 * kit.noise((i + 1) * 0.8, 1, 1, 3)], [1, lost[1]], [0, lost[0]]], 0.06, mix(LIT, AIR, 0.45 - 0.4 * light));
  }
}
