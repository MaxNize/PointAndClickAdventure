// Klänge von Bibliothek und Magazin: Papier, Buchrücken, die Gittertür und der Leuchtstein in Vitas Hand. Das Magazin lebt von
// der Stille, deshalb ist fast alles hier leiser als ein Schritt. Wann etwas erklingt, steht in world3d/<raum>/sounds.json.
import { bandNoise, between, clamp01, metal, mix, modes, puff, shape, squeal, thud, type Rng, type Take } from "../dsp.ts";
import { clack, click, creak, hit, type Brush } from "./hits.ts";
import { wide } from "./journey.ts";
import { bed, loop } from "./loops.ts";
import type { BlockSet } from "./types.ts";

/**
 * Teiltöne des Leuchtsteins in Hertz, in drei Schichten. Jedes falsche Regal nimmt die oberste weg, zuletzt bleibt die Tiefe.
 * Er ist ein Stein, der Licht abgibt, kein Wesen: Die Töne stehen still, ohne Puls, ohne Atem, und sinken beim Verlöschen nicht ab.
 */
export const STONE = { grund: [330, 495], mitte: [990, 1320], hell: [2310, 3300] } as const;
/** So lange braucht sein Licht zum Verlöschen (s, `offMs` in magazin/szenen.json). Dann fällt der letzte Rest weg. */
export const STONE_OUT = 1.5;

/** Dauerton mit ganzer Zahl Schwingungen je Schleife. Der zweite Ton ist leiser. */
function still(t: Take, out: Float32Array, tones: readonly number[]): void {
  const seconds = t.length / t.rate;
  for (const [k, hz] of tones.entries()) for (let i = 0; i < out.length; i++) out[i] = out[i]! + (k ? 0.45 : 1) * Math.sin((2 * Math.PI * Math.round(hz * seconds) * i) / t.length);
}
/** Ein Blatt oder ein Einband gibt irgendwo im Regal nach */
const paper = (rate: number, rng: Rng) => puff(rate, rng, 0.5, [1500, between(rng, 3600, 6500)], between(rng, 0.05, 0.14), between(rng, 0.03, 0.07));
/** Die Stäbe des Gitters zittern nach, jeder für sich */
const bars = (b: Brush, at: number, gain: number, count: number) => {
  for (let i = 0; i < count; i++) b.add(metal(b.r, b.rng, b.pick(640, 1180), 0.07, 5), at + i * b.pick(0.045, 0.085), gain / (1 + i * 0.7));
};
/** Finger über Buchrücken: je Rücken ein kleiner, stumpfer Schlag */
const spines = (b: Brush, at: number, count: number, gain: number) => {
  for (let i = 0, s = at; i < count; i++, s += b.pick(0.055, 0.085)) {
    b.add(modes(b.r, [[b.pick(380, 560), 0.6, 0.012], [b.pick(900, 1300), 0.25, 0.006]]), s, gain * b.pick(0.6, 1));
    b.add(puff(b.r, b.rng, 0.05, [700, 2800], 0.004, 0.012), s, 0.5 * gain);
  }
};

export const STACKS: BlockSet = {
  "raumton-bibliothek": wide("Bibliothek: Bücher schlucken alles, ab und zu gibt irgendwo Papier nach", 29, 0.008, (t, out, right) => {
    bed(t, out, [48, 210], 1, 1, 0.35, right * 0.25); bed(t, out, [260, 720], 0.12, 2, 0.6, 0.3 - right * 0.2);
    for (const [at, side] of [[4.6, 0], [11.9, 1], [12.3, 1], [20.4, 0], [26.1, 1]] as const) mix(out, t.rate, paper(t.rate, t.rng), at, side === right ? 0.17 : 0.05, true);
  }),
  "raumton-magazin": wide("Magazin: beinahe nichts, nur ein großer dunkler Raum", 31, 0.004, (t, out, right) => {
    bed(t, out, [36, 140], 1, 1, 0.3, right * 0.2); bed(t, out, [180, 460], 0.16, 2, 0.5, 0.4 - right * 0.2);
  }),

  "leuchtstein-grund": loop("Leuchtstein, die Tiefe: zwei stehende Töne, das Letzte, was bleibt", 8, 0.012, (t, out) => still(t, out, STONE.grund)),
  "leuchtstein-mitte": loop("Leuchtstein, die Mitte: weg nach dem zweiten falschen Regal", 8, 0.009, (t, out) => still(t, out, STONE.mitte)),
  "leuchtstein-hell": loop("Leuchtstein, der Glanz obenauf: weg nach dem ersten falschen Regal", 8, 0.006, (t, out) => still(t, out, STONE.hell)),
  "leuchtstein-erlischt": hit("Der Leuchtstein geht aus: ein feiner Sprung, der Ton wird dünn, dann schlägt die Dunkelheit zu", 2.3, 0.085, (b) => {
    const { r, rng, add } = b;
    click(b, 0, 0.5, 2310, 0.008);
    // Von oben nach unten: Jeder Ton steht auf seiner Höhe und geht für sich aus.
    for (const [hz, gain, until] of [[3300, 0.03, 0.35], [2310, 0.05, 0.5], [1320, 0.06, 0.8], [990, 0.08, 1], [495, 0.1, 1.3], [330, 0.17, STONE_OUT]] as const)
      add(shape(modes(r, [[hz, 1, 9]], until), r, (s) => Math.min(1, s / 0.03) * clamp01((until - s) / until) ** 1.2), 0, gain);
    click(b, STONE_OUT, 0.35, 1320, 0.006); add(thud(r, 96, 52, 0.09), STONE_OUT, 0.95); add(puff(r, rng, 0.5, [90, 420], 0.012, 0.07), STONE_OUT, 0.6);
  }),

  "buecher-ruecken": hit("Vita sucht am Regal: Finger über Buchrücken, ein Band kippt vor und geht zurück", 1.35, 0.1, (b) => {
    spines(b, 0, 5, 0.55);
    b.add(shape(bandNoise(Math.round(0.3 * b.r), b.r, b.rng, [500, 2400]), b.r, (s) => Math.sin((Math.PI * s) / 0.3) ** 1.4), 0.46, 0.3);
    b.add(shape(bandNoise(Math.round(0.22 * b.r), b.r, b.rng, [400, 1900]), b.r, (s) => Math.sin((Math.PI * s) / 0.22) ** 1.4), 0.84, 0.26);
    b.add(thud(b.r, 175, b.pick(88, 102), 0.03), 1.04, 0.9); b.add(puff(b.r, b.rng, 0.12, [240, 1500], 0.002, 0.022), 1.04, 0.5);
  }, 3),
  "gitter-auf": hit("Gittertür: Der Riegel fällt zurück, die Angel gibt nach, die Stäbe zittern", 1.9, 0.2, (b) => {
    clack(b, 0, 0.85, 520, 0.09); click(b, 0.09, 0.3, 1250);
    creak(b, 0.2, 1.25, 235, 0.34, (x) => 0.024 + 0.022 * x);
    b.add(shape(squeal(b.r, b.rng, 0.8, (s) => 470 - 60 * s, 0.8), b.r, (s) => Math.sin(Math.PI * Math.min(1, s / 0.8)) ** 2), 0.3, 0.04);
    bars(b, 0.05, 0.1, 5); bars(b, 1.2, 0.05, 4);
  }, 2),
  "gitter-zu": hit("Gittertür fällt in den Rahmen: Eisen auf Eisen, die Stäbe klirren aus", 1.7, 0.28, (b) => {
    b.add(thud(b.r, 150, 62, 0.08), 0, 0.9); clack(b, 0.004, 0.8, 330, 0.16); bars(b, 0.03, 0.2, 7); clack(b, 0.19, 0.4, 560, 0.05);
  }, 2),
};
