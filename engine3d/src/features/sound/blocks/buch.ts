// Klänge des Rezeptbuchs vor der Kamera (ui/book/sounds.ts): altes Leder, Kupfer, schweres Papier, eine Feder und Glas. Alles nah und
// leise wie in den eigenen Händen, nichts davon hat einen Ort im Raum.
import { bandNoise, clamp01, filter, metal, modes, puff, shape, thud } from "../dsp.ts";
import { creak, hit, type Brush } from "./hits.ts";
import { drop } from "./loops.ts";
import type { BlockSet } from "./types.ts";

/** Rauschen, das `level` (0 bis 1 über `seconds`) folgt */
const rub = ({ r, rng, add }: Brush, at: number, seconds: number, band: [number, number], gain: number, level: (x: number) => number) =>
  add(shape(bandNoise(Math.round(seconds * r), r, rng, band), r, (s) => level(clamp01(s / seconds))), at, gain);
const arch = (x: number) => Math.sin(Math.PI * x) ** 1.4;
/** Ein Blatt aus schwerem Papier: Es löst sich, zieht durch die Luft und legt sich hin. */
function leaf(b: Brush, at: number, seconds: number, gain: number): void {
  rub(b, at, seconds, [700, 2600], 0.5 * gain, arch); rub(b, at + seconds * 0.1, seconds * 0.8, [2400, 6800], 0.22 * gain, (x) => arch(x) * (0.6 + 0.4 * Math.sin(x * 23)));
  for (let i = 0; i < 9; i++) b.add(puff(b.r, b.rng, 0.03, [1500, b.pick(4000, 7500)], 0.0008, b.pick(0.003, 0.008)), at + seconds * b.pick(0.02, 0.6), b.pick(0.06, 0.2) * gain);
  b.add(puff(b.r, b.rng, 0.12, [220, 1500], 0.004, 0.03), at + seconds * 0.95, 0.55 * gain); b.add(thud(b.r, 170, 105, 0.02), at + seconds * 0.95, 0.3 * gain);
}
/** Kupferne Schließe springt vom Dorn, der Riemen schlägt nach. */
function clasp(b: Brush, at: number, gain: number): void {
  b.add(metal(b.r, b.rng, b.pick(1250, 1420), 0.07, 5), at, 0.34 * gain); b.add(modes(b.r, [[b.pick(2900, 3300), 0.4, 0.02], [b.pick(610, 680), 0.5, 0.012]]), at, 0.5 * gain);
  b.add(puff(b.r, b.rng, 0.02, [2000, 7000], 0.0003, 0.003), at, 0.4 * gain); b.add(puff(b.r, b.rng, 0.12, [260, 1400], 0.006, 0.028), at + 0.045, 0.6 * gain);
}
/** Der Deckel fällt auf: dumpfe Pappe unter Leder, darunter der Block */
const cover = (b: Brush, at: number, gain: number) => { b.add(thud(b.r, 165, 66, 0.06), at, gain); b.add(thud(b.r, 320, 170, 0.018), at, 0.35 * gain); b.add(puff(b.r, b.rng, 0.16, [180, 1300], 0.002, 0.035), at, 0.5 * gain); };
/** Federstrich: Die Spitze kratzt übers Papier, ihr Druck schwankt mit der Hand. */
function nib(b: Brush, at: number, seconds: number, gain: number): void {
  const wobble = b.pick(19, 27), turn = b.pick(0, 6);
  rub(b, at, seconds, [2600, 6200], 0.5 * gain, (x) => arch(x) * (0.65 + 0.35 * Math.sin(x * seconds * wobble * 6.28 + turn))); rub(b, at, seconds, [900, 2100], 0.3 * gain, arch);
  b.add(puff(b.r, b.rng, 0.012, [1800, 5200], 0.0004, 0.002), at, 0.35 * gain);
}

export const BOOK: BlockSet = {
  "buch-steigt": hit("Das Buch steigt aus den Händen: Leder löst sich, ein langer, weicher Luftzug", 1.3, 0.1, (b) => {
    rub(b, 0, 0.5, [260, 1500], 0.8, (x) => arch(x) * (0.7 + 0.3 * Math.sin(x * 31))); rub(b, 0.05, 1.15, [130, 520], 1, arch); rub(b, 0.25, 0.9, [600, 1700], 0.16, arch); creak(b, 0.05, 0.4, 430, 0.1, () => 0.028);
  }),
  "buch-schliesse": hit("Kupferne Schließe springt auf, der Riemen schlägt nach", 0.45, 0.17, (b) => clasp(b, 0, 1), 2),
  "buch-deckel": hit("Schwerer Deckel schwingt auf und legt sich hin", 1.25, 0.2, (b) => {
    creak(b, 0, 0.62, b.pick(300, 330), 0.17, (x) => 0.016 + 0.03 * x); rub(b, 0.1, 0.75, [180, 900], 0.35, arch); cover(b, 0.74, 1);
  }),
  "buch-blaetter": hit("Lose Blätter fallen nacheinander herüber", 1.2, 0.12, (b) => { for (let i = 0; i < 4; i++) leaf(b, 0.02 + i * 0.12, 0.46, 0.7 + 0.1 * i); }),
  "buch-auf": hit("Das Buch schnell in die Hand genommen und aufgeschlagen", 0.75, 0.17, (b) => { clasp(b, 0.03, 0.4); rub(b, 0, 0.3, [240, 1400], 0.45, arch); leaf(b, 0.14, 0.3, 0.55); cover(b, 0.38, 0.8); }),
  "buch-blatt": hit("Ein Blatt aus schwerem Papier wird umgeschlagen", 0.8, 0.12, (b) => leaf(b, 0, b.pick(0.54, 0.6), 1), 3),
  "feder-schreibt": hit("Feder auf Papier: ein paar Züge, dann Ruhe", 0.75, 0.05, (b) => { let at = 0.01; for (let i = 0; i < 5; i++) { const long = b.pick(0.05, 0.14); nib(b, at, long, b.pick(0.6, 1)); at += long + b.pick(0.02, 0.05); } }, 3),
  "feder-hakt": hit("Feder setzt einen Haken: kurz hinunter, lang hinauf", 0.25, 0.09, (b) => { nib(b, 0, 0.045, 0.8); nib(b, 0.05, 0.11, 1); }, 3),
  "trank-steigt": hit("Ein Gefäß füllt sich, der Ton steigt mit dem Spiegel", 0.95, 0.12, (b) => {
    const at = (x: number) => 0.01 + 0.72 * x;
    for (let i = 0; i < 34; i++) { const x = (i + b.pick(0, 0.9)) / 34; b.add(drop(b.r, (380 + 620 * x ** 1.5) * b.pick(0.88, 1.12), b.pick(0.008, 0.02)), at(x), b.pick(0.18, 0.5) * (1 - 0.5 * x)); }
    rub(b, 0, 0.78, [420, 1500], 0.22, arch); b.add(filter(shape(bandNoise(Math.round(0.78 * b.r), b.r, b.rng, [140, 420]), b.r, (s) => arch(clamp01(s / 0.78))), b.r, "low", 420), 0, 0.3);
  }),
  "trank-klar": hit("Der Trank steht: Glas klingt an, warm und kurz", 1.7, 0.09, (b) => {
    const base = b.pick(1040, 1052);
    b.add(modes(b.r, [[base, 0.6, 0.34], [base * 1.5, 0.34, 0.26], [base * 2.51, 0.16, 0.13], [base * 4.1, 0.06, 0.05]], 1.6), 0.004, 1); b.add(modes(b.r, [[base * 2, 0.3, 0.2], [base * 3.01, 0.12, 0.1]], 1.3), 0.11, 0.6);
  }, 2),
  "buch-zu": hit("Das Buch klappt zu: Luft zwischen den Seiten, der Deckel, zuletzt die Schließe", 0.85, 0.2, (b) => { leaf(b, 0, 0.25, 0.6); cover(b, 0.27, 1.1); clasp(b, 0.36, 0.28); }),
};
