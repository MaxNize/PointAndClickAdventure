// Schreibt die Lichtdatei. Gleiche Eingabe gibt gleiche Bytes, es steht keine Zeit und kein Pfad darin.
import fs from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { packLight } from "../../src/render/baked/codec.ts";
import { LIGHT_VERSION, LIGHT_WIDTH, packDirection, packRgb9e5, PROBE_WIDTH, sections, type LightEntry, type LightHeader } from "../../src/render/baked/lightFile.ts";
import type { Baked } from "./bake.ts";
import { halfMap } from "./atlas.ts";
import { luminance, WIDE } from "./gather.ts";
import type { BakeRoom } from "./scene.ts";

/** Sieben Zahlen aus gather.ts → Farbe und Richtung */
function pack(v: Float32Array, o: number, color: Uint32Array, direction: Uint32Array, at: number): void {
  const [r, g, b, x, y, z, all] = v.subarray(o, o + WIDE) as unknown as [number, number, number, number, number, number, number], k = 1 / Math.max(all, 1e-9);
  color[at] = packRgb9e5(r, g, b);
  direction[at] = packDirection(x * k, y * k, z * k, luminance(r, g, b) * k);
}

export function encodeLight(room: Pick<BakeRoom, "room" | "receivers" | "hashes" | "slots">, { layers, states, map, probes, doors }: Pick<Baked, "layers" | "states" | "map" | "probes" | "doors">, key?: string): { json: string; bin: Uint8Array } {
  // Nah und fern trennt erst eine Stufe Ultra, die es noch nicht gibt. Bis dahin liegen sie zusammen, das spart 8 MB Grafikspeicher je Raum.
  const none = new Float32Array(probes.layers.grund.length), field7 = (l: Baked["layers"]) => [l.grund, plus(l["ruhe-nah"], l["ruhe-fern"])], names = ["grund", "ruhe", ...states.map((s) => s.name)], base = 2;
  const values = [...field7(layers), ...states.map((s) => s.values)], maps = map ? field7(map.layers) : [], size = map?.atlas.size ?? 0, small = map && states.length ? size / 2 : 0;
  const indirect = [...field7(probes.layers), ...states.map((s) => s.probes)], direct = [...field7(probes.direct), ...states.map(() => none)], merged = (side: number[][]) => [side[0]!, side[1]!.map((v, c) => v + side[2]![c]!), ...side.slice(3)];
  const mapped = new Map(map?.atlas.meshes.map((m) => [m.receiver, m] as const)), slots: number[] = [], entries: LightEntry[] = [];
  let corners = 0;
  // Netze mit Karte brauchen keinen Wert je Ecke.
  room.receivers.forEach(({ asset, node, prim, offset, vertices, instances, single }, i) => {
    const m = mapped.get(i), n = instances * (single ? 1 : vertices);
    entries.push({ asset, node, prim, vertices, instances, single, offset: m ? corners : slots.length, ...(m ? { map: { source: [0, m.source.length], index: [0, m.index.length] } } : {}) });
    if (m) corners += m.source.length; else for (let k = 0; k < n; k++) slots.push(room.slots[offset + k]!);
  });
  const head: LightHeader = { version: LIGHT_VERSION, room: room.room, ...(key === undefined ? {} : { stand: key }), hashes: room.hashes, layers: names, base, count: slots.length, height: Math.max(1, Math.ceil(slots.length / LIGHT_WIDTH)), map: { size, small, corners }, probes: probes.grid, doors: doors.map((d) => ({ ...d, low: merged(d.low), high: merged(d.high) })), entries, words: 0 }, at = sections(head);
  head.words = at.end;
  for (const e of entries) if (e.map) for (const part of [e.map.source, e.map.index]) { part[0] = head.words; head.words += part[1]; }
  const words = new Uint32Array(head.words), floats = new Float32Array(words.buffer), field = ([start, length]: readonly [number, number]) => words.subarray(start, start + length);
  const put = (into: { color: readonly [number, number]; direction: readonly [number, number] }, layer: number, edge: number, from: Float32Array) => { const c = field(into.color), d = field(into.direction); for (let i = 0; i < edge ** 2; i++) pack(from, i * WIDE, c, d, layer * edge ** 2 + i); };
  maps.forEach((m, l) => put(at.mapData, l, size, m));
  if (small) states.forEach((s, l) => put(at.smallData, l, small, halfMap(size, s.map!)));
  names.forEach((_, l) => {
    const color = field(at.data.color), direction = field(at.data.direction);
    slots.forEach((knot, i) => pack(values[l]!, knot * WIDE, color, direction, l * LIGHT_WIDTH * head.height + i));
    const out = floats.subarray(at.probeData[l]![0]), near = indirect[l]!, own = direct[l]!;
    for (let p = 0; p * WIDE < near.length; p++) { out.set(near.subarray(p * WIDE, p * WIDE + 6), p * PROBE_WIDTH); out.set(own.subarray(p * WIDE, p * WIDE + 6), p * PROBE_WIDTH + 6); }
  });
  room.receivers.forEach((r, i) => {
    const m = mapped.get(i), e = entries[i]!;
    if (!m || !e.map) return;
    floats.set(m.uv, at.uv[0] + e.offset * 2);
    words.set(m.source, e.map.source[0]);
    // Gespiegelte Netze stehen im Raum andersherum, die GLB behält ihren Umlauf.
    words.set(r.flip ? m.index.map((_, k, all) => all[k % 3 ? k - (k % 3) + 3 - (k % 3) : k]!) : m.index, e.map.index[0]);
  });
  return { json: JSON.stringify(head), bin: new Uint8Array(words.buffer) };
}

const plus = (a: Float32Array, b: Float32Array) => a.map((v, i) => v + b[i]!);

/** Ergebnis: Bytes auf der Platte */
export function writeLight(dir: string, room: string, { json, bin }: ReturnType<typeof encodeLight>): number {
  fs.mkdirSync(dir, { recursive: true });
  const packed = gzipSync(packLight(JSON.parse(json) as LightHeader, new Uint32Array(bin.buffer, bin.byteOffset, bin.length / 4)), { level: 9 });
  // Erst die Zahlen, dann der Kopf: Nach einem Abbruch passt der alte Kopf nicht zu den Zahlen und wird gemeldet.
  fs.writeFileSync(path.join(dir, `${room}.bin`), packed);
  fs.writeFileSync(path.join(dir, `${room}.json`), json);
  return packed.byteLength + json.length;
}
