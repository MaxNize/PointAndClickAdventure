// Ein Streifen, aus dem Heft gerissen: oben und unten mit den Fingern an einer Kante entlang, an den Enden schief ab. Darauf steht ein Satz, den
// Vita gehört hat. Er liegt flach auf y = 0, Ursprung in seiner Mitte.
import type { BufferGeometry } from "three";
import { finer } from "../kit/finer.ts";
import { paper, pen } from "../kit/paper.ts";
import type { Placement } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { COLUMN, HAND, MARGIN, type Strip, TORN } from "./measures.ts";

const HIGH = COLUMN.empty - 0.0007, FOOT = 0.0046, LINE = 0.0084;
export const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };

export function strip(kit: Kit, id: string, { words, wide }: Strip) {
  const random = kit.rng(`lauschstreifen-${id}`), [lean, tip, left, right, roll] = Array.from({ length: 5 }, () => random() * 2 - 1) as [number, number, number, number, number];
  /** Ein Ende hebt sich ein wenig, nie sinkt es unter die Unterlage. Quer läuft eine flache Welle, das Blatt war gefaltet. */
  const curl = (x: number, y: number) => 0.0016 * Math.max(0, (x / wide) * Math.sign(roll) + 0.1) ** 2 * (0.7 + 0.6 * Math.abs(y / HIGH - 0.5)) * 2.4 + 0.0003 * Math.max(0, Math.sin(x * 95 + tip * 9));
  const { page, lay } = paper(kit, { wide, high: HIGH, seed: `lauschstreifen-${id}`, tone: 1 - 0.1 * random(), worn: 0.12, step: 0.0013, curl, torn: { left: TORN, right: TORN, top: 0.0013, bottom: 0.0013 } });
  // Ein Riss läuft nie gerade: Jede Kante hat ihren eigenen Bogen, jedes Ende seine eigene Schräge, alles nach innen.
  const shape = kit.deform(page, (p) => {
    const u = (p.x / wide) * 2, v = (p.y / HIGH) * 2 - 1;
    p.y -= Math.max(0, v) * 0.0008 * (1 + Math.sin(u * 2.6 + lean * 5)) * 0.5 + Math.min(0, v) * 0.0008 * (1 + Math.sin(u * 3.1 + tip * 5)) * 0.5;
    p.x -= Math.sign(u) * Math.max(0, Math.abs(u) - 0.9) * 10 * 0.0021 * (1 + (u < 0 ? left : right) * v) * 0.5;
  });
  // Frisch gerissen ist die Kante heller als das Papier.
  kit.paint(shape, { tone: 1, dirt: 0, where: ([x, y]) => 0.75 * Math.max(0, 1 - Math.min(wide / 2 - Math.abs(x), y, HIGH - y) / 0.0021) });
  const { size, ...hand } = HAND, ink = lay([pen(kit, words, [-wide / 2 + MARGIN + 0.0006, FOOT + LINE * (words.length - 1)], { size, seed: `lauschstreifen-${id}`, hand: 0.055, line: LINE, wide: 0.00034, ...hand })]);
  const flat: Placement = { rotate: [-90, 0, 0], at: [0, 0, HIGH / 2] };
  return kit.part(`streifen-${id}`, finer(kit, `papier-${id}`, 6, kit.mesh(own(kit.place(shape, flat)), "papier")), kit.mesh(own(kit.place(ink, flat)), "tafel", { castShadow: false }));
}
