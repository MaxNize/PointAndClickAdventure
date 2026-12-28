// Klänge des Festsaals: der Regen am hohen Fenster in Woche 6 und die Stimmen der Gäste beim Fest. Beide tragen den Nachhall des
// Saals schon in sich. Wann und wie laut sie erklingen, steht in kapitel1/world3d/festsaal/sounds.json.
import { bandNoise, between, filter, mix, modes, puff, shape, thud, type Rng, type Take } from "../dsp.ts";
import { murmur } from "./gang.ts";
import { drop } from "./loops.ts";
import type { Block, BlockSet } from "./types.ts";

type Sides = [Float32Array, Float32Array];
/** Genügt für alles hier und spart gegenüber 48 kHz ein Drittel Speicher */
const RATE = 32000;
/** Langsames An- und Abschwellen, um 0,5 herum. `a` und `b` sind ganze Schwingungen je Schleife, damit sie sich schließt. */
export const breath = (seconds: number, a: number, b: number, p: number) => (s: number) =>
  0.5 + 0.28 * Math.sin((2 * Math.PI * a * s) / seconds + p) + 0.22 * Math.sin((2 * Math.PI * b * s) / seconds + p * 1.7);

/** Kamm mit weichem Rücklauf. Der zweite Durchgang beginnt mit dem Ausklang des ersten, so schließt sich auch der Nachhall. */
function comb(x: Float32Array, rate: number, ms: number, ring: number): Float32Array {
  // Wie weich der Rücklauf ist, galt bei 44,1 kHz und soll bei jeder Rate gleich klingen.
  const n = x.length, d = Math.round((ms * rate) / 1000), soft = 1 - 0.58 ** (44100 / rate), y = new Float32Array(n);
  let low = 0;
  for (let i = 0; i < 2 * n; i++) { const k = i % n; low += soft * (y[(k - d + n) % n]! - low); y[k] = x[k]! + ring * low; }
  return y;
}
function allpass(x: Float32Array, rate: number, ms: number): Float32Array {
  const n = x.length, d = Math.round((ms * rate) / 1000), y = new Float32Array(n);
  for (let i = 0; i < 2 * n; i++) { const k = i % n, back = (k - d + n) % n; y[k] = -0.6 * x[k]! + x[back]! + 0.6 * y[back]!; }
  return y;
}
/** Nachhall eines hohen Saals: vier Kämme, zwei Allpässe. Er kommt erst ab `from` Hertz, sonst dröhnte es unter der Decke. */
function hall(dry: Float32Array, rate: number, right: number, wet: number, ring: number, from: number): Float32Array {
  const sum = new Float32Array(dry.length);
  for (const ms of [31.7, 37.1, 41.9, 47.3]) mix(sum, rate, comb(dry, rate, ms + right * 0.9, ring), 0, 0.25);
  const late = filter(allpass(allpass(sum, rate, 5.3), rate, 1.9), rate, "high", from, 0.707, true);
  return dry.map((v, i) => v * (1 - wet * 0.5) + late[i]! * wet);
}

/** Setzt einen Klang zwischen links (0) und rechts (1). */
type Put = (part: Float32Array, at: number, gain: number, place: number) => void;
const around = (about: string, seconds: number, level: number, reverb: [wet: number, ring: number, from: number], play: (t: Take, sides: Sides, put: Put) => void): Block => ({
  kind: "loop", about, seconds, level, rate: RATE,
  render(t) {
    const sides: Sides = [new Float32Array(t.length), new Float32Array(t.length)];
    play(t, sides, (part, at, gain, place) => {
      mix(sides[0], t.rate, part, at, gain * Math.cos((place * Math.PI) / 2), true);
      mix(sides[1], t.rate, part, at + 0.0004, gain * Math.sin((place * Math.PI) / 2), true);
    });
    return sides.map((x, right) => hall(x, t.rate, right, ...reverb));
  },
});

const RAIN = 29, FEAST = 30;
/** Rauschen, das mit den Böen schwillt */
const veil = (t: Take, side: Float32Array, band: [number, number], gain: number, f: (s: number) => number) =>
  mix(side, t.rate, shape(bandNoise(t.length, t.rate, t.rng, band, true), t.rate, f), 0, gain, true);
/** Zwei Becher stoßen an */
const clink = (rate: number, hz: number) => modes(rate, [[hz, 0.7, 0.07], [hz * 2.31, 0.4, 0.045], [hz * 4.1, 0.2, 0.02]], 0.4);
/** Wo angestoßen wird: Sekunde, Tonhöhe, Seite. Mal zu zweit, mal zu dritt, dazwischen lange nicht. */
const TOASTS = [
  [1.1, 1480, 0.2], [1.19, 1710, 0.24], [3.9, 1290, 0.8], [6.25, 1560, 0.35], [6.33, 1380, 0.4], [6.46, 1820, 0.38], [9.4, 1420, 0.7],
  [13.2, 1620, 0.6], [13.31, 1350, 0.64], [16.7, 1510, 0.15], [20.1, 1750, 0.75], [20.17, 1440, 0.8], [20.32, 1300, 0.77], [24.6, 1580, 0.3], [24.7, 1390, 0.33], [27.9, 1460, 0.55],
] as const;
/** Stimmlagen der Gäste, jeder hat seinen Platz an der Tafel */
const GUESTS = [104, 118, 131, 142, 176, 192, 208, 221, 236] as const;
/** Gleichmäßig verteilt, aber nie im Takt: `count` Zeitpunkte in `seconds` */
const spread = (rng: Rng, count: number, seconds: number) => Array.from({ length: count }, (_, i) => (seconds * (i + 0.9 * rng())) / count);

export const GREAT_HALL: BlockSet = {
  "regen-am-glas": around("Regen, ganz nah am hohen Fenster: Tropfen am dicken Glas, es läuft die Bleiruten hinab", RAIN, 0.03, [0.35, 0.72, 2200], (t, sides, put) => {
    const { rate, rng } = t, gust = breath(RAIN, 4, 7, 0.6);
    for (const side of sides) {
      veil(t, side, [90, 420], 0.1, () => 1);
      veil(t, side, [380, 1500], 0.15, (s) => 0.75 + 0.35 * gust(s));
      veil(t, side, [1800, 3600], 0.03, (s) => 0.4 + 0.8 * gust(s - 0.3));
    }
    for (let i = 0; i < 630; i++) { const s = RAIN * rng(); put(puff(rate, rng, 0.03, [700, between(rng, 1700, 3400)], 0.0006, between(rng, 0.003, 0.008)), s, between(rng, 0.04, 0.2) * (0.6 + 0.6 * gust(s)), between(rng, 0.1, 0.9)); }
    for (const s of spread(rng, 42, RAIN)) put(drop(rate, between(rng, 300, 560), 0.014), s, between(rng, 0.06, 0.2), between(rng, 0.25, 0.75));
  }),
  // Einzelne Bänke und Becher ragen weit heraus, das macht die Leute nah. Die übliche Grenze für Schleifen drückte sie platt.
  "fest-stimmen": { ...around("Gäste an langen Tafeln, warm und nah: einzelne Stimmen ohne Worte, Becher stoßen an, eine Bank rückt", FEAST, 0.03, [0.4, 0.76, 2600], (t, _, put) => {
    const { rate, rng } = t, mood = breath(FEAST, 5, 8, 1);
    for (const s of spread(rng, 125, FEAST)) {
      const who = Math.floor(rng() * GUESTS.length), voice = murmur(t, between(rng, 0.7, 2.2), GUESTS[who]! * between(rng, 0.95, 1.08));
      // Nur der obere Teil der Stimmen: Man hört, dass geredet wird, und nie, was.
      put(filter(voice, rate, "high", 1900), s, between(rng, 0.12, 0.42) * (0.6 + 0.5 * mood(s)), 0.1 + who * 0.1);
    }
    for (const [s, hz, place] of TOASTS) put(clink(rate, hz), s, 0.1, place);
    for (const s of spread(rng, 10, FEAST)) put(thud(rate, 170, 95, 0.03), s, 0.2, between(rng, 0.2, 0.8));
  }), crest: 20 },
};
