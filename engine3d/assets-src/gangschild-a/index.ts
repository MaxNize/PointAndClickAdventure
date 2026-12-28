// Schild über Gang A: Links unten ist es verrußt, als hätte jemand eine Kerze zu nah darunter gehalten.
import type { V2 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { SIGN, signOf } from "./sign.ts";

/** 1 in der Ecke links unten, 0 ab rund 30 cm. Der Rauch zieht nach oben. */
const soot = (x: number, y: number, ragged: number): number => Math.max(0, Math.min(1, 1.8 - Math.hypot((x + 0.29) / 0.16, (y + 0.18) / 0.22) - ragged * 0.55));

/** Dichter Ruß in der Ecke: liegt über Farbe und Linie, nach oben in Zungen ausgezogen */
function smoke(kit: Kit) {
  const n = 34, line = Array.from({ length: n + 1 }, (_, i): V2 => { const a = (i / n) * (Math.PI / 2), r = 0.13 + 0.13 * Math.sin(a) ** 2 * kit.noise(a * 9, 2, 6) + 0.05 * (kit.noise(a * 26, 1, 6) - 0.5); return [-SIGN.w / 2 + 0.004 + Math.cos(a) * r, -SIGN.h / 2 + 0.002 + Math.sin(a) * r]; });
  const g = kit.paint(kit.place(kit.extrude([[-SIGN.w / 2 + 0.004, -SIGN.h / 2 + 0.002], ...line], { depth: 0.0006, bevel: 0, rim: 0 }), { at: [0, 0, SIGN.front + 0.0017] }), { tone: -1, dirt: 0.2 });
  g.userData.painted = true;
  return g;
}

export default signOf("a", {
  paint(kit, g) {
    kit.paint(g, { tone: -1, dirt: 0.9, where: ([x, y]) => soot(x, y, kit.noise(x * 26, y * 13, 3)) });
  },
  things: (kit) => ({ tafel: [smoke(kit)] }),
});
