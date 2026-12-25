// Wie weit ein Gefäß in jeder Höhe ist. Damit weiß das Material einer Flüssigkeit (liquid.ts), welche Bildpunkte wirklich auf
// der Oberfläche liegen und welche hinter der Vorderwand.
import type { BufferGeometry } from "three";

const ROWS = 48;

/** Radius des größten Kreises um die Achse (`x`, `z`), der in Höhe `y` noch ganz im Gefäß liegt, als Tabelle über die Höhe. */
export function vesselRadius(g: BufferGeometry, [x, z]: readonly [number, number]): (y: number) => number {
  g.computeBoundingBox();
  const { min, max } = g.boundingBox!, high = max.y - min.y, p = g.attributes.position!, count = g.index?.count ?? p.count, rows = Array.from({ length: ROWS }, () => Infinity), at = (row: number) => min.y + (high * (row + 0.5)) / ROWS;
  for (let i = 0; i < count; i += 3) {
    const corners = [0, 1, 2].map((k) => { const v = g.index?.getX(i + k) ?? i + k; return [p.getX(v) - x, p.getY(v), p.getZ(v) - z] as const; }), ys = corners.map((c) => c[1]);
    const from = Math.max(0, Math.floor(((Math.min(...ys) - min.y) / high) * ROWS - 0.5)), to = Math.min(ROWS - 1, Math.ceil(((Math.max(...ys) - min.y) / high) * ROWS));
    for (let row = from; row <= to; row++) rows[row] = Math.min(rows[row]!, crossing(corners, at(row)));
  }
  return (y) => { const r = rows[Math.min(ROWS - 1, Math.max(0, Math.floor(((y - min.y) / high) * ROWS)))]!; return Number.isFinite(r) ? r : 0; };
}

/** Höhe, über die `widening` mittelt, in Metern. So weit steigt eine schwappende Oberfläche etwa. */
const REACH = 0.016;
/** Um wie viel das Gefäß je Meter Höhe weiter wird. Schwappt der Inhalt, steht er auf einer Seite im weiteren Teil: Mit dem Radius der Mitte
 * endete die Oberfläche dort zu früh, und an der falschen Grenze zog die Verdeckung eine dunkle Linie. */
export function widening(wide: (y: number) => number, y: number): number {
  const below = wide(y - REACH), above = wide(y + REACH);
  return below > 0 && above > 0 ? (above - below) / (2 * REACH) : 0;
}

/** Kleinster Abstand der Schnittlinie von Dreieck und Höhe zur Achse. */
function crossing(corners: readonly (readonly [number, number, number])[], y: number): number {
  const ends: [number, number][] = [];
  corners.forEach((a, k) => { const b = corners[(k + 1) % 3]!; if ((a[1] > y) !== (b[1] > y)) { const t = (y - a[1]) / (b[1] - a[1]); ends.push([a[0] + (b[0] - a[0]) * t, a[2] + (b[2] - a[2]) * t]); } });
  if (ends.length < 2) return Infinity;
  const [[ax, az], [bx, bz]] = ends as [[number, number], [number, number]], dx = bx - ax, dz = bz - az, t = Math.min(1, Math.max(0, -(ax * dx + az * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(ax + dx * t, az + dz * t);
}
