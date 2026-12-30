// Kiste mit den Sachen von Reginas Bruder (Kapitel 2): offen auf ihrem Bett (zimmer-kiste), später mit Deckel darunter (kiste-unterm-bett).
// Beide nutzen dieselben Bretter. Ursprung: Mitte der Standfläche.
import type { BufferGeometry } from "three";
import type { Kit } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";
import { crate, plank } from "../kisten/crate.ts";

export const SIZE: V3 = [0.5, 0.2, 0.36];
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };

/** Offene Kiste mit einem Griff aus Seil an jeder Schmalseite */
export function box(kit: Kit): { wood: BufferGeometry; nails: BufferGeometry; rope: BufferGeometry } {
  const { wood, nails } = crate(kit, { size: SIZE, boards: 2, seed: "sachen", tone: 0.6, nails: ["vorn", "rechts", "links"] }), x = SIZE[0] / 2;
  const grip = (s: 1 | -1) => [
    kit.tube([[s * (x - 0.004), 0.135, -0.062], [s * (x + 0.012), 0.132, -0.06], [s * (x + 0.02), 0.1, -0.034], [s * (x + 0.021), 0.088, 0], [s * (x + 0.02), 0.1, 0.036], [s * (x + 0.012), 0.131, 0.06], [s * (x - 0.004), 0.135, 0.062]], 0.0062, { radial: 8, bend: 0.012, taper: (t) => 1 + 0.09 * Math.sin(t * 150) }),
    ...[-0.062, 0.062].map((z) => kit.place(kit.lathe([[0, -0.007], [0.009, -0.004], [0.0105, 0], [0.009, 0.005], [0, 0.008]], { segments: 10, bevel: 0 }), { at: [s * (x + 0.006), 0.135, z], rotate: [0, 0, 90] })),
  ];
  return { wood, nails, rope: own(kit.paint(kit.merge(...grip(1), ...grip(-1)), { tone: 0.05, dirt: 0.3 })) };
}

/** Deckel aus drei Brettern mit zwei Leisten auf der Unterseite. Liegt flach, Oberseite nach oben, Unterkante der Bretter bei y = 0. */
export function lid(kit: Kit): BufferGeometry {
  const random = kit.rng("deckel"), [w, , d] = SIZE, deep = (d + 0.012) / 3;
  const boards = [0, 1, 2].map((i) => kit.place(plank(kit, w + 0.012, deep - 0.003, 0.016, 0.62, random), { at: [(random() - 0.5) * 0.004, 0.008, (i - 1) * deep], rotate: [-90, 0, 0] }));
  return own(kit.merge(...boards, ...[-1, 1].map((s) => kit.place(plank(kit, d - 0.06, 0.05, 0.014, 0.3, random), { at: [s * w * 0.32, -0.007, 0], rotate: [90, 0, 90] }))));
}

/** Gefaltetes Hemd, der Kragen hinten. Was unter einem anderen liegt (`hidden`), hat weder Kragen noch Knopfleiste. */
export function shirt(kit: Kit, { at, wide, deep, turn, tone, hidden }: { at: V3; wide: number; deep: number; turn: number; tone: number; hidden: boolean }): { linen: BufferGeometry; buttons: BufferGeometry[] } {
  const top = 0.036, put = (g: BufferGeometry) => kit.place(g, { at, rotate: [0, turn, 0] }), soft = (p: { x: number; y: number; z: number }) => { p.y += 0.005 * (kit.noise(p.x * 17 + tone * 9, p.z * 15, 3) - 0.5) - 0.02 * Math.max(0, Math.abs(p.x) / (wide / 2) - 0.8) - 0.02 * Math.max(0, Math.abs(p.z) / (deep / 2) - 0.85); };
  // Erst wölben, dann färben: Ein gebogenes Netz verliert seine Farben.
  const cotton = (g: BufferGeometry, tone: number) => kit.paint(kit.deform(g, soft, { crease: 60 }), { tone, dirt: 1 });
  const layers = [0, 1, 2].map((i) => cotton(kit.place(kit.refine(kit.bevelBox(wide - i * 0.005, 0.0122, deep - i * 0.007, { bevel: 0.0058, segments: 2, rim: 0 }), 0.04), { at: [i * 0.0015, 0.006 + i * 0.012, -i * 0.001] }), tone - 0.14 * (2 - i)));
  const wing = (s: 1 | -1) => cotton(kit.place(kit.refine(kit.extrude(s > 0 ? [[0.002, 0], [0.034, -0.03], [0.05, 0.004], [0.026, 0.022], [0.004, 0.018]] : [[-0.004, 0.018], [-0.026, 0.022], [-0.05, 0.004], [-0.034, -0.03], [-0.002, 0]], { depth: 0.0045, bevel: 0.0012, segments: 1, rim: 0 }), 0.02), { at: [0, top, -deep / 2 + 0.034], rotate: [-90, 0, 0] }), tone + 0.12);
  const placket = cotton(kit.place(kit.refine(kit.bevelBox(0.02, 0.003, deep - 0.055, { bevel: 0.0008, segments: 1, rim: 0 }), 0.02), { at: [0, top + 0.0012, 0.02] }), tone + 0.08);
  const button = kit.lathe([[0, 0], [0.0042, 0], [0.0046, 0.0009], [0.004, 0.0018], [0, 0.0013]], { segments: 12, bevel: 0 });
  return { linen: own(put(kit.merge(...layers, ...(hidden ? [] : [wing(1), wing(-1), placket])))), buttons: hidden ? [] : [put(kit.merge(...Array.from({ length: Math.floor((deep - 0.07) / 0.035) }, (_, i) => kit.place(button, { at: [0, top + 0.0024, -deep / 2 + 0.075 + i * 0.035] }))))] };
}

/** Flach liegender Lederhandschuh, Finger nach −Z */
export function leatherGlove(kit: Kit, side: 1 | -1): BufferGeometry {
  const finger = (x: number, long: number, lean: number) => kit.tube([[x, 0.008, 0.012], [x + lean * 0.4, 0.0085, -long * 0.5], [x + lean, 0.0065, -long]], 0.0098, { radial: 9, bend: 0, taper: (t) => (t > 0.86 ? 1 - 0.55 * ((t - 0.86) / 0.14) ** 2 : 1 - 0.06 * Math.sin(t * 22)) });
  const palm = kit.refine(kit.bevelBox(0.078, 0.018, 0.082, { bevel: 0.008, segments: 2, rim: 0 }), 0.022), cuff = kit.refine(kit.bevelBox(0.07, 0.016, 0.034, { bevel: 0.0055, segments: 2, rim: 0 }), 0.024);
  const hand = kit.merge(finger(-0.029, 0.062, -0.005), finger(-0.0098, 0.076, -0.001), finger(0.0098, 0.071, 0.002), finger(0.0285, 0.054, 0.006), kit.tube([[-0.03, 0.008, 0.06], [-0.05, 0.0085, 0.034], [-0.057, 0.007, 0.004]], 0.0108, { radial: 9, bend: 0.01, taper: (t) => 1 - 0.35 * t * t }), kit.place(palm, { at: [0, 0.009, 0.046] }), kit.place(cuff, { at: [0, 0.0085, 0.099] }));
  return kit.place(kit.deform(hand, (p) => { p.y += 0.004 * (kit.noise(p.x * 40, p.z * 34, 7) - 0.4); }, { crease: 65 }), { scale: [side, 0.85, 1] });
}
