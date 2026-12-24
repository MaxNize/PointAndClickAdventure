// Rautenpolster als Höhenfeld: Falten auf den Rautenseiten, Knöpfe an ihren Kreuzungen. Das Netz folgt den Falten, darum
// reichen 20 Dreiecke je Raute: ein schmaler Streifen an den Falten, innen vier um die Mitte.
import type { BufferGeometry } from "three";
import type { Kit } from "../kit/types.ts";
import { finish, type V2 } from "../kit/solid.ts";
import { archHalf, DOORWAY, own } from "../kit/doorway.ts";

/** Lichtes Maß des Holzrahmens, Tiefe der Falten und Höhe der Kissen (z an der geschlossenen Tür). */
export const PAD = { half: 0.462, bottom: 0.19, fold: -0.004, top: 0.03 };
/** Raute 21 × 30 cm. Eine Kreuzung liegt auf der Mittelachse in Griffhöhe. */
const WIDE = 0.21, TALL = 0.3, RISE = 1.12, FIELDS = [0, 0.16, 0.84, 1], UNDER = 0.012;

/** Abstand vom Rand des Rahmens, innen positiv. */
const inset = (x: number, y: number): number => Math.min(y - PAD.bottom, y > DOORWAY.spring ? PAD.half - Math.hypot(x, y - DOORWAY.spring) : PAD.half - Math.abs(x));
/** Punkte draußen rücken auf den Rand, 12 mm unter der Leiste. */
const pull = (x: number, y: number): V2 => {
  const r = PAD.half + UNDER, low = Math.max(y, PAD.bottom - UNDER), d = Math.hypot(x, low - DOORWAY.spring);
  if (low > DOORWAY.spring) return d > r ? [(x * r) / d, DOORWAY.spring + ((low - DOORWAY.spring) * r) / d] : [x, low];
  return [Math.sign(x) * Math.min(Math.abs(x), archHalf(r, low)), low];
};

export function padding(kit: Kit): { cloth: BufferGeometry; buttons: V2[] } {
  const at = (u: number, v: number): V2 => [((u + v) * WIDE) / 2, RISE + ((u - v) * TALL) / 2], points: number[] = [], index: number[] = [], buttons: V2[] = [];
  const height = (u: number, v: number, x: number, y: number) => {
    const puff = (Math.abs(Math.sin(Math.PI * u)) * Math.abs(Math.sin(Math.PI * v))) ** 0.42, edge = Math.min(1, Math.max(0, inset(x, y)) / 0.05) ** 0.5;
    return PAD.fold + (PAD.top - PAD.fold) * puff * (0.25 + 0.75 * edge) + 0.0015 * (kit.noise(x * 14, y * 14, 5) - 0.5);
  };
  for (let i = -12; i < 12; i++) for (let j = -12; j < 12; j++) {
    const [bx, by] = at(i, j);
    if (inset(bx, by) > 0.03) buttons.push([bx, by]);
    const spots = FIELDS.flatMap((b) => FIELDS.map((a) => { const [u, v] = [i + a, j + b], raw = at(u, v); return { raw, u, v }; }));
    if (spots.every(({ raw: [x, y] }) => inset(x, y) < -UNDER)) continue;
    const base = points.length / 3, n = FIELDS.length, put = (x: number, y: number, u: number, v: number) => { const [px, py] = pull(x, y); points.push(px, py, height(u, v, px, py)); };
    for (const { raw: [x, y], u, v } of spots) put(x, y, u, v);
    put(...at(i + 0.5, j + 0.5), i + 0.5, j + 0.5);
    for (let b = 0; b + 1 < n; b++) for (let a = 0; a + 1 < n; a++) {
      const k = b * n + a, s = base + k, middle = base + n * n;
      if ([k, k + 1, k + n, k + n + 1].every((q) => { const [x, y] = spots[q]!.raw; return inset(x, y) < -UNDER; })) continue;
      if (a === 1 && b === 1) index.push(s, middle, s + 1, s + 1, middle, s + n + 1, s + n + 1, middle, s + n, s + n, middle, s);
      // Diagonale vom Knopf zur Kissenmitte
      else index.push(...((a < 2) === (b < 2) ? [s, s + n + 1, s + 1, s, s + n, s + n + 1] : [s, s + n, s + 1, s + 1, s + n, s + n + 1]));
    }
  }
  const cloth = finish({ points, index }, { crease: 75 });
  kit.paint(cloth, { tone: 0.45, where: ([, , z]) => Math.max(0, (z - 0.006) / 0.02) });
  return { cloth: own(kit.paint(cloth, { tone: -0.3, dirt: 0.12, where: ([, , z]) => Math.max(0, 1 - (z - PAD.fold) / 0.01) })), buttons };
}
