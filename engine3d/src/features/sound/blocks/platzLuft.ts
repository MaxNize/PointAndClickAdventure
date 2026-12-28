// Die Luft am Platz (Kapitel 1): draußen vor dem Tor, eine Nacht mit ein wenig Wind, und fern setzt eine Lanze auf. Die Klangfarben sind nach
// Hörproben angenommen. Wann etwas erklingt, steht in kapitel1/world3d/platz/sounds.json.
import { bandNoise, between, createRng, filter, mix, modes, puff, shape, type Rng, type Take } from "../dsp.ts";
import { breath } from "./festsaal.ts";
import { murmur } from "./gang.ts";
import type { Block, BlockSet } from "./types.ts";

type Sides = [Float32Array, Float32Array];
/** Genügt für Wind, Krähen und Stimmen und spart gegenüber 48 kHz die Hälfte Speicher */
const RATE = 22050, OUTSIDE = 20, NIGHT = 34;
const sidesOf = (t: Take): Sides => [new Float32Array(t.length), new Float32Array(t.length)];
/** Setzt einen Klang zwischen links (0) und rechts (1). */
function pan(sides: Sides, rate: number, part: Float32Array, at: number, gain: number, place: number, wrap: boolean): void {
  mix(sides[0], rate, part, at, gain * Math.cos((place * Math.PI) / 2), wrap);
  mix(sides[1], rate, part, at + 0.0005, gain * Math.sin((place * Math.PI) / 2), wrap);
}
/** Rauschen, das mit den Böen schwillt */
const air = (t: Take, side: Float32Array, band: [number, number], gain: number, f: (s: number) => number) =>
  mix(side, t.rate, shape(bandNoise(t.length, t.rate, t.rng, band, true), t.rate, f), 0, gain, true);

/** Hohe Mauern antworten: vier Kämme, zwei Allpässe, erst ab `from` Hertz. In der Schleife (`wrap`) läuft der Ausklang vorn weiter. */
function walls(dry: Float32Array, rate: number, right: number, wet: number, ring: number, from: number, wrap: boolean): Float32Array {
  const n = dry.length, end = wrap ? 2 * n : n, sum = new Float32Array(n), /** Wie weich der Rücklauf ist, galt bei 44,1 kHz. */ soft = 1 - 0.6 ** (44100 / rate);
  const late = (x: Float32Array, i: number, d: number) => (i >= d ? x[(i - d) % n]! : 0);
  for (const ms of [71.1, 87.3, 101.7, 123.9]) {
    const d = Math.round(((ms + right * 0.9) * rate) / 1000), y = new Float32Array(n);
    let low = 0;
    for (let i = 0; i < end; i++) { low += soft * (late(y, i, d) - low); y[i % n] = dry[i % n]! + ring * low; }
    mix(sum, rate, y, 0, 0.25);
  }
  for (const ms of [15.9, 5.7]) {
    const d = Math.round((ms * rate) / 1000), x = sum.slice();
    for (let i = 0; i < end; i++) sum[i % n] = -0.6 * x[i % n]! + late(x, i, d) + 0.6 * late(sum, i, d);
  }
  const back = filter(sum, rate, "high", from, 0.707, wrap);
  return dry.map((v, i) => v + back[i]! * wet);
}

/** Eine Krähe in der Ferne: rau und fallend, zwei- bis dreimal */
function crow(rate: number, rng: Rng): Float32Array {
  const many = 2 + Math.floor(rng() * 2), out = new Float32Array(Math.round(rate * 1.5)), base = between(rng, 440, 540);
  for (let c = 0; c < many; c++) {
    const long = between(rng, 0.2, 0.3), from = Math.round((c * 0.41 + 0.03 * rng()) * rate);
    let turn = 0;
    for (let i = 0; i < long * rate; i++) {
      const s = i / rate, k = s / long;
      turn += (2 * Math.PI * base * (1.08 - 0.3 * k) * (1 + 0.05 * (rng() - 0.5))) / rate;
      let v = 0;
      for (let h = 1; h < 8; h++) v += Math.sin(h * turn) / h ** 0.6;
      out[from + i] = out[from + i]! + v * Math.max(0, Math.sin(Math.PI * Math.min(1, k * 1.05))) ** 0.7 * (0.55 + 0.45 * Math.sin(2 * Math.PI * 71 * s));
    }
  }
  return filter(filter(out, rate, "high", 700), rate, "high", 1900);
}
/** Krähen: Sekunde, Seite, Stärke. Höchstens 2,2 s Abstand, denn die Schleife setzt irgendwo ein und ist nur wenige Sekunden zu hören. */
const CROWS = [
  [0.7, 0.2, 0.16], [2.5, 0.75, 0.1], [4.35, 0.3, 0.2], [6.3, 0.7, 0.13], [8.2, 0.25, 0.17], [10.1, 0.6, 0.1], [12, 0.15, 0.18], [14.1, 0.8, 0.12], [16, 0.35, 0.2], [18.2, 0.65, 0.12],
] as const;

/** Zwei Fassungen, die beiden Stöße der Hörprobe */
function lance({ rate, length, variant }: Take): Float32Array[] {
  // Genau diese zwei Stöße sind angenommen, deshalb ein fester Startwert.
  const rng = createRng(91), sides: Sides = [new Float32Array(length), new Float32Array(length)], bangs = [0, 1].map(() => puff(rate, rng, 0.05, [600, 2600], 0.0006, 0.008));
  const hit = new Float32Array(rate);
  mix(hit, rate, modes(rate, [[212, 0.8, 0.05], [468, 0.5, 0.045], [1130, 0.28, 0.07], [2350, 0.1, 0.11]], 0.7), 0, 0.5);
  mix(hit, rate, bangs[variant]!, 0, 0.5);
  // Weit weg, die Mauern antworten zweimal. Jede Stufe wird aus der vorigen gefiltert.
  for (const [hz, at, gain, place] of [[1700, 0, 0.5, 0.74], [900, 0.11, 0.17, 0.2], [600, 0.27, 0.1, 0.6]] as const) { filter(hit, rate, "high", hz); pan(sides, rate, hit, at, gain, place, false); }
  return sides.map((x, right) => walls(x, rate, right, 0.5, 0.8, 1300, false));
}

const around = (about: string, seconds: number, level: number, render: (t: Take) => Float32Array[]): Block => ({ kind: "loop", about, seconds, level, rate: RATE, render });
export const SQUARE_AIR: BlockSet = {
  // Die Krähen ragen weit heraus. Die übliche Grenze für Schleifen drückte sie platt.
  "tor-stille-a-bricht-ab": { ...around("Draußen vor dem Tor: Wind, Krähen und ferne Stimmen", OUTSIDE, 0.045, (t) => {
    const { rate, rng } = t, sides = sidesOf(t), gust = breath(OUTSIDE, 3, 5, 0.9);
    for (const side of sides) {
      air(t, side, [90, 380], 0.16, (s) => 0.5 + 0.8 * gust(s));
      air(t, side, [380, 1300], 0.1, (s) => 0.3 + 0.9 * gust(s - 0.4));
      air(t, side, [1300, 3200], 0.02, (s) => gust(s - 0.6));
    }
    for (let i = 0; i < 85; i++) pan(sides, rate, filter(murmur(t, between(rng, 0.8, 2), between(rng, 110, 230)), rate, "high", 1200), (OUTSIDE * i) / 85, between(rng, 0.04, 0.12), between(rng, 0.15, 0.85), true);
    for (const [at, place, gain] of CROWS) pan(sides, rate, crow(rate, rng), at, gain, place, true);
    // Das tiefe Grollen fehlt: So bleibt unten Platz, und man hört, dass es von draußen kommt.
    return sides.map((side) => filter(side, rate, "high", 420, 0.707, true));
  }), crest: 16 },
  "nacht-platz-a-nur-wind": around("Sommernacht am Platz: Der Wind ist fast eingeschlafen", NIGHT, 0.0095, (t) => {
    const gust = breath(NIGHT, 3, 5, 2.2);
    return sidesOf(t).map((side, right) => {
      air(t, side, [70, 260], 0.1, (s) => 0.35 + 0.7 * gust(s));
      air(t, side, [260, 700], 0.045, (s) => 0.1 + 0.8 * gust(s - 0.5));
      return walls(side, t.rate, right, 0.3, 0.6, 1500, true);
    });
  }),
  "lanze-setzt-auf": { kind: "hit", about: "Der Schaft einer Lanze setzt auf Stein, weit weg, die Mauern antworten", seconds: 2.7, variants: 2, level: 0.3, rate: 44100, render: lance },
};
