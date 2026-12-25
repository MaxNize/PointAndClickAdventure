// Haarsträhnen: ein gewölbter Querschnitt entlang einer Kurve, mit allem, was der Haarstoff braucht (UV entlang der Faser,
// Faserrichtung, Wurzel bis Spitze, Kennzahl). Wie eine Strähne fällt, beschreibt die Frisur der Figur.
import type { Vector3 } from "three";

/** Querschnitt, je Ecke Anteil der halben Breite und der Dicke. Erst außen von links nach rechts, dann innen zurück. */
export type Ring = readonly (readonly [number, number])[];
/** Drei Kanten genügen einem einzelnen Haar, das man nur von außen sieht. */
export const THREAD: Ring = [[-1, 0], [0, 1], [1, 0]];

/** Dahin wächst die Strähne: ein `Net` oder eigene Listen */
export type Hair = { readonly position: number[]; readonly normal: number[]; readonly uv: number[]; readonly along: number[]; readonly second: number[]; readonly index: number[]; /** nur beim `Net` */ readonly color?: number[] };
/** Ein Querschnitt an der Stelle `t`, 0 Wurzel bis 1 Spitze */
export type Section = { t: number; /** Faserrichtung */ along: Vector3; /** halbe Breite in Metern */ half: number; /** Ort und Normale der Ecke `[a, b]` des Querschnitts */ corner(a: number, b: number): readonly [Vector3, Vector3] };
export type Strand = { ring: Ring; steps: number; /** Länge in Metern */ length: number; /** Kennzahl, 0 bis 1 */ id: number; /** Rückseite weglassen */ open?: boolean; paint?: readonly number[] };

export function strand(out: Hair, { ring, steps, length, id, open = false, paint }: Strand, section: (k: number) => Section): void {
  const base = out.position.length / 3, m = ring.length;
  for (let k = 0; k <= steps; k++) {
    const { t, along, half, corner } = section(k);
    for (const [a, b] of ring) {
      const [q, n] = corner(a, b);
      out.position.push(q.x, q.y, q.z); out.normal.push(n.x, n.y, n.z); out.uv.push(t * length + id * 3.7, a * half + id * 1.9); out.along.push(along.x, along.y, along.z, 1); out.second.push(t, id);
      if (paint) out.color?.push(...paint);
    }
  }
  for (let k = 0; k < steps; k++) for (let i = 0; i < (open ? m - 1 : m); i++) { const a = base + k * m + i, b = base + k * m + ((i + 1) % m); out.index.push(a, a + m, b, b, a + m, b + m); }
}
