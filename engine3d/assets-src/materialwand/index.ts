// Musterwand: je Material eine Kugel und ein Würfel mit Bohrung, darunter der Name. Kein Teil des Spiels.
// Links am Würfel sieht man die Abnutzung, rechts unten Schmutz, in der Bohrung die Verdeckung.
import { FIGURE_COLORS, FIGURE_GLOW, MATERIAL_NAMES as ALL, SHARD } from "../../src/materials/names.ts";
import { defineAsset } from "../kit/index.ts";

/** Ohne die farbige Figur: Ihre Vertexfarbe ist die Farbe selbst, zu sehen ist sie an `vita`. Der Splitter braucht einen geschliffenen Körper. */
const MATERIAL_NAMES = ALL.filter((n) => n !== FIGURE_GLOW && n !== SHARD && !(FIGURE_COLORS as readonly string[]).includes(n));
const COLUMNS = 10, CELL = [0.36, 0.42] as const, ROWS = Math.ceil(MATERIAL_NAMES.length / COLUMNS);

export default defineAsset({
  id: "materialwand",
  budget: { triangles: 7_000 * MATERIAL_NAMES.length, size: [COLUMNS * CELL[0], ROWS * CELL[1], 0.2], tolerance: 0.1 },
  build(kit) {
    kit.ambient({ wall: true, ground: false, distance: 0.12, growth: 0.1 });
    const root = kit.group(), labels: ReturnType<typeof kit.text7>[] = [];
    const bore = kit.place(kit.lathe([[0, -0.2], [0.026, -0.2], [0.026, 0.2], [0, 0.2]], { segments: 32, bevel: 0 }), { rotate: [90, 0, 0] });
    MATERIAL_NAMES.forEach((name, i) => {
      const x = (i % COLUMNS - (COLUMNS - 1) / 2) * CELL[0], y = (ROWS - 1 - Math.floor(i / COLUMNS)) * CELL[1] + 0.21;
      const ball = kit.lathe(Array.from({ length: 21 }, (_, k) => [Math.sin((k / 20) * Math.PI) * 0.075, -Math.cos((k / 20) * Math.PI) * 0.075] as const).map((p, k, all) => (k === 0 || k === all.length - 1 ? [0, p[1]] as const : p)), { segments: 40, bevel: 0 });
      const cube = kit.refine(kit.csg.cut(kit.bevelBox(0.13, 0.13, 0.13, { bevel: 0.006, segments: 4 }), bore, { along: "x" }), 0.045);
      kit.paint(kit.paintWear(cube, { amount: 1, seed: name }), { dirt: 1, where: (p) => (p[0] > 0.01 && p[1] < 0 ? Math.min(1, (p[0] - 0.01) * 14) * Math.min(1, -p[1] * 22) : 0) });
      if (name.startsWith("bild")) for (const g of [ball, cube]) kit.paintColor(g, "#e0a84f");
      root.add(kit.mesh(kit.place(ball, { at: [x - 0.085, y, 0.085] }), name), kit.mesh(kit.place(cube, { at: [x + 0.085, y, 0.09], rotate: [14, -26, 0] }), name));
      labels.push(kit.place(kit.text7(name, { height: 0.017, depth: 0.002 }), { at: [x, y - 0.135, 0.004] }));
    });
    root.add(kit.mesh(kit.merge(labels), "papier"), kit.mesh(kit.place(kit.bevelBox(COLUMNS * CELL[0], ROWS * CELL[1], 0.02), { at: [0, (ROWS * CELL[1]) / 2, -0.006] }), "tafel"));
    return root;
  },
});
