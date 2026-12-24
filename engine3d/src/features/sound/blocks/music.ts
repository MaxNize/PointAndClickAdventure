// Leise Musik je Raum. Ein gemeinsames Thema im Dreivierteltakt, das jeder Raum anders trägt: Tonart, Tempo, Dichte, Klang.
// 16 Takte Spieluhr über tiefen Flächen, danach 8 Takte nur Flächen. Alles läuft über das Schleifenende hinaus weiter.
import { between, createRng, filter, mix, modes, silence, type Take } from "../dsp.ts";
import type { Block, BlockSet } from "./types.ts";

const MODES = { moll: [0, 2, 3, 5, 7, 8, 10], dorisch: [0, 2, 3, 5, 7, 9, 10], dur: [0, 2, 4, 5, 7, 9, 11], lydisch: [0, 2, 4, 6, 7, 9, 11] } as const;
/** Stufe des Grundtons je Takt, dazu drei Viertel Melodie in Stufen ab dem Grundton der Tonart. `null` = Pause */
const THEME: readonly [chord: number, bar: readonly (number | null)[]][] = [
  [0, [4, null, 2]], [5, [5, null, 2]], [2, [6, null, 4]], [6, [3, null, null]],
  [0, [4, null, 2]], [5, [5, null, 7]], [3, [7, 5, 3]], [4, [4, null, null]],
  [5, [7, null, 5]], [2, [6, null, 4]], [3, [5, null, 3]], [0, [4, null, 2]],
  [5, [2, null, 5]], [6, [3, null, 6]], [3, [5, 3, 1]], [0, [0, null, null]],
  [0, []], [5, []], [3, []], [0, []], [5, []], [2, []], [3, []], [0, []],
];
type Song = {
  about: string; /** Grundton als MIDI-Nummer */ root: number; mode: keyof typeof MODES; /** Viertel je Minute */ bpm: number;
  /** Lautstärke der Spieluhr, der Begleitung und der Flächen */ box: number; harp: number; pad: number;
  /** Nachklang der Spieluhr in Sekunden */ ring: number; /** Takte, in denen die Melodie schweigt */ rests?: readonly number[]; /** mechanisches Ticken je Viertel */ tick?: number;
};
/** Der erste Anschlag liegt kurz nach der Schleifengrenze, damit sie selbst still bleibt. */
const LEAD = 0.1;
const MUSIC_RATE = 24000, BEATS = THEME.length * 3;
const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

function song(s: Song): Block {
  const beat = 60 / s.bpm, scale = MODES[s.mode];
  const note = (step: number) => s.root + 12 * Math.floor(step / 7) + scale[((step % 7) + 7) % 7]!;
  return {
    kind: "music", about: s.about, seconds: BEATS * beat, level: 0.03, rate: MUSIC_RATE,
    render(t: Take) {
      const box = silence(t), pads = [silence(t), silence(t)], left = silence(t), right = silence(t), rng = createRng(7);
      THEME.forEach(([chord, bar], b) => {
        const at = b * 3 * beat + LEAD;
        if (!s.rests?.includes(b)) bar.forEach((step, i) => { if (step !== null) boxNote(box, t.rate, hz(note(step) + 24), at + i * beat + between(rng, 0, 0.018), s.box * between(rng, 0.75, 1), s.ring); });
        // Begleitung: gebrochener Dreiklang auf 2 und 3, eine Oktave tiefer
        if (s.harp && bar.length) [2, 4].forEach((third, i) => boxNote(box, t.rate, hz(note(chord + third) + 12), at + (i + 1) * beat + between(rng, 0, 0.02), s.harp * between(rng, 0.7, 1), s.ring * 0.7));
        if (s.tick) for (let i = 0; i < 3; i++) mix(box, t.rate, modes(t.rate, [[i ? 1750 : 1300, 0.6, 0.006], [3900, 0.2, 0.003]]), at + i * beat, s.tick * (i ? 0.6 : 1), true);
        const low = chord > 3 ? chord - 7 : chord;
        [low - 7, low, low + 2, low + 4].forEach((step, k) => { for (const side of [0, 1]) padNote(pads[side]!, t, hz(note(step)), at, 3 * beat, (s.pad * [0.5, 0.32, 0.24, 0.24][k]!) / 2, side ? 1.0016 : 0.9984); });
      });
      for (const p of pads) filter(p, t.rate, "low", 900, 0.6, true);
      // Spieluhr etwas rechts der Mitte und im Raum verteilt: rechts 7 ms später
      mix(left, t.rate, pads[0]!, 0, 1, true); mix(right, t.rate, pads[1]!, 0, 1, true);
      mix(left, t.rate, box, 0.007, 0.8, true); mix(right, t.rate, box, 0, 1, true);
      return [left, right];
    },
  };
}
/** Zinke einer Spieluhr: fast reiner Ton, kurzer heller Anriss */
function boxNote(out: Float32Array, rate: number, f: number, at: number, gain: number, ring: number): void {
  mix(out, rate, modes(rate, [[f, 1, ring], [f * 2.003, 0.16, ring * 0.5], [f * 6.27, 0.12, 0.03], [f * 4.02, 0.05, ring * 0.2]], ring * 5), at, gain * 0.3, true);
}
/** Tiefe Fläche: blüht über den Takt hinweg auf und überlappt mit der nächsten */
function padNote(out: Float32Array, t: Take, f: number, at: number, bar: number, gain: number, detune: number): void {
  const total = bar * 1.9, part = new Float32Array(Math.round(total * t.rate)), w = (2 * Math.PI * f * detune) / t.rate;
  // Drehzeiger statt Sinus je Wert: a läuft mit dem Ton, h mit der Hüllkurve
  const [ca, sa, ch, sh] = [Math.cos(w), Math.sin(w), Math.cos(Math.PI / part.length), Math.sin(Math.PI / part.length)];
  let a = 1, b = 0, h = 1, g = 0;
  for (let i = 0; i < part.length; i++) {
    part[i] = g * g * b * (1 + 0.6 * a + 0.12 * (3 - 4 * b * b));
    [a, b, h, g] = [a * ca - b * sa, a * sa + b * ca, h * ch - g * sh, h * sh + g * ch];
  }
  mix(out, t.rate, part, at - bar * 0.45, gain * 0.3, true);
}

export const MUSIC: BlockSet = {
  "musik-daemmerung": song({ about: "Warme Spieluhr am Abend, d-Moll", root: 50, mode: "moll", bpm: 66, box: 0.8, harp: 0.3, pad: 1, ring: 0.55 }),
  "musik-uhrwerk": song({ about: "Mechanisch und dunkel, Melodie nur in Bruchstücken, h-Moll", root: 47, mode: "moll", bpm: 76, box: 0.6, harp: 0.35, pad: 1.2, ring: 0.3, tick: 0.35, rests: [2, 3, 6, 7, 9, 11, 13] }),
  "musik-kuppel": song({ about: "Weit und feierlich, langsam, F-Dur lydisch", root: 53, mode: "lydisch", bpm: 58, box: 0.75, harp: 0.25, pad: 1.1, ring: 0.8 }),
  "musik-weite": song({ about: "Sehr sparsam, viel Raum, e-dorisch", root: 52, mode: "dorisch", bpm: 54, box: 0.6, harp: 0, pad: 1.2, ring: 0.9, rests: [1, 3, 5, 7, 9, 11, 13] }),
  "musik-vorspiel": song({ about: "Kleiner Theaterwalzer, G-Dur", root: 55, mode: "dur", bpm: 92, box: 0.75, harp: 0.5, pad: 0.7, ring: 0.42 }),
};
