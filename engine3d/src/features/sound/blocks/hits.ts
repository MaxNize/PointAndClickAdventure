// Einzelne Geräusche: Uhr, Presse, Hebel, Schalter, Türen. Museum, Bühne und Finale stehen in show.ts.
import { bandNoise, between, filter, metal, mix, modes, puff, shape, silence, squeal, thud, type Rng, type Take } from "../dsp.ts";
import type { Block, BlockSet } from "./types.ts";

/** Werkzeug eines Bausteins: `add(klang, sekunde, lautstärke)` */
export type Brush = { r: number; rng: Rng; t: Take; add(part: Float32Array, at: number, gain: number): void; pick(a: number, b: number): number };
export const hit = (about: string, seconds: number, level: number, paint: (b: Brush) => void, variants = 1): Block => ({
  kind: "hit", about, seconds, level, variants,
  render(t) {
    const out = silence(t);
    paint({ r: t.rate, rng: t.rng, t, add: (part, at, gain) => mix(out, t.rate, part, at + 0.001, gain), pick: (a, b) => between(t.rng, a, b) });
    return [out];
  },
});
/** Einrasten eines Metallteils */
export function clack({ r, rng, add }: Brush, at: number, gain: number, hz: number, ring = 0.05): void {
  add(metal(r, rng, hz, ring), at, 0.4 * gain);
  add(thud(r, hz * 0.7, hz * 0.32, 0.025), at, 0.6 * gain);
  add(puff(r, rng, 0.03, [1500, 7000], 0.0004, 0.005), at, 0.6 * gain);
}
/** Knarren von Holz oder Angeln: schnelle kleine Rucke, deren Abstand `gap(0…1)` folgt */
export function creak({ r, add, pick }: Brush, from: number, to: number, hz: number, gain: number, gap: (x: number) => number): void {
  for (let s = from; s < to;) {
    const x = (s - from) / (to - from), f = hz * (1 + 0.35 * x) * pick(0.96, 1.04);
    add(modes(r, [[f, 0.6, 0.012], [f * 2.3, 0.35, 0.008], [f * 4.1, 0.2, 0.005]]), s, gain * Math.sin(Math.PI * Math.min(1, x + 0.08)) * pick(0.6, 1));
    s += gap(x) * pick(0.8, 1.2);
  }
}
export const click = (b: Brush, at: number, gain: number, hz: number, decay = 0.012) => {
  b.add(modes(b.r, [[hz, 0.6, decay], [hz * 2.4, 0.4, decay * 0.6], [hz * 4.7, 0.25, decay * 0.35]]), at, gain);
  b.add(puff(b.r, b.rng, 0.015, [2500, 9000], 0.0003, 0.002), at, gain * 0.35);
};

export const HITS: BlockSet = {
  "uhr-tick": hit("Wanduhr, Tick", 0.12, 0.1, (b) => { click(b, 0, 1, b.pick(1480, 1520)); click(b, 0.011, 0.35, 980); }, 2),
  "uhr-tack": hit("Wanduhr, Tack, etwas tiefer", 0.12, 0.09, (b) => { click(b, 0, 1, b.pick(1130, 1165)); click(b, 0.013, 0.35, 760); }, 2),
  "stampfen": hit("Siegelpresse schlägt auf: Wucht, Eisen, kurzes Zittern", 1.3, 0.62, (b) => {
    const { r, rng, add, pick } = b;
    add(thud(r, 135, 43, 0.13), 0, 1); add(thud(r, 230, 92, 0.05), 0, 0.5);
    add(metal(r, rng, pick(182, 190), 0.16), 0, 0.22); add(metal(r, rng, pick(640, 670), 0.07), 0.002, 0.13);
    add(puff(r, rng, 0.09, [300, 3500], 0.0006, 0.016), 0, 0.5);
    for (let i = 0; i < 5; i++) add(metal(r, rng, pick(900, 1500), 0.03, 5), 0.05 + i * 0.045, 0.05 / (1 + i));
  }, 3),
  "presse-hub": hit("Stempel fährt hoch: Spindel surrt, Klinke rastet", 0.75, 0.16, (b) => {
    b.add(shape(bandNoise(Math.round(0.68 * b.r), b.r, b.rng, [300, 1500]), b.r, (s) => Math.sin(Math.PI * Math.min(1, s / 0.68))), 0, 0.5);
    for (let i = 0; i < 9; i++) click(b, 0.03 + 0.62 * (i / 9) ** 0.8, 0.35, 620 + i * 26, 0.01);
    clack(b, 0.68, 0.4, 420, 0.03);
  }, 2),
  "funkenregen": hit("Funken stieben und verglühen", 0.7, 0.14, (b) => {
    b.add(puff(b.r, b.rng, 0.6, [3500, 12000], 0.002, 0.09), 0, 0.5);
    for (let i = 0; i < 26; i++) b.add(puff(b.r, b.rng, 0.02, [2500, 11000], 0.0003, 0.002), 0.5 * b.rng() ** 1.6, b.pick(0.2, 0.8));
  }, 3),
  "handrad-quietscht": hit("Festes Handrad: Quietschen und Stoß gegen die Klemme", 1.1, 0.24, (b) => {
    b.add(filter(squeal(b.r, b.rng, 0.7, (s) => 620 + 760 * Math.min(1, s / 0.4) - 240 * s, 0.9), b.r, "band", 1300, 0.7), 0, 0.8);
    clack(b, 0.72, 0.9, 240, 0.08);
  }, 2),
  "zahnrad-einsetzen": hit("Zahnrad gleitet auf die Welle und rastet ein", 0.9, 0.36, (b) => {
    b.add(puff(b.r, b.rng, 0.2, [900, 4500], 0.05, 0.05), 0, 0.2); clack(b, 0.2, 0.7, 520, 0.09); clack(b, 0.36, 1, 300, 0.12);
  }),
  "kurbel": hit("Spender: Kurbel rattert, Klonk, ein Rad rollt in die Schale", 1.7, 0.34, (b) => {
    for (let i = 0; i < 8; i++) click(b, i * 0.062, 0.32, 820 + (i % 2) * 90);
    clack(b, 0.56, 1, 265, 0.11);
    // Rollen: Zähne tippen immer langsamer auf Blech
    for (let i = 0, s = 0.72; i < 10; i++) { b.add(metal(b.r, b.rng, b.pick(1250, 1400), 0.03, 5), s, 0.14 * (1 - i / 12)); s += 0.045 + i * 0.008; }
  }, 2),
  "pulver": hit("Griff ins Pulver: Rieseln und Knistern", 0.8, 0.16, (b) => {
    b.add(puff(b.r, b.rng, 0.6, [1500, 7000], 0.09, 0.11), 0, 0.5);
    for (let i = 0; i < 30; i++) b.add(puff(b.r, b.rng, 0.012, [2000, 10000], 0.0003, 0.0015), 0.08 + 0.55 * b.rng(), b.pick(0.1, 0.5));
  }, 2),
  "hebel-hoch": hit("Schwerer Hebel nach oben, rastet hell ein", 0.6, 0.36, (b) => {
    b.add(puff(b.r, b.rng, 0.12, [500, 2600], 0.03, 0.03), 0, 0.22); clack(b, 0.09, 1, 390, 0.09); b.add(modes(b.r, [[1180, 0.5, 0.09], [2350, 0.2, 0.05]]), 0.09, 0.14);
  }, 2),
  "hebel-runter": hit("Schwerer Hebel nach unten, dumpfer Anschlag", 0.6, 0.36, (b) => {
    b.add(puff(b.r, b.rng, 0.12, [350, 1800], 0.03, 0.03), 0, 0.22); clack(b, 0.08, 1, 235, 0.08); clack(b, 0.135, 0.25, 260, 0.04);
  }, 2),
  "relais": hit("Relais schaltet, eine Lampe kommt oder geht", 0.15, 0.1, (b) => { click(b, 0, 1, b.pick(2050, 2250), 0.006); click(b, 0.018, 0.45, 1500, 0.005); }, 3),
  "messerschalter-an": hit("Messerschalter schließt: Lichtbogen, Schlag, Netzbrummen", 1.4, 0.5, (b) => {
    const arc = bandNoise(Math.round(0.22 * b.r), b.r, b.rng, [1500, 9000]);
    b.add(shape(arc, b.r, (s) => (Math.sin(2 * Math.PI * 100 * s) > 0.2 ? 1 : 0.15) * Math.min(1, s / 0.01, (0.22 - s) / 0.03)), 0, 0.5);
    clack(b, 0.12, 1, 210, 0.14); b.add(thud(b.r, 120, 50, 0.09), 0.12, 0.7);
    b.add(shape(modes(b.r, [[100, 0.6, 0.35], [200, 0.35, 0.3], [300, 0.2, 0.25]], 1.1), b.r, (s) => Math.min(1, s / 0.05)), 0.15, 0.3);
  }),
  "messerschalter-aus": hit("Messerschalter öffnet, alles fällt ab", 0.7, 0.4, (b) => { clack(b, 0, 1, 250, 0.08); clack(b, 0.17, 0.6, 180, 0.09); }),
  "klappe": hit("Eisenklappe springt auf und federt nach", 1.5, 0.42, (b) => {
    creak(b, 0, 0.32, 420, 0.22, () => 0.013); clack(b, 0.34, 1, 170, 0.22);
    for (const [at, g] of [[0.56, 0.4], [0.71, 0.2], [0.82, 0.1]] as const) clack(b, at, g, 178, 0.14);
  }),
  "metall-klopfen": hit("Anfassen von Blech, kurz und hohl", 0.5, 0.2, (b) => { b.add(metal(b.r, b.rng, b.pick(225, 250), 0.09), 0, 0.4); b.add(thud(b.r, 170, 95, 0.03), 0, 0.6); }, 2),
  "nehmen": hit("Etwas wandert in die Tasche: Stoff und ein kleines Klimpern", 0.6, 0.14, (b) => {
    b.add(puff(b.r, b.rng, 0.3, [400, 2600], 0.05, 0.06), 0, 0.5);
    b.add(modes(b.r, [[1568, 0.35, 0.09], [2637, 0.22, 0.07]]), 0.13, 0.3);
  }, 2),
  "siegel": hit("Siegel: warmer Glockenton", 2.2, 0.26, (b) => {
    b.add(modes(b.r, [[587, 0.8, 0.5], [880, 0.5, 0.42], [1175, 0.35, 0.34], [1762, 0.2, 0.2], [2960, 0.1, 0.1]]), 0.02, 0.6);
    b.add(modes(b.r, [[1175, 0.4, 0.4], [2350, 0.2, 0.22]]), 0.17, 0.5); b.add(thud(b.r, 160, 80, 0.03), 0, 0.4);
  }),
  "tuer-auf": hit("Schwere Holztür mit Eisen: Klinke, Angel, Luftzug", 1.3, 0.28, (b) => {
    clack(b, 0, 0.7, 460, 0.04); clack(b, 0.09, 0.4, 330, 0.04); creak(b, 0.16, 0.85, 310, 0.35, (x) => 0.03 - 0.014 * x);
    b.add(puff(b.r, b.rng, 0.9, [120, 700], 0.3, 0.16), 0.15, 0.3);
  }, 2),
  "tuer-zu": hit("Schwere Tür fällt ins Schloss", 0.9, 0.42, (b) => { b.add(thud(b.r, 140, 58, 0.09), 0, 1); b.add(modes(b.r, [[190, 0.4, 0.06], [330, 0.25, 0.04]]), 0, 0.7); clack(b, 0.035, 0.6, 420, 0.05); }, 2),
  "stahltuer-zu": hit("Stahltür fällt zu und klingt nach", 1.6, 0.42, (b) => { b.add(thud(b.r, 130, 52, 0.1), 0, 1); b.add(metal(b.r, b.rng, 118, 0.26), 0, 0.35); clack(b, 0.05, 0.6, 360, 0.08); }, 2),
};
