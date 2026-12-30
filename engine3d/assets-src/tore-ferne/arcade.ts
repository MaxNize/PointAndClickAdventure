// Der Ring um den Stein, gemalt: Bogengänge in drei Stockwerken, alt und verwittert. Rechts ist die Krone gebrochen. Schnee liegt auf Krone
// und Gesimsen, sonst nirgends, im Sommer fängt dort der Stein das Licht. Unten steht er im Dunst des Tals.
import { Vector3 } from "three";
import { clamp, mix, type Painting, type Tone } from "../aussicht-korridor/brush.ts";
import type { Kit, V2 } from "../kit/index.ts";
import { RING } from "../tore-huelle/plan.ts";
import { quad, type Season, SUN } from "./tones.ts";

const BAYS = 56;
const wallTone = ({ wall: [dark, grey, bright] }: Season, light: number): Tone => (light < 0.5 ? mix(dark, grey, light / 0.5) : mix(grey, bright, (light - 0.5) / 0.5));
/** Stockwerke: Oberkante des Bogens, sein Fuß, Gesims darunter. In Metern unter der Krone */
const FLOORS = [[0.16, 0.47, 0.53], [0.64, 1.0, 1.07], [1.18, RING.tall, 0]] as const;
/** Was vorn von der Krone fehlt, je Feld: ein Ausbruch rechts, ein kleiner links */
const breach = (kit: Kit, i: number): number => { const t = i / BAYS, right = clamp(1 - Math.abs(t - 0.86) / 0.085), left = clamp(1 - Math.abs(t - 0.2) / 0.03); return (0.84 * right ** 0.5 + 0.22 * left) * (0.55 + 0.9 * kit.noise(i * 1.7, 3, 1, 6)); };

type Paint = Tone | ((x: number, h: number) => Tone);
/** Ein Feld zwischen zwei Pfeilern: `x` von 0 bis 1 quer, `h` in Metern unter der Krone. `put` malt ein Vieleck, was über dem Bruch läge, fällt weg. */
type Bay = { season: Season; i: number; near: boolean; light: number; lost: readonly [number, number]; on(x: number, h: number): V2; put(corners: readonly (readonly [number, number])[], deep: number, tone: Paint): void };

/** Mauer in Feldern: Unter den Gesimsen läuft es dunkel herunter, jeder Stein ist anders ausgeblichen. */
function wall(kit: Kit, { season, i, light, lost, put }: Bay): void {
  const stain = (x: number, h: number) => 0.34 * kit.noise((i + x) * 1.7, h * 1.3, 2, 6) ** 1.5 + 0.2 * (kit.noise((i + x) * 5, h * 9, 7, 3) - 0.5), stone = (x: number, h: number): Tone => wallTone(season, clamp(light - stain(x, h)));
  for (let k = 0; k < 6; k++) { const [h0, h1] = [(k * RING.tall) / 6, ((k + 1) * RING.tall) / 6]; if (h1 > Math.min(...lost)) for (const [x0, x1] of [[0, 0.5], [0.5, 1]] as const) put([[x0, h1], [x1, h1], [x1, h0], [x0, h0]], 0, stone); }
}
/** Ein Stockwerk: Bogen und das Gesims darunter mit seinem Schnee. Ist es gebrochen, bleibt nur der untere Teil der Öffnung. */
function floor(kit: Kit, { season, i, near, light, lost, put }: Bay, [head, foot, ledge]: (typeof FLOORS)[number]): void {
  const { hollow, air, lit, wall: [dark] } = season;
  const cut = Math.max(...lost);
  if (cut > head - 0.05) { if (cut < foot && near) put([[0.26, foot], [0.74, foot], [0.74, cut], [0.26, cut]], 0.03, mix(hollow, air, 0.3)); return; }
  const arch = (dx: number, tone: Paint, deep: number) => put([[0.23 + dx, foot], [0.77, foot], [0.77, head + 0.1], [0.67, head + 0.03], [0.5 + dx / 2, head], [0.33 + dx, head + 0.03], [0.23 + dx, head + 0.1]], deep, tone), [inset, base] = near ? [0.1, 0.04] : [0.06, 0.3];
  // Zuerst die helle Laibung, davor die Tiefe: So steht links im Bogen ein schmaler Streifen Licht.
  arch(0, mix(wallTone(season, clamp(light + 0.25)), lit, 0.2), 0.02);
  arch(inset, (_, h) => mix(hollow, wallTone(season, light), base + 0.3 * clamp((h - head) / (foot - head)) ** 2), 0.03);
  if (!ledge || cut >= ledge) return;
  const drift = (at: number) => 0.012 + 0.016 * kit.noise(at * 0.7, ledge * 9, 1, 2);
  put([[0, ledge + 0.045], [1, ledge + 0.045], [1, ledge + 0.012], [0, ledge + 0.012]], 0.04, mix(wallTone(season, light * 0.55), dark, 0.5));
  put([[0, ledge + 0.014], [1, ledge + 0.014], [1, ledge - drift(i + 1)], [0, ledge - drift(i)]], 0.05, mix(lit, air, 0.5 - 0.45 * light));
}
/** Schnee auf der Krone, wo sie noch steht, dünn auch auf den Bruchkanten */
function crown(kit: Kit, p: Painting, { season: { lit, air }, i, light, lost, on, put }: Bay, z: number): void {
  const [l, r] = [on(0, lost[0]), on(1, lost[1])], hang = (at: number) => 0.03 + 0.02 * kit.noise(at * 0.8, 1, 1, 3);
  quad(p, [l, r, [r[0] * 0.955, r[1] * 0.955], [l[0] * 0.955, l[1] * 0.955]], z + 0.05, mix(lit, air, 0.4 - 0.36 * light));
  put([[0, lost[0] + hang(i)], [1, lost[1] + hang(i + 1)], [1, lost[1]], [0, lost[0]]], 0.06, mix(lit, air, 0.45 - 0.4 * light));
}

/** Eine Hälfte des Rings. `near`: die Außenseite vor dem Stein. Sonst die Innenseite dahinter, man sieht sie links und rechts von ihm. */
export function arcade(kit: Kit, p: Painting, season: Season, near: boolean, z: number): void {
  const { a, b, tall } = RING, side = near ? -1 : 1, roll = kit.rng(near ? "ring-vorn" : "ring-hinten"), rim = (t: number): V2 => [-a * Math.cos(t), side * b * Math.sin(t)];
  const inner = (i: number) => 0.28 * Math.max(0, kit.noise(i * 0.31, 2, 5, 8) - 0.45), fog = near ? [0.06, 0.62] as const : [0.3, 0.5] as const;
  // Mauerwerk bricht in Stufen: Beide Ränder eines Felds liegen fast gleich hoch.
  const edge = (i: number): readonly [number, number] => { if (!near) return [inner(i), inner(i + 1)]; const h = breach(kit, i); return [h, h + Math.sign(h) * 0.05 * (roll() - 0.5)]; };
  for (let i = 0; i < BAYS; i++) {
    const [l, r] = [rim((i * Math.PI) / BAYS), rim(((i + 1) * Math.PI) / BAYS)], tm = ((i + 0.5) * Math.PI) / BAYS, lost = edge(i);
    // Außen steht die rechte Seite im Licht, innen die linke.
    const light = clamp(0.2 + 0.85 * new Vector3(side * Math.cos(tm), 0, Math.sin(tm)).dot(SUN) + 0.14 * (roll() - 0.5)), haze = (h: number) => fog[0] + fog[1] * clamp((h - 0.55) / (tall - 0.55)) ** 1.6;
    const on = (x: number, h: number): V2 => [l[0] + (r[0] - l[0]) * x, l[1] + (r[1] - l[1]) * x - h], top = (x: number) => lost[0] + (lost[1] - lost[0]) * x;
    const bay: Bay = { season, i, near, light, lost, on, put(corners, deep, tone) { const fine = corners.map(([x, h]) => [x, Math.max(h, top(x))] as const); let k = 0; quad(p, fine.map(([x, h]) => on(x, h)), z + deep, () => { const [x, h] = fine[k++]!; return mix(typeof tone === "function" ? tone(x, h) : tone, season.air, haze(h)); }); } };
    wall(kit, bay);
    for (const one of FLOORS) floor(kit, bay, one);
    if (near) crown(kit, p, bay, z);
  }
}
