// Netze aus Papier, jedes Bild neu gerechnet, solange sich etwas bewegt: lose Blätter und die beiden Hälften des Blocks.
import { BufferAttribute, BufferGeometry, DynamicDrawUsage } from "three/webgpu";
import { BOOK, leafLine, pageWide, STEPS, TOP, type Line } from "./bend.ts";

const attribute = (count: number, size: number) => { const a = new BufferAttribute(new Float32Array(count * size), size); a.setUsage(DynamicDrawUsage); return a; };
/** Gitter aus `rows` × `cols` Ecken ab `start` */
const grid = (rows: number, cols: number, start = 0): number[] => Array.from({ length: (rows - 1) * (cols - 1) }, (_, i) => { const r = Math.floor(i / (cols - 1)), a = start + r * cols + (i % (cols - 1)), b = a + cols; return [a, b, a + 1, a + 1, b, b + 1]; }).flat();

const ROWS = 13, COLS = STEPS + 1;
export type LeafStand = { at: number; open: number; curl: number; /** Höhe über dem Deckel */ high: number; /** Um so viel eilt der Fuß dem Kopf voraus */ twist: number; /** Ecke am Fuß hebt sich, Meter */ corner: number };

export function leafShape() {
  const g = new BufferGeometry(), n = ROWS * COLS, position = attribute(n, 3), normal = attribute(n, 3), uv = attribute(n, 2);
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) uv.setXY(r * COLS + c, c / STEPS, 1 - r / (ROWS - 1));
  g.setAttribute("position", position); g.setAttribute("normal", normal); g.setAttribute("uv", uv); g.setIndex(grid(ROWS, COLS));
  const p = position.array as Float32Array, d = (a: number, b: number, k: number) => p[b * 3 + k]! - p[a * 3 + k]!;
  /** Richtung quer zu beiden Nachbarn, zeigt aus dem hinteren Deckel heraus */
  const across = (r: number, c: number) => {
    const s0 = r * COLS + Math.max(0, c - 1), s1 = r * COLS + Math.min(STEPS, c + 1), z0 = Math.max(0, r - 1) * COLS + c, z1 = Math.min(ROWS - 1, r + 1) * COLS + c;
    const [ax, ay, az] = [d(z0, z1, 0), d(z0, z1, 1), d(z0, z1, 2)], [bx, by, bz] = [d(s0, s1, 0), d(s0, s1, 1), d(s0, s1, 2)], x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, l = Math.hypot(x, y, z) || 1;
    normal.setXYZ(r * COLS + c, x / l, y / l, z / l);
  };
  return {
    geometry: g,
    update({ at, open, curl, high, twist, corner }: LeafStand) {
      const bow = Math.sin(Math.PI * at), still = leafLine(at, open, { curl }, high);
      for (let r = 0; r < ROWS; r++) {
        const share = r / (ROWS - 1), line: Line = twist && bow > 0.001 ? leafLine(Math.min(1, Math.max(0, at + (share - 0.5) * twist * bow)), open, { curl: curl * (0.8 + 0.4 * share) }, high) : still;
        for (let c = 0; c < COLS; c++) {
          const i = r * COLS + c, out = Math.max(0, c / STEPS + share * 1.2 - 1.93) / 0.27;
          position.setXYZ(i, line.x[c]! - Math.cos(line.angle[c]!) * corner * out * out * 0.5, line.y[c]! + corner * out * out, (share - 0.5) * BOOK.pageLong);
        }
      }
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) across(r, c);
      position.needsUpdate = normal.needsUpdate = true;
      g.computeBoundingSphere();
    },
  };
}

const LEVELS = 27, PIECES = 13, SKIP = STEPS / (PIECES - 1);
/** Eine Hälfte des Blocks: Fuß, Kopf, Vorderschnitt und das oberste Blatt, das man nur am Rand sieht */
export function stackShape(side: 0 | 1) {
  const g = new BufferGeometry(), wall = LEVELS * PIECES, n = 2 * wall + 2 * LEVELS + 2 * PIECES, position = attribute(n, 3), normal = attribute(n, 3), level = attribute(n, 1), shade = attribute(n, 1);
  /** Keine Lage ist ganz wie die andere, das Buch ist benutzt. */
  const uneven = (k: number) => Math.abs(Math.sin(Math.floor(k / 2) * 12.9898 + side * 4.1) * 43758.5453) % 1;
  g.setAttribute("position", position); g.setAttribute("normal", normal); g.setAttribute("level", level); g.setAttribute("shade", shade);
  g.setIndex([...grid(LEVELS, PIECES), ...grid(LEVELS, PIECES, wall), ...grid(LEVELS, 2, 2 * wall), ...grid(PIECES, 2, 2 * wall + 2 * LEVELS)]);
  const put = (i: number, x: number, y: number, z: number, to: readonly [number, number, number], k: number, dark: number) => { position.setXYZ(i, x, y, z); normal.setXYZ(i, ...to); level.setX(i, k + side * 40); shade.setX(i, dark); };
  return {
    geometry: g,
    update(open: number) {
      const wide = pageWide(open);
      for (let k = 0; k < LEVELS; k++) {
        const q = k / (LEVELS - 1), line = leafLine(side, open, { curl: 0 }, BOOK.cover + (TOP - BOOK.cover - 0.0002) * q, wide - 0.0004 - uneven(k) * 0.0016), foot = BOOK.pageLong / 2 - 0.0003 - uneven(k + 60) * 0.0009, last = STEPS, a = line.angle[last]!;
        for (let c = 0; c < PIECES; c++) {
          const i = k * PIECES + c, s = c * SKIP, dark = (0.45 + 0.55 * Math.min(1, s / 9)) * (0.7 + 0.3 * q);
          put(i, line.x[s]!, line.y[s]!, foot, [0, 0, 1], k, dark); put(wall + i, line.x[s]!, line.y[s]!, -foot, [0, 0, -1], k, dark);
          if (k === LEVELS - 1) for (const e of [0, 1]) put(2 * wall + 2 * LEVELS + c * 2 + e, line.x[s]!, line.y[s]!, e ? foot : -foot, [Math.sin(line.angle[s]!) * (side ? 1 : -1), Math.abs(Math.cos(line.angle[s]!)), 0], 2, 0.8);
        }
        for (const e of [0, 1]) put(2 * wall + k * 2 + e, line.x[last]!, line.y[last]!, e ? foot : -foot, [Math.cos(a), Math.sin(a), 0], k, 0.7 + 0.3 * q);
      }
      for (const a of [position, normal, level, shade]) a.needsUpdate = true;
      g.computeBoundingSphere();
    },
  };
}
