// Tafel an der Wand mit Haken: gemeinsam für Werkzeugwand und Schattenbrett. Ursprung ist die Wandfläche auf Bodenhöhe.
import type { BufferGeometry, Object3D } from "three";
import type { MaterialName } from "../../src/materials/names.ts";
import type { Kit, V2, V3 } from "../kit/index.ts";
import type { Tool } from "./tools.ts";

/** Vorderseite des Bretts und Abstand der Werkzeuge von der Wand. */
export const BOARD = 0.02, HANG = 0.054;

/** Haken aus Rundstahl: aus dem Brett heraus, vorn hochgebogen. */
export const hook = (kit: Kit, [x, y]: V2, reach = HANG + 0.012, board = BOARD): BufferGeometry => kit.merge(
  kit.tube([[x, y, board - 0.004], [x, y, reach], [x, y + 0.014, reach + 0.002]], 0.0034, { bend: 0.008, bendSegments: 2, radial: 6 }),
  kit.place(kit.lathe([[0, 0], [0.0085, 0], [0.0075, 0.0035], [0, 0.0035]], { segments: 8, bevel: 0 }), { at: [x, y, board - 0.0005], rotate: [90, 0, 0] }),
);

/** Tafel mit Rahmen: Brett aus drei Planken, Leisten auf Gehrung, vier Schrauben. */
export function panel(kit: Kit, w: number, from: number, to: number, planks: number, tone = 0.1): Object3D[] {
  const h = to - from, y = (from + to) / 2, frame = 0.034, each = (h - frame) / planks;
  const boards = Array.from({ length: planks }, (_, i) => kit.place(kit.bevelBox(w - frame, each - 0.002, 0.014, { bevel: 0.0015, rim: 0 }), { at: [0, from + frame / 2 + each * (i + 0.5), 0.012] })).map((g, i) => kit.paint(g, { tone: tone + [0.05, -0.07, 0.1, 0][i % 4], wear: 0 }));
  for (const g of boards) g.userData.painted = true;
  const bar = (l: number) => kit.extrude([[-l / 2, 0], [l / 2, 0], [l / 2 - frame, frame], [-l / 2 + frame, frame]], { depth: 0.03, bevel: 0.006, segments: 2, rim: 0 });
  const bars = kit.merge(kit.place(bar(w), { at: [0, from, 0] }), kit.place(bar(w), { at: [0, to, 0], rotate: [0, 0, 180] }), kit.place(bar(h), { at: [w / 2, y, 0], rotate: [0, 0, 90] }), kit.place(bar(h), { at: [-w / 2, y, 0], rotate: [0, 0, -90] }));
  bars.userData.painted = true;
  kit.paint(bars, { wear: 0.9, where: ([x, py, z], n) => (Math.max(...n.map(Math.abs)) < 0.95 ? 0.4 + kit.noise(x * 7, py * 7, z * 9, 5) * 0.9 : 0) });
  const screws = kit.rivets([-1, 1].flatMap((s) => [-1, 1].map((t): V3 => [s * (w / 2 - frame / 2), y + t * (h / 2 - frame / 2), 0.03])), { radius: 0.0075, style: "round", segments: 8, height: 0.003 });
  return [kit.mesh(kit.merge(boards), "holz"), kit.mesh(bars, "holz-dunkel"), kit.mesh(screws, "messing")];
}

/** Stellt Werkzeuge an ihre Plätze und fasst sie nach Material zusammen. */
export function hang(kit: Kit, tools: readonly (readonly [Tool, V3, number])[]): Object3D[] {
  const by = new Map<MaterialName, BufferGeometry[]>();
  for (const [tool, at, turn] of tools) for (const [g, material] of tool) by.set(material, [...(by.get(material) ?? []), kit.place(g, { at, rotate: [0, 0, turn] })]);
  return [...by].map(([material, all]) => kit.mesh(kit.merge(all), material));
}
