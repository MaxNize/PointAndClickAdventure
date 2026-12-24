// Hohes Regal an der linken Wand. Lokal: Rücken an z = 0, +X zeigt zur Rückwand, −X zur Kamera. Die Standardkamera
// sieht deshalb vor allem in das offene Ende bei −X und schräg an den Fächern entlang: Dort steht das Interessante.
// Ordnung wie im Betrieb: unten Schweres, auf Griffhöhe die angefangene Arbeit und Öl, oben Papier und Staub.
import type { BufferGeometry } from "three";
import { defineAsset, type Kit, type V3 } from "../kit/index.ts";
import { cast } from "../kit/fittings.ts";
import { canister, carton, funnel, hank, jar, put, scroll, shelve, stack, tin, type Goods } from "../kit/stores.ts";
import { apparatus, wheel } from "./apparatus.ts";

export const SIZE = { w: 1.35, d: 0.4, h: 2.75 } as const;
/** Oberkanten der vier Fachböden, dazu das Dach. */
export const LEVELS = [0.12, 0.8, 1.45, 2.11, 2.738] as const;
const X = SIZE.w / 2, POST = 0.055, T = 0.026;

function frame(kit: Kit): Goods {
  const random = kit.rng("hohes-regal"), tone = (t: number) => t + (random() - 0.5) * 0.4, wood: BufferGeometry[] = [], back: BufferGeometry[] = [];
  const add = (g: BufferGeometry, at: V3, rotate: V3 = [0, 0, 0], wear = 0.7, t = -0.1, to = wood) => to.push(kit.place(cast(g, { wear, tone: tone(t) }), { at, rotate }));
  for (const x of [-1, 1]) for (const z of [POST / 2 + 0.004, SIZE.d - POST / 2]) add(kit.board(SIZE.h - 0.012, POST, POST, { bevel: 0.007, rim: 0 }), [x * (X - POST / 2), (SIZE.h - 0.012) / 2, z], [0, 0, 90], 0.95);
  for (const [i, y] of LEVELS.entries()) {
    // Je Fach zwei Bretter, das vordere blank von Händen und Kanistern. Sie liegen auf Leisten an den Pfosten.
    for (const z of [0.105, 0.293]) add(kit.board(SIZE.w - (i === 4 ? 0 : 0.03), T, 0.184, { bevel: 0.005, rim: 0 }), [(random() - 0.5) * 0.006, y - T / 2 + (random() - 0.5) * 0.002, z], [0, 0, 0], z > 0.2 ? 0.95 : 0.4);
    if (i < 4) for (const x of [-1, 1]) add(kit.board(0.3, 0.05, 0.018, { bevel: 0.004, rim: 0 }), [x * (X - POST + 0.012), y - T - 0.025, 0.2], [0, 90, 0], 0.5, -0.3);
  }
  // Rückwand aus senkrechten Brettern, `holz` ganz dunkel: `holz-dunkel` kippt hier im Schatten ins Oliv. Hinteres Ende zu, vorderes offen.
  for (let i = 0; i < 8; i++) add(kit.board(2.62, 0.158, 0.012, { bevel: 0 }), [-0.567 + i * 0.162, 1.41, 0.012 + random() * 0.002], [0, 0, 90], 0, -0.95, back);
  for (const z of [0.1, 0.2, 0.3]) add(kit.board(2.6, 0.096, 0.012, { bevel: 0 }), [X - 0.012, 1.4, z], [0, 90, 90], 0, -0.5);
  // Flacheisen gegen das Schwanken, am offenen Ende im Zickzack
  const strap = (y0: number, y1: number, flip: boolean) => { const dz = 0.315, dy = y1 - y0; return kit.place(kit.bevelBox(0.004, Math.hypot(dz, dy), 0.026, { bevel: 0 }), { at: [-X - 0.003, (y0 + y1) / 2, 0.2], rotate: [(flip ? -1 : 1) * Math.atan2(dz, dy) * (180 / Math.PI), 0, 0] }); };
  const bolts = kit.rivets(([[0.13, 0.045], [1.41, 0.355], [1.45, 0.355], [2.7, 0.045]] as const).map(([y, z]): V3 => [-X - 0.005, y, z]), { radius: 0.009, up: [-1, 0, 0], segments: 6 });
  return { "holz-dunkel": wood, holz: back, gusseisen: [cast(kit.merge(strap(0.13, 1.41, false), strap(1.45, 2.7, true)), { wear: 0 }), cast(bolts, { wear: 0.6 })].map((g) => kit.paint(g, { wear: 0.3, tone: -0.4, where: ([, y, z]) => kit.noise(z * 20, y * 9, 2) })) };
}

function goods(kit: Kit): Goods {
  const on = (level: number, x: number, z: number, turn = 0, up = 0) => ({ at: [x, LEVELS[level] + up, z] as V3, rotate: [0, turn, 0] as V3 }), put_ = (g: Goods, where: { at: V3; rotate: V3 }) => put(kit, g, where);
  const leaning = (g: BufferGeometry, x: number, z: number, r: number, tilt: number, turn: number) => kit.place(g, { at: [x, LEVELS[0] + r * Math.cos((tilt * Math.PI) / 180) + 0.003, z], rotate: [-tilt, turn, 0] });
  return stack(
    // Unten: Ölkanister, Werkzeugkiste, ausgemusterte Räder an der Rückwand
    put_(canister(kit, { w: 0.24, d: 0.15, h: 0.41, tag: { y: 0.21, w: 0.12, h: 0.09, rows: 2, tone: -0.5 } }), on(0, -0.5, 0.215, -72)),
    put_(carton(kit, { w: 0.34, h: 0.22, d: 0.27, tone: 0.15, material: "holz-dunkel", ajar: 7 }), on(0, -0.12, 0.2, -4)),
    put_(tin(kit, { r: 0.075, h: 0.12, lid: "plug", tone: 0.2 }), on(0, -0.16, 0.2, -50, 0.234)),
    { nietenstahl: [leaning(wheel(kit, 20, 0.215, 0.03), 0.33, 0.1, 0.215, 11, 4)], gusseisen: [leaning(wheel(kit, 14, 0.125, 0.026, 4), 0.44, 0.215, 0.125, 16, -14)] },
    // Hüfthöhe: der halbe Apparat, Schachteln mit den Teilen dazu
    put_(apparatus(kit), on(1, -0.36, 0.218, -34)),
    put_(carton(kit, { w: 0.25, h: 0.13, d: 0.27, tone: -0.1, tag: { y: 0.05, w: 0.12, h: 0.048 } }), on(1, 0.18, 0.2, -3)),
    put_(carton(kit, { w: 0.22, h: 0.1, d: 0.24, tone: 0.3 }), on(1, 0.165, 0.19, -13, 0.13)),
    put_(tin(kit, { r: 0.065, h: 0.31, tone: -0.2 }), on(1, 0.46, 0.16, -20)),
    // Augenhöhe: was täglich gebraucht wird, mit einer Lücke, wo die Ölkanne stand
    put_(tin(kit, { r: 0.066, h: 0.235, label: { y: 0.135, w: 0.14, h: 0.075, tone: 0.3 } }), on(2, -0.55, 0.13, -62)),
    put_(tin(kit, { r: 0.05, h: 0.13, tone: 0.2, lid: "open", segments: 12 }), on(2, -0.53, 0.29, -48)),
    put_(tin(kit, { r: 0.056, h: 0.19, tone: -0.3 }), on(2, -0.4, 0.105, 130)),
    put_(jar(kit, { r: 0.088, h: 0.27, tag: { y: 0.115, w: 0.12, h: 0.075, tone: 0.1 } }), on(2, -0.06, 0.16, -38)),
    put_(funnel(kit, 0.105, 0.37), on(2, 0.17, 0.19)),
    put_(jar(kit, { r: 0.06, h: 0.2, segments: 12 }), on(2, 0.4, 0.27, -25)),
    // Oben: gerollte Pläne mit den Enden zur Kamera, Schachteln, eine umgekippte Dose
    ...([[0.075, 0, 0.034, 0.1], [0.148, 0, 0.036, -0.2], [0.112, 0.062, 0.031, 0.35]] as const).map(([z, up, r, t], i) => put_(scroll(kit, r, 0.62 + i * 0.05, t), on(3, -0.31 + i * 0.02, z, 90 + (i - 1) * 1.5, up))),
    put_(carton(kit, { w: 0.2, h: 0.17, d: 0.16, tone: 0.05, tag: { y: 0.07, w: 0.1, h: 0.055 } }), on(3, -0.53, 0.285, -78)),
    put_(carton(kit, { w: 0.34, h: 0.24, d: 0.27, tone: -0.2, tag: { y: 0.1, w: 0.15, h: 0.07, tone: -0.1 } }), on(3, 0.24, 0.2, 5)),
    put(kit, tin(kit, { r: 0.045, h: 0.11, tone: 0.1, segments: 12 }), { at: [-0.27, LEVELS[3] + 0.047, 0.27], rotate: [0, 18, 90] }),
    // Aufgeschossener Riemen am Nagel des vorderen Pfostens
    { leder: [kit.place(cast(hank(kit, 0.115, 0.0095, 3.2, "riemen"), { wear: 0 }), { at: [-X - 0.026, 1.72, 0.3], rotate: [0, -90, 0] })], messing: [kit.place(kit.lathe([[0, 0], [0.0055, 0], [0.0055, 0.05], [0.011, 0.052], [0.011, 0.058], [0, 0.06]], { segments: 7, bevel: 0 }), { at: [-X + 0.002, 1.828, 0.352], up: [-1, 0.12, 0] })] },
  );
}

export default defineAsset({
  id: "hohes-regal",
  budget: { triangles: 12000, size: [1.41, 2.75, 0.44], tolerance: 0.05 },
  build(kit) {
    kit.ambient({ growth: 0, distance: 0.3 });
    return kit.group(...shelve(kit, stack(frame(kit), goods(kit))));
  },
});
