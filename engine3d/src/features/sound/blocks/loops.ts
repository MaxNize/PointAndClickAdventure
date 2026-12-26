// Durchlaufende Klänge. Jede Schleife schließt ohne Naht: Alles wird mit `wrap` erzeugt.
import { bandNoise, between, filter, metal, mix, modes, puff, shape, silence, squeal, swell, thud, type Rng, type Take } from "../dsp.ts";
import type { Block, BlockSet } from "./types.ts";

export const loop = (about: string, seconds: number, level: number, render: (t: Take, out: Float32Array) => void): Block => ({
  kind: "loop", about, seconds, level, render(t) { const out = silence(t); render(t, out); return [out]; },
});
/** Rauschteppich, der `turns` mal je Schleife an- und abschwillt. `depth` 0 bis 1 */
export function bed(t: Take, out: Float32Array, band: [number, number], gain: number, turns = 0, depth = 0, phase = 0): void {
  const wave = swell(t.length, t.rate, turns, phase);
  mix(out, t.rate, shape(bandNoise(t.length, t.rate, t.rng, band, true), t.rate, (s) => 1 - depth * wave(s)), 0, gain, true);
}
/** Dauerton mit ganzer Zahl Schwingungen je Schleife, damit er sich schließt */
function hum(t: Take, out: Float32Array, hz: number, gain: number, turns = 0, depth = 0): void {
  const n = Math.round((hz * t.length) / t.rate), wave = swell(t.length, t.rate, turns);
  for (let i = 0; i < out.length; i++) out[i] = out[i]! + gain * (1 - depth * wave(i / t.rate)) * Math.sin((2 * Math.PI * n * i) / t.length);
}
/** Streut `count` kleine Klänge über die Schleife. */
export function scatter(t: Take, out: Float32Array, count: number, make: (rng: Rng) => Float32Array, gain: [number, number]): void {
  for (let i = 0; i < count; i++) mix(out, t.rate, make(t.rng), t.rng() * (t.length / t.rate), between(t.rng, ...gain), true);
}
/** Blase oder Tropfen: kurzer Ton, der nach oben zieht */
export function drop(rate: number, hz: number, decay: number): Float32Array {
  const out = new Float32Array(Math.round(decay * 6 * rate));
  let phase = 0;
  for (let i = 0; i < out.length; i++) { const s = i / rate; phase += (hz * (1 + s * 9)) / rate; out[i] = Math.sin(2 * Math.PI * phase) * Math.min(1, s / 0.002) * Math.exp(-s / decay); }
  return out;
}
export const crackle = (t: Take) => (rng: Rng) => puff(t.rate, rng, 0.02, [1200, between(rng, 4000, 11000)], 0.0003, between(rng, 0.001, 0.004));

/** Offenes Feuer. Jeder Name knackt für sich, weil er der Startwert ist: Mehrere Feuer in einem Raum brauchen je einen eigenen Baustein. */
export const fire = (about: string, seconds: number) => loop(about, seconds, 0.05, (t, out) => {
  bed(t, out, [80, 420], 1, 5, 0.5); bed(t, out, [500, 1600], 0.25, 9, 0.7);
  scatter(t, out, 70, crackle(t), [0.3, 1.6]);
});

export const LOOPS: BlockSet = {
  "raumton-werkstatt": loop("Ruhige Werkstatt am Abend: Wind am Fenster, Holz arbeitet", 16, 0.02, (t, out) => {
    bed(t, out, [60, 260], 1, 1, 0.5);
    bed(t, out, [300, 700], 0.22, 2, 0.85, 0.3);
    for (const at of [3.1, 11.4]) mix(out, t.rate, shape(squeal(t.rate, t.rng, 0.5, (s) => 150 + s * 90, 1), t.rate, (s) => 0.5 + 0.5 * Math.sin(s * 160)), at, 0.012, true);
  }),
  "raumton-maschinen": loop("Tiefes Brummen eines Maschinenraums mit fernem Luftzug", 12, 0.028, (t, out) => {
    hum(t, out, 50, 0.5, 2, 0.3); hum(t, out, 100, 0.3, 3, 0.4); hum(t, out, 150.25, 0.1, 5, 0.6);
    bed(t, out, [70, 320], 1.1, 1, 0.4); bed(t, out, [700, 1800], 0.12, 3, 0.7);
  }),
  "raumton-saal": loop("Großer stiller Saal, kaum mehr als Luft", 16, 0.012, (t, out) => { bed(t, out, [50, 240], 1, 1, 0.4); bed(t, out, [900, 2400], 0.07, 2, 0.6); }),
  "raumton-theater": loop("Gedämpfte Bühne, leises Surren der Lampen", 14, 0.012, (t, out) => { bed(t, out, [60, 300], 1, 1, 0.4); hum(t, out, 100, 0.05, 1, 0.4); hum(t, out, 300, 0.012, 2, 0.5); }),
  "nachtluft": loop("Laue Nacht draußen: Luft und ferne Grillen", 14, 0.014, (t, out) => {
    bed(t, out, [120, 900], 1, 1, 0.6);
    for (let i = 0; i < 9; i++) for (let k = 0; k < 6; k++) mix(out, t.rate, shape(modes(t.rate, [[4300 + (i % 3) * 170, 1, 0.012]]), t.rate, () => 1), 0.3 + i * 1.55 + (i % 3) * 0.2 + k * 0.045, 0.13, true);
  }),
  "brunnen": loop("Brunnen: Rauschen des Strahls und viele kleine Tropfen", 10, 0.06, (t, out) => {
    bed(t, out, [500, 3800], 0.5, 3, 0.25); bed(t, out, [2500, 9000], 0.16, 5, 0.4, 0.2); bed(t, out, [150, 500], 0.2, 2, 0.4);
    scatter(t, out, 520, (rng) => drop(t.rate, between(rng, 420, 1900), between(rng, 0.008, 0.028)), [0.08, 0.5]);
  }),
  "kessel-brodeln": loop("Kessel: dumpfes Brodeln unter Blech", 9, 0.06, (t, out) => {
    bed(t, out, [45, 170], 1, 4, 0.4); bed(t, out, [200, 480], 0.3, 7, 0.6);
    scatter(t, out, 150, (rng) => drop(t.rate, between(rng, 70, 210), between(rng, 0.02, 0.05)), [0.15, 0.6]);
    scatter(t, out, 5, (rng) => metal(t.rate, rng, between(rng, 380, 620), 0.06), [0.03, 0.07]);
  }),
  "feuer": fire("Offene Glut: Fauchen und Knacken", 8),
  "knistern": loop("Leises Knistern wie Funkenpulver oder Kerzen", 9, 0.012, (t, out) => scatter(t, out, 90, crackle(t), [0.1, 1])),
  "dampf": loop("Dampf aus drei Ventilen im Wechsel, Stöße alle 1,8 Sekunden", 7.2, 0.035, (t, out) => {
    for (let i = 0; i < 4; i++) for (const [delay, band, gain] of [[0, [1400, 6500], 0.8], [0.4, [2200, 9000], 0.55], [0.8, [900, 4200], 0.7]] as const)
      mix(out, t.rate, puff(t.rate, t.rng, 1.5, band, 0.12, 0.33), i * 1.8 + delay, gain, true);
    bed(t, out, [1800, 5000], 0.03);
  }),
  "raederwerk": loop("Laufendes Räderwerk: Rollen, Zahn an Zahn, tiefer Lauf", 6, 0.05, (t, out) => {
    hum(t, out, 41.5, 0.55, 6, 0.35); hum(t, out, 83, 0.2, 12, 0.5); bed(t, out, [90, 380], 0.7, 12, 0.5);
    // 24 Zähne in 6 Sekunden, jeder vierte schwerer
    for (let i = 0; i < 24; i++) {
      const at = i * 0.25 + between(t.rng, -0.006, 0.006);
      mix(out, t.rate, metal(t.rate, t.rng, i % 4 ? 430 : 310, 0.035), at, i % 4 ? 0.07 : 0.14, true);
      mix(out, t.rate, thud(t.rate, 140, 80, 0.03), at, i % 4 ? 0.12 : 0.3, true);
    }
  }),
  "presse-klemmt": loop("Klemmende Presse: zwei leise Quietscher, dann lange Ruhe", 9.8, 0.018, (t, out) => {
    // „Quiiieek. Quiiieek.“ Die Pause ist lang, damit es nicht nervt. 9,8 s = sieben Takte der Animation im Original.
    for (const [at, gain] of [[0.3, 1], [1.7, 0.7]] as const) mix(out, t.rate, filter(squeal(t.rate, t.rng, 0.62, (s) => 780 + 520 * Math.sin(Math.min(1, s / 0.5) * 2.2), 0.7), t.rate, "band", 1500, 0.8), at, gain, true);
    for (const at of [0.95, 2.35]) mix(out, t.rate, metal(t.rate, t.rng, 260, 0.05), at, 0.3, true);
  }),
  "wunderkerze": loop("Wunderkerze: dichtes helles Sprühen", 4, 0.03, (t, out) => { bed(t, out, [4000, 12000], 0.35, 5, 0.4); scatter(t, out, 420, crackle(t), [0.4, 1.8]); }),
};
