// Gestell: Unterbau mit vier Beinen und Bögen aus einem Guss, vier Säulen, Querhaupt mit Federgehäuse. Alles Eisen, kein Messing.
import type { BufferGeometry } from "three";
import { cast, nuts, studs } from "../kit/fittings.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Goods } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { COLUMNS, FRAME, MID } from "./layout.ts";

const wide = FRAME.right - FRAME.left;
/** Schneidkörper: Bogen quer durch den Guss, `along` ist seine Achse */
function arch(kit: Kit, along: "x" | "z", half: number, from: number, top: number, rise: number): BufferGeometry {
  const steps = 10, crown: V2[] = Array.from({ length: steps + 1 }, (_, i): V2 => { const a = (i / steps) * Math.PI; return [Math.cos(a) * half, top - rise + Math.sin(a) * rise]; });
  const body = kit.extrude([[-half, from], [half, from], ...crown], { depth: 1.4, bevel: 0, center: true });
  return kit.place(body, { at: [MID * (along === "z" ? 1 : 0), 0, 0], rotate: [0, along === "x" ? 90 : 0, 0] });
}
/** Flache Vertiefung in der Vorderseite, gibt der Fläche einen Rahmen */
const sunk = (kit: Kit, outline: V2[], deep = 0.012): BufferGeometry => kit.place(kit.extrude(outline, { depth: 0.1, bevel: 0, round: 0.012 }), { at: [MID, 0, FRAME.deep - deep] });

function base(kit: Kit): BufferGeometry[] {
  const h = FRAME.table - 0.03, block = kit.place(kit.bevelBox(wide - 0.02, h, FRAME.deep * 2 - 0.02, { bevel: 0.014, segments: 2, rim: 0 }), { at: [MID, 0.03 + h / 2, 0] });
  const body = kit.csg.cut(block, [arch(kit, "z", 0.262, -0.1, FRAME.arch, 0.2), arch(kit, "x", 0.29, -0.1, FRAME.arch, 0.17), sunk(kit, [[-0.35, 0.645], [0.35, 0.645], [0.35, 0.71], [-0.35, 0.71]])]);
  const feet = COLUMNS.flatMap(([x, , z]) => [kit.place(kit.bevelBox(0.172, 0.05, 0.15, { bevel: 0.012, rim: 0 }), { at: [x, 0.025, z * 1.01] }), kit.place(kit.bevelBox(0.15, 0.03, 0.134, { bevel: 0.009, rim: 0 }), { at: [x, 0.062, z * 1.01] })]);
  const ledge = kit.place(kit.bevelBox(wide, 0.03, FRAME.deep * 2, { bevel: 0.01, segments: 2, rim: 0 }), { at: [MID, FRAME.table - 0.015, 0] });
  return [cast(body, { tone: 0.05, wear: 0.7 }), ...[...feet, ledge].map((g) => cast(g, { wear: 0.95 }))];
}
const PROFILE: readonly V2[] = [[0, 0], [0.062, 0], [0.062, 0.018], [0.05, 0.03], [0.056, 0.042], [0.05, 0.054], [0.041, 0.066], [0.043, 0.3], [0.041, 0.56], [0.038, 0.86], [0.046, 0.872], [0.038, 0.884], [0.04, 0.9], [0.058, 0.922], [0.058, 0.95], [0, 0.95]];

function head(kit: Kit): BufferGeometry[] {
  const { head: y, crown, deep } = FRAME, half = wide / 2;
  const top: V2[] = Array.from({ length: 9 }, (_, i): V2 => { const t = i / 8; return [half - 0.02 - t * (wide - 0.04), 1.87 + (crown - 1.87) * Math.sin(Math.PI * t) ** 0.8]; });
  const block = kit.place(kit.extrude([[-half, y], [half, y], [half, 1.855], ...top, [-half, 1.855]], { depth: deep * 2, bevel: 0.013, segments: 2, center: true, rim: 0 }), { at: [MID, 0, 0] });
  const field: V2[] = Array.from({ length: 9 }, (_, i): V2 => { const t = i / 8; return [0.29 - t * 0.58, 1.842 + 0.075 * Math.sin(Math.PI * t) ** 0.8]; });
  const body = kit.csg.cut(block, [arch(kit, "z", 0.255, y - 0.1, y + 0.05, 0.05), arch(kit, "x", 0.28, y - 0.1, y + 0.06, 0.06), sunk(kit, [[-0.29, 1.79], [0.29, 1.79], ...field], 0.01)]);
  // Schild ohne Aufschrift
  const plate = kit.place(kit.extrude(kit.rect(0.2, 0.062, 0.01, 3), { depth: 0.012, bevel: 0.002, segments: 1, rim: 0 }), { at: [MID, 1.856, deep - 0.012] });
  kit.paint(plate, { wear: 0.7, where: ([x, py]) => 0.4 + 0.6 * kit.noise(x * 60, py * 9, 2) });
  plate.userData.painted = true;
  const housing = kit.lathe([[0, crown - 0.03], [0.1, crown - 0.03], [0.1, crown + 0.012], [0.086, crown + 0.02], [0.066, crown + 0.05], [0.05, crown + 0.06], [0.02, crown + 0.064], [0.018, crown + 0.08], [0, crown + 0.08]], { segments: 22, bevel: 0, crease: 34 });
  return [cast(body, { tone: 0.05, wear: 0.8, axis: 2 }), plate, cast(kit.place(housing, { at: [MID, 0, 0] }), { axis: 1 })];
}

export function frame(kit: Kit): Goods {
  const column = cast(kit.lathe(PROFILE, { segments: 20, bevel: 0, crease: 40 }), { axis: 1, wear: 0.55, rubbed: ([, y]) => (y > 0.5 && y < 0.72 ? 0.35 : 0) });
  const bolts = COLUMNS.map(([x, , z]): V3 => [x, 1.872, z]), corners = [-0.088, 0.088].map((x): V3 => [MID + x, 1.856, FRAME.deep]);
  return {
    gusseisen: [...base(kit), ...head(kit), ...COLUMNS.map((at) => kit.place(column, { at }))],
    nietenstahl: [nuts(bolts, 0.038, [0, 1, 0], 0.02), studs(corners.map((p): [V3, V3] => [p, [0, 0, 1]]), 0.005)],
  };
}
