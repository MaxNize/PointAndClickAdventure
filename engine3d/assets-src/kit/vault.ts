// Ziegelgewölbe unter Kalk: Tonne oder Kreuzgewölbe über einem Rechteck, dazu Gurtbogen und Halbpfeiler. Raumfest wie base.json: Ursprung ist
// die Ecke hinten links, x nach rechts, z zur Kamera. Alle Flächen zeigen nach innen.
import type { BufferGeometry } from "three";
import { finish, type V2 } from "./solid.ts";
import type { Kit } from "./types.ts";
import { KALK } from "./kalk.ts";

/** Kämpfer in der Höhe `spring`, Scheitel `rise` darüber. Die Tonne läuft entlang z, mit `cross` läuft eine zweite quer dazu. */
export type Vault = { w: number; d: number; spring: number; rise: number; cross?: boolean };
const over = (t: number): number => Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2));
/** Unterkante des Gewölbes über der Stelle x/z */
export const ceilingAt = ({ w, d, spring, rise, cross }: Vault, x: number, z: number): number => spring + rise * Math.max(over(x / w), cross ? over(z / d) : 0);
/** Bogen von links nach rechts als Punkte [x, y], `grow` rückt ihn nach außen */
export const archLine = ({ w, spring, rise }: Vault, steps: number, grow = 0): V2[] => Array.from({ length: steps + 1 }, (_, i) => { const a = Math.PI * (1 - i / steps); return [w / 2 + Math.cos(a) * (w / 2 + grow), spring + Math.sin(a) * (rise + grow)]; });

const spread = (i: number, of: number, long: number): number => (long / 2) * (1 - Math.cos((Math.PI * i) / of));
/** Dreiecke eines Netzes aus `across` mal `rows` Feldern. `turned` sagt, in welchen Feldern die Diagonale andersherum liegt. */
function net(across: number, rows: number, turned: (i: number, k: number) => boolean): number[] {
  const index: number[] = [], n = across + 1;
  for (let k = 0; k < rows; k++) for (let i = 0; i < across; i++) {
    const a = k * n + i, b = a + n;
    index.push(...(turned(i, k) ? [a, a + 1, b, a + 1, b + 1, b] : [a, a + 1, b + 1, a, b + 1, b]));
  }
  return index;
}
/** Gewölbefläche. Beim Kreuzgewölbe liegen die Grate auf Kanten des Netzes. `lap` lässt die Tonne über die Stirnwände hinauslaufen. */
export function vault(v: Vault, { across = 44, along = 24, lap = 0 } = {}): BufferGeometry {
  const { w, d, cross } = v, rows = cross ? across : along, points: number[] = [], uv: number[] = [], index = net(across, rows, (i, k) => !!cross && i < across / 2 !== k < rows / 2);
  for (let k = 0; k <= rows; k++) for (let i = 0; i <= across; i++) {
    const x = spread(i, across, w), z = cross ? spread(k, rows, d) : -lap + ((d + 2 * lap) * k) / rows;
    points.push(x, ceilingAt(v, x, z), z);
  }
  for (const i of index) uv.push(points[i * 3 + 2]!, points[i * 3]! + points[i * 3 + 1]!);
  const g = finish({ points, index, uv }, { crease: 34 });
  Object.assign(g.userData, { uv: "wall", painted: true });
  return g;
}

/** Gurtbogen aus einer Lage hochkant stehender Ziegel unter dem Gewölbe, `z` ist seine Mitte. Der Kalk sitzt nur noch in den Fugen. */
export function archRing(kit: Kit, v: Vault, z: number, { deep = 0.24, high = 0.19, seed = "gurt" } = {}): BufferGeometry[] {
  const random = kit.rng(seed), line = archLine(v, 400, -high / 2 + 0.03), out: BufferGeometry[] = [], step = 0.081;
  let run = 0, next = step / 2;
  for (let i = 1; i < line.length; i++) {
    const [ax, ay] = line[i - 1]!, [bx, by] = line[i]!;
    run += Math.hypot(bx - ax, by - ay);
    if (run < next) continue;
    next += step;
    const brick = kit.place(kit.bevelBox(step - 0.008, high, deep - 0.012 + random() * 0.012, { bevel: 0.007, segments: 1, rim: 0 }), { at: [bx, by + (random() - 0.5) * 0.008, z], rotate: [0, 0, (Math.atan2(by - ay, bx - ax) * 180) / Math.PI] });
    out.push(kit.paint(brick, { tone: KALK.arch.tone + (random() - 0.5) * 0.4, dirt: KALK.arch.dirt, wear: 0.15 }));
  }
  return out;
}
/** Halbpfeiler aus Quadern unter einem Gurtbogen, an der Wand x = 0 oder x = w */
export function pier(kit: Kit, v: Vault, side: "left" | "right", z: number, { out = 0.2, deep = 0.34, blocks = 5 } = {}): BufferGeometry[] {
  const random = kit.rng(`pfeiler-${side}`), h = (v.spring - 0.1) / blocks, x = side === "left" ? 0 : v.w, s = side === "left" ? 1 : -1;
  const stone = (wide: number, high: number, long: number, y: number, tone: number) => kit.paint(kit.place(kit.bevelBox(wide * 2, high, long, { bevel: 0.012, segments: 1, rim: 0 }), { at: [x, y, z] }), { tone, dirt: 0.08, wear: 0.05 });
  return [...Array.from({ length: blocks }, (_, i) => stone(out + (i ? 0 : 0.03), h - 0.007, deep + (i ? (random() - 0.5) * 0.012 : 0.05), h * (i + 0.5), -0.5 + random() * 0.35 - (i ? 0 : 0.25))), kit.place(stone(out + 0.05, 0.1, deep + 0.08, v.spring - 0.05, -0.3), { at: [s * 0.001, 0, 0] })];
}
