// Der Mopp des Hausmeisters. Der Stiel hat Länge und Stärke seines Besens, die Fransen sind eine eigene Funktion: Im Eimer liegen
// sie über dem Rand des Wassers, an einem Werkzeug in der Hand hängen sie frei. Kein Teil von `kit`, wird direkt eingebunden.
import type { BufferGeometry } from "three";
import type { V3 } from "./solid.ts";
import type { Kit } from "./types.ts";

export const MOP = { radius: 0.0132, length: 1.42 } as const;
/** Verlauf einer Franse ab der Klemme. `angle` um den Stiel, `random` streut je Franse. */
export type Lay = (angle: number, random: () => number) => V3[];

/** Fransen hängen von der Klemme im Ursprung nach −Y: `length` bis zum Saum, unten im Umkreis `spread` */
export const hanging = (length: number, spread: number): Lay => (angle, random) => {
  const r = spread * (0.55 + random() * 0.45), low = length * (0.9 + random() * 0.1), twist = (random() - 0.5) * 0.5;
  return [[Math.cos(angle) * 0.018, 0, Math.sin(angle) * 0.018], [Math.cos(angle) * r * 0.7, -low * 0.3, Math.sin(angle) * r * 0.7], [Math.cos(angle + twist) * r, -low * 0.7, Math.sin(angle + twist) * r], [Math.cos(angle + twist * 1.6) * r * 0.92, -low, Math.sin(angle + twist * 1.6) * r * 0.92]];
};

export type FringeOptions = { lay: Lay; count?: number; seed?: string; /** Halbe Stärke einer Franse */ thick?: number; /** Rundung an jedem Punkt des Verlaufs, 0 bei dicht gesetzten Punkten */ bend?: number };
/** Eine Geometrie je Franse, damit jede ihren eigenen Ton bekommen kann */
export function mopFringe(kit: Kit, { lay, count = 26, seed = "mopp", thick = 0.0058, bend = 0.03 }: FringeOptions): BufferGeometry[] {
  const random = kit.rng(seed);
  return Array.from({ length: count }, (_, i) => kit.tube(lay((i / count) * 2 * Math.PI + random() * 0.2, random), thick, { radial: 5, bend }));
}

/** Klemme, in der die Fransen stecken: Unterkante im Ursprung, der Stiel geht nach +Y hinein */
export const mopClamp = (kit: Kit): BufferGeometry => kit.lathe([[0, 0], [0.024, 0], [0.028, 0.02], [0.022, 0.05], [0.0142, 0.06]], { segments: 18 });
