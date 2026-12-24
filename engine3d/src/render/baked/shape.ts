// Was gebackenes Licht auf einer gekippten Fläche zeigt. Gespeichert ist Farbe `C` und Hauptrichtung `R` (Länge 0 = Licht
// von überall, 1 = eine einzige Lampe). Die Fläche mit Normale n bekommt `E(n) = C · g(R, n)`. `g` ist die nichtlineare
// Fassung der Kugelfunktionen erster Ordnung (Geomerics, „Reconstructing Diffuse Lighting from Spherical Harmonic Data“):
// im Mittel über alle Richtungen 1, nie negativ, bei einer einzelnen Lampe fast so scharf wie in Wirklichkeit.
import type { Node } from "three/webgpu";
import { exp2, log2, max } from "three/tsl";

type F = Node<"float">;
/** `length` = |R|, `facing` = Kosinus zwischen R und n */
export function shape(length: number, facing: number): number {
  const p = 1 + 2 * length, a = (1 - length) / (1 + length);
  return a + (1 - a) * (p + 1) * Math.max(0, 0.5 + 0.5 * facing) ** p;
}
export function shapeNode(length: F, facing: F): F {
  const p = length.mul(2).add(1), a = length.oneMinus().div(length.add(1));
  return a.add(a.oneMinus().mul(p.add(1)).mul(exp2(log2(max(facing.mul(0.5).add(0.5), 1e-4)).mul(p)))) as F;
}
/** Anteil, der aus der Hauptrichtung kommt, als Stärke einer Lampe dort. Bei einer einzelnen Lampe genau ihre Stärke. */
export const beamNode = (length: F): F => { const a = length.oneMinus().div(length.add(1)); return a.oneMinus().mul(length.mul(2).add(2)).mul(length) as F; };
/** Kleiner wird `g` beim Zurückrechnen nicht angesetzt: Sonst glühten Kanten, die ins streifende Licht kippen. */
export const LEAST = 0.2;
