// Zusatzdaten je Punkt für den neuen Figurenstoff (src/materials/recipes-stoff.ts): zweite UV und Faserrichtung im Haar.
import { BufferAttribute, type BufferGeometry } from "three";
import type { FreshPart } from "./shape.ts";

/** Ein fertiges Teil: die gebliebenen Punkte `keep` und Dreiecke darauf */
export type Kept = { part: FreshPart; keep: Uint32Array };

/**
 * Zweite UV: x Abrieb (Haar: 0 Wurzel, 1 Spitze), y Kennzahl der Strähne oder des Teils. Teile ohne eigene Angabe bekommen sie von
 * `other`, sonst 0 und 0,5. Haar trägt zusätzlich seine Faserrichtung als Tangente.
 */
export function addData(g: BufferGeometry, slims: readonly Kept[], other?: (part: FreshPart, at: number) => Float32Array | undefined): void {
  const second: number[] = [], along: number[] = [];
  slims.forEach(({ part, keep }, at) => {
    const own = part.second ?? other?.(part, at), fibre = part.along;
    for (const v of keep) { second.push(own?.[v * 2] ?? 0, own?.[v * 2 + 1] ?? 0.5); if (fibre) along.push(...fibre.subarray(v * 4, v * 4 + 4)); }
  });
  g.setAttribute("uv1", new BufferAttribute(Float32Array.from(second), 2));
  if (along.length) g.setAttribute("tangent", new BufferAttribute(Float32Array.from(along), 4));
}

/** `glas` liest in COLOR_0 Verdeckung, Abnutzung, Schmutz und Tönung. Mit der Farbe der Vorlage dort war das Glas voller Staub und
 *  im Lampenlicht undurchsichtig orange. */
export function clearGlass(g: BufferGeometry): void {
  const { color } = g.attributes as { color: BufferAttribute };
  for (let i = 0; i < color.count; i++) color.setXYZW(i, 1, 0, 0.09, 0.5);
}
