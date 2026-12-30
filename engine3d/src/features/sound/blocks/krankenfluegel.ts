// Klänge im Krankenflügel: Schlafende atmen, Geschirr aus Zinn, ein altes Bett, Leinen und die Lampe, die jemand herumträgt.
// Die Klangfarben sind nach Hörprobe angenommen. Wann etwas erklingt, steht in `kapitel2/world3d/krankenfluegel/sounds.json`.
import { bandNoise, createRng, filter, mix, modes, puff, shape, squeal, thud, type Take } from "../dsp.ts";
import { creak, hit, type Brush } from "./hits.ts";
import { wide } from "./journey.ts";
import { bed } from "./loops.ts";
import { air } from "./woche2.ts";
import type { BlockSet } from "./types.ts";

const WARD = 36;
/** Wer hier schläft: Atemzüge je Schleife, Lautstärke, Anteil links und rechts, Tonhöhe. Kein Takt passt zum anderen. */
const SLEEPERS = [[8, 1, [1, 0.35], 1], [9, 0.6, [0.4, 1], 1.25], [7, 0.4, [0.8, 0.7], 0.8]] as const;
/** Ein Atemzug: leise ein, etwas tiefer und länger aus, dann Pause */
function breath(t: Take, seed: number, pitch: number, period: number): Float32Array {
  const rng = createRng(seed), out = new Float32Array(Math.round(period * t.rate)), arc = (len: number, power: number) => (s: number) => Math.sin(Math.PI * Math.min(1, s / len) ** power) ** 1.6;
  const draw = (at: number, len: number, band: [number, number], gain: number, power: number) => mix(out, t.rate, shape(bandNoise(Math.round(len * t.rate), t.rate, rng, band), t.rate, arc(len, power)), at, gain);
  draw(0.05, 0.3 * period, [520 * pitch, 1500 * pitch], 0.55, 1.2); draw(0.36 * period, 0.42 * period, [260 * pitch, 900 * pitch], 1, 0.6);
  return out;
}
/** Jemand hustet, zwei Türen weiter: drei Stöße, alles Helle fehlt */
function cough(rate: number): Float32Array {
  const rng = createRng(5), out = new Float32Array(Math.round(1.6 * rate));
  for (const [at, gain] of [[0.02, 0.8], [0.34, 1], [0.62, 0.5]] as const) { mix(out, rate, puff(rate, rng, 0.28, [240, 1100], 0.008, 0.05), at, gain); mix(out, rate, thud(rate, 230, 150, 0.035), at, 0.22 * gain); }
  return filter(filter(out, rate, "low", 620), rate, "low", 620);
}

/** Zinn auf Holz: ein Körper, der kurz singt */
const tin = (b: Brush, at: number, hz: number, ring: number, gain: number) =>
  b.add(modes(b.r, [[hz, 0.5, ring], [hz * b.pick(1.48, 1.56), 0.36, ring * 0.8], [hz * 2.44, 0.26, ring * 0.5], [hz * 3.7, 0.14, ring * 0.3]]), at, gain);

export const WARD_SOUNDS: BlockSet = {
  "raumton-krankenfluegel": wide("Krankenflügel bei Nacht: stille Luft, drei Schlafende atmen, einmal hustet jemand sehr fern", WARD, 0.0055, (t, out, right) => {
    bed(t, out, [55, 210], 1, 1, 0.35, right * 0.2); bed(t, out, [260, 700], 0.07, 2, 0.5, right * 0.3);
    SLEEPERS.forEach(([count, gain, sides, pitch], who) => { const period = WARD / count; for (let i = 0; i < count; i++) mix(out, t.rate, breath(t, 100 * who + i, pitch, period), who * 1.3 + i * period + 0.25 * Math.sin(i * 2.4), 0.36 * gain * sides[right]! * (0.85 + 0.15 * Math.sin(i * 1.7)), true); });
    mix(out, t.rate, cough(t.rate), 21.7, right ? 0.75 : 0.5, true);
  }),
  "schale-abgestellt": hit("Eine Schale aus Zinn wird auf Holz abgestellt und kippelt kurz nach", 0.9, 0.22, (b) => {
    const hz = b.pick(590, 660), put = (at: number, gain: number) => { b.add(thud(b.r, 260, 125, 0.026), at, 0.8 * gain); b.add(modes(b.r, [[b.pick(300, 340), 0.4, 0.03]]), at, 0.5 * gain); tin(b, at, hz, 0.075, 0.42 * gain); b.add(puff(b.r, b.rng, 0.02, [900, 4500], 0.0004, 0.003), at, 0.25 * gain); };
    put(0, 1);
    for (let i = 0, at = b.pick(0.1, 0.13), gap = b.pick(0.075, 0.095); i < 4; i++, at += gap, gap *= 0.74) put(at, 0.34 * 0.62 ** i);
  }, 3),
  "loeffel-klappert": hit("Ein Löffel klappert in einem Becher", 0.9, 0.12, (b) => {
    const cup = b.pick(980, 1080), spoon = b.pick(2250, 2600), count = 3 + (b.t.variant % 3);
    for (let i = 0, at = 0; i < count; i++, at += b.pick(0.075, 0.17)) { const gain = b.pick(0.5, 1) * (1 - 0.1 * i); tin(b, at, spoon * b.pick(0.98, 1.02), 0.03, 0.5 * gain); tin(b, at, cup, 0.065, 0.5 * gain); b.add(puff(b.r, b.rng, 0.01, [2500, 8000], 0.0003, 0.0015), at, 0.3 * gain); }
  }, 3),
  "bett-knarrt": hit("Jemand dreht sich im Bett: Der Rahmen knarrt, die Matratze gibt nach", 1.5, 0.13, (b) => {
    const turn = b.pick(0.5, 0.7), low = b.pick(215, 265);
    b.add(puff(b.r, b.rng, 0.7, [90, 420], 0.12, 0.11), 0, 0.5); air(b, 0.05, 0.7, [500, 2200], 0.13, (x) => Math.sin(Math.PI * x) ** 2);
    creak(b, 0.08, 0.08 + turn, low, 0.62, (x) => 0.034 - 0.018 * x); creak(b, turn + 0.3, turn + 0.3 + b.pick(0.22, 0.32), low * 1.42, 0.3, (x) => 0.019 + 0.014 * x);
    b.add(thud(b.r, 120, 72, 0.04), turn + 0.1, 0.3);
  }, 3),
  "leinen-raschelt": hit("Leinen raschelt: Eine Decke wird zurechtgezogen", 1.1, 0.08, (b) => {
    const moves = [[0, 0.42, 1], [b.pick(0.34, 0.44), 0.5, 0.65]] as const;
    for (const [at, len, gain] of moves) {
      air(b, at, len, [420, 2600], 0.42 * gain, (x) => Math.sin(Math.PI * x ** 0.7) ** 1.4);
      for (let i = 0; i < 34; i++) { const x = b.rng(); b.add(puff(b.r, b.rng, 0.03, [900, b.pick(2200, 5200)], 0.0015, b.pick(0.003, 0.008)), at + x * len, gain * b.pick(0.1, 0.5) * Math.sin(Math.PI * x)); }
    }
  }, 3),
  // Einmal je Schritt. Die Fassungen gehen hin und her wie der Henkel: gerade steigen, ungerade fallen.
  "lampenhenkel-quietscht": hit("Der Henkel einer getragenen Lampe quietscht leise, einmal je Schritt", 0.42, 0.045, (b) => {
    const back = b.t.variant % 2 === 1, from = b.pick(1420, 1560) * (back ? 1.12 : 1), len = b.pick(0.17, 0.23), bend = back ? -0.16 : 0.2;
    b.add(filter(squeal(b.r, b.rng, len, (s) => from * (1 + bend * Math.sin((Math.PI * s) / len / 2)), 0.5), b.r, "band", 2100, 0.8), 0.02, back ? 0.55 : 0.8);
    b.add(modes(b.r, [[b.pick(1850, 2050), 0.4, 0.02], [3300, 0.2, 0.012]]), 0.02 + len, 0.22); b.add(puff(b.r, b.rng, 0.03, [700, 2600], 0.002, 0.006), 0.01, 0.2);
  }, 4),
};
