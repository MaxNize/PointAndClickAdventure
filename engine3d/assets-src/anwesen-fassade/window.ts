// Ein Fenster, wie es zwanzigmal in der Front steht: dieselbe Kerze, derselbe Vorhang mit derselben schrägen Falte. Es wird einmal gemalt und
// nur verschoben, damit wirklich keines vom anderen abweicht. Ursprung: Mitte der Scheibe auf der Mauerfläche.
import type { BufferGeometry } from "three";
import type { Kit } from "../kit/index.ts";
import { Canvas, clamp, mix, type Place, ramp, type RGB, rgb } from "../kit/pinsel.ts";
import { ease, PANE } from "./plan.ts";

const { half: X, tall: Y } = PANE;
/** Docht der Kerze */
const FLAME = { x: 0, y: -0.2 } as const;
const span = (a: number, b: number, n: number): number[] => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
const flat = (z: number): Place => (x, y) => [x, y, z];
/** Zimmer dahinter: hell um die Flamme, zur Decke hin rostbraun */
const ROOM = [[0, "#ffd08a"], [0.16, "#f2a552"], [0.42, "#c8702c"], [0.8, "#86401a"], [1.25, "#4a200f"]] as const;
const far = (x: number, y: number): number => Math.hypot(x - FLAME.x, (y - FLAME.y) * 0.85);

/** Innenkante des Vorhangs, gemessen von der Laibung. Rechts schiebt sich unten eine Falte schräg auf das Fensterbrett. */
const reach = (right: boolean, y: number): number => 0.31 - 0.05 * ease(-0.1, 0.8, -y) + (right ? 0.15 * ease(0.28, 0.85, -y) : 0);
const FOLDS = 3.5, CLOTH = [rgb("#2c0f0b"), rgb("#a4481d"), rgb("#e89a4c")] as const;
function cloth(right: boolean, t: number, y: number): RGB {
  const lean = right ? 0.5 * ease(0.1, 0.85, -y) * t : 0, wave = 0.5 + 0.5 * Math.cos((t + lean) * FOLDS * 2 * Math.PI), near = clamp(1.05 - far(X - reach(right, y) * t, y) * 1.05);
  // Die Kerze steht zwischen den Bahnen: Zur Mitte hin sind die Falten hell, an der Laibung fast schwarz.
  const lit = mix(CLOTH[0], CLOTH[1], 0.2 + 0.8 * wave * (0.35 + 0.65 * t));
  return mix(lit, CLOTH[2], near * wave * t * 0.9);
}
function curtains(c: Canvas): void {
  for (const right of [false, true]) c.grid(right ? span(0, 1, 18).reverse() : span(0, 1, 18), span(-Y, Y, 6), (t, y) => { const x = X - reach(right, y) * t; return [right ? x : -x, y, -0.14]; }, (t, y) => cloth(right, t, y));
}
/** Leuchter, Kerze und Flamme, als stehende Umrisse */
function candle(c: Canvas): void {
  const foot = -Y + 0.03, wax = FLAME.y - 0.05, at = flat(-0.08), dark = rgb("#1c0f10");
  c.shape([[-0.12, foot], [0.12, foot], [0.1, foot + 0.035], [0.03, foot + 0.06], [0.026, foot + 0.12], [0.065, foot + 0.15], [0.065, foot + 0.175], [-0.065, foot + 0.175], [-0.065, foot + 0.15], [-0.026, foot + 0.12], [-0.03, foot + 0.06], [-0.1, foot + 0.035]], at, dark);
  c.grid([-0.036, 0, 0.036], span(foot + 0.175, wax, 4), at, (x, y) => mix(ramp([[0, "#fff0c8"], [0.12, "#f3c98c"], [0.45, "#9c6440"]], wax - y), rgb("#6e3f28"), Math.abs(x) * 9));
  const drop = (r: number, z: number, tone: RGB, tip: RGB) => c.shape(Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * 2 * Math.PI, y = Math.sin(a); return [FLAME.x + Math.cos(a) * r * (y > 0 ? 1 - 0.72 * y : 1), FLAME.y + 0.03 + y * r * (y > 0 ? 2.5 : 1.1)]; }), flat(z), (_, y) => mix(tone, tip, (y - FLAME.y) / (2.5 * r)));
  drop(0.052, -0.075, rgb("#ffd488"), rgb("#ffb65c")); drop(0.032, -0.07, rgb("#fffaf0"), rgb("#fff0c4"));
}
/** Sprossen: zwei senkrechte, drei waagrechte. Die Flamme bleibt in der mittleren Reihe frei. */
function bars(kit: Kit): BufferGeometry[] {
  const bar = (w: number, h: number, x: number, y: number) => kit.place(kit.bevelBox(w, h, 0.045, { bevel: 0 }), { at: [x, y, -0.04] });
  return [...[-1, 1].map((s) => bar(0.032, 2 * Y, s * 0.185, 0)), ...[-0.425, 0.03, 0.44].map((y) => bar(2 * X, 0.03, 0, y)), ...[-1, 1].flatMap((s) => [bar(0.05, 2 * Y, s * (X - 0.025), 0), bar(2 * X, 0.05, 0, s * (Y - 0.025))])];
}
/** Das Leuchtende eines Fensters: Zimmer, Vorhang, Kerze */
export function shine(): BufferGeometry {
  const c = new Canvas();
  c.grid(span(-X, X, 8), span(-Y, Y, 11), flat(-0.2), (x, y) => ramp(ROOM, far(x, y)));
  curtains(c); candle(c);
  return c.geometry();
}
/** Sprossen, Gewände, Verdachung und Sohlbank */
export function frame(kit: Kit): { bars: BufferGeometry; stone: BufferGeometry } {
  const block = (w: number, h: number, d: number, x: number, y: number, bevel = 0) => kit.place(kit.bevelBox(w, h, d, { bevel, rim: 0 }), { at: [x, y, d / 2] });
  const stone = [...[-1, 1].map((s) => block(0.15, 2 * Y, 0.09, s * (X + 0.075), 0)), block(1.42, 0.16, 0.1, 0, Y + 0.08), block(1.6, 0.09, 0.26, 0, Y + 0.205, 0.012), block(1.56, 0.1, 0.27, 0, -Y - 0.05, 0.012)];
  return { bars: kit.merge(bars(kit)), stone: kit.merge(stone) };
}
