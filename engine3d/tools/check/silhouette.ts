// Umrisstest: Figur in Ruhe als schwarze Fläche von vorn, von der Seite und von hinten gegen die Ansichten im SVG der Demo.
// Maß ist Schnittfläche durch Vereinigung. Beide stehen auf derselben Sohle und Mittelachse, verschoben wird nichts.
// Bild dazu: `npm run silhouette -- lio --out <datei.png>`.
import fs from "node:fs";
import path from "node:path";
import { crc32, deflateSync } from "node:zlib";
import { pathToFileURL } from "node:url";
import { SaxesParser } from "saxes";
import { ROOT } from "../lib/alias.mjs";
import { loadFigure, type Figure } from "./figure.ts";

export const VIEWS = ["front", "side", "back"] as const;
export type View = (typeof VIEWS)[number];
type P = [number, number];
/** Schwarzweißbild, eine Zeile je `UNIT` SVG-Einheiten. */
export type Mask = { width: number; height: number; data: Uint8Array };

const UNIT = 1.5, WIDTH = 400, HEIGHT = 800, W = Math.round(WIDTH / UNIT), H = Math.round(HEIGHT / UNIT);
const blank = (): Mask => ({ width: W, height: H, data: new Uint8Array(W * H) });

/** Füllt einen Umriss (mehrere Ringe, Regel „nonzero“ wie im SVG). */
function fill(mask: Mask, rings: P[][]): void {
  for (let row = 0; row < H; row++) {
    const y = (row + 0.5) * UNIT, hits: [number, number][] = [];
    for (const ring of rings) for (let i = 0; i < ring.length; i++) {
      const [ax, ay] = ring[i], [bx, by] = ring[(i + 1) % ring.length];
      if (ay <= y !== by <= y) hits.push([ax + ((y - ay) / (by - ay)) * (bx - ax), by > ay ? 1 : -1]);
    }
    hits.sort((a, b) => a[0] - b[0]);
    for (let i = 0, wind = 0; i < hits.length - 1; i++) { wind += hits[i][1]; if (wind) for (let c = Math.max(0, Math.ceil(hits[i][0] / UNIT - 0.5)); c < Math.min(W, hits[i + 1][0] / UNIT - 0.5 + 1e-9); c++) mask.data[row * W + c] = 1; }
  }
}

const ellipse = (cx: number, cy: number, rx: number, ry: number): P[] => Array.from({ length: 40 }, (_, i) => { const a = (i / 40) * Math.PI * 2; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]; });
/** Pfad mit M, L, H, V, C, Q, Z in absoluten Werten. Mehr kommt in den Figuren nicht vor. */
export function pathRings(d: string): P[][] {
  const rings: P[][] = [], tokens = d.match(/[A-Za-z]|-?\d*\.?\d+/g) ?? [];
  let i = 0, command = "", at: P = [0, 0], ring: P[] = [];
  const n = () => Number(tokens[i++]);
  while (i < tokens.length) {
    if (/[A-Za-z]/.test(tokens[i])) command = tokens[i++];
    if (command === "M") { ring = [(at = [n(), n()])]; rings.push(ring); command = "L"; }
    else if (command === "L") ring.push((at = [n(), n()]));
    else if (command === "H") ring.push((at = [n(), at[1]]));
    else if (command === "V") ring.push((at = [at[0], n()]));
    else if (command === "C" || command === "Q") {
      const p: P[] = [at, ...Array.from({ length: command === "C" ? 3 : 2 }, (): P => [n(), n()])];
      for (let k = 1; k <= 12; k++) { let q = p; while (q.length > 1) q = q.slice(1).map((b, j): P => [q[j][0] + (b[0] - q[j][0]) * (k / 12), q[j][1] + (b[1] - q[j][1]) * (k / 12)]); ring.push(q[0]); }
      at = p[p.length - 1];
    } else if (command !== "Z") throw new Error(`Pfadbefehl ${command} kennt der Umrisstest nicht`);
  }
  return rings;
}

/** Eine Ansicht aus `character.svg` als Fläche. Leuchtscheine und Linien zählen nicht zum Umriss. */
export function svgMask(svg: string, view: View): Mask {
  const mask = blank(), parser = new SaxesParser(), stack: { inside: boolean; matrix: number[] }[] = [{ inside: false, matrix: [1, 0, 0, 1, 0, 0] }];
  parser.on("opentag", ({ name, attributes }) => {
    const a = attributes as Record<string, string>, top = stack[stack.length - 1], turn = /rotate\(\s*(-?[\d.]+)[\s,]+(-?[\d.]+)[\s,]+(-?[\d.]+)\s*\)/.exec(a.transform ?? "");
    let matrix = top.matrix;
    if (turn) {
      const [r, x, y] = turn.slice(1).map(Number), c = Math.cos((r * Math.PI) / 180), s = Math.sin((r * Math.PI) / 180), [p, q, u, v, e, f] = matrix, m = [c, s, -s, c, x - c * x + s * y, y - s * x - c * y];
      matrix = [p * m[0] + u * m[1], q * m[0] + v * m[1], p * m[2] + u * m[3], q * m[2] + v * m[3], p * m[4] + u * m[5] + e, q * m[4] + v * m[5] + f];
    } else if (a.transform) throw new Error(`transform „${a.transform}“ kennt der Umrisstest nicht`);
    const inside = top.inside || a.id === `view-${view}`;
    stack.push({ inside, matrix });
    if (!inside || a.fill === "none" || a.fill?.startsWith("url(")) return;
    const num = (k: string) => Number(a[k] ?? 0);
    const rings = name === "path" ? pathRings(a.d) : name === "circle" ? [ellipse(num("cx"), num("cy"), num("r"), num("r"))] : name === "ellipse" ? [ellipse(num("cx"), num("cy"), num("rx"), num("ry"))]
      : name === "rect" ? [[[num("x"), num("y")], [num("x") + num("width"), num("y")], [num("x") + num("width"), num("y") + num("height")], [num("x"), num("y") + num("height")]] as P[]] : [];
    if (rings.length) fill(mask, rings.map((ring) => ring.map(([x, y]): P => [matrix[0] * x + matrix[2] * y + matrix[4], matrix[1] * x + matrix[3] * y + matrix[5]])));
  });
  parser.on("closetag", () => { stack.pop(); });
  parser.write(svg.replace(/^\uFEFF/, "")).close();
  if (!mask.data.includes(1)) throw new Error(`Ansicht view-${view} ist leer`);
  return mask;
}

const rows = (m: Mask): [number, number] => { const first = m.data.indexOf(1), last = m.data.lastIndexOf(1); return [Math.floor(first / W), Math.floor(last / W) + 1]; };

/** Figur in Ruhe. `height` ist die Höhe des Originals in SVG-Einheiten, `sole` die Zeile der Sohle. */
export function figureMask(figure: Figure, view: View, height: number, sole: number): Mask {
  const mask = blank(), p = figure.points();
  let top = 0;
  for (let i = 1; i < p.length; i += 3) top = Math.max(top, p[i]);
  const scale = height / top, across = (i: number) => (view === "front" ? p[i * 3] : view === "back" ? -p[i * 3] : p[i * 3 + 2]);
  let base = 0;
  for (const mesh of figure.meshes) {
    const index = mesh.geometry.index!;
    for (let i = 0; i < index.count; i += 3) fillTriangle(mask, [0, 1, 2].map((k): P => { const v = base + index.getX(i + k); return [WIDTH / 2 + across(v) * scale, sole - p[v * 3 + 1] * scale]; }));
    base += mesh.geometry.attributes.position.count;
  }
  return mask;
}
function fillTriangle(mask: Mask, t: P[]): void {
  const y0 = Math.max(0, Math.floor(Math.min(...t.map((p) => p[1])) / UNIT)), y1 = Math.min(H - 1, Math.ceil(Math.max(...t.map((p) => p[1])) / UNIT));
  for (let row = y0; row <= y1; row++) {
    const y = (row + 0.5) * UNIT;
    let from = Infinity, to = -Infinity;
    for (let i = 0; i < 3; i++) { const [ax, ay] = t[i], [bx, by] = t[(i + 1) % 3]; if (ay <= y !== by <= y) { const x = ax + ((y - ay) / (by - ay)) * (bx - ax); from = Math.min(from, x); to = Math.max(to, x); } }
    for (let c = Math.max(0, Math.ceil(from / UNIT - 0.5)); c <= Math.min(W - 1, Math.floor(to / UNIT - 0.5)); c++) mask.data[row * W + c] = 1;
  }
}

export const overlap = (a: Mask, b: Mask): number => { let both = 0, any = 0; a.data.forEach((v, i) => { if (v && b.data[i]) both++; if (v || b.data[i]) any++; }); return both / any; };

export type Outline = { view: View; score: number; original: Mask; figure: Mask };
export function compare(figure: Figure, svg: string): Outline[] {
  const originals = VIEWS.map((v) => svgMask(svg, v)), spans = originals.map(rows), top = Math.min(...spans.map((s) => s[0])), sole = Math.max(...spans.map((s) => s[1]));
  return VIEWS.map((view, i) => { const own = figureMask(figure, view, (sole - top) * UNIT, sole * UNIT); return { view, score: overlap(originals[i], own), original: originals[i], figure: own }; });
}

/** Alle Ansichten nebeneinander: gemeinsam dunkel, nur im Original rot, nur in 3D blau. */
export function picture(list: readonly Outline[], scale = 2): Uint8Array {
  const w = W * list.length * scale, h = H * scale, raw = new Uint8Array((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const o = list[Math.floor(x / (W * scale))], i = Math.floor(y / scale) * W + (Math.floor(x / scale) % W), a = o.original.data[i], b = o.figure.data[i];
    raw.set(a && b ? [30, 22, 26] : a ? [255, 106, 90] : b ? [90, 200, 255] : [246, 236, 216], y * (w * 3 + 1) + 1 + x * 3);
  }
  const chunk = (type: string, data: Uint8Array) => { const body = Buffer.concat([Buffer.from(type), data]), out = Buffer.alloc(body.length + 8); out.writeUInt32BE(data.length, 0); body.copy(out, 4); out.writeUInt32BE(crc32(body) >>> 0, body.length + 4); return out; };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", deflateSync(raw)), chunk("IEND", new Uint8Array())]);
}

export const originalSvg = (id: string): string => fs.readFileSync(path.join(ROOT, `../demo/characters/${id}/character.svg`), "utf8");

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [id, flag, out] = process.argv.slice(2);
  if (!id || (flag && (flag !== "--out" || !out))) { console.error("npm run silhouette -- <figur> [--out datei.png]"); process.exit(1); }
  const list = compare(await loadFigure(fs.readFileSync(path.join(ROOT, `assets-out/${id}.glb`))), originalSvg(id));
  console.log(list.map((o) => `${o.view} ${o.score.toFixed(3)}`).join("   "));
  if (out) { fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, picture(list)); console.log(`Bild: ${out}`); }
}
