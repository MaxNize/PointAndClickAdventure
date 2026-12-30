// Glutfleck auf dem Boden der Halle (Kapitel 3): rußiger Fleck, darin glimmende Risse und verstreute Funken. Die Glut ist nur Farbe, sie
// beleuchtet nichts (docs/vertrag/schicht.md). Ursprung: Mitte des Flecks auf dem Boden.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import { finish, type V2 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

const flat = (kit: Kit, g: BufferGeometry, y: number) => { const out = kit.place(kit.place(g, { rotate: [-90, 0, 0] }), { at: [0, y, 0] }); out.userData.painted = true; return out; };
const polar = (a: number, r: number): V2 => [Math.cos(a) * r, Math.sin(a) * r * 0.9];

/** Flache Streifen, die nach außen spitz zulaufen, zwei Dreiecke je Strecke */
function strips(lines: readonly (readonly V2[])[], wide: number): BufferGeometry {
  const points: number[] = [], index: number[] = [];
  for (const line of lines) line.forEach(([x, y], i) => {
    const [ax, ay] = line[Math.max(0, i - 1)]!, [bx, by] = line[Math.min(line.length - 1, i + 1)]!, w = (wide * (1 - (i / (line.length - 1)) ** 2)) / Math.hypot(bx - ax, by - ay), k = points.length / 3;
    points.push(x - (by - ay) * w, y + (bx - ax) * w, 0, x + (by - ay) * w, y - (bx - ax) * w, 0);
    if (i > 0) index.push(k - 2, k - 1, k + 1, k - 2, k + 1, k);
  });
  return finish({ points, index }, { crease: 60 });
}

/** Zackige Risse von der Mitte nach außen, jeder mit einem Ast */
function cracks(kit: Kit): V2[][] {
  const random = kit.rng("glut-risse");
  return Array.from({ length: 11 }, (_, i) => {
    const a = (i / 11) * Math.PI * 2 + random() * 0.35, far = 0.2 + random() * 0.24, run: V2[] = [];
    for (let r = 0.05 + random() * 0.05, turn = a; r < far; r += 0.035 + random() * 0.02) { turn += (random() - 0.5) * 0.55; run.push(polar(turn, r)); }
    const [x, y] = run[Math.floor(run.length / 2)]!, side = a + (random() < 0.5 ? 0.8 : -0.8);
    return [run, [[x, y], [x + Math.cos(side) * 0.035, y + Math.sin(side) * 0.03], [x + Math.cos(side + 0.4) * 0.075, y + Math.sin(side + 0.4) * 0.06]] as V2[]];
  }).flat();
}

export default defineAsset({
  id: "halle-glut",
  budget: { triangles: 6000, size: [0.84, 0.01, 0.79], tolerance: 0.08 },
  build(kit) {
    kit.ambient(false);
    const random = kit.rng("glut"), soot = Array.from({ length: 72 }, (_, i): V2 => { const a = (i / 72) * Math.PI * 2; return polar(a, 0.33 + 0.1 * kit.noise(Math.cos(a) * 2.2, Math.sin(a) * 2.2, 3) + (i % 2 ? 0.022 : 0) * random()); });
    const crumb = (r: number) => kit.lathe([[r, 0], [r * 0.7, r * 0.4], [0, r * 0.5]], { segments: 6, bevel: 0 });
    // Nach außen werden sie weniger: Asche überall, glühend nur innen
    const strewn = (many: number, wide: number) => kit.merge(...Array.from({ length: many }, () => { const a = random() * Math.PI * 2, [x, z] = polar(a, wide * Math.sqrt(random()) * (0.55 + 0.45 * random())); return kit.place(crumb(0.004 + random() ** 2 * 0.009), { at: [x, 0.003, z], rotate: [0, random() * 90, 0], scale: [1 + random(), 1, 1] }); }));
    const lines = cracks(kit), wide = kit.mesh(flat(kit, strips(lines, 0.0075), 0.0048), "leuchten-orange", { castShadow: false }), hot = kit.mesh(kit.merge(flat(kit, strips(lines, 0.0032), 0.0062), strewn(70, 0.4)), "leuchten-glut", { castShadow: false });
    wide.userData.glow = 0.18; hot.userData.glow = 0.85;
    return kit.group(kit.part("halle-glut", kit.mesh(flat(kit, kit.extrude(soot, { depth: 0.0025, bevel: 0, rim: 0 }), 0.001), "tafel", { castShadow: false }), kit.mesh(strewn(90, 0.49), "tafel", { castShadow: false }), wide, hot));
  },
});
