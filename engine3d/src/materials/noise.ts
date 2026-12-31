// Rauschen als zwei kleine 3D-Texturen (64³), beim Start gerechnet, keine Bilddatei. Ein Griff in die Textur kostet einen
// Bruchteil von mx_noise_float und liefert vier Muster zugleich, das zweite Volumen sogar die fertige Steigung für das Relief.
// 3D heißt: keine UV nötig, keine Nähte, das Muster läuft um jede Kante. Kachelt nahtlos.
import { Data3DTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat, UnsignedByteType, type WebGPURenderer } from "three/webgpu";
import { levelsOf, uploadLevels } from "./noiseLevels.ts";
import { canPack } from "./noisePacked.ts";

export const NOISE_SIZE = 64;
const N = NOISE_SIZE;

function hash(x: number, y: number, z: number, seed: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1440662683) ^ Math.imul(seed, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Perlin-Rauschen mit `period` Zellen je Kachel, etwa −1 bis 1. */
function perlin(period: number, seed: number): Float32Array {
  const out = new Float32Array(N ** 3), step = period / N, dirs = new Float32Array(period ** 3 * 3);
  for (let i = 0; i < period ** 3; i++) {
    const z = hash(i, 1, 0, seed) * 2 - 1, a = hash(i, 2, 0, seed) * Math.PI * 2, r = Math.sqrt(1 - z * z);
    dirs.set([Math.cos(a) * r, Math.sin(a) * r, z], i * 3);
  }
  const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
  for (let k = 0; k < N; k++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = i * step, y = j * step, z = k * step, X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = fade(x - X), v = fade(y - Y), w = fade(z - Z);
    let sum = 0;
    for (let c = 0; c < 8; c++) {
      const a = c & 1, b = (c >> 1) & 1, d = c >> 2, at = (((Z + d) % period) * period * period + ((Y + b) % period) * period + ((X + a) % period)) * 3;
      sum += (a ? u : 1 - u) * (b ? v : 1 - v) * (d ? w : 1 - w) * (dirs[at] * (x - X - a) + dirs[at + 1] * (y - Y - b) + dirs[at + 2] * (z - Z - d));
    }
    out[k * N * N + j * N + i] = sum * 1.5;
  }
  return out;
}

/** Abstand zum nächsten Zellkern, 0 in der Mitte, etwa 1 am Rand. Körner, Poren, Kohlen. */
function cells(period: number, seed: number): Float32Array {
  const out = new Float32Array(N ** 3), step = period / N, seeds = new Float32Array(period ** 3 * 3);
  for (let i = 0; i < seeds.length; i++) seeds[i] = hash(i, 3, 1, seed);
  for (let k = 0; k < N; k++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = i * step, y = j * step, z = k * step, X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
    let best = 9;
    for (let c = -1; c <= 1; c++) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
      const at = (((Z + c + period) % period) * period * period + ((Y + b + period) % period) * period + ((X + a + period) % period)) * 3;
      const dx = X + a + seeds[at] - x, dy = Y + b + seeds[at + 1] - y, dz = Z + c + seeds[at + 2] - z;
      best = Math.min(best, dx * dx + dy * dy + dz * dz);
    }
    out[k * N * N + j * N + i] = Math.min(1, Math.sqrt(best));
  }
  return out;
}

const mix = (...layers: [Float32Array, number][]) => { const out = new Float32Array(N ** 3); for (const [a, k] of layers) for (let i = 0; i < out.length; i++) out[i] += a[i] * k; return out; };
/** Auf Mittelwert 0,5 und feste Streuung bringen, damit Schwellen in den Rezepten für jedes Muster gleich gelten. */
function level(a: Float32Array, spread = 0.17): Float32Array {
  const mean = a.reduce((s, v) => s + v, 0) / a.length, sigma = Math.sqrt(a.reduce((s, v) => s + (v - mean) ** 2, 0) / a.length);
  return a.map((v) => Math.min(1, Math.max(0, 0.5 + ((v - mean) / sigma) * spread)));
}

function texture(channels: Float32Array[], name: string): Data3DTexture {
  const data = new Uint8Array(N ** 3 * 4);
  for (let i = 0; i < N ** 3; i++) for (let c = 0; c < 4; c++) data[i * 4 + c] = Math.round(channels[c][i] * 255);
  const t = new Data3DTexture(data, N, N, N);
  t.name = name;
  t.format = RGBAFormat; t.type = UnsignedByteType;
  t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter;
  t.mipmaps = levelsOf(data, N) as unknown as typeof t.mipmaps; // hochgeladen in `prepareNoise`
  t.wrapS = t.wrapT = t.wrapR = RepeatWrapping;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  return t;
}

let made: { detail: Data3DTexture; relief: Data3DTexture } | undefined;

/**
 * `detail`: R große Flecken, G andere Flecken, B feine Körnung, A Zellen, alle um 0,5.
 * `relief`: RGB Steigung einer Höhe (0,5 = eben), A die Höhe selbst.
 */
export function noiseTextures(): { detail: Data3DTexture; relief: Data3DTexture } {
  if (made) return made;
  const coarse = perlin(16, 7), fine = perlin(30, 8);
  const detail = [
    level(mix([perlin(4, 1), 1], [perlin(9, 2), 0.5], [coarse, 0.25])), level(mix([perlin(5, 3), 1], [perlin(11, 4), 0.6], [perlin(22, 5), 0.35])),
    level(mix([fine, 1], [coarse, 0.5])), level(cells(9, 6)),
  ];
  const height = level(mix([cells(14, 9), -0.8], [coarse, 0.8], [fine, 0.35])), slope = [0, 1, 2].map(() => new Float32Array(N ** 3));
  const at = (i: number, j: number, k: number) => height[((k + N) % N) * N * N + ((j + N) % N) * N + ((i + N) % N)];
  for (let k = 0; k < N; k++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const o = k * N * N + j * N + i, s = [at(i + 1, j, k) - at(i - 1, j, k), at(i, j + 1, k) - at(i, j - 1, k), at(i, j, k + 1) - at(i, j, k - 1)];
    for (let c = 0; c < 3; c++) slope[c][o] = Math.min(1, Math.max(0, 0.5 + s[c] * 1.2));
  }
  made = { detail: texture(detail, "rauschen-flecken"), relief: texture([...slope, height], "rauschen-relief") };
  made.relief.userData.pairs = true; // dort zählen alle vier Kanäle, und das Korn liest es am feinsten: `readNoise`
  return made;
}

/** Bringt das Rauschen samt Verkleinerungsstufen auf die Grafikeinheit. Jeder Renderer braucht das einmal, `createRenderer` tut es. */
export function prepareNoise(renderer: WebGPURenderer): void {
  const { detail, relief } = noiseTextures();
  uploadLevels(renderer, detail);
  uploadLevels(renderer, relief, canPack(renderer));
}
