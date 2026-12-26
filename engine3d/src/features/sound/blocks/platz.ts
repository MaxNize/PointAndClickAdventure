// Klang vom Platz am Incendium: das Lied vom Bauern, wie es über den Platz weht. Niemand singt, man hört nur die Töne.
import { silence } from "../dsp.ts";
import { fire, loop } from "./loops.ts";
import type { BlockSet } from "./types.ts";

/** Halbtöne über dem Grundton und Länge in Schlägen, vier Zeilen wie im Lied. `null` ist die Pause zum Luftholen. */
export const SONG: readonly (readonly [step: number | null, beats: number])[] = [
  [0, 1], [3, 1], [3, 0.5], [5, 0.5], [7, 1.5], [null, 0.5], [7, 1], [5, 1], [3, 1], [2, 1.5], [null, 0.5],
  [0, 1], [3, 1], [3, 0.5], [5, 0.5], [7, 1.5], [null, 0.5], [10, 1], [7, 0.5], [5, 0.5], [3, 1], [0, 2.5], [null, 5.5],
];
const BEAT = 0.62, ROOT = 293.66, TOTAL = SONG.reduce((s, [, beats]) => s + beats, 0);

export const SQUARE: BlockSet = {
  // Mit `feuer` vier Feuer, die nie zugleich knacken. Verschieden lang, damit sich auch ihr Zusammenspiel nicht wiederholt.
  "feuer-2": fire("Zweites Feuer am Platz, knackt für sich", 8.7),
  "feuer-3": fire("Drittes Feuer am Platz, knackt für sich", 7.4),
  "feuer-4": fire("Viertes Feuer am Platz, knackt für sich", 9.3),
  "lied-fern": loop("Ein Kinderlied, weit weg über einem Platz: nur die Töne, keine Stimme", TOTAL * BEAT, 0.052, (t, out) => {
    let at = 0;
    const tones = silence(t);
    for (const [step, beats] of SONG) {
      const from = Math.round(at * BEAT * t.rate), long = beats * BEAT * 1.15, hz = step === null ? 0 : ROOT * 2 ** (step / 12);
      at += beats;
      if (step === null) continue;
      for (let i = 0; i < long * t.rate; i++) {
        const s = i / t.rate, shape = Math.min(1, s / 0.07) * Math.min(1, (long - s) / 0.16), turn = 2 * Math.PI * hz * s + 0.035 * hz * 0.02 * Math.sin(2 * Math.PI * 5.1 * s);
        tones[(from + i) % tones.length]! += shape * (Math.sin(turn) + 0.22 * Math.sin(2 * turn) + 0.07 * Math.sin(3 * turn));
      }
    }
    // Zwei späte Antworten der Mauern machen es fern.
    for (const [late, gain] of [[0, 1], [0.21, 0.45], [0.47, 0.25]] as const) { const n = Math.round(late * t.rate); for (let i = 0; i < out.length; i++) out[(i + n) % out.length]! += gain * tones[i]!; }
  }),
};
