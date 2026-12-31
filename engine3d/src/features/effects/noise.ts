// Rauschen als kleine Texturen, gerechnet beim ersten Raum, der sie braucht, in Schritten (`preparing`). Im Programm kostet ein Zugriff nur einen Bruchteil von
// berechnetem Rauschen, und Rauch und Flammen liegen in mehreren Schichten übereinander.
import { Data3DTexture, DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat, UnsignedByteType } from "three/webgpu";
import { finish, portions } from "../../world/steps.ts";
import { createRandom } from "./emission.ts";

/** Richtung zu jedem Tabellenwert. Sinus und Wurzel je Ecke und Bildpunkt kosteten den größten Teil der Zeit. */
const WAYS = Array.from({ length: 256 }, (_, h) => { const a = (h / 256) * 2 * Math.PI, c = ((h * 37) % 256) / 128 - 1, s = Math.sqrt(1 - c * c); return [Math.cos(a) * s, Math.sin(a) * s, c] as const; });
/** Gradientenrauschen −1 bis 1, wiederholt sich alle `period` Zellen */
function createNoise(seed: number) {
  const random = createRandom(seed), table = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [table[i], table[j]] = [table[j]!, table[i]!]; }
  const wrap = (n: number, period: number) => ((n % period) + period) % period, ease = (t: number) => t * t * t * (t * (6 * t - 15) + 10);
  return (x: number, y: number, z: number, period: number): number => {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), fx = x - X, fy = y - Y, fz = z - Z, u = ease(fx), v = ease(fy), w = ease(fz);
    let sum = 0;
    for (let i = 0; i < 8; i++) {
      const dx = i & 1, dy = (i >> 1) & 1, dz = i >> 2;
      const h = table[(table[(table[wrap(X + dx, period)]! + wrap(Y + dy, period)) & 255]! + wrap(Z + dz, period)) & 255]!;
      const way = WAYS[h]!;
      sum += (dx ? u : 1 - u) * (dy ? v : 1 - v) * (dz ? w : 1 - w) * (way[0] * (fx - dx) + way[1] * (fy - dy) + way[2] * (fz - dz));
    }
    return sum * 1.55;
  };
}

/** Summe aus `octaves` Lagen, je doppelt so fein und halb so stark, etwa −1 bis 1 */
const layered = (noise: ReturnType<typeof createNoise>, x: number, y: number, z: number, period: number, octaves: number) => {
  let sum = 0, weight = 0.55;
  for (let o = 0, f = 1; o < octaves; o++, f *= 2, weight *= 0.5) sum += weight * noise(x * f, y * f, z * f + o * 7, period * f);
  return sum;
};
const byte = (v: number) => Math.round(255 * Math.min(1, Math.max(0, v)));

/** So viele Zeilen rechnet ein Schritt, höchstens rund 5 ms. */
const ROWS = 16;
/** Vier Wolken, 2 × 2. R Dichte, G Stelle, ab der sich die Wolke auflöst, B und A Neigung der Oberfläche nach rechts und oben. */
export function* puffTexture(size = 128): Generator<string, DataTexture> {
  const noise = createNoise(3), full = size * 2, data = new Uint8Array(full * full * 4), density = new Float32Array(size * size);
  for (let k = 0; k < 4; k++) {
    yield* portions("Wolken", size, ROWS, (y) => { for (let x = 0; x < size; x++) {
      const px = (2 * (x + 0.5)) / size - 1, py = (2 * (y + 0.5)) / size - 1;
      // Zuerst den Ort verzerren, dann die Form lesen: gibt gerollte statt gefleckter Wolken.
      const wx = layered(noise, px * 1.7 + 9 * k, py * 1.7, 3.3, 64, 3), wy = layered(noise, px * 1.7 + 9 * k, py * 1.7, 9.1, 64, 3);
      const r = Math.hypot(px + 0.32 * wx, py + 0.32 * wy), body = Math.max(0, 1 - r / 0.82);
      density[y * size + x] = Math.min(1, Math.max(0, body * 1.5 * (0.78 + 0.75 * layered(noise, px * 2.6 + wx + 5 * k, py * 2.6 + wy, 5.7, 64, 4)))) * Math.min(1, Math.max(0, (1 - Math.hypot(px, py)) * 6));
    } });
    const read = (x: number, y: number) => density[Math.min(size - 1, Math.max(0, y)) * size + Math.min(size - 1, Math.max(0, x))]!;
    yield* portions("Wolken", size, ROWS, (y) => { for (let x = 0; x < size; x++) {
      const i = ((y + (k >> 1) * size) * full + x + (k & 1) * size) * 4, step = 3, slope = size / 60;
      data[i] = byte(read(x, y));
      data[i + 1] = byte(0.5 + 0.8 * layered(noise, (4 * x) / size + 11 * k, (4 * y) / size, 1.5, 64, 4));
      data[i + 2] = byte(0.5 + 0.5 * (read(x - step, y) - read(x + step, y)) * slope);
      data[i + 3] = byte(0.5 + 0.5 * (read(x, y - step) - read(x, y + step)) * slope);
    } });
  }
  const t = new DataTexture(data, full, full, RGBAFormat, UnsignedByteType);
  Object.assign(t, { magFilter: LinearFilter, minFilter: LinearMipmapLinearFilter, generateMipmaps: true, needsUpdate: true });
  return t;
}

/** Kachelbares Rauschen im Raum. R grob, G fein, B und A zwei weitere grobe zum Verzerren. */
export function* volumeNoise(size = 32): Generator<string, Data3DTexture> {
  const noise = createNoise(11), data = new Uint8Array(size ** 3 * 4);
  let i = 0;
  yield* portions("Rauschen", size, 2, (z) => { for (let y = 0; y < size; y++) for (let x = 0; x < size; x++, i += 4) {
    const [u, v, w] = [(4 * x) / size, (4 * y) / size, (4 * z) / size];
    data[i] = byte(0.5 + 0.75 * layered(noise, u, v, w, 4, 2));
    data[i + 1] = byte(0.5 + 0.75 * layered(noise, 2 * u, 2 * v, 2 * w, 8, 2));
    data[i + 2] = byte(0.5 + 0.8 * noise(u + 0.5, v + 0.5, w + 1.5, 4));
    data[i + 3] = byte(0.5 + 0.8 * noise(u + 2.5, v + 1.5, w + 0.5, 4));
  } });
  const t = new Data3DTexture(data, size, size, size);
  Object.assign(t, { format: RGBAFormat, type: UnsignedByteType, magFilter: LinearFilter, minFilter: LinearFilter, wrapS: RepeatWrapping, wrapT: RepeatWrapping, wrapR: RepeatWrapping, generateMipmaps: false, needsUpdate: true });
  return t;
}

type Texture = { dispose(): void };
export type Lease<T> = { value: T; release(): void };
type Recipe<T> = () => Generator<string, T>;
const shared = new Map<Recipe<Texture>, { value: Texture; users: number }>();
/** Eine Textur für alle Effekte, die sie brauchen. Der letzte Nutzer räumt sie weg. Steht sie noch nicht, entsteht sie hier in einem Zug. */
export const share = <T extends Texture>(make: Recipe<T>): Lease<T> => finish(preparing(make));
/** Wie `share`, aber in Schritten. Wer sie danach mit `share` nimmt, bekommt dieselbe, solange dieser Nutzer sie hält. Ein Abbruch hinterlässt nichts. */
export function* preparing<T extends Texture>(make: Recipe<T>): Generator<string, Lease<T>> {
  if (!shared.has(make)) {
    const value = yield* make();
    // Inzwischen kann sie ein anderer in einem Zug gebaut haben (Wechsel der Grafikstufe).
    if (shared.has(make)) value.dispose(); else shared.set(make, { value, users: 0 });
  }
  const held = shared.get(make)!;
  held.users++;
  return { value: held.value as T, release() { if (--held.users === 0) { held.value.dispose(); shared.delete(make); } } };
}
export const puffs = () => puffTexture(), volume = () => volumeNoise();
