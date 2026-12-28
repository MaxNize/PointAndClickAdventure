// Höhenfelder für den Boden als reine Rechnung, ohne three: weiches Rauschen, Kuppen, Streiflicht. Zeile 0 liegt zur Sonne hin (−z).
import { portions } from "../../../world/steps.ts";
import { SUN } from "../plan.ts";

export type Field = { readonly w: number; readonly h: number; /** Meter je Zelle */ readonly cell: number; readonly v: Float32Array; /** kachelbar */ readonly wrap: boolean };
export const field = (w: number, h: number, cell: number, wrap: boolean): Field => ({ w, h, cell, wrap, v: new Float32Array(w * h) });

/** Fester Zufall (mulberry32), damit jeder Lauf dasselbe Bild gibt */
export function dice(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** Schreibt einen Bildpunkt. Eine Liste je Punkt anzulegen kostete bei Millionen Punkten mehr als die Rechnung selbst. */
export function texel(data: Uint8Array, i: number, r: number, g: number, b: number, a: number): void {
  const at = i * 4;
  data[at] = r; data[at + 1] = g; data[at + 2] = b; data[at + 3] = a;
}
const ease = (t: number) => t * t * (3 - 2 * t);

/** Zählt eine Lage weiches Rauschen dazu, `nx` × `ny` Hügel über das ganze Feld, Werte −amount bis amount */
export function addNoise({ w, h, v }: Field, nx: number, ny: number, amount: number, seed: number): void {
  const roll = dice(seed), grid = Float32Array.from({ length: nx * ny }, () => (roll() * 2 - 1) * amount);
  const cols = Array.from({ length: w }, (_, i) => { const x = (i / w) * nx, a = Math.floor(x); return { a, b: (a + 1) % nx, t: ease(x - a) }; });
  for (let j = 0; j < h; j++) {
    const y = (j / h) * ny, r = Math.floor(y), top = r * nx, low = ((r + 1) % ny) * nx, t = ease(y - r);
    for (let i = 0; i < w; i++) {
      const c = cols[i]!, up = grid[top + c.a]! + (grid[top + c.b]! - grid[top + c.a]!) * c.t, down = grid[low + c.a]! + (grid[low + c.b]! - grid[low + c.a]!) * c.t;
      v[j * w + i] = v[j * w + i]! + up + (down - up) * t;
    }
  }
}

/** Setzt eine Kuppe auf (Kiesel, Krume). `x`, `y`, `r` in Zellen, `tall` in Metern, `squash` streckt sie quer. */
export function addDome({ w, h, v, wrap }: Field, x: number, y: number, r: number, tall: number, squash = 1): void {
  const rx = r * squash, ry = r / squash;
  for (let j = Math.ceil(y - ry); j <= y + ry; j++) for (let i = Math.ceil(x - rx); i <= x + rx; i++) {
    const d = ((i - x) / rx) ** 2 + ((j - y) / ry) ** 2;
    if (d >= 1 || (!wrap && (i < 0 || j < 0 || i >= w || j >= h))) continue;
    const at = (((j % h) + h) % h) * w + (((i % w) + w) % w);
    v[at] = v[at]! + tall * Math.sqrt(1 - d);
  }
}

/** Licht von ebenem Boden ist 1, was sich zur Sonne neigt, wird bis `BRIGHT` heller, im Schlagschatten steht 0. */
export const BRIGHT = 4;
/** Tiefe Sonne über einem Höhenfeld samt Schlagschatten. Die Sonne steht fest, deshalb genügt ein Gang vom hellen Rand zum dunklen. */
export function* raking({ w, h, cell, v, wrap }: Field, soft: number): Generator<string, Float32Array> {
  const [sx, sy, sz] = SUN, drift = sx / sz, drop = (cell * sy) / -sz, out = new Float32Array(w * h), roof = Float32Array.from(v.subarray(0, w)), next = new Float32Array(w);
  const col = (i: number) => (wrap ? (i + w) % w : Math.min(w - 1, Math.max(0, i))), row = (j: number) => (wrap ? (j + h) % h : Math.min(h - 1, Math.max(0, j)));
  const back = Math.floor(-drift), part = -drift - back;
  // Kachelbar heißt: Der Schatten vom unteren Rand fällt oben wieder herein, dafür läuft der erste Gang ohne Ergebnis mit.
  for (let pass = wrap ? 0 : 1; pass < 2; pass++) yield* portions("Streiflicht", h, 256, (j) => {
    const line = j * w, before = row(j - 1) * w, after = row(j + 1) * w;
    for (let i = 0; i < w; i++) {
      const high = v[line + i]!, shade = roof[col(i + back)]! * (1 - part) + roof[col(i + back + 1)]! * part - drop, over = shade - high;
      next[i] = Math.max(high, shade);
      if (!pass) continue;
      const slopeZ = (v[after + i]! - v[before + i]!) / (2 * cell), slopeX = (v[line + col(i + 1)]! - v[line + col(i - 1)]!) / (2 * cell), tilt = 1 - (slopeX * sx + slopeZ * sz) / sy;
      out[line + i] = Math.min(BRIGHT, Math.max(0, tilt)) * (1 - ease(Math.min(1, Math.max(0, over / soft))));
    }
    roof.set(next);
  });
  return out;
}

/** Wie tief ein Punkt gegen seine Umgebung liegt: 0 Mulde, 0,5 eben, 1 Kuppe */
export function* relief({ w, h, v }: Field, reach: number, scale: number): Generator<string, Float32Array> {
  const blur = Float32Array.from(v), line = new Float32Array(Math.max(w, h)), size = 2 * reach + 1;
  const run = (count: number, at: (i: number) => number) => {
    for (let i = 0; i < count; i++) line[i] = blur[at(i)]!;
    let sum = 0;
    for (let i = -reach; i <= reach; i++) sum += line[(i + count) % count]!;
    for (let i = 0; i < count; i++) { blur[at(i)] = sum / size; sum += line[(i + reach + 1) % count]! - line[(i - reach + count) % count]!; }
  };
  yield* portions("Lage", h, 256, (j) => run(w, (i) => j * w + i));
  yield* portions("Lage", w, 256, (i) => run(h, (j) => j * w + i));
  return blur.map((b, i) => Math.min(1, Math.max(0, 0.5 + (v[i]! - b) / scale)));
}
