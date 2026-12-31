// Das Relief blockkomprimiert (BC5, 1 statt 4 Byte je Punkt und Griff). Nicht die Rechnung kostet beim Rauschen Zeit, sondern das Nachladen aus dem
// Speicher: Jeder Bildpunkt liest eine andere Stelle, und die ganze Textur passt nicht in den Zwischenspeicher der Grafikeinheit. BC5 fasst nur zwei Kanäle.
// Deshalb liegen zwei Kacheln nebeneinander in x, links die Kanäle R und G, rechts B und A, und ein Griff wird zu zweien. Zwei Texturen gingen auch,
// aber die Zahl der Bindungen je Material ist knapp. BC7 (vier Kanäle in einem Griff) fällt aus: Die Kanäle sind voneinander unabhängig, der Fehler
// wäre fünfmal so groß und das Korn flacher. Kann die Grafikeinheit keine blockkomprimierten 3D-Texturen, bleibt es bei RGBA8 und einem Griff.
import { Texture3DNode, type Data3DTexture, type NodeBuilder, type WebGPURenderer } from "three/webgpu";
import { wgsl } from "three/tsl";
import type { Level } from "./noiseLevels.ts";
import type { F, V3, V4 } from "./surface.ts";

/** Rand auf beiden Seiten einer Kachel, Teil ihrer Kante. So viel, dass auch die kleinste Stufe (4 Punkte) einen ganzen Punkt Rand hat. */
const PAD = 1 / 4;
/** Breite beider Kacheln samt Rand, in Kachelkanten */
export const WIDE = 2 * (1 + 2 * PAD);

/** Legt Kanal 0 und 1 links und Kanal 2 und 3 rechts ab. Der Rand wiederholt die Kachel, denn in x kann die Grafikeinheit es hier nicht. */
export function sideBySide({ data, width: n }: Level): Uint8Array {
  const wide = n * WIDE, half = wide / 2, out = new Uint8Array(wide * n * n * 2);
  for (let row = 0; row < n * n; row++) for (let x = 0; x < wide; x++) {
    const right = x >= half ? 1 : 0, from = (row * n + ((x - right * half - n * PAD + n) % n)) * 4 + right * 2, to = (row * wide + x) * 2;
    out[to] = data[from]!; out[to + 1] = data[from + 1]!;
  }
  return out;
}

const block = new Uint8Array(16);
/** Ein Kanal eines Blocks: größter und kleinster Wert, dann je Punkt 3 Bit für eine von acht Stufen dazwischen (0 der größte, 1 der kleinste, 2 bis 7 abwärts). */
function packBlock(out: Uint8Array, at: number): void {
  let high = 0, low = 255, bits = 0, held = 0, to = at + 2;
  for (const v of block) { if (v > high) high = v; if (v < low) low = v; }
  out[at] = high; out[at + 1] = low;
  if (high === low) return;
  for (const v of block) {
    const step = Math.round(((high - v) * 7) / (high - low));
    bits |= (step === 0 ? 0 : step === 7 ? 1 : step + 1) << held;
    for (held += 3; held >= 8; held -= 8) { out[to++] = bits & 255; bits >>= 8; }
  }
}

/** Zwei Kanäle je Punkt zu BC5, Ebene für Ebene in Blöcken zu 4 × 4. */
export function packPairs(data: Uint8Array, width: number, height: number, depth: number): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(width * height * depth);
  let at = 0;
  for (let z = 0; z < depth; z++) for (let y = 0; y < height; y += 4) for (let x = 0; x < width; x += 4) for (let c = 0; c < 2; c++, at += 8) {
    for (let i = 0; i < 16; i++) block[i] = data[((z * height + y + (i >> 2)) * width + x + (i & 3)) * 2 + c]!;
    packBlock(out, at);
  }
  return out;
}

type Backend = { device?: GPUDevice };
/** Ob die Grafikeinheit blockkomprimierte 3D-Texturen kann. three fordert beim Gerät alles an, was sie meldet. In WebGL2 nie. */
export const canPack = (renderer: { backend: unknown }): boolean => !!(renderer.backend as Backend).device?.features.has("texture-compression-bc-sliced-3d" as GPUFeatureName);

const READ = "readPairs";
const pairs = wgsl(`fn ${READ}( t : texture_3d<f32>, s : sampler, p : vec3f, level : f32 ) -> vec4f {
  let left = vec3f( ( fract( p.x ) + ${PAD} ) / ${WIDE}.0, p.yz );
  return vec4f( textureSampleLevel( t, s, left, level ).rg, textureSampleLevel( t, s, left + vec3f( 0.5, 0.0, 0.0 ), level ).rg );
}`);

type Generate = (builder: NodeBuilder, property: string, uv: string, level: string | null, ...rest: (string | null)[]) => string;
/** Die Typen von three nennen `generateSnippet` nicht. Fehlt sie eines Tages, schlägt noisePacked.test.ts an. */
const Snippets = Texture3DNode as unknown as new (value: Data3DTexture, uv: V3, level: F) => InstanceType<typeof Texture3DNode> & { generateSnippet(...args: Parameters<Generate>): string };
/** Griff in eine Rauschtextur. Erst beim Bauen des Programms steht fest, auf welcher Grafikeinheit es läuft und wie die Textur dort liegt. */
class NoiseNode extends Snippets {
  static get type(): string { return "NoiseNode"; }
  override generateSnippet(builder: NodeBuilder, property: string, uv: string, level: string | null, ...rest: (string | null)[]): string {
    if (!level || !(this.value as Data3DTexture).userData.pairs || !canPack(builder.renderer as WebGPURenderer)) return super.generateSnippet(builder, property, uv, level, ...rest);
    pairs.build(builder);
    return `${READ}( ${property}, ${property}_sampler, ${uv}, ${level} )`;
  }
}

/** Liest eine Rauschtextur aus `noise.ts`. Das Relief immer hierüber, mit `texture3D` käme bei gepackter Textur Unsinn heraus. `level`: Verkleinerungsstufe. */
export const readNoise = (source: Data3DTexture, p: V3, level: F): V4 => new NoiseNode(source, p, level) as unknown as V4;
