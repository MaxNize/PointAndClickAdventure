// Wo an den Toren Grün wächst, als reine Rechnung: Netz und Test lesen dieselben Orte. Meter im Raum wie in tore-huelle/plan.ts.
// Frei bleiben: das Rad mit seinem Lauf, Inschrift, Laterne, Glocke, Luke, das Gegengewicht und die Gasse.
import type { V3 } from "../kit/index.ts";
import { CROWN, GATE, PIER, YARD } from "../tore-huelle/plan.ts";

/** So weit steht Efeu höchstens vor der Torwand, dahinter rollt das Rad (`GUTTER.back`). */
export const THICK = 0.17;
/** Wände, an denen Efeu haftet: Ort zu (Weg entlang, Höhe, Abstand) und die Richtung in den Hof */
export type Wall = { readonly at: (u: number, v: number, h: number) => V3; readonly out: V3 };
export const FRONT: Wall = { at: (u, v, h) => [u, v, h], out: [0, 0, 1] };
export const LEFT: Wall = { at: (u, v, h) => [h, v, u], out: [1, 0, 0] };
export const RIGHT: Wall = { at: (u, v, h) => [YARD.w - h, v, u], out: [-1, 0, 0] };
export const PIER_FRONT: Wall = { at: (u, v, h) => [u, v, PIER.deep - 0.02 + h], out: [0, 0, 1] };
export const PIER_SIDE: Wall = { at: (u, v, h) => [PIER.x + PIER.w / 2 - 0.03 + h, v, u], out: [1, 0, 0] };

/** Polster aus Efeu: ein Zug aus Punkten mit Breite, am Rand franst er aus */
export type Patch = { readonly name: string; readonly wall: Wall; /** Weg, Höhe, halbe Breite */ readonly path: readonly V3[]; readonly thick: number; /** Links davon wächst nichts */ readonly from?: number };
const TOP = CROWN.low + CROWN.cap, HIGH = CROWN.high + CROWN.cap;
export const PATCHES: readonly Patch[] = [
  // Rechts hinter dem Pfeiler steigt der alte Stock aus der Ecke und greift auf beide Mauern über.
  { name: "ecke-rechts", wall: FRONT, thick: THICK, path: [[13.7, 0, 0.3], [13.55, 1.4, 0.42], [13.5, 2.9, 0.62], [13.4, 4.3, 0.8]] },
  { name: "mauer-rechts", wall: RIGHT, thick: 0.2, path: [[0.2, 0, 0.35], [0.7, 1.5, 0.6], [1.6, 3, 0.85], [3.2, 4.2, 0.7], [5.2, 4.5, 0.35]] },
  { name: "pfeiler-seite", wall: PIER_SIDE, thick: 0.14, path: [[0.2, 1.6, 0.12], [0.25, 3.2, 0.24], [0.25, 5, 0.26]] },
  { name: "pfeiler-vorn", wall: PIER_FRONT, thick: 0.12, from: 12.7, path: [[12.88, 2.2, 0.07], [12.84, 3.4, 0.16], [12.84, 4.6, 0.2], [12.8, 5.4, 0.16]] },
  { name: "krone-rechts", wall: FRONT, thick: THICK, path: [[9.5, 4.72, 0.2], [10.3, 4.5, 0.2], [11.2, 4.5, 0.26], [11.95, 4.35, 0.42]] },
  // Links nur über dem offenen Rad und an der Seitenmauer
  { name: "krone-links", wall: FRONT, thick: THICK, path: [[0.05, 4.2, 0.42], [0.9, 4.5, 0.26], [1.9, 4.58, 0.14]] },
  { name: "mauer-links", wall: LEFT, thick: 0.2, path: [[5.6, 0, 0.4], [4.6, 1.5, 0.6], [3.2, 3, 0.75], [1.4, 4.1, 0.6]] },
];

/** Ranke: hängt von einer Kante. `out` zeigt in den Hof, `long` ist ihre Länge. */
export type Tendril = { readonly from: V3; readonly long: number; readonly out: V3 };
const crown = (x: number, long: number, y = TOP): Tendril => ({ from: [x, y, 0.13], long, out: [0, 0, 1] });
/** Unterkante des Bogens an der Stelle x */
export const archAt = (x: number): number => GATE.y + Math.sqrt(GATE.r ** 2 - (x - 7) ** 2);
const arch = (x: number, long: number, z = -0.75): Tendril => ({ from: [x, archAt(x) - 0.01, z], long, out: [0, 0, 1] });
export const TENDRILS: readonly Tendril[] = [
  crown(9.62, 1.3), crown(9.86, 0.75), crown(10.5, 0.55), crown(10.9, 0.95), crown(11.3, 0.6), crown(11.62, 1.5), crown(11.82, 2.1),
  crown(0.35, 1.1), crown(0.8, 0.55), crown(1.3, 0.75), crown(1.75, 0.4), crown(2.5, 0.35),
  crown(4.72, 1.0, HIGH), crown(4.95, 0.55, HIGH), crown(9.05, 0.6, HIGH), crown(9.28, 1.15, HIGH),
  // Im Tor hängen sie an der Kante nach draußen, hinter dem Rad: Das Morgenlicht wirft ihren Schatten in den Lichtfleck.
  arch(8.42, 0.82), arch(8.3, 0.4, -0.6), arch(8.68, 0.46, -0.9), arch(7.95, 0.24, -0.85), arch(5.42, 0.52, -0.9), arch(5.62, 0.2, -0.7),
];

/** Baum hinter der Mauer: Fuß, Bereich, den Äste unterhalb der Krone nicht verlassen, und Höhe, bis zu der man ihn sieht */
export const TREE = { foot: [11.1, 0, -3], from: 9.9, wall: -1.6, top: 8.6 } as const;
