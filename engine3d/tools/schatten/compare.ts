// Vergleicht Umrisse: Wie viel Fläche haben zwei gemeinsam, wenn sie auf gleiche Höhe gebracht und bestmöglich übereinander liegen?
import { pathRings } from "../check/silhouette.ts";
import { blank, fillRings, type Mask, type P } from "./mask.ts";

/** Pfad als Bild, `size` Bildpunkte je Figurenhöhe, x von -`half` bis `half` in Figurenhöhen. */
export function pathMask(d: string, size: number, half = 1.5): Mask {
  const mask = blank(Math.round(size * half * 2), size);
  fillRings(mask, pathRings(d).map((ring) => ring.map(([x, y]): P => [(x + half) * size, (1 - y) * size])));
  return mask;
}

type Rows = { area: number; /** gefüllte Spalten je Zeile */ list: number[][] };
const rowsOf = ({ width, height, data }: Mask): Rows => { const list = Array.from({ length: height }, (_, y) => Array.from({ length: width }, (_, x) => x).filter((x) => data[y * width + x])); return { list, area: list.reduce((s, r) => s + r.length, 0) }; };

/** Schnittfläche durch Vereinigung, 0 bis 1, bei der seitlichen Verschiebung, in der sich die beiden am meisten decken. */
export function similarity(a: Mask, b: Mask): number {
  const { width, height } = b, rows = rowsOf(a), other = b.data.reduce((s, v) => s + v, 0), both = new Uint32Array(width * 2 + 1);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (b.data[y * width + x]) for (const own of rows.list[y]) both[x - own + width]++;
  const most = both.reduce((m, v) => Math.max(m, v), 0);
  return most / (rows.area + other - most);
}

export type Pair = { a: string; b: string; score: number };
/** Jedes Paar einmal, das ähnlichste zuerst. */
export function pairs(paths: ReadonlyMap<string, string>, size = 160): Pair[] {
  const masks = [...paths].map(([name, d]) => ({ name, mask: pathMask(d, size) }));
  return masks.flatMap((a, i) => masks.slice(i + 1).map((b) => ({ a: a.name, b: b.name, score: similarity(a.mask, b.mask) }))).sort((x, y) => y.score - x.score);
}
