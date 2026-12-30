// Fenster: Jedes ist eine Nische im geschlossenen Körper. In wenigen brennt schon Licht, dort sitzt eine Scheibe in der Nische.
import type { BufferGeometry } from "three";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

/** Mitte auf der Wandfläche, Breite, Höhe. `turn`: Richtung der Wand in Grad, 0 zeigt nach vorn */
export type Opening = { x: number; y: number; z: number; w: number; h: number; turn?: number };
const DEEP = 0.045;

export const niche = (kit: Kit, { x, y, z, w, h, turn = 0 }: Opening): BufferGeometry => kit.place(kit.bevelBox(w, h, DEEP * 2, { bevel: 0 }), { at: [x, y, z], rotate: [0, turn, 0] });
/** Leuchtende Scheibe, halb so tief in der Nische, rundum mit Abstand zum Mauerwerk */
export function pane(kit: Kit, { x, y, z, w, h, turn = 0 }: Opening): BufferGeometry {
  const a = (turn * Math.PI) / 180, back = DEEP * 0.55, at: V3 = [x - Math.sin(a) * back, y, z - Math.cos(a) * back];
  return kit.place(kit.bevelBox(w - 0.012, h - 0.012, 0.01, { bevel: 0 }), { at, rotate: [0, turn, 0] });
}
/** Fensterreihen auf der Vorderseite, soweit sie über den Kraterrand ragen. Manche Achsen bleiben leer. */
export function rowsOf(roll: () => number, w: number, z: number, top: number): Opening[] {
  const across = Math.max(1, Math.floor((w - 0.1) / 0.24)), up = Math.max(1, Math.floor((top - 0.05) / 0.36)), out: Opening[] = [];
  for (let i = 0; i < across; i++) for (let j = 0; j < up; j++) if (roll() > 0.24) out.push({ x: ((i + 0.5) / across - 0.5) * (w - 0.08), y: top - 0.17 - j * 0.36, z, w: 0.095, h: 0.15 });
  return out;
}
