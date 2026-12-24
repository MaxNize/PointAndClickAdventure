// Klänge der fünf Räume, die auf Bewegungen der gebauten Assets sitzen. Zeiten in Sekunden ab dem Auslöser.
import { bandNoise, createRng, metal, mix, modes, puff, seedOf, shape, squeal, thud } from "../dsp.ts";
import { clack, click, creak, hit, HITS, type Brush } from "./hits.ts";
import { bed, crackle, drop, loop, scatter } from "./loops.ts";
import { clap } from "./show.ts";
import type { Block, BlockSet } from "./types.ts";

/** Derselbe Klang wie `name`, nur `seconds` später, damit der Schlag auf die Bewegung fällt. `lead` malt die Zeit davor. */
function later(name: string, seconds: number, about: string, lead: (b: Brush) => void): Block {
  const base = HITS[name]!, front = hit(about, base.seconds + seconds, base.level, lead);
  return {
    ...front, variants: base.variants ?? 1,
    render(t) {
      const [out] = front.render(t) as [Float32Array];
      const [body] = base.render({ ...t, length: Math.round(base.seconds * t.rate), rng: createRng(seedOf(`${name}/${t.variant}`)) }) as [Float32Array];
      mix(out, t.rate, body, seconds, 1);
      return [out];
    },
  };
}
/** Luftzug eines bewegten Hebels, schwillt bis `seconds` an */
const swish = (b: Brush, seconds: number, band: [number, number], gain: number) => b.add(shape(bandNoise(Math.round(seconds * b.r), b.r, b.rng, band), b.r, (s) => Math.sin(Math.PI * Math.min(1, s / seconds)) ** 1.5), 0, gain);

export const ROOMS: BlockSet = {
  // Rotunde
  "fackel": loop("Fackel: weiches Flattern der Flamme, ab und zu ein Knacken", 9, 0.03, (t, out) => {
    bed(t, out, [70, 320], 1, 14, 0.6); bed(t, out, [260, 900], 0.35, 23, 0.75, 0.4); bed(t, out, [900, 2600], 0.06, 9, 0.8, 0.7);
    scatter(t, out, 26, crackle(t), [0.15, 0.9]);
  }),
  "plaetschern": hit("Ein Schwall fällt ins Brunnenbecken", 0.7, 0.12, (b) => {
    b.add(puff(b.r, b.rng, 0.6, [450, 3200], 0.05, 0.09), 0, 0.5);
    for (let i = 0; i < 14; i++) b.add(drop(b.r, b.pick(380, 1200), b.pick(0.01, 0.024)), 0.45 * b.rng() ** 1.4, b.pick(0.15, 0.5));
  }, 4),
  "tor-schwingt": hit("Großes Tor in 1,8 Sekunden: Riegel, Angeln, Rollen, zwei Flügel schlagen nacheinander an", 2.9, 0.55, (b) => {
    clack(b, 0, 0.9, 150, 0.22); clack(b, 0.14, 0.6, 122, 0.2);
    creak(b, 0.26, 1.7, 150, 0.75, (x) => 0.036 - 0.018 * Math.sin(Math.PI * x)); creak(b, 0.36, 1.65, 262, 0.3, () => 0.023);
    b.add(shape(bandNoise(Math.round(1.6 * b.r), b.r, b.rng, [35, 190]), b.r, (s) => Math.min(1, s / 0.35, (1.6 - s) / 0.25) * (0.75 + 0.25 * Math.sin(s * 40))), 0.25, 1.3);
    b.add(thud(b.r, 95, 38, 0.19), 1.76, 1); b.add(thud(b.r, 105, 42, 0.16), 1.84, 0.7); clack(b, 1.85, 0.25, 128, 0.2);
  }),
  // Galerie
  "standuhr-tick": hit("Große Uhr irgendwo im Haus, Tick", 0.35, 0.08, (b) => { click(b, 0, 0.8, b.pick(840, 870), 0.014); click(b, 0.016, 0.3, 560); b.add(modes(b.r, [[172, 0.5, 0.045], [318, 0.25, 0.03]]), 0, 0.5); }, 2),
  "standuhr-tack": hit("Große Uhr irgendwo im Haus, Tack, etwas tiefer", 0.35, 0.074, (b) => { click(b, 0, 0.8, b.pick(655, 680), 0.014); click(b, 0.018, 0.3, 450); b.add(modes(b.r, [[150, 0.5, 0.05], [284, 0.25, 0.03]]), 0, 0.5); }, 2),
  // Bühne
  "zugkordel": hit("Zugkordel läuft 1,8 Sekunden über zwei Rollen, die leise quietschen", 1.95, 0.1, (b) => {
    const speed = (s: number) => Math.sin(Math.PI * Math.min(1, s / 1.8)) ** 0.8;
    b.add(shape(bandNoise(Math.round(1.8 * b.r), b.r, b.rng, [700, 3400]), b.r, (s) => speed(s) * (0.65 + 0.35 * Math.sin(s * 68))), 0, 0.6);
    for (let i = 0; i < 6; i++) { const hz = b.pick(900, 1010); b.add(squeal(b.r, b.rng, 0.12, (s) => hz + 420 * s, 0.5), 0.2 + i * 0.25 + b.pick(0, 0.03), 0.055); }
    b.add(thud(b.r, 150, 90, 0.03), 1.8, 0.25);
  }, 2),
  "applaus-saal": { ...hit("Applaus aus dem dunklen Saal, breit, von überall hinten", 7, 0.3, () => {}), render(t) {
    // Zwei Seiten aus verschiedenen Leuten. Ohne Ort gespielt, hört man sie links und rechts, nicht aus einem Punkt.
    return [0, 1].map(() => {
      const [side] = hit("", 7, 1, (b) => {
        for (let person = 0; person < 24; person++) {
          const beat = b.pick(0.2, 0.31), start = b.pick(0, 0.9), stop = b.pick(4.4, 6.6), near = b.pick(0.2, 0.9);
          for (let s = start; s < stop; s += beat * b.pick(0.92, 1.08)) b.add(clap(b), s, near * Math.min(1, (s - start) / 0.6 + 0.25, (stop - s) / 1.4));
        }
      }).render(t) as [Float32Array];
      return side;
    });
  } },
  // Werkstatt
  "kurbel-sperrt": hit("Spender ist leer gekurbelt: Die Sperre greift, die Kurbel federt zurück", 1.1, 0.34, (b) => {
    for (let i = 0; i < 2; i++) click(b, i * 0.05, 0.3, 820 + (i % 2) * 90);
    clack(b, 0.12, 1, 240, 0.13); b.add(modes(b.r, [[410, 0.4, 0.12], [655, 0.2, 0.08]]), 0.14, 0.2);
    for (const [at, g] of [[0.36, 0.22], [0.6, 0.1]] as const) clack(b, at, g, 300, 0.05);
  }, 2),
  "vogel-rast": hit("Uhrwerkvogel: Die Feder rückt eine Raste weiter", 0.12, 0.07, (b) => { click(b, 0, 1, b.pick(2500, 2750), 0.007); click(b, 0.045, 0.4, 3300, 0.005); }, 3),
  "vogel-ruettelt": hit("Uhrwerkvogel: Der Flügel zuckt, die Blechfedern rascheln", 0.7, 0.08, (b) => {
    for (const [at, g] of [[0.08, 1], [0.2, 0.7], [0.33, 0.85], [0.47, 0.35]] as const) {
      b.add(puff(b.r, b.rng, 0.12, [1300, 6500], 0.02, 0.022), at, 0.5 * g);
      for (let i = 0; i < 4; i++) b.add(metal(b.r, b.rng, b.pick(1900, 3100), 0.018, 4), at + 0.02 * i + b.pick(0, 0.01), 0.12 * g);
    }
  }, 2),
  // Maschinenraum
  "schalter-schlag": later("messerschalter-an", 0.21, "Hauptschalter im Takt des Messers: Schwung, Lichtbogen ab 0,2 s, Schlag bei 0,33 s, Netzbrummen", (b) => { clack(b, 0, 0.12, 330, 0.04); swish(b, 0.32, [260, 1500], 0.22); }),
  "hebel-rastet-oben": later("hebel-hoch", 0.07, "Hebel nach oben, die Raste fällt mit der Bewegung ein", (b) => swish(b, 0.16, [300, 1500], 0.12)),
  "hebel-rastet-unten": later("hebel-runter", 0.07, "Hebel nach unten, der Anschlag fällt mit der Bewegung", (b) => swish(b, 0.16, [250, 1200], 0.12)),
  "schachtklappe": hit("Siegelschacht: Riegel klickt, die Klappe fällt ab 0,12 s auf und federt nach", 1.6, 0.42, (b) => {
    clack(b, 0, 0.45, 620, 0.05); click(b, 0.03, 0.4, 1500);
    creak(b, 0.12, 0.33, 420, 0.2, () => 0.013); clack(b, 0.34, 1, 170, 0.22);
    for (const [at, g] of [[0.6, 0.36], [0.88, 0.16], [1.12, 0.07]] as const) clack(b, at, g, 178, 0.14);
  }),
  "kolben-kehrt": hit("Kolben kehrt um: Stange nimmt das Spiel auf, dumpfer Druck im Zylinder", 0.8, 0.2, (b) => {
    b.add(thud(b.r, 88, 46, 0.11), 0, 1); clack(b, 0.015, 0.6, 285, 0.07); b.add(metal(b.r, b.rng, b.pick(195, 210), 0.1, 5), 0.02, 0.12);
  }, 3),
  "auspuff": hit("Dampfstoß aus dem Zylinder", 1.3, 0.14, (b) => { b.add(puff(b.r, b.rng, 1.25, [900, 5200], 0.05, 0.2), 0, 0.6); b.add(puff(b.r, b.rng, 0.9, [160, 700], 0.03, 0.12), 0, 0.7); }, 3),
};
