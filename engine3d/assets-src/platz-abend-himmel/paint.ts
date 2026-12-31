// Der gemalte Himmel über dem Abendplatz, je Blickrichtung (Länge 1), alles linear. Abend: genau der Verlauf aus tones.ts, mit dem Krater und Ring beleuchtet sind,
// dazu ein heller Kern hinter dem Stein, Dunst am Horizont und lange Wolkenbänke weit oben. Stadt, Ring und Köpfe leben vom Umriss: Hinter ihnen bleibt es ruhig.
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { clamp, smooth } from "../platz-huelle/plan.ts";
import { lin, mix, SKY, skyAt } from "./tones.ts";

type Noise = Kit["noise"];
/** Kern: hellster Punkt. Dunst: dünner Streif am Horizont, heller als der Himmel. Bauch und Saum der Wolken: Die tiefe Sonne trifft sie von unten. */
type Tones = { core: V3; haze: V3; belly: V3; rim: V3 };
const EVENING: Tones = { core: lin(0xffd896), haze: lin(0xe08c50), belly: lin(0x74301f), rim: lin(0xffb878) };
/** Morgen: dieselbe Richtung des Lichts, denn die Lampen des Raums bleiben. Unten blasses Silber, darüber Taubenblau und Schiefer, nur um die Sonne ein Hauch Wärme. */
const MORNING: Tones & { low: V3; mid: V3; high: V3; glow: V3 } = { low: lin(0xb9c5d2), mid: lin(0x8795ae), high: lin(0x465069), glow: lin(0xe9e6dc), core: lin(0xf6f1e4), haze: lin(0xcdd5dc), belly: lin(0x66718c), rim: lin(0xe4e9f0) };

const DEG = 180 / Math.PI;
/** Höhe über dem Horizont und Richtung zur Seite in Grad, 0 ist geradeaus zum Krater, rechts positiv */
export const highOf = (way: V3): number => Math.asin(clamp(way[1], -1, 1)) * DEG;
export const sideOf = (way: V3): number => Math.atan2(way[0], -way[2]) * DEG;
/** Abstand vom hellsten Punkt, flach gedrückt: Der Schein liegt breit auf dem Horizont. */
const off = (way: V3, wide: number) => Math.hypot((way[0] - SKY.at[0]) / wide, way[1] - SKY.at[1], Math.max(0, way[2] - SKY.at[2]) / wide);

/** So viel Wolke darf hier sein. Links über der Stadt beginnt sie bei 7 Grad, rechts erst über der höchsten Stelle des Rings. Hinter der Kamera sieht sie niemand. */
export function cloudy(way: V3): number {
  const high = highOf(way), side = sideOf(way), over = 5.5 * smooth(2, 12, side);
  return smooth(7 + over, 12.5 + over, high) * smooth(64, 40, high) * smooth(120, 80, Math.abs(side));
}
/** Dichte der Wolken auf einer Decke in fester Höhe: Zum Horizont rücken die Bänke von selbst zusammen. `lower`: ein Stück darunter */
function thick(noise: Noise, way: V3, lower = 0): number {
  const k = 1 / (Math.max(0, way[1] - lower) + 0.06), u = way[0] * k, v = -way[2] * k + 0.16 * u;
  return clamp((noise(u * 0.5, v * 2.1, 3) * 0.54 + noise(u * 1.2, v * 5, 8) * 0.32 + noise(u * 2.6, v * 9, 13) * 0.14 - 0.43) * 3.8);
}
function veil(noise: Noise, way: V3, base: V3, { core, haze, belly, rim }: Tones): V3 {
  const high = highOf(way), sun = 1 - smooth(0, 0.62, off(way, 1.5));
  let c = mix(base, haze, 0.3 * smooth(6, 0, Math.abs(high)) * (0.4 + 0.6 * sun));
  c = mix(c, core, 0.55 * (1 - smooth(0, 0.34, off(way, 1.2))) ** 2.4);
  const much = cloudy(way);
  if (much <= 0) return c;
  const bank = thick(noise, way), edge = clamp(bank - thick(noise, way, 0.026) + 0.1);
  c = mix(c, mix(c, belly, 0.62 - 0.3 * sun), much * bank);
  return mix(c, rim, much * bank * edge * (0.3 + 0.45 * sun));
}
export const evening = (noise: Noise) => (way: V3): V3 => veil(noise, way, skyAt(way), EVENING);
/** Verlauf des Morgens ohne Wolken, mit ihm sind Krater und Ring am Morgen beleuchtet (`platz-abend-krater/dawn.ts`). */
export const morningSky = (way: V3): V3 => {
  const high = Math.abs(way[1]), { low, mid, high: top, glow } = MORNING;
  return mix(mix(mix(low, mid, smooth(0, 0.3, high)), top, smooth(0.16, 0.8, high)), glow, 0.8 * (1 - smooth(0, 0.55, off(way, 1.3))) ** 2);
};
export const morning = (noise: Noise) => (way: V3): V3 => veil(noise, way, morningSky(way), MORNING);
