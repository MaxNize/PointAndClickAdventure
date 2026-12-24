// Gegenstand „Funkenpulver“: Einmachglas mit dickem Boden, darin glühendes Pulver in Schichten, Kupferdeckel, zwei Etiketten.
// Vorn steht, wofür es ist, hinten, was man lassen soll. Maße aus demo/items/funkenpulver/icon.svg.
import type { BufferGeometry, Mesh, Object3D } from "three";
import { defineAsset } from "../kit/index.ts";
import type { Kit, V2, V3 } from "../kit/index.ts";
import { ink, sheet, wrapAround } from "../kit/ink.ts";
import { finish } from "../kit/solid.ts";

/** Meter je Einheit des Icons, Boden bei y 118, Mitte bei x 64. */
const U = 0.00176;
const p = (r: number, y: number): V2 => [r * U, (118 - y) * U];
const LABEL = 33.5 * U;

function label(kit: Kit, side: "vorn" | "hinten"): Mesh[] {
  const half = 0.044, low = 13.5 * U, high = 38 * U, paper = kit.deform(kit.place(sheet(half * 2, high - low, 0.0006, 14, 3), { at: [0, (low + high) / 2, 0] }), wrapAround(LABEL));
  paper.userData.painted = true;
  // Ränder speckig, eine Ecke angesengt
  kit.paint(paper, { tone: 0.75 });
  kit.paint(paper, { dirt: 0.9, where: ([x, y]) => (side === "vorn" ? 1 : 0.6) * Math.max(0, 1 - Math.hypot(x - 0.043, y - low) / 0.026) });
  const lines: [string, number, number, number][] = side === "vorn" ? [["NUR FÜRS", 0.0085, 0.054, 0.0065], ["GROSSE", 0.008, 0.0405, 0.0095], ["FEUERWERK", 0.008, 0.0285, 0.0078]] : [["NICHT", 0, 0.0565, 0.0065], ["SCHÜTTELN.", 0, 0.0435, 0.0095], ["WIRKLICH NICHT.", 0, 0.0295, 0.0072]];
  const text = kit.merge(lines.map(([t, x, y, h]) => kit.place(ink(kit.text7(t, { height: h, depth: 0.0002, weight: 0.16, spacing: 0.2, bevel: 0 })), { at: [x, y, 0.0006] })));
  const rule = kit.merge([low + 0.0022, high - 0.0022].map((y) => ink(kit.place(sheet(half * 1.9, 0.0008, 0.0003, 14), { at: [0, y, 0.0004] }))));
  const out = [kit.mesh(paper, "papier"), kit.mesh(kit.deform(kit.merge(text, rule), wrapAround(LABEL)), "tafel", { castShadow: false })];
  if (side === "vorn") {
    const flame = kit.curve([[0, 0], [-0.0062, 0.0045], [-0.0058, 0.0105], [-0.002, 0.0155], [-0.0012, 0.0225], [0.0035, 0.0165], [0.0066, 0.009], [0.0052, 0.0028], [0, 0]], 2).slice(0, -1);
    out.push(kit.mesh(kit.deform(kit.place(kit.extrude(flame, { depth: 0.0006, bevel: 0 }), { at: [-0.0315, 0.0345, 0.0003] }), wrapAround(LABEL)), "lack-rot", { castShadow: false }));
  } else for (const m of out) m.geometry = kit.place(m.geometry, { rotate: [0, 180, 0] });
  return out;
}

/** Eine Schicht Pulver mit welliger Grenze. Die Farbe steigt von Glut zu Flamme, `glow` mit ihr. Nur die oberste zeigt ihre Oberfläche. */
function layer(kit: Kit, name: string, from: number, to: number, material: "leuchten-glut" | "leuchten-flamme", glow: number): Object3D {
  const r = 30.2 * U, y = (v: number) => (118 - v) * U, corner = from > 110 ? 5 * U : 0, open = to < 62, middle = (y(from) + y(to)) / 2;
  const g = kit.lathe([[0, y(from)], [r - corner, y(from)], ...(corner ? [[r, y(from) + corner * 1.1]] as V2[] : []), [r, y(to)], ...(open ? [[r * 0.7, y(to) + 0.002], [r * 0.35, y(to) + 0.004]] as V2[] : []), [0, y(to) + 0.005]], { segments: 22, bevel: 0, crease: 60 });
  // Gleiche Höhe, gleiche Welle: Benachbarte Schichten liegen ohne Spalt aufeinander
  kit.deform(g, (v) => { if (v.y > middle || !corner) v.y += (kit.noise(v.x * 24, (v.y > middle ? to : from) * 0.31, v.z * 24) - 0.5) * 0.02; });
  const m = kit.mesh(g, material, { castShadow: false });
  m.userData.glow = glow;
  return kit.part(name, m);
}

/** Vierzackiger Funke, gedrungen genug, um von jeder Seite einer zu sein. */
function spark(kit: Kit, at: V3, r: number, turn: number): BufferGeometry {
  const points: number[] = [], index: number[] = [];
  for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, q = i % 2 ? r * 0.24 : r; points.push(Math.sin(a) * q, Math.cos(a) * q, 0); }
  points.push(0, 0, r * 0.3, 0, 0, -r * 0.3);
  for (let i = 0; i < 8; i++) { const j = (i + 1) % 8; index.push(i, 8, j, i, j, 9); }
  return kit.place(finish({ points, index }, { crease: 5 }), { at, rotate: [0, turn, 0] });
}

export default defineAsset({
  id: "funkenpulver",
  budget: { triangles: 5000, size: [0.118, 0.189, 0.118], tolerance: 0.01 },
  build(kit) {
    kit.ambient({ growth: 0, distance: 0.06, ground: false, wall: false });
    const glass = kit.lathe([p(0, 117), p(25, 118), p(28, 117.5), p(32, 113), p(33, 108), p(33, 64), p(31.5, 57), p(27, 52), p(22.5, 50), p(22, 43), p(20, 43), p(20, 51), p(25, 54.5), p(30.6, 65), p(30.6, 107), p(28, 112.5), p(0, 113.5)], { segments: 28, bevel: 0, crease: 50 });
    const lid = kit.lathe([p(0, 43), p(24.2, 43), p(25, 42.2), p(25, 40.5), p(24.4, 39.8), p(24.4, 30.6), p(23.4, 28.2), p(21.4, 27.2), p(19, 27.4), p(18, 28.2), p(0, 28.2)], { segments: 26, bevel: 0, crease: 40 });
    lid.userData.painted = true;
    kit.paint(lid, { wear: 0.9, where: ([x, y, z]) => (y > 89.5 * U && Math.hypot(x, z) > 20 * U ? 0.5 + kit.noise(x * 40, y * 40, z * 40) * 0.6 : 0.1) });
    kit.paint(lid, { dirt: 0.32, where: ([x, y, z]) => (y > 89 * U && Math.hypot(x, z) < 18.5 * U ? 1 : 0) });
    const ribs = kit.merge(Array.from({ length: 24 }, (_, i) => { const a = (i * Math.PI) / 12; return kit.place(kit.bevelBox(0.0026, 8.6 * U, 0.0022, { bevel: 0 }), { at: [Math.sin(a) * 24.5 * U, (118 - 35.2) * U, Math.cos(a) * 24.5 * U], rotate: [0, i * 15, 0] }); }));
    // Unter dem Deckel quillt Licht hervor: Er sitzt nicht ganz dicht, deshalb springen die Funken
    const seam = kit.mesh(kit.lathe([p(21.6, 44.4), p(23.3, 44.4), p(23.3, 43), p(21.6, 43)], { segments: 28, bevel: 0 }), "leuchten-flamme", { castShadow: false });
    seam.userData.glow = 0.3;
    const sparks = kit.mesh(kit.merge(spark(kit, [0.0155, 0.1815, 0.004], 0.0105, 20), spark(kit, [-0.0275, 0.1715, -0.006], 0.0072, -35), spark(kit, [0.0405, 0.1665, 0.009], 0.0045, 60), spark(kit, [-0.0085, 0.182, 0.011], 0.0034, 10)), "leuchten-flamme", { castShadow: false });
    sparks.userData.glow = 0.42;
    const random = kit.rng("glitzer"), glitter = kit.mesh(kit.merge(Array.from({ length: 8 }, () => { const a = random() * 6.28; return spark(kit, [Math.sin(a) * 30.25 * U, (12 + random() * 42) * U, Math.cos(a) * 30.25 * U], 0.0016 + random() * 0.0016, (a * 180) / Math.PI); })), "leuchten-mond", { castShadow: false });
    return kit.group(
      layer(kit, "glut-1", 113, 97, "leuchten-glut", 0.3), layer(kit, "glut-2", 97, 83, "leuchten-glut", 0.55), layer(kit, "glut-3", 83, 71, "leuchten-flamme", 0.3), layer(kit, "glut-4", 71, 60, "leuchten-flamme", 0.6), kit.part("spalt", seam), glitter,
      kit.mesh(glass, "glas", { castShadow: false }), kit.mesh(lid, "kupfer"), kit.mesh(kit.paint(ribs, { wear: 0.7 }), "kupfer"),
      ...label(kit, "vorn"), ...label(kit, "hinten"),
      kit.part("funken", sparks), kit.marker("emit", "funken", [0, 0.163, 0], [0, 1, 0]), kit.marker("light", "glut", [0, 0.07, 0]), kit.marker("anchor", "griff", [0, 0.07, 0]),
    );
  },
});
