// Stimmung im Kellerflügel: vier Klänge in je zwei Fassungen zur Auswahl. Noch nennt sie kein Raum.
// Alle setzen weich ein (RISE) und sind oben gedämpft, damit sie auch im Kopfhörer nie stechen.
import { bandNoise, between, clamp01, filter, mix, modes, puff, shape, squeal, thud } from "../dsp.ts";
import { hit, type Brush } from "./hits.ts";
import { drop } from "./loops.ts";
import type { BlockSet } from "./types.ts";

/** Kürzester Anstieg in Sekunden */
export const RISE = 0.05;
/** Zeiten innerhalb der Bausteine in Sekunden */
export const LAST_STEP = 2.8, SECOND_STROKE = 0.6, STOPS_AT = 0.6;
/** Spitze in dBFS bei Lautstärke 0,7, `gain` 1 und ohne Ort. Ein Ort in der Mitte nimmt 3 dB weg. */
const peakAt = (dbfs: number) => 10 ** (dbfs / 20) / (0.7 * 0.7 * 1.4);

const eased = (x: number) => Math.sin((Math.PI / 2) * clamp01(x)) ** 2;
const soft = (x: Float32Array, rate: number, rise = RISE) => shape(x, rate, (s) => eased(s / rise));
/** Teile auf eigener Spur, gemeinsam geformt und weich verdichtet, danach oben gedämpft */
function layer(b: Brush, seconds: number, paint: (own: Brush) => void, level: (s: number) => number, drive: number, top: number): Float32Array {
  const out = new Float32Array(Math.round(seconds * b.r));
  paint({ ...b, add: (part, at, gain) => mix(out, b.r, part, at, gain) });
  for (let i = 0; i < out.length; i++) out[i] = Math.tanh(drive * out[i]!);
  // Zwei Filter hintereinander: Darüber bleibt fast nichts. Die Form kommt zuletzt, so bleiben Anstieg und Ende genau.
  return shape(filter(filter(filter(out, b.r, "high", 45), b.r, "low", top), b.r, "low", top), b.r, level);
}
/** Ton mit gleitender Höhe und unruhigem Verlauf */
function voice({ r, rng }: Brush, seconds: number, hz: (s: number) => number, rough: number): Float32Array {
  let phase = 0, drift = 0;
  return Float32Array.from({ length: Math.round(seconds * r) }, (_, i) => {
    drift += (rng() * 2 - 1 - drift) * 0.01; phase += (hz(i / r) * (1 + rough * drift)) / r;
    const p = 2 * Math.PI * phase;
    return Math.sin(p) + 0.8 * Math.sin(2 * p) + 0.6 * Math.sin(3 * p) + 0.45 * Math.sin(5 * p) + 0.3 * Math.sin(7 * p);
  });
}

/** Weiche Sohle auf Stein, `weight` 0 leicht bis 1 schwer */
function step(b: Brush, at: number, gain: number, weight: number): void {
  const { r, rng, add, pick } = b, low = 128 - 52 * weight;
  add(soft(thud(r, low * 1.5, low * pick(0.96, 1.04), 0.03 + 0.035 * weight), r), at, gain);
  add(soft(modes(r, [[low * 2.7, 0.5, 0.03], [low * 5.2, 0.3, 0.02]]), r), at, 0.7 * gain);
  add(puff(r, rng, 0.16, [260, 1500 - 500 * weight], RISE, 0.016 + 0.012 * weight), at, 0.6 * gain);
  add(puff(r, rng, 0.14, [400, 1700], RISE, 0.014), at + 0.07 + 0.05 * weight, 0.28 * gain);
}
function walk(b: Brush): void {
  for (let i = 0; i < 4; i++) { step(b, i * 0.55 + b.pick(0, 0.024), b.pick(0.34, 0.4), 0); step(b, i * 0.55 + b.pick(0.19, 0.215), b.pick(0.27, 0.33), 0.2); }
  step(b, LAST_STEP, 1, 1);
}

/** Kurzer rauer Zug aus vielen kleinen Haken */
function strike(b: Brush, at: number, gain: number): void {
  const { r, rng, pick } = b, seconds = 0.15;
  b.add(layer(b, seconds, (own) => {
    own.add(bandNoise(Math.round(seconds * r), r, rng, [600, 3200]), 0, 0.95);
    for (let s = 0; s < seconds; s += pick(0.0045, 0.0085)) own.add(modes(r, [[pick(680, 760), 0.7, 0.006], [pick(1220, 1400), 0.6, 0.004], [pick(2300, 2800), 0.45, 0.003]]), s, pick(0.5, 1.1));
    own.add(thud(r, 260, 170, 0.05), 0, 0.8);
  }, (s) => eased(s / RISE) * (0.75 + (0.25 * s) / seconds) * eased((seconds - s) / 0.03), 1.5, 3600), at, gain);
}
/** Flamme: `rise` Sekunden bis zur vollen Größe, danach flackert sie leise weiter */
function flame(b: Brush, at: number, seconds: number, rise: number, gain: number, rest: number): void {
  const { r, rng, pick } = b, n = Math.round(seconds * r), [a, c] = [pick(0, 6), pick(0, 6)];
  const level = (s: number) => eased(s / rise) * (rest + (1 - rest) * Math.exp(-Math.max(0, s - rise) / 0.2)) * (0.8 + 0.2 * Math.sin(53 * s + a + 2 * Math.sin(17 * s + c))) * eased((seconds - s) / 0.7);
  b.add(shape(bandNoise(n, r, rng, [55, 260]), r, level), at, 2.2 * gain); b.add(shape(bandNoise(n, r, rng, [260, 1100]), r, level), at, 0.8 * gain);
}

/** Leder: hält und gibt nach, viele Male, in der Mitte am schnellsten */
function leather(b: Brush, at: number, seconds: number, hz: number, gain: number): void {
  const { r, pick } = b;
  b.add(layer(b, seconds, (own) => {
    for (let s = 0; s < seconds;) { const x = s / seconds, f = hz * (1 + 0.3 * x) * pick(0.96, 1.05); own.add(modes(r, [[f, 0.7, 0.011], [f * 2.2, 0.4, 0.007], [f * 3.7, 0.2, 0.004]]), s, pick(0.55, 1)); s += (0.026 - 0.013 * Math.sin(Math.PI * x)) * pick(0.8, 1.2); }
    own.add(bandNoise(Math.round(seconds * r), r, b.rng, [300, 1300]), 0, 0.12);
  }, (s) => Math.sin(Math.PI * clamp01(s / seconds)) ** 1.2, 1, 3200), at, gain);
}

export const CELLAR_MOOD: BlockSet = {
  "keller-gang-zwei-a": hit("Stimmung im Kellerflügel 1, Fassung A", 3.4, peakAt(-20), walk),
  "keller-gang-zwei-b": hit("Stimmung im Kellerflügel 1, Fassung B", 5, peakAt(-20), (b) => {
    const { r, rng, add, pick } = b; walk(b);
    for (const [k, late] of [0.11, 0.2, 0.33, 0.47].entries()) add(puff(r, rng, 0.35, [120, 900 - 130 * k], RISE, 0.05), LAST_STEP + late, 0.42 / (1 + k * 0.6));
    add(puff(r, rng, 2, [140, 700], 0.09, 0.36), LAST_STEP + 0.03, 0.3);
    for (const s of [0.3, 0.52, 0.95, 1.4]) add(soft(drop(r, pick(420, 760), 0.03), r, 0.026), LAST_STEP + s, pick(0.1, 0.2));
  }),
  "keller-nah-a": hit("Stimmung im Kellerflügel 2, Fassung A", 0.8, peakAt(-9), (b) => {
    const { r, rng, pick } = b, n = Math.round(STOPS_AT * r);
    b.add(layer(b, STOPS_AT + 0.05, (own) => {
      own.add(thud(r, 116, 70, 0.3), 0, 0.95); own.add(voice(b, STOPS_AT + 0.05, () => 70, 0.05), 0, 0.3); own.add(voice(b, STOPS_AT + 0.05, () => 74.3, 0.05), 0, 0.26);
      own.add(modes(r, [[143, 0.8, 0.2], [231, 0.7, 0.14], [378, 0.8, 0.12], [610, 0.6, 0.09]]), 0, 0.9);
      own.add(squeal(r, rng, STOPS_AT + 0.05, (s) => 232 - 70 * s + 8 * Math.sin(31 * s), 0.9), 0.02, 0.5);
      own.add(shape(bandNoise(n, r, rng, [300, 1500]), r, (s) => 0.45 + 0.55 * Math.sin(2 * Math.PI * (21 * s + 9 * s * s)) ** 2), 0, 1.2);
      for (let s = 0.05; s < STOPS_AT; s += pick(0.014, 0.03)) own.add(modes(r, [[pick(300, 420), 0.7, 0.012], [pick(720, 960), 0.4, 0.007]]), s, pick(0.8, 1.6));
    }, (s) => eased(s / RISE) * (1 - 0.35 * (s / STOPS_AT)) * eased((STOPS_AT + 0.04 - s) / 0.04), 2, 2600), 0, 1);
  }),
  "keller-nah-b": hit("Stimmung im Kellerflügel 2, Fassung B", 1, peakAt(-9), (b) => {
    const { r, rng } = b, seconds = 0.8, n = Math.round(seconds * r), x = (s: number) => clamp01(s / seconds);
    b.add(layer(b, seconds, (own) => {
      own.add(thud(r, 104, 66, 0.16), 0, 0.9);
      // Drei Bänder, das obere wächst am stärksten: Es wird heller.
      own.add(shape(bandNoise(n, r, rng, [240, 620]), r, (s) => 1.5 - 0.6 * x(s)), 0, 1.5); own.add(shape(bandNoise(n, r, rng, [620, 1250]), r, (s) => 0.5 + x(s)), 0, 1.7);
      own.add(shape(bandNoise(n, r, rng, [1250, 2700]), r, (s) => 0.15 + x(s) ** 2), 0, 1.5);
      own.add(shape(voice(b, seconds, (s) => 61 + 34 * x(s) ** 2, 0.9), r, (s) => 0.7 + 0.3 * Math.sin(2 * Math.PI * 27 * s)), 0, 0.34);
    }, (s) => eased(s / RISE) * (0.72 * Math.exp(-s / 0.35) + x(s) ** 1.6) * eased((seconds - s) / 0.04), 1.8, 2800), 0, 1);
  }),
  "feuerstein-nah-a": hit("Stimmung im Kellerflügel 3, Fassung A", 2.6, peakAt(-9), (b) => {
    strike(b, 0, 0.62); strike(b, SECOND_STROKE, 0.72);
    b.add(soft(thud(b.r, 112, 58, 0.13), b.r, 0.045), SECOND_STROKE + 0.09, 0.95); flame(b, SECOND_STROKE + 0.07, 1.9, 0.07, 0.62, 0.09);
  }),
  "feuerstein-nah-b": hit("Stimmung im Kellerflügel 3, Fassung B", 3, peakAt(-9), (b) => {
    strike(b, 0, 1); flame(b, 0.1, 2.8, 0.55, 0.16, 0.45); leather(b, 1.35, 0.5, between(b.rng, 225, 245), 0.16);
  }),
  "leder-ruhig-a": hit("Stimmung im Kellerflügel 4, Fassung A", 0.7, peakAt(-24), (b) => leather(b, 0, 0.62, b.pick(205, 225), 1)),
  "leder-ruhig-b": hit("Stimmung im Kellerflügel 4, Fassung B", 1.2, peakAt(-24), (b) => {
    for (const s of [0, 0.1, 0.23]) b.add(shape(bandNoise(Math.round(0.16 * b.r), b.r, b.rng, [280, 1300]), b.r, (x) => Math.sin(Math.PI * clamp01(x / 0.16)) ** 1.5), s, b.pick(0.4, 0.7));
    leather(b, 0.5, 0.55, b.pick(215, 240), 1);
  }),
};
