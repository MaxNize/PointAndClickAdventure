// Wo auf einem Netz Schnee liegen bliebe: Neigung nach oben mal gemalte Verdeckung, über wenige Zentimeter gemittelt. Der Schnee füllt
// Falten und Nähte, er zeichnet sie nicht nach. Steht als ein Wert je Ecke am Netz, einmal gerechnet beim Bau der Figur.
import { Box3, BufferAttribute, MathUtils, type BufferGeometry } from "three/webgpu";

export const SNOW_BED = "snowBed";
/** Kante eines Kästchens (m). Gemittelt wird über fünf je Achse, zusammen rund 4 cm weit, auch zwischen weit auseinander liegenden Ecken */
const CELL = 0.02;
/** Was seitlich oder nach unten zeigt, zählt nicht mit. Sonst löschte die Unterseite eines dünnen Schirms den Schnee auf der Oberseite. */
const FACING = 0.05;
/** Gemalte Verdeckung im Verhältnis zur freiesten Stelle des Netzes, dunkles Leder ist auch frei nur mit 0,3 gemalt. Bis zum ersten Wert liegt nichts, ab dem zweiten ist es frei genug. */
const HIDDEN = 0.25, FREE = 0.6;
/** Leere Kästchen um das Netz: So weit trägt die Mittelung, dazu ein Nachbar beim Lesen */
const MARGIN = 3;

/** Kästchen um das ganze Netz, je eine Summe und ihr Gewicht. `up`, `over`: Abstand zum Nachbarn in y und z */
type Cells = { sums: Float64Array; weights: Float64Array; up: number; over: number };
/** Je Ecke fünf Zahlen: Lage in Kästchen, Neigung nach oben, wie frei sie liegt */
const STRIDE = 5;

/** Mittelt eine Achse mit 1, 4, 6, 4, 1. Der Rand bleibt leer, dort liest niemand. */
function spread(values: Float64Array, step: number): Float64Array {
  const wide = new Float64Array(values.length);
  for (let i = 2 * step; i < values.length - 2 * step; i++) wide[i] = values[i]! * 6 + (values[i - step]! + values[i + step]!) * 4 + values[i - 2 * step]! + values[i + 2 * step]!;
  return wide;
}
/** Zwischen den acht nächsten Kästchen, sonst stünden ihre Kanten im Rand des Schnees */
function read({ sums, weights, up, over }: Cells, x: number, y: number, z: number): number {
  const i = Math.floor(x - 0.5), j = Math.floor(y - 0.5), k = Math.floor(z - 0.5), fx = x - 0.5 - i, fy = y - 0.5 - j, fz = z - 0.5 - k;
  let sum = 0, weight = 0;
  for (let corner = 0; corner < 8; corner++) {
    const dx = corner & 1, dy = (corner >> 1) & 1, dz = corner >> 2, key = i + dx + (j + dy) * up + (k + dz) * over, share = (dx ? fx : 1 - fx) * (dy ? fy : 1 - fy) * (dz ? fz : 1 - fz);
    sum += sums[key]! * share; weight += weights[key]! * share;
  }
  return weight > 0 ? sum / weight : 0;
}

/** Verteilt ein Dreieck nach seiner Fläche auf die Kästchen. Je Ecke gezählt, überstimmte ein feiner Knopf die grobe Mütze um ihn herum. `c`: Ecken, `a` und die Wege von dort zu den beiden anderen */
function drop({ sums, weights, up, over }: Cells, c: Float64Array, a: number, b: number, d: number): void {
  const high = c[a + 3]!, bHigh = c[b + 3]! - high, dHigh = c[d + 3]! - high;
  if (high <= FACING && high + bHigh <= FACING && high + dHigh <= FACING) return;
  const x = c[a]!, y = c[a + 1]!, z = c[a + 2]!, bx = c[b]! - x, by = c[b + 1]! - y, bz = c[b + 2]! - z, dx = c[d]! - x, dy = c[d + 1]! - y, dz = c[d + 2]! - z;
  const longest = Math.sqrt(Math.max(bx * bx + by * by + bz * bz, dx * dx + dy * dy + dz * dz, (bx - dx) ** 2 + (by - dy) ** 2 + (bz - dz) ** 2)), parts = Math.min(24, Math.ceil(longest));
  const area = Math.sqrt((by * dz - bz * dy) ** 2 + (bz * dx - bx * dz) ** 2 + (bx * dy - by * dx) ** 2) / parts ** 2, free = c[a + 4]!, bFree = c[b + 4]! - free, dFree = c[d + 4]! - free;
  if (!(area > 0)) return;
  for (let i = 0; i < parts; i++) for (let j = 0; j < parts; j++) {
    // Zwei Hälften eines Rasters, die obere zurückgeklappt: gleich dicht verteilte Punkte im Dreieck
    let u = (i + 0.5) / parts, v = (j + 0.5) / parts;
    if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const slope = high + bHigh * u + dHigh * v;
    if (slope <= FACING) continue;
    const key = Math.floor(x + bx * u + dx * v) + Math.floor(y + by * u + dy * v) * up + Math.floor(z + bz * u + dz * v) * over;
    sums[key]! += slope * (free + bFree * u + dFree * v) * area; weights[key]! += area;
  }
}

/** Lage der Ecken in Kästchen ab der untersten, dazu Neigung und wie frei sie liegen, und leere Kästchen rundherum */
function gather({ attributes: { position, normal, color } }: BufferGeometry): { corners: Float64Array; cells: Cells } {
  const { min, max } = new Box3().setFromBufferAttribute(position as BufferAttribute), low = min.divideScalar(CELL).floor().subScalar(MARGIN), corners = new Float64Array(position!.count * STRIDE);
  const [x, y, z] = max.divideScalar(CELL).floor().sub(low).addScalar(MARGIN + 1).toArray() as [number, number, number], size = x * y * z;
  let most = 0;
  if (color) for (let i = 0; i < color.count; i++) most = Math.max(most, color.getX(i));
  for (let i = 0, at = 0; i < position!.count; i++, at += STRIDE) {
    corners[at] = position!.getX(i) / CELL - low.x; corners[at + 1] = position!.getY(i) / CELL - low.y; corners[at + 2] = position!.getZ(i) / CELL - low.z;
    corners[at + 3] = normal!.getY(i); corners[at + 4] = color ? MathUtils.smoothstep(color.getX(i), HIDDEN * most, FREE * most || 1) : 1;
  }
  return { corners, cells: { sums: new Float64Array(size), weights: new Float64Array(size), up: x, over: x * y } };
}

/** Schreibt `snowBed` (0 steil oder verdeckt, 1 waagerecht und frei) an die Geometrie, einmal. `false`: Da stand es schon. Gehört vor das erste Bild der Figur: Ein neuer Wert je Ecke ändert den Schlüssel, unter dem three ihre fertigen Programme wiederfindet. */
export function addSnowBed(geometry: BufferGeometry): boolean {
  const { index, attributes: { position, normal } } = geometry;
  if (geometry.getAttribute(SNOW_BED) || !position || !normal) return false;
  const { corners, cells } = gather(geometry), corner = (i: number) => (index ? index.getX(i) : i) * STRIDE, bed = new Float32Array(position.count);
  for (let i = 0; i + 2 < (index?.count ?? position.count); i += 3) drop(cells, corners, corner(i), corner(i + 1), corner(i + 2));
  for (const step of [1, cells.up, cells.over]) { cells.sums = spread(cells.sums, step); cells.weights = spread(cells.weights, step); }
  for (let i = 0, at = 0; i < bed.length; i++, at += STRIDE) bed[i] = read(cells, corners[at]!, corners[at + 1]!, corners[at + 2]!);
  geometry.setAttribute(SNOW_BED, new BufferAttribute(bed, 1));
  return true;
}
