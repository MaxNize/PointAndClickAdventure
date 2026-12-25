// Verkleinert die Zahlen einer Lichtdatei, bevor gzip sie packt: Licht ändert sich von Bildpunkt zu Bildpunkt kaum, also steht
// nur der Unterschied zu dem, was die Nachbarn erwarten lassen. Verlust, unter einer Stufe von 255 im Bild:
// - Helligkeit in Schritten von 1/64 Blende (1,1 %), Farbanteile in 1/255
// - Richtung in Schritten von 1/63, „keine Richtung“ bleibt genau null
// - Ort in der Karte auf 1/64 Bildpunkt, Messpunkte auf 11 Bit
// Ohne three, damit der Rechenschritt dieselben Funktionen benutzt.
import { LIGHT_VERSION, LIGHT_WIDTH, parseLight, sections, unpackRgb9e5, type LightFile, type LightHeader } from "./lightFile.ts";

const STOP = 64, DARKEST = 25, UV = 64;
/** Helligkeit, Rot- und Blauanteil, Richtung (4). Die Helligkeit braucht zwei Bytes. */
const CHANNELS = 7, PLANES = CHANNELS + 1;
/** Die letzten 12 Bit eines Float32 tragen weniger als 0,03 %. */
const COARSE = 0xfffff000;

/** Farbe → Stufe der Helligkeit (0 = schwarz), Rotanteil, Blauanteil */
function split(word: number, out: Int32Array): void {
  const [r, g, b] = unpackRgb9e5(word), sum = r + g + b;
  out[0] = sum > 0 ? Math.max(1, Math.round((Math.log2(sum) + DARKEST) * STOP)) : 0;
  out[1] = sum > 0 ? Math.round((r / sum) * 255) : 85;
  out[2] = sum > 0 ? Math.round((b / sum) * 255) : 85;
}
const float = new Float32Array(1), bits = new Uint32Array(float.buffer), POWER = Float64Array.from({ length: 64 * STOP }, (_, level) => 2 ** (level / STOP - DARKEST));
/** Dasselbe wie `packRgb9e5`, ohne Felder anzulegen: Es läuft beim Laden millionenfach. */
function join(level: number, red: number, blue: number): number {
  if (!level) return 0;
  const sum = POWER[level]! / 255, r = sum * red, b = sum * blue, g = sum * Math.max(0, 255 - red - blue);
  float[0] = Math.max(r, g, b);
  let exp = Math.max(0, (bits[0]! >>> 23) - 127 + 16), scale = 2 ** (24 - exp);
  if (Math.round(float[0] * scale) === 512) { exp++; scale /= 2; }
  return ((exp << 27) | (Math.round(b * scale) << 18) | (Math.round(g * scale) << 9) | Math.round(r * scale)) >>> 0;
}

/** Achse der Richtung (`packDirection`: 0 bis 254, 127 = null) auf halb so viele Stufen und zurück */
const halve = (byte: number) => Math.round((byte - 127) / 2) + 64, double = (half: number) => Math.min(254, Math.max(0, half * 2 - 1));

/** Was links, oben und links oben erwarten lassen (LOCO-I): an Kanten der nähere, sonst die Ebene durch alle drei */
function guess(v: Int32Array, i: number, x: number, width: number, flat: boolean): number {
  const left = x ? v[i - 1]! : i >= width ? v[i - width]! : 0;
  if (!flat || !x || i < width) return left;
  const up = v[i - width]!, corner = v[i - width - 1]!, lo = Math.min(left, up), hi = Math.max(left, up);
  return corner >= hi ? lo : corner <= lo ? hi : left + up - corner;
}
const fold = (d: number) => (d << 1) ^ (d >> 31), unfold = (z: number) => (z >>> 1) ^ -(z & 1);

type Field = readonly [start: number, length: number];
type Part = { color: Field; direction: Field; width: number; flat: boolean; /** Alle Schichten derselben Karte, falls überall schwarz „gehört zu keiner Insel“ heißt. Bei schaltbaren heißt es nur: kein Licht */ all?: Field; /** Bildpunkte je Schicht */ size: number };
function parts(head: LightHeader): { pairs: Part[]; at: ReturnType<typeof sections> } {
  const at = sections(head), split = (p: { color: Field; direction: Field }, count: number, size: number, width: number, flat: boolean, islands = false): Part[] => Array.from({ length: count }, (_, i) => ({ color: [p.color[0] + i * size, size], direction: [p.direction[0] + i * size, size], width: Math.max(1, width), flat, ...(islands ? { all: p.color } : {}), size }));
  return { at, pairs: [...split(at.data, head.layers.length, LIGHT_WIDTH * head.height, LIGHT_WIDTH, false), ...split(at.mapData, head.base, head.map.size ** 2, head.map.size, true, true), ...split(at.smallData, head.layers.length - head.base, head.map.small ** 2, head.map.small, true)] };
}
/** Länge vor dem Packen: `PLANES` je Lichtwert, sonst 4 je Zahl */
const sizeOf = (head: LightHeader, pairs: readonly Part[], from: number) => pairs.reduce((s, p) => s + p.color[1] * PLANES, 0) + (head.words - from) * 4;

export function packLight(head: LightHeader, words: Uint32Array): Uint8Array {
  const { pairs, at } = parts(head), out = new Uint8Array(sizeOf(head, pairs, at.uv[0])), got = new Int32Array(3), channels = Array.from({ length: CHANNELS }, () => new Int32Array(Math.max(LIGHT_WIDTH * head.height, head.map.size ** 2)));
  // Bildpunkte, die in jeder Schicht schwarz sind, gehören zu keiner Insel: Sie dürfen heißen, was am wenigsten kostet.
  const unused = ([start, length]: Field, size: number, i: number) => { for (let k = start + i; k < start + length; k += size) if (words[k]) return false; return true; };
  let to = 0;
  for (const { color, direction, width, flat, all, size } of pairs) {
    const n = color[1];
    for (let i = 0; i < n; i++) {
      const x = i % width, free = all !== undefined && unused(all, size, i), d = words[direction[0] + i]!;
      if (!free) split(words[color[0] + i]!, got);
      channels.forEach((v, c) => {
        const expected = guess(v, i, x, width, flat);
        v[i] = free ? expected : c < 3 ? got[c]! : halve((d >>> ((c - 3) * 8)) & 255);
        // Bytes laufen im Kreis, die Helligkeit braucht zwei.
        const delta = v[i]! - expected;
        if (c === 0) { const z = fold(delta); out[to + i] = z & 255; out[to + n + i] = z >>> 8; } else out[to + (c + 1) * n + i] = fold((delta << 24) >> 24);
        if (c) v[i]! &= 255;
      });
    }
    to += n * PLANES;
  }
  tail(head, at.uv, (n, value) => { for (let k = 0; k < 4; k++) for (let i = 0; i < n; i++) out[to + k * n + i] = value(i) >>> (k * 8); to += n * 4; }, words);
  return out;
}

/** Ort in der Karte, Messpunkte, Verbindungen: Unterschied zum vorigen Paar, Byte für Byte getrennt */
function tail(head: LightHeader, uv: Field, put: (n: number, value: (i: number) => number) => void, words: Uint32Array): void {
  const floats = new Float32Array(words.buffer, words.byteOffset, words.length), at = sections(head), end = at.end;
  const place = (i: number) => Math.round(floats[uv[0] + i]! * UV);
  put(uv[1], (i) => fold(place(i) - (i > 1 ? place(i - 2) : 0)));
  put(end - uv[0] - uv[1], (i) => (words[uv[0] + uv[1] + i]! & COARSE) >>> 0);
  put(head.words - end, (i) => fold((words[end + i]! - (i ? words[end + i - 1]! : 0)) | 0));
}

export function unpackLight(head: LightHeader, bytes: Uint8Array): Uint32Array {
  const { pairs, at } = parts(head), words = new Uint32Array(head.words), floats = new Float32Array(words.buffer);
  if (bytes.length !== sizeOf(head, pairs, at.uv[0])) throw new Error(`light.file-broken: Lichtdatei „${head.room}“ hat entpackt ${bytes.length} Byte, der Kopf verlangt ${sizeOf(head, pairs, at.uv[0])}. Neu rechnen mit: npm run licht`);
  const v = Array.from({ length: CHANNELS }, () => new Int32Array(Math.max(LIGHT_WIDTH * head.height, head.map.size ** 2)));
  let from = 0;
  for (const { color, direction, width, flat } of pairs) {
    const n = color[1];
    for (let c = 0; c < CHANNELS; c++) {
      const own = v[c]!, low = from + (c ? c + 1 : 0) * n;
      for (let i = 0, x = 0; i < n; i++) {
        const expected = guess(own, i, x, width, flat);
        if (++x === width) x = 0;
        own[i] = c ? (expected + unfold(bytes[low + i]!)) & 255 : expected + unfold(bytes[low + i]! | (bytes[low + n + i]! << 8));
      }
    }
    const [level, red, blue, x, y, z, facing] = v as [Int32Array, Int32Array, Int32Array, Int32Array, Int32Array, Int32Array, Int32Array];
    for (let i = 0; i < n; i++) { words[color[0] + i] = join(level[i]!, red[i]!, blue[i]!); words[direction[0] + i] = (double(x[i]!) | (double(y[i]!) << 8) | (double(z[i]!) << 16) | (double(facing[i]!) << 24)) >>> 0; }
    from += n * PLANES;
  }
  const take = (start: number, n: number, set: (i: number, value: number) => void) => { for (let i = 0; i < n; i++) set(start + i, (bytes[from + i]! | (bytes[from + n + i]! << 8) | (bytes[from + 2 * n + i]! << 16) | (bytes[from + 3 * n + i]! << 24)) >>> 0); from += n * 4; };
  const place = new Int32Array(at.uv[1]);
  take(0, at.uv[1], (i, value) => { place[i] = unfold(value) + (i > 1 ? place[i - 2]! : 0); floats[at.uv[0] + i] = place[i]! / UV; });
  take(at.uv[0] + at.uv[1], at.end - at.uv[0] - at.uv[1], (i, value) => { words[i] = value; });
  take(at.end, head.words - at.end, (i, value) => { words[i] = unfold(value) + (i > at.end ? words[i - 1]! : 0); });
  return words;
}

/** Liest eine Lichtdatei, wie `npm run licht` sie schreibt: gzip über `packLight`. */
export const openLight = async (json: unknown, bin: ArrayBuffer): Promise<LightFile> => parseLight(json, await plainLight(json, bin));

/** Die entpackten Zahlen, `parseLight` macht daraus die Datei. */
export async function plainLight(json: unknown, bin: ArrayBuffer): Promise<ArrayBuffer> {
  const head = json as LightHeader;
  // Fremde Fassungen lehnt parseLight ab, ihr Aufbau ist hier unbekannt.
  if (head?.version !== LIGHT_VERSION) return bin;
  const plain = await new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  return unpackLight(head, new Uint8Array(plain)).buffer as ArrayBuffer;
}
