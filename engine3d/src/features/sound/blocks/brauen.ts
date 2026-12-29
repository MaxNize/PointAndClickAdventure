// Klänge beim Brauen am Kessel: Was in den Sud fällt, wie er etwas abstößt und wie er sich klärt. Jede Zutat klingt nach ihrem Stoff.
// Ob sie die richtige ist, hört man erst an der Antwort des Suds.
import { puff, thud } from "../dsp.ts";
import { hit, type Brush } from "./hits.ts";
import { gurgle } from "./kesselspiele.ts";
import { drop } from "./loops.ts";
import { air } from "./woche2.ts";
import type { BlockSet } from "./types.ts";

/** Hier fallen die fünf Pilze und die sieben Tautropfen auf den Sud (s). Das Bild richtet sich danach. */
export const MUSHROOMS_AT = [0, 0.15, 0.27, 0.46, 0.59] as const;
export const DEW_AT = [0, 0.17, 0.31, 0.5, 0.62, 0.83, 1.06] as const;
/** Der Strahl des Tranks reißt ab (s). */
export const POURED_AT = 0.6;

/** Der Sud kommt zur Ruhe: immer weniger, immer kleinere Blasen, der Dampf zieht ab */
function settles(b: Brush): void {
  gurgle(b, 0, 0.55, 34, [230, 620], 0.42, (x) => 1 - 0.5 * x); gurgle(b, 0.4, 0.8, 26, [420, 1100], 0.24, (x) => (1 - x) ** 1.4);
  air(b, 0, 1.5, [380, 1700], 0.4, (x) => Math.min(1, x / 0.12) * (1 - x) ** 2);
}

export const BREWING: BlockSet = {
  "trank-fliesst": hit("Ein Trank fließt in dünnem Strahl in den Sud, zwei Tropfen kommen nach", 1.1, 0.16, (b) => {
    air(b, 0, POURED_AT, [380, 1900], 0.4, (x) => Math.min(1, x / 0.1, (1 - x) / 0.25)); gurgle(b, 0, POURED_AT, 64, [300, 1250], 0.42, (x) => Math.min(1, x / 0.08, (1 - x) / 0.2));
    for (const [at, gain] of [[0.73, 0.4], [0.91, 0.24]] as const) b.add(drop(b.r, b.pick(480, 620), 0.018), at, gain);
  }, 2),
  "pilze-plumpsen": hit("Fünf Pilze plumpsen nacheinander in den dicken Sud", 1.2, 0.2, (b) => {
    for (const at of MUSHROOMS_AT) {
      const gain = b.pick(0.65, 1), hz = b.pick(150, 230);
      b.add(thud(b.r, hz * 1.5, hz * 0.7, 0.026), at, 0.6 * gain); b.add(drop(b.r, hz * 1.25, 0.034), at + 0.022, 0.8 * gain); b.add(puff(b.r, b.rng, 0.09, [300, 1500], 0.002, 0.014), at, 0.5 * gain);
      gurgle(b, at + 0.04, 0.16, 5, [320, 800], 0.24 * gain, (x) => 1 - x);
    }
  }, 2),
  "mondtau-tropft": hit("Tau tropft einzeln auf den Sud, sehr leise", 1.4, 0.08, (b) => {
    for (const at of DEW_AT) { const hz = b.pick(1080, 1480), gain = b.pick(0.55, 1); b.add(drop(b.r, hz, 0.011), at, gain); b.add(drop(b.r, hz * 0.52, 0.02), at + 0.012, 0.5 * gain); b.add(puff(b.r, b.rng, 0.014, [1200, 5000], 0.0006, 0.0025), at, 0.3 * gain); }
  }, 2),
  "kraut-legt-sich": hit("Ein Krautzweig legt sich raschelnd auf den Sud und saugt sich voll", 1.1, 0.12, (b) => {
    for (let i = 0; i < 30; i++) b.add(puff(b.r, b.rng, 0.03, [1100, b.pick(2800, 6500)], 0.001, b.pick(0.002, 0.007)), 0.34 * b.rng() ** 1.3, b.pick(0.15, 0.6));
    air(b, 0.02, 0.4, [900, 4200], 0.3, (x) => (1 - x) ** 1.5 * Math.min(1, x / 0.15)); air(b, 0.16, 0.6, [260, 1000], 0.42, (x) => Math.sin(Math.PI * x) ** 1.5); gurgle(b, 0.3, 0.6, 12, [380, 1000], 0.24, (x) => 1 - x);
  }, 2),
  "sud-stoesst-ab": hit("Der Sud stößt etwas ab: eine dicke Blase, ein weicher Puff, Schaum zischelt", 1.1, 0.2, (b) => {
    b.add(drop(b.r, b.pick(100, 118), 0.07), 0, 0.9); b.add(thud(b.r, 130, 68, 0.06), 0.09, 0.7); b.add(puff(b.r, b.rng, 0.5, [110, 750], 0.022, 0.075), 0.08, 1); b.add(puff(b.r, b.rng, 0.4, [900, 2600], 0.03, 0.06), 0.1, 0.2);
    for (let i = 0; i < 40; i++) b.add(puff(b.r, b.rng, 0.02, [1700, b.pick(3500, 7500)], 0.0004, b.pick(0.001, 0.003)), 0.16 + 0.75 * b.rng() ** 1.7, b.pick(0.04, 0.16));
  }, 3),
  "trank-gelungen-a": hit("Der Sud klärt sich: Die Blasen werden weniger, der Dampf atmet aus, ein letzter runder Tropfen, Ruhe", 2.2, 0.15, (b) => {
    settles(b); b.add(drop(b.r, 262, 0.05), 1.5, 0.6); b.add(drop(b.r, 530, 0.022), 1.515, 0.2);
  }),
};
