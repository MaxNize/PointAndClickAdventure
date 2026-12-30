// Blatt nur mit schwarzen Umrissen, ohne Namen: Wer das Spiel kennt, muss jede Person daran erkennen.
import { crc32, deflateSync } from "node:zlib";
import { pathMask } from "./compare.ts";

const chunk = (type: string, data: Uint8Array) => { const body = Buffer.concat([Buffer.from(type), data]), out = Buffer.alloc(body.length + 8); out.writeUInt32BE(data.length, 0); body.copy(out, 4); out.writeUInt32BE(crc32(body) >>> 0, body.length + 4); return out; };

const PAPER = 244, INK = 10, GAP = 30, FINE = 3;

type Tile = { width: number; /** Anteil Schatten je Bildpunkt, 0 bis 1 */ dark: Float32Array };
/** Ein Umriss, links und rechts beschnitten und mit weichem Rand. */
function tile(d: string, size: number): Tile {
  const { width: w, data } = pathMask(d, size * FINE), columns = Array.from({ length: w }, (_, x) => x).filter((x) => { for (let y = 0; y < size * FINE; y++) if (data[y * w + x]) return true; return false; });
  const left = columns[0], width = Math.ceil((columns[columns.length - 1] + 1 - left) / FINE), dark = new Float32Array(width * size);
  data.forEach((v, k) => { if (v) dark[Math.floor(k / w / FINE) * width + Math.floor(((k % w) - left) / FINE)] += 1 / FINE ** 2; });
  return { width, dark };
}

/** PNG in Graustufen, `perRow` Umrisse nebeneinander, alle gleich hoch. */
export function sheet(paths: readonly string[], perRow = 6, size = 560): Uint8Array {
  const tiles = paths.map((d) => tile(d, size)), cell = Math.max(...tiles.map((t) => t.width)) + GAP, w = cell * Math.min(perRow, paths.length), h = (size + GAP) * Math.ceil(paths.length / perRow), raw = new Uint8Array((w + 1) * h).fill(PAPER);
  for (let y = 0; y < h; y++) raw[y * (w + 1)] = 0; // Zeilenkopf: kein Filter
  tiles.forEach(({ width, dark }, i) => {
    const left = (i % perRow) * cell + Math.floor((cell - width) / 2), top = Math.floor(i / perRow) * (size + GAP) + GAP / 2;
    dark.forEach((v, k) => { raw[(top + Math.floor(k / width)) * (w + 1) + 1 + left + (k % width)] = Math.round(PAPER - v * (PAPER - INK)); });
  });
  const head = Buffer.alloc(13);
  head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head.set([8, 0, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", deflateSync(raw)), chunk("IEND", new Uint8Array())]);
}
