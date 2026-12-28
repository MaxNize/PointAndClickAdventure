// Matratze, Kissen, umgeschlagenes Laken und die schwere Wolldecke. Der Stoff ist eine einzige Fläche: oben von einem
// Schläfer vieler Jahre eingedrückt, an der Seite in Falten, die nach unten weiter werden.
import type { BufferGeometry } from "three";
import { finish, type V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

const clamp = (t: number) => Math.min(1, Math.max(0, t));
const smooth = (t: number) => clamp(t) ** 2 * (3 - 2 * clamp(t));
/** Fläche aus einem Gitter, `at(u, v)` mit u und v von 0 bis 1. Beide Seiten, damit der Saum nicht hohl ist. */
export function cloth(nu: number, nv: number, at: (u: number, v: number) => V3, back = 0.006): BufferGeometry {
  const points: number[] = [], index: number[] = [], row = nu + 1;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) points.push(...at(i / nu, j / nv));
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * row + i, b = a + 1, c = a + row, d = c + 1;
    index.push(a, b, c, b, d, c);
  }
  const second = index.slice(), total = [...points];
  if (back === 0) return finish({ points, index }, { crease: 80 });
  // Rückseite aus denselben Punkten, um die Stoffdicke versetzt
  for (let k = 0; k < points.length; k += 3) total.push(points[k], points[k + 1] - back, points[k + 2] - back * 0.6);
  const off = points.length / 3;
  for (let k = 0; k < second.length; k += 3) index.push(off + second[k], off + second[k + 2], off + second[k + 1]);
  return finish({ points: total, index }, { crease: 80 });
}

export const TOP = 0.47, FRONT = 0.455;
/** Querschnitt: `s` läuft in Metern von der Wandseite über die Kante bis zum Saum */
export function across(s: number, hang: number): [y: number, z: number, over: number] {
  const flat = 0.85, r = 0.07, bend = (Math.PI / 2) * r;
  if (s < flat) return [TOP, FRONT - r - flat + s, 0];
  if (s < flat + bend) { const a = (s - flat) / r; return [TOP - r + Math.cos(a) * r, FRONT - r + Math.sin(a) * r, 0]; }
  const down = s - flat - bend;
  return [TOP - r - down, FRONT, clamp(down / hang)];
}

/** Kuhle der Schläfer (m). Matratze und Decke sinken gleich weit ein, sonst stößt die Matratze durch den Stoff. */
export const hollow = (x: number, z: number): number => 0.026 * Math.exp(-(((x - 0.05) / 0.42) ** 2) - ((z + 0.06) / 0.24) ** 2);

/** Größerer der beiden Werte, auf `k` Metern weich verbunden. Weiter auseinander bleibt der größere unverändert. */
const over = (a: number, b: number, k = 0.02): number => Math.max(a, b) + (Math.max(k - Math.abs(a - b), 0) ** 2) / (4 * k);

/** `hang`: Länge über der Kante, `lift`: Abstand zum Bett, `seed`: eigene Falten (m) */
export type Drape = { hang?: number; lift?: number; seed?: number };
/** Vorderkante des Seitenbretts samt Luft: Bis hierher fallen Falten zurück, dahinter stünde das Holz im Stoff. */
const RAIL = 0.46;
/** So weit liegt ein Tuch mindestens über dem Stoff darunter: seine Dicke und etwas Luft */
const GAP = 0.012;

/** Ort des Stoffs, `s` wie in `across`. Kleine Knitter laufen schräg, wo sie jemand glatt gestrichen hat. */
function lie({ noise }: Kit, x: number, s: number, { hang = 0.27, lift = 0.012, seed = 1 }: Drape): V3 {
  const [y, z, low] = across(s, hang);
  const crease = 1 - Math.abs(2 * noise(x * 5.2 + s * 3.1, s * 4.4 - x * 1.7, seed) - 1), fine = noise(x * 13, s * 11, seed + 4) - 0.5;
  const nap = 0.024 * crease ** 4 + 0.007 * fine, dent = hollow(x, z);
  const wide = x * 23 + 2.2 * noise(x * 3, seed, 2), fold = low * (0.036 * Math.sin(wide) + 0.016 * Math.sin(x * 51 + seed)) * (0.55 + 0.9 * noise(x * 2.4, 3, seed));
  const hem = low * 0.035 * (noise(x * 2.2, 8, seed) - 0.5), top = 1 - smooth(low * 3), out = z + lift + low * 0.02 + fold + nap * (1 - top);
  return [x + low * 0.01 * Math.cos(wide), y + lift + (nap - dent) * top + hem, out + (over(out, RAIL) - out) * (1 - top)];
}

/** Decke von x0 bis x1 mit Saumhöhe je Ort. `under`: der Stoff, auf dem sie liegt und dessen Falten sie nie durchstößt */
export function blanket(kit: Kit, x0: number, x1: number, { nu = 150, nv = 84, under, ...own }: Drape & { nu?: number; nv?: number; under?: Drape } = {}): BufferGeometry {
  const { hang = 0.27, seed = 1 } = own, total = 0.85 + 0.11 + hang;
  return cloth(nv, nu, (v, u) => {
    const x = x0 + (x1 - x0) * u + 0.018 * Math.sin(v * 5 + seed) * v, p = lie(kit, x, v * total, own);
    if (!under) return p;
    const q = lie(kit, x, v * total, under);
    return [q[0], over(p[1], q[1] + GAP), over(p[2], q[2] + GAP)];
  });
}

/** Kissen mit eingezogenen Ecken und der Mulde eines Kopfes */
export function pillow(kit: Kit, at: V3, turn: number): BufferGeometry {
  const w = 0.29, d = 0.38, h = 0.085, n = 34, half = (s: number) => cloth(n, n, (u, v) => {
    const a = u * 2 - 1, b = v * 2 - 1, edge = (1 - Math.abs(a) ** 3.2) * (1 - Math.abs(b) ** 3.2), pinch = 1 - 0.07 * (Math.abs(a) ** 6 * (1 - b * b) + Math.abs(b) ** 6 * (1 - a * a));
    const dent = 0.035 * Math.exp(-((a / 0.42) ** 2) - ((b - 0.1) / 0.36) ** 2), wrinkle = 0.008 * (kit.noise(a * 3.2 + b, b * 3.4, 6) - 0.5) + 0.006 * (kit.noise(a * 9, b * 8, 2) - 0.5);
    const y = h * Math.max(0, edge) ** 0.42 * (s > 0 ? 1 : 0.6) - (s > 0 ? dent - wrinkle * edge : 0);
    return [s * a * w * pinch, s * y, -b * d * pinch];
  }, 0);
  return kit.place(kit.merge(half(1), half(-1)), { at, rotate: [0, turn, 0] });
}
