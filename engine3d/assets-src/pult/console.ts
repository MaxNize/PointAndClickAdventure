// Gehäuse des Pults: Guss mit schräger Fläche, Schaltplatte, Buchstaben, hinten offen mit Klemmen und Kabelbaum.
import type { BufferGeometry, Object3D } from "three";
import type { Kit, V2, V3 } from "../kit/index.ts";
import { hexes, studs, worn } from "../kit/switchgear.ts";
import { nuts } from "../siegelpresse/parts.ts";
import { halfWidth, LEVER, onPanel, PANEL, PROFILE, STATIONS, WIDTH } from "./layout.ts";

const SLOPE: V3 = [0, Math.sin((PANEL.tilt * Math.PI) / 180), Math.cos((PANEL.tilt * Math.PI) / 180)];
/** Legt eine Form, die für die XY-Ebene gebaut ist, auf die Schräge: ihr Ursprung kommt nach (u, v, w). */
export const lay = (kit: Kit, g: BufferGeometry, u: number, v: number, w: number) => kit.place(g, { at: onPanel(u, v, w), rotate: [-PANEL.tilt, 0, 0] });

function body(kit: Kit): BufferGeometry {
  const w = WIDTH.bottom * 2, shell = kit.place(kit.extrude(PROFILE.map(([z, y]): V2 => [-z, y]), { depth: w, bevel: 0.012, segments: 2, rim: 0, center: true, round: 0.006 }), { rotate: [0, 90, 0] });
  kit.deform(shell, (p) => { p.x *= halfWidth(p.y) / WIDTH.bottom; });
  return kit.csg.cut(shell, [
    ...STATIONS.map(({ x }) => lay(kit, kit.extrude(kit.rect(0.127, 0.352, 0.02), { depth: 0.17, bevel: 0 }), x, LEVER.v, -0.14)),
    // Hinten offen: dort sitzen Klemmen und Kabelbaum
    kit.place(kit.extrude(kit.rect(1.3, 0.72, 0.03), { depth: 0.2, bevel: 0 }), { at: [0, 0.6, -0.4] }),
    // Flache Felder in den Seiten
    ...[-1, 1].map((s) => kit.place(kit.extrude([[-0.13, 0.17], [0.3, 0.17], [0.3, 1.03], [0.15, 1.03], [-0.13, 0.4]].map(([z, y]): V2 => [z, y]), { depth: 0.05, bevel: 0, round: 0.025 }), { at: [s * 0.77 + (s > 0 ? 0 : -0.05), 0, 0], rotate: [0, 90, 0] })),
  ]);
}

/** Schaltplatte, heller als das Gehäuse, aufgeschraubt. Um jeden Hebel sitzt ein eigenes Blech, so bleibt der Schatten der Schlitze dort. */
function plate(kit: Kit): Object3D[] {
  const h = PANEL.half - 0.03, edge = (v: number) => halfWidth(PANEL.y + v * SLOPE[2]) - 0.045;
  const outline: V2[] = [[-edge(-h), -h], [edge(-h), -h], [edge(h), h], [-edge(h), h]];
  const holes = STATIONS.map(({ x }) => kit.rect(0.264, 0.482, 0.02, 2).map(([u, v]): V2 => [u + x, v + LEVER.v]));
  const g = kit.extrude({ outline: kit.roundCorners(outline, 0.022, { segments: 3 }), holes }, { depth: PANEL.plate + 0.003, bevel: 0.004, segments: 1, rim: 0 });
  const module = kit.extrude({ outline: kit.rect(0.26, 0.478, 0.018, 2), holes: [kit.rect(0.127, 0.352, 0.02, 2)] }, { depth: PANEL.plate + 0.001, bevel: 0.003, segments: 1, rim: 0 });
  const at = (s: number, v: number): V3 => onPanel(s * (edge(v) - 0.035), v, PANEL.plate - 0.001);
  return [
    kit.mesh(lay(kit, worn(g, { wear: 0.9, tone: 0.28, flats: [[0.0774, 1, 0], [1, 0.0774, 0]] }), 0, 0, -0.003), "gusseisen"),
    ...STATIONS.map(({ x }) => kit.mesh(lay(kit, worn(module.clone(), { wear: 0.7, tone: 0.2 }), x, LEVER.v, -0.003), "gusseisen")),
    kit.mesh(kit.rivets([at(-1, h - 0.035), at(1, h - 0.035), at(-1, -h + 0.035), at(1, -h + 0.035)], { radius: 0.017, style: "slot", up: SLOPE, segments: 12 }), "messing"),
  ];
}

/** Rahmen um den Schlitz und Schild mit Buchstaben. */
function station(kit: Kit, x: number, letter: string): Object3D[] {
  const frame = kit.extrude({ outline: kit.rect(0.235, 0.452, 0.03, 3), holes: [kit.rect(0.118, 0.342, 0.022, 2)] }, { depth: 0.016, bevel: 0.005, segments: 1, rim: 0 });
  const v = -0.268, sign = kit.extrude(kit.rect(0.17, 0.166, 0.018, 3), { depth: 0.01, bevel: 0 }), border = kit.extrude({ outline: kit.rect(0.182, 0.178, 0.024, 2), holes: [kit.rect(0.158, 0.154, 0.014, 2)] }, { depth: 0.017, bevel: 0.004, segments: 1, rim: 0 });
  const bolts = [-1, 1].flatMap((a) => [-1, 1].map((b): V3 => onPanel(x + a * 0.09, LEVER.v + b * 0.2, PANEL.plate + 0.015)));
  return [
    kit.mesh(lay(kit, worn(frame, { wear: 1 }), x, LEVER.v, PANEL.plate - 0.001), "gusseisen"),
    kit.mesh(hexes(bolts, 0.009, SLOPE), "messing"),
    kit.mesh(lay(kit, worn(sign, { tone: -0.35, wear: 0 }), x, v, PANEL.plate - 0.001), "tafel"),
    kit.mesh(lay(kit, border, x, v, PANEL.plate - 0.001), "messing"),
    kit.mesh(lay(kit, kit.text7(letter, { height: 0.112, depth: 0.008, weight: 0.19, bevel: 0.002 }), x, v - 0.056, PANEL.plate + 0.008), "gold"),
    // Marken an der unteren Raste, die oberen leuchten (levers.ts)
    kit.mesh(lay(kit, kit.merge(...[-1, 1].map((s) => kit.place(kit.bevelBox(0.034, 0.012, 0.006, { bevel: 0.002, segments: 1 }), { at: [s * 0.088, 0, 0] }))), x, LEVER.v - 0.13, PANEL.plate + 0.016), "kupfer"),
  ];
}

/** Rückseite: Klemmleiste auf Schiefer, von jedem Hebel und jeder Lampe Adern in einen geschnürten Baum. */
function back(kit: Kit): Object3D[] {
  const z = -0.2, xs = Array.from({ length: 11 }, (_, i) => -0.5 + i * 0.1), trunk = 0.36;
  const wires = xs.map((x, i): V3[] => { const y = trunk + 0.012 * (i % 3), down: V3[] = [[x, 0.66, z - 0.03], [x, 0.63, z - 0.055], [x + 0.03, y + 0.05, z - 0.05], [x + 0.09, y, z - 0.035]]; return down; });
  return [
    kit.mesh(kit.place(kit.bevelBox(1.18, 0.13, 0.02, { bevel: 0.003, rim: 0 }), { at: [0, 0.72, z] }), "tafel"),
    kit.mesh(studs(xs.flatMap((x): V3[] => [[x, 0.755, z - 0.01], [x, 0.685, z - 0.01]]), 0.013, [0, 0, -1]), "messing"),
    kit.mesh(kit.merge(...xs.filter((_, i) => i % 3).map((x) => kit.place(kit.bevelBox(0.012, 0.075, 0.005, { bevel: 0 }), { at: [x, 0.72, z - 0.012] }))), "kupfer"),
    kit.mesh(kit.merge(...wires.map((path) => kit.tube(path, 0.0055, { bend: 0.025, bendSegments: 1, radial: 3 })), ...xs.map((x) => kit.tube([[x, 0.77, z - 0.02], [x, 0.8, z - 0.03], [x * 0.96, 0.9, z + 0.02]], 0.0055, { radial: 3 })),
      kit.tube([[-0.5, trunk, z - 0.03], [0.55, trunk - 0.01, z - 0.03], [0.62, trunk + 0.06, z - 0.05], [0.7, 0.45, -0.2], [0.77, 0.5, -0.15]], 0.024, { bend: 0.06, bendSegments: 3, radial: 7 })), "gummi"),
    kit.mesh(kit.merge(...[-0.4, -0.2, 0, 0.2, 0.4].map((x) => kit.place(kit.lathe([[0.022, -0.006], [0.028, -0.006], [0.028, 0.006], [0.022, 0.006]], { segments: 7, bevel: 0 }), { at: [x, trunk - 0.004, z - 0.03], rotate: [0, 0, 90] }))), "leder"),
  ];
}

export function console_(kit: Kit): Object3D[] {
  const plinth = kit.place(kit.bevelBox(WIDTH.plinth * 2, 0.1, 0.76, { bevel: 0.012, segments: 2, rim: 0 }), { at: [0, 0.05, 0] });
  const feet = [-0.6, -0.3, 0, 0.3, 0.6].map((x): V3 => [x, 0.099, 0.342]);
  const gland = kit.lathe([[0, 0], [0.05, 0], [0.05, 0.012], [0.036, 0.016], [0.036, 0.045], [0.029, 0.052], [0, 0.052]], { segments: 14, bevel: 0 });
  return [
    kit.mesh(worn(body(kit), { tone: 0.1, wear: 0.9, flats: [SLOPE, [0, 0.872, 0.489], [0.997, 0.077, 0], [0, 0.918, -0.397]] }), "gusseisen"),
    kit.mesh(worn(plinth, { wear: 0.9, tone: -0.1 }), "gusseisen"),
    kit.mesh(nuts(kit, feet, 0.013, [0, 1, 0]), "nietenstahl"),
    ...plate(kit), ...STATIONS.flatMap(({ x, letter }) => station(kit, x, letter)), ...back(kit),
    // Kabelverschraubung rechts, hier geht das Kabel zum Hauptschalter ab
    kit.mesh(kit.place(gland, { at: [halfWidth(0.5) - 0.004, 0.5, -0.15], rotate: [0, 0, -90] }), "messing"),
  ];
}
