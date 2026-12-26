// Klänge des Lehrsaals: Fensterläden, die im Takt ihres Clips zuschlagen, und das Planetenwerk unter der Decke.
import { bandNoise, between, metal, mix, modes, puff, shape, thud } from "../dsp.ts";
import { creak, hit, type Brush } from "./hits.ts";
import { bed, loop } from "./loops.ts";
import type { BlockSet } from "./types.ts";

/**
 * Sekunden im Clip `verdunkeln` (assets-src/lehrsaal-fenster-1/shut.ts): linker und rechter Laden schlagen an, der Fächer im Bogen
 * läuft von `fanFrom` bis `fanTo`. Der Klang startet mit dem Clip, deshalb steckt der Vorlauf in ihm selbst.
 */
export const SHUTTER = { left: 0.8, right: 1.04, fanFrom: 0.95, fanTo: 1.54 } as const;

/** Holz auf Stein: tiefer Schlag, kurzer Nachklang des Bretts, der Riegel klirrt, ein kleiner Rückprall */
function slam(b: Brush, at: number, gain: number, deep: number): void {
  b.add(thud(b.r, deep * 2.3, deep, 0.1), at, gain);
  b.add(modes(b.r, [[deep * 3.1, 0.45, 0.07], [deep * 5.3, 0.25, 0.045], [deep * 8.6, 0.12, 0.03]]), at, gain * 0.75);
  b.add(modes(b.r, [[1240, 0.3, 0.05], [1890, 0.16, 0.035]]), at + 0.025, gain * 0.16);
  b.add(thud(b.r, deep * 2.6, deep * 1.3, 0.045), at + 0.17, gain * 0.24);
}

export const LECTURE: BlockSet = {
  "fensterladen-zu": hit("Fensterladen: Flügel klappt auf, beide Läden schlagen an, der Fächer schließt den Bogen", 2.2, 0.42, (b) => {
    creak(b, 0.04, 0.5, 360, 0.12, (x) => 0.024 - 0.01 * x);
    b.add(shape(bandNoise(Math.round(0.6 * b.r), b.r, b.rng, [120, 620]), b.r, (s) => (s / 0.6) ** 2 * Math.min(1, (0.6 - s) / 0.02)), SHUTTER.left - 0.6, 0.22);
    slam(b, SHUTTER.left, 1, 58); slam(b, SHUTTER.right, 0.86, 64);
    for (let i = 0; i < 4; i++) b.add(modes(b.r, [[620 + i * 70, 0.4, 0.028], [1180 + i * 60, 0.2, 0.018]]), SHUTTER.fanFrom + ((SHUTTER.fanTo - SHUTTER.fanFrom) * (i + 1)) / 4, 0.12 + i * 0.05);
  }, 2),
  "fensterladen-auf": hit("Fensterladen: Der Fächer klappt zurück, die Läden schwingen auf und legen sich in die Laibung", 2.2, 0.2, (b) => {
    for (let i = 0; i < 4; i++) b.add(modes(b.r, [[860 - i * 60, 0.4, 0.026], [1420 - i * 50, 0.2, 0.016]]), 0.36 + i * 0.14, 0.3);
    creak(b, 0.86, 0.7, 330, 0.4, (x) => 0.016 + 0.012 * x);
    b.add(puff(b.r, b.rng, 0.8, [110, 600], 0.25, 0.2), 0.9, 0.4); b.add(thud(b.r, 180, 96, 0.05), 1.86, 0.55);
  }, 2),
  "planetenwerk": loop("Planetenwerk: schwere Räder wandern Zahn um Zahn, der Windfang streicht durch die Luft", 9, 0.022, (t, out) => {
    bed(t, out, [70, 260], 0.5, 9, 0.45); bed(t, out, [500, 1500], 0.12, 9, 0.85);
    // Alle 1,5 Sekunden ein Zahn, jeder dritte von einem großen Rad, dazu klingt fern der Messingring nach
    for (let i = 0; i < 6; i++) {
      const at = i * 1.5 + between(t.rng, 0, 0.03), big = i % 3 === 0;
      mix(out, t.rate, thud(t.rate, big ? 150 : 210, big ? 78 : 120, 0.04), at, big ? 0.55 : 0.3, true);
      mix(out, t.rate, metal(t.rate, t.rng, big ? 520 : 760, 0.05), at, big ? 0.16 : 0.09, true);
      if (big) mix(out, t.rate, modes(t.rate, [[392, 0.3, 0.9], [784.5, 0.14, 0.6], [1176, 0.05, 0.4]]), at + 0.02, 0.1, true);
    }
  }),
};
