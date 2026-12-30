// Linde hinter der Mauer, rechts vom Tor: Ihre Krone steht dunkel vor dem Himmel und greift mit den unteren Ästen über die Mauerkrone.
import { type BufferGeometry, Vector3 } from "three";
import type { Kit } from "../kit/index.ts";
import { PIER } from "../tore-huelle/plan.ts";
import { bark, grow, type Skeleton, trunkAt } from "../kit/tree.ts";
import { DEEP, Greens, LEAF, LIT, mix, RIM, SHADE } from "./leaf.ts";
import { TREE } from "./plan.ts";

/** Unter der Krone bleibt alles hinter der Mauer, und nichts wächst ins Rund des Tors. */
function keep(p: Vector3): Vector3 {
  if (p.y < 5) { p.z = Math.min(TREE.wall, p.z); p.x = Math.max(TREE.from, p.x); }
  p.z = Math.min(Math.abs(p.x - PIER.x) < 1 && p.y < 6.2 ? TREE.wall : 0.9, Math.max(-5.5, p.z));
  return p;
}
export function skeleton(kit: Kit): Skeleton {
  const trunk = grow(kit, { foot: [...TREE.foot], dir: [0.03, 1, 0.02], length: 6.6, radius: 0.2, depth: 3, seed: "linde", keep });
  const arm = (y: number, dir: [number, number, number], length: number, seed: string) => grow(kit, { foot: trunkAt(trunk, y), dir, length, radius: 0.1, depth: 2, seed, keep });
  const all = [trunk, arm(4.6, [-0.75, 0.5, 0.75], 2.7, "ast-links"), arm(4.9, [0.5, 0.45, 0.95], 2.6, "ast-vorn"), arm(5.3, [1, 0.5, 0.2], 2.6, "ast-rechts")];
  // Höher als `TREE.top` zeigt keine Kamera den Baum.
  return { limbs: all.flatMap((s) => s.limbs).filter((l) => l.points[0]![1] < TREE.top), tips: all.flatMap((s) => s.tips).filter((t) => t.at[1] < TREE.top) };
}
const MIDDLE = new Vector3(11.1, 6.2, -2.6);

export function foliage(kit: Kit, frame: Skeleton): BufferGeometry {
  const random = kit.rng("lindenlaub"), out = new Greens(0.15);
  for (const { at } of frame.tips) for (let i = 0; i < 7; i++) {
    const off = () => (random() - 0.5) * 0.6, p = new Vector3(at[0] + off(), at[1] + off() * 0.8, at[2] + off()), own = random();
    // Weder durch die Mauer noch vor den Pfeiler: Dort hängt das Seil des Gewichts.
    if (p.z > -1.5 && p.y < (Math.abs(p.x - PIER.x) < 0.9 ? 6 : 4.72)) continue;
    // Außen und oben scheint der Himmel durch das Laub, innen ist die Krone fast schwarz.
    const outer = Math.min(1, p.distanceTo(MIDDLE) / 2.3), lit = Math.min(1, Math.max(0, 0.02 + 0.6 * outer ** 2.5 + 0.1 * (p.y - 6))) * (0.55 + 0.45 * own), face = mix(mix(DEEP, SHADE, lit * 1.7), mix(LEAF, LIT, own), lit * 0.7);
    const along = new Vector3((random() - 0.5) * 1.8, -0.75 - 0.4 * random(), (random() - 0.5) * 0.7), up = new Vector3((random() - 0.5) * 1.1, 0.3 * random() - 0.15, 1);
    // Man sieht sie nur vom Hof aus, deshalb fehlen die Rückseiten.
    out.leaf({ at: p, along, out: up, size: 0.13 + 0.08 * own, shape: "linde", tones: [mix(face, DEEP, 0.4), face, mix(face, RIM, 0.6 * outer ** 2 * random() ** 1.8)] });
  }
  return out.done();
}
export const wood = (kit: Kit, frame: Skeleton): BufferGeometry => kit.paintColor(bark(kit, frame), "#241f18", { occlusion: 0.2 });
