// Dreiecke am Kopf einer Figur, für die Lage ihrer Augen (acquaintance.ts). Der größte Teil der Figur gehört nicht dazu.
import type { Vector3 } from "three/webgpu";

export type Head = { /** Ecken am Kopf, die übrigen fehlen */ at: Vector3[]; index: ArrayLike<number> };
/** Dreiecke am Kopf, je drei Ecken */
export function trianglesOf({ at, index }: Head): Vector3[] {
  const out: Vector3[] = [];
  for (let i = 0; i + 2 < index.length; i += 3) { const a = at[index[i]!], b = at[index[i + 1]!], c = at[index[i + 2]!]; if (a && b && c) out.push(a, b, c); }
  return out;
}
