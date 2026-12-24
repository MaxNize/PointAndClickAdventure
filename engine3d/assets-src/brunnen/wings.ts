// Flügel des Putto: ein kräftiger Bogen, daran drei Lagen einzelner Federn. Jede Feder ist ein geschlossener Körper mit
// Kiel, dickere kurze Decken stecken über den langen Schwingen, so stimmt der Flügel von beiden Seiten.
import type { BufferGeometry } from "three";
import type { Kit } from "../kit/index.ts";
import { finish, type V3 } from "../kit/solid.ts";
import { sculpt } from "./still.ts";

/** Ort im Flügel: u nach außen, v nach oben, w Dicke. */
type Plane = (u: number, v: number, w: number) => V3;
const RAD = Math.PI / 180;
/** Vorderkante von der Wurzel zur Hand. */
const EDGE = [[0, 0], [0.03, 0.04], [0.068, 0.076], [0.108, 0.098], [0.14, 0.104]] as const;
const edge = (t: number) => { const s = t * (EDGE.length - 1), i = Math.min(EDGE.length - 2, Math.floor(s)), f = s - i; return [EDGE[i][0] + (EDGE[i + 1][0] - EDGE[i][0]) * f, EDGE[i][1] + (EDGE[i + 1][1] - EDGE[i][1]) * f] as const; };

/** Halbe Breite der Feder an den Schnitten, Spitze rund. */
const CUTS = [[0, 0.5], [0.32, 0.86], [0.7, 1], [0.91, 0.8], [1, 0.22]] as const;
const ACROSS = [[-1, 0], [-0.45, 0.62], [0, 1], [0.45, 0.62], [1, 0]] as const;

function feather(plane: Plane, at: readonly [number, number], degrees: number, length: number, width: number, thick: number, twist: number, bend: number): BufferGeometry {
  const points: number[] = [], index: number[] = [], n = ACROSS.length, ring = (n - 1) * 2;
  CUTS.forEach(([t, half]) => {
    const a = (degrees - bend * t * t) * RAD, c = Math.cos(a), s = Math.sin(a), h = thick * (0.55 + 0.45 * (1 - t)) * (t > 0.98 ? 0.5 : 1);
    const put = (q: number, up: number) => { const x = half * width * q; points.push(...plane(at[0] + c * length * t - s * x, at[1] + s * length * t + c * x, up * h + x * twist)); };
    ACROSS.forEach(([q, z]) => put(q, z));
    ACROSS.slice(1, -1).reverse().forEach(([q, z]) => put(q, -z));
  });
  for (let i = 0; i < CUTS.length - 1; i++) for (let j = 0; j < ring; j++) { const k = i * ring, m = (j + 1) % ring; index.push(k + j, k + ring + j, k + ring + m, k + j, k + ring + m, k + m); }
  for (const [k, flip] of [[0, false], [(CUTS.length - 1) * ring, true]] as const) for (let j = 1; j < ring - 1; j++) index.push(k, ...(flip ? [k + j + 1, k + j] : [k + j, k + j + 1]));
  // Der linke und der rechte Flügel laufen gegensinnig, deshalb entscheidet das Volumen über die Richtung
  let sum = 0;
  for (let i = 0; i < index.length; i += 3) { const [a, b, c] = [0, 1, 2].map((q) => points.slice(index[i + q] * 3, index[i + q] * 3 + 3)); sum += a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0]); }
  return finish({ points, index: sum < 0 ? index.reverse() : index }, { crease: 62 });
}

/** `side` 1 ist seine linke Seite. `lift` dreht den Flügel in seiner Ebene, `sweep` legt ihn nach hinten. */
export function wing(kit: Kit, side: 1 | -1, root: V3, lift: number, sweep: number): BufferGeometry[] {
  const c = Math.cos(lift * RAD), s = Math.sin(lift * RAD), cs = Math.cos(sweep * RAD), sn = Math.sin(sweep * RAD), random = kit.rng(`federn${side}`);
  const plane: Plane = (u0, v0, w0) => {
    const u = u0 * c - v0 * s, v = u0 * s + v0 * c, w = w0 - u * u * 0.5 + 0.018 * Math.sin(u * 13); // Spitze schwingt zurück
    return [root[0] + side * (u * cs - w * sn), root[1] + v * 0.98 + w * 0.1, root[2] - u * sn - w * -cs - v * 0.16];
  };
  const out: BufferGeometry[] = [], row = (n: number, from: number, to: number, first: number, last: number, long: number, short: number, width: number, thick: number) => {
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), [u, v] = edge(from + (to - from) * t), wild = random() - 0.5;
      out.push(feather(plane, [u, v], first + (last - first) * t ** 0.86 + wild * 4, (long + (short - long) * t ** 0.8) * (1 + wild * 0.08), width * (1 - t * 0.12), thick, 0.16, 16));
    }
  };
  row(8, 1, 0.1, 40, -80, 0.118, 0.078, 0.0225, 0.0056); // Schwingen
  row(7, 0.98, 0.08, 32, -78, 0.07, 0.048, 0.0185, 0.0092); // große Decken
  row(6, 0.92, 0.06, 20, -74, 0.04, 0.03, 0.0155, 0.0124); // kleine Decken
  const { sdf } = kit, at = (t: number): V3 => { const [u, v] = edge(t); return plane(u, v, 0); };
  out.push(sculpt(kit, at(0.5), [{ shape: sdf.limb([plane(-0.028, -0.012, 0.004), at(0), at(0.25), at(0.5), at(0.75), at(1)], [0.017, 0.0165, 0.0145, 0.0135, 0.012, 0.0095], 0.012) }], { cell: 0.0065, tolerance: 0.0012, min: 0.009, max: 0.026 }));
  return out;
}
