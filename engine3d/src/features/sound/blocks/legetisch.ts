// Klänge am Legetisch: kleine schwere Stücke aus Messing auf dickem Leder. Finger und Leder halten das Metall fest, deshalb klingt nichts
// lange nach. Kein Geräusch weiß, ob ein Stück richtig liegt: Die Fassungen wechseln sich nur ab.
import { modes, puff, thud } from "../dsp.ts";
import { hit, type Brush } from "./hits.ts";
import { air } from "./woche2.ts";
import type { BlockSet } from "./types.ts";

/** Messing in der Hand oder auf Leder: unreine Eigentöne, sofort gedämpft. `ring` in Sekunden */
function brass(b: Brush, at: number, gain: number, ring: number): void {
  const hz = b.pick(1480, 1720);
  b.add(modes(b.r, [[hz, 0.5, ring], [hz * 1.013, 0.3, ring * 0.9], [hz * 1.71, 0.34, ring * 0.7], [hz * 2.83, 0.2, ring * 0.45], [hz * 4.12, 0.1, ring * 0.25]]), at, gain);
}
/** Ein Stück setzt auf Leder auf */
function rests(b: Brush, at: number, gain: number): void {
  b.add(thud(b.r, 230, b.pick(108, 124), 0.024), at, gain); b.add(puff(b.r, b.rng, 0.07, [220, 1300], 0.0015, 0.011), at, 0.75 * gain);
}
/** Metall streift über Narbenleder: viele kleine Haken statt eines glatten Rauschens */
function rubs(b: Brush, at: number, seconds: number, gain: number): void {
  air(b, at, seconds, [500, 2600], 0.4 * gain, (x) => Math.sin(Math.PI * x) ** 1.3);
  for (let s = 0; s < seconds; s += b.pick(0.004, 0.01)) b.add(puff(b.r, b.rng, 0.012, [700, b.pick(1800, 3800)], 0.0006, 0.0018), at + s, gain * b.pick(0.1, 0.5) * Math.sin((Math.PI * s) / seconds));
}

export const KEY_TABLE: BlockSet = {
  "messing-aufnehmen": hit("Ein Stück Messing löst sich vom Leder und liegt in der Hand", 0.45, 0.14, (b) => { rubs(b, 0, 0.11, 0.8); brass(b, 0.07, 0.24, 0.028); b.add(puff(b.r, b.rng, 0.16, [260, 1100], 0.012, 0.03), 0.08, 0.35); }, 3),
  "messing-ablegen": hit("Ein Stück Messing setzt weich auf dem Leder auf", 0.45, 0.2, (b) => { rests(b, 0, 1); brass(b, 0.001, 0.16, 0.022); b.add(puff(b.r, b.rng, 0.03, [300, 1200], 0.001, 0.006), b.pick(0.035, 0.05), 0.22); }, 3),
  "messing-dreht": hit("Ein Stück Messing dreht sich um einen Schritt auf dem Leder", 0.3, 0.1, (b) => { rubs(b, 0, b.pick(0.12, 0.15), 1); brass(b, 0.12, 0.07, 0.014); }, 4),
  "messing-sitzt-a": hit("Ein Stück legt sich an das nächste: Leder, dann ein kurzer satter Kontakt von Messing an Messing", 0.5, 0.2, (b) => { rests(b, 0, 0.8); b.add(thud(b.r, 620, 340, 0.012), 0.035, 0.5); brass(b, 0.035, 0.42, 0.034); b.add(puff(b.r, b.rng, 0.02, [1500, 6000], 0.0004, 0.002), 0.035, 0.3); }, 3),
};
