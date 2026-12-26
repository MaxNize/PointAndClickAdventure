// Umrisse einer Fläche im Raster als geglättete, geschlossene Linien, die längste zuerst.
import type { P } from "./marks.ts";

/** Kürzere Umrisse sind Krümel zwischen zwei Teilen. */
const SHORTEST = 36;
type Inside = (x: number, y: number) => boolean;

/** Nachbar [dx, dy] und die Kante zu ihm, von Ecke [ax, ay] nach [bx, by] */
const SIDES = [[0, -1, 0, 0, 1, 0], [1, 0, 1, 0, 1, 1], [0, 1, 1, 1, 0, 1], [-1, 0, 0, 1, 0, 0]] as const;

/** Alle Kanten am Rand der Fläche, je Ecke, wohin es weitergeht */
function edges(inside: Inside, w: number, h: number): Map<number, number[]> {
  const at = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && inside(x, y), next = new Map<number, number[]>(), key = (x: number, y: number) => y * (w + 1) + x;
  const add = (from: number, to: number) => { const list = next.get(from); if (list) list.push(to); else next.set(from, [to]); };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (at(x, y)) for (const [dx, dy, ax, ay, bx, by] of SIDES) if (!at(x + dx, y + dy)) add(key(x + ax, y + ay), key(x + bx, y + by));
  return next;
}
/** Läuft an den Kanten der Rasterpunkte entlang, die Fläche immer rechts. */
function trace(inside: Inside, w: number, h: number): P[][] {
  const next = edges(inside, w, h), out: P[][] = [];
  for (const start of next.keys()) {
    const line: P[] = [];
    for (let now: number | undefined = start; now !== undefined; now = next.get(now)?.pop()) line.push([now % (w + 1), Math.floor(now / (w + 1))]);
    if (line.length > SHORTEST) out.push(line);
  }
  return out;
}
/** Gleitender Mittelwert über die geschlossene Linie, danach jeder dritte Punkt */
const soften = (line: P[], reach = 5): P[] => {
  const n = line.length - 1, out: P[] = [];
  for (let i = 0; i < n; i += 3) {
    let x = 0, y = 0;
    for (let k = -reach; k <= reach; k++) { const p = line[(i + k + n) % n]!; x += p[0]; y += p[1]; }
    out.push([x / (2 * reach + 1), y / (2 * reach + 1)]);
  }
  return out.length ? [...out, out[0]!] : out;
};
export const outlines = (inside: Inside, w: number, h: number): P[][] => trace(inside, w, h).sort((a, b) => b.length - a.length).map((line) => soften(line));
