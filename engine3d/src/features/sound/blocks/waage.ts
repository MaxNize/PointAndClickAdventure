// Klänge der Waage im Zimmer (Kapitel 1). Die Klangfarbe ist nach Hörproben angenommen. Der Balken schwingt mit 0,9 Hz aus, die Ketten
// klirren bei jedem Ausschlag. Wer die Federn in beigabe.json ändert, ändert SWING, TIPS_AT und `after` mit (waageKlang.test.ts).
import { bandNoise, modes, puff, shape, thud, type Mode } from "../dsp.ts";
import { click, hit, type Brush } from "./hits.ts";
import type { BlockSet } from "./types.ts";

/** Vom Auflegen bis zum Aufsetzen: So lange sinkt das Ding auf die Schale (s). */
export const LANDS_AT = 0.19;
/** Schwingungen des Balkens je Sekunde, Beginn der Bewegung ab dem Aufsetzen (s): Er folgt dem Gewicht sofort, also schon vorher. */
export const SWING = 0.9, TIPS_AT = -LANDS_AT;
/** Vom Aufsetzen, bis der Balken ruht und der Zeiger antippt (s) */
const RESTS_AFTER = 3.6;
/** Sechs Ketten, jede mit eigenem Ton: Dieselben Ketten klirren immer wieder, nicht jedes Mal neue. */
const LINKS = [2870, 3410, 4180, 2560, 3730, 4620];
/** Ein Kettenglied schlägt ans nächste. */
function link(b: Brush, at: number, gain: number): void {
  const hz = LINKS[Math.floor(b.rng() * LINKS.length)]! * b.pick(0.988, 1.012), ring = b.pick(0.011, 0.028);
  b.add(modes(b.r, [[hz, 0.6, ring], [hz * 1.47, 0.32, ring * 0.55], [hz * 2.23, 0.14, ring * 0.3]]), at, gain * b.pick(0.35, 1) ** 2);
  b.add(puff(b.r, b.rng, 0.008, [2200, 8500], 0.0003, 0.0011), at, gain * 0.16);
}
/** Ausklingender Ton, der weich einsetzt (`rise` s) und am Ende ganz verschwindet, statt abzureißen */
const tone = (b: Brush, list: readonly Mode[], seconds: number, rise: number) => shape(modes(b.r, list, seconds), b.r, (s) => Math.sin((Math.PI / 2) * Math.min(1, s / rise, (seconds - s) / 0.8)) ** 2);
/** Beim Aufsetzen strafft es alle Ketten, danach klirrt es bei jedem Ausschlag weniger. */
function chains(b: Brush, counts: readonly number[], gain: number): void {
  counts.forEach((count, i) => {
    const at = i ? TIPS_AT + (i - 0.5) / (2 * SWING) : 0.02, wide = i ? 0.2 : 0.3;
    for (let k = 0; k < count; k++) link(b, at + wide * ((k + b.rng()) / count) ** 1.3, gain * 0.72 ** i);
  });
}
/** Die Schneide reibt im Lager, am lautesten, wenn der Balken am schnellsten ist. */
const pivot = (b: Brush, band: [number, number], gain: number) =>
  b.add(shape(bandNoise(Math.round(2.9 * b.r), b.r, b.rng, band), b.r, (s) => Math.sin(2 * Math.PI * SWING * (s - TIPS_AT)) ** 2 * Math.exp(-s / 0.75) * Math.min(1, (2.9 - s) / 0.2)), 0, gain);

export const SCALES: BlockSet = {
  "waage-legt-auf-a": { ...hit("Waage: Ein Ding kommt auf die Schale, das Blech summt kurz, feine Ketten klirren, der Balken pendelt aus", 3.6, 0.12, (b) => {
    b.add(thud(b.r, 210, 112, 0.026), 0, 0.75); b.add(puff(b.r, b.rng, 0.14, [260, 1500], 0.003, 0.02), 0, 0.5);
    // Zwei dicht benachbarte Töne je Eigenform: Die Schale ist von Hand getrieben und schwebt deshalb leicht.
    b.add(modes(b.r, [[612, 0.5, 0.17], [619, 0.4, 0.15], [1431, 0.2, 0.09], [1448, 0.14, 0.08], [2390, 0.08, 0.04]]), 0.003, 0.3);
    chains(b, [9, 6, 4, 3, 2, 1], 0.42); pivot(b, [900, 3200], 0.035);
  }, 3), after: LANDS_AT },
  "waage-gleich-a": { ...hit("Waage steht gleich: Der Zeiger tippt an, ein kleiner klarer Ton aus Messing", 3, 0.075, (b) => {
    click(b, 0, 0.14, 1650, 0.007);
    b.add(tone(b, [[1174.7, 0.6, 0.48], [1177.1, 0.34, 0.45], [2954, 0.13, 0.2], [2963, 0.08, 0.18], [587.3, 0.2, 0.42], [5210, 0.035, 0.07]], 2.8, 0.005), 0.045, 0.6);
  }), after: LANDS_AT + RESTS_AFTER },
};
