// Maße des Hebelpults, ohne three. Quelle ist das SVG (6 mm je Einheit) und der Grundriss: Hebel und Lampen sitzen bei
// x −0,48 / 0 / +0,48, die Lampen 1,95 m hoch. Bauteile, world3d/maschinenraum/pult.json und Test rechnen damit.
import type { V2, V3 } from "../kit/solid.ts";

export const STATIONS = [
  { x: -0.48, lever: "a", letter: "A", lamp: "und", glow: "leuchten-gruen" },
  { x: 0, lever: "b", letter: "B", lamp: "oder", glow: "leuchten-wasser" },
  { x: 0.48, lever: "c", letter: "C", lamp: "nicht", glow: "leuchten-violett" },
] as const;

/** Schräge des Pults: Mitte der Fläche [z, y], Neigung gegen die Senkrechte in Grad, halbe Länge. */
export const PANEL = { z: 0.0625, y: 0.745, tilt: 23.4, half: 0.4087, plate: 0.014 } as const;
const T = (PANEL.tilt * Math.PI) / 180;
/** Punkt auf der Schräge: u nach rechts, v die Schräge hinauf, w aus ihr heraus. */
export const onPanel = (u: number, v: number, w: number): V3 => [u, PANEL.y + v * Math.cos(T) + w * Math.sin(T), PANEL.z - v * Math.sin(T) + w * Math.cos(T)];

/** Seitenriss des Gehäuses [z, y]. */
export const PROFILE: V2[] = [[-0.36, 0.09], [-0.36, 1.12], [-0.1, 1.12], [0.225, 0.37], [0.305, 0.325], [0.305, 0.09]];
/** Halbe Breite unten und oben, das Gehäuse läuft wie im SVG nach oben zu. */
export const WIDTH = { bottom: 0.81, top: 0.73, plinth: 0.85 } as const;
export const halfWidth = (y: number): number => WIDTH.bottom + ((y - 0.09) / 1.03) * (WIDTH.top - WIDTH.bottom);

/** Hebel: Drehpunkt hinter der Fläche, Ausschlag gegen ihre Senkrechte, Länge bis zur Mitte des Knaufs. */
export const LEVER = { v: 0.06, w: -0.055, swing: 36, length: 0.375, knob: 0.061 } as const;
export const leverPivot = (x: number): V3 => onPanel(x, LEVER.v, LEVER.w);
/** Steigung des Hebels über die Waagerechte in Grad, unten und oben. */
export const LEVER_DOWN = PANEL.tilt - LEVER.swing;
export const LEVER_UP = PANEL.tilt + LEVER.swing;
/** Kulisse: Halbmesser des Bogens um den Drehpunkt, halbe Öffnung in Grad, Rasten bei ± `swing`. */
export const SECTOR = { radius: 0.17, reach: 61, x: 0.044, notch: 3.7, depth: 0.014 } as const;

/** Lampentafel: Mitte y, Vorderseite der Schieferplatte z, Lampen, Zeichen und Streifen (Höhen ab Boden). */
export const BOARD = { y: 2.025, w: 1.58, h: 0.75, back: -0.335, face: -0.165 } as const;
export const LAMP = { y: 1.945, radius: 0.12 } as const;
/** Zeichen als Strichzug um ihre Mitte, Höhe rund 13 cm. */
export const SIGN = { y: 2.232, width: 0.024 } as const;
export const SIGNS: Record<(typeof STATIONS)[number]["lamp"], V2[]> = {
  und: [[-0.05, -0.062], [0, 0.058], [0.05, -0.062]],
  oder: [[-0.05, 0.062], [0, -0.058], [0.05, 0.062]],
  nicht: [[-0.062, 0.03], [0.05, 0.03], [0.05, -0.045]],
};
export const STRIP = { y: 1.727, w: 0.17, h: 0.03 } as const;
