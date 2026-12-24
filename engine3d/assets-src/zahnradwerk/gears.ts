// Räder und ihr Lager: großes Rad mit Kurbelzapfen und Gegengewicht, kleines Rad, Ständer, Arm, Lager mit Ölern.
import type { BufferGeometry, Object3D } from "three";
import { cast, nuts, oiler, turned } from "../kit/fittings.ts";
import type { Kit, V2, V3 } from "../kit/index.ts";
import { BIG, CRANK, ECCENTRIC, PAIR, pinAt, SHAFT, SHAFT2, SMALL, Z } from "./layout.ts";

const RAD = Math.PI / 180, front = Z.gear + BIG.width / 2;
/** Zahnflanken laufen blank, Kanten wie bei jedem Guss. */
const toothed = (g: BufferGeometry, pitch: number, m: number) => cast(g, { axis: 2, wear: 0.95, tone: 0.1, rubbed: ([x, y], n) => { const r = Math.hypot(x, y); return Math.abs(n[2]) < 0.3 && r > pitch - m * 0.7 ? 0.5 * Math.min(1, (r - pitch + m * 0.7) / m) : 0; } });
/** Ringstück um die Welle, Winkel in Grad. */
const sector = (r0: number, r1: number, from: number, to: number, n = 10): V2[] => { const at = (i: number, r: number): V2 => { const a = (from + ((to - from) * i) / n) * RAD; return [Math.cos(a) * r, Math.sin(a) * r]; }; return [...Array.from({ length: n + 1 }, (_, i) => at(i, r1)), ...Array.from({ length: n + 1 }, (_, i) => at(n - i, r0))]; };

function bigWheel(kit: Kit): Object3D {
  const pin = pinAt(CRANK, 0), end = pinAt(ECCENTRIC, 0), [px, py] = [pin[0] - SHAFT[0], pin[1] - SHAFT[1]], [ex, ey] = [end[0] - SHAFT[0], end[1] - SHAFT[1]];
  const at = (g: BufferGeometry, x: number, y: number, z = 0) => kit.place(g, { at: [x, y, z] }), length = Math.hypot(ex - px, ey - py), arm = (Math.atan2(ey - py, ex - px) * 180) / Math.PI;
  // Gegenkurbel: sitzt auf dem Zapfen und trägt den zweiten, kleineren Zapfen für die Schieberstange
  const web = kit.place(kit.extrude(kit.roundCorners([[-0.034, -0.032], [length + 0.024, -0.022], [length + 0.024, 0.022], [-0.034, 0.032]], 0.02, { segments: 3 }), { depth: 0.018, bevel: 0.003, segments: 1, rim: 0 }), { rotate: [0, 0, arm], at: [px, py, Z.crank - 0.009] });
  return kit.pivot("rad-gross", [SHAFT[0], SHAFT[1], 0],
    kit.mesh(toothed(at(kit.gear({ ...BIG, spokes: 6, hub: [0.108, 0.12] }), 0, 0, Z.gear), 0.59, BIG.module), "gusseisen"),
    // Nabe des Kurbelzapfens auf der Speiche, gegenüber das Gegengewicht zwischen Nabe und Kranz
    kit.mesh(cast(at(turned([[0, Z.gear], [0.056, Z.gear], [0.056, front + 0.014], [0.046, front + 0.026], [0, front + 0.026]], { segments: 22 }), px, py), { axis: 2 }), "gusseisen"),
    kit.mesh(cast(at(kit.extrude(sector(0.3, 0.496, CRANK.angle + 180 - 37, CRANK.angle + 180 + 37), { depth: BIG.width * 0.86, bevel: 0.007, segments: 1, rim: 0, round: 0.012, center: true }), 0, 0, Z.gear), { axis: 2 }), "gusseisen"),
    kit.mesh(at(nuts([[0.37, 0, 0], [0.37, 0.12, 0], [0.37, -0.12, 0]].map(([x, y]): V3 => { const a = (CRANK.angle + 180) * RAD; return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a), 0]; }), 0.016, [0, 0, 1], 0.004), 0, 0, Z.gear + BIG.width * 0.43), "stahl-blank"),
    kit.mesh(at(turned([[0, front], [0.021, front], [0.021, Z.crank], [0, Z.crank]], { segments: 14 }), px, py), "stahl-blank"),
    kit.mesh(cast(web, { axis: 2 }), "stahl-blank"),
    kit.mesh(kit.merge(at(turned([[0, Z.crank], [0.012, Z.crank], [0.012, Z.link + 0.013], [0, Z.link + 0.013]], { segments: 12 }), ex, ey), at(turned([[0, Z.link + 0.01], [0.017, Z.link + 0.01], [0.017, Z.link + 0.017], [0, Z.link + 0.02]], { segments: 6 }), ex, ey), at(turned([[0, Z.crank + 0.008], [0.024, Z.crank + 0.008], [0.024, Z.crank + 0.014], [0.012, Z.crank + 0.019], [0, Z.crank + 0.019]], { segments: 6 }), px, py)), "messing"),
    // Wellenkappe mit Körnerpunkt außerhalb der Mitte: Daran sieht man die Drehung auch von Weitem
    kit.mesh(turned([[0, 0.036], [0.062, 0.036], [0.062, 0.046], [0.052, 0.054], [0.03, 0.056], [0.026, 0.064], [0, 0.064]], { segments: 20 }), "messing"),
    kit.mesh(at(turned([[0, 0.05], [0.0095, 0.05], [0.0095, 0.058], [0, 0.061]], { segments: 10 }), 0.0402 * Math.cos(-30 * RAD), 0.0402 * Math.sin(-30 * RAD)), "stahl-blank"),
  );
}

function smallWheel(kit: Kit): Object3D {
  const holes = Array.from({ length: 5 }, (_, i): V2[] => { const a = (i / 5) * 2 * Math.PI + 0.3; return kit.circle(0.05, 14, [Math.cos(a) * 0.168, Math.sin(a) * 0.168]); });
  const wheel = kit.place(kit.extrude({ outline: kit.gearOutline(SMALL), holes }, { depth: SMALL.width, bevel: 0.0033, segments: 1, rim: 0, center: true }), { rotate: [0, 0, PAIR.turn], at: [0, 0, Z.gear] });
  return kit.pivot("rad-klein", [SHAFT2[0], SHAFT2[1], 0],
    kit.mesh(toothed(wheel, 0.295, SMALL.module), "gusseisen"),
    kit.mesh(cast(turned([[0.02, Z.gear - 0.06], [0.076, Z.gear - 0.06], [0.076, Z.gear + 0.055], [0.066, Z.gear + 0.065], [0.02, Z.gear + 0.065]], { segments: 24 }), { axis: 2 }), "gusseisen"),
    kit.mesh(turned([[0, 0.04], [0.045, 0.04], [0.045, 0.052], [0.036, 0.058], [0.02, 0.06], [0.017, 0.067], [0, 0.067]], { segments: 22 }), "messing"),
    kit.mesh(kit.place(turned([[0, 0.05], [0.0075, 0.05], [0.0075, 0.06], [0, 0.063]], { segments: 10 }), { at: [0.03, 0, 0] }), "stahl-blank"),
  );
}

/** Ständer, Arm und Lager. Der Arm ist ein Rahmen mit dünnem Steg, wie gegossen. */
function stand(kit: Kit): Object3D[] {
  const depth = Z.column - Z.back, [sx, sy] = SHAFT, y0 = 0.115;
  const head = Array.from({ length: 12 }, (_, i): V2 => { const a = (-28 + (236 * i) / 11) * RAD; return [sx + Math.cos(a) * 0.118, sy + Math.sin(a) * 0.118]; });
  const body: V2[] = [[-0.2, y0], [0.2, y0], ...head], panel: V2[] = [[-0.138, 0.3], [0.138, 0.3], [0.078, 1.9], [-0.078, 1.9]];
  const block = (w: number, y: number, h: number, d: number, bevel: number) => kit.place(kit.bevelBox(w, h, d, { bevel, rim: 0 }), { at: [0, y, 0] });
  // Arm: Umriss aus zwei Kreisen und ihren Tangenten
  const [dx, dy] = PAIR.at, dir = Math.atan2(dy, dx), [r0, r1] = [0.1, 0.082], arcTo = (c: V2, r: number, from: number, to: number, n: number): V2[] => Array.from({ length: n + 1 }, (_, i): V2 => { const a = dir + (from + ((to - from) * i) / n) * RAD; return [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r]; });
  const outline = (by: number) => [...arcTo(SHAFT2, r1 - by, -91, 91, 7), ...arcTo(SHAFT, r0 - by, 91, 269, 7)];
  const inner = (() => { const across = dir + Math.PI / 2, p = (along: number, side: number): V2 => [sx + dx * along - Math.sin(dir) * 0 + Math.cos(across) * side, sy + dy * along + Math.sin(across) * side]; return [p(0.16, -0.062), p(0.84, -0.052), p(0.84, 0.052), p(0.16, 0.062)]; })();
  const bearing = (c: V2, r: number, z0: number, z1: number) => kit.place(turned([[0, z0], [r, z0], [r, z1 - 0.008], [r - 0.008, z1], [0, z1]], { segments: 20 }), { at: [c[0], c[1], 0] });
  const oil = [oiler(0.021), oiler(0.018)], cups: V3[] = [[sx, sy + 0.116, -0.165], [SHAFT2[0], SHAFT2[1] + 0.08, -0.15]];
  return [
    kit.mesh(cast(block(0.65, 0.03, 0.06, 0.5, 0.01), { wear: 0.95 }), "gusseisen"), kit.mesh(cast(block(0.54, 0.09, 0.065, 0.42, 0.012), { wear: 0.9 }), "gusseisen"),
    kit.mesh(nuts([[-0.285, 0.059, 0.21], [0.285, 0.059, 0.21], [-0.285, 0.059, -0.21], [0.285, 0.059, -0.21]], 0.019, [0, 1, 0]), "stahl-blank"),
    kit.mesh(cast(kit.place(kit.csg.cut(kit.extrude(body, { depth, bevel: 0.01, segments: 2, rim: 0 }), kit.place(kit.extrude(panel, { depth: 0.1, bevel: 0, round: 0.02 }), { at: [0, 0, depth - 0.028] })), { at: [0, 0, Z.back] }), { axis: 2, wear: 0.9 }), "gusseisen"),
    kit.mesh(cast(kit.place(kit.extrude({ outline: outline(0), holes: [inner] }, { depth: 0.085, bevel: 0.007, segments: 2, rim: 0, round: 0 }), { at: [0, 0, -0.205] }), { axis: 2, wear: 0.9 }), "gusseisen"),
    kit.mesh(kit.place(kit.extrude(inner.map(([x, y]): V2 => [x, y]), { depth: 0.03, bevel: 0 }), { at: [0, 0, -0.178] }), "gusseisen"),
    // Lagerdeckel: vorn und hinten ein Bund aus Messing, oben zwei Schrauben, dazwischen der Öler
    kit.mesh(kit.merge(bearing(SHAFT, 0.066, -0.262, -0.088), bearing(SHAFT2, 0.052, -0.228, -0.086)), "messing"),
    kit.mesh(cast(bearing(SHAFT2, 0.082, -0.215, -0.098), { axis: 2 }), "gusseisen"),
    kit.mesh(nuts([[sx - 0.078, sy + 0.082, -0.165], [sx + 0.078, sy + 0.082, -0.165]], 0.017, [0, 1, 0]), "stahl-blank"),
    kit.mesh(kit.merge(turned([[0, -0.285], [0.041, -0.285], [0.041, -0.06], [0, -0.06]], { segments: 18 }).translate(sx, sy, 0), turned([[0, -0.248], [0.029, -0.248], [0.029, -0.06], [0, -0.06]], { segments: 16 }).translate(SHAFT2[0], SHAFT2[1], 0)), "stahl-blank"),
    kit.mesh(kit.merge(...cups.map((at, i) => kit.place(oil[i].metal, { at }))), "messing"),
    kit.mesh(kit.merge(...cups.map((at, i) => kit.place(oil[i].glass, { at }))), "glas", { castShadow: false }),
  ];
}

export const wheels = (kit: Kit): Object3D[] => [...stand(kit), bigWheel(kit), smallWheel(kit)];
