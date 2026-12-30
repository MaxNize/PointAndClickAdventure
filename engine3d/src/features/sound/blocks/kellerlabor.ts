// Klänge im Keller mit dem großen Becken: Der Abfluss gurgelt und schluckt, ein hohles Rohr, ein sehr tiefer Laut.
// Die Klangfarben sind nach Hörprobe angenommen. Wann etwas erklingt, steht in `kapitel3/world3d/kellerraum/sounds.json`.
import { bandNoise, clamp01, modes, puff, shape, thud } from "../dsp.ts";
import { hit, type Brush } from "./hits.ts";
import { gurgle } from "./kesselspiele.ts";
import { drop } from "./loops.ts";
import { air } from "./woche2.ts";
import type { BlockSet } from "./types.ts";

/** Das Rohr unter dem Becken antwortet auf alles, was hindurchgeht. */
const drain = (b: Brush, at: number, gain: number) => b.add(modes(b.r, [[94, 0.7, 0.09], [189, 0.5, 0.07], [287, 0.3, 0.05], [470, 0.14, 0.03]]), at, gain);
/** Eine große Blase steigt durch den Abfluss */
function glug(b: Brush, at: number, hz: number, gain: number): void {
  b.add(drop(b.r, hz, 0.05), at, gain); b.add(drop(b.r, hz * 2.1, 0.022), at + 0.018, 0.45 * gain); drain(b, at + 0.004, 0.3 * gain); b.add(puff(b.r, b.rng, 0.1, [250, 1200], 0.006, 0.018), at, 0.22 * gain);
  gurgle(b, at + 0.03, 0.12, 4, [330, 800], 0.24 * gain, (x) => 1 - x);
}
/** Knöchel auf Eisen, dahinter Luft: Das Rohr ist offen, seine Töne sind Vielfache des Grundtons. */
function pipe(b: Brush, at: number, gain: number, hz: number): void {
  b.add(modes(b.r, [1, 2, 3, 4, 5, 7].map((k, i) => [hz * k * b.pick(0.995, 1.005), 0.7 / (1 + 0.55 * i), 0.15 / (1 + 0.4 * i)] as const)), at, 0.55 * gain);
  b.add(modes(b.r, [[1130, 0.3, 0.035], [1870, 0.18, 0.02]]), at, 0.3 * gain); b.add(thud(b.r, 270, 140, 0.02), at, 0.6 * gain); b.add(puff(b.r, b.rng, 0.02, [600, 3000], 0.0004, 0.003), at, 0.35 * gain);
}
/** Tiefer Laut: Töne, die sich reiben und jeder für sich an- und abschwellen. Die oberen tragen ihn auf kleinen Lautsprechern. */
const DEEP = [[46, 0.8], [69.4, 0.7], [92.6, 0.8], [93.9, 0.6], [139, 0.6], [186, 0.5], [233, 0.36], [281, 0.27], [372, 0.13]] as const;
function moan(b: Brush): void {
  const { r, pick } = b, seconds = 3.9, n = Math.round(seconds * r), swells = (s: number) => Math.sin(Math.PI * clamp01(s / seconds) ** 0.75) ** 1.5, low = pick(0.95, 1.03), sink = pick(0.05, 0.09);
  for (const [hz, gain] of DEEP) {
    const speed = pick(0.35, 0.9), start = pick(0, 6.28); let phase = 0;
    b.add(Float32Array.from({ length: n }, (_, i) => { const s = i / r; phase += (hz * low * (1 - (sink * s) / seconds)) / r; return swells(s) * (0.62 + 0.38 * Math.sin(2 * Math.PI * speed * s + start)) * Math.sin(2 * Math.PI * phase); }), 0, gain);
  }
  // Atem darin, rau und unregelmäßig
  b.add(shape(bandNoise(n, r, b.rng, [90, 380]), r, (s) => swells(s) ** 1.4 * (0.7 + 0.3 * Math.sin(2 * Math.PI * (17 * s + 0.6 * Math.sin(5 * s))))), 0, 1.1);
}

/** Erst gurgelt der Abfluss, dann schluckt er den Rest (s): so spät nach demselben Anlass */
const REST_AT = 3.4;

export const CELLAR: BlockSet = {
  "becken-gurgelt": hit("Der Abfluss eines großen Beckens gurgelt lange", 3.6, 0.3, (b) => {
    air(b, 0, 3.4, [180, 850], 0.2, (x) => Math.sin(Math.PI * x ** 0.6) ** 1.2); gurgle(b, 0.05, 3.2, 90, [170, 620], 0.3, (x) => Math.sin(Math.PI * x ** 0.7));
    for (let s = 0.08; s < 3.1; s += b.pick(0.13, 0.36)) glug(b, s, b.pick(105, 185) * (1 + 0.12 * s), b.pick(0.45, 1) * Math.min(1, 0.4 + s) * Math.min(1, (3.5 - s) / 1.1));
  }, 2),
  "becken-schluckt": { after: REST_AT, ...hit("Das Becken schluckt den Rest: drei große Schlucke, ein Sog, dann hohl das Rohr", 2.3, 0.36, (b) => {
    [0, b.pick(0.27, 0.33), b.pick(0.5, 0.58)].forEach((at, i) => glug(b, at, [112, 128, 150][i]!, [0.8, 1, 0.75][i]!));
    // Sog: Luft wird mitgerissen, es wird heller und bricht ab.
    air(b, 0.6, 0.62, [280, 900], 0.55, (x) => x ** 1.4 * clamp01((1 - x) / 0.12)); air(b, 0.75, 0.47, [900, 2400], 0.32, (x) => x ** 2 * clamp01((1 - x) / 0.12)); gurgle(b, 0.65, 0.56, 34, [300, 1100], 0.35, (x) => x);
    b.add(drop(b.r, b.pick(84, 96), 0.075), 1.24, 1); drain(b, 1.25, 0.75); gurgle(b, 1.45, 0.6, 7, [260, 600], 0.18, (x) => 1 - x);
  }, 2) },
  "rohr-klopft": hit("Zwei Mal an ein hohles Rohr geklopft", 1.3, 0.24, (b) => { const hz = b.pick(148, 156); pipe(b, 0, b.pick(0.8, 1), hz); pipe(b, b.pick(0.24, 0.32), b.pick(0.7, 0.95), hz); }, 3),
  "tiefer-laut": hit("Ein sehr tiefer Laut schwillt an und sinkt zurück", 4, 0.2, moan, 3),
};
