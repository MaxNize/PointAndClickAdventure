// Steinring mit den Zeichen der Metalle, Laibung und Bank. Ansicht von innen: x = 0 Fenstermitte, y = 0 Unterkante der
// Öffnung, z = 0 Wandfläche, draußen ist −Z.
import type { BufferGeometry } from "three";
import type { MaterialName } from "../../src/materials/names.ts";
import { sign } from "../fenster-rund/signs.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Goods } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { rim } from "../zimmer-huelle/plaster.ts";
import { around, capsule, WINDOW } from "./measures.ts";

const { width: W, depth: DEPTH, ring: RING } = WINDOW;
/** Jedes Zeichen aus dem Metall, das es nennt, von links nach rechts */
const METALS: readonly (readonly [sign: string, metal: MaterialName])[] = [
  ["blei", "gusseisen"], ["zinn", "stahl-blank"], ["eisen", "nietenstahl"], ["gold", "gold"], ["kupfer", "kupfer"], ["quecksilber", "stahl-blank"], ["silber", "eisen-matt"],
];

/** Laibung in drei Absätzen, nach außen dunkler und unten feucht */
export function reveal(kit: Kit): BufferGeometry {
  const steps = [[0, 0.002], [0, -0.16], [-0.035, -0.165], [-0.035, -0.34], [-0.05, -0.345], [-0.05, -DEPTH]] as const;
  const rings = steps.slice(1).map(([grow, z], i) => {
    const [before, z0] = steps[i];
    return grow === before ? rim(capsule(grow), [z0, (z0 + z) / 2, z]) : ledge(kit, before, grow, z);
  });
  return kit.paint(kit.refine(kit.merge(rings), 0.14), { tone: -0.5, dirt: 0.2, where: ([, y, z]) => Math.min(1, -z * 1.3 + Math.max(0, 0.5 - y)) });
}
function ledge(kit: Kit, outer: number, inner: number, z: number): BufferGeometry {
  return kit.place(kit.extrude({ outline: capsule(outer + 0.004), holes: [capsule(inner).reverse()] }, { depth: 0.004, bevel: 0, rim: 0 }), { at: [0, 0, z - 0.002] });
}

/** Werksteine ringsum, jeder ein wenig anders. In den sieben oberen sitzen die Zeichen. */
export function ring(kit: Kit): Goods {
  const random = kit.rng("steinring-saal"), count = 34, seam = 0.0011, out: Goods = { stein: [] };
  for (let i = 0; i < count; i++) {
    const t0 = (i - 0.5) / count, proud = 0.05 + random() * 0.012, key = i === 0, long = RING * (key ? 1.12 : 0.97 + random() * 0.05), inner: V2[] = [], outer: V2[] = [];
    for (let k = 0; k <= 5; k++) {
      const p = around(t0 + seam + ((1 / count - 2 * seam) * k) / 5);
      inner.push([p.at[0] + p.out[0] * 0.003, p.at[1] + p.out[1] * 0.003]);
      outer.push([p.at[0] + p.out[0] * long, p.at[1] + p.out[1] * long]);
    }
    const g = kit.extrude([...inner.reverse(), ...outer].reverse(), { depth: proud + 0.02, bevel: 0.01, segments: 2, rim: 0 });
    out.stein!.push(kit.paint(kit.place(g, { at: [0, 0, -0.02] }), { tone: -0.25 + random() * 0.4, wear: 0.15 }));
    const step = i > count / 2 ? i - count : i;
    if (Math.abs(step) <= 3) badge(kit, out, 3 - step, i / count, proud);
  }
  return out;
}

/** Zeichen in einem Reif aus demselben Metall */
function badge(kit: Kit, out: Goods, index: number, t: number, proud: number): void {
  const [name, metal] = METALS[index], { at, out: away } = around(t), turn = (Math.atan2(away[1], away[0]) * 180) / Math.PI - 90;
  const hoop = kit.tube(kit.circle(0.078, 26).map(([x, y]): V3 => [x, y, 0]), 0.0045, { radial: 6, closed: true });
  const glyph = kit.place(sign(kit, name, 0.118), { scale: 1 });
  (out[metal] ??= []).push(kit.place(kit.paint(kit.merge(glyph, hoop), { dirt: 0.12, wear: 0.4 }), { at: [at[0] + away[0] * RING * 0.5, at[1] + away[1] * RING * 0.5, proud + 0.001], rotate: [0, 0, turn] }));
}

/** Steinerne Bank unter dem Fenster auf Konsolen, die Kante von Ellbogen rund gerieben */
export function bench(kit: Kit): BufferGeometry[] {
  const top = kit.refine(kit.bevelBox(W + 0.62, 0.09, 0.4, { bevel: 0.016 }), 0.14);
  kit.paint(top, { wear: 0.85, tone: -0.1, where: ([x, , z]) => Math.max(0, 1 - Math.abs(x) / 1.2) * (z > 0.05 ? 1 : 0.25) });
  const shape: V2[] = [[0, 0], [0.26, 0], [0.26, -0.035], [0.17, -0.07], [0.12, -0.17], [0.05, -0.23], [0.03, -0.3], [0, -0.3]];
  const knees = [-1.1, -0.37, 0.37, 1.1].map((x) => kit.paint(kit.place(kit.extrude(shape, { depth: 0.13, bevel: 0.012, rim: 0, center: true }), { at: [x, -0.13, 0.002], rotate: [0, -90, 0] }), { tone: -0.2 }));
  return [kit.place(top, { at: [0, -0.045, 0.16] }), kit.paint(kit.place(kit.bevelBox(W + 0.5, 0.045, 0.3, { bevel: 0.014, rim: 0 }), { at: [0, -0.11, 0.13] }), { tone: -0.3 }), ...knees];
}
