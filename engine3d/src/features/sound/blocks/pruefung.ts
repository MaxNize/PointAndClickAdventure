// Klänge des Prüfungssaals: Gefäße im Regal, Pendeluhr, Klärwasser und Bindeleim, Köpfe aus Kupfer und Zinn.
// Kupfer schwingt lange und warm. Zinn ist stumpf und knirscht, wenn man es drückt („Zinngeschrei“).
import { between, metal, modes, puff, thud, mix, type Rng } from "../dsp.ts";
import { clack, click, creak, hit, type Brush } from "./hits.ts";
import { wide } from "./journey.ts";
import { bed, crackle, drop, loop, scatter } from "./loops.ts";
import type { BlockSet } from "./types.ts";

/** So lange braucht der Kopf, bis er auf dem Hals aufsitzt (s), und bis er einmal wackelt. Aus der Feder in pruefungstisch.json. */
export const SEAT_AT = 0.115, WOBBLE = 0.21;
/** Bis hier hat das Klärwasser den Kopf gelöst. Dann erst klingt er in der Hand. */
export const LOOSE_AT = 0.42;
/** Ab hier hält der Leim. */
export const HOLDS_AT = 1.05;

type Metal = (b: Brush, at: number, gain: number) => void;
const copper: Metal = ({ r, rng, add, pick }, at, gain) => {
  const hz = pick(735, 760);
  add(modes(r, [[hz, 0.8, 0.42], [hz * 1.503, 0.42, 0.3], [hz * 2.71, 0.3, 0.17], [hz * 4.13, 0.14, 0.08], [hz * 5.9, 0.07, 0.04]]), at, gain);
  add(thud(r, 320, 190, 0.012), at, 0.4 * gain); add(puff(r, rng, 0.02, [2200, 8000], 0.0004, 0.002), at, 0.25 * gain);
};
const tin: Metal = ({ r, rng, add, pick }, at, gain) => {
  add(metal(r, rng, pick(1080, 1180), 0.028, 5), at, 0.6 * gain); add(thud(r, 420, 250, 0.016), at, 0.8 * gain);
  for (let i = 0; i < 9; i++) add(puff(r, rng, 0.012, [2600, pick(5000, 9000)], 0.0003, 0.0016), at + 0.03 + i * pick(0.007, 0.014), pick(0.1, 0.32) * gain);
};
/** Der Kopf fällt auf den Hals und wackelt aus */
const seats = (part: Metal) => (b: Brush) => [1, 0.4, 0.2, 0.09].forEach((gain, i) => part(b, SEAT_AT + i * WOBBLE, gain));
/** Metall in der Hand, danach in der Tasche */
const taken = (part: Metal, second: number) => (b: Brush) => {
  part(b, LOOSE_AT + 0.05, 0.8); part(b, LOOSE_AT + 0.05 + second, 0.25);
  b.add(puff(b.r, b.rng, 0.3, [400, 2600], 0.05, 0.06), LOOSE_AT + 0.3, 0.3);
};
const whole = (at: number) => (b: Brush) => { copper(b, at, 0.9); b.add(modes(b.r, [[372, 0.6, 0.5], [559, 0.3, 0.36]]), at, 0.7); };
const glass = ({ r, add }: Brush, at: number, gain: number, hz: number, ring: number) => add(modes(r, [[hz, 0.7, ring], [hz * 1.72, 0.45, ring * 0.7], [hz * 2.81, 0.25, ring * 0.4], [hz * 4.1, 0.1, ring * 0.2]]), at, gain);
const tinkle = (rate: number) => (rng: Rng) => { const hz = between(rng, 2700, 5600); return modes(rate, [[hz, 0.7, between(rng, 0.006, 0.022)], [hz * 1.71, 0.3, 0.007]]); };

export const EXAM: BlockSet = {
  "raumton-gewoelbe": wide("Hoher Saal: viel Luft über den Köpfen", 21, 0.011, (t, out, right) => {
    bed(t, out, [38, 190], 1, 1, 0.4, right * 0.25); bed(t, out, [300, 900], 0.08, 2, 0.7, 0.4 - right * 0.2); bed(t, out, [1400, 3600], 0.025, 3, 0.7, right * 0.3);
  }),
  "gefaesse-perlen": loop("Gefäße im Regal: feine Perlen steigen auf", 13, 0.01, (t, out) => {
    bed(t, out, [260, 800], 0.05, 5, 0.6);
    scatter(t, out, 240, (rng) => drop(t.rate, between(rng, 750, 2300), between(rng, 0.004, 0.012)), [0.05, 0.4]);
    // Ab und zu ein kleiner Schwall Blasen
    for (const [at, count, hz] of [[1.6, 5, 830], [8.9, 8, 560]] as const) for (let i = 0; i < count; i++) mix(out, t.rate, drop(t.rate, hz * between(t.rng, 0.85, 1.3), 0.011), at + i * between(t.rng, 0.05, 0.11), between(t.rng, 0.12, 0.3), true);
  }),
  "gefaesse-knistern": loop("Gefäße im Regal: Glas knistert leise in der Wärme", 11, 0.007, (t, out) => {
    bed(t, out, [500, 1700], 0.035, 3, 0.7); scatter(t, out, 54, tinkle(t.rate), [0.06, 0.45]); scatter(t, out, 90, crackle(t), [0.05, 0.5]);
  }),
  "pendel-hin": hit("Lange Pendeluhr, hin: Holz und Messing, weich", 0.6, 0.07, (b) => { b.add(thud(b.r, 150, 92, 0.03), 0, 0.7); b.add(modes(b.r, [[b.pick(388, 396), 0.55, 0.06], [b.pick(640, 655), 0.3, 0.035]]), 0, 0.6); click(b, 0.012, 0.16, 1150, 0.008); }, 2),
  "pendel-her": hit("Lange Pendeluhr, her: etwas tiefer", 0.6, 0.065, (b) => { b.add(thud(b.r, 135, 82, 0.034), 0, 0.7); b.add(modes(b.r, [[b.pick(326, 334), 0.55, 0.065], [b.pick(545, 560), 0.3, 0.04]]), 0, 0.6); click(b, 0.014, 0.13, 960, 0.008); }, 2),

  // Füllen dauert wie in world3d/pruefungssaal/effekte.json. Je höher der Spiegel, desto kürzer die Luft darüber: Der Ton steigt.
  "klaerwasser-fuellt": hit("Ein Glas füllt sich von selbst: Wasser perlt, der Ton steigt, am Ende singt das Glas", 3.4, 0.15, (b) => {
    for (let i = 0; i < 46; i++) { const x = (i + b.rng()) / 46; b.add(drop(b.r, 420 * 3.4 ** x * b.pick(0.88, 1.14), b.pick(0.008, 0.024)), 0.1 + 2 * x, b.pick(0.1, 0.34) * Math.sin(Math.PI * Math.min(1, x + 0.12))); }
    b.add(puff(b.r, b.rng, 2.1, [800, 3800], 0.5, 0.6), 0.1, 0.12);
    for (const [at, gain, hz] of [[1.5, 0.12, 1520], [1.85, 0.2, 2030], [2.2, 0.34, 2280]] as const) glass(b, at, gain, hz, 0.34);
  }),
  "bindeleim-fuellt": hit("Dicker Leim quillt im Glas hoch, der Spatel stößt an, ein warmer Ton bleibt", 4, 0.15, (b) => {
    for (let i = 0; i < 15; i++) { const x = (i + b.rng()) / 15; b.add(drop(b.r, 105 * 2.5 ** x * b.pick(0.9, 1.12), b.pick(0.04, 0.085)), 0.1 + 2.7 * x, b.pick(0.26, 0.55) * Math.sin(Math.PI * Math.min(1, x + 0.15))); }
    b.add(puff(b.r, b.rng, 2.6, [220, 1100], 0.7, 0.8), 0.1, 0.14); glass(b, 1.7, 0.16, 1260, 0.06);
    for (const [at, gain, hz] of [[2.4, 0.16, 760], [2.8, 0.3, 1140]] as const) glass(b, at, gain, hz, 0.36);
  }),

  "klaerwasser-nehmen": hit("Dünnes Glas, der Stopfen klingt, dünnes Wasser schwappt hell", 1.7, 0.17, (b) => {
    b.add(puff(b.r, b.rng, 0.25, [900, 3600], 0.05, 0.04), 0, 0.14); glass(b, 0.12, 0.5, 2280, 0.16); glass(b, 0.46, 0.24, 2510, 0.12);
    b.add(puff(b.r, b.rng, 0.6, [700, 3600], 0.09, 0.09), 0.2, 0.2);
    for (let i = 0; i < 16; i++) b.add(drop(b.r, b.pick(620, 1700), b.pick(0.007, 0.02)), 0.22 + 0.95 * b.rng() ** 1.3, b.pick(0.08, 0.32));
  }, 2),
  "bindeleim-nehmen": hit("Dickes Glas, der Spatel schlägt an, der Leim zieht träge nach", 1.7, 0.17, (b) => {
    b.add(puff(b.r, b.rng, 0.25, [500, 2200], 0.05, 0.05), 0, 0.2); glass(b, 0.12, 0.42, 1260, 0.06); b.add(thud(b.r, 210, 130, 0.025), 0.12, 0.5); glass(b, 0.55, 0.26, 1640, 0.05);
    for (let i = 0; i < 6; i++) b.add(drop(b.r, b.pick(130, 300), b.pick(0.035, 0.07)), 0.3 + i * b.pick(0.14, 0.19), b.pick(0.25, 0.5));
    b.add(puff(b.r, b.rng, 0.7, [180, 800], 0.2, 0.12), 0.35, 0.3);
  }, 2),
  "klaerwasser-trennt": hit("Klärwasser frisst sich in die Naht, zischt fein, dann springt sie auf", 1.4, 0.18, (b) => {
    for (let i = 0; i < 7; i++) b.add(drop(b.r, b.pick(700, 1500), b.pick(0.008, 0.016)), 0.02 + i * 0.03, b.pick(0.15, 0.35));
    b.add(puff(b.r, b.rng, 1.2, [3000, 11000], 0.16, 0.2), 0.08, 0.26);
    for (let i = 0; i < 16; i++) b.add(puff(b.r, b.rng, 0.012, [2000, 9000], 0.0003, 0.0015), b.pick(0.12, LOOSE_AT), b.pick(0.1, 0.35));
    click(b, LOOSE_AT, 0.8, 1450, 0.007); b.add(thud(b.r, 330, 170, 0.016), LOOSE_AT, 0.7);
  }, 2),
  "kopf-setzt-kupfer": hit("Kopf aus Kupfer sitzt auf: warm, klingt nach, wackelt aus", 2.4, 0.19, seats(copper), 2),
  "kopf-setzt-zinn": hit("Kopf aus Zinn sitzt auf: stumpf, kurz, knirscht", 1.1, 0.19, seats(tin), 2),
  "kupfer-nehmen": hit("Kupfer in der Hand: warmer, langer Ton, dann Stoff", 2.8, 0.15, taken(copper, 0.26), 2),
  "zinn-nehmen": hit("Zinn in der Hand: stumpf und knirschend, dann Stoff", 1.2, 0.15, taken(tin, 0.14), 2),
  "leim-klebt": hit("Bindeleim: Er wird breit gedrückt, zieht an und hält", 1.6, 0.14, (b) => {
    b.add(puff(b.r, b.rng, 0.4, [220, 1100], 0.1, 0.07), 0, 0.5);
    for (let i = 0; i < 9; i++) b.add(drop(b.r, b.pick(170, 420), b.pick(0.012, 0.03)), 0.08 + i * b.pick(0.035, 0.05), b.pick(0.15, 0.4));
    creak(b, 0.55, 0.95, 360, 0.14, (x) => 0.016 + 0.03 * x); clack(b, HOLDS_AT, 0.35, 420, 0.02);
  }),
  "kupferstueck": hit("Die ganze Figur aus Kupfer: ein ruhiger, voller Ton", 3.2, 0.17, whole(0.35)),
  "kupferstueck-haelt": hit("Die ganze Figur aus Kupfer klingt, sobald der Leim hält", 4, 0.17, whole(HOLDS_AT + 0.12)),
};
