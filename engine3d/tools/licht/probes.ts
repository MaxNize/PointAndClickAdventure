// Gitter aus Messpunkten für alles, was sich bewegt: Türen, Pressenteile, Figuren. Jeder Punkt kennt das Licht aus allen
// Richtungen als Farbe und Hauptrichtung (Kugelfunktionen erster Ordnung, die Richtung für alle Farben gemeinsam).
import type { BakeRoom } from "./scene.ts";

export const PROBE_SPACING = 0.5;
export type Grid = { min: [number, number, number]; count: [number, number, number]; spacing: number };

/** Gitter über den ganzen Raum. Die äußersten Punkte liegen knapp innerhalb der Hülle. */
export function probeGrid({ tri, lit }: Pick<BakeRoom, "tri" | "lit">, spacing = PROBE_SPACING): { grid: Grid; point: Float32Array } {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < lit * 9; i++) { lo[i % 3] = Math.min(lo[i % 3]!, tri[i]!); hi[i % 3] = Math.max(hi[i % 3]!, tri[i]!); }
  const count = lo.map((v, k) => Math.max(2, Math.ceil((hi[k]! - v) / spacing))) as Grid["count"], min = lo.map((v, k) => (v + hi[k]! - (count[k]! - 1) * spacing) / 2) as Grid["min"], point: number[] = [];
  for (let z = 0; z < count[2]; z++) for (let y = 0; y < count[1]; y++) for (let x = 0; x < count[0]; x++) point.push(min[0] + x * spacing, min[1] + y * spacing, min[2] + z * spacing);
  return { grid: { min, count, spacing }, point: Float32Array.from(point) };
}

/** Punkte in Wänden und Möbeln (`bad`) übernehmen die Werte des nächsten freien Punkts. */
export function fillProbes(point: Float32Array, bad: Uint8Array, layers: readonly Float32Array[], channels: number): void {
  const free = [...bad.keys()].filter((i) => !bad[i]);
  if (!free.length) return;
  bad.forEach((b, i) => {
    if (!b) return;
    let best = free[0]!, least = Infinity;
    for (const j of free) { const d = Math.hypot(point[i * 3]! - point[j * 3]!, point[i * 3 + 1]! - point[j * 3 + 1]!, point[i * 3 + 2]! - point[j * 3 + 2]!); if (d < least) { least = d; best = j; } }
    for (const l of layers) l.copyWithin(i * channels, best * channels, (best + 1) * channels);
  });
}
