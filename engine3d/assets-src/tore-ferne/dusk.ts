// Himmel über der Mauer, solange das Tor noch nicht offen war: tiefe Dämmerung mit den letzten Sternen, nach unten und nach rechts schon heller.
// Er liegt vor dem Morgenhimmel und beginnt über dem Tor. Durchs Rund sieht man ihn also nie, dort ist es draußen schon hell.
import { clamp, mix, Painting, rgb } from "../aussicht-korridor/brush.ts";
import type { Kit } from "../kit/index.ts";
import { quad, ramp, sheet } from "./tones.ts";

/** Unterkante in Metern der Ferne: hinter jeder Mauerkrone, über dem Rand des Tors */
const FROM = 6;
const NIGHT = [[6, 0x33477f], [8, 0x27386a], [11, 0x1c2a55], [16, 0x131d40], [30, 0x0c1330]] as const;
const DAWN = rgb(0x4c639f), STAR = rgb(0xaebfe6);

export function dusk(kit: Kit) {
  const p = new Painting(), roll = kit.rng("sterne");
  /** Lange dünne Wolken, wie Reif auf Glas */
  const veil = (u: number, v: number) => clamp(2.4 * (kit.noise(u * 0.075 + v * 0.05, v * 0.55, 3, 5) - 0.5)) * clamp((20 - v) / 8);
  sheet(p, [-68, 46], [FROM, 34], [190, 56], -31.2, (u, v) => mix(mix(ramp(NIGHT, v), DAWN, 0.42 * clamp((u + 14) / 44) * clamp((15 - v) / 8)), DAWN, 0.5 * veil(u, v)));
  for (let i = 0; i < 260; i++) {
    const [u, v, size] = [-40 + 80 * roll(), 7 + 20 * roll() ** 1.3, 0.022 + 0.04 * roll() ** 4], faint = clamp(0.25 + 0.6 * roll() - veil(u, v));
    if (faint > 0.2) quad(p, [[u - size, v], [u, v - size], [u + size, v], [u, v + size]], -31.1, mix(ramp(NIGHT, v), STAR, faint));
  }
  return p.done();
}
