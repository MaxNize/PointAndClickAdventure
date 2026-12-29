// Klänge der zweiten Woche im Lehrsaal: Honors Blei am Vorführtisch (K1-R02) und das Projekt am Kessel (K1-R03).
// Blei und Zinn fallen im selben Takt, das eine tot, das andere blank. Am Kessel gehört die Tiefe den Blasen: Sie sind der Hinweis,
// wann gerührt wird. Schaum und Feuer bleiben darüber. Wann etwas erklingt, steht in world3d/lehrsaal/sounds.json.
import { bandNoise, between, clamp01, metal, modes, puff, shape, thud, type Rng } from "../dsp.ts";
import { hit, type Brush } from "./hits.ts";
import { bed, crackle, drop, loop, scatter } from "./loops.ts";
import { STONE } from "./magazin.ts";
import type { BlockSet } from "./types.ts";

/** Hier fällt das Metall in die Schale und wippt nach (s). Gilt für Blei und für Zinn. */
export const FALLS_AT = 0.8, ROCKS_AT = 1.16;
/** Bis hier trübt sich das Klärwasser, danach rieseln die Eisenspäne auf den Boden der Schale (s). */
export const GRAINS_AT = 0.95;
/** Unter dieser Grenze (Hz) klingt am Kessel nur, was den Takt schlägt. */
export const BUBBLE_TOP = 700;

/** Ein Korn Eisen auf Metall */
const grain = ({ r, rng, add, pick }: Brush, at: number, gain: number) => add(metal(r, rng, pick(2600, 4300), pick(0.006, 0.014), 4), at, gain);
export const air = ({ r, rng, add }: Brush, at: number, seconds: number, band: [number, number], gain: number, level: (x: number) => number) =>
  add(shape(bandNoise(Math.round(seconds * r), r, rng, band), r, (s) => level(clamp01(s / seconds))), at, gain);
const foam = (rate: number) => (rng: Rng) => puff(rate, rng, 0.02, [2600, between(rng, 5000, 11000)], 0.0004, between(rng, 0.001, 0.004));

export const WEEK2: BlockSet = {
  "klaerwasser-truebt": hit("Klärwasser auf Blei: Es zischt und wird trüb, dann rieselt etwas auf den Boden der Schale", 2, 0.13, (b) => {
    for (let i = 0; i < 12; i++) b.add(drop(b.r, b.pick(620, 1700), b.pick(0.007, 0.018)), 0.32 * b.rng(), b.pick(0.12, 0.35));
    air(b, 0.08, 1.2, [2600, 9500], 0.42, (x) => Math.min(1, x / 0.18) * (1 - x) ** 1.6);
    for (let i = 0; i < 22; i++) grain(b, GRAINS_AT + 0.7 * (i / 22) ** 1.3 + b.pick(0, 0.02), b.pick(0.16, 0.42) * (1 - i / 30));
  }, 2),
  "spaene-nehmen": hit("Eisenspäne aus der Schale gefischt: Sie scharren und rieseln auf Papier", 1.3, 0.11, (b) => {
    for (let i = 0; i < 26; i++) grain(b, 0.5 * b.rng(), b.pick(0.1, 0.35));
    air(b, 0, 0.5, [1800, 6000], 0.22, (x) => Math.sin(Math.PI * x));
    for (let i = 0; i < 18; i++) b.add(puff(b.r, b.rng, 0.02, [900, b.pick(2600, 5200)], 0.0005, 0.003), 0.66 + 0.4 * (i / 18) ** 1.4, b.pick(0.2, 0.5));
  }),
  "blei-klumpt": hit("Bindeleim auf schmutzigem Blei: Es schmatzt, zieht an und fällt als toter Klumpen in die Schale", 1.6, 0.2, (b) => {
    for (let i = 0; i < 7; i++) b.add(drop(b.r, b.pick(130, 300), b.pick(0.03, 0.06)), 0.02 + i * b.pick(0.07, 0.1), b.pick(0.18, 0.36));
    air(b, 0, 0.7, [220, 1000], 0.24, (x) => Math.sin(Math.PI * x));
    for (const [at, gain] of [[FALLS_AT, 1], [ROCKS_AT, 0.32]] as const) { b.add(thud(b.r, 165, b.pick(72, 82), 0.032), at, gain); b.add(puff(b.r, b.rng, 0.05, [200, 900], 0.0008, 0.009), at, 0.5 * gain); }
  }, 3),
  "zinn-blank": hit("Die Kruste springt ab, blankes Zinn fällt in die Schale und klingt", 3.4, 0.15, (b) => {
    air(b, 0, 0.75, [2400, 9000], 0.24, (x) => Math.min(1, x / 0.1) * (1 - x) ** 1.3);
    for (let i = 0; i < 12; i++) b.add(puff(b.r, b.rng, 0.014, [2200, b.pick(5000, 9000)], 0.0003, 0.002), b.pick(0.2, 0.74), b.pick(0.12, 0.35));
    for (const [at, gain] of [[FALLS_AT, 1], [ROCKS_AT, 0.32]] as const) {
      b.add(modes(b.r, [[1396, 0.7, 0.55], [2094, 0.4, 0.38], [3730, 0.22, 0.18], [5480, 0.1, 0.09]], 2.2), at, gain); b.add(thud(b.r, 420, 240, 0.014), at, 0.4 * gain);
    }
  }),

  "kessel-blubb": hit("Eine große Blase im Kessel: Sie wölbt sich, platzt, der Sud fällt zurück", 0.75, 0.3, (b) => {
    const hz = b.pick(98, 112);
    b.add(drop(b.r, hz, 0.075), 0, 1); b.add(drop(b.r, hz * 2.6, 0.034), 0.012, 0.5);
    b.add(puff(b.r, b.rng, 0.12, [180, 650], 0.004, 0.02), 0.035, 0.45);
    for (let i = 0; i < 3; i++) b.add(drop(b.r, b.pick(260, 420), 0.014), b.pick(0.1, 0.22), b.pick(0.08, 0.18));
  }, 4),
  // Zum Mitzählen: immer gleich hoch, kurz und ohne Nachtropfen. Die Töne ab 300 Hz tragen den Schlag auch auf kleinen Lautsprechern.
  "kessel-schlag": hit("Die Blase, zu der Vita rührt: ein satter, kurzer Schlag, danach sofort Ruhe", 0.32, 0.42, (b) => {
    b.add(drop(b.r, 150, 0.036), 0, 1); b.add(drop(b.r, 330, 0.03), 0, 0.85); b.add(drop(b.r, 495, 0.02), 0.004, 0.4);
    b.add(thud(b.r, 420, 190, 0.016), 0, 0.7); b.add(puff(b.r, b.rng, 0.06, [250, 900], 0.0008, 0.012), 0, 0.5);
  }, 2),
  "kessel-siedet": loop("Kessel zwischen den Blasen: Dampf und feines Sieden, kein Schlag", 11, 0.016, (t, out) => {
    bed(t, out, [900, 3000], 0.5, 3, 0.35); bed(t, out, [70, 190], 0.35, 2, 0.3);
    scatter(t, out, 260, (rng) => drop(t.rate, between(rng, 800, 1700), between(rng, 0.004, 0.009)), [0.06, 0.3]);
  }),
  "schaum-steigt": hit("Der Sud schäumt über: Es rauscht hoch und zischt auf dem heißen Eisen", 2.1, 0.15, (b) => {
    air(b, 0, 1.05, [1800, 7000], 0.6, (x) => x ** 1.8);
    for (const at of [0.9, 1.08, 1.3]) b.add(puff(b.r, b.rng, 0.7, [2600, 11000], 0.02, b.pick(0.09, 0.16)), at, b.pick(0.4, 0.75));
  }, 3),
  "schaum-knistert": loop("Schaum steht im Kessel und zerplatzt in tausend kleinen Blasen", 7, 0.012, (t, out) => {
    bed(t, out, [2800, 9000], 0.25, 3, 0.4); scatter(t, out, 520, foam(t.rate), [0.2, 1]); scatter(t, out, 24, crackle(t), [0.3, 1]);
  }),
  "leuchtstein-fertig": hit("Der fertige Leuchtstein steigt aus dem Sud: ein paar Tropfen, dann steht sein Ton", 4.6, 0.11, (b) => {
    for (let i = 0; i < 9; i++) b.add(drop(b.r, b.pick(420, 1100), b.pick(0.01, 0.024)), 0.5 * b.rng() ** 1.3, b.pick(0.12, 0.34));
    // Dieselben Töne wie später im Magazin, von unten nach oben
    for (const [i, hz] of [...STONE.grund, ...STONE.mitte, ...STONE.hell].entries()) b.add(shape(modes(b.r, [[hz, 1, 1.9 - i * 0.22]], 4), b.r, (s) => Math.sin((Math.PI / 2) * Math.min(1, s / 0.18)) ** 2), 0.3 + i * 0.09, 0.5 / (1 + i * 0.55));
  }),
};
