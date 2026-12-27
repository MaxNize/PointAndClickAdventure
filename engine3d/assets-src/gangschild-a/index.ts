// Schild über Gang A: Links unten ist es verrußt, als hätte jemand eine Kerze zu nah darunter gehalten.
import { signOf } from "./sign.ts";

/** 1 in der Ecke links unten, 0 ab rund 30 cm. Der Rauch zieht nach oben. */
const soot = (x: number, y: number, ragged: number): number => Math.max(0, Math.min(1, 1.8 - Math.hypot((x + 0.29) / 0.16, (y + 0.18) / 0.22) - ragged * 0.55));

export default signOf("a", {
  paint(kit, g) {
    kit.paint(g, { tone: -1, dirt: 0.9, where: ([x, y]) => soot(x, y, kit.noise(x * 26, y * 13, 3)) });
  },
});
