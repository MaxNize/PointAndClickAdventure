// Maße des Kellerflügels in Metern, raumlokal wie base.json: x nach rechts, z zur Kamera, Rückwand bei z = 0. Hülle, Blenden und Tests
// rechnen mit denselben Zahlen.
import type { V2, V3 } from "../kit/solid.ts";
import { ceilingAt, type Vault } from "../kit/vault.ts";

export const ROOM = { w: 9, d: 8 } as const;
/** Boden und Seitenwände laufen über den Grundriss hinaus bis zur Vorderwand. Von außen ist sie durchsichtig, dort steht die Kamera. */
export const FRONT = 8.8;
/** So weit stecken Wände im Boden und laufen über die Ecken hinaus, damit kein Licht durch Fugen fällt */
export const SUNK = 0.08, LAP = 0.2;
/** Kreuzgewölbe über dem ganzen Raum, vor z = 8 läuft es als Tonne weiter */
export const VAULT: Vault = { w: ROOM.w, d: ROOM.d, spring: 1.9, rise: 1.5, cross: true };
/** Rille ringsum und in alle Bögen hinein: Unterkante, Oberkante, Tiefe */
export const GROOVE = { lo: 1.03, hi: 1.07, deep: 0.018 } as const;

/** Öffnung mit Rundbogen: halbe Breite und Kämpfer */
export type Opening = { half: number; spring: number };
export const ARCH: Opening = { half: 0.65, spring: 1.75 };
export const STAIR: Opening = { half: 0.6, spring: 1.6 };
/** Mitten der drei Mündungen in x, Tiefe der Tunnel, und so weit liegt ihr Grund unter dem Boden: Ein Gang führt Stufen hinab */
export const MOUTHS = { x: [1.5, 4.5, 7.5], deep: 2.6, pit: 0.95 } as const;
/** Zwei gleiche Bögen in den Seitenwänden: Mitte in z und Tiefe. Links steht die Tür darin, rechts ist die Nische. */
export const RECESS = { z: 4.5, deep: 1 } as const;
/** Treppe in der linken Wand: Mitte in z, Tiefe, Vorderkante der untersten Stufe in x, Stufenmaß */
export const STEPS = { z: 7.35, deep: 1.5, from: 0.28, rise: 0.17, run: 0.28 } as const;
/** So tief reichen die Steine der Bögen in die Wand, dahinter beginnt der etwas weitere Tunnel */
export const JAMB = 0.25, WIDER = 0.03;
/** Blende im Bogen: So weit liegt sie hinter der Wandfläche */
export const BLEND = 0.04;
/** Mondschacht: Mitte, Maße der Öffnung, Oberkante. Der Deckel sitzt ein Stück über der Decke. */
export const SHAFT = { x: 7.4, z: 4.5, w: 0.9, d: 1.1, top: 4.35, lid: 3.62 } as const;
/** Mitten der Halbpfeiler in der Rückwand, Breite und Vorsprung */
export const PILLAR = { x: [3, 6], w: 0.42, out: 0.1 } as const;

export type Side = "back" | "left" | "right" | "front";
/** Von der Ansicht einer Wand (x nach rechts, Blick von innen) in den Raum */
export const STAND: Record<Side, { at: V3; rotate: V3 }> = {
  back: { at: [0, 0, 0], rotate: [0, 0, 0] }, right: { at: [ROOM.w, 0, 0], rotate: [0, -90, 0] },
  left: { at: [0, 0, FRONT], rotate: [0, 90, 0] }, front: { at: [ROOM.w, 0, FRONT], rotate: [0, 180, 0] },
};
export const lengthOf = (side: Side): number => (side === "left" || side === "right" ? FRONT : ROOM.w);
export type Hole = Opening & { at: number; deep: number };
/** Öffnungen je Wand, `at` in der Ansicht der Wand von links nach rechts */
export const HOLES: Record<Side, readonly Hole[]> = {
  back: MOUTHS.x.map((at) => ({ ...ARCH, at, deep: MOUTHS.deep })), right: [{ ...ARCH, at: RECESS.z, deep: RECESS.deep }],
  left: [{ ...STAIR, at: FRONT - STEPS.z, deep: STEPS.deep }, { ...ARCH, at: FRONT - RECESS.z, deep: RECESS.deep }], front: [],
};
/** Unterkante des Gewölbes über einer Wand, in ihrer Ansicht */
export function topOf(side: Side, u: number): number {
  const inside = (v: number, most: number) => Math.max(0, Math.min(most, v));
  if (side === "left") return ceilingAt(VAULT, 0, inside(FRONT - u, ROOM.d));
  return side === "right" ? ceilingAt(VAULT, 0, inside(u, ROOM.d)) : ceilingAt(VAULT, inside(u, ROOM.w), 0);
}
/** Rundbogen von links nach rechts, ohne die senkrechten Seiten */
export const archOver = ({ half, spring }: Opening, grow = 0, steps = 20): V2[] => Array.from({ length: steps + 1 }, (_, i): V2 => { const a = Math.PI * (1 - i / steps); return [Math.cos(a) * (half + grow), spring + Math.sin(a) * (half + grow)]; });
/** Umriss einer Öffnung gegen den Uhrzeigersinn, Ursprung Mitte unten */
export const outlineOf = (o: Opening, grow = 0, bottom = 0): V2[] => [[-o.half - grow, bottom], [o.half + grow, bottom], ...archOver(o, grow).reverse()];
