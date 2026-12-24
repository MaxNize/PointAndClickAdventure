// Geräusche für Museum, Bühne und Finale.
import { bandNoise, filter, metal, modes, puff, shape, silence, thud } from "../dsp.ts";
import { clack, creak, hit, type Brush } from "./hits.ts";
import type { BlockSet } from "./types.ts";

/** Schwerer Stoff an Ringen: Rauschen, das mit der Bewegung schwillt, dazu klickende Ringe */
function curtain(b: Brush, seconds: number, opening: boolean): void {
  const speed = (s: number) => Math.sin(Math.PI * Math.min(1, s / seconds)) ** 0.7;
  b.add(shape(bandNoise(Math.round(seconds * b.r), b.r, b.rng, [250, 2400]), b.r, (s) => speed(s) * (0.8 + 0.2 * Math.sin(s * 21))), 0, 0.5);
  b.add(shape(bandNoise(Math.round(seconds * b.r), b.r, b.rng, [80, 260]), b.r, speed), 0, 0.5);
  for (let i = 0; i < 16; i++) b.add(metal(b.r, b.rng, b.pick(1900, 2600), 0.012, 4), seconds * (0.06 + (0.86 * i) / 16) * b.pick(0.97, 1.03), 0.09);
  if (!opening) b.add(thud(b.r, 90, 55, 0.08), seconds * 0.93, 0.5);
}
/** Ein Händepaar */
export const clap = (b: Brush) => { const f = b.pick(750, 1500); return filter(puff(b.r, b.rng, 0.05, [350, 5500], 0.0005, b.pick(0.005, 0.011)), b.r, "band", f, 0.9); };

export const SHOW: BlockSet = {
  "tor-auf": hit("Großes Tor: Riegel, langes Knarren, tiefes Rollen, Anschlag", 5, 0.55, (b) => {
    clack(b, 0, 0.9, 150, 0.25); clack(b, 0.28, 0.6, 120, 0.22);
    creak(b, 0.5, 4.1, 145, 0.4, (x) => 0.05 - 0.026 * Math.sin(Math.PI * x)); creak(b, 1.1, 3.6, 260, 0.16, () => 0.031);
    b.add(shape(bandNoise(Math.round(4 * b.r), b.r, b.rng, [35, 190]), b.r, (s) => Math.min(1, s / 0.7, (4 - s) / 0.5) * (0.75 + 0.25 * Math.sin(s * 34))), 0.4, 1.3);
    b.add(thud(b.r, 95, 36, 0.2), 4.3, 1);
  }),
  "tor-klemmt": hit("Drücken gegen das verschlossene Tor", 0.8, 0.36, (b) => { b.add(thud(b.r, 120, 50, 0.1), 0, 1); clack(b, 0.05, 0.4, 170, 0.12); clack(b, 0.2, 0.2, 180, 0.08); }, 2),
  "vorhang-auf": hit("Samtvorhang fährt auf, Ringe laufen über die Stange", 1.8, 0.22, (b) => curtain(b, 1.7, true)),
  "vorhang-zu": hit("Samtvorhang fährt zu und schlägt weich aus", 1.8, 0.22, (b) => curtain(b, 1.5, false)),
  "scheinwerfer-an": hit("Scheinwerfer: Klack, das Glas singt kurz", 1.1, 0.3, (b) => {
    clack(b, 0, 1, 520, 0.05); b.add(shape(modes(b.r, [[2140, 0.3, 0.3], [3215, 0.15, 0.2], [100, 0.7, 0.3]], 1), b.r, (s) => Math.min(1, s / 0.08)), 0.02, 0.12);
  }),
  "scheinwerfer-aus": hit("Scheinwerfer aus: Klack, Blech knackt beim Abkühlen", 1.4, 0.28, (b) => { clack(b, 0, 1, 410, 0.045); for (const [s, g] of [[0.5, 0.12], [0.82, 0.08], [1.2, 0.05]] as const) b.add(metal(b.r, b.rng, 1650, 0.018, 4), s, g); }),
  "applaus": hit("Applaus eines kleinen Saals, schwillt an und verebbt", 5, 0.3, (b) => {
    for (let person = 0; person < 26; person++) {
      const beat = b.pick(0.19, 0.29), start = b.pick(0, 0.7), stop = b.pick(3.2, 4.8), near = b.pick(0.25, 1);
      for (let s = start; s < stop; s += beat * b.pick(0.93, 1.07)) b.add(clap(b), s, near * Math.min(1, (s - start) / 0.4 + 0.3, (stop - s) / 1));
    }
  }),
  "klatschen": hit("Eine Person klatscht", 1.6, 0.2, (b) => { for (let i = 0; i < 6; i++) b.add(clap(b), i * 0.24 + b.pick(0, 0.02), b.pick(0.7, 1)); }, 2),
  "fegen": hit("Besen über den Boden, zwei Züge", 1.5, 0.12, (b) => { for (const at of [0, 0.72]) b.add(puff(b.r, b.rng, 0.62, [900, 5500], 0.16, 0.12), at, b.pick(0.7, 1)); }, 2),
  "feuerwerk": hit("Rakete zerplatzt: Schlag, Grollen, Knistern", 3.4, 0.55, (b) => {
    b.add(thud(b.r, b.pick(140, 170), 38, 0.2), 0, 1); b.add(puff(b.r, b.rng, 0.4, [200, 3500], 0.0008, 0.05), 0, 0.9);
    b.add(puff(b.r, b.rng, 2.2, [40, 260], 0.03, 0.45), 0.02, 1.2);
    for (let i = 0; i < 90; i++) { const s = b.rng() ** 0.8; b.add(puff(b.r, b.rng, 0.02, [2200, 9500], 0.0003, 0.003), 0.3 + 2.4 * s, 0.35 * (1 - s) * b.pick(0.3, 1)); }
  }, 4),
  "rakete-steigt": hit("Rakete steigt mit Pfeifen auf", 1.1, 0.16, (b) => {
    const out = silence(b.t, 1);
    let p = 0;
    for (let i = 0; i < out.length; i++) { const s = i / b.r; p += (900 + 1500 * s) / b.r; out[i] = Math.sin(2 * Math.PI * p) * Math.sin(Math.PI * s) * (0.7 + 0.3 * Math.sin(s * 190)); }
    b.add(out, 0, 0.35); b.add(puff(b.r, b.rng, 1, [1500, 7000], 0.2, 0.35), 0, 0.5);
  }, 2),
  "wasser-schoepfen": hit("Hände im Brunnenwasser", 1.2, 0.2, (b) => {
    for (let i = 0; i < 26; i++) {
      const hz = b.pick(350, 1300), out = new Float32Array(Math.round(0.12 * b.r));
      let p = 0;
      for (let k = 0; k < out.length; k++) { const s = k / b.r; p += (hz * (1 + 8 * s)) / b.r; out[k] = Math.sin(2 * Math.PI * p) * Math.min(1, s / 0.002) * Math.exp(-s / 0.02); }
      b.add(out, b.rng() * 0.95, b.pick(0.15, 0.6));
    }
    b.add(puff(b.r, b.rng, 0.9, [600, 5000], 0.12, 0.2), 0, 0.4);
  }, 2),
  "stein-klopfen": hit("Hand auf Stein", 0.3, 0.16, (b) => { b.add(thud(b.r, 190, 120, 0.02), 0, 1); b.add(puff(b.r, b.rng, 0.08, [500, 2500], 0.003, 0.012), 0, 0.5); }, 2),
};
