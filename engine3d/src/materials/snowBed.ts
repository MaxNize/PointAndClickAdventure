// Wo auf einem Netz Schnee liegen bliebe: Neigung nach oben mal gemalte Verdeckung, über wenige Zentimeter gemittelt. Der Schnee füllt
// Falten und Nähte, er zeichnet sie nicht nach. Steht als ein Wert je Ecke am Netz und braucht nur eine Rechnung beim ersten Schnee.
import { BufferAttribute, MathUtils, Vector3, type BufferGeometry } from "three/webgpu";

export const SNOW_BED = "snowBed";
/** Kante eines Kästchens (m) und Durchgänge: Zusammen reicht die Mittelung rund 4 cm weit, auch zwischen weit auseinander liegenden Ecken */
const CELL = 0.02, ROUNDS = 2;
/** Was seitlich oder nach unten zeigt, zählt nicht mit. Sonst löschte die Unterseite eines dünnen Schirms den Schnee auf der Oberseite. */
const FACING = 0.05;
/** Gemalte Verdeckung im Verhältnis zur freiesten Stelle des Netzes, dunkles Leder ist auch frei nur mit 0,3 gemalt. Bis zum ersten Wert liegt nichts, ab dem zweiten ist es frei genug. */
const HIDDEN = 0.25, FREE = 0.6;
/** Kästchen je Achse im Schlüssel: 1024 reichen gut 20 m weit */
const SPAN = 1024, AXES = [1, SPAN, SPAN * SPAN] as const;

/** Summe und Gewicht je Kästchen */
type Cells = Map<number, [sum: number, weight: number]>;
const put = (cells: Cells, key: number, sum: number, weight: number) => { const at = cells.get(key); if (at) { at[0] += sum; at[1] += weight; } else cells.set(key, [sum, weight]); };
function spread(cells: Cells, step: number): Cells {
  const wide: Cells = new Map();
  for (const [key, [sum, weight]] of cells) { put(wide, key, sum * 2, weight * 2); put(wide, key - step, sum, weight); put(wide, key + step, sum, weight); }
  return wide;
}
/** Zwischen den acht nächsten Kästchen, sonst stünden ihre Kanten im Rand des Schnees */
function read(cells: Cells, at: readonly number[]): number {
  let sum = 0, weight = 0;
  for (let corner = 0; corner < 8; corner++) {
    let key = 0, share = 1;
    at.forEach((x, axis) => { const low = Math.floor(x - 0.5), far = (corner >> axis) & 1, part = x - 0.5 - low; key += (low + far) * AXES[axis]!; share *= far ? part : 1 - part; });
    const [s, w] = cells.get(key) ?? [0, 0];
    sum += s * share; weight += w * share;
  }
  return weight > 0 ? sum / weight : 0;
}

type Corner = { at: Vector3; up: number; free: number };
/** Verteilt ein Dreieck nach seiner Fläche auf die Kästchen. Je Ecke gezählt, überstimmte ein feiner Knopf die grobe Mütze um ihn herum. */
function drop(cells: Cells, [a, b, c]: readonly [Corner, Corner, Corner]): void {
  const ab = b.at.clone().sub(a.at), ac = c.at.clone().sub(a.at), parts = Math.min(24, Math.ceil(Math.max(ab.length(), ac.length(), b.at.distanceTo(c.at)))), area = ab.clone().cross(ac).length() / parts ** 2;
  if (!(area > 0)) return;
  for (let i = 0; i < parts; i++) for (let j = 0; j < parts; j++) {
    // Zwei Hälften eines Rasters, die obere zurückgeklappt: gleich dicht verteilte Punkte im Dreieck
    let u = (i + 0.5) / parts, v = (j + 0.5) / parts;
    if (u + v > 1) [u, v] = [1 - u, 1 - v];
    const w = 1 - u - v, up = a.up * w + b.up * u + c.up * v;
    if (up <= FACING) continue;
    const { x, y, z } = a.at.clone().addScaledVector(ab, u).addScaledVector(ac, v);
    put(cells, [x, y, z].reduce((key, value, axis) => key + Math.floor(value) * AXES[axis]!, 0), up * (a.free * w + b.free * u + c.free * v) * area, area);
  }
}

/** Schreibt `snowBed` (0 steil oder verdeckt, 1 waagerecht und frei) an die Geometrie, einmal. */
export function addSnowBed(geometry: BufferGeometry): void {
  const { index, attributes: { position, normal, color } } = geometry;
  if (geometry.getAttribute(SNOW_BED) || !position || !normal) return;
  const painted = color ? Array.from({ length: color.count }, (_, i) => color.getX(i)) : [], most = painted.reduce((a, b) => Math.max(a, b), 0);
  const corners = Array.from({ length: position.count }, (_, i): Corner => ({ at: new Vector3().fromBufferAttribute(position, i).divideScalar(CELL).addScalar(SPAN / 2), up: normal.getY(i), free: color ? MathUtils.smoothstep(painted[i]!, HIDDEN * most, FREE * most || 1) : 1 }));
  const corner = (i: number) => corners[index ? index.getX(i) : i]!;
  let cells: Cells = new Map();
  for (let i = 0; i + 2 < (index?.count ?? position.count); i += 3) drop(cells, [corner(i), corner(i + 1), corner(i + 2)]);
  for (let round = 0; round < ROUNDS; round++) for (const step of AXES) cells = spread(cells, step);
  geometry.setAttribute(SNOW_BED, new BufferAttribute(Float32Array.from(corners, ({ at }) => read(cells, at.toArray())), 1));
}
