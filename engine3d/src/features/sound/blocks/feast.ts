// Feierklang des Finales: Glocken, Hörner und eine Schlussformel. Alles steht in F-Dur mit den Tönen F, G, A, C, D, damit es
// zu jedem Takt von `musik-kuppel` (F lydisch) passt.
import { modes, puff, silence, thud } from "../dsp.ts";
import { hit, type Brush } from "./hits.ts";
import type { BlockSet } from "./types.ts";

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
/** Kleine Glocke mit Schlagton und den typischen schiefen Obertönen */
const bell = (b: Brush, midi: number, at: number, gain: number, ring = 0.9) => {
  const f = hz(midi);
  b.add(modes(b.r, [[f, 0.8, ring], [f * 2, 0.4, ring * 0.6], [f * 2.4, 0.16, ring * 0.45], [f * 3.01, 0.18, ring * 0.35], [f * 5.2, 0.1, ring * 0.12]], ring * 4), at, gain * 0.4);
};
/** Horn: weicher Einsatz, die Obertöne öffnen sich mit der Lautstärke */
function horn(b: Brush, midi: number, at: number, seconds: number, gain: number): void {
  const out = silence(b.t, seconds), w = (2 * Math.PI * hz(midi)) / b.r;
  for (let i = 0; i < out.length; i++) {
    const s = i / b.r, env = Math.min(1, s / 0.09) * Math.min(1, (seconds - s) / 0.35) ** 1.5, open = 0.35 + 0.5 * env * Math.min(1, s / 0.3), p = w * i + 0.05 * Math.sin(2 * Math.PI * 5.1 * s) * Math.min(1, s / 0.8);
    let v = 0;
    for (let k = 1, a = 1; k <= 7; k++, a *= open) v += a * Math.sin(k * p);
    out[i] = v * env;
  }
  b.add(out, at, gain * 0.12);
}
const chord = (b: Brush, notes: readonly number[], at: number, seconds: number, gain: number) => notes.forEach((n, i) => horn(b, n, at + i * 0.012, seconds, gain * (i ? 0.7 : 1)));

export const FEAST: BlockSet = {
  "feierklang": hit("Feierklang zum großen Feuerwerk: Hörner rufen, Glocken antworten, F-Dur", 9, 0.3, (b) => {
    // Ruf aus Grundton, Quinte, Oktave, dann breit
    for (const [n, at, len] of [[53, 0, 0.5], [60, 0.45, 0.5], [65, 0.9, 1.6]] as const) horn(b, n, at, len, 2.2);
    chord(b, [53, 60, 65, 69], 2.4, 2.5, 0.85); chord(b, [50, 57, 62, 69], 4.7, 1.6, 0.7); chord(b, [41, 53, 60, 69, 72], 6.1, 2.8, 0.85);
    [77, 81, 84, 89].forEach((n, i) => bell(b, n, 1 + i * 0.16, 0.8));
    [84, 81, 86, 84, 89, 86, 93].forEach((n, i) => bell(b, n, 2.6 + i * 0.3, 0.55));
    [77, 84, 81, 89].forEach((n, i) => bell(b, n, 4.8 + i * 0.3, 0.5));
    [77, 81, 84, 89, 93, 96].forEach((n, i) => bell(b, n, 6.1 + i * 0.09, 0.7, 1));
    b.add(thud(b.r, 90, 44, 0.25), 2.4, 0.5); b.add(thud(b.r, 90, 44, 0.25), 6.1, 0.6);
  }),
  "feierklang-klein": hit("Feierklang zur Wunderkerze: nur ein paar Glocken, F-Dur", 5, 0.16, (b) => {
    [77, 81, 84, 81, 86, 84, 89].forEach((n, i) => bell(b, n, i * 0.42, 0.7)); chord(b, [53, 60, 69], 1.2, 2.8, 0.4);
  }),
  "schlussakkord": hit("Schlussformel vor dem Vorhang: Lauf hinauf, voller Akkord, Tusch", 4, 0.32, (b) => {
    [72, 77, 81, 84, 89].forEach((n, i) => bell(b, n, i * 0.09, 0.7)); chord(b, [41, 53, 60, 65, 69, 77], 0.5, 3, 0.9);
    [89, 93, 96].forEach((n) => bell(b, n, 0.5, 0.55, 1)); b.add(thud(b.r, 95, 44, 0.22), 0.5, 0.9); b.add(puff(b.r, b.rng, 1.8, [3500, 10000], 0.004, 0.35), 0.5, 0.35);
  }),
};
