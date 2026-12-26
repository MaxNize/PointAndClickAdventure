// Klänge des Lehrgangs: das Fenster am Ende des Gangs in jeder Jahreszeit und das Leben hinter den Türen. Der Gang selbst ist
// Stein und Luft (`raumton-gang`, `hall-gang`), alles hier liegt darunter oder kommt selten. Wann etwas erklingt, steht in
// kapitel1/world3d/lehrgang/sounds.json.
import { bandNoise, between, clamp01, filter, mix, modes, puff, shape, silence, thud, type Rng, type Take } from "../dsp.ts";
import { murmur } from "./gang.ts";
import { clack, click, creak, hit } from "./hits.ts";
import { wide } from "./journey.ts";
import { bed, drop, loop } from "./loops.ts";
import { SONG } from "./platz.ts";
import type { Block, BlockSet } from "./types.ts";

/** Böen: Beginn der Spitze in Sekunden, Breite, Stärke. Unregelmäßig, sonst atmet das Haus. */
type Gust = readonly [at: number, width: number, force: number];
const AUTUMN: readonly Gust[] = [[4.5, 2.1, 0.75], [12.8, 1.5, 0.45], [19.6, 2.8, 1], [27.4, 1.7, 0.55]];
const SHOWER: readonly Gust[] = [[6.5, 3, 0.7], [17, 2.4, 0.4], [24.5, 2.6, 0.55]];
const EVENING: readonly Gust[] = [[9, 3.2, 0.6], [25, 2.4, 0.3]];
/** Stärke des Winds zur Sekunde `s`, 0 bis 1. Läuft über das Ende der Schleife hinaus vorn weiter. */
const gusts = (list: readonly Gust[], seconds: number) => (s: number) =>
  list.reduce((sum, [at, width, force]) => { const d = Math.abs(((s - at + seconds * 1.5) % seconds) - seconds / 2); return sum + force * Math.exp(-((d / width) ** 2)); }, 0);
/** Luft am Haus entlang: tief immer da, die Mitte kommt mit den Böen */
function wind(t: Take, out: Float32Array, list: readonly Gust[], late: number, calm: number): (s: number) => number {
  const seconds = t.length / t.rate, force = gusts(list, seconds), here = (s: number) => force(s - late);
  mix(out, t.rate, shape(bandNoise(t.length, t.rate, t.rng, [45, 220], true), t.rate, (s) => calm + 0.7 * here(s)), 0, 1, true);
  mix(out, t.rate, shape(bandNoise(t.length, t.rate, t.rng, [230, 640], true), t.rate, (s) => 0.1 * calm + here(s) ** 1.4), 0, 0.4, true);
  return here;
}
/** Holz einer Tür dazwischen: Es bleiben Tonfall und Schläge, kein Wort */
const throughDoor = (t: Take, x: Float32Array) => filter(filter(x, t.rate, "low", 480, 0.707, true), t.rate, "high", 85, 0.707, true);
/** Schleife hinter einer Tür. Sie kommt aus einem Punkt, und für Dumpfes genügen 12 kHz. */
const behind = (about: string, seconds: number, level: number, render: (t: Take, out: Float32Array) => void): Block => ({ ...loop(about, seconds, level, (t, out) => { render(t, out); throughDoor(t, out); }), rate: 12000 });
/** Ein Stück Kreide setzt auf */
const chalk = (rate: number, rng: Rng) => modes(rate, [[between(rng, 300, 420), 0.6, 0.014], [between(rng, 130, 170), 0.4, 0.03]]);
/** Drei Stellen an der Traufe, jede mit eigenem Takt: Abstand in Sekunden, Tonhöhe, Lautstärke */
export const EAVES = [[1.2, 640, 1], [1.875, 910, 0.55], [3.75, 470, 0.8]] as const;

/** Die ersten beiden Bögen des Lieds vom Platz, fast doppelt so schnell. Gutta trifft die Mollterz nie: Er pfeift sie zu hoch, und das klingt vergnügt. */
export const GUTTA_SHARP = 0.75;
const WHISTLE_ROOT = 1174.66, WHISTLE_BEAT = 0.34;
const BREATHS = SONG.flatMap(([step], i) => (step === null ? [i] : []));
export const GUTTA_TUNE = SONG.slice(0, BREATHS[1]).map(([step, beats]) => [step === 3 ? 3 + GUTTA_SHARP : step, beats] as const);

export const HALLWAY: BlockSet = {
  "fenster-herbst": wide("Herbst vor dem Fenster: Böen gehen ums Haus, Laub rauscht mit, selten tickt ein Blatt ans Glas", 31, 0.014, (t, out, right) => {
    const here = wind(t, out, AUTUMN, right * 0.35, 0.45);
    mix(out, t.rate, shape(bandNoise(t.length, t.rate, t.rng, [1100, 3800], true), t.rate, (s) => here(s - 0.4) ** 1.8), 0, 0.17, true);
    // Einzelne trockene Blätter, dichter in der Böe
    for (let i = 0; i < 260; i++) { const s = 31 * t.rng(), near = here(s - 0.5); if (t.rng() < near) mix(out, t.rate, puff(t.rate, t.rng, 0.09, [1500, between(t.rng, 3200, 7500)], 0.006, between(t.rng, 0.005, 0.016)), s, between(t.rng, 0.03, 0.15), true); }
  }),
  "fenster-regen": wide("Landregen vor dem Fenster: ein gleichmäßiger Schleier, darin zählbare Tropfen am Glas und auf dem Sims", 29, 0.012, (t, out, right) => {
    wind(t, out, SHOWER, right * 0.4, 0.35);
    const here = gusts(SHOWER, 29);
    // Weit weg rauscht der Hof, nah am Glas ist es heller und schwillt mit den Böen.
    mix(out, t.rate, shape(bandNoise(t.length, t.rate, t.rng, [420, 1700], true), t.rate, (s) => 0.8 + 0.3 * here(s)), 0, 0.2, true);
    mix(out, t.rate, shape(bandNoise(t.length, t.rate, t.rng, [2200, 5200], true), t.rate, (s) => 0.6 + 0.6 * here(s - 0.3)), 0, 0.075, true);
    for (let i = 0; i < 300; i++) { const s = 29 * t.rng(); mix(out, t.rate, puff(t.rate, t.rng, 0.03, [1300, between(t.rng, 2800, 6000)], 0.0005, between(t.rng, 0.002, 0.005)), s, between(t.rng, 0.03, 0.2) * (0.6 + 0.5 * here(s)), true); }
    for (let i = 0; i < 26; i++) mix(out, t.rate, drop(t.rate, between(t.rng, 430, 820), 0.011), 29 * ((i + between(t.rng, 0, 0.9)) / 26), between(t.rng, 0.08, 0.26), true);
  }),
  "fenster-abend": wide("Abend vor dem Fenster: Der Wind legt sich, nur noch zwei lange Züge", 37, 0.009, (t, out, right) => { wind(t, out, EVENING, right * 0.5, 0.5); }),
  "fenster-schnee": wide("Schnee vor dem Fenster: Er schluckt alles, es bleibt kaum mehr als ein Druck auf den Ohren", 23, 0.004, (t, out, right) => { bed(t, out, [38, 130], 1, 1, 0.3, right * 0.2); bed(t, out, [160, 380], 0.09, 2, 0.6, 0.4 - right * 0.2); }),
  "fenster-tauwetter": wide("Frühling vor dem Fenster: Von der Traufe tropft es an drei Stellen, jede hat ihren eigenen Takt", 30, 0.007, (t, out, right) => {
    bed(t, out, [60, 260], 0.16, 2, 0.5, right * 0.2);
    for (const [k, [every, hz, gain]] of EAVES.entries()) for (let s = 0.2 + k * 0.45; s < 30; s += every) {
      const at = s + between(t.rng, -0.05, 0.05), side = (k === 1) === (right === 1) ? 1 : 0.5, g = gain * side * between(t.rng, 0.6, 1);
      mix(out, t.rate, drop(t.rate, hz * between(t.rng, 0.95, 1.06), 0.016), at, 0.5 * g, true);
      mix(out, t.rate, puff(t.rate, t.rng, 0.05, [700, 3200], 0.0008, 0.006), at, 0.22 * g, true);
      if (t.rng() < 0.4) mix(out, t.rate, drop(t.rate, hz * between(t.rng, 1.4, 1.9), 0.007), at + between(t.rng, 0.05, 0.1), 0.18 * g, true);
    }
  }),

  "saal-wartet": behind("Ein Hörsaal wartet: Viele reden durcheinander, Stühle rücken, alles dumpf hinter Holz", 29, 0.011, (t, out) => {
    for (let i = 0; i < 34; i++) mix(out, t.rate, murmur(t, between(t.rng, 1.1, 2.9), between(t.rng, 0, 1) < 0.5 ? between(t.rng, 105, 140) : between(t.rng, 175, 235)), 29 * ((i + between(t.rng, 0, 0.8)) / 34), between(t.rng, 0.2, 0.65), true);
    for (const at of [3.7, 10.9, 11.4, 18.2, 25.6]) { creakOn(t, out, at); mix(out, t.rate, thud(t.rate, 130, between(t.rng, 62, 84), 0.05), at + 0.24, between(t.rng, 0.5, 0.9), true); }
  }),
  "vorlesung-dumpf": behind("Vorlesung hinter der Tür: eine Stimme, trocken und gleichmäßig, dazwischen Kreide", 41, 0.009, (t, out) => {
    // Sätze mit Punkt: lange Pausen, der Tonfall sinkt jedes Mal gleich weit. Zweimal schreibt sie etwas an.
    for (const [at, seconds] of [[0.6, 3.1], [4.4, 2.2], [7.6, 0.9], [15.2, 3.4], [19.4, 2.6], [23.2, 1.2], [31.6, 3], [35.4, 2.4]] as const) mix(out, t.rate, murmur(t, seconds, 168), at, 0.6, true);
    for (const [from, count] of [[9.6, 15], [25.6, 17]] as const) for (let i = 0, s = from; i < count; i++, s += between(t.rng, 0.17, 0.4)) mix(out, t.rate, chalk(t.rate, t.rng), s, between(t.rng, 0.3, 0.7), true);
  }),

  "blatt-klopft": hit("Ein Blatt weht ans Fenster, als klopfte es an, und rutscht am Glas hinab", 1.3, 0.07, (b) => {
    for (const [at, gain] of [[0.02, 1], [b.pick(0.15, 0.2), 0.6]] as const) { b.add(modes(b.r, [[b.pick(860, 1020), 0.5, 0.011], [b.pick(2100, 2600), 0.2, 0.006]]), at, gain); b.add(puff(b.r, b.rng, 0.04, [1200, 5000], 0.001, 0.006), at, 0.6 * gain); }
    for (let i = 0; i < 9; i++) b.add(puff(b.r, b.rng, 0.06, [1700, b.pick(3500, 6500)], 0.006, 0.01), 0.32 + i * b.pick(0.06, 0.09), 0.3 * (1 - i / 10));
  }, 3),
  "schnee-rutscht": hit("Schnee rutscht vom Ast und fällt in Schnee", 1.9, 0.08, (b) => {
    b.add(shape(bandNoise(Math.round(0.7 * b.r), b.r, b.rng, [420, 1900]), b.r, (s) => clamp01(s / 0.45) ** 2 * clamp01((0.7 - s) / 0.2)), 0, 0.35);
    b.add(puff(b.r, b.rng, 0.9, [55, 330], 0.03, 0.12), 0.82, 1); b.add(thud(b.r, 78, b.pick(40, 48), 0.07), 0.83, 0.5);
    for (let i = 0; i < 5; i++) b.add(puff(b.r, b.rng, 0.2, [200, 1100], 0.012, 0.035), b.pick(0.95, 1.5), b.pick(0.06, 0.18));
  }, 2),
  "meise-fern": hit("Kohlmeise, weit draußen hinter Glas: hoch, tief, hoch, tief", 2.6, 0.05, (b) => {
    // Zwei fast reine Töne im Wechsel, die leichteste Vogelstimme und die erste im Jahr. Das Glas nimmt ihr die Schärfe.
    const high = b.pick(4650, 4950), low = high * b.pick(0.76, 0.79), count = Math.round(b.pick(4, 6)), voice = silence(b.t);
    for (let i = 0; i < count * 2; i++) {
      const up = i % 2 === 0, at = Math.floor(i / 2) * 0.36 + (up ? 0 : 0.15), length = up ? 0.09 : 0.14, tone = new Float32Array(Math.round(length * b.r)); let phase = 0;
      for (let k = 0; k < tone.length; k++) { const x = k / tone.length; phase += ((up ? high : low) * (1.02 - 0.035 * x)) / b.r; tone[k] = Math.sin(2 * Math.PI * phase) * Math.sin(Math.PI * x) ** 0.8; }
      mix(voice, b.r, tone, at, (up ? 0.7 : 1) * (0.7 + 0.3 * Math.min(1, i / 3)));
    }
    b.add(voice, 0, 1);
    // Antworten von Haus und Baum, jede dumpfer
    for (const [late, gain] of [[0.045, 0.4], [0.11, 0.3], [0.19, 0.2], [0.29, 0.12]] as const) b.add(filter(voice.slice(), b.r, "low", 4600 - 6000 * late), late, gain);
  }, 3),

  "aushang-raschelt": hit("Zettel am Aushang heben sich im Zug und legen sich wieder", 1.5, 0.05, (b) => {
    for (let i = 0; i < 9; i++) b.add(puff(b.r, b.rng, 0.12, [900, b.pick(3000, 6200)], b.pick(0.008, 0.03), b.pick(0.01, 0.026)), 0.1 + 1.05 * (i / 9) + b.pick(0, 0.06), 0.55 * Math.sin((Math.PI * (i + 1)) / 10));
    b.add(modes(b.r, [[b.pick(420, 520), 0.5, 0.01]]), 1.22, 0.3);
  }, 3),
  "klinke-gesperrt": hit("Verschlossen: Die Klinke geht hinunter, die Tür ruckt gegen den Riegel, die Klinke federt zurück", 0.9, 0.24, (b) => {
    click(b, 0, 0.5, 880); clack(b, 0.1, 0.55, 430, 0.035);
    b.add(thud(b.r, 155, b.pick(84, 92), 0.04), 0.2, 0.9); b.add(modes(b.r, [[225, 0.4, 0.04], [372, 0.25, 0.028]]), 0.2, 0.6); clack(b, 0.215, 0.3, 520, 0.04);
    b.add(thud(b.r, 165, 96, 0.03), 0.33, 0.35); click(b, 0.52, 0.45, 760); clack(b, 0.55, 0.22, 470, 0.03);
  }, 2),
  "gutta-pfeift": hit("Hinter der Tür pfeift jemand den Anfang des Lieds vom Platz. Falsch, aber gut gelaunt", 3.7, 0.07, (b) => {
    const out = silence(b.t); let phase = 0, hz = WHISTLE_ROOT, at = 0.03;
    const notes = GUTTA_TUNE.map(([step, beats]) => { const from = at; at += beats * WHISTLE_BEAT * b.pick(0.94, 1.06); return { from, to: at, hz: step === null ? 0 : WHISTLE_ROOT * 2 ** ((step + b.pick(-0.12, 0.12)) / 12) }; });
    const breath = bandNoise(out.length, b.r, b.rng, [900, 2200]);
    for (let i = 0; i < out.length; i++) {
      const s = i / b.r, note = notes.find((n) => s < n.to); if (!note?.hz || s < 0.03) continue;
      const x = s - note.from, last = note === notes.at(-1), wobble = last ? 0.011 * Math.sin(2 * Math.PI * 5.6 * x) * clamp01(x / 0.15) : 0;
      // Die Lippen rutschen von Ton zu Ton.
      hz += (note.hz - hz) * (1 - Math.exp(-1 / (0.014 * b.r))); phase += (hz * (1 + wobble)) / b.r;
      const open = clamp01(x / 0.03) * clamp01((note.to - s) / 0.05); out[i] = open * (Math.sin(2 * Math.PI * phase) + 0.07 * breath[i]!);
    }
    b.add(filter(filter(out, b.r, "low", 1300), b.r, "low", 1700), 0, 1);
  }, 3),
};
/** Ein Stuhl rückt über Dielen */
function creakOn(t: Take, out: Float32Array, at: number): void {
  const part = silence(t, 0.4);
  creak({ r: t.rate, rng: t.rng, t, pick: (a, b) => between(t.rng, a, b), add: (x, s, gain) => mix(part, t.rate, x, s, gain) }, 0, 0.24, 190, 0.5, () => 0.018);
  mix(out, t.rate, part, at, 1, true);
}
