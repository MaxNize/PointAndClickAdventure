// Zeichnet ein Schattenbild (FA-E-79): ein heller Fleck mit weichem Rand, davor flache Figuren nebeneinander. Graue Fassung.
import type { Shadow } from "@engine/core/epilogs/epilog.ts";
import type { EpilogLook } from "../../../world/epilogSchema.ts";

/** Bildpunkte je Meter, höchstens `MOST` in der Breite */
const DENSITY = 420, MOST = 2048;
const COLORS = { light: "#d9d4c8", shadow: "#1d1916", gold: "#d99a1c" };
/** Anteil der Höhe unter den Füßen, Rand des Lichtflecks */
const GROUND = 0.12, EDGE = 0.07;

export function sizeOf({ size: [wide, high] }: Pick<EpilogLook, "size">): { width: number; height: number } {
  const density = Math.min(DENSITY, MOST / wide);
  return { width: Math.round(wide * density), height: Math.round(high * density) };
}

/** Mitte jeder Figur als Anteil der Breite: gleich viel Platz für jede */
export const placesOf = (count: number): number[] => Array.from({ length: count }, (_, i) => EDGE + ((i + 0.5) / count) * (1 - 2 * EDGE));

/** Weiche Linie: durch die Mitten der Strecken, die Punkte ziehen sie an */
function trace(c: CanvasRenderingContext2D, points: readonly (readonly [number, number])[]): void {
  const mid = (i: number): [number, number] => { const a = points[i % points.length]!, b = points[(i + 1) % points.length]!; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
  c.beginPath();
  c.moveTo(...mid(points.length - 1));
  points.forEach((p, i) => c.quadraticCurveTo(...p, ...mid(i)));
  c.closePath();
}

/** `own`: goldene Figuren mit eigener Farbe zeigen sie */
export function drawPicture(c: CanvasRenderingContext2D, look: EpilogLook, figures: readonly Shadow[], own: boolean): void {
  const { width, height } = c.canvas, meter = width / look.size[0], ground = height * (1 - GROUND), edge = width * EDGE;
  c.clearRect(0, 0, width, height);
  c.save();
  c.filter = `blur(${Math.round(edge / 3)}px)`;
  c.fillStyle = COLORS.light;
  c.fillRect(edge, edge, width - 2 * edge, height - 2 * edge);
  c.restore();
  c.lineJoin = "round"; c.strokeStyle = COLORS.shadow;
  const places = placesOf(figures.length);
  figures.forEach((f, i) => {
    const drawn = look.figures[f.figure], shape = drawn && look.shapes[drawn.shape];
    if (!shape) return;
    const tall = drawn.height * meter, x = places[i]! * width;
    trace(c, shape.map(([px, py]) => [x + px * tall, ground - py * tall] as const));
    c.lineWidth = meter * (f.as === "outline" ? 0.022 : 0.012);
    if (f.as !== "outline") { c.fillStyle = f.as === "filled" ? COLORS.shadow : own && f.own ? drawn.color : COLORS.gold; c.fill(); }
    c.stroke();
  });
}
