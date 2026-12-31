// Zeichnet ein Schattenbild (FA-E-79). Ohne `light`: ein heller Fleck mit weichem Rand, davor flache Figuren nebeneinander. Mit `light` nur
// Masken: Rot ist die Kulisse, Grün sind Figuren, Blau ist Gold, den Rest rechnet light.ts.
// Jede Zeichnung gibt es in Stücken (`…Steps`), damit sie sich auf mehrere Bilder verteilen lässt (ahead.ts).
// Die weichen Ränder kommen aus `ctx.filter`. Safari und WebKit kennen das nicht in jeder Fassung: Dann sind die Kanten hart, mehr geschieht nicht.
import type { EpilogLook } from "../../../world/epilogSchema.ts";
import { EDGE, GROUND, type Layout, layoutOf, type Piece, type Want } from "./layout.ts";
import { readPath, type Outline, type Point } from "./path.ts";

/** Bildpunkte je Meter, höchstens so viele in der Breite */
const FLAT = { density: 420, most: 2048 }, MASK = { density: 600, most: 2560 };
const COLORS = { light: "#d9d4c8", shadow: "#1d1916", gold: "#d99a1c" };
/** Strich einer Figur aus Draht in Metern, und so weit reicht eine eigene Farbe über den Umriss hinaus. Den Rand schneidet die Maske. */
const WIRE = 0.012, SPILL = 0.01;

type Size = { width: number; height: number };
const sized = ([wide, high]: EpilogLook["size"], density: number): Size => ({ width: Math.round(wide * density), height: Math.round(high * density) });
export const sizeOf = ({ size }: Pick<EpilogLook, "size">): Size => sized(size, Math.min(FLAT.density, FLAT.most / size[0]));
/** `share`: Anteil der vollen Schärfe, für kleinere Bilder */
export const maskSizeOf = ({ size }: Pick<EpilogLook, "size">, share = 1): Size => sized(size, Math.min(MASK.density, MASK.most / size[0]) * share);

/** Weiche Linie: durch die Mitten der Strecken, die Punkte ziehen sie an */
function trace(c: CanvasRenderingContext2D, points: readonly Point[]): void {
  const mid = (i: number): [number, number] => { const a = points[i % points.length]!, b = points[(i + 1) % points.length]!; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
  c.moveTo(...mid(points.length - 1));
  points.forEach((p, i) => c.quadraticCurveTo(...p, ...mid(i)));
  c.closePath();
}

/** Legt den Umriss als Pfad an. Rückgabe: Regel zum Füllen, nur Pfade haben Löcher. */
function outline(c: CanvasRenderingContext2D, shape: Outline, place: (p: Point) => Point): CanvasFillRule {
  c.beginPath();
  if (typeof shape !== "string") { trace(c, shape.map(place)); return "nonzero"; }
  for (const { op, points } of readPath(shape)) {
    const [a, b, d] = points.map(place);
    if (op === "M") c.moveTo(...a!); else if (op === "L") c.lineTo(...a!); else if (op === "C") c.bezierCurveTo(...a!, ...b!, ...d!); else c.closePath();
  }
  return "evenodd";
}

/** Bildpunkte je Meter und Ort eines Teils auf der Zeichenfläche */
function frame(c: CanvasRenderingContext2D, look: EpilogLook) {
  const { width, height } = c.canvas, meter = width / look.size[0], ground = height * (1 - GROUND);
  return { width, height, meter, place: ({ x, y, height: tall, flip }: Piece) => ([px, py]: Point): Point => [width / 2 + (x + (flip ? -px : px) * tall) * meter, ground - (y + py * tall) * meter] };
}

/** Alle Stücke auf einmal */
const whole = (steps: Iterable<void>): void => { for (const _ of steps); };

/** Bild ohne `light`. `own`: goldene Figuren mit eigener Farbe zeigen sie */
export function* pictureSteps(c: CanvasRenderingContext2D, look: EpilogLook, want: Want, own: boolean): Generator<void> {
  const { width, height, meter, place } = frame(c, look), edge = width * EDGE;
  c.clearRect(0, 0, width, height);
  c.save();
  c.filter = `blur(${Math.round(edge / 3)}px)`;
  c.fillStyle = COLORS.light;
  c.fillRect(edge, edge, width - 2 * edge, height - 2 * edge);
  c.restore();
  c.lineJoin = "round"; c.strokeStyle = COLORS.shadow;
  for (const f of layoutOf(look, want).figures) {
    const shape = look.shapes[f.shape];
    if (!shape) continue;
    yield;
    const rule = outline(c, shape, place(f));
    c.lineWidth = meter * (f.as === "outline" ? 0.022 : 0.012);
    if (f.as !== "outline") { c.fillStyle = f.as === "filled" ? COLORS.shadow : own && f.own ? f.own : COLORS.gold; c.fill(rule); }
    c.stroke();
  }
}
export const drawPicture = (...a: Parameters<typeof pictureSteps>): void => whole(pictureSteps(...a));

/** Gold, das erst aufsteigt, ist zugleich Schatten: Bis dahin sieht es aus wie einer. */
const CHANNEL = { outline: "#00ff00", filled: "#00ff00", golden: "#0000ff", fresh: "#00ffff", set: "#ff0000" };

/** Drei Masken in einem Bild. Figuren decken sich in ihrer Reihenfolge, die Kulisse liegt für sich. Teuer ist jeder weiche Rand, deshalb ist er ein Stück. */
export function* maskSteps(c: CanvasRenderingContext2D, look: EpilogLook, { set, figures }: Layout): Generator<void> {
  const { width, height, meter, place } = frame(c, look);
  const put = function* (piece: Piece, color: string, wire = false): Generator<void> {
    const shape = look.shapes[piece.shape];
    if (!shape) return;
    // Der Übergang einer Unschärfe ist rund zweieinhalbmal so breit wie ihr Halbmesser.
    c.filter = `blur(${((piece.soft / 2.5) * meter).toFixed(2)}px)`;
    const rule = outline(c, shape, place(piece));
    c.fillStyle = c.strokeStyle = color;
    if (wire) { c.stroke(); return yield; }
    c.fill(rule);
    yield;
    if (color !== CHANNEL.golden && color !== CHANNEL.fresh) return;
    c.strokeStyle = CHANNEL.filled; c.stroke(); // schmaler dunkler Rand um das Gold
    yield;
  };
  c.save();
  try {
    c.fillStyle = "#000000"; c.fillRect(0, 0, width, height);
    c.lineJoin = "round"; c.lineWidth = WIRE * meter;
    for (const f of figures) yield* put(f, CHANNEL[f.fresh ? "fresh" : f.as], f.as === "outline");
    c.globalCompositeOperation = "lighter";
    for (const piece of set) yield* put(piece, CHANNEL.set);
  } finally { c.restore(); } // Auch wenn die Zeichnung mittendrin wegfällt: Die nächste beginnt sauber.
}
export const drawMasks = (...a: Parameters<typeof maskSteps>): void => whole(maskSteps(...a));

/** Eigene Farben der goldenen Figuren, etwas größer als ihr Umriss, sonst leer */
export function* ownSteps(c: CanvasRenderingContext2D, look: EpilogLook, { figures }: Layout): Generator<void> {
  const { width, height, meter, place } = frame(c, look);
  c.clearRect(0, 0, width, height);
  c.lineJoin = "round"; c.lineWidth = 2 * SPILL * meter;
  for (const f of figures) {
    const shape = look.shapes[f.shape];
    if (!shape || !f.own) continue;
    const rule = outline(c, shape, place(f));
    c.fillStyle = c.strokeStyle = f.own;
    c.fill(rule); c.stroke();
    yield;
  }
}
export const drawOwn = (...a: Parameters<typeof ownSteps>): void => whole(ownSteps(...a));
