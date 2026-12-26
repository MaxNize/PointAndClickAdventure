// Spuren von Unterricht: Bord über der Tafel, Vorräte in den Nischen, angeheftete Blätter.
import type { BufferGeometry } from "three";
import type { V3 } from "../kit/solid.ts";
import { type Goods, jar, put, scroll, stack, tin } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { NICHE } from "./measures.ts";

/** Buchrücken nebeneinander, Rücken nach +Z, von x = 0 nach rechts */
export function books(kit: Kit, width: number, seed: string): Goods {
  const random = kit.rng(`buecher-${seed}`), leather: BufferGeometry[] = [], paper: BufferGeometry[] = [];
  for (let x = 0; x < width - 0.03;) {
    const w = 0.024 + random() * 0.034, h = 0.17 + random() * 0.1, d = 0.13 + random() * 0.03, lean = random() < 0.14 ? -9 : 0, at: V3 = [x + w / 2 + (lean ? 0.012 : 0), h / 2, -random() * 0.02];
    leather.push(kit.paint(kit.place(kit.bevelBox(w - 0.002, h, d, { bevel: 0.004, segments: 1, rim: 0 }), { at, rotate: [0, 0, lean] }), { tone: -0.5 + random() * 1.4, wear: 0.3 }));
    if (random() < 0.5) paper.push(kit.paint(kit.place(kit.bevelBox(w * 0.7, 0.035, 0.002, { bevel: 0 }), { at: [at[0], h * 0.72, at[2] + d / 2 + 0.001], rotate: [0, 0, lean] }), { tone: 0.3 }));
    x += w + (lean ? 0.03 : 0.001);
  }
  return { leder: leather, papier: paper };
}
const row = (kit: Kit, seed: string, from: number, to: number): Goods => {
  const random = kit.rng(`vorrat-${seed}`), out: Goods[] = [];
  for (let x = from; x < to - 0.05;) {
    const r = 0.034 + random() * 0.03, h = 0.11 + random() * 0.13, at: V3 = [x + r, 0, (random() - 0.5) * 0.06], pick = random();
    out.push(put(kit, pick < 0.4 ? tin(kit, { r, h: h * 0.8, tone: random() - 0.5, label: { y: h * 0.4, w: r * 1.5, h: h * 0.35 } }) : pick < 0.86 ? jar(kit, { r, h, tag: { y: h * 0.4, w: r * 1.3, h: h * 0.3 } }) : scroll(kit, 0.024, 0.2), { at: pick < 0.86 ? at : [x + 0.1, 0.024, 0], rotate: [0, pick < 0.86 ? random() * 50 - 25 : 0, 0] }));
    x += pick < 0.86 ? r * 2 + 0.012 : 0.22;
  }
  return stack(...out);
};
const shelf = (kit: Kit, w: number, d: number): Goods => ({ "holz-dunkel": [kit.board(w, 0.035, d, { bevel: 0.006, tone: 0.1 })] });

/** Bord über der Tafel, Ansicht der Rückwand */
export function board(kit: Kit): Goods {
  const x0 = 6.86, x1 = 9.12, y = 3.32, bracket = (x: number): Goods => ({ gusseisen: [kit.tube([[x, y - 0.24, 0.012], [x, y - 0.02, 0.012], [x, y - 0.02, 0.2]], 0.009, { radial: 6, bend: 0.01 }), kit.tube([[x, y - 0.2, 0.015], [x, y - 0.03, 0.18]], 0.006, { radial: 5 })] });
  return stack(
    put(kit, shelf(kit, x1 - x0, 0.24), { at: [(x0 + x1) / 2, y, 0.125] }), bracket(7.05), bracket(8), bracket(8.95),
    put(kit, books(kit, 0.62, "bord"), { at: [6.92, y + 0.018, 0.12] }), put(kit, row(kit, "bord", 7.62, 8.3), { at: [0, y + 0.018, 0.12] }), put(kit, books(kit, 0.34, "bord-2"), { at: [8.36, y + 0.018, 0.12] }),
    put(kit, scroll(kit, 0.03, 0.34), { at: [8.93, y + 0.048, 0.12], rotate: [0, 6, 0] }), put(kit, scroll(kit, 0.026, 0.3, 0.4), { at: [8.92, y + 0.1, 0.13], rotate: [0, -8, 0] }),
  );
}
/** Inhalt einer Nische in der Ansicht ihrer Wand, Mitte bei x */
export function niche(kit: Kit, x: number, seed: string): Goods {
  const { half, low, deep } = NICHE, z = -deep / 2;
  return stack(put(kit, shelf(kit, half * 2 - 0.004, deep - 0.05), { at: [x, low + 0.46, z] }), put(kit, row(kit, `${seed}-unten`, x - half + 0.03, x + half - 0.03), { at: [0, low, z] }),
    put(kit, books(kit, half * 1.1, seed), { at: [x - half + 0.03, low + 0.478, z] }), put(kit, row(kit, `${seed}-oben`, x + half * 0.2, x + half - 0.04), { at: [0, low + 0.478, z] }));
}
/** Angeheftete Blätter: leicht gewellt, jedes schief, mit Zeilen und einer Skizze */
export function notes(kit: Kit, at: readonly (readonly [x: number, y: number, w: number, h: number, turn: number])[]): Goods {
  const ink = (g: BufferGeometry) => kit.paint(g, { tone: -0.6 });
  return stack(...at.map(([x, y, w, h, turn], i) => {
    const sheet = kit.deform(kit.refine(kit.bevelBox(w, h, 0.002, { bevel: 0 }), 0.05), (p) => { p.z += 0.012 * Math.max(0, -p.y / h) ** 2 + 0.004 * kit.noise(p.x * 14, p.y * 14, i); });
    const lines = Array.from({ length: Math.floor(h / 0.034) - 3 }, (_, k): BufferGeometry => ink(kit.place(kit.bevelBox(w * (0.45 + 0.35 * kit.noise(k * 3.7, i, 5)), 0.004, 0.001, { bevel: 0 }), { at: [-w * 0.06, h / 2 - 0.09 - k * 0.034, 0.004 + 0.012 * Math.max(0, -(h / 2 - 0.09 - k * 0.034) / h) ** 2] })));
    const sign = ink(kit.tube(kit.circle(w * 0.13, 16).map(([u, v]): V3 => [w * 0.26 + u, h * 0.1 + v, 0.006]), 0.0016, { radial: 4, closed: true }));
    const pin = kit.rivets([[0, h / 2 - 0.018, 0.003]], { radius: 0.007, segments: 8 });
    return put(kit, { papier: [kit.paint(sheet, { tone: 0.2 + 0.5 * kit.noise(i * 5.1, 2, 2) })], tafel: [...lines, sign], messing: [pin] }, { at: [x, y, 0.006], rotate: [0, 0, turn] });
  }));
}
