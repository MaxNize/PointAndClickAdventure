// Durchs Fenster zu sehen: zwei Sitze hintereinander, vorn das Steuer mit Hebeln, Pult und drei Rundinstrumenten, ein Haltegriff.
import type { BufferGeometry, Object3D } from "three";
import { cast, turned } from "../kit/fittings.ts";
import type { Kit, V3 } from "../kit/index.ts";
import { SEATS } from "./masse.ts";

const FLOOR = 1.14;
/** Gepolsterter Sitz mit Knöpfen, `at` ist die Mitte der Sitzfläche */
function seat(kit: Kit, [x, y, z]: V3): { leather: BufferGeometry[]; wood: BufferGeometry[]; brass: BufferGeometry[] } {
  const tufted = (w: number, h: number) => kit.deform(kit.refine(kit.bevelBox(w, h, 0.09, { bevel: 0.025, segments: 2 }), 0.055), (p) => { if (p.z > 0) p.z -= 0.014 * (Math.max(0, Math.cos((p.x / 0.13) * Math.PI * 2)) * Math.max(0, Math.cos((p.y / 0.13) * Math.PI * 2))) ** 3; });
  const back = kit.place(tufted(0.46, 0.5), { at: [x, y + 0.29, z - 0.2], rotate: [-9, 0, 0] }), cushion = kit.place(tufted(0.46, 0.42), { at: [x, y - 0.04, z], rotate: [-90, 0, 0] });
  const box = kit.place(kit.bevelBox(0.44, y - 0.085 - FLOOR, 0.38), { at: [x, (y - 0.085 + FLOOR) / 2, z] }), frame = kit.place(kit.bevelBox(0.5, 0.56, 0.03, { bevel: 0.01 }), { at: [x, y + 0.29, z - 0.262], rotate: [-9, 0, 0] });
  return { leather: [back, cushion], wood: [box, frame], brass: [kit.tube([[x - 0.23, y + 0.5, z - 0.275], [x - 0.2, y + 0.585, z - 0.285], [x + 0.2, y + 0.585, z - 0.285], [x + 0.23, y + 0.5, z - 0.275]], 0.009, { radial: 8, bend: 0.04 })] };
}

function steering(kit: Kit): { iron: BufferGeometry[]; brass: BufferGeometry[]; wood: BufferGeometry[] } {
  const at: V3 = [0, 1.665, 0.5], tilt: V3 = [-52, 0, 0], lean = (g: BufferGeometry) => kit.place(g, { at, rotate: tilt });
  const rim = lean(kit.tube(kit.ring(0.165, 48), 0.0125, { closed: true, radial: 10 })), spokes = kit.ring(0.155, 5).map((p) => lean(kit.tube([[0, 0, -0.01], p], 0.0065, { radial: 7 }))), hub = lean(turned([[0, -0.03], [0.03, -0.028], [0.034, 0.008], [0.02, 0.02], [0, 0.022]], { segments: 20 }));
  const levers = [-0.27, 0.25, 0.31].map((x, i) => kit.tube([[x, FLOOR, 0.42], [x, 1.42, 0.44 + i * 0.03], [x * 0.98, 1.6 + i * 0.02, 0.36 + i * 0.05]], 0.0095, { radial: 8, bend: 0.06 })), knobs = [-0.27, 0.25, 0.31].map((x, i) => kit.place(kit.lathe([[0, -0.024], [0.018, -0.016], [0.023, 0.004], [0.014, 0.022], [0, 0.026]], { segments: 16 }), { at: [x * 0.98, 1.615 + i * 0.02, 0.356 + i * 0.05] }));
  const desk = kit.place(kit.extrude([[-0.52, 0], [0.52, 0], [0.47, 0.17], [-0.47, 0.17]], { depth: 0.05, bevel: 0.006, center: true }), { at: [0, 1.56, 0.8], rotate: [-24, 0, 0] });
  const dials = [-0.24, 0, 0.24].map((x) => kit.place(kit.lathe([[0.036, 0], [0.047, 0], [0.047, 0.014], [0.036, 0.018]], { segments: 26 }), { at: [x, 1.647, 0.733], rotate: [66, 180, 0] }));
  return { iron: [kit.tube([at, [0, 1.3, 0.74], [0, FLOOR, 0.76]], 0.02, { radial: 12, bend: 0.08 }), ...levers], brass: [...spokes, hub, ...dials], wood: [rim, desk, ...knobs] };
}

export function innen(kit: Kit): Object3D[] {
  const seats = [seat(kit, SEATS.back), seat(kit, SEATS.front)], wheel = steering(kit);
  const floor = [-0.2, -0.1, 0, 0.1, 0.2].map((x, i) => kit.place(kit.board(1.9, 0.095, 0.025, { tone: i % 2 ? 0.1 : -0.15 }), { at: [x * 1.0, FLOOR - 0.013, 0], rotate: [-90, 0, 90] }));
  const grips = [1, -1].map((s) => kit.tube([[s * 0.5, 2.27, -0.5], [s * 0.44, 2.2, -0.42], [s * 0.44, 2.2, -0.22], [s * 0.5, 2.27, -0.14]], 0.008, { radial: 7, bend: 0.03 }));
  return [
    kit.mesh(kit.paintWear(kit.merge(...seats.flatMap((s) => s.leather)), { amount: 0.8, radius: 0.04 }), "leder"),
    kit.mesh(kit.merge(...seats.flatMap((s) => s.wood), ...floor, ...wheel.wood), "holz-dunkel"),
    kit.mesh(kit.merge(...seats.flatMap((s) => s.brass), ...wheel.brass, ...grips), "messing"), kit.mesh(cast(kit.merge(...wheel.iron), { wear: 0.8 }), "gusseisen"),
    kit.marker("anchor", "gefaehrt-sitz-hinten", SEATS.back), kit.marker("anchor", "gefaehrt-sitz-vorn", SEATS.front), kit.marker("anchor", "gefaehrt-steuer", [0, 1.76, 0.47]), kit.marker("light", "gefaehrt-innen", [0, 2.24, 0.02]),
  ];
}
