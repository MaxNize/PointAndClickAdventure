// Klänge der zweiten Hälfte des Prologs: der Splitter, wie er klingt, in den Handschuh und in die Tasche kommt, Reginas Lampe
// und das Ende der goldenen Naht. Wann sie erklingen, steht in world3d/<raum>/sounds.json.
import { bandNoise, clamp01, mix, modes, puff, shape, silence, thud } from "../dsp.ts";
import { click, creak, hit, type Brush } from "./hits.ts";
import type { BlockSet } from "./types.ts";

/** Hier liegt der Splitter im Handschuh (s) */
export const LANDS_AT = 0.09;
/** Hier fällt er in die Tasche, und hier liegt die Klappe wieder darauf (s) */
export const POCKET_AT = 0.52, SHUT_AT = 0.86;
/** Die zwei Züge am Rad des Dochts, von und bis (s ab Beginn der Drehung), und wie oft es dabei rastet. Aus Reginas Clip `lampe-loeschen` */
export const WICK_TURNS = [{ from: 0.02, to: 0.38, clicks: 6 }, { from: 0.52, to: 0.85, clicks: 4 }] as const;
/** Der letzte Hauch der Flamme. So lange braucht sie im Bild zum Verlöschen (zimmer/lampe.json). */
export const LAST_BREATH = 1.8;
/** So lange leuchtet die Naht noch, dann bricht ihr Ton ab (s). */
export const SEAM_GONE = 1.8;

/** Teiltöne eines Trinkglases, je höher, desto kürzer. Keiner liegt nah bei einem anderen, sonst schwebte es wie ein Puls. */
const GLASS = [
  { ratio: 1, sides: [0.55, 0.48], decay: 1.9, rise: 0.11 }, { ratio: 2.32, sides: [0.26, 0.38], decay: 1.7, rise: 0.06 }, { ratio: 4.25, sides: [0.24, 0.13], decay: 1.15, rise: 0.035 },
  { ratio: 6.63, sides: [0.07, 0.12], decay: 0.6, rise: 0.02 }, { ratio: 9.38, sides: [0.05, 0.03], decay: 0.3, rise: 0.012 },
] as const;
/** a, die Quinte über dem d der Schrift */
const GLASS_HZ = 880;

/** Dieselben fünf Töne wie unter der Schrift (`schrift-waechst`). Dort wächst der Klang aus der Tiefe, hier geht die Tiefe zuerst, und nur die dünnste Linie bleibt. */
const SEAM = [{ hz: 73.4, gain: 0.55, until: 1.2 }, { hz: 110, gain: 0.45, until: 1.35 }, { hz: 146.8, gain: 0.5, until: 1.6 }, { hz: 220, gain: 0.4, until: 2.2 }, { hz: 293.7, gain: 0.42, until: 9 }] as const;

/** Leder gibt nach: weiches Reiben, dazu ein paar winzige Rucke */
function leather({ r, rng, add, pick }: Brush, at: number, seconds: number, gain: number): void {
  add(puff(r, rng, seconds, [220, 1500], seconds * 0.35, seconds * 0.22), at, gain);
  for (let i = 0; i < 9 * seconds * 4; i++) add(modes(r, [[pick(340, 620), 0.5, 0.006], [pick(900, 1400), 0.2, 0.004]]), at + seconds * pick(0.1, 0.8), gain * pick(0.05, 0.22));
}
/** Stein trifft Leder: ein kurzer, fast stummer Stoß. Der Handschuh dämpft, deshalb klingt nichts nach. */
function stone({ r, rng, add }: Brush, at: number, gain: number): void {
  add(thud(r, 260, 150, 0.018), at, gain);
  add(modes(r, [[1240, 0.3, 0.006], [2870, 0.16, 0.004]]), at, 0.5 * gain);
  add(puff(r, rng, 0.05, [500, 2600], 0.002, 0.01), at, 0.35 * gain);
}

export const ENDING: BlockSet = {
  // Kein Anschwellen, kein Puls, keine Terz: ein Mineral, das Licht freigibt, kein Wesen.
  "splitter-klingt": { ...hit("Der Splitter: ein Glas, einmal angestrichen, klingt lange und ruhig aus", 8, 0.09, () => {}), render(t) {
    return [0, 1].map((right) => {
      const out = silence(t);
      for (const { ratio, sides, decay, rise } of GLASS) mix(out, t.rate, shape(modes(t.rate, [[GLASS_HZ * ratio, sides[right]!, decay]], 7.9), t.rate, (s) => Math.sin((Math.PI / 2) * Math.min(1, s / rise)) ** 2), 0, 1);
      // Der Finger auf dem Rand: ein Hauch Reibung, vorbei, sobald der Ton steht
      mix(out, t.rate, shape(bandNoise(Math.round(0.2 * t.rate), t.rate, t.rng, [2600, 9000]), t.rate, (s) => Math.sin((Math.PI * s) / 0.2) ** 2), 0, 0.07);
      return shape(out, t.rate, (s) => clamp01((7.9 - s) / 1.5));
    });
  } },
  "splitter-in-handschuh": hit("Der Splitter liegt im Handschuh: Stein auf Leder, die Finger schließen sich", 0.9, 0.1, (b) => {
    leather(b, 0, 0.2, 0.5); stone(b, LANDS_AT, 0.8); stone(b, LANDS_AT + 0.075, 0.25); leather(b, 0.22, 0.55, 1.1);
  }),
  "splitter-eingesteckt": hit("Der Splitter gleitet in die Ledertasche, die Klappe legt sich darüber", 1.4, 0.085, (b) => {
    leather(b, 0, 0.3, 0.9);
    for (let i = 0; i < 26; i++) b.add(puff(b.r, b.rng, 0.03, [500, b.pick(1600, 3400)], 0.002, b.pick(0.003, 0.008)), 0.2 + (POCKET_AT - 0.22) * (i / 26), b.pick(0.25, 0.7));
    stone(b, POCKET_AT, 0.6); b.add(thud(b.r, 150, 88, 0.03), POCKET_AT, 0.5);
    b.add(thud(b.r, 180, 112, 0.022), SHUT_AT, 0.55); leather(b, SHUT_AT - 0.02, 0.4, 1);
  }),

  "docht-dreht": hit("Öllampe: Das kleine Metallrad dreht den Docht herunter, in zwei Zügen", 1.1, 0.09, (b) => {
    for (const { from, to, clicks } of WICK_TURNS) {
      for (let i = 0; i < clicks; i++) { const x = (i + 0.5) / clicks; click(b, from + (to - from) * (0.5 - Math.sin(Math.asin(1 - 2 * x) / 3)), b.pick(0.55, 0.8) * (0.55 + 0.45 * Math.sin(Math.PI * x)), b.pick(2150, 2400), 0.005); }
      creak(b, from, to, 1250, 0.05, () => 0.014);
    }
  }),
  "flamme-erlischt": hit("Öllampe: Die Flamme zieht sich zurück, ein letzter Hauch, der Docht knistert nach", 2.6, 0.05, (b) => {
    const { r, rng, add } = b, air = (band: [number, number], f: (s: number) => number) => shape(bandNoise(Math.round(2.3 * r), r, rng, band), r, f);
    // Sie brennt tief und wird dünner: Die Tiefen gehen zuerst, übrig bleibt Luft.
    add(air([140, 620], (s) => Math.min(1, s / 0.6) * clamp01((1.75 - s) / 1.3) ** 1.3), 0, 0.5);
    add(air([700, 2600], (s) => Math.min(1, s / 0.7) * clamp01((LAST_BREATH + 0.05 - s) / 1.3)), 0, 0.3);
    add(puff(r, rng, 0.5, [320, 1500], 0.12, 0.09), LAST_BREATH - 0.2, 0.42);
    for (const [at, gain] of [[1.98, 0.3], [2.09, 0.14], [2.31, 0.18]] as const) add(puff(r, rng, 0.02, [1800, 6500], 0.0004, 0.002), at, gain);
  }),

  "naht-verklingt": { ...hit("Die goldene Naht: der Klang der Schrift, sehr leise. Er wird dünner und bricht mit dem Licht ab", 2, 0.05, () => {}), render(t) {
    return [-0.13, 0.13].map((off) => {
      const out = silence(t);
      for (const { hz, gain, until } of SEAM) for (let i = 0; i < out.length; i++) { const s = i / t.rate; out[i] = out[i]! + gain * clamp01((until - s) / 0.9) * Math.sin(2 * Math.PI * (hz + off) * s); }
      return shape(out, t.rate, (s) => Math.sin((Math.PI / 2) * Math.min(1, s / 0.5)) ** 2 * clamp01((SEAM_GONE - s) / 0.03));
    });
  } },
};
