// Farben und Licht der Landschaft. Alles ist unbeleuchtete Farbe (`bild`), deshalb malt diese Datei Sonne und Schatten selbst hinein:
// Die Sonne steht am Fluchtpunkt, aus dem Saal ist alles Gegenlicht, von innen fällt sie warm auf Mauer und Wanderer.
import type { V3 } from "../kit/solid.ts";
import { clamp, mix, ramp, rgb, type RGB } from "../kit/pinsel.ts";
import { BACK, EYE, FIELD, GROUND, MAN, POPLARS, ROW, TREE, WALKERS } from "./masse.ts";

/** Woher das Licht kommt: am Ort der gemalten Sonne, etwas höher, damit die Schatten der Pappeln mit Spitze auf der Mauer stehen. */
const SUN: V3 = [0, 4.2, BACK.z + 0.8];
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const unit = ([x, y, z]: V3): V3 => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
export const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const line = (keys: readonly (readonly [number, number])[], v: number): number => {
  const i = keys.findIndex(([at]) => at >= v);
  if (i <= 0) return i === 0 ? keys[0]![1] : keys[keys.length - 1]![1];
  const [a, b] = [keys[i - 1]!, keys[i]!];
  return a[1] + ((b[1] - a[1]) * (v - a[0])) / (b[0] - a[0]);
};
/** Halbmesser der Pappelkrone in der Höhe `v`, 0,7 m breit, unten ein Stück Stamm. */
const CROWN = [[0, 0.075], [0.3, 0.075], [0.42, 0.17], [0.8, 0.275], [1.4, 0.345], [2, 0.36], [2.7, 0.325], [3.4, 0.24], [4, 0.135], [4.4, 0.05], [TREE, 0]] as const;
export const crown = (v: number) => (v > TREE ? 0 : line(CROWN, v));
const man = (v: number) => (v > MAN ? 0 : v > 1.45 ? 0.15 : v > 1.05 ? 0.25 : 0.2);

const CASTERS = [...POPLARS.flatMap((d) => [-1, 1].map((s) => ({ x: s * ROW, d, wide: crown, size: 1 }))), ...FIELD.map(([x, d, size]) => ({ x, d, wide: crown, size })), ...WALKERS.slice(0, 2).map((w) => ({ ...w, wide: man, size: 1 }))];
/** Wie viel Sonne an einem Ort ankommt, 0 bis 1. Weit weg vom Baum wird der Rand des Schattens weich und der Schatten heller. */
export function sunlight([x, y, z]: V3): number {
  let light = 1;
  for (const c of CASTERS) {
    const far = c.d + z;
    if (far < 0.12) continue;
    const t = far / (z - SUN[2]);
    if (t > 0.96) continue;
    const wide = c.wide((y + (SUN[1] - y) * t - GROUND) / c.size) * c.size;
    if (wide > 0) light *= 1 - clamp((wide - Math.abs(x + (SUN[0] - x) * t - c.x)) / (0.06 + far * 0.02) + 0.5) * 0.94 * Math.exp(-far / 40);
  }
  return light;
}
/** Malerlicht: Genau von vorn beschienen wirkte alles flach. Deshalb kommt ein Teil der Sonne von der Seite und etwas von oben. */
const KEY = unit([0.75, 0.36, -0.55]);
/** Sonne auf einer Fläche mit der Normale `n`. `wrap` lässt sie um die Kante greifen, das gibt aus dem Saal den goldenen Saum. */
export const sunOn = (p: V3, n: V3, wrap = 0.2) => clamp((0.34 * dot(n, unit([SUN[0] - p[0], SUN[1] - p[1], SUN[2] - p[2]])) + 0.76 * dot(n, KEY) + wrap * 0.5) / (1 + wrap * 0.5)) * sunlight(p);

/** Wie weit unter dem Horizont ein Ort am Boden erscheint: 1 an der Unterkante des Bilds, 0 in der Ferne. */
export const under = (z: number) => EYE.z / (EYE.z - z);
/** Alles Aufrechte: vorn fast schwarz, hinten im Dunst. */
export const haze = (c: RGB, d: number): RGB => mix(c, rgb("#a9604a"), 0.62 * (d / 40) ** 1.15);

export function sky(x: number, y: number): RGB {
  const up = (y - EYE.y) / 3.7, d = Math.hypot(x * 0.85, y - 2.35), far = clamp((Math.abs(x) - 5) / 11);
  let c = ramp([[0, "#f6c883"], [0.3, "#eaa56c"], [0.62, "#cf7c57"], [1, "#a4584f"], [1.7, "#6c3d4e"], [2.9, "#3f2740"]], up);
  // Neben der Sonne glüht nur der Streifen über dem Horizont. Weiter oben wird es überall Nacht, sonst stünde über dem Weg eine violette Säule.
  c = mix(c, mix(rgb("#a0544e"), rgb("#45294a"), smooth(0.7, 2.6, up)), far * 0.7);
  c = mix(c, rgb("#fbd48c"), 0.85 * Math.exp(-((d / 2.6) ** 2)));
  return mix(c, rgb("#fff0c6"), 0.9 * Math.exp(-((d / 1.35) ** 4)));
}
/** Himmel gegenüber der Sonne: über dem Horizont ein Streifen Rosa, darüber schon Nacht. */
export const dusk = (y: number): RGB => ramp([[1.6, "#432f41"], [2.3, "#593a49"], [3.3, "#613c50"], [4.6, "#48304d"], [6.4, "#302443"], [9.5, "#211b39"], [16, "#17142c"], [36, "#121026"]], y);

/** Boden: vorn dunkel, zur Sonne hin glühend. */
function field(x: number, z: number): RGB {
  const u = under(z), side = (x * 15.2) / (EYE.z - z), glow = Math.exp(-((side / 1.3) ** 2)) * clamp(1 - u) ** 1.3;
  const c = ramp([[0, "#c9774f"], [0.3, "#a65a47"], [0.45, "#84463f"], [0.7, "#5d343a"], [1.05, "#4a2c33"], [6, "#38222b"]], u);
  return mix(c, rgb("#f3b271"), glow * 0.85);
}
/** Feld mit den Schatten der Bäume */
export function meadow(x: number, z: number): RGB {
  const sun = sunlight([x, GROUND, z]), c = mix(field(x, z), rgb("#1f131d"), 0.34 * smooth(0.35, 0.8, under(z)));
  return mix(mix(c, rgb("#231523"), 0.74 * (1 - sun)), rgb("#9a5f3a"), 0.32 * sun * clamp(under(z) * 1.4 - 0.3));
}
/** Der Weg: Staub, der die Sonne fängt. Vorn auf der Schwelle liegt noch ein Schimmer aus dem Saal. */
export function track(x: number, z: number): RGB {
  const sun = sunlight([x, GROUND, z]), u = under(z), rut = Math.exp(-(((Math.abs(x) - 0.46) / 0.15) ** 2));
  const c = mix(mix(field(x, z), rgb("#b9764f"), 0.42), rgb("#ffdc9a"), clamp(1 - u) ** 2 * 0.75);
  return mix(mix(c, rgb("#3a2230"), 0.55 * (1 - sun) + 0.16 * rut * clamp(u)), rgb("#dc9c63"), 0.35 * Math.exp(-(((z + 0.1) / 1.3) ** 2)));
}
