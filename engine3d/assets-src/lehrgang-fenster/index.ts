// Das Fenster am Ende des Lehrgangs: Werksteinbogen, Eichenkreuz mit Bleisprossen, breite Bank mit Kissen, dahinter der Baum.
// Ursprung: Fenstermitte am Boden, x = 0 ist die Wand, draußen ist +X. Das Kreuz ist der Zeiger der Mittagslinie.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";
import { Foliage } from "../kit/tree.ts";
import type { Kit } from "../kit/types.ts";
import { opening, WINDOW } from "../lehrgang-huelle/measures.ts";
import { rim } from "../zimmer-huelle/plaster.ts";
import { rain, rainClips } from "./rain.ts";
import { fireflies, frost, petals, seasonClips } from "./seasons.ts";
import { tree } from "./tree.ts";

const { half: R, sill: SILL, spring: SPRING, rise: RISE, bar: BAR, sash: SASH, depth: DEPTH } = WINDOW, TOP = SPRING + RISE;
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
/** Von der Ansicht (u nach rechts, Blick von innen) an die Wand: u wird z, die Tiefe wird −x */
const turn = (kit: Kit, g: BufferGeometry, x = 0): BufferGeometry => Object.assign(kit.place(g, { at: [x, 0, 0], rotate: [0, -90, 0] }), { userData: { ...g.userData } });
const crown = (u: number) => { const r = (R ** 2 + RISE ** 2) / (2 * RISE); return TOP - r + Math.sqrt(r ** 2 - u ** 2); };

/** Laibung: bis zum Glas gerade, dahinter weit aufgeschrägt, damit man auch flach von links noch hinaussieht */
function reveal(kit: Kit): BufferGeometry[] {
  const near = rim(opening(), [0.002, -SASH - 0.03]), far = kit.deform(rim(opening(0.03), [-SASH - 0.03, -DEPTH]), (p) => { if (p.z < -DEPTH + 0.01) { p.x *= 1.3; p.y += p.y > 2 ? 0.2 : -0.12; } });
  return [near, far].map((g) => own(turn(kit, kit.paint(kit.refine(g, 0.2), { tone: -0.85, dirt: 0.5 }))));
}
/** Gewände und Bogen aus Werksteinen, jeder anders lang */
function ring(kit: Kit): BufferGeometry[] {
  const random = kit.rng("gewaende-lehrgang"), out: BufferGeometry[] = [], stone = (outline: V2[], proud: number) => out.push(turn(kit, kit.paint(kit.place(kit.extrude(outline, { depth: 0.05 + proud, bevel: 0.01, segments: 1, rim: 0 }), { at: [0, 0, -0.02] }), { tone: -0.95 + random() * 0.45, dirt: 0.5 })));
  for (const s of [-1, 1]) for (let i = 0, n = 7, h = (SPRING - SILL) / n; i < n; i++) {
    const a = R + 0.002, b = R + (i % 2 ? 0.21 : 0.13) + random() * 0.015, x0 = s < 0 ? -b : a, x1 = s < 0 ? -a : b, y = SILL + i * h;
    stone([[x0, y + 0.003], [x1, y + 0.003], [x1, y + h - 0.003], [x0, y + h - 0.003]], random() * 0.014);
  }
  for (let i = 0, n = 9; i < n; i++) {
    const at = (k: number) => 1.02 * R * (1 - (2 * (i + k)) / n), us = [0.985, 0.5, 0.015].map(at), high = i === 4 ? 0.26 : 0.19;
    stone([...us.map((u): V2 => [u, crown(Math.min(R, Math.abs(u))) + 0.002]).reverse(), ...us.map((u): V2 => [u * 1.13, crown(Math.min(R, Math.abs(u))) + high])], i === 4 ? 0.035 : random() * 0.014);
  }
  return out;
}
/** Breite Bank, vorn rund gesessen */
function bench(kit: Kit): BufferGeometry[] {
  const top = kit.refine(kit.bevelBox(0.3, 0.07, 2 * R + 0.44, { bevel: 0.016 }), 0.12), foot = (z: number) => kit.paint(kit.place(kit.bevelBox(0.15, 0.2, 0.16, { bevel: 0.03, segments: 1, rim: 0 }), { at: [-0.06, SILL - 0.17, z] }), { tone: -0.8, dirt: 0.55 });
  kit.paint(top, { tone: -0.75, dirt: 0.5 });
  kit.paint(top, { tone: -0.2, dirt: 0.2, where: ([x, , z]) => Math.max(0, 1 - Math.abs(Math.abs(z) - 0.45) / 0.4) * (x < 0 ? 1 : 0.3) });
  return [own(kit.place(top, { at: [-0.1, SILL - 0.036, 0] })), foot(-0.78), foot(0.78)];
}
/** Kissen in den Ecken der Bank: Hier sitzt man zwischen den Stunden */
const pillow = (kit: Kit, z: number, lean: number): BufferGeometry => kit.place(kit.deform(kit.refine(kit.bevelBox(0.3, 0.3, 0.1, { bevel: 0.04, segments: 3 }), 0.05), (p) => { const k = (1 - (p.x / 0.15) ** 2) * (1 - (p.y / 0.15) ** 2); p.z *= 0.55 + 0.75 * Math.max(0, k); }), { at: [-0.085, SILL + 0.135, z], rotate: [lean, 8 * Math.sign(z), 0] });

/**
 * Breite der flachen Bleiruten in Metern, senkrecht und waagrecht. Als 11 mm dünne Rundstäbe waren sie aus der Standardkamera schmaler als
 * ein Bildpunkt und zerfielen in Punkte. Die senkrechten sieht sie schräg, sie brauchen mehr.
 */
const LEAD = { up: 0.024, across: 0.017 } as const;
function sash(kit: Kit): { wood: BufferGeometry[]; lead: BufferGeometry[] } {
  const frame = kit.place(kit.extrude({ outline: opening(0.004), holes: [opening(-0.05).reverse()] }, { depth: 0.06, bevel: 0.006, segments: 1, rim: 0 }), { at: [0, 0, -SASH - 0.03] });
  const bar = (w: number, h: number, u: number, y: number, d: number) => kit.place(kit.board(w, h, d, { bevel: 0.007, rim: 0, tone: -0.2 }), { at: [u, y, -SASH] });
  const lead = (w: number, h: number, u: number, y: number) => kit.place(kit.bevelBox(w, h, 0.014, { bevel: 0.004, segments: 1, rim: 0 }), { at: [u, y, -SASH] }), rise = (u: number) => crown(Math.abs(u)) - 0.04, inner = R - 0.05;
  const us = [-0.63, -0.32, 0.32, 0.63], ys = [0.93, 1.32, 2.08, 2.46, 2.8];
  return {
    wood: [frame, bar(0.07, TOP - SILL - 0.05, 0, (TOP + SILL) / 2, 0.07), bar(2 * inner, 0.055, 0, BAR, 0.06)].map((g) => turn(kit, g)),
    lead: [...us.map((u) => lead(LEAD.up, rise(u) - SILL - 0.04, u, (rise(u) + SILL + 0.04) / 2)), ...ys.map((y) => lead(2 * inner, LEAD.across, 0, y))].map((g) => turn(kit, kit.paint(g, { tone: -0.3, dirt: 0.2 }))),
  };
}
/** Schnee auf der Bank draußen und ein Rand in den unteren Ecken der Scheiben */
function snow(kit: Kit): BufferGeometry {
  const bank = kit.deform(kit.refine(kit.bevelBox(0.2, 0.1, 2 * R - 0.06, { bevel: 0.035, segments: 3 }), 0.07), (p) => { if (p.y > 0) p.y += 0.05 * (kit.noise(p.z * 3, 1, 2) - 0.3) + 0.07 * Math.abs(p.z) ** 3; });
  return kit.paintColor(kit.paintColor(kit.place(bank, { at: [SASH + 0.14, SILL + 0.05, 0] }), "#9fb2d6", { occlusion: 0 }), "#eef4ff", { occlusion: 0, where: (_, n) => Math.max(0, n[1]) });
}
/** Ein Blatt hat es herein auf die Bank geschafft, zwei kleben am Glas */
function fallen(kit: Kit): BufferGeometry {
  const random = kit.rng("laub-bank"), out = new Foliage();
  for (const at of [[-0.12, SILL + 0.012, -0.52], [0.075, 0.99, -0.42], [0.075, 1.2, 0.5]] as V3[]) out.leaf(at, 0.1, random, [156, 108, 96], 200);
  return out.done();
}

export default defineAsset({
  id: "lehrgang-fenster",
  // Hoch, weil die Fäden des Regens ihr Muster über dem Fenster noch einmal tragen (`CURTAINS`) und die Blüte zwei Fassungen hat
  budget: { triangles: 215000, size: [3.8, 7.9, 4.6], tolerance: 1.4 },
  build(kit) {
    kit.ambient({ distance: 0.3, growth: 0.05, detail: 0.1, ground: false, wall: false });
    const { wood, lead } = sash(kit), far = { castShadow: false };
    return kit.group(
      kit.mesh(own(kit.merge(reveal(kit))), "putz"),
      kit.pivot("gewaende", [0, 0, 0], kit.mesh(kit.merge([...ring(kit), ...bench(kit)]), "putz")),
      kit.mesh(kit.merge(wood), "holz-dunkel"), kit.mesh(kit.merge(lead), "gusseisen"),
      kit.mesh(kit.paint(kit.merge([pillow(kit, -0.72, -16), pillow(kit, 0.74, 14)]), { tone: 0.3 }), "stoff"),
      kit.part("schnee-bank", kit.mesh(snow(kit), "bild", far)), kit.part("blatt-bank", kit.mesh(fallen(kit), "bild", far)), kit.part("eisblumen", frost(kit)),
      rain(kit), petals(kit), fireflies(kit),
      ...tree(kit),
      kit.hotspot("hotspot-fenster", kit.place(kit.bevelBox(0.16, TOP - SILL + 0.15, 2 * R + 0.1, { bevel: 0 }), { at: [-0.05, (TOP + SILL) / 2, 0] })),
    );
  },
  clips: (_, kit) => [...rainClips(kit), ...seasonClips(kit)],
});
