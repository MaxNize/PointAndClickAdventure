// Klänge für stille Augenblicke: feiner Staub, der lange rieselt, ein Lied, das mitten im Ton abbricht, und ein Grollen, das abreißt.
// Noch in keinem Raum eingesetzt.
import { bandNoise, between, filter, mix, modes, puff, shape, swell, thud, type Rng, type Take } from "../dsp.ts";
import { hit, type Brush } from "./hits.ts";
import { bed, loop } from "./loops.ts";
import type { Block, BlockSet } from "./types.ts";

/** Ein Korn. Die meisten sind kaum zu hören, wenige stechen heraus, sonst klänge es nach Rauschen. */
const grain = (rate: number, rng: Rng) => {
  const loud = 0.08 + 0.92 * rng() ** 5;
  return puff(rate, rng, 0.008, [1900, between(rng, 3600, 9500)], 0.0002, between(rng, 0.0005, 0.0017)).map((v) => v * loud);
};
/** Metallischer Schimmer: ein einzelner heller Ton, unrein gestimmt und weich angesetzt, damit er nicht nach Glöckchen klingt */
const glint = (rate: number, rng: Rng) => {
  const hz = between(rng, 2700, 5200), ring = between(rng, 0.09, 0.26);
  return shape(modes(rate, [[hz, 0.6, ring], [hz * between(rng, 1.37, 1.46), 0.3, ring * 0.7]]), rate, (s) => Math.min(1, s / 0.03));
};
/** Körner je Sekunde und Länge der Schleife. Länger als die längste Szene (12 s), damit sich nichts wiederholt. */
const GRAINS = 380, DUST = 13;
/** Staub läuft in Adern: mal dichter, mal dünner */
const flow = (t: Take) => { const slow = swell(t.length, t.rate, 2, 0.1), quick = swell(t.length, t.rate, 7, 0.4); return (s: number) => 0.4 + 0.38 * slow(s) + 0.22 * quick(s); };
const dust = (about: string, glints: number): Block => loop(about, DUST, 0.012, (t, out) => {
  const thick = flow(t);
  mix(out, t.rate, shape(bandNoise(t.length, t.rate, t.rng, [1500, 6500], true), t.rate, thick), 0, 0.034, true);
  bed(t, out, [420, 1100], 0.018, 3, 0.5);
  for (let i = 0; i < DUST * GRAINS; i++) { const at = t.rng() * DUST; mix(out, t.rate, grain(t.rate, t.rng), at, thick(at), true); }
  for (let i = 0; i < glints; i++) mix(out, t.rate, glint(t.rate, t.rng), t.rng() * DUST, between(t.rng, 0.012, 0.04), true);
});
/** Ausklang zur Schleife: Er beginnt, wenn sie endet. Die Körner werden weniger, nicht nur leiser. */
const settle = (about: string, level: number, glints: number): Block => hit(about, 2.6, level, (b) => {
  const thin = (s: number) => Math.min(1, s / 0.12) * Math.max(0, 1 - s / 2.4) ** 2;
  b.add(shape(bandNoise(Math.round(2.4 * b.r), b.r, b.rng, [1500, 6500]), b.r, thin), 0, 0.025);
  for (let i = 0; i < 2.4 * GRAINS; i++) { const at = b.rng() * 2.4; if (b.rng() < thin(at)) b.add(grain(b.r, b.rng), at, 0.8); }
  for (let i = 0; i < glints; i++) b.add(glint(b.r, b.rng), 0.2 + 1.5 * (i + b.rng()) / glints, b.pick(0.012, 0.035));
}, 2);

/** Halbtöne über dem Grundton und Länge in Schlägen. Der letzte Ton will nach Hause und kommt nicht mehr dazu. */
export const TUNE: readonly (readonly [step: number, beats: number])[] = [
  [7, 2], [4, 1], [5, 2], [2, 1], [4, 1], [5, 1], [7, 1], [2, 3], [7, 2], [9, 1], [12, 2], [9, 1], [7, 1], [5, 1], [4, 1], [2, 3],
];
const BEAT = 0.7;
const STARTS = TUNE.map((_, i) => TUNE.slice(0, i).reduce((sum, [, beats]) => sum + beats * BEAT, 0));
/** Hier bricht das Lied ab (s): mitten im letzten Ton */
export const BREAKS_AT = STARTS.at(-1)! + 0.6;
const SONG_SECONDS = BREAKS_AT + 0.7;
/** Schneidet hart, aber ohne Knacken: in 14 ms ist alles weg. */
const cutAt = (at: number) => (s: number) => Math.min(1, Math.max(0, (at + 0.014 - s) / 0.014));

/** Zinke einer Spieldose: fast reiner Ton, heller Anriss */
function tine(b: Brush, at: number, hz: number, gain: number): void {
  b.add(modes(b.r, [[hz, 1, 0.6], [hz * 2.004, 0.14, 0.3], [hz * 6.24, 0.1, 0.03], [hz * 3.98, 0.04, 0.12]], 4.5), at, 0.3 * gain); b.add(puff(b.r, b.rng, 0.012, [2500, 7000], 0.0003, 0.0015), at, 0.05 * gain);
}
function musicBox(b: Brush): void {
  const all = new Float32Array(b.t.length), inner: Brush = { ...b, add: (part, at, gain) => mix(all, b.r, part, at + 0.05, gain) }, root = 698.46;
  TUNE.forEach(([step], i) => tine(inner, STARTS[i]! + b.pick(0, 0.014), root * 2 ** (step / 12), b.pick(0.8, 1)));
  // Begleitung: ein tiefer Ton je Takt, Grundton oder Quinte darunter
  [0, -5, 0, -5, 0, -7, 0, -5].forEach((step, bar) => { tine(inner, bar * 3 * BEAT + 0.01, (root / 2) * 2 ** (step / 12), 0.4); });
  // Das Werk läuft leise mit. Dass auch dieses Ticken aufhört, macht das Abbrechen hörbar.
  for (let s = 0; s < BREAKS_AT; s += BEAT / 4) inner.add(modes(b.r, [[b.pick(1700, 1900), 0.5, 0.004], [4100, 0.2, 0.002]]), s, 0.012);
  b.add(shape(all, b.r, cutAt(BREAKS_AT + 0.05)), 0, 1);
}
/** Wie aus der Ferne gesummt: nur weiche Töne, die ineinander gleiten, keine Stimme. Derselbe Weg wie bei `lied-fern`. */
function hummed(b: Brush): void {
  const { r } = b, dry = new Float32Array(b.t.length), root = 220;
  let phase = 0, step = TUNE[0]![0], wave = 0;
  for (let i = 0, k = 0; i < dry.length; i++) {
    const s = i / r; while (k + 1 < TUNE.length && s >= STARTS[k + 1]!) k++;
    const [aim, beats] = TUNE[k]!, on = s - STARTS[k]!, left = beats * BEAT - on;
    step += (aim - step) * (1 - Math.exp(-1 / (0.028 * r)));
    // Der Atem schwankt langsam, das Beben kommt erst, wenn ein Ton steht.
    wave += (5.1 * (1 + 0.06 * Math.sin(1.7 * s))) / r;
    phase += (root * 2 ** ((step + 0.16 * Math.min(1, Math.max(0, on - 0.35) / 0.5) * Math.sin(2 * Math.PI * wave)) / 12)) / r;
    const p = 2 * Math.PI * phase, level = Math.min(1, 0.3 + on / 0.12, s / 0.09) * Math.min(1, 0.3 + left / 0.16) * (0.86 + 0.14 * Math.sin(0.9 * s + 1));
    dry[i] = level * (Math.sin(p) + 0.24 * Math.sin(2 * p) + 0.09 * Math.sin(3 * p) + 0.03 * Math.sin(4 * p));
  }
  shape(dry, r, cutAt(BREAKS_AT));
  for (const [late, gain] of [[0, 1], [0.13, 0.22], [0.29, 0.1]] as const) b.add(dry, late, gain);
}

/** So lange wächst das Grollen, dann ist es weg (s). */
export const GROWS = 2.5;
function rumble(b: Brush): void {
  const { r, rng, pick } = b, n = b.t.length, out = new Float32Array(n), rise = (power: number) => (s: number) => Math.min(1, s / 0.15) * (0.05 + 0.95 * (s / GROWS) ** power);
  // Unruhe: Die Lautstärke wandert zufällig, sonst wäre es ein Motor.
  let to = 0.8, now = 0.8; const restless = Float32Array.from({ length: n }, (_, i) => { if (i % 5000 === 0) to = pick(0.45, 1.15); return (now += (to - now) * 0.0006); });
  for (const [band, gain, power] of [[[30, 85], 1.5, 1.5], [[85, 240], 1.25, 1.9], [[240, 720], 0.55, 2.6]] as const) mix(out, r, shape(bandNoise(n, r, rng, band), r, rise(power)), 0, gain);
  for (let i = 0; i < n; i++) out[i] = out[i]! * restless[i]!;
  // Stein bricht darin, immer dichter
  for (let i = 0; i < 26; i++) { const at = GROWS * (1 - rng() ** 1.7), hz = pick(70, 150); mix(out, r, thud(r, hz * 1.6, hz, 0.05), at, 0.6 * rise(1.6)(at) * pick(0.4, 1)); mix(out, r, puff(r, rng, 0.12, [200, 1300], 0.002, 0.02), at, 0.5 * rise(2)(at)); }
  b.add(filter(out.map((v) => Math.tanh(1.5 * v)), r, "high", 26), 0, 1);
}

export const FADING: BlockSet = {
  "staub-rieselt-a": dust("Feiner Staub rieselt, trocken wie Sand", 0),
  "staub-rieselt-b": dust("Feiner Staub rieselt, darin ein kaum hörbarer Schimmer von Metall", 34),
  "staub-setzt-sich-a": settle("Der Staub kommt zur Ruhe: immer weniger Körner, trocken", 0.13, 0),
  "staub-setzt-sich-b": settle("Der Staub kommt zur Ruhe: immer weniger Körner, ein letzter Schimmer", 0.13, 6),
  "lied-bricht-ab-a": hit("Ein ruhiges Lied, wie von fern gesummt, nur die Töne. Es bricht mitten im Ton ab", SONG_SECONDS, 0.16, hummed),
  "lied-bricht-ab-b": hit("Ein ruhiges Lied aus einer Spieldose. Es bricht mitten im Ton ab", SONG_SECONDS, 0.16, musicBox),
  "grollen-reisst-ab": hit("Tiefes Grollen wächst und reißt hart ab", GROWS, 0.8, rumble),
};
