// Der weiche Schwefel in der Prüfung (Kapitel 1). Die Klangfarbe ist nach Hörprobe angenommen. Er läuft, solange der Teil `r05-weich` zu
// sehen ist (beigabe.json). Auf- und abgeblendet wird wie bei jedem Dauerklang: 0,8 s auf, 0,6 s ab.
import { between, mix, puff, thud, type Rng, type Take } from "../dsp.ts";
import { bed, drop, loop, scatter } from "./loops.ts";
import type { BlockSet } from "./types.ts";

/** Eine zähe Blase: Sie wölbt sich, die Haut reißt, oft folgt eine kleine nach. */
function blister(t: Take, out: Float32Array, at: number, gain: number): void {
  const { rate, rng } = t, hz = between(rng, 135, 330), ring = between(rng, 0.02, 0.04);
  mix(out, rate, drop(rate, hz, ring), at, gain, true); mix(out, rate, drop(rate, hz * between(rng, 1.9, 2.4), ring * 0.45), at + 0.006, 0.32 * gain, true);
  mix(out, rate, thud(rate, hz * 0.95, hz * 0.6, 0.03), at + 0.004, 0.4 * gain, true);
  mix(out, rate, puff(rate, rng, 0.07, [240, between(rng, 800, 1500)], 0.003, 0.011), at + 0.012, 0.4 * gain, true);
  if (rng() < 0.45) mix(out, rate, drop(rate, hz * between(rng, 1.5, 2.2), 0.018), at + between(rng, 0.09, 0.2), 0.35 * gain, true);
}
/** Abstände wie im echten Topf: mal zwei dicht hintereinander, mal eine Pause. Nie ein Takt. */
function blisters(t: Take, out: Float32Array, usual: number, gain: [number, number]): void {
  const end = t.length / t.rate - 0.25;
  for (let at = 0.15; at < end; at += Math.min(3.2 * usual, 0.12 - usual * Math.log(1 - 0.98 * t.rng()))) blister(t, out, at, between(t.rng, ...gain));
}
/** Kleine Perle, höchstens `top` Hertz */
const bead = (rate: number, top: number) => (rng: Rng) => drop(rate, between(rng, 0.36 * top, top), between(rng, 0.006, 0.015));

export const SULPHUR: BlockSet = {
  // Die Blasen ragen weit heraus. Die übliche Grenze für Schleifen drückte sie platt.
  "schwefel-koechelt-a": { ...loop("Weicher Schwefel: zähe, dunkle Blasen wie in warmem Honig", 19, 0.016, (t, out) => {
    bed(t, out, [90, 420], 0.16, 3, 0.4); bed(t, out, [420, 1300], 0.035, 5, 0.6, 0.3);
    blisters(t, out, 0.34, [0.25, 1]); scatter(t, out, 60, bead(t.rate, 1350), [0.02, 0.09]);
  }), crest: 9 },
};
