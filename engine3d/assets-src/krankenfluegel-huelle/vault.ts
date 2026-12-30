// Gewölbe des Krankenflügels: gekalkte Tonne, darunter Gurtbögen aus Holz auf Steinkonsolen und Zugbalken in den Raum hinein.
import type { BufferGeometry } from "three";
import { edges } from "../kit/doorway.ts";
import { finish, type V2, type V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { FRONT, RIBS, ROOM, VAULT, vaultLine } from "./measures.ts";

const { w: W } = ROOM;
/** Bogenfläche über die ganze Länge des Raums. `inside` zeigt nach unten, sonst nach oben (Haut gegen die Sonne). */
export function barrel(x0: number, x1: number, step: number, { grow = 0, inside = true, steps = 44 } = {}): BufferGeometry {
  const line = vaultLine(steps, grow), n = Math.max(1, Math.ceil((x1 - x0) / step)), points: number[] = [], index: number[] = [], row = line.length;
  for (let i = 0; i <= n; i++) for (const [z, y] of line) points.push(x0 + ((x1 - x0) * i) / n, y, z);
  for (let i = 0; i < n; i++) for (let k = 0; k < row - 1; k++) {
    const a = i * row + k, b = a + row;
    index.push(...(inside ? [a, b, b + 1, a, b + 1, a + 1] : [a, b + 1, b, a, a + 1, b + 1]));
  }
  return finish({ points, index }, { crease: 60 });
}

/** Gurtbogen: Streifen von 18 cm Breite, der dem Gewölbe folgt */
function rib(kit: Kit, x: number, tone: number): BufferGeometry {
  const outer = vaultLine(48, 0.03), inner = vaultLine(48, -0.17).filter(([, y]) => y > VAULT.spring - 0.01);
  const band = kit.extrude([...inner, ...[...outer].reverse()], { depth: 0.18, bevel: 0.012, segments: 1, rim: 0, center: true });
  return edges(kit, kit.paint(kit.uv(kit.place(band, { at: [x, 0, 0], rotate: [0, -90, 0] }), "grain", { along: "z" }), { tone }), 0.6);
}
/** Geschnitzte Konsole unter Bogen und Balken: Wulst, Kehle und Knauf */
function corbel(kit: Kit, x: number): BufferGeometry[] {
  const side: V2[] = [[0, 0], [0.05, 0.02], [0.09, 0.09], [0.1, 0.17], [0.2, 0.24], [0.25, 0.33], [0.25, 0.4], [0, 0.4]];
  const body = kit.place(kit.extrude(side, { depth: 0.24, bevel: 0.012, segments: 1, rim: 0, center: true }), { at: [x, VAULT.spring - 0.52, -0.01], rotate: [0, -90, 0] });
  const slab = kit.place(kit.bevelBox(0.32, 0.06, 0.34, { bevel: 0.01, segments: 1, rim: 0 }), { at: [x, VAULT.spring - 0.1, 0.15] });
  return [body, slab].map((g) => kit.paint(g, { tone: -0.1, dirt: 0.75, wear: 0.2 }));
}

export function frame(kit: Kit): { wood: BufferGeometry[]; stone: BufferGeometry[] } {
  const wood: BufferGeometry[] = [], stone: BufferGeometry[] = [], beam = (size: V3, at: V3, tone: number) => kit.place(kit.board(...size, { bevel: 0.014, rim: 0, tone }), { at });
  for (const [i, x] of RIBS.entries()) {
    wood.push(rib(kit, x, -0.2 + (i % 2) * 0.12));
    if (i > 0) wood.push(beam([0.19, 0.21, FRONT], [x, VAULT.spring + 0.04, FRONT / 2], -0.3 + (i % 3) * 0.12));
    stone.push(...corbel(kit, x));
    // Hängesäule von der Bogenmitte auf den Balken
    if (i > 0) wood.push(beam([0.13, VAULT.rise - 0.24, 0.13], [x, VAULT.spring + 0.14 + (VAULT.rise - 0.24) / 2, FRONT / 2], -0.2));
  }
  // Rähm: schmale Leiste am Fuß des Gewölbes
  wood.push(beam([W + 0.3, 0.09, 0.07], [W / 2, VAULT.spring - 0.01, 0.025], -0.15));
  return { wood, stone };
}
