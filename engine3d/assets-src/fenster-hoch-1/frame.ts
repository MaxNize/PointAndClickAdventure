// Laibung, Steinring und Bank. Ansicht von innen: x = 0 Fenstermitte, y = 0 Unterkante der Öffnung, z = 0 Wand, draußen ist −Z.
import type { BufferGeometry } from "three";
import type { V2 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { capsule, R, WINDOW } from "../korridor-huelle/measures.ts";
import { rim } from "../zimmer-huelle/plaster.ts";

const { width: W, depth: DEPTH, height: H, ring: RING } = WINDOW;

/** Laibung mit einem Absatz, nach außen dunkler und unten feucht */
export function reveal(kit: Kit): BufferGeometry {
  const step = kit.place(kit.extrude({ outline: capsule(0.004), holes: [capsule(-0.03).reverse()] }, { depth: 0.004, bevel: 0, rim: 0 }), { at: [0, 0, -0.2] });
  const g = kit.refine(kit.merge(rim(capsule(), [0.002, -0.1, -0.198]), step, rim(capsule(-0.03), [-0.198, -PLANE_BACK, -DEPTH])), 0.14);
  return kit.paint(g, { tone: -0.5, dirt: 0.25, where: ([, y, z]) => Math.min(1, -z * 1.3 + Math.max(0, 0.5 - y)) });
}
const PLANE_BACK = 0.4;

/** Ort auf dem Umriss, `t` 0 bis 1 gegen den Uhrzeigersinn ab dem Scheitel, und die Richtung nach außen */
function around(t: number): { at: V2; out: V2 } {
  const half = Math.PI * R, side = H - 2 * R, s = (((t % 1) + 1) % 1) * (2 * half + 2 * side);
  const on = (cy: number, a: number) => ({ at: [Math.cos(a) * R, cy + Math.sin(a) * R] as V2, out: [Math.cos(a), Math.sin(a)] as V2 });
  if (s < half / 2) return on(H - R, Math.PI / 2 + s / R);
  if (s < half / 2 + side) return { at: [-R, H - R - (s - half / 2)], out: [-1, 0] };
  if (s < 1.5 * half + side) return on(R, Math.PI + (s - half / 2 - side) / R);
  if (s < 1.5 * half + 2 * side) return { at: [R, R + s - 1.5 * half - side], out: [1, 0] };
  return on(H - R, (s - 1.5 * half - 2 * side) / R);
}

/** Werksteine ringsum, jeder ein wenig anders lang, der Schlussstein ragt vor */
export function ring(kit: Kit, seed: string): BufferGeometry[] {
  const random = kit.rng(`ring-${seed}`), count = 26, seam = 0.0012;
  return Array.from({ length: count }, (_, i) => {
    const t0 = (i - 0.5) / count, long = RING * (i ? 0.86 + random() * 0.16 : 1.1), inner: V2[] = [], outer: V2[] = [];
    for (let k = 0; k <= 4; k++) {
      const { at, out } = around(t0 + seam + ((1 / count - 2 * seam) * k) / 4);
      inner.push([at[0] + out[0] * 0.002, at[1] + out[1] * 0.002]);
      outer.push([at[0] + out[0] * long, at[1] + out[1] * long]);
    }
    const g = kit.extrude([...inner.reverse(), ...outer].reverse(), { depth: 0.055 + random() * 0.014 + (i ? 0 : 0.03), bevel: 0.009, segments: 1, rim: 0 });
    return kit.paint(kit.place(g, { at: [0, 0, -0.02] }), { tone: -0.3 + random() * 0.45, wear: 0.15 });
  });
}

/** Steinbank unter dem Fenster. Wo seit Generationen jemand sitzt und wartet, ist die Kante rund und blank. */
export function bench(kit: Kit, seed: string): BufferGeometry[] {
  const seat = (kit.rng(`bank-${seed}`)() - 0.5) * 0.5, sat = (x: number) => Math.max(0, 1 - Math.abs(x - seat) / 0.42);
  const top = kit.deform(kit.refine(kit.bevelBox(W + 0.36, 0.075, 0.34, { bevel: 0.014 }), 0.09), (p) => { if (p.y > 0) p.y -= 0.013 * sat(p.x) ** 1.3 * (p.z > -0.05 ? 1 : 0.4); });
  kit.paint(top, { tone: -0.1, wear: 0.9, where: ([x, , z]) => sat(x) * (z > 0.02 ? 1 : 0.3) });
  const shape: V2[] = [[0, 0], [0.2, 0], [0.2, -0.03], [0.12, -0.06], [0.05, -0.12], [0, -0.13]];
  const knees = [-0.5, 0.5].map((x) => kit.paint(kit.place(kit.extrude(shape, { depth: 0.11, bevel: 0.01, rim: 0, center: true }), { at: [x, -0.075, 0.03], rotate: [0, -90, 0] }), { tone: -0.25 }));
  return [kit.place(top, { at: [0, -0.0375, 0.13] }), ...knees];
}
