// Fächer für die Rockmessung (skirt.ts): ordnet die Dreiecke des Rocks nach Höhe und nach Richtung von der Achse aus. Ein Strahl, der von
// der Achse waagerecht zu einem Punkt geht, trifft nur Stoff in dessen Fach. Die Feinheit ändert nie das Ergebnis, nur die Zeit.

/** Höhe eines Streifens in Metern, Zahl der Sektoren rundum */
const LAYER = 0.02, SECTORS = 48, SECTOR = (2 * Math.PI) / SECTORS;
/** Rand gegen Rundung, in Metern und im Bogenmaß */
const EDGE = 1e-6;

const wrap = (turn: number) => (turn > Math.PI ? turn - 2 * Math.PI : turn < -Math.PI ? turn + 2 * Math.PI : turn);
const layerOf = (y: number) => Math.floor(y / LAYER);
const sector = (turn: number) => Math.floor(turn / SECTOR);

export type Cells = {
  /** Sortiert ein Dreieck ein: seine Ecken `a`, `b`, `c` stehen in `at` (x, y, z hintereinander) */
  add(at: Float64Array, a: number, b: number, c: number): void;
  /** Ruft `visit` für jedes Dreieck im Fach des Punktes auf, mit der Nummer, in der es dazukam */
  near(x: number, y: number, z: number, visit: (triangle: number) => void): void;
};

/** `x`, `z`: Achse */
export function createCells(axis: { x: number; z: number }): Cells {
  /** Letzter Eintrag je Fach. Jeder Eintrag nennt sein Dreieck und den vorigen. */
  const last = new Map<number, number>(), triangles: number[] = [], before: number[] = [];
  let count = 0;
  const turnOf = (at: Float64Array, i: number) => Math.atan2(at[i * 3 + 2] - axis.z, at[i * 3] - axis.x);
  const cell = (layer: number, s: number) => layer * SECTORS + (((s % SECTORS) + SECTORS) % SECTORS);
  return {
    add(at, a, b, c) {
      const ya = at[a * 3 + 1], yb = at[b * 3 + 1], yc = at[c * 3 + 1], first = turnOf(at, a), toB = wrap(turnOf(at, b) - first), toC = wrap(turnOf(at, c) - first);
      const low = Math.min(0, toB, toC) - EDGE, high = Math.max(0, toB, toC) + EDGE;
      // Liegt die Achse im Dreieck, reicht es rundum.
      const around = high - low >= Math.PI - 1e-3, from = around ? 0 : sector(first + low), to = around ? SECTORS - 1 : sector(first + high);
      for (let l = layerOf(Math.min(ya, yb, yc) - EDGE); l <= layerOf(Math.max(ya, yb, yc) + EDGE); l++) for (let s = from; s <= to; s++) {
        const key = cell(l, s);
        before.push(last.get(key) ?? -1);
        last.set(key, triangles.push(count) - 1);
      }
      count++;
    },
    near(x, y, z, visit) {
      for (let e = last.get(cell(layerOf(y), sector(Math.atan2(z - axis.z, x - axis.x)))) ?? -1; e >= 0; e = before[e]) visit(triangles[e]);
    },
  };
}
