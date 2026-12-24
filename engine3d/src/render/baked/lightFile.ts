// Format der Lichtdateien, die `npm run licht` nach assets-out/licht schreibt: `<raum>.json` mit dem Kopf, `<raum>.bin` mit
// den Zahlen, 32 Bit je Eintrag, auf der Platte gepackt (codec.ts). Ohne three, damit der Rechenschritt dieselben Funktionen benutzt.
//
// Je Schicht zwei Texturen: `farbe` (RGB9E5) ist die Bestrahlungsstärke auf der glatten Fläche, `richtung` (RGBA8) die
// mittlere Richtung des Lichts in Raumachsen. Aus beidem rechnet der Shader (shape.ts), was ein Relief daraus macht.
export const LIGHT_VERSION = 4;
/** Breite der Texturen mit einem Wert je Ecke */
export const LIGHT_WIDTH = 1024;
/** Zahlen je Messpunkt: Farbe und Leuchtdichte · Richtung, erst ohne, dann nur direktes Licht der ganz gebackenen Lampen */
export const PROBE_WIDTH = 12;

/** Ein Netz an einem Ort, wiedererkannt an Asset, Knoten und Teilnetz der GLB. */
export type LightEntry = {
  asset: string; node: number; prim: number;
  /** Erster Wert */
  offset: number;
  /** Ecken in der GLB */
  vertices: number; instances: number;
  /** Ein Wert je Instanz statt je Ecke */
  single: boolean;
  /** Netz mit Karte: Ecken und Verbindungen neu, Lage der Felder in den Zahlen. `offset` zählt dann in `uv`. */
  map?: { source: [start: number, length: number]; index: [start: number, length: number] };
};
export type LightHeader = {
  version: number; room: string;
  /** Fingerabdruck von allem, woraus die Datei entstand (tools/licht/key.mjs) */
  stand?: string;
  /** Prüfsumme je gebackenem Asset (assets-out/<id>.glb) */
  hashes: Record<string, string>;
  layers: string[];
  /** So viele Schichten am Anfang sind immer an und haben die Karte in voller Größe, der Rest ist schaltbar und hat die kleine. */
  base: number;
  /** Werte je Schicht, ohne die Auffüllung der letzten Zeile */
  count: number; height: number;
  /** Kantenlänge der Karte, der kleinen Karte schaltbarer Schichten und Zahl der Ecken, 0 = keine */
  map: { size: number; small: number; corners: number };
  /** Messpunkte im Raum, x zuerst, dann y, dann z */
  probes: { min: [number, number, number]; count: [number, number, number]; spacing: number };
  /** Türen: je Schicht das Licht der Wand daneben, unten und oben. Bestrahlungsstärke (3), Σ Leuchtdichte · Richtung (3), Σ Leuchtdichte, raumlokal */
  doors: { asset: string; low: number[][]; high: number[][] }[];
  entries: LightEntry[];
  /** Länge der Datei in 32-Bit-Einträgen */
  words: number;
};
export type LayerData = { color: Uint32Array; direction: Uint32Array };
export type LightFile = LightHeader & {
  /** `LIGHT_WIDTH × height` Werte je Schicht, alle Schichten hintereinander */
  data: LayerData;
  /** `size × size` Bildpunkte je Schicht, die immer an ist */
  mapData: LayerData;
  /** `small × small` Bildpunkte je schaltbarer Schicht */
  smallData: LayerData;
  /** Je Ecke mit Karte ihr Ort darin (Bildpunkte) */
  uv: Float32Array;
  /** Je Schicht `PROBE_WIDTH` Zahlen je Messpunkt */
  probeData: Float32Array[];
  /** Alle Zahlen, für `map.source` und `map.index` */
  words32: Uint32Array;
};

/** Reihenfolge der Felder in der Datei. Dahinter folgen `source` und `index` der Netze mit Karte. */
export function sections({ layers, base, height, map, probes }: Pick<LightHeader, "layers" | "base" | "height" | "map" | "probes">) {
  let at = 0;
  const take = (length: number) => { const start = at; at += length; return [start, length] as const; }, texels = LIGHT_WIDTH * height, points = probes.count[0] * probes.count[1] * probes.count[2];
  // Schichten hintereinander: So liegen sie ohne Umkopieren in einer Textur mit mehreren Ebenen (mixer.ts).
  const pair = (n: number, count: number) => ({ color: take(n * count), direction: take(n * count) });
  return { data: pair(texels, layers.length), mapData: pair(map.size ** 2, base), smallData: pair(map.small ** 2, layers.length - base), uv: take(map.corners * 2), probeData: layers.map(() => take(points * PROBE_WIDTH)), end: at };
}

export function parseLight(json: unknown, bin: ArrayBuffer): LightFile {
  const head = json as LightHeader, broken = (why: string) => new Error(`light.file-broken: Lichtdatei „${head?.room ?? "?"}“ ${why}. Neu rechnen mit: npm run licht`);
  if (head?.version !== LIGHT_VERSION) throw broken(`hat Fassung ${head?.version}, erwartet wird ${LIGHT_VERSION}`);
  if (bin.byteLength !== head.words * 4) throw broken(`hat ${bin.byteLength} Byte, der Kopf nennt ${head.words * 4}`);
  const at = sections(head);
  for (const e of head.entries) if (e.map ? e.offset + e.map.source[1] > head.map.corners || e.map.index[0] + e.map.index[1] > head.words : e.offset + e.instances * (e.single ? 1 : e.vertices) > head.count) throw broken(`zeigt mit „${e.asset}“ hinter das Ende`);
  if (at.end > head.words) throw broken("ist kürzer als ihre Schichten");
  const words = ([start, length]: readonly [number, number]) => new Uint32Array(bin, start * 4, length), floats = ([start, length]: readonly [number, number]) => new Float32Array(bin, start * 4, length), pair = (p: { color: readonly [number, number]; direction: readonly [number, number] }) => ({ color: words(p.color), direction: words(p.direction) });
  return { ...head, data: pair(at.data), mapData: pair(at.mapData), smallData: pair(at.smallData), uv: floats(at.uv), probeData: at.probeData.map((f) => floats(f).slice()), words32: new Uint32Array(bin) };
}

/** Gibt den Arbeitsspeicher frei, sobald alles auf der Grafikkarte liegt (rund 30 MB je Raum). Es bleiben Kopf und Messpunkte. */
export function releaseLight(file: LightFile): void {
  file.data = file.mapData = file.smallData = { color: new Uint32Array(), direction: new Uint32Array() }; file.uv = new Float32Array(); file.words32 = new Uint32Array();
}

/**
 * Packt die Richtung: xyz Länge 0 bis 1 (0 = von überall, 1 = eine einzige Lampe), w der Kosinus zur Fläche. Aus w folgt die
 * Leuchtdichte ohne Kosinus, damit der Mischer Schichten richtig gewichtet.
 */
export function packDirection(x: number, y: number, z: number, facing: number): number {
  const byte = (v: number) => Math.round(Math.min(1, Math.max(-1, v)) * 127) + 127;
  return ((byte(facing) << 24) | (byte(z) << 16) | (byte(y) << 8) | byte(x)) >>> 0;
}
export const unpackDirection = (v: number): [number, number, number, number] => [0, 8, 16, 24].map((s) => (((v >>> s) & 255) - 127) / 127) as [number, number, number, number];
const BIAS = 15, BITS = 9, TOP = (511 / 512) * 65536;
/** Packt eine Farbe in 32 Bit: drei Zahlen mit gemeinsamem Exponenten, das Format `rgb9e5ufloat` der Grafik. */
export function packRgb9e5(r: number, g: number, b: number): number {
  const c = [r, g, b].map((v) => (v > 0 ? Math.min(v, TOP) : 0)), most = Math.max(...c);
  if (most < 2 ** (-BIAS - BITS)) return 0;
  let exp = Math.max(-BIAS - 1, Math.floor(Math.log2(most))) + 1 + BIAS;
  if (Math.round(most / 2 ** (exp - BIAS - BITS)) === 512) exp++;
  const scale = 2 ** (exp - BIAS - BITS), [x, y, z] = c.map((v) => Math.round(v / scale)) as [number, number, number];
  return ((exp << 27) | (z << 18) | (y << 9) | x) >>> 0;
}
export function unpackRgb9e5(v: number): [number, number, number] {
  const scale = 2 ** ((v >>> 27) - BIAS - BITS);
  return [(v & 511) * scale, ((v >>> 9) & 511) * scale, ((v >>> 18) & 511) * scale];
}
