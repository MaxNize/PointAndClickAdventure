// Aufhängung: ein eiserner Schuh um den Deckenbalken, eine gedrehte Stange, eine Gabel mit Gradbogen, die das Werk in seiner Neigung hält.
import { Matrix4, Quaternion, type BufferGeometry } from "three";
import type { V2 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { HANG, PLATE, SUN, TILT } from "./measures.ts";
import { RAD, brass, own, turn } from "./parts.ts";

/** Drehung vom Werk (Achse Z) in den Raum: Die Ringe neigen sich zur Klasse und ein wenig zur Seite. */
export const TURN = new Quaternion().setFromRotationMatrix(new Matrix4().makeRotationZ(TILT.side * RAD).multiply(new Matrix4().makeRotationX(-(90 + TILT.front) * RAD)));

/** Eisen: Schuh um den Balken, Bolzen, Gelenkgabel */
export function shoe(kit: Kit): BufferGeometry[] {
  const y = HANG.beam, iron = (g: BufferGeometry) => own(kit.paint(g, { wear: 0.25, tone: 0.1 }));
  return [
    iron(kit.place(kit.bevelBox(0.27, 0.018, 0.09, { bevel: 0.004, segments: 1, rim: 0 }), { at: [0, y - 0.01, 0] })),
    ...[-1, 1].map((s) => iron(kit.place(kit.bevelBox(0.014, 0.24, 0.07, { bevel: 0.003, segments: 1, rim: 0 }), { at: [s * 0.122, y + 0.105, 0] }))),
    ...[-1, 1].flatMap((s) => [0.06, 0.17].map((h) => iron(kit.place(kit.lathe([[0, 0], [0.017, 0], [0.015, 0.008], [0.008, 0.013], [0, 0.014]], { segments: 6, bevel: 0 }), { at: [s * 0.129, y + h, 0], rotate: [0, 0, -s * 90] })))),
  ];
}
/** Gedrehte Stange von der Gabel bis unter den Balken. Ursprung: der Aufhängepunkt */
export function rod(kit: Kit): { brass: BufferGeometry[]; wood: BufferGeometry } {
  const low = HANG.joint + 0.05, top = HANG.beam - 0.018, h = top - low, at = (s: number): number => low + h * s, piece = (p: V2[]) => brass(kit, kit.lathe(p, { segments: 28, bevel: 0 }), { wear: 0.5 });
  const cap = piece([[0, at(0.86)], [0.02, at(0.86)], [0.034, at(0.885)], [0.022, at(0.91)], [0.016, at(0.93)], [0.03, at(0.95)], [0.075, at(0.985)], [0.08, top], [0, top]]);
  const knot = piece([[0, at(0.02)], [0.018, at(0.02)], [0.03, at(0.05)], [0.044, at(0.1)], [0.046, at(0.14)], [0.03, at(0.19)], [0.018, at(0.21)], [0.026, at(0.24)], [0.026, at(0.26)], [0, at(0.26)]]);
  const core = kit.lathe([[0, at(0.25)], [0.019, at(0.25)], [0.026, at(0.33)], [0.031, at(0.45)], [0.026, at(0.58)], [0.018, at(0.72)], [0.016, at(0.8)], [0.021, at(0.87)], [0, at(0.87)]], { segments: 24, bevel: 0 });
  const bands = [0.33, 0.72].map((s) => piece([[0.015, at(s) - 0.008], [0.03, at(s) - 0.006], [0.031, at(s) + 0.006], [0.015, at(s) + 0.008]]));
  return { brass: [cap, knot, ...bands, ...fork(kit, low)], wood: own(kit.paint(kit.uv(core, "grain", { along: "y" }), { tone: 0.25, wear: 0.2 })) };
}
/** Zwei Wangen und der Bolzen, um den sich das Werk neigen lässt */
function fork(kit: Kit, low: number): BufferGeometry[] {
  const y = HANG.joint, cheek = kit.extrude([[-0.024, 0], [-0.017, -0.017], [0, -0.024], [0.017, -0.017], [0.024, 0], [0.018, 0.052], [-0.018, 0.052]], { depth: 0.009, bevel: 0.0015, segments: 1, rim: 0, center: true });
  return [
    ...[-1, 1].map((s) => brass(kit, kit.place(cheek, { at: [s * 0.03, y, 0], rotate: [0, 90, 0] }), { wear: 0.55 })),
    brass(kit, kit.place(kit.bevelBox(0.075, 0.016, 0.044, { bevel: 0.003, segments: 1, rim: 0 }), { at: [0, low + 0.004, 0] })),
    brass(kit, kit.place(kit.lathe([[0, -0.052], [0.013, -0.05], [0.015, -0.04], [0.008, -0.036], [0.008, 0.036], [0.015, 0.04], [0.013, 0.05], [0, 0.052]], { segments: 14, bevel: 0 }), { at: [0, y, 0], rotate: [0, 0, 90] }), { wear: 0.8 }),
  ];
}
/** Feste Achse vom Gelenk durch das Räderwerk bis zur Sonne, dazu der Gradbogen für die Neigung. Im Maß des Werks, Achse Z. */
export function spine(kit: Kit): { brass: BufferGeometry[]; dark: BufferGeometry[] } {
  const top = HANG.arm, column = turn(kit, [[0, PLATE.high], [0.066, PLATE.high + 0.008], [0.058, PLATE.high + 0.02], [0.03, PLATE.high + 0.04], [0.022, PLATE.high + 0.07], [0.034, PLATE.high + 0.095], [0.036, PLATE.high + 0.11], [0.022, PLATE.high + 0.13], [0.019, top - 0.03], [0.022, top - 0.012], [0.022, top + 0.02], [0, top + 0.022]], 28);
  const arbor = turn(kit, [[0, SUN.z + SUN.r - 0.02], [0.05, SUN.z + SUN.r - 0.014], [0.046, SUN.z + SUN.r + 0.004], [0.024, SUN.z + SUN.r + 0.014], [0.016, SUN.z + SUN.r + 0.03], [0.012, -0.07], [0.012, PLATE.high], [0, PLATE.high]], 24);
  // Gradbogen in der Ebene, in der sich das Werk neigt
  const [r, w, from, to] = [0.15, 0.014, 8, 100], point = (q: number, deg: number): V2 => [Math.cos(deg * RAD) * q, Math.sin(deg * RAD) * q], steps = Array.from({ length: 15 }, (_, i) => from + ((to - from) * i) / 14);
  const arc = kit.extrude([...steps.map((d) => point(r - w, d)), ...steps.toReversed().map((d) => point(r + w, d))], { depth: 0.006, bevel: 0.0012, segments: 1, rim: 0, center: true });
  const upright = (g: BufferGeometry) => kit.place(kit.place(g, { rotate: [0, 90, 0] }), { at: [0.0185, 0, top] });
  const marks = Array.from({ length: 19 }, (_, i) => { const d = from + ((to - from) * (i + 0.5)) / 19, [x, y] = point(r + w * 0.3, d); return upright(kit.place(kit.bevelBox(i % 3 ? 0.009 : 0.018, 0.0022, 0.0012, { bevel: 0 }), { at: [x, y, 0.0034], rotate: [0, 0, d] })); });
  return { brass: [brass(kit, column, { wear: 0.5 }), brass(kit, arbor, { wear: 0.6 }), brass(kit, upright(arc), { wear: 0.5 })], dark: marks };
}
