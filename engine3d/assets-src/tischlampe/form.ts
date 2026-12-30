// Die Öllampe in Einzelteilen: Eisenfuß, Messingtank, Brenner, Glaszylinder und gefalteter Schirm. Daraus entstehen die Lampe zwischen den
// Betten (index.ts) sowie die zerbrochene und die goldene aus Kapitel 2. Ursprung: Mitte der Standfläche.
import type { BufferGeometry } from "three";
import { finish, type V2, type V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { smoothOutline } from "../nachttisch/kleinteile.ts";

export const SHADE = { low: 0.152, high: 0.274, wide: 0.1, narrow: 0.054, folds: 18 } as const;
const FOOT: V2[] = [[0, 0], [0.061, 0], [0.064, 0.003], [0.063, 0.008], ...smoothOutline([[0.05, 0.013], [0.046, 0.018], [0.03, 0.022], [0.0155, 0.031], [0.0125, 0.042], [0.0145, 0.05]], 13), [0, 0.05]];
const TANK: V2[] = [[0, 0.049], [0.016, 0.049], [0.022, 0.053], ...smoothOutline([[0.019, 0.057], [0.036, 0.063], [0.0465, 0.074], [0.048, 0.081]], 7), [0.0495, 0.083], [0.0495, 0.087], ...smoothOutline([[0.048, 0.089], [0.043, 0.099], [0.028, 0.107], [0.018, 0.111]], 6), [0, 0.111]];
/** Zylinder von unten außen über den Rand nach innen zurück */
export const CHIMNEY: V2[] = [[0.0205, 0.138], [0.0215, 0.146], [0.03, 0.164], [0.031, 0.174], [0.0225, 0.2], [0.0185, 0.23], [0.0175, 0.318], [0.0195, 0.324], [0.018, 0.324], [0.0163, 0.318], [0.0172, 0.23], [0.0212, 0.2], [0.0297, 0.174], [0.0287, 0.164], [0.02, 0.146], [0.019, 0.138]];

export const foot = (kit: Kit): BufferGeometry => kit.lathe(FOOT, { segments: 64 });
export const tank = (kit: Kit): BufferGeometry => kit.lathe(TANK, { segments: 64 });
export const chimney = (kit: Kit): BufferGeometry => kit.lathe(CHIMNEY, { segments: 24 });

/** Radius des Schirms an einem Knick: Jede Falte springt vor und zurück, unten mehr als oben */
const edge = (k: number, t: number): number => (SHADE.wide + (SHADE.narrow - SHADE.wide) * t) * (k % 2 ? 0.925 : 1);

/** Gefalteter Schirm als offener Kegel. `inside` dreht ihn nach innen und rückt ihn etwas ein: Die Innenseite leuchtet mit der Flamme. */
export function shade(inside: boolean): BufferGeometry {
  const n = SHADE.folds * 2, rows = 4, points: number[] = [], index: number[] = [], shrink = inside ? 0.0025 : 0;
  for (let j = 0; j <= rows; j++) for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2, t = j / rows, r = edge(k, t) - shrink;
    points.push(Math.sin(a) * r, SHADE.low + (SHADE.high - SHADE.low) * t, Math.cos(a) * r);
  }
  for (let j = 0; j < rows; j++) for (let k = 0; k < n; k++) {
    const a = j * n + k, b = j * n + ((k + 1) % n);
    index.push(...(inside ? [a, b + n, b, a, a + n, b + n] : [a, b, b + n, a, b + n, a + n]));
  }
  return finish({ points, index }, { crease: 12 });
}

/** Einfassung des Schirms: dünner Draht, der den Falten folgt */
export const wire = (kit: Kit, t: number): BufferGeometry =>
  kit.tube(Array.from({ length: SHADE.folds * 2 }, (_, k): V3 => {
    const a = (k / (SHADE.folds * 2)) * Math.PI * 2, r = edge(k, t) + 0.0004;
    return [Math.sin(a) * r, SHADE.low + (SHADE.high - SHADE.low) * t, Math.cos(a) * r];
  }), 0.0018, { closed: true, radial: 5, bend: 0 });

/** Brenner mit durchbrochenem Korb und Rändelrad für den Docht */
export function neck(kit: Kit): BufferGeometry[] {
  const collar = kit.lathe([[0, 0.108], [0.021, 0.108], [0.024, 0.113], [0.02, 0.119], [0.025, 0.126], [0.025, 0.131], [0.008, 0.139], [0, 0.139]], { segments: 24 });
  const teeth = Array.from({ length: 12 }, () => kit.place(kit.bevelBox(0.0035, 0.017, 0.0014, { bevel: 0, rim: 0 }), { at: [0, 0, 0.026], rotate: [8, 0, 0] })).map((g, i) => kit.place(g, { at: [0, 0.139, 0], rotate: [0, i * 30, 0] }));
  const stem = kit.tube([[0.018, 0.121, 0.012], [0.052, 0.121, 0.034]], 0.0022, { radial: 6 });
  const wheel = kit.place(kit.lathe([[0, 0], [0.0105, 0], [0.012, 0.002], [0.012, 0.005], [0.0105, 0.007], [0, 0.007]], { segments: 16 }), { at: [0.052, 0.121, 0.034], up: [0.84, 0, 0.54] });
  return [collar, ...teeth, stem, wheel];
}
/** Drei Arme, die den Schirm tragen */
export const arms = (kit: Kit): BufferGeometry[] => [40, 160, 280].map((deg) => {
  const a = (deg * Math.PI) / 180, at = (r: number, y: number): V3 => [Math.sin(a) * r, y, Math.cos(a) * r];
  return kit.tube([at(0.022, 0.124), at(0.05, 0.13), at(0.078, 0.152), at(0.091, SHADE.low + 0.002)], 0.0017, { radial: 5 });
});
