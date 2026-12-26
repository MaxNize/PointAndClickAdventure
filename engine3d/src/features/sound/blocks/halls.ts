// Nachhall je Raumart als Impulsantwort: frühe Rückwürfe, danach Rauschen, dessen Höhen schneller sterben als die Tiefen.
import { bandNoise, between, mix, puff, shape, silence, type Take } from "../dsp.ts";
import type { Block, BlockSet } from "./types.ts";

type Hall = { about: string; /** Nachhallzeit tief, mittel, hoch in Sekunden */ rt: [number, number, number]; /** erster Rückwurf nach Sekunden */ gap: number; early: number; /** Sekunden bis zum Rückwurf vom Ende eines langen Gangs */ far?: number };
function hall({ about, rt, gap, early, far }: Hall): Block {
  return {
    kind: "hall", about, seconds: Math.max(...rt), level: 1,
    render(t: Take) {
      return [0, 1].map(() => {
        const out = silence(t);
        for (let i = 0; i < 9; i++) out[Math.round((gap + i * gap * between(t.rng, 0.5, 0.95)) * t.rate)] = (early * (t.rng() < 0.5 ? -1 : 1)) / (1 + i * 0.6);
        const bands: [number, number][] = [[60, 400], [400, 2500], [2500, 9000]];
        // −60 dB nach rt Sekunden: Zeitkonstante rt / 6,9
        bands.forEach((band, i) => mix(out, t.rate, shape(bandNoise(t.length, t.rate, t.rng, band), t.rate, (s) => Math.min(1, s / 0.02) * Math.exp((-6.9 * s) / rt[i]!)), gap, [0.5, 0.34, 0.3][i]!));
        if (far) for (let k = 1; k <= 4; k++) mix(out, t.rate, puff(t.rate, t.rng, 0.09, [180, 2600 / k], 0.012, 0.018), far * k * between(t.rng, 0.97, 1.03), (1.5 * early) / k);
        return out;
      });
    },
  };
}
export const HALLS: BlockSet = {
  "hall-holzraum": hall({ about: "Kleiner Raum mit viel Holz und Kram, kurz und warm", rt: [0.9, 0.7, 0.4], gap: 0.008, early: 0.7 }),
  "hall-halle": hall({ about: "Maschinenhalle aus Stahl, mittellang und etwas blechern", rt: [1.5, 1.8, 1], gap: 0.013, early: 0.8 }),
  "hall-kuppel": hall({ about: "Hohe steinerne Kuppel, lang und weit", rt: [4.2, 3.6, 1.7], gap: 0.026, early: 0.6 }),
  "hall-saal": hall({ about: "Museumssaal, klar und tief", rt: [2.4, 2.2, 1.2], gap: 0.019, early: 0.6 }),
  "hall-kabinett": hall({ about: "Kleiner trockener Saal mit Fliesen und Bildern, klar und schnell vorbei", rt: [0.7, 0.65, 0.5], gap: 0.015, early: 0.6 }),
  "hall-gang": hall({ about: "Langer Gang aus Stein: Schritte kommen vom anderen Ende zurück", rt: [3, 2.7, 1.3], gap: 0.017, early: 0.6, far: 0.105 }),
  "hall-gewoelbe": hall({ about: "Hoher Saal aus Stein und Holz, weit, aber nicht so lang wie eine Kuppel", rt: [2.9, 2.3, 1], gap: 0.024, early: 0.5 }),
  "hall-regale": hall({ about: "Zwischen Bücherwänden: beinahe schalltot, nur ein kurzer dumpfer Rest", rt: [0.5, 0.3, 0.12], gap: 0.006, early: 0.4 }),
  "hall-theater": hall({ about: "Theater mit Samt und Polstern, dunkel und gedämpft", rt: [1.5, 1, 0.45], gap: 0.016, early: 0.5 }),
};
