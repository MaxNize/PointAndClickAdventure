// Schritte je Untergrund: Ferse, kurz danach Ballen. Vier Fassungen im Wechsel.
import { between, filter, metal, mix, modes, puff, silence, thud, type Rng, type Take } from "../dsp.ts";
import { drop } from "./loops.ts";
import type { Block, BlockSet } from "./types.ts";

type Contact = (rate: number, rng: Rng, heel: boolean) => Float32Array[];
function floor(about: string, level: number, contact: Contact, seconds = 0.45): Block {
  return {
    kind: "floor", about, seconds, variants: 4, level,
    render(t: Take) {
      const out = silence(t), roll = between(t.rng, 0.055, 0.085);
      for (const part of contact(t.rate, t.rng, true)) mix(out, t.rate, part, 0.002, 1);
      for (const part of contact(t.rate, t.rng, false)) mix(out, t.rate, part, 0.002 + roll, between(t.rng, 0.3, 0.45));
      return [out];
    },
  };
}
const scaled = (x: Float32Array, g: number) => { for (let i = 0; i < x.length; i++) x[i] = x[i]! * g; return x; };

export const FLOORS: BlockSet = {
  "boden-dielen": floor("Schritt auf Holzdielen, warm mit etwas Knarzen", 0.3, (r, rng, heel) => [
    scaled(thud(r, 170, between(rng, 88, 104), 0.035), 0.9),
    scaled(modes(r, [[between(rng, 205, 235), 0.5, 0.03], [between(rng, 410, 470), 0.3, 0.018], [between(rng, 760, 860), 0.14, 0.011]]), 0.9),
    scaled(puff(r, rng, 0.05, [500, 2600], 0.001, 0.009), heel ? 0.5 : 0.35),
  ]),
  "boden-stahl": floor("Schritt auf Stahlplatten, hart und kurz klingend", 0.28, (r, rng, heel) => [
    scaled(thud(r, 150, between(rng, 105, 120), 0.022), 0.5),
    scaled(metal(r, rng, between(rng, 300, 345), 0.05), heel ? 0.4 : 0.28),
    scaled(puff(r, rng, 0.04, [1800, 7000], 0.0005, 0.006), 0.55),
  ]),
  "boden-rost": floor("Schritt auf Gitterrost, hell scheppernd mit Hohlraum darunter", 0.3, (r, rng, heel) => {
    const rattle = new Float32Array(Math.round(0.3 * r));
    for (let i = 0; i < 5; i++) mix(rattle, r, metal(r, rng, between(rng, 900, 1700), 0.045, 6), i * between(rng, 0.008, 0.02), 0.3 / (1 + i * 0.5));
    return [scaled(thud(r, 120, 72, 0.05), 0.35), scaled(metal(r, rng, between(rng, 520, 590), 0.13), heel ? 0.4 : 0.3), rattle];
  }, 0.8),
  "boden-stein": floor("Schritt auf Steinplatten, trocken und klar", 0.26, (r, rng, heel) => [
    scaled(thud(r, 210, between(rng, 135, 155), 0.014), 0.55),
    scaled(modes(r, [[between(rng, 1150, 1350), 0.5, 0.007], [between(rng, 2300, 2700), 0.4, 0.005], [between(rng, 3900, 4400), 0.22, 0.003]]), 0.8),
    scaled(puff(r, rng, 0.06, [900, 6000], 0.0005, heel ? 0.008 : 0.016), 0.5),
  ]),
  "boden-fliese": floor("Schritt auf glatten Fliesen, heller als Stein, mit kurzem Klick der Ferse", 0.24, (r, rng, heel) => [
    scaled(thud(r, 240, between(rng, 165, 185), 0.01), 0.4),
    scaled(modes(r, [[between(rng, 1750, 1950), 0.5, 0.009], [between(rng, 3300, 3700), 0.45, 0.006], [between(rng, 5400, 6000), 0.25, 0.0035]]), heel ? 0.9 : 0.5),
    scaled(puff(r, rng, 0.05, [1600, 8000], 0.0005, heel ? 0.005 : 0.013), 0.45),
  ]),
  "boden-nass": floor("Schritt auf nassem Stein: Wasser schmatzt unter der Sohle", 0.24, (r, rng, heel) => {
    const wet = new Float32Array(Math.round(0.22 * r));
    mix(wet, r, puff(r, rng, 0.14, [1500, 7500], 0.004, heel ? 0.012 : 0.024), 0, 0.7);
    for (let i = 0; i < 5; i++) mix(wet, r, drop(r, between(rng, 500, 1500), between(rng, 0.004, 0.012)), between(rng, 0.015, heel ? 0.07 : 0.14), between(rng, 0.15, 0.4));
    return [scaled(thud(r, 190, between(rng, 118, 136), 0.016), 0.6), scaled(modes(r, [[between(rng, 1150, 1350), 0.4, 0.006], [between(rng, 2300, 2700), 0.25, 0.004]]), heel ? 0.6 : 0.3), wet];
  }, 0.5),
  "boden-kies": floor("Schritt auf festgetretenem Kies: Körner knirschen unter der Sohle", 0.26, (r, rng, heel) => {
    const crunch = new Float32Array(Math.round(0.14 * r));
    for (let i = 0; i < 12; i++) mix(crunch, r, puff(r, rng, 0.02, [1200, between(rng, 3200, 9000)], 0.0006, between(rng, 0.0015, 0.006)), between(rng, 0, heel ? 0.055 : 0.1), between(rng, 0.2, 0.7));
    return [scaled(thud(r, 120, between(rng, 66, 80), 0.028), 0.6), crunch];
  }),
  "boden-teppich": floor("Schritt auf dickem Teppich, fast nur ein weicher Druck", 0.13, (r, rng) => [
    scaled(filter(thud(r, 110, between(rng, 62, 74), 0.03), r, "low", 220), 0.9),
    scaled(puff(r, rng, 0.12, [250, 1500], 0.012, 0.022), 0.4),
  ]),
  "boden-buehne": floor("Schritt auf Bühnenbrettern, hohl mit Nachklang darunter", 0.34, (r, rng, heel) => [
    scaled(thud(r, 130, between(rng, 64, 74), 0.075), 1),
    scaled(modes(r, [[between(rng, 128, 142), 0.6, 0.07], [between(rng, 268, 300), 0.35, 0.04], [between(rng, 520, 590), 0.16, 0.02]]), 0.9),
    scaled(puff(r, rng, 0.05, [500, 2200], 0.001, 0.009), heel ? 0.4 : 0.25),
  ], 0.6),
};
