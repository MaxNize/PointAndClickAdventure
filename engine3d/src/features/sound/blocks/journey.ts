// Klänge der Eröffnung und des Abschieds: Wind und Gras, Tritte des Gefährts klein und groß, Glocke, Schrift, Zimmertür.
// Wann und wie laut sie erklingen, steht in world3d/<raum>/sounds.json und in den Szenen des Spiels.
import { bandNoise, between, metal, mix, modes, puff, shape, silence, squeal, swell, thud, type Rng, type Take } from "../dsp.ts";
import { clack, click, creak, hit, type Brush } from "./hits.ts";
import { bed, crackle, loop, scatter } from "./loops.ts";
import type { Block, BlockSet } from "./types.ts";

/** Schleife mit zwei verschiedenen Seiten, sonst säße Wind in der Mitte des Kopfes. 24 kHz genügen für Luft. */
export const wide = (about: string, seconds: number, level: number, side: (t: Take, out: Float32Array, right: number) => void, rate = 24000): Block => ({
  kind: "loop", about, seconds, level, rate, render: (t) => [0, 1].map((right) => { const out = silence(t); side(t, out, right); return out; }),
});
/** Zug im Gras: viele kurze Halme hintereinander */
const blades = (t: Take, low: number) => (rng: Rng) => puff(t.rate, rng, 0.16, [low, between(rng, low * 2.2, 9500)], between(rng, 0.012, 0.04), between(rng, 0.012, 0.03));
/** Vier Schläge Kies unter einer Sohle */
const gravel = ({ r, rng, add, pick }: Brush, at: number, gain: number) => { for (let i = 0; i < 7; i++) add(puff(r, rng, 0.03, [1100, pick(3500, 8000)], 0.0008, pick(0.002, 0.007)), at + i * pick(0.004, 0.016), gain * pick(0.25, 0.7)); };

export const JOURNEY: BlockSet = {
  "wind-weite": wide("Wind über freiem Land: tief, weit, in langen Böen", 23, 0.03, (t, out, right) => {
    bed(t, out, [45, 210], 1, 2, 0.55, right * 0.21); bed(t, out, [240, 620], 0.34, 3, 0.75, 0.3 + right * 0.17); bed(t, out, [620, 1500], 0.1, 5, 0.85, 0.6 - right * 0.13);
  }),
  "gras-rauscht": wide("Trockenes Gras im Wind, läuft in Wellen über die Wiese", 19, 0.02, (t, out, right) => {
    bed(t, out, [1300, 5200], 1, 3, 0.8, right * 0.16); bed(t, out, [3200, 9500], 0.35, 5, 0.9, 0.4 + right * 0.2);
    scatter(t, out, 260, blades(t, 1900), [0.1, 0.55]);
  }),
  "gras-streift": wide("Halme streichen dicht am Ohr vorbei", 11, 0.03, (t, out) => { bed(t, out, [900, 4200], 0.35, 7, 0.6); scatter(t, out, 520, blades(t, 1100), [0.2, 1.3]); }),
  // Benedict: „summt kaum hörbar“. Der Ton steht völlig still: kein Puls, kein Atem, keine Schwebung. Er ist ein Ding, kein Wesen.
  "glut-summt": loop("Ganz leiser, stehender Ton wie von einer fernen Glasglocke", 9, 0.02, (t, out) => {
    for (const [hz, gain] of [[74, 0.8], [111, 0.45], [222, 0.12], [333, 0.05]] as const) for (let i = 0; i < out.length; i++) out[i] = out[i]! + gain * Math.sin((2 * Math.PI * Math.round(hz * 9) * i) / t.length);
  }),
  "gefaehrt-innen": loop("Im Gefährt: Holz und Leder arbeiten gedämpft im Takt", 8.94, 0.02, (t, out) => {
    bed(t, out, [60, 240], 1, 12, 0.6);
    // Zwölf Schrittfolgen je Schleife, 2,2 m/s bei 1,64 m Schrittlänge
    for (let i = 0; i < 24; i++) mix(out, t.rate, thud(t.rate, 92, between(t.rng, 50, 58), 0.06), i * 0.3725, i % 2 ? 0.5 : 0.7, true);
    for (let i = 0; i < 8; i++) mix(out, t.rate, shape(squeal(t.rate, t.rng, 0.42, (s) => 118 + 40 * s, 1), t.rate, (s) => 0.5 + 0.5 * Math.sin(s * 120)), i * 1.1175 + 0.2, 0.07, true);
  }),
  "gefaehrt-kuehlt": loop("Das Gefährt kühlt ab: Blech knackt, Holz setzt sich, lange Pausen", 21, 0.004, (t, out) => {
    const at = [0.7, 1.5, 3.9, 4.2, 7.8, 10.6, 11.1, 14.9, 17.2, 19.4];
    for (const s of at) { mix(out, t.rate, metal(t.rate, t.rng, between(t.rng, 900, 1700), 0.02, 5), s, between(t.rng, 0.3, 1), true); mix(out, t.rate, modes(t.rate, [[between(t.rng, 260, 420), 0.6, 0.02]]), s + 0.006, 0.5, true); }
    scatter(t, out, 24, crackle(t), [0.05, 0.25]);
  }),
  "raumton-zimmer": loop("Kleines Zimmer im alten Haus: fast nichts", 15, 0.006, (t, out) => { bed(t, out, [60, 260], 1, 1, 0.35); bed(t, out, [900, 2600], 0.05, 2, 0.5); }),

  "tritt-fern": hit("Winziger Fuß auf Papier: trocken, hell und ganz nah", 0.09, 0.2, (b) => {
    click(b, 0, 0.8, b.pick(2350, 2900), 0.004); b.add(puff(b.r, b.rng, 0.02, [3500, 11000], 0.0004, 0.0016), 0, 0.5); b.add(puff(b.r, b.rng, 0.03, [1500, 5000], 0.002, 0.004), 0.012, 0.16);
  }, 5),
  "tritt-nah": hit("Tritt des Gefährts: Holz, Leder und Eisen, der Boden antwortet", 0.8, 0.6, (b) => {
    const { r, rng, add, pick } = b;
    add(thud(r, 92, pick(39, 45), 0.12), 0.004, 1); add(thud(r, 190, pick(82, 96), 0.035), 0, 0.55);
    add(modes(r, [[pick(168, 190), 0.6, 0.05], [pick(395, 450), 0.32, 0.026], [pick(840, 960), 0.13, 0.013]]), 0, 0.55);
    add(metal(r, rng, pick(610, 720), 0.045, 6), 0.008, 0.07); gravel(b, 0.003, 0.3);
    add(puff(r, rng, 0.3, [180, 900], 0.05, 0.05), 0.09, 0.08);
  }, 5),
  "gefaehrt-knarrt": hit("Balken über dem Kopf: Das Gewicht wandert von Bein zu Bein", 0.62, 0.2, (b) => {
    creak(b, 0.02, 0.5, b.pick(170, 230), 0.6, (x) => 0.021 - 0.008 * x); creak(b, 0.1, 0.42, b.pick(420, 520), 0.16, () => 0.016);
    b.add(shape(bandNoise(Math.round(0.5 * b.r), b.r, b.rng, [70, 260]), b.r, (s) => Math.sin((Math.PI * s) / 0.5)), 0, 0.5);
  }, 3),
  "gefaehrt-kniet": hit("Das Gefährt kniet sich in 2,4 Sekunden hin: Gelenke seufzen, der Rumpf setzt auf", 3.4, 0.4, (b) => {
    const { r, rng, add } = b, sigh = Math.round(2.3 * r);
    add(shape(bandNoise(sigh, r, rng, [260, 1500]), r, (s) => Math.min(1, s / 0.5) ** 1.5 * Math.exp(-Math.max(0, s - 0.6) / 0.7) * Math.min(1, (2.3 - s) / 0.2)), 0.04, 0.34);
    add(shape(squeal(r, rng, 1.9, (s) => 205 - 52 * s + 9 * Math.sin(s * 5), 0.8), r, (s) => Math.sin(Math.PI * Math.min(1, s / 1.9)) ** 1.4), 0.22, 0.13);
    creak(b, 0.15, 2.1, 150, 0.4, (x) => 0.03 + 0.05 * x); creak(b, 0.5, 2.25, 335, 0.13, (x) => 0.045 + 0.05 * x);
    add(thud(r, 88, 37, 0.16), 2.36, 0.9); gravel(b, 2.36, 0.3); clack(b, 2.42, 0.18, 240, 0.06); clack(b, 2.72, 0.08, 300, 0.05);
  }),
  "gefaehrt-tuer": hit("Kleine Tür am Gefährt: Riegel, Scharnier, sie schlägt leicht an", 1.15, 0.3, (b) => { clack(b, 0, 0.6, 560, 0.04); creak(b, 0.12, 0.62, 440, 0.3, (x) => 0.026 - 0.01 * x); b.add(thud(b.r, 170, 78, 0.05), 0.74, 0.8); b.add(modes(b.r, [[265, 0.4, 0.04], [540, 0.2, 0.02]]), 0.74, 0.5); }),
  "glocke-fern": hit("Eine Glocke, weit weg, der Wind trägt sie her", 7, 0.2, (b) => {
    const wave = swell(b.t.length, b.r, 3, 0.4);
    // Schlagton 196 Hz mit den Teiltönen einer Glocke: Unterton, Mollterz, Quinte, Oktave. Ferne: weicher Beginn, keine Höhen.
    b.add(shape(modes(b.r, [[98, 0.55, 2.4], [196, 0.8, 1.7], [233, 0.6, 1.3], [294, 0.25, 0.8], [392, 0.4, 0.7], [493, 0.1, 0.35]], 6.9), b.r, (s) => Math.min(1, s / 0.035) * (0.72 + 0.28 * wave(s))), 0, 0.5);
  }),
  "schrift-waechst": { ...hit("Eine Linie wird länger: tiefer, reiner Klang, der fünf Sekunden lang nur wächst", 5.6, 0.22, () => {}), render(t) {
    // Zwei Seiten mit winzig verschiedener Stimmung, das gibt Breite ohne Bewegung. Er endet nie von selbst, der Schnitt nimmt ihn weg.
    return [-0.13, 0.13].map((off) => {
      const out = silence(t);
      [[73.4, 1, 0], [110, 0.62, 0.7], [146.8, 0.34, 1.6], [220, 0.16, 2.6], [293.7, 0.07, 3.4]].forEach(([hz, gain, from]) => { for (let i = 0; i < out.length; i++) { const s = i / t.rate; out[i] = out[i]! + gain! * Math.max(0, Math.min(1, (s - from!) / 3)) ** 2 * Math.sin(2 * Math.PI * (hz! + off) * s); } });
      return shape(out, t.rate, (s) => (0.12 + 0.88 * Math.min(1, s / 5) ** 1.6) * Math.min(1, (5.6 - s) / 0.35));
    });
  } },
  "box-wechselt": hit("Holzkästchen geht von Hand zu Hand: Stoff, Finger auf Holz, etwas liegt darin still", 1.5, 0.13, (b) => {
    b.add(puff(b.r, b.rng, 0.5, [350, 2100], 0.14, 0.09), 0, 0.4);
    for (const [at, g] of [[0.52, 0.6], [0.6, 0.35], [1.02, 0.5]] as const) { b.add(modes(b.r, [[b.pick(610, 660), 0.5, 0.018], [b.pick(1350, 1500), 0.25, 0.009]]), at, g); b.add(thud(b.r, 260, 170, 0.015), at, g * 0.6); }
    b.add(puff(b.r, b.rng, 0.4, [400, 1900], 0.1, 0.07), 0.95, 0.3);
  }),
  "schritte-vor-tuer": hit("Zwei Paar Schritte im Flur, dumpf durch die Tür, sie bleiben stehen", 1.9, 0.2, (b) => {
    for (const [at, g] of [[0.02, 0.35], [0.2, 0.3], [0.5, 0.6], [0.7, 0.45], [0.98, 0.9], [1.2, 0.65], [1.42, 0.8], [1.6, 0.35]] as const) { b.add(thud(b.r, 130, b.pick(64, 82), 0.035), at, g); b.add(modes(b.r, [[b.pick(200, 250), 0.4, 0.022]]), at + 0.06, g * 0.4); }
  }),
  "zimmertuer-auf": hit("Zimmertür: Klinke, dann öffnet sie sich in zwei Sekunden", 2.6, 0.22, (b) => {
    clack(b, 0, 0.8, 690, 0.035); click(b, 0.1, 0.5, 1250); creak(b, 0.32, 2.05, 285, 0.4, (x) => 0.022 + 0.03 * x); creak(b, 0.9, 1.7, 610, 0.1, () => 0.03);
    b.add(puff(b.r, b.rng, 1.6, [110, 620], 0.5, 0.3), 0.3, 0.3);
  }),
  "zimmertuer-zu": hit("Zimmertür fällt leise ins Schloss", 0.8, 0.3, (b) => { b.add(thud(b.r, 155, 72, 0.06), 0, 1); b.add(modes(b.r, [[232, 0.4, 0.045], [410, 0.2, 0.025]]), 0, 0.6); clack(b, 0.045, 0.45, 660, 0.035); }),
};
