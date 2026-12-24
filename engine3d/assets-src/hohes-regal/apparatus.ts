// Ein halber Apparat: Werk zwischen zwei Platten, die vordere ist abgenommen und lehnt daneben. Dazu das Zahnrad für Kram.
import type { BufferGeometry } from "three";
import type { Kit, V2, V3 } from "../kit/index.ts";
import { cast, turned } from "../kit/fittings.ts";
import { stack, type Goods } from "../kit/stores.ts";

/** Rad mit Trapezzähnen und runden Löchern, XY-Ebene, mittig. Kostet ein Zehntel von `kit.gear`, greift aber nirgends. */
export function wheel(kit: Kit, teeth: number, r: number, width: number, holes = 5): BufferGeometry {
  const deep = (r * 3) / teeth, at = (i: number, a: number, q: number): V2 => { const w = ((i + a) / teeth) * 2 * Math.PI; return [Math.cos(w) * q, Math.sin(w) * q]; };
  const outline = Array.from({ length: teeth }, (_, i) => [at(i, -0.32, r - deep), at(i, -0.19, r), at(i, 0.19, r), at(i, 0.32, r - deep)]).flat();
  const bores = Array.from({ length: holes }, (_, i) => { const w = (i / holes) * 2 * Math.PI; return kit.circle(r * 0.16, 8, [Math.cos(w) * r * 0.5, Math.sin(w) * r * 0.5]); });
  const g = kit.extrude({ outline, holes: [kit.circle(r * 0.11, 8), ...bores] }, { depth: width, bevel: 0, center: true });
  g.userData.painted = true;
  return kit.paint(g, { wear: 0.75, where: ([x, y]) => (Math.hypot(x, y) > r - deep ? 0.9 : 0.12) });
}

/** Fuß bei y = 0, Werk zeigt nach +Z. 36 cm breit. */
export function apparatus(kit: Kit): Goods {
  const base = kit.place(kit.bevelBox(0.36, 0.028, 0.24, { bevel: 0.005, rim: 0 }), { at: [0, 0.014, 0] });
  const plate = (z: number, turn: V3 = [0, 0, 0], at: V3 = [0, 0.158, z]) => kit.place(kit.extrude({ outline: kit.rect(0.29, 0.26, 0.03, 2), holes: [kit.circle(0.034, 10, [0.082, 0.07]), kit.circle(0.022, 8, [-0.09, 0.083])] }, { depth: 0.007, bevel: 0.0015, segments: 1, rim: 0 }), { at, rotate: turn });
  // Abstandssäulen ragen leer nach vorn: Hier fehlt die Platte
  const posts = kit.merge(([[-0.12, 0.055], [0.12, 0.055], [-0.12, 0.262], [0.12, 0.262]] as V2[]).map(([x, y]) => kit.place(turned([[0, 0], [0.0085, 0], [0.0085, 0.1], [0.0045, 0.1], [0.0045, 0.12], [0, 0.12]], { segments: 7 }), { at: [x, y, -0.07] })));
  const arbor = (x: number, y: number, l: number) => kit.place(turned([[0, 0], [0.0055, 0], [0.0055, l], [0, l]], { segments: 7 }), { at: [x, y, -0.07] });
  const big = kit.place(wheel(kit, 22, 0.083, 0.009), { at: [-0.038, 0.135, -0.035] }), mid = kit.place(wheel(kit, 15, 0.052, 0.009, 4), { at: [0.084, 0.172, -0.024], rotate: [0, 0, 6] }), low = kit.place(wheel(kit, 11, 0.032, 0.012, 0), { at: [0.066, 0.08, -0.03] });
  const drum = kit.place(turned([[0, 0], [0.044, 0], [0.044, 0.034], [0.038, 0.034], [0.038, 0.012], [0, 0.012]], { segments: 14 }), { at: [-0.038, 0.135, -0.028] });
  // Die Zugfeder ist herausgesprungen und hängt vor dem Werk
  const mainspring = kit.tube(Array.from({ length: 30 }, (_, i): V3 => { const a = i * 0.62, q = 0.012 + 0.0013 * i + Math.max(0, i - 22) ** 2 * 0.0011; return [-0.038 + Math.cos(a) * q, 0.135 - Math.sin(a) * q, 0.004 + i * 0.0009]; }), 0.001, { profile: [[-0.0009, -0.007], [0.0009, -0.007], [0.0009, 0.007], [-0.0009, 0.007]], normal: [0, 0, 1] });
  const crank = kit.merge(kit.tube([[0.084, 0.172, 0.03], [0.084, 0.172, 0.06], [0.142, 0.21, 0.06], [0.142, 0.21, 0.1]], 0.0055, { bend: 0.009, bendSegments: 2, radial: 6 }));
  const screws = kit.rivets([[-0.09, 0.029, 0.085], [-0.066, 0.029, 0.098], [0.02, 0.029, 0.1]], { radius: 0.007, segments: 6, up: [0, 1, 0] });
  return stack({
    "holz-dunkel": [cast(base, { wear: 0.6, tone: 0.2 })],
    messing: [cast(plate(-0.077), { wear: 0.5, dirt: 0.5, tone: -0.4 }), big, cast(posts, { wear: 0.4 }), cast(screws, { wear: 0.4 })],
    nietenstahl: [mid, low, cast(kit.merge(drum, arbor(-0.038, 0.135, 0.085), arbor(0.084, 0.172, 0.11), arbor(0.066, 0.08, 0.07)), { wear: 0.5 }), cast(crank, { wear: 0.7 }), kit.paint(mainspring, { wear: 0.25, dirt: 0.3 }), cast(plate(0, [-17, 8, 91], [0.262, 0.147, -0.03]), { wear: 0.7, tone: -0.2 })],
  });
}
