// Die Sanduhr der Prüfung (K1-R05). Sie läuft minutenlang in echter Zeit. Deshalb besteht das Rieseln aus einzelnen Körnern statt aus
// Rauschen, und die Schleife ist so lang, dass man die Wiederholung nicht erkennt.
import { between, modes, puff, shape, thud, type Rng } from "../dsp.ts";
import { hit } from "./hits.ts";
import { bed, loop, scatter } from "./loops.ts";
import type { BlockSet } from "./types.ts";

/** Korn auf Glas: meist nur ein Hauch, jedes siebte klingt am Glas an. Wenige laute, viele leise. */
const onGlass = (rate: number, rng: Rng): Float32Array => {
  const loud = 0.25 + 0.75 * rng() ** 3;
  const x = rng() < 0.14 ? modes(rate, [[between(rng, 4700, 7900), 0.55, between(rng, 0.0015, 0.0035)]]) : puff(rate, rng, 0.008, [3600, between(rng, 6500, 11500)], 0.0004, between(rng, 0.0006, 0.0014));
  return shape(x, rate, () => loud);
};

// Der Name eines Bausteins ist der Startwert seines Zufalls: Umbenannt klänge er anders als die angenommene Hörprobe.
export const HOURGLASS: BlockSet = {
  "sanduhr-rinnt-a": { ...loop("Sanduhr: feiner Sand rieselt auf Glas, Korn für Korn", 23, 0.005, (t, out) => {
    bed(t, out, [3400, 9000], 0.02, 5, 0.35); scatter(t, out, 23 * 230, (rng) => onGlass(t.rate, rng), [0.2, 0.6]);
  }), rate: 32000 },
  "sanduhr-leer-a": hit("Sanduhr ist durch: Die letzten Körner tippen ans Glas, dann ein kleiner Ton aus Glas auf Holz", 2.8, 0.09, (b) => {
    // Der Strahl wird dünn: erst dicht, dann einzelne Körner
    for (let i = 0; i < 260; i++) b.add(onGlass(b.r, b.rng), 1.25 * b.rng() ** 1.8, 0.075);
    for (const [at, gain] of [[1.32, 0.085], [1.47, 0.07], [1.7, 0.055]] as const) b.add(modes(b.r, [[b.pick(5200, 6600), 0.5, 0.004]]), at, gain);
    b.add(thud(b.r, 240, 140, 0.02), 1.95, 0.42);
    b.add(modes(b.r, [[1568, 0.5, 0.15], [1575, 0.3, 0.14], [2697, 0.24, 0.09], [4405, 0.1, 0.045]]), 1.952, 0.5);
  }),
};
