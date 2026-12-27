// Klänge des Professorenzimmers: Jemand klopft von innen an die Lagertür, im Lager stehen Flaschen dicht an dicht, und die Öllampen
// zischen. Gedacht für kapitel1/world3d/professorenzimmer/sounds.json, dort steht auch, wann etwas erklingt.
import { between, createRng, filter, mix, modes, puff, silence, thud, type Rng } from "../dsp.ts";
import { hit, type Brush } from "./hits.ts";
import { wide } from "./journey.ts";
import { bed, loop } from "./loops.ts";
import type { BlockSet } from "./types.ts";

type Knock = readonly [at: number, force: number];
/**
 * Drei Anläufe eines Professors, der sich selbst eingesperrt hat. Er beginnt höflich, wird hastig und verzählt sich.
 * Am Ende kommt immer ein einzelner, verspäteter Schlag: Den Rhythmus hält er nicht durch, das macht ihn hilflos statt bedrohlich.
 */
export const KNOCKS: readonly (readonly Knock[])[] = [
  [[0, 0.7], [0.21, 0.8], [0.41, 0.85], [0.98, 0.8], [1.13, 0.9], [1.26, 1], [1.38, 0.95], [1.49, 0.85], [2.12, 0.4]],
  [[0, 0.6], [0.3, 0.65], [0.84, 0.95], [0.97, 1], [1.09, 1], [1.2, 0.95], [1.3, 0.85], [1.39, 0.7], [2.05, 0.6], [2.42, 0.32]],
  [[0, 0.95], [0.14, 1], [0.27, 0.9], [0.78, 0.6], [1.36, 0.9], [1.5, 0.95], [1.63, 0.8], [2.2, 0.35]],
];
/** Knöchel auf einer schweren Brettertür, gehört von der anderen Seite: Das Türblatt antwortet, die Haut dahinter bleibt dumpf. */
function knuckles(b: Brush, at: number, force: number): void {
  const { r, rng, add, pick } = b;
  add(modes(r, [[pick(196, 208), 0.75, 0.034], [pick(318, 340), 0.6, 0.024], [pick(505, 545), 0.6, 0.018], [pick(830, 900), 0.42, 0.012], [pick(1330, 1450), 0.22, 0.007]]), at, force);
  add(thud(r, 210, pick(104, 116), 0.026), at, 0.6 * force);
  add(filter(puff(r, rng, 0.04, [420, 2400], 0.0008, 0.005), r, "low", 2600), at, 0.6 * force * force);
  // Die Tür sitzt locker im Rahmen und schlägt eine Spur später an.
  add(modes(r, [[pick(148, 158), 0.5, 0.03]]), at + 0.018, 0.22 * force);
}
/** Zwei Flaschen berühren sich. Sie sind gefüllt und stehen eng, deshalb klingt es kurz und nicht nach Glocke. */
function bottles(rate: number, rng: Rng): Float32Array {
  const hz = between(rng, 1650, 2500), out = new Float32Array(Math.round(0.5 * rate));
  for (const [at, gain, tone] of [[0, 1, hz], [between(rng, 0.05, 0.08), 0.45, hz * 1.19], [between(rng, 0.12, 0.17), 0.18, hz]] as const)
    mix(out, rate, modes(rate, [[tone, 0.55, 0.04], [tone * 1.63, 0.3, 0.024], [tone * 2.42, 0.13, 0.012], [tone * 0.41, 0.2, 0.014]], 0.3), at, gain);
  return out;
}

export const STUDY: BlockSet = {
  "professor-klopft": hit("Jemand klopft von innen an eine schwere Holztür: erst höflich, dann hastig, zuletzt ein verlorener Schlag. Dahinter klirren Flaschen mit", 3, 0.3, (b) => {
    const knocks = KNOCKS[b.t.variant]!, loudest = knocks.reduce((a, k) => (k[1] >= a[1] ? k : a));
    for (const [at, force] of knocks) knuckles(b, at + b.pick(0, 0.008), force * b.pick(0.92, 1));
    b.add(filter(bottles(b.r, b.rng), b.r, "low", 3200), loudest[0] + 0.03, 0.1); b.add(filter(bottles(b.r, b.rng), b.r, "low", 3200), loudest[0] + 0.24, 0.05);
  }, KNOCKS.length),
  "raumton-professorenzimmer": wide("Vollgestelltes Zimmer: ruhige Luft zwischen Holz und Papier, selten berühren sich im Lager zwei Flaschen", 37, 0.006, (t, out, right) => {
    bed(t, out, [55, 230], 1, 1, 0.35, right * 0.22); bed(t, out, [280, 760], 0.13, 2, 0.6, 0.35 - right * 0.2);
    // Das Lager liegt in der Mitte der Rückwand, also auf beiden Seiten fast gleich. Beide Seiten hören dieselbe Flasche.
    for (const [at, gain, side] of [[7.3, 0.14, 0], [18.9, 0.09, 1], [30.2, 0.17, 0]] as const) mix(out, t.rate, bottles(t.rate, createRng(Math.round(at * 10))), at, gain * (side === right ? 1 : 0.7), true);
  }),
  "oellampen-zischen": loop("Öllampen: feines Zischen am Docht, darunter die Flamme. Ab und zu verschluckt sich eine", 13, 0.005, (t, out) => {
    bed(t, out, [1900, 4300], 0.36, 5, 0.3); bed(t, out, [1000, 2200], 0.24, 8, 0.45, 0.3); bed(t, out, [120, 520], 0.9, 9, 0.4);
    for (const at of [3.4, 3.52, 8.1, 11.3, 11.36]) {
      const spit = silence(t, 0.08); mix(spit, t.rate, puff(t.rate, t.rng, 0.07, [1500, 5200], 0.003, 0.011), 0, 1);
      mix(out, t.rate, spit, at, between(t.rng, 0.25, 0.5), true);
    }
  }),
};
