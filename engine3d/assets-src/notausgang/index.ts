// Über der Tür zum Foyer: Notausgangsschild mit Laufmännchen und darüber das Plakat „Ein Stück in zwei Dateiformaten“, eine Maske in
// geschweiften Klammern. Beides sitzt auf der linken Schrägwand, mittig im Stuckbogen. Die Tür selbst ist tuer-buehne.
import { Group, type BufferGeometry } from "three";
import { defineAsset, type Kit } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";
import { strip } from "../buehne-huelle/leiste.ts";
import { DOOR, own, WALLS } from "../buehne-huelle/plan.ts";
import { mask } from "./maske.ts";
import { lettering } from "./schrift.ts";

const SIGN = { y: 2.93, w: 0.54, h: 0.22 }, POSTER = { y: 3.8, w: 0.69, h: 0.88 };

/** Strichzug mit runden Enden, liegt auf z = 0. Flache Knicke (`soft`) brauchen keine eigene Scheibe. */
function stroke(kit: Kit, points: readonly V2[], width: number, depth: number, soft = false): BufferGeometry[] {
  const dot = kit.place(kit.lathe([[width / 2, 0], [width / 2, depth], [0, depth]], { segments: 8, bevel: 0 }), { up: [0, 0, 1] });
  return points.flatMap(([x, y], i) => {
    const next = points[i + 1], round = soft && i > 0 && next ? [] : [kit.place(dot, { at: [x, y, 0] })];
    if (!next) return round;
    const dx = next[0] - x, dy = next[1] - y;
    return [...round, kit.place(kit.bevelBox(Math.hypot(dx, dy) + (soft ? width * 0.3 : 0), width, depth, { bevel: 0 }), { at: [x + dx / 2, y + dy / 2, depth / 2], rotate: [0, 0, (Math.atan2(dy, dx) * 180) / Math.PI] })];
  });
}

function sign(kit: Kit) {
  const { w, h } = SIGN, k = w / 68, at = (x: number, y: number): V2 => [(x - 270) * k, (470 - y) * k];
  const ring = kit.extrude({ outline: kit.rect(w + 0.03, h + 0.03, 0.022, 3), holes: [kit.rect(w - 0.012, h - 0.012, 0.012, 3)] }, { depth: 0.05, bevel: 0.004, segments: 1, rim: 0 });
  const case_ = [ring, kit.place(kit.bevelBox(w + 0.01, h + 0.01, 0.026, { bevel: 0 }), { at: [0, 0, 0.014] }), ...[-1, 1].map((s) => kit.place(kit.bevelBox(0.03, 0.05, 0.03, { bevel: 0.004, segments: 1, rim: 0 }), { at: [s * w * 0.33, h / 2 + 0.03, 0.02] }))];
  const glass = kit.extrude(kit.rect(w - 0.014, h - 0.014, 0.011, 3), { depth: 0.008, bevel: 0.002, segments: 1, rim: 0 });
  // Laufmännchen und Pfeil, Punkte aus dem Original
  const lines: V2[][] = [[at(252, 466), at(248, 474), at(253, 477), at(254, 482)], [at(248, 474), at(245, 478), at(240, 479)], [at(259, 468), at(256, 471), at(251, 468), at(246, 467), at(243, 470)], [at(266, 470), at(292, 470)], [at(285, 464), at(292, 470), at(285, 476)]];
  const head = kit.place(kit.lathe([[0.02, 0], [0.02, 0.003], [0, 0.003]], { segments: 14, bevel: 0 }), { at: [...at(254.5, 461.5), 0], up: [0, 0, 1] });
  return { iron: case_, glass, ink: [...lines.flatMap((l) => stroke(kit, l, 2.9 * k, 0.003)), head].map((g) => kit.place(g, { at: [0, 0, 0.0445] })) };
}

function poster(kit: Kit) {
  const { w, h } = POSTER, k = w / 88, at = (x: number, y: number): V2 => [(x - 402) * k, (302 - y) * k], corners: V2[] = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];
  const rail = kit.paint(kit.paintWear(kit.uv(strip(corners, [[0, 0], [0.002, 0.02], [0.012, 0.03], [0.03, 0.026], [0.038, 0.014], [0.05, 0.01], [0.05, 0]], { closed: true, step: 0.3 }), "grain", { along: "y" }), { amount: 0.8 }), { tone: 0.1 });
  const line = kit.paint(strip([[-w / 2 + 0.05, -h / 2 + 0.05], [w / 2 - 0.05, -h / 2 + 0.05], [w / 2 - 0.05, h / 2 - 0.05], [-w / 2 + 0.05, h / 2 - 0.05]], [[0, 0.009], [0.002, 0.013], [0.007, 0.013], [0.009, 0.007]], { closed: true }), { wear: 0.3 });
  // Papier: leicht gewellt, unten rechts hat sich die Ecke gelöst. Es liegt vor dem Rahmengrund und schlägt nirgends durch
  const curl = (g: BufferGeometry) => kit.deform(g, (p) => { const d = Math.max(0, p.x / (w / 2) - (p.y + h / 2) / 0.22 - 0.35); p.z += 0.0015 * Math.sin(p.x * 9 + p.y * 5) + 0.05 * d * d; p.x -= 0.02 * d * d; p.y += 0.02 * d * d; });
  const sheet = curl(kit.paint(kit.paint(kit.refine(kit.place(kit.bevelBox(w - 0.104, h - 0.104, 0.002, { bevel: 0 }), { at: [0, 0, 0.007] }), 0.16), { tone: -0.62 }), { wear: 0.5, where: ([x, y]) => Math.max(0, 1 - Math.abs(y - 0.05) / 0.012) * kit.noise(x * 9, 3, 0) }));
  // Geschweifte Klammern: jede Hälfte ein Zug, Maße aus dem Original
  const brace = (s: 1 | -1): V2[] => [[418, 270], [424, 270.5], [427.4, 273.5], [428, 280], [428, 290], [429.4, 295], [434, 298], [429.4, 301], [428, 306], [428, 316], [427.4, 322.5], [424, 325.5], [418, 326]].map(([x, y]) => at(402 + s * (x - 402), y));
  const face = mask(28 * k, true), bars: V2[][] = [[at(377, 345.5), at(427, 345.5)]];
  const title = kit.place(lettering(kit, "EIN STÜCK", { height: 0.045, depth: 0.003 }), { at: [...at(402, 338.5), 0.0075] });
  const print = [...[-1, 1].flatMap((s) => stroke(kit, brace(s as 1 | -1), 3.6 * k, 0.003, true)), ...bars.flatMap((l) => stroke(kit, l, 2.4 * k, 0.003)), kit.place(kit.extrude(face, { depth: 0.004, bevel: 0 }), { at: [0, 0.02, 0] })].map((g) => kit.place(g, { at: [0, 0, 0.0075] }));
  return { rail, line, sheet, print: kit.paint(kit.merge(title, ...print), { tone: 0.6 }) };
}

export default defineAsset({
  id: "notausgang",
  budget: { triangles: 4000, size: [0.35, 1.44, 0.63], tolerance: 0.06 },
  build(kit) {
    kit.ambient({ growth: 0, detail: 0, distance: 0.08, ground: false, wall: false });
    const s = sign(kit), p = poster(kit), shift = (y: number) => (g: BufferGeometry) => kit.place(g, { at: [0, y, 0] }), low = shift(SIGN.y), tilt = (g: BufferGeometry) => kit.place(g, { at: [0, POSTER.y, 0.001], rotate: [0, 0, -0.9] });
    const glow = kit.mesh(kit.place(s.glass, { at: [0, SIGN.y, 0.0355] }), "leuchten-gruen"), wall = new Group(), { at, turn } = WALLS.left, a = (turn * Math.PI) / 180;
    glow.userData.glow = 0.62;
    wall.position.set(at[0] + Math.cos(a) * DOOR.at, 0, at[1] - Math.sin(a) * DOOR.at); wall.rotation.y = a;
    const ink = kit.paint(kit.merge(...s.ink.map(low)), { tone: -1 });
    wall.add(
      kit.mesh(kit.merge(...s.iron.map(low)), "gusseisen"), glow, kit.mesh(own(kit.merge(ink, tilt(p.rail))), "holz-dunkel"),
      kit.mesh(own(tilt(p.line)), "gold"), kit.mesh(own(tilt(p.sheet)), "pappe"),
      // Eigener Knoten, sonst säumt jeden Buchstaben ein dunkler Fleck
      kit.pivot("plakat-druck", [0, 0, 0], kit.mesh(own(tilt(p.print)), "pappe")),
      kit.marker("light", "notausgang", [0, SIGN.y - 0.02, 0.12] as V3, [0, -0.5, 1]),
    );
    return kit.group(wall);
  },
});
