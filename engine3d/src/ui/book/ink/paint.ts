// Malt die Striche einer Seite auf zwei Leinwände: die Tinte mit ihrer Farbe und, gröber, wann jede Stelle geschrieben wird. Der
// Schatten der Seite (pageMaterial.ts) vergleicht beides mit einem Regler, so erscheint sie Strich für Strich ohne neues Malen.
import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, SRGBColorSpace, type Texture } from "three/webgpu";
import { boundsOf, levelTime } from "./liquid.ts";
import type { LineMark, Mark, P, WordMark } from "./marks.ts";

/** Bildpunkte je Maß der Doppelseite: 2 reicht bis 1440p für mehr als einen Texel je Bildpunkt. */
const SHARP = 2, CLOCK = 1;
export type Sheet = { w: number; h: number; /** Höhe über dem ersten Kasten */ top: number };
type Pen = CanvasRenderingContext2D;

function canvas({ w, h, top }: Sheet, scale: number): [HTMLCanvasElement, Pen] {
  const c = document.createElement("canvas"), pen = c.getContext("2d")!;
  c.width = w * scale; c.height = h * scale;
  pen.setTransform(scale, 0, 0, scale, 0, top * scale);
  pen.lineCap = pen.lineJoin = "round";
  return [c, pen];
}
const trace = (pen: Pen, points: readonly P[]) => { pen.beginPath(); points.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y))); };
const grey = (t: number) => { const v = Math.round(Math.min(1, Math.max(0, t)) * 255); return `rgb(${v} ${v} ${v})`; };

function word(pen: Pen, { text, font, size, x, y, turn, about }: WordMark, paint: () => void) {
  pen.save();
  pen.translate(...(about as [number, number])); pen.rotate(turn); pen.translate(-about[0], -about[1]);
  pen.font = font.replace("SIZE", String(size));
  paint();
  pen.restore();
  return [text, x, y];
}
function colour(pen: Pen, m: Mark) {
  if (!m.color) return;
  pen.fillStyle = pen.strokeStyle = m.color;
  if (m.kind === "word") { word(pen, m, () => pen.fillText(m.text, m.x, m.y)); return; }
  trace(pen, m.points);
  if (m.kind === "fill") { pen.fill(); if (m.edge) { pen.lineWidth = m.edge; pen.stroke(); } } else { pen.lineWidth = m.width; pen.stroke(); }
}
/** Zeit entlang eines Strichs, in Stücken. Breiter als die Tinte, damit auch ihr weicher Rand eine Zeit hat. */
function along(pen: Pen, { points, width, from, to }: LineMark) {
  const n = points.length - 1, step = Math.max(1, Math.ceil(n / 24));
  pen.lineWidth = width + 3;
  for (let i = 0; i < n; i += step) { pen.strokeStyle = grey(from + ((to - from) * i) / n); trace(pen, points.slice(i, i + step + 1)); pen.stroke(); }
}
/** Buchstabe für Buchstabe, jeder schräg von oben links, wie die Feder ihn zieht */
function letters(pen: Pen, m: WordMark) {
  word(pen, m, () => {
    const all = pen.measureText(m.text).width || 1;
    for (let i = 0; i < m.text.length; i++) {
      const a = pen.measureText(m.text.slice(0, i)).width, b = pen.measureText(m.text.slice(0, i + 1)).width, at = (x: number) => grey(m.from + ((m.to - m.from) * x) / all);
      const fill = pen.createLinearGradient(m.x + a, m.y - m.size * 0.7, m.x + b, m.y + m.size * 0.2);
      fill.addColorStop(0, at(a)); fill.addColorStop(1, at(b));
      pen.fillStyle = fill;
      // Jeder Kasten überdeckt den Rand des vorigen, sonst bliebe dazwischen eine Naht, die sofort zu sehen ist.
      const start = m.x + a - (i ? 2 : 9);
      pen.fillRect(start, m.y - m.size, m.x + b + 9 - start, m.size * 1.38);
    }
  });
}
/** Zeiten der steigenden Flüssigkeit als Muster, für Fläche und Linien dasselbe */
function rising(marks: readonly Mark[]): CanvasPattern | undefined {
  const wet = marks.filter((m) => m.rise && m.kind !== "word"), first = wet[0];
  if (!first) return;
  const { x, y, w, h } = boundsOf(wet.flatMap((m) => (m.kind === "word" ? [] : m.points))), c = document.createElement("canvas"), pen = c.getContext("2d")!;
  c.width = w; c.height = h;
  const image = pen.createImageData(w, h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const v = Math.round(255 * (first.from + (first.to - first.from) * levelTime(1 - j / (h - 1), i))); image.data.set([v, v, v, 255], (j * w + i) * 4); }
  pen.putImageData(image, 0, 0);
  const pattern = pen.createPattern(c, "no-repeat")!;
  pattern.setTransform(new DOMMatrix().translate(x, y));
  return pattern;
}
function time(pen: Pen, m: Mark, level: CanvasPattern | undefined) {
  if (m.rise && level && m.kind !== "word") {
    pen.fillStyle = pen.strokeStyle = level; pen.lineWidth = m.kind === "line" ? m.width + 3 : 4;
    trace(pen, m.points); if (m.kind === "fill") pen.fill(); pen.stroke();
    return;
  }
  if (m.kind === "word") return letters(pen, m);
  if (m.kind === "line") return along(pen, m);
  const { x, y, w, h } = boundsOf(m.points), wash = m.across ? pen.createLinearGradient(x, y, x + w, y + h * 0.3) : pen.createLinearGradient(0, y + h, 0, y);
  wash.addColorStop(0, grey(m.from)); wash.addColorStop(1, grey(m.to));
  pen.fillStyle = pen.strokeStyle = wash; pen.lineWidth = 4 + (m.edge ?? 0);
  trace(pen, m.points); pen.fill(); pen.stroke();
}
function textureOf(c: HTMLCanvasElement, colorSpace: typeof SRGBColorSpace | typeof NoColorSpace, mipmaps: boolean): Texture {
  const t = new CanvasTexture(c);
  Object.assign(t, { colorSpace, generateMipmaps: mipmaps, minFilter: mipmaps ? LinearMipmapLinearFilter : LinearFilter, magFilter: LinearFilter, anisotropy: 8 });
  return t;
}
export type PageInk = { ink: Texture; clock: Texture };
export function paintPage(marks: readonly Mark[], sheet: Sheet): PageInk {
  const [picture, pen] = canvas(sheet, SHARP), [clock, timer] = canvas(sheet, CLOCK);
  const level = rising(marks);
  for (const m of marks) { colour(pen, m); if (m.to > 0) time(timer, m, level); }
  return { ink: textureOf(picture, SRGBColorSpace, true), clock: textureOf(clock, NoColorSpace, false) };
}

const papers = new Map<string, Promise<ImageBitmap>>();
const KEEP = 8;
/** Dasselbe Papier wie auf der Doppelseite, als Bild. Den Schatten im Bund macht hier das Licht, vom gemalten bleibt ein Hauch. */
export async function paperOf(svg: SVGSVGElement, key: string, { w, h }: Sheet): Promise<Texture> {
  let made = papers.get(key);
  if (!made) {
    const copy = svg.cloneNode(true) as SVGSVGElement, image = new Image();
    copy.setAttribute("width", String(w * 1.5)); copy.setAttribute("height", String(h * 1.5));
    copy.querySelector("rect[fill^='url(']")?.setAttribute("opacity", "0.3");
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
    papers.set(key, (made = image.decode().then(() => createImageBitmap(image))));
    if (papers.size > KEEP) papers.delete(papers.keys().next().value!);
  }
  const bitmap = await made, c = document.createElement("canvas");
  c.width = bitmap.width; c.height = bitmap.height;
  c.getContext("2d")!.drawImage(bitmap, 0, 0);
  return textureOf(c, SRGBColorSpace, true);
}
