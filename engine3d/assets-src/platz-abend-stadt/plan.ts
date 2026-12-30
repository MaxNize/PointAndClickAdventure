// Lageplan der Stadt am Horizont, raumlokal in Metern: x nach rechts, z 0 an der Kante der Felsbank, die Stadt liegt jenseits des Kraters.
// Der Maßstab ist verkürzt: Ein Haus ist rund 1 m breit und steht 48 m vor der Kamera, weil sie nur 60 m weit sieht.
import type { V2 } from "../kit/solid.ts";

/** Unterkante aller Häuser. Der Kraterrand davor verdeckt sie, sein Kamm darf bis 1,5 m unter Null liegen. */
export const FOOT = -2.5;
export const TOWN = { from: -32, to: 3, near: -31.6, far: -38.9, tall: 6 } as const;
/** Grenzen der vier Viertel von links nach rechts. Ein Haus gehört dorthin, wo seine Mitte steht. */
export const QUARTERS: readonly V2[] = [[-32, -21.9], [-21.9, -11.7], [-11.7, -5.1], [-5.1, 3]];
/**
 * Hier stehen in den ruhigen Ansichten Köpfe vor der Stadt: Assentior bei der Ankunft, in der Totale, in der Wahl und in seiner eigenen
 * Ansicht, dann Vita bei der Ankunft und in der Totale. Dort ragt kein Turm auf. `chin` ist Assentiors Kinn, auf die Stadt übertragen.
 */
export const HEADS = [0.05, -5.6, -11.3, -20.8, -9.35, -15.9] as const, HEAD = { half: 1.1, chin: 2.7 } as const;

/** Rechtecke der großen Bauten: Mitte x und z, halbe Breite, halbe Tiefe */
export const SITES = {
  aqueduct: [-29.7, -32.3, 2.3, 0.35], clock: [-25.2, -34, 0.75, 0.75], hall: [-2.8, -33.9, 1.5, 1.5],
  belfry: [-7.5, -33.1, 0.5, 0.5], baths: [-13.6, -32.7, 1.05, 1.05], gate: [2.1, -32.4, 0.9, 0.5],
} as const satisfies Record<string, readonly [number, number, number, number]>;

export type Lot = { x: number; z: number; w: number; d: number; eave: number; rise: number; /** Drehung um die Hochachse, Grad */ turn: number; row: number };

const bump = (x: number, mid: number, wide: number) => Math.exp(-(((x - mid) / wide) ** 2));
/** Höhe der Dächer: zwei Hügel, an beiden Enden läuft die Stadt flach aus */
export const skyline = (x: number): number => 0.42 + 0.75 * bump(x, -4.5, 4.5) + 0.7 * bump(x, -16, 6) + 0.2 * bump(x, -24.5, 2.5);

const ROWS = [-32.25, -33.6, -34.95, -36.25, -37.5] as const;
const blocked = (x: number, z: number, w: number, d: number): boolean => Object.values(SITES).some(([sx, sz, sw, sd]) => Math.abs(x - sx) < sw + w / 2 + 0.06 && Math.abs(z - sz) < sd + d / 2 + 0.06);

/** Häuserreihen von vorn nach hinten. Hinten ist der Hang höher, zwischen zwei Häusern bleibt immer eine Gasse. */
export function lots(roll: () => number): Lot[] {
  return ROWS.flatMap((z, row) => {
    const out: Lot[] = [], inset = row * 0.35;
    for (let x = TOWN.from + inset + roll() * 0.5; x < TOWN.to - inset - 0.7; ) {
      const w = 0.72 + 0.62 * roll() ** 1.4, d = 0.8 + 0.14 * roll(), turn = (roll() - 0.5) * 9, wide = w + 0.26, at = x + wide / 2, gap = roll() < 0.12 ? 0.35 * roll() : 0.03;
      const end = Math.min(1, 0.45 + 0.22 * Math.min(at - TOWN.from, TOWN.to - at)), eave = Math.max(0.3, skyline(at) * end * (0.5 + 0.155 * row) + 0.2 + (roll() - 0.5) * 0.34);
      x += wide + gap;
      if (at + wide / 2 < TOWN.to && !blocked(at, z, wide, d + 0.24)) out.push({ x: at, z, w, d, eave, rise: 0.26 + 0.3 * roll() * end, turn, row });
    }
    return out;
  });
}
/**
 * Der Hang hinter den Häusern, je Viertel ein Stück. Er schließt die Gassen, durch die man sonst unter dem Horizont den Himmel sähe, und läuft
 * links und rechts flach aus. Punkte von links nach rechts, die Stücke stoßen mit einer Fuge aneinander.
 */
export function slope(index: number): V2[] {
  const [from, to] = QUARTERS[index]!, a = index ? from + 0.01 : TOWN.from - 4, b = index === QUARTERS.length - 1 ? TOWN.to + 3 : to - 0.01, n = 16;
  return Array.from({ length: n + 1 }, (_, i): V2 => { const x = a + ((b - a) * i) / n, end = Math.min(1, (x - TOWN.from + 4) / 6, (TOWN.to + 3 - x) / 5); return [x, -0.75 + end * (1.05 + 0.62 * skyline(x) + 0.07 * Math.sin(x * 2.1) + 0.05 * Math.sin(x * 5.3))]; });
}
export const quarterOf = (x: number): number => Math.max(0, QUARTERS.findIndex(([, to]) => x < to));
