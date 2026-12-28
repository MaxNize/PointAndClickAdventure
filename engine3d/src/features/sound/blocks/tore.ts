// Klang des rollenden Tors am Hof der Tore: Der Keil fällt, das Rad sackt, ruckt, rollt Zahn für Zahn und schlägt am Prellbock an.
// Wann etwas geschieht, sagt die Rechnung des Rads (assets-src/tore-rad/roll.ts), aus der auch sein Clip entsteht. Zurück läuft
// derselbe Klang in umgekehrter Folge: Er löst sich vom Prellbock und endet im Sitz.
import { HIT, openShare, rollAt, teethAt, WHEEL } from "../../../../assets-src/tore-rad/roll.ts";
import type { BlockSet } from "./types.ts";

const RATE = 44100, TAIL = 3.4, SECONDS = WHEEL.seconds + TAIL;
/** Vorlauf (s), in dem Filter und Hof einschwingen. Er wird abgeschnitten. */
const LEAD = 1.2, LENGTH = Math.round((LEAD + SECONDS) * RATE);
/** Halbmesser (m) des Runds, durch das der Wind weht, und das volle Rolltempo (m/s) */
const HOLE = 2.2, FULL = 0.84;
/** Startwert des Zufalls. Er gehört zur freigegebenen Hörprobe: Ein anderer klingt anders. */
const SEED = 3;
type Ring = readonly [hz: number, decay: number, gain: number];
const TOOTH: readonly Ring[] = [[62, 0.16, 0.8], [118, 0.1, 0.5], [203, 0.05, 0.3]], STOP: readonly Ring[] = [[41, 0.6, 1], [66, 0.45, 0.7], [131, 0.22, 0.4]], WOOD: readonly Ring[] = [[330, 0.05, 0.6], [720, 0.04, 0.4]];
/** Kürzer und höher als der Anschlag: Das Rad sackt in seinen Sitz. */
const SEAT = STOP.map(([hz, decay, gain]): Ring => [hz * 1.2, decay * 0.4, gain]);

type Roll = () => number;
const dice = (seed: number): Roll => { let s = seed; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 31 - 1; }; };
/** Tempo des Rads (m/s) nach `t` Sekunden des Clips */
export const speedAt = (t: number): number => (t < 0 || t > WHEEL.seconds ? 0 : Math.abs(rollAt(Math.min(WHEEL.seconds, t + 0.01)) - rollAt(Math.max(0, t - 0.01))) / 0.02);

type Blow = { at: number; gain: number; rings: readonly Ring[]; knock: number; loose?: true };
const teeth = (at: number): Blow => ({ at, gain: 0.3 * (0.55 + 0.5 * Math.min(1, speedAt(at) / FULL)), rings: TOOTH, knock: 1.6, loose: true });
/** Schläge beim Öffnen, in Sekunden des Clips: Keil, Sacken, Zähne, Anschlag und sein Nachschlag */
const OPENING: readonly Blow[] = [
  { at: 0.02, gain: 0.55, rings: WOOD, knock: 2.2 }, { at: 0.42, gain: 0.8, rings: SEAT, knock: 1.4 }, ...teethAt().map(teeth),
  { at: HIT, gain: 1.5, rings: STOP, knock: 2.4 }, { at: HIT + 0.31, gain: 0.33, rings: STOP, knock: 1.2 },
];
/** Beim Schließen läuft der Clip rückwärts: Es löst sich leise und schlägt erst im Sitz an, dann fällt der Keil. */
const CLOSING: readonly Blow[] = [
  { at: WHEEL.seconds - HIT, gain: 0.33, rings: STOP, knock: 1.2 }, ...teethAt().reverse().map((at) => ({ ...teeth(at), at: WHEEL.seconds - at })),
  { at: WHEEL.seconds - 0.42, gain: 1.5, rings: STOP, knock: 2.4 }, { at: WHEEL.seconds - 0.02, gain: 0.55, rings: WOOD, knock: 2.2 },
];

/** Zweipoliger Bandpass, dessen Mitte `hz` mit der Zeit wandert */
function band(x: Float32Array, hz: (i: number) => number, q: number): Float32Array {
  const out = new Float32Array(x.length);
  let low = 0, mid = 0;
  for (let i = 0; i < x.length; i++) { const f = 2 * Math.sin((Math.PI * hz(i)) / RATE); low += f * mid; mid += f * (x[i]! - low - mid / q); out[i] = mid; }
  return out;
}
/** Grollen, Knarren und der Wind, der mit der Öffnung wächst. `clip` macht aus der Zeit des Klangs die des Clips. */
function rolling(roll: Roll, clip: (t: number) => number): Float32Array {
  const noise = () => Float32Array.from({ length: LENGTH }, () => roll()), white = noise(), slow = noise(), t = (i: number) => i / RATE - LEAD, fast = new Float32Array(LENGTH);
  let smooth = 0;
  for (let i = 0; i < LENGTH; i++) { smooth += 0.0006 * (speedAt(clip(t(i))) / FULL - smooth); fast[i] = smooth; }
  const deep = band(white, (i) => 48 + 26 * fast[i]!, 1.6), middle = band(white, (i) => 170 + 120 * fast[i]!, 1.1);
  const wood = band(slow, (i) => 310 + 90 * Math.sin(t(i) * 2.1) + 60 * Math.sin(t(i) * 5.3), 22), wind = band(slow, (i) => 380 + 130 * Math.sin(t(i) * 0.7) + 60 * Math.sin(t(i) * 1.9), 3);
  return deep.map((v, i) => {
    const s = fast[i]!, u = t(i), at = clip(u), free = at < 0 ? 0 : openShare(Math.min(WHEEL.seconds, at), HOLE), groan = Math.max(0, Math.sin(u * 3.7) * Math.sin(u * 1.3 + 1));
    return 1.25 * (1.1 * v * s + 0.16 * middle[i]! * s * s) + 0.16 * wood[i]! * groan * Math.min(1, s * 2.4) * 0.35 + 0.028 * wind[i]! * free;
  });
}
/** Ein Schlag: abklingende Töne und ein dumpfer Stoß */
function strike(out: Float32Array, roll: Roll, { at, gain, rings, knock }: Blow): void {
  const start = Math.round((at + LEAD) * RATE);
  let low = 0;
  for (let i = 0; i < 2.4 * RATE && start + i < LENGTH; i++) {
    const u = i / RATE, bend = 1 + 0.004 * Math.exp(-u * 30), tones = rings.reduce((sum, [hz, decay, g]) => sum + g * Math.sin(2 * Math.PI * hz * u * bend) * Math.exp(-u / decay), 0);
    low += 0.25 * (roll() - low);
    out[start + i]! += gain * (tones + knock * low * Math.exp(-u / 0.018)) * Math.min(1, u / 0.0012);
  }
}
/** Kein Zahn klingt genau wie der vorige. */
const loosen = (blow: Blow, roll: Roll): Blow => (blow.loose ? { ...blow, gain: blow.gain * (1 + 0.18 * roll()), rings: blow.rings.map(([hz, decay, gain]): Ring => [hz * (1 + 0.02 * roll()), decay, gain]) } : blow);
/** Kurzer Hof: drei Rückwürfe und ein Nachhall aus Kämmen. `side` −1 links, 1 rechts */
function yard(dry: Float32Array, side: number): Float32Array {
  const out = dry.slice(), wet = 0.9;
  for (const [late, gain] of [[0.031 + side * 0.004, 0.3], [0.053, 0.22], [0.079 - side * 0.006, 0.15]] as const) { const k = Math.round(late * RATE); for (let i = k; i < LENGTH; i++) out[i]! += gain * wet * dry[i - k]!; }
  for (const late of [0.0437, 0.0531 + side * 0.0013, 0.0617]) {
    const k = Math.round(late * RATE), comb = new Float32Array(LENGTH);
    let low = 0;
    for (let i = 0; i < LENGTH; i++) { low += 0.35 * ((i >= k ? comb[i - k]! : 0) - low); comb[i] = dry[i]! + 0.78 * low; out[i]! += 0.1 * wet * (comb[i]! - dry[i]!); }
  }
  return out.slice(Math.round(LEAD * RATE));
}
function gate(blows: readonly Blow[], clip: (t: number) => number): Float32Array[] {
  const roll = dice(SEED), out = rolling(roll, clip);
  for (const blow of blows) strike(out, roll, loosen(blow, roll));
  return [yard(out, -1), yard(out, 1)];
}

export const GATE: BlockSet = {
  "tor-rollt": { kind: "hit", about: "Das Rad der Tore, schwer und tief: Keil, Ruck, Grollen, Zahn um Zahn, Anschlag, dahinter der Wind", seconds: SECONDS, rate: RATE, level: 0.6, render: () => gate(OPENING, (t) => t) },
  "tor-rollt-zu": { kind: "hit", about: "Das Rad der Tore rollt zurück: löst sich, grollt, schlägt in seinen Sitz, der Keil fällt", seconds: SECONDS, rate: RATE, level: 0.6, render: () => gate(CLOSING, (t) => WHEEL.seconds - t) },
};
