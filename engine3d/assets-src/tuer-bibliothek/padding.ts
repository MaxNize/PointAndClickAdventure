// Polster der Bibliothekstür: schmale, hohe Rauten hinter einem Spitzbogen. Das Raster liegt so, dass jede Falte auf einer Netzkante läuft.
import type { BufferGeometry } from "three";
import { own } from "../kit/doorway.ts";
import { finish, type V2, type V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

/** Feld im Rahmen: halbe Breite, Unterkante, Kämpfer und Halbmesser der beiden Bogenhälften */
export const FIELD = { half: 0.405, low: 0.25, spring: 1.58, r: 0.72 } as const;
/** Raute: Breite und Höhe. `rise` ist die Höhe eines Knopfes auf der Mittelachse. */
const LOZENGE = { w: 0.162, h: 0.33, rise: 0.58 } as const, FINE = 8, PUFF = 0.03;

/** Halbe Breite des Spitzbogens in Höhe y, außerhalb negativ */
export function halfAt(y: number, grow = 0): number {
  const { half, low, spring, r } = FIELD;
  if (y < low - grow) return -1;
  return y <= spring ? half + grow : Math.sqrt(Math.max(0, (r + grow) ** 2 - (y - spring) ** 2)) - (r - half);
}
export const apex = (grow = 0): number => FIELD.spring + Math.sqrt((FIELD.r + grow) ** 2 - (FIELD.r - FIELD.half) ** 2);
/** Umriss gegen den Uhrzeigersinn, links unten beginnend */
export function lancet(grow = 0, steps = 14): V2[] {
  const { half, low, spring } = FIELD, top = apex(grow), right = Array.from({ length: steps }, (_, i): V2 => { const y = spring + ((top - spring) * Math.sin((i / steps) * (Math.PI / 2))); return [halfAt(y, grow), y]; });
  return [[-half - grow, low - grow], [half + grow, low - grow], ...right, [0, top], ...right.map(([x, y]): V2 => [-x, y]).reverse()];
}

const { w: W, h: H, rise: RISE } = LOZENGE, DX = W / FINE, DY = H / FINE, COLS = Math.ceil(FIELD.half / DX) + 1, FIRST = Math.floor((FIELD.low - RISE) / DY) - 1, LAST = Math.ceil((apex() - RISE) / DY) + 1;
/** Lage im Rautenraster: An den Falten ist u oder v ganzzahlig, an den Knöpfen beide */
const lozenge = (i: number, j: number): V2 => [i / FINE + j / FINE, i / FINE - j / FINE];
const offFold = (t: number): number => Math.abs(t - Math.round(t));

/** Wie hoch das Polster steht: bauchig in der Raute, flach am Rahmen */
function swell(kit: Kit, i: number, j: number): V3 {
  const x = i * DX, y = RISE + j * DY, [u, v] = lozenge(i, j), puff = Math.abs(Math.sin(Math.PI * u) * Math.sin(Math.PI * v)) ** 0.42;
  const edge = Math.min(1, Math.max(0, Math.min(halfAt(y) - Math.abs(x), y - FIELD.low)) / 0.05) ** 0.5;
  return [x, y, PUFF * puff * (0.3 + 0.7 * edge) + 0.0015 * (kit.noise(x * 14, y * 14, 5) - 0.5)];
}
/** Knöpfe, wo sich zwei Falten kreuzen, mit Abstand zum Rahmen */
function buttonsAt(): V2[] {
  const out: V2[] = [], free = ([x, y]: V2) => halfAt(y) - Math.abs(x) > 0.03 && y > FIELD.low + 0.03 && y < apex() - 0.06;
  for (let j = FIRST; j <= LAST; j++) for (let i = -COLS; i <= COLS; i++) if (Math.max(...lozenge(i, j).map(offFold)) < 1e-6) out.push([i * DX, RISE + j * DY]);
  return out.filter(free);
}
/** Polster und Knöpfe einer Seite, Falten bei z = 0 */
export function padding(kit: Kit): { cloth: BufferGeometry; buttons: V2[] } {
  const points: number[] = [], index: number[] = [], wide = 2 * COLS + 1, inside = (k: number) => halfAt(points[3 * k + 1]!, 0.03) >= Math.abs(points[3 * k]!);
  for (let j = FIRST; j <= LAST; j++) for (let i = -COLS; i <= COLS; i++) points.push(...swell(kit, i, j));
  for (let j = 0; j < LAST - FIRST; j++) for (let i = 0; i < 2 * COLS; i++) {
    const a = j * wide + i, b = a + 1, c = a + wide, d = c + 1;
    if (![a, b, c, d].some(inside)) continue;
    // Falten steigen in beide Richtungen: Die Diagonale folgt der, die näher liegt
    const [u, v] = lozenge(i - COLS + 0.5, j + FIRST + 0.5);
    index.push(...(offFold(v) < offFold(u) ? [a, b, d, a, d, c] : [a, b, c, b, d, c]));
  }
  const cloth = finish({ points, index }, { crease: 80 });
  kit.paint(cloth, { tone: 0.35, where: ([, , z]) => Math.max(0, (z - 0.01) / 0.018) });
  // Schulterhoch blank gescheuert, denn sie wird mit dem Rücken aufgeschoben, die Arme voller Bücher
  kit.paint(cloth, { tone: 0.75, wear: 0.4, where: ([x, y, z]) => Math.max(0, 1 - Math.hypot(x / 0.36, (y - 1.28) / 0.3)) * (z > 0.016 ? 0.8 : 0) });
  return { cloth: own(kit.paint(cloth, { tone: -0.55, dirt: 0.3, where: ([, , z]) => Math.max(0, 1 - z / 0.011) })), buttons: buttonsAt() };
}
