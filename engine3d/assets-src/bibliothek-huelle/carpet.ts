// Der Teppich der Bibliothek: Er deckt den ganzen Laufweg, denn hier soll man keinen Schritt hören. Grund aus Samt, Borten und Zeichen
// sind eigene flache Streifen, so bleiben sie auch aus der Nähe scharf. Vor dem Pult ist er durchgewetzt.
import type { BufferGeometry } from "three";
import { cloth } from "../bett-links/bedding.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { CARPET } from "./measures.ts";

const [X0, X1] = CARPET.x, [Z0, Z1] = CARPET.z, HIGH = 0.011;
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
const clamp = (t: number) => Math.min(1, Math.max(0, t));
/** Wo gelaufen wird: vor den Regalen von Tür zu Tür, vom Gitter zum Pult, und davor bleibt jeder stehen */
const LINES: readonly (readonly [V2, V2, number])[] = [[[0.8, 1.35], [9.2, 1.35], 0.42], [[8.4, 1.4], [5.9, 3.6], 0.4], [[4, 4.2], [5, 4.2], 0.5]];
const toLine = ([x, z]: V2, [ax, az]: V2, [bx, bz]: V2) => { const t = clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2)); return Math.hypot(x - ax - t * (bx - ax), z - az - t * (bz - az)); };
const trodden = (kit: Kit, x: number, z: number) => Math.max(...LINES.map(([a, b, r]) => clamp(1.2 - toLine([x, z], a, b) / r))) * (0.35 + 0.8 * kit.noise(x * 3, z * 3.4, 4));
const rise = (kit: Kit, x: number, z: number) => HIGH * clamp(Math.min(x - X0, X1 - x, z - Z0, Z1 - z) / 0.02) + 0.003 * kit.noise(x * 1.7, z * 1.7, 2);

/** Streifen auf dem Teppich, folgt seiner Oberfläche */
function strip(kit: Kit, points: readonly V2[], half: number, tone: number): BufferGeometry {
  const line: V3[] = points.flatMap(([x, z], i): V3[] => {
    const next = points[i + 1];
    if (!next) return [[x, rise(kit, x, z) + 0.0012, z]];
    const n = Math.max(1, Math.round(Math.hypot(next[0] - x, next[1] - z) / 0.3));
    return Array.from({ length: n }, (_, k): V3 => { const u = x + ((next[0] - x) * k) / n, v = z + ((next[1] - z) * k) / n; return [u, rise(kit, u, v) + 0.0012, v]; });
  });
  const g = kit.tube(line, 0.002, { bend: 0, profile: [[-half, 0], [half, 0], [half, 0.0008], [-half, 0.0008]], normal: [0, 1, 0] });
  return own(kit.paint(kit.paint(g, { tone }), { tone: -0.5, dirt: 0.5, wear: 0.3, where: ([x, , z]) => trodden(kit, x, z) }));
}
const frameAt = (inset: number): V2[] => [[X0 + inset, Z0 + inset], [X1 - inset, Z0 + inset], [X1 - inset, Z1 - inset], [X0 + inset, Z1 - inset], [X0 + inset, Z0 + inset]];
const ringAt = (cx: number, cz: number, r: number, n = 28): V2[] => Array.from({ length: n + 1 }, (_, i): V2 => [cx + Math.cos((i * 2 * Math.PI) / n) * r, cz + Math.sin((i * 2 * Math.PI) / n) * r]);
const lozenge = (cx: number, cz: number, a: number, b: number): V2[] => [[cx - a, cz], [cx, cz - b], [cx + a, cz], [cx, cz + b], [cx - a, cz]];

function marks(kit: Kit): BufferGeometry[] {
  const out: BufferGeometry[] = [], add = (points: readonly V2[], half: number, tone: number) => out.push(strip(kit, points, half, tone));
  add(frameAt(0.07), 0.012, 0.7); add(frameAt(0.13), 0.004, 0.5); add(frameAt(0.42), 0.018, 0.6); add(frameAt(0.47), 0.005, 0.4);
  // Borte: Zickzack mit Punkten
  const wave = (from: V2, to: V2) => { const long = Math.hypot(to[0] - from[0], to[1] - from[1]), n = Math.round(long / 0.17), [dx, dz] = [(to[0] - from[0]) / n, (to[1] - from[1]) / n], side = 0.072; add(Array.from({ length: n + 1 }, (_, i): V2 => { const s = i % 2 ? side : -side; return [from[0] + dx * i - Math.sign(dz) * s, from[1] + dz * i + Math.sign(dx) * s]; }), 0.009, 0.45); };
  const q = 0.275, [a, b, c, d] = frameAt(q) as [V2, V2, V2, V2, V2];
  wave(a, b); wave(b, c); wave(d, c); wave(a, d);
  // Fünf Rauten mit Kreis und Zeichen, dazwischen kleine Kreuze
  const cz = (Z0 + Z1) / 2;
  for (let i = 0; i < 5; i++) {
    const cx = X0 + 0.5 + ((X1 - X0 - 1) * (i + 0.5)) / 5;
    add(lozenge(cx, cz, 0.7, 1.9), 0.014, 0.6); add(lozenge(cx, cz, 0.61, 1.68), 0.005, 0.35); add(ringAt(cx, cz, 0.34), 0.011, 0.7); add(ringAt(cx, cz, 0.28), 0.004, 0.4);
    add(lozenge(cx, cz, 0.2, 0.2), 0.007, 0.6); add(ringAt(cx, cz, 0.05, 12), 0.007, 0.8);
    for (const s of [-1, 1]) { add(lozenge(cx, cz + s * 1.05, 0.13, 0.22), 0.006, 0.5); add([[cx, cz + s * 0.4], [cx, cz + s * 0.78]], 0.005, 0.4); }
  }
  return out;
}
export function carpet(kit: Kit): { wool: BufferGeometry; inlay: BufferGeometry } {
  const wool = cloth(60, 100, (v, u): V3 => { const x = X0 + (X1 - X0) * u, z = Z0 + (Z1 - Z0) * v; return [x, rise(kit, x, z), z]; }, 0);
  kit.paint(wool, { tone: -0.65, wear: 0.05 });
  kit.paint(wool, { tone: -0.8, where: ([x, , z]) => (Math.min(x - X0, X1 - x, z - Z0, Z1 - z) < 0.42 ? 0.8 : 0) });
  kit.paint(wool, { tone: 0.55, wear: 0.7, dirt: 0.25, where: ([x, , z]) => trodden(kit, x, z) });
  return { wool: own(wool), inlay: own(kit.merge(marks(kit))) };
}
