// Kohlenschacht im Kellerflügel (Kapitel 3): eine Eisenklappe in einem gusseisernen Rahmen, hochgeschlagen und verriegelt. Dahinter ist es schwarz.
// Ursprung: Mitte der Standfläche. Die Öffnung zeigt nach -X in den Raum, gebaut ist sie nach +Z und am Ende gedreht.
import type { BufferGeometry } from "three";
import { PlaneGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";
import { hexes, studs, worn } from "../kit/switchgear.ts";
import type { Kit } from "../kit/types.ts";

const WIDE = 0.9, HIGH = 1, DEEP = 0.2;
/** Öffnung: Breite, Unter- und Oberkante. `FRONT` ist die Vorderseite des Rahmens, davor liegt nur die Klappe. */
const HOLE = { w: 0.62, y0: 0.08, y1: 0.5 }, FRONT = 0.078, HINGE = 0.525;
const sides = [-1, 1] as const, midHole = (HOLE.y0 + HOLE.y1) / 2;
const box = (kit: Kit, w: number, h: number, d: number, at: V3, bevel = 0) => kit.place(kit.bevelBox(w, h, d, { bevel, segments: 1, rim: 0 }), { at });
/** Ruß: dicht am Rand der Öffnung, nach oben länger als zur Seite */
const soot = ([x, y]: V3): number => {
  const aside = Math.max(0, Math.abs(x) - HOLE.w / 2), above = Math.max(0, y - HOLE.y1);
  return Math.max(0, 1 - Math.hypot(aside / 0.13, above / 0.42)) ** 0.7;
};
const sooty = (kit: Kit, g: BufferGeometry, by = 1) => kit.paint(g, { dirt: 0.9 * by, tone: -0.75 * by, where: soot });
const ring = (kit: Kit, w: number, h: number, round: number): { outline: V2[]; holes: V2[][] } => {
  const up = (points: V2[], y: number) => points.map(([u, v]): V2 => [u, v + y]);
  return { outline: up(kit.rect(w, h, round, 2), HIGH / 2), holes: [up(kit.rect(HOLE.w, HOLE.y1 - HOLE.y0, 0.03, 3), midHole)] };
};

/** Klappe, um ihr Scharnier nach oben geschlagen: Man sieht die verrußte Innenseite mit Rand und Kreuzrippe */
function flap(kit: Kit) {
  const h = 0.43, w = HOLE.w + 0.03, y = HINGE + h / 2, z = FRONT + 0.002;
  // Vorn ein feines Gitter, sonst bekäme der Rand des Rußes Zacken
  const plate = kit.merge(box(kit, w, h, 0.0075, [0, y, z + 0.0037]), kit.place(new PlaneGeometry(w, h, 12, 10), { at: [0, y, z + 0.008] }));
  const ribs = [box(kit, w - 0.02, 0.022, 0.008, [0, HINGE + 0.02, z + 0.011], 0.002), box(kit, w - 0.02, 0.022, 0.008, [0, HINGE + h - 0.02, z + 0.011], 0.002),
    ...sides.map((s) => box(kit, 0.022, h - 0.06, 0.008, [s * (w / 2 - 0.022), y, z + 0.011], 0.002)), box(kit, 0.026, h - 0.06, 0.007, [0, y, z + 0.0105], 0.002)];
  const rod = kit.place(kit.lathe([[0, -w / 2 - 0.03], [0.011, -w / 2 - 0.03], [0.011, w / 2 + 0.03], [0, w / 2 + 0.03]], { segments: 10 }), { at: [0, HINGE - 0.012, FRONT + 0.009], rotate: [0, 0, 90] });
  const latch = [box(kit, 0.03, 0.075, 0.01, [0, HINGE + h - 0.01, z + 0.013], 0.003)];
  return [kit.mesh(kit.paint(sooty(kit, plate), { tone: -0.45 }), "eisen-matt"), kit.mesh(worn(kit.merge(...ribs), { wear: 0.6, tone: -0.1, dirt: 0.3 }), "gusseisen"), kit.mesh(worn(kit.merge(rod, ...latch), { wear: 0.9 }), "eisen-matt")];
}

/** Futter: schwarze Bleche ringsum und hinten, die kaum Licht zurückgeben, unten ein paar Kohlen */
function lining(kit: Kit) {
  const w = HOLE.w / 2, h = HOLE.y1 - HOLE.y0, back = -DEEP / 2 + 0.008, d = FRONT - 0.02 - back, z = back + d / 2, random = kit.rng("kohle");
  const sheets = [...sides.map((s) => box(kit, 0.006, h, d, [s * (w - 0.002), midHole, z])), box(kit, w * 2, 0.006, d, [0, HOLE.y1 - 0.002, z]), box(kit, w * 2, 0.006, d, [0, HOLE.y0 + 0.002, z])];
  const coal = Array.from({ length: 10 }, () => {
    const size = 0.016 + random() * 0.034;
    return kit.place(kit.bevelBox(size, size * 0.8, size * 1.2, { bevel: size * 0.25, segments: 1, rim: 0 }), { at: [(random() * 2 - 1) * (w - 0.05), HOLE.y0 + size * 0.4, back + 0.03 + random() * (d - 0.05)], rotate: [random() * 40, random() * 180, random() * 40] });
  });
  return [kit.mesh(kit.merge(...sheets, box(kit, w * 2, h, 0.004, [0, midHole, back])), "schnitt"), kit.mesh(kit.paint(kit.merge(...coal), { tone: -0.5, wear: 0.15 }), "tafel")];
}

export default defineAsset({
  id: "kellerfluegel-schacht",
  budget: { triangles: 5000, size: [DEEP, HIGH, WIDE], tolerance: 0.005 },
  build(kit) {
    kit.ambient({ distance: 0.15, growth: 0.05, ground: true, wall: false });
    const casing = kit.place(kit.extrude(ring(kit, WIDE - 0.04, HIGH - 0.02, 0.01), { depth: 0.15, bevel: 0.002, segments: 1, rim: 0 }), { at: [0, -0.01, -DEEP / 2] });
    const casting = kit.refine(kit.place(kit.extrude(ring(kit, WIDE, HIGH, 0.03), { depth: 0.03, bevel: 0.007, segments: 1, rim: 0 }), { at: [0, 0, FRONT - 0.03] }), 0.3);
    const bolts = sides.flatMap((s) => [0.05, 0.36, 0.66, 0.95].map((y): V3 => [s * 0.405, y, FRONT]));
    const rivets = sides.flatMap((s) => [0.1, 0.3, 0.5, 0.7, 0.9].map((y): V3 => [s * (WIDE / 2 - 0.02), y, -0.03]));
    const front = kit.group(
      kit.mesh(sooty(kit, worn(casting, { wear: 0.7, tone: 0.15 })), "gusseisen"), kit.mesh(worn(casing, { wear: 0.4, tone: -0.1 }), "gusseisen"),
      kit.mesh(hexes(bolts, 0.014), "eisen-matt"), kit.mesh(kit.merge(...sides.map((s, i) => studs(rivets.slice(i * 5, i * 5 + 5), 0.009, [s, 0, 0]))), "nietenstahl"),
      ...flap(kit), ...lining(kit),
    );
    front.rotation.y = -Math.PI / 2;
    return kit.group(kit.part("k3-schacht", front), kit.hotspot("hotspot-schacht", box(kit, DEEP + 0.01, HIGH + 0.01, WIDE + 0.01, [0, HIGH / 2, 0])));
  },
});
