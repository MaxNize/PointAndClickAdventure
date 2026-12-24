// Umgebungsverdeckung einer importierten Figur: Strahlen in der Bindehaltung gegen das volle Modell der Quelle.
import { buildBvh } from "../bvh.ts";
import type { Source, SourcePart } from "./read.ts";

/** Punkte eines Teils, die im Netz bleiben. */
export type Kept = { part: SourcePart; /** Nummern in der Quelle */ keep: Uint32Array };

const RAYS = 36, REACH = 0.085, STRENGTH = 0.9;

/** `unshaded`: Teile, die weder verdeckt werden noch verdecken. Ergebnis je Punkt 0 (zu) bis 1 (offen). */
export function occlusion(source: Pick<Source, "parts">, unshaded: ReadonlySet<string>): (s: Kept) => Float32Array {
  const soup: number[] = [];
  for (const p of source.parts.values()) if (!unshaded.has(p.name)) for (const i of p.index) soup.push(p.position[i * 3], p.position[i * 3 + 1], p.position[i * 3 + 2]);
  const bvh = buildBvh(Float64Array.from(soup));
  return ({ part, keep }) => {
    const out = new Float32Array(keep.length).fill(1);
    if (unshaded.has(part.name)) return out;
    keep.forEach((v, at) => {
      const [nx, ny, nz] = part.normal.subarray(v * 3, v * 3 + 3), [x, y, z] = [nx, ny, nz].map((n, k) => part.position[v * 3 + k] + n * 0.0012), flat = Math.abs(nx) < 0.8, l = flat ? Math.hypot(nz, ny) : Math.hypot(nz, nx);
      const t = flat ? [0, -nz / l, ny / l] : [nz / l, 0, -nx / l], b = [ny * t[2] - nz * t[1], nz * t[0] - nx * t[2], nx * t[1] - ny * t[0]];
      let open = 0;
      for (let i = 0; i < RAYS; i++) {
        const u = (i + 0.5) / RAYS, r = Math.sqrt(u), a = i * Math.PI * (3 - Math.sqrt(5)), p = Math.cos(a) * r, q = Math.sin(a) * r, w = Math.sqrt(1 - u), far = REACH * (0.12 + 0.88 * ((i * 0.6180339887 + 0.37) % 1));
        if (!bvh.hit(x, y, z, t[0] * p + b[0] * q + nx * w, t[1] * p + b[1] * q + ny * w, t[2] * p + b[2] * q + nz * w, far)) open++;
      }
      out[at] = 1 - (1 - open / RAYS) * STRENGTH;
    });
    return out;
  };
}
