// Was man durch die Stäbe sieht: gemalte Flächen ohne Raumlicht, denn der Nachbarraum steht hinter der Tür noch nicht. Von der Bibliothek
// aus fast nichts: die Ahnung zweier Regale, sie hängt am Flügel und schwingt mit auf. Vom Magazin aus der Schein vom Pult: Er steht fest
// in der Öffnung. Am Flügel sähe man ihn beim Öffnen von der Bibliothek aus, und das Gitter wirkte wie ein helles Brett.
import type { BufferGeometry } from "three";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { plate } from "../werkstatt-huelle/timber.ts";

const clamp = (t: number) => Math.min(1, Math.max(0, t));
const smooth = (a: number, b: number, t: number) => { const u = clamp((t - a) / (b - a)); return u * u * (3 - 2 * u); };
/** In die Tiefe laufende Regalwand: Kante bei `edge`, dahinter wird sie dunkler. 0 bis 1 */
const wallOf = (d: number) => smooth(0, 0.012, d) * Math.exp(-d * 9);

function dark([x, y]: V3): number {
  const near = wallOf(-0.24 - x) + 0.7 * wallOf(x - 0.29), board = 0.55 + 0.45 * smooth(0.35, 0.5, Math.abs((((y - 0.1) / 0.4) % 1) - 0.5)), top = 1 - smooth(1.85, 2.0, y);
  const floor = 0.8 * (1 - smooth(0, 0.42, y)) * Math.exp(-(((x - 0.02) / 0.26) ** 2));
  return clamp(near * board * top * 0.75 + floor * 0.55);
}
function glow([x, y]: V3): number {
  const pult = Math.exp(-(((x + 0.12) / 0.3) ** 2 + ((y - 1.02) / 0.34) ** 2)), haze = Math.exp(-(((x + 0.1) / 0.6) ** 2 + ((y - 1.3) / 1.0) ** 2));
  return clamp(0.34 * haze + 0.42 * pult);
}
/** `ahead` zeigt nach vorn (+Z), `back` nach hinten, von der anderen Seite sind sie unsichtbar. Mitte unten im Ursprung. */
export function views(kit: Kit, half: number, high: number): { ahead: BufferGeometry; back: BufferGeometry } {
  const face = (shade: string, light: string, where: (p: V3) => number, turn: number) => { const g = kit.place(kit.paintColor(kit.paintColor(kit.place(kit.refine(plate(kit, half * 2, high), 0.04), { at: [0, high / 2, 0] }), shade), light, { where }), { rotate: [0, turn, 0] }); g.userData.painted = true; return g; };
  return { ahead: face("#06060d", "#242b4d", dark, 0), back: face("#121429", "#dbdef2", glow, 180) };
}
