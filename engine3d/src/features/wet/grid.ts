// Raster der Nässekarte (paint.ts): Ort und Größe in der Welt, festes Rauschen, Abstände. Reine Rechnung ohne three und ohne Browser.

/** Ort auf dem Boden in der Welt, m */
export type Spot = readonly [x: number, z: number];
/** Spalten von `x0` bis vor `x1`, Zeilen von `z0` bis vor `z1` */
export type Rect = { x0: number; z0: number; x1: number; z1: number };
export type Grid = {
  readonly width: number;
  readonly height: number;
  /** Kante eines Bildpunkts, m */
  readonly cell: number;
  /** Ecke (x, z) und Größe in der Welt, m */
  readonly area: readonly [x: number, z: number, w: number, d: number];
};

/** Feinster Bildpunkt, m. Ein Abdruck ist 10 cm breit, das sind fünf. */
const CELL = 0.02;
/** Mehr Bildpunkte bekommt keine Seite. */
const MOST = 512;
/** So weit reicht die Karte über den Umriss hinaus, m. Fliesen liegen etwas unter der Wand und in der Türöffnung (render/floorArea.ts). */
const AROUND = 0.24;

export function createGrid(ring: readonly Spot[]): Grid {
  const xs = ring.map(([x]) => x), zs = ring.map(([, z]) => z), left = Math.min(...xs) - AROUND, top = Math.min(...zs) - AROUND;
  const w = Math.max(...xs) + AROUND - left, d = Math.max(...zs) + AROUND - top, cell = Math.max(CELL, Math.max(w, d) / MOST);
  const width = Math.min(MOST, Math.ceil(w / cell - 1e-6)), height = Math.min(MOST, Math.ceil(d / cell - 1e-6));
  return { width, height, cell, area: [left, top, width * cell, height * cell] };
}

export const xOf = ({ area, cell }: Grid, column: number): number => area[0] + (column + 0.5) * cell;
export const zOf = ({ area, cell }: Grid, row: number): number => area[1] + (row + 0.5) * cell;

export const whole = ({ width, height }: Grid): Rect => ({ x0: 0, z0: 0, x1: width, z1: height });

/** Alle Bildpunkte im Abstand `reach` um die Orte, beschnitten auf die Karte */
export function rectAround(grid: Grid, spots: readonly Spot[], reach: number): Rect {
  const { area: [left, top], cell, width, height } = grid, xs = spots.map(([x]) => x), zs = spots.map(([, z]) => z);
  const clip = (v: number, most: number) => Math.min(most, Math.max(0, v));
  return {
    x0: clip(Math.floor((Math.min(...xs) - reach - left) / cell), width), x1: clip(Math.ceil((Math.max(...xs) + reach - left) / cell), width),
    z0: clip(Math.floor((Math.min(...zs) - reach - top) / cell), height), z1: clip(Math.ceil((Math.max(...zs) + reach - top) / cell), height),
  };
}

export const smooth = (from: number, to: number, v: number): number => {
  const t = Math.min(1, Math.max(0, (v - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

const hash = (x: number, z: number): number => {
  let h = Math.imul(x, 374761393) + Math.imul(z, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** Weiches Rauschen, 0 bis 1. `size`: Weite eines Flecks in m */
function noiseAt(x: number, z: number, size: number): number {
  const u = x / size, v = z / size, i = Math.floor(u), k = Math.floor(v), s = smooth(0, 1, u - i), t = smooth(0, 1, v - k);
  const near = hash(i, k) * (1 - s) + hash(i + 1, k) * s, far = hash(i, k + 1) * (1 - s) + hash(i + 1, k + 1) * s;
  return near * (1 - t) + far * t;
}

/**
 * Festes Rauschen je Bildpunkt, 0 bis 1, aus Flecken der genannten Weiten. Es hängt am Ort in der Welt, nicht an der Zeit. Kein Fleck
 * unter 6 cm: Die Karte hat keine Verkleinerungsstufen, Feineres flimmert in der Ferne.
 */
export function noiseField(grid: Grid, sizes: readonly number[]): Float32Array {
  const out = new Float32Array(grid.width * grid.height);
  sizes.forEach((size, n) => {
    const weight = 1 / 2 ** n / (2 - 1 / 2 ** (sizes.length - 1));
    for (let i = 0; i < out.length; i++) out[i]! += weight * noiseAt(xOf(grid, i % grid.width) + 40 * n, zOf(grid, Math.floor(i / grid.width)), size);
  });
  return out;
}

const DIAGONAL = Math.SQRT2;
/** Abstand jedes Bildpunkts zum nächsten, für den `from` gilt, in Bildpunkten. Gibt es keinen, überall unendlich. */
export function distances({ width, height }: Pick<Grid, "width" | "height">, from: (i: number) => boolean): Float32Array {
  const d = new Float32Array(width * height);
  for (let i = 0; i < d.length; i++) d[i] = from(i) ? 0 : Infinity;
  const pass = (i: number, x: number, step: number) => {
    const back = i - step * width, inside = (k: number) => k >= 0 && k < width;
    let least = d[i]!;
    if (inside(x - step)) least = Math.min(least, d[i - step]! + 1);
    if (back >= 0 && back < d.length) {
      least = Math.min(least, d[back]! + 1);
      if (inside(x - 1)) least = Math.min(least, d[back - 1]! + DIAGONAL);
      if (inside(x + 1)) least = Math.min(least, d[back + 1]! + DIAGONAL);
    }
    d[i] = least;
  };
  for (let i = 0; i < d.length; i++) pass(i, i % width, 1);
  for (let i = d.length - 1; i >= 0; i--) pass(i, i % width, -1);
  return d;
}

/** Abstand eines Orts zu einem konvexen Umriss, m, innen unter 0 */
export function awayFrom(ring: readonly Spot[]): (x: number, z: number) => number {
  const edges = ring.map((a, i) => { const b = ring[(i + 1) % ring.length]!; return { a, dx: b[0] - a[0], dz: b[1] - a[1] }; });
  const turn = Math.sign(ring.reduce((sum, [x, z], i) => { const [u, v] = ring[(i + 1) % ring.length]!; return sum + x * v - u * z; }, 0));
  const lines = edges.filter(({ dx, dz }) => dx !== 0 || dz !== 0).map(({ a, dx, dz }) => { const n = turn / Math.hypot(dx, dz); return { nx: dz * n, nz: -dx * n, d: (dz * a[0] - dx * a[1]) * n }; });
  return (x, z) => { let most = -Infinity; for (const { nx, nz, d } of lines) most = Math.max(most, nx * x + nz * z - d); return most; };
}
