// Klänge der Spiele am Kessel: Holz und Zinn im dicken Sud, Schaum in der Glut, das Feuer darunter. Was man in den Sud gibt, steht in
// brauen.ts. Der Schlag zum Mitzählen bleibt `kessel-schlag` (woche2.ts): Ein Zug mit dem Holz ist vorbei, bevor der nächste kommt.
import { between, clamp01, mix, modes, puff, thud, type Rng, type Take } from "../dsp.ts";
import { hit, type Brush } from "./hits.ts";
import { bed, crackle, drop, loop, scatter } from "./loops.ts";
import { air } from "./woche2.ts";
import type { BlockSet } from "./types.ts";

/** So lange zieht das Holz bei einem Treffer im Takt durch den Sud (s) */
export const STROKE = 0.75;
/** Eine Runde mit dem Löffel in den Schleifen, ruhig und zu schnell (s) */
export const TURN = { calm: 1.6, fast: 0.7 } as const;
/** Löffeltausch: Hier taucht das Zinn ein (s). Das Holz ist bei 0,35 s heraus. */
export const TIN_IN = 0.55;

/** Eine Blase im Sud. Große klingen tief und lange, kleine hell und kurz. Wenige laute, viele leise. */
export const bubble = (rate: number, rng: Rng, [low, high]: readonly [number, number]): Float32Array => {
  const hz = low * (high / low) ** rng(), loud = 0.25 + 0.75 * rng() ** 2, x = drop(rate, hz, Math.min(0.045, Math.max(0.004, 7 / hz)));
  return x.map((v) => v * loud);
};
/** Bewegter Sud: `count` Blasen ab `from`, dicht, wo `level(0…1)` hoch ist */
export function gurgle(b: Brush, from: number, seconds: number, count: number, band: readonly [number, number], gain: number, level: (x: number) => number): void {
  for (let i = 0; i < count; i++) { const x = b.rng(); b.add(bubble(b.r, b.rng, band), from + x * seconds, gain * level(x)); }
}
/** Erst schnell stärker, dann lange aus: So klingt etwas, das durch zähen Sud gezogen wird. */
const drag = (peak: number) => (x: number) => Math.sin(Math.PI * clamp01(x) ** (Math.log(0.5) / Math.log(peak))) ** 1.6;

/** Holz auf dickes Eisen, das voll Sud steht: Das Eisen kommt kaum zum Klingen. */
function knock(b: Brush, at: number, gain: number): void {
  const wood = b.pick(330, 390);
  b.add(thud(b.r, 210, 104, 0.034), at, gain); b.add(modes(b.r, [[wood, 0.5, 0.022], [wood * 2.35, 0.28, 0.012], [wood * 4.3, 0.12, 0.006]]), at, gain * 0.8);
  b.add(modes(b.r, [[518, 0.3, 0.05], [1190, 0.14, 0.03]]), at + 0.001, gain * 0.32); b.add(puff(b.r, b.rng, 0.03, [500, 2600], 0.0005, 0.004), at, gain * 0.3);
}
/** Zinn auf Eisen: hell, aber der Sud hält es fest */
function tinKnock(b: Brush, at: number, gain: number): void {
  const hz = b.pick(1240, 1330);
  b.add(modes(b.r, [[hz, 0.5, 0.06], [hz * 1.52, 0.4, 0.048], [hz * 2.41, 0.3, 0.03], [hz * 3.72, 0.16, 0.016]]), at, gain * 0.6);
  b.add(modes(b.r, [[518, 0.5, 0.06], [1190, 0.2, 0.035]]), at, gain * 0.45); b.add(thud(b.r, 240, 130, 0.02), at, gain * 0.5);
  b.add(puff(b.r, b.rng, 0.02, [2500, 8000], 0.0003, 0.0025), at, gain * 0.3);
}
/** Der Löffel bricht durch die Haut des Suds. `deep`: Tonhöhe der Luft, die er mitnimmt (Hz) */
function dip(b: Brush, at: number, gain: number, deep: number): void {
  b.add(puff(b.r, b.rng, 0.16, [260, 1500], 0.006, 0.03), at, gain * 0.7); b.add(drop(b.r, deep, 0.04), at + 0.03, gain * 0.8); b.add(drop(b.r, deep * 1.9, 0.02), at + 0.075, gain * 0.35);
  gurgle(b, at + 0.04, 0.3, 12, [320, 1100], gain * 0.3, (x) => 1 - x);
}
/** Er kommt heraus: Der Sud zieht nach und tropft ab. */
function lift(b: Brush, at: number, gain: number, drips: number): void {
  air(b, at, 0.32, [300, 1700], gain * 0.8, drag(0.65)); gurgle(b, at, 0.32, 16, [260, 950], gain * 0.35, (x) => x);
  for (let i = 0, s = at + 0.38; i < drips; i++, s += b.pick(0.09, 0.15) * (1 + 0.35 * i)) { b.add(drop(b.r, b.pick(420, 680), 0.014), s, gain * 0.4 * 0.75 ** i); b.add(puff(b.r, b.rng, 0.02, [900, 3200], 0.0005, 0.003), s, gain * 0.14 * 0.75 ** i); }
}
/** Tropfen in der Glut: ein Zischen, das am Ende spuckt */
function sizzle(b: Brush, at: number, gain: number, decay: number): void {
  b.add(puff(b.r, b.rng, decay * 6, [1500, 8500], 0.014, decay), at, gain * 0.8); b.add(puff(b.r, b.rng, decay * 5, [350, 1300], 0.02, decay * 0.7), at, gain * 0.55);
  for (let i = 0; i < 14; i++) b.add(puff(b.r, b.rng, 0.02, [900, b.pick(3000, 8000)], 0.0004, b.pick(0.001, 0.004)), at + decay * b.pick(0.4, 3.6), gain * b.pick(0.15, 0.6));
}
/** Flackern des Feuers: unruhig, aber ohne festen Takt */
const flicker = (s: number) => 0.72 + 0.17 * Math.sin(2 * Math.PI * 7.3 * s) + 0.11 * Math.sin(2 * Math.PI * 11.9 * s + 1);

/** Eine Blase in einer Schleife, um `at` herum */
const trail = (t: Take, out: Float32Array, at: number, band: readonly [number, number], [low, high]: readonly [number, number]) => mix(out, t.rate, bubble(t.rate, t.rng, band), at, between(t.rng, low, high), true);

export const KETTLE: BlockSet = {
  "holz-zieht-a": hit("Holz zieht einmal durch dicken Sud: weich, mit Blasen in der Spur", STROKE, 0.2, (b) => {
    const rise = b.pick(0.32, 0.4);
    air(b, 0, STROKE - 0.03, [240, 780], 0.42, drag(rise)); air(b, 0.03, STROKE - 0.1, [700, 1900], 0.12, drag(rise + 0.08));
    gurgle(b, 0.05, 0.58, 62, [230, 1000], 0.4, drag(0.42));
  }, 3),
  "holz-stoesst-an": hit("Holz stößt im Sud an den Kessel: kurz und dumpf", 0.4, 0.26, (b) => { knock(b, 0, 1); gurgle(b, 0.03, 0.2, 7, [260, 700], 0.18, (x) => 1 - x); }, 3),
  "holz-ruehrt-langsam": loop("Holz rührt ruhig im Kreis, 1,6 s je Runde", 4 * TURN.calm, 0.03, (t, out) => {
    bed(t, out, [220, 820], 0.42, 4, 0.82); bed(t, out, [800, 1900], 0.07, 4, 0.9, 0.1);
    for (let i = 0; i < 4; i++) for (let k = 0; k < 46; k++) trail(t, out, (i + 0.5 + between(t.rng, -0.26, 0.26)) * TURN.calm, [230, 900], [0.12, 0.42]);
  }),
  "holz-ruehrt-schnell": loop("Holz rührt viel zu schnell, 0,7 s je Runde: Es schwappt und klatscht", 9 * TURN.fast, 0.052, (t, out) => {
    bed(t, out, [300, 1300], 0.48, 9, 0.68); bed(t, out, [1300, 3600], 0.15, 9, 0.8, 0.1);
    for (let i = 0; i < 9; i++) for (let k = 0; k < 34; k++) trail(t, out, (i + 0.5 + between(t.rng, -0.22, 0.22)) * TURN.fast, [300, 1500], [0.2, 0.6]);
  }),
  "sud-schwappt": hit("Der Löffel hält an, der Sud schwappt noch einmal gegen den Kessel und beruhigt sich", 1.2, 0.16, (b) => {
    for (const [at, gain] of [[0, 1], [0.42, 0.5], [0.8, 0.2]] as const) { air(b, at, 0.36, [220, 900], gain * 0.5, drag(0.38)); gurgle(b, at + 0.03, 0.31, 26, [220, 800], gain * 0.42, drag(0.4)); }
  }, 2),
  "zinn-schlaegt-an": hit("Zinn schlägt im Sud an den Kessel: heller als Holz, sofort gedämpft", 0.5, 0.2, (b) => { tinKnock(b, 0, 1); if (b.rng() < 0.6) tinKnock(b, b.pick(0.05, 0.08), 0.22); }, 3),
  "loeffel-taucht-ein": hit("Ein Löffel taucht in den dicken Sud", 0.6, 0.15, (b) => dip(b, 0, 1, b.pick(210, 250)), 2),
  "loeffel-kommt-heraus": hit("Ein Löffel kommt aus dem Sud und tropft ab", 1.3, 0.13, (b) => lift(b, 0, 1, 4), 2),
  "loeffel-tausch": hit("Löffeltausch: Das Holz kommt heraus und liegt weg, das Zinn taucht ein und stößt hell an", 1.4, 0.17, (b) => {
    lift(b, 0, 0.8, 1); b.add(thud(b.r, 260, 150, 0.018), 0.44, 0.3); b.add(modes(b.r, [[640, 0.4, 0.016], [1510, 0.2, 0.009]]), 0.44, 0.3);
    dip(b, TIN_IN, 1, 265); tinKnock(b, TIN_IN + 0.3, 0.75);
  }),
  "schaum-laeuft-ueber": hit("Der Schaum quillt über den Rand, läuft in die Glut und zischt", 2.4, 0.26, (b) => {
    air(b, 0, 0.7, [260, 1500], 0.5, (x) => x * (1 - x) ** 0.5 * 2); gurgle(b, 0, 0.8, 60, [260, 1300], 0.26, (x) => 0.3 + x * (1 - x) * 2.8);
    for (const [at, gain, decay] of [[0.42, 0.7, 0.16], [0.62, 1, 0.24], [1, 0.7, 0.2], [1.36, 0.36, 0.15]] as const) sizzle(b, at + b.pick(0, 0.04), gain, decay);
    b.add(thud(b.r, 105, 58, 0.09), 0.63, 0.35);
  }, 2),
  "feuer-sinkt": hit("Das Feuer unter dem Kessel fällt in sich zusammen, ein paar Funken knacken nach", 1.8, 0.13, (b) => {
    air(b, 0, 1.5, [80, 460], 1, (x) => Math.min(1, x / 0.06) * (1 - x) ** 2 * flicker(x * 1.5)); air(b, 0, 1.1, [460, 1500], 0.3, (x) => Math.min(1, x / 0.08) * (1 - x) ** 2.4 * flicker(x * 1.1 + 0.3));
    for (let i = 0; i < 9; i++) b.add(crackle(b.t)(b.rng), 0.15 + 1.4 * b.rng() ** 1.4, b.pick(0.08, 0.32));
  }, 2),
  "feuer-waechst": hit("Das Feuer unter dem Kessel fasst nach und schlägt höher", 1.6, 0.15, (b) => {
    const up = (x: number) => Math.sin(Math.PI * clamp01(x) ** 0.62) ** 1.4;
    air(b, 0, 1.5, [75, 440], 1, (x) => up(x) * flicker(x * 1.5)); air(b, 0.08, 1.35, [440, 1700], 0.34, (x) => up(x) * flicker(x * 1.35 + 0.4));
    for (let i = 0; i < 16; i++) b.add(crackle(b.t)(b.rng), 0.2 + 1.2 * b.rng(), b.pick(0.1, 0.4));
  }, 2),
  // Die drei Stufen der Hitze: `kessel-siedet` (woche2.ts) zieht nur, darüber legen sich diese beiden.
  "sud-perlt": loop("Sud perlt: runde kleine Blasen, dicht am Rand", 11, 0.022, (t, out) => {
    bed(t, out, [260, 900], 0.1, 3, 0.4); scatter(t, out, 210, (rng) => bubble(t.rate, rng, [340, 980]), [0.2, 0.9]); scatter(t, out, 26, (rng) => bubble(t.rate, rng, [190, 340]), [0.3, 0.8]);
  }),
  "sud-wallt": loop("Sud wallt: große zähe Blasen wölben sich und platzen, Dampf stößt nach", 13, 0.05, (t, out) => {
    bed(t, out, [70, 300], 0.32, 5, 0.5); bed(t, out, [900, 3200], 0.05, 7, 0.7); scatter(t, out, 74, (rng) => bubble(t.rate, rng, [85, 210]), [0.5, 1.3]);
    scatter(t, out, 190, (rng) => bubble(t.rate, rng, [240, 760]), [0.12, 0.5]); scatter(t, out, 30, (rng) => puff(t.rate, rng, 0.14, [240, 1100], 0.004, 0.022), [0.15, 0.45]);
  }),
};
