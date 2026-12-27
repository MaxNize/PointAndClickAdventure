// Mausefalle, Handbesen und Kehrblech. Jeweils Mitte der Standfläche im Ursprung, Schauseite +Z.
import type { BufferGeometry } from "three";
import { cast } from "../kit/fittings.ts";
import type { V3 } from "../kit/solid.ts";
import type { Goods } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { plankOf } from "../lehrsaal-huelle/slab.ts";

const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };

/** Gespannte Schlagfalle. Auf dem Köderblech liegen nur noch Krümel. */
export function trap(kit: Kit): Goods {
  const L = 0.19, W = 0.095, y = 0.016, wire = 0.0021, random = kit.rng("kruemel");
  const board = own(kit.place(kit.refine(plankOf(kit, W, L, y, { rows: 10, bevel: 0.002, tone: 0.35 }), 0.02), { at: [0, y / 2, 0], rotate: [-90, 0, 90] }));
  const coil = (s: number) => kit.place(kit.spring({ radius: 0.0085, height: 0.026, turns: 4, wire: 0.002 }), { at: [0.004, y + 0.0105, s * 0.025 - 0.013], rotate: [90, 0, 0] });
  const bow = kit.tube([[0.004, y + 0.0105, -0.041], [0.078, y + 0.012, -0.041], [0.078, y + 0.012, 0.041], [0.004, y + 0.0105, 0.041], [0.004, y + 0.0105, -0.041]], wire, { bend: 0.006, bendSegments: 2, radial: 6 });
  const latch = kit.tube([[0.09, y + 0.003, 0.004], [0.08, y + 0.0165, 0.003], [-0.03, y + 0.0165, 0], [-0.046, y + 0.01, 0]], 0.0014, { radial: 6 });
  const staples = [[0.004, -0.043], [0.004, 0], [0.004, 0.043], [0.09, 0.004]].map(([x, z]) => kit.tube([[x! - 0.006, y - 0.002, z!], [x! - 0.006, y + 0.0135, z!], [x! + 0.006, y + 0.0135, z!], [x! + 0.006, y - 0.002, z!]], 0.0013, { bend: 0.004, bendSegments: 2, radial: 6 }));
  const tray = cast(kit.place(kit.extrude(kit.rect(0.042, 0.036, 0.006, 3), { depth: 0.0016, bevel: 0.0004, segments: 1, rim: 0 }), { at: [-0.052, y + 0.006, 0], rotate: [-90, 0, 0] }), { wear: 0.6, tone: 0.2 });
  const spike = kit.place(kit.lathe([[0, 0], [0.002, 0], [0, 0.012]], { segments: 7, bevel: 0 }), { at: [-0.052, y + 0.007, 0], rotate: [0, 0, 14] });
  const crumbs = Array.from({ length: 6 }, () => own(kit.paint(kit.place(kit.bevelBox(0.0034, 0.0026, 0.003, { bevel: 0.0008, segments: 1, rim: 0 }), { at: [-0.052 + (random() - 0.5) * 0.03, y + 0.009, (random() - 0.5) * 0.026], rotate: [random() * 40, random() * 90, 0] }), { tone: 0.6 })));
  return { holz: [board], "stahl-blank": [...[-1, 1].map(coil), bow, latch, ...staples, spike].map((g) => cast(g, { wear: 0.2, dirt: 0.25 })), messing: [tray], papier: crumbs };
}

/** Handbesen, liegt auf den Borsten: gedrechselter Griff, Holzrücken, Büschel in vier Reihen, vorn breitgekehrt */
export function brush(kit: Kit): Goods {
  const random = kit.rng("borsten"), back = kit.refine(kit.bevelBox(0.2, 0.024, 0.052, { bevel: 0.007, segments: 2, rim: 0 }), 0.03), handle = kit.place(kit.lathe([[0, 0], [0.011, 0], [0.0105, 0.02], [0.0085, 0.036], [0.013, 0.07], [0.0145, 0.1], [0.0115, 0.135], [0.0135, 0.152], [0.009, 0.162], [0, 0.163]], { segments: 12, bevel: 0 }), { at: [0.094, 0.004, 0], rotate: [0, 0, -78] });
  kit.paint(back, { tone: 0.1, wear: 0.35 }); kit.paint(handle, { tone: 0.2, wear: 0.5, where: ([x]) => Math.max(0, 1 - Math.abs(x - 0.19) / 0.06) });
  const tufts: BufferGeometry[] = [];
  for (let i = 0; i < 15; i++) for (let j = 0; j < 4; j++) {
    const x = -0.09 + (i * 0.18) / 14, z = -0.018 + j * 0.012, lean = (random() - 0.35) * 0.014 - (i < 3 ? (3 - i) * 0.006 : 0), out = (j - 1.5) * 0.006 + (random() - 0.5) * 0.006, long = 0.046 + random() * 0.006;
    const g = kit.lathe([[0.0034, 0], [0.0046, -long * 0.55], [0.0062, -long], [0, -long + 0.002]], { segments: 5, bevel: 0, crease: 70 });
    tufts.push(own(kit.paint(kit.deform(g, (p) => { const t = (-p.y / long) ** 1.6; p.set(x + p.x + lean * t, p.y - 0.011, z + p.z + out * t); }), { tone: -0.35 + random() * 0.5, dirt: 0.2 })));
  }
  return { holz: [own(back), own(handle)], papier: tufts };
}

/** Kehrblech mit hochgezogenen Wänden und einem Häufchen Staub, das nie jemand weggetragen hat */
export function dustpan(kit: Kit): Goods {
  const W = 0.23, D = 0.2, put = (g: BufferGeometry, at: V3, rotate: V3 = [0, 0, 0]) => cast(kit.place(g, { at, rotate }), { wear: 0.7, tone: 0.1, dirt: 0.15 }), box = (w: number, h: number, d: number) => kit.bevelBox(w, h, d, { bevel: 0.0008, segments: 1, rim: 0 });
  const at: V3 = [-0.02, 0, -0.07], shift = (g: BufferGeometry) => kit.place(g, { at, rotate: [0, -10, 0] });
  const pan = [put(kit.refine(box(W, 0.002, D), 0.05), [0, 0.004, 0], [2, 0, 0]), put(box(0.002, 0.034, D * 0.92), [-W / 2, 0.02, -0.007], [2, 0, 5]), put(box(0.002, 0.034, D * 0.92), [W / 2, 0.02, -0.007], [2, 0, -5]), put(box(W, 0.05, 0.002), [0, 0.031, -D / 2], [-7, 0, 0])];
  const grip = [put(kit.tube([[0, 0.04, -D / 2], [0, 0.05, -D / 2 - 0.03], [0, 0.05, -D / 2 - 0.12]], 0.009, { radial: 9, bend: 0.02 }), [0, 0, 0]), put(kit.tube(kit.circle(0.011, 12).map(([a, b]): V3 => [a, 0.05 + b * 0.3, -D / 2 - 0.13 + b]), 0.002, { closed: true, radial: 6 }), [0, 0, 0])];
  const heap = kit.deform(kit.lathe([[0, 0], [0.062, 0], [0.045, 0.007], [0.022, 0.015], [0, 0.018]], { segments: 18, bevel: 0 }), (p) => { const n = kit.noise(p.x * 45, p.z * 45, 3); p.set(p.x * (0.8 + n * 0.55) - 0.02, p.y * (0.6 + n * 0.9) + 0.005, p.z * (0.55 + n * 0.5) - 0.025); });
  return { nietenstahl: [...pan, ...grip].map(shift), putz: [own(kit.paint(shift(heap), { tone: -0.2, dirt: 0.4 }))] };
}
