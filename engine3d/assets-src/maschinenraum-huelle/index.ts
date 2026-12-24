// Hülle des Maschinenraums: überlappend genietete Blechwände (plan.ts, walls.ts), Träger, Stützen, Plattenboden. Raumfest, Ursprung = Ecke
// hinten links. Die Vorderwand zeigt nur nach innen, von außen sieht man hindurch.
import type { BufferGeometry, Object3D } from "three";
import { defineAsset } from "../kit/index.ts";
import type { Kit } from "../kit/types.ts";
import type { V3 } from "../kit/solid.ts";
import { layPlates, rivet, type Course, type Rect, type Skin } from "./plates.ts";
import { columns, girders, SINK, skirting } from "./steel.ts";
import { APRON, D, DOOR, FRONT, GRATES, H, SHAFT, W, WALL } from "./layout.ts";
import { BACK, beyond, DOOR_HOLE, LEFT, RIGHT } from "./plan.ts";
import { buildCourses, buildWall, type Side } from "./walls.ts";

const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
const near = (a: number, b: number, r: number) => Math.max(0, 1 - Math.abs(a - b) / r);

/** Boden: abgelaufen von der Tür an Schacht, Pult und Zahnrad vorbei zum Kessel und durch die Mitte. */
const walked = (x: number, z: number) => Math.max(near(z, 1.5, 0.55) * (x > 4 ? 1 : 0.5), near(z, 2.2, 0.6) * near(x, 3, 1.6), near(z, 3.3, 0.8) * 0.55, near(x, 8.4, 0.7) * near(z, 1.7, 1.2));
const floorPaint = (kit: Kit, front = D) => (g: BufferGeometry, [x0, x1, y0, y1]: Rect, random: () => number): BufferGeometry => {
  kit.paint(g, { tone: (random() - 0.5) * 0.5 });
  kit.paint(g, { dirt: 0.8, where: ([x, y]) => Math.max(near(front - y, 0, 0.7), near(front - y, D, 0.5) * 0.7, 1.4 * Math.max(0, 1 - Math.hypot(x - 3.5, front - y - 1.15) / 0.55)) });
  return kit.paint(g, { wear: 0.62, where: ([x, y]) => { const rim = Math.min(x - x0, x1 - x, y - y0, y1 - y) < 0.006; return walked(x, front - y) * (rim ? 0.75 : 0.6) * (0.35 + 0.65 * kit.noise(x * 2.6, y * 2.1, 3)) ; } });
};

/** Eine Fläche samt Nieten an ihren Platz stellen. */
function side(kit: Kit, skin: Skin, at: V3, rotate: V3, fine: (p: V3) => boolean, radius = 0.015): { skin: BufferGeometry[]; rivets: BufferGeometry[] } {
  const { plates, rivets } = layPlates(kit, skin), heads = [rivet(radius), rivet(radius, true)].map((g) => kit.paint(kit.paint(g, { tone: -0.95, dirt: 0.25 }), { wear: 0.4, where: (_, n) => (n[2] > 0.9 ? 1 : 0) }));
  return { skin: plates.map((g) => kit.place(g, { at, rotate })), rivets: rivets.map((p) => kit.place(kit.place(fine(p) ? heads[0]! : heads[1]!, { at: p }), { at, rotate })) };
}

/** Dichter Kern hinter der Blechhaut: hält Licht draußen und bildet die Laibungen. Rechts endet er 3 cm hinter der Rotundenwand. */
function body(kit: Kit): BufferGeometry {
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => kit.place(kit.bevelBox(x1 - x0, y1 - y0, z1 - z0, { bevel: 0 }), { at: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2] });
  const [hx0, hx1, hy0, hy1] = SHAFT, out = -WALL, end = W + WALL - 0.03, floor = (x0: number, x1: number, z0: number, z1: number) => box(x0, x1, -0.16, -0.012, z0, z1);
  const [left, right] = GRATES;
  return own(kit.paint(kit.merge(
    box(out, hx0, -0.16, H, out, 0), box(hx1, end, -0.16, H, out, 0), box(hx0, hx1, -0.16, hy0, out, 0), box(hx0, hx1, hy1, H, out, 0), box(hx0, hx1, hy0, hy1, out, -0.35),
    box(out, 0, -0.16, H, 0, FRONT), box(W, end, -0.16, H, 0, DOOR.from), box(W, end, -0.16, H, DOOR.to, FRONT), box(W, end, DOOR.height, H, DOOR.from, DOOR.to), box(W, end, -0.16, 0.001, DOOR.from, DOOR.to),
    box(out, end, H, H + 0.2, out, FRONT),
    floor(0, W, 0, left[2]), floor(0, W, left[3], FRONT), floor(0, left[0], left[2], left[3]), floor(left[1], right[0], left[2], left[3]), floor(right[1], W, left[2], left[3]),
  ), { tone: -0.5 }));
}

export default defineAsset({
  id: "maschinenraum-huelle",
  budget: { triangles: 39000, size: [W + 2 * WALL, H + 2, FRONT + WALL], tolerance: 0.3 },
  build(kit): Object3D {
    kit.ambient({ distance: 0.4, growth: 0.06, detail: 0.2, ground: false, wall: false });
    // Ruß: über dem Kessel links am dichtesten, sonst ein Saum unter der Decke
    const smoke = (x: number, y: number) => near(y, H, 1.3) * near(x, 1.6, 2.8) * 0.9 + near(y, H, 0.6) * 0.45;
    const stand = ({ skin, rivets }: Side, at: V3, rotate: V3): Side => ({ skin: skin.map((g) => kit.place(g, { at, rotate })), rivets: rivets.map((g) => kit.place(g, { at, rotate })) });
    const walls = [
      stand(buildWall(kit, BACK, { seed: "hinten", holes: [SHAFT], soot: smoke, fine: (x, y) => x > 2.6 && y < 3.9 && !(x > 4.2 && x < 5.8 && y < 2.4) }), [0, 0, 0], [0, 0, 0]),
      stand(buildWall(kit, RIGHT, { seed: "rechts", holes: [DOOR_HOLE], soot: (_, y) => near(y, H, 0.7) * 0.5, fine: (x, y) => x > 2 && x < 4.4 && y < 2.7 }), [W, 0, 0], [0, -90, 0]),
      stand(buildWall(kit, LEFT, { seed: "links", soot: (x, y) => near(y, H, 1.2) * 0.9 * near(x, 4.4, 2.6) + near(y, H, 0.6) * 0.4, fine: (x, y) => x > 1 && x < 3.2 && y < 2.7 }), [0, 0, D], [0, 90, 0]),
      stand(buildCourses(kit, { width: W, courses: [[-SINK, 1.1], [1.1, 2.3], [2.3, 3.5], [3.5, H]], seed: "vorn", tone: -0.1, soot: (_, y) => near(y, H, 0.6) * 0.5, fold: 0, pitch: 0.6, rust: 0 }), [W, 0, FRONT], [0, 180, 0]),
      // Verlängerung mit eigenem Saatwert, die Wände dahinter bleiben Niet für Niet gleich
      stand(buildWall(kit, beyond("l"), { seed: "rechts-vorn", soot: (_, y) => near(y, H, 0.7) * 0.5, fine: () => false, step: [0.85, 0.7] }), [W, 0, D], [0, -90, 0]),
      stand(buildWall(kit, beyond("r"), { seed: "links-vorn", soot: (_, y) => near(y, H, 0.7) * 0.5, fine: () => false, step: [0.85, 0.7] }), [0, 0, FRONT], [0, 90, 0]),
    ];
    const roof = stand(buildCourses(kit, { width: W, courses: [[0, 1.35], [1.35, 2.7], [2.7, 4.05], [4.05, D]], seed: "decke", tone: -0.55, soot: () => 0.2, pitch: 0.42, rust: 0.12 }), [0, H, 0], [90, 0, 0]), roofBeyond = stand(buildCourses(kit, { width: W, courses: [[D, D + 0.85], [D + 0.85, FRONT]], seed: "decke-vorn", tone: -0.55, soot: () => 0.2, pitch: 0.85, rust: 0.12 }), [0, H, 0], [90, 0, 0]);
    const [gl, gr] = GRATES, row = (z0: number, z1: number, spans?: [number, number][]): Course => ({ y0: D - z1, y1: D - z0, lengths: [1.1, 1.9], ...(spans ? { spans } : {}) });
    const ground = side(kit, { width: W, courses: [row(gl[3], D), row(gl[2], gl[3], [[0, gl[0]], [gl[1], gr[0]], [gr[1], W]]), row(2.55, gl[2]), row(1.3, 2.55), row(0, 1.3)], seed: "boden", step: [0.2, 0.2], buckle: 0.0018, lap: 0.0015, pitch: 0.42, dress: floorPaint(kit) }, [0, -0.0095, D], [-90, 0, 0], () => false, 0.011);
    const apron = side(kit, { width: W, courses: [{ y0: 0, y1: APRON, lengths: [1.1, 1.9] }], seed: "boden-vorn", step: [0.6, 0.6], buckle: 0.0018, lap: 0.0015, pitch: 0.85, dress: floorPaint(kit, FRONT) }, [0, -0.0095, FRONT], [-90, 0, 0], () => false, 0.011);
    const cut = (w: number, h: number, x: number, y: number) => kit.place(kit.bevelBox(w, h, 0.02, { bevel: 0 }), { at: [x, y, FRONT + 0.012] });
    return kit.group(
      kit.mesh(body(kit), "gusseisen"),
      kit.mesh(own(kit.merge([...walls, roof, roofBeyond].flatMap((s) => s.skin))), "nietenstahl-wand"),
      kit.mesh(own(kit.merge([...ground.skin, ...apron.skin])), "nietenstahl"),
      // Als `pivot:`, sonst verdecken Nieten die Punkte der Bleche dahinter und machen schwarze Flecken.
      kit.pivot("nieten", [0, 0, 0], kit.mesh(own(kit.merge([...walls, roof, roofBeyond].flatMap((s) => s.rivets))), "nietenstahl-wand", { castShadow: false }), kit.mesh(own(kit.merge([...ground.rivets, ...apron.rivets])), "gusseisen", { castShadow: false })),
      kit.pivot("stahlbau", [0, 0, 0], ...girders(kit), ...columns(kit), ...skirting(kit)),
      kit.mesh(kit.merge(cut(W + 2 * WALL, 1, W / 2, -0.5), cut(W + 2 * WALL, 1, W / 2, H + 0.5), cut(WALL, H, -WALL / 2, H / 2), cut(WALL, H, W + WALL / 2, H / 2)), "schnitt", { castShadow: false }),
      kit.marker("emit", "staub", [W / 2, 2, D / 2], [0, 1, 0]),
    );
  },
});
