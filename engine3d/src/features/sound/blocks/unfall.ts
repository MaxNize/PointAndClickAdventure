// Der Unfall in Woche 6: Ein Kolben birst. Ein dumpfer Schlag mit Druck, das Glas, dann bleibt es still, nur einzelne Scherben
// rieseln nach. Eingesetzt in kapitel1/world3d/lehrsaal/sounds.json, dort schweigt so lange auch der Raum.
import { between, filter, mix, modes, puff, shape, thud, type Rng } from "../dsp.ts";
import { hit, type Brush } from "./hits.ts";
import type { BlockSet } from "./types.ts";

type Shard = readonly [at: number, hz: number, gain: number];
type Bang = {
  /** Ton des Schlags von/nach Hertz und sein Abfall */ deep: readonly [from: number, to: number, decay: number];
  /** Sekunden, die das Glas nach dem Schlag kommt */ late: number;
  /** Zahl der Scherben, ihre Tonhöhe und wie lange sie fliegen */ pieces: number; pitch: readonly [number, number]; spread: number;
  /** Anteil des Glases */ glass: number;
  /** Was in der Stille danach noch fällt */ after: readonly Shard[];
};
/** Ab hier ist der Schlag vorbei und die Stille beginnt (s). Sie dauert mindestens eine Sekunde. */
export const HUSH = 0.7;
/** Die Fassung „Druck“: Der Schlag überwiegt, das Glas kommt gleich danach, dann fallen noch drei Scherben. */
export const BANG: Bang = { deep: [150, 38, 0.17], late: 0.012, pieces: 70, pitch: [1700, 5200], spread: 0.1, glass: 0.75, after: [[1.02, 2900, 1], [1.5, 3700, 0.55], [2.12, 2300, 0.7]] };
/** Eine Scherbe: dünnes Glas, unrein gestimmt und kurz, sonst klänge es nach Glocke */
const shard = (rate: number, rng: Rng, hz: number, ring: number) =>
  modes(rate, [[hz, 0.6, ring], [hz * between(rng, 1.72, 1.9), 0.4, ring * 0.7], [hz * between(rng, 2.6, 2.9), 0.25, ring * 0.45], [hz * between(rng, 3.7, 4.2), 0.14, ring * 0.3]]);
/** Der Schlag: Luft drückt, Tisch und Gewölbe antworten. Die Mitten tragen ihn auch auf kleinen Lautsprechern. */
function blast(b: Brush, { deep: [from, to, decay] }: Bang): void {
  const { r, rng, add, pick } = b, body = thud(r, from, to, decay * 0.6);
  mix(body, r, puff(r, rng, decay * 5, [40, 260], 0.003, decay * 0.45), 0, 0.9);
  mix(body, r, puff(r, rng, 0.4, [240, 1900], 0.0008, decay * 0.32), 0, 1.7);
  mix(body, r, modes(r, [[pick(176, 192), 0.8, 0.07], [pick(300, 330), 0.7, 0.05], [pick(505, 560), 0.55, 0.035], [pick(880, 960), 0.35, 0.02]]), 0.002, 0.8);
  add(filter(body.map((v) => Math.tanh(1.7 * v)), r, "low", 2600), 0, 1);
  add(puff(r, rng, 0.08, [1200, 7000], 0.0004, 0.01), 0, 0.9);
}
function burst(b: Brush, { late, pieces, pitch: [low, high], spread, glass }: Bang): void {
  const { r, rng, add, pick } = b;
  add(puff(r, rng, 0.4, [2200, 11000], 0.002, spread * 0.45), late, 1.3 * glass);
  for (let i = 0; i < pieces; i++) {
    const at = -spread * Math.log(1 - 0.97 * rng()), fall = Math.exp(-at / (spread * 1.4));
    add(shard(r, rng, low * (high / low) ** rng(), pick(0.007, 0.032)), late + at, glass * pick(0.14, 0.5) * fall);
  }
}
/** Eine Scherbe fällt und hüpft noch zwei-, dreimal, jedes Mal schneller und leiser. */
function trickle({ r, rng, add, pick }: Brush, [at, hz, gain]: Shard): void {
  for (let i = 0, s = at, gap = pick(0.075, 0.105); i < 4; i++, s += gap, gap *= 0.62) add(shard(r, rng, hz * pick(0.96, 1.05), 0.022), s, 0.11 * gain * 0.55 ** i);
}
/** Blendet alles aus, was über den Beginn der Stille hinaus klingt. */
const until = (part: Float32Array, rate: number, at: number) => shape(part, rate, (s) => Math.min(1, Math.max(0, (at + 0.12 - s) / 0.24)) ** 2);

export const ACCIDENT: BlockSet = {
  "kolben-birst": hit("Ein Kolben birst: dumpfer Schlag mit Druck, Glas, danach Stille, in der nur einzelne Scherben nachrieseln", 2.7, 0.9, (b) => {
    const loud = new Float32Array(b.t.length), brush: Brush = { ...b, add: (part, at, gain) => mix(loud, b.r, part, at, gain) };
    blast(brush, BANG); burst(brush, BANG);
    b.add(until(loud, b.r, HUSH - 0.12), 0, 1);
    for (const one of BANG.after) trickle(b, one);
  }),
};
