// Vier Kistengruppen, raumfest: Zahnradkiste neben dem Fass, Stapel hinter der Tür, eine Kiste vorn links, zwei vorn rechts.
// Koordinaten sind Raummeter (0,005 · Grundriss). Was vor Lio stehen kann, trägt `fade`.
import type { BufferGeometry, Object3D } from "three";
import { defineAsset, type Kit, type MeshOptions, type Placement, type V2, type V3 } from "../kit/index.ts";
import type { MaterialName } from "../../src/materials/names.ts";
import { crate, type Crate } from "./crate.ts";

/** Altes Eisenrad mit Nabe und Löchern in der Scheibe, Achse Z. `fine` bricht die Kanten, für alles, was herausragt. */
function scrapGear(kit: Kit, r: number, teeth: number, width: number, holes = 4, fine = true): BufferGeometry {
  const step = (2 * Math.PI) / teeth, root = r * 0.8, outline = Array.from({ length: teeth }, (_, i) => [[-0.29, root], [-0.16, r], [0.16, r], [0.29, root]].map(([a, q]): V2 => [Math.cos((i + a) * step) * q, Math.sin((i + a) * step) * q])).flat();
  const eyes = holes ? Array.from({ length: holes }, (_, i) => kit.circle(r * 0.15, 6, [Math.cos((i / holes) * 2 * Math.PI) * r * 0.49, Math.sin((i / holes) * 2 * Math.PI) * r * 0.49])) : [];
  const g = kit.merge(kit.extrude({ outline, holes: [kit.circle(r * 0.13, 10), ...eyes] }, { depth: width, bevel: fine ? width * 0.1 : 0, segments: 1, rim: 0, center: true }), kit.place(kit.lathe([[r * 0.12, -width * 0.72], [r * 0.25, -width * 0.72], [r * 0.27, width * 0.72], [r * 0.12, width * 0.72]], { segments: fine ? 14 : 8, bevel: 0 }), { rotate: [90, 0, 0] }));
  kit.paint(g, { wear: 0.75, where: ([x, y, z], n) => (Math.hypot(x, y) > root * 0.98 ? (Math.abs(n[2]) > 0.95 ? 0.35 : 0.8) * (0.4 + 0.7 * kit.noise(x * 22, y * 22, z * 22)) : Math.abs(n[2]) < 0.95 && Math.abs(n[2]) > 0.2 ? 0.5 : 0) });
  g.userData.painted = true;
  return g;
}
/** Blechdose mit Falz, Wulst und Etikett. */
function can(kit: Kit, r: number, h: number): { tin: BufferGeometry; label: BufferGeometry } {
  const tin = kit.lathe([[0, 0], [r, 0], [r * 1.03, 0.004], [r, 0.009], [r, h - 0.012], [r * 1.04, h - 0.007], [r * 1.04, h], [r * 0.94, h - 0.006], [0, h - 0.006]], { segments: 16, bevel: 0 });
  kit.paint(tin, { wear: 0.6, where: ([x, y, z]) => (y > h - 0.012 || y < 0.009 ? 0.9 : 0.25 * kit.noise(x * 20, y * 20, z * 20)) }); kit.paint(tin, { dirt: 0.6, where: ([x, y, z]) => Math.max(0, kit.noise(x * 14, y * 9, z * 14, 5) * 1.7 - 0.9) });
  tin.userData.painted = true;
  return { tin, label: kit.lathe([[r + 0.0004, h * 0.24], [r + 0.0014, h * 0.24], [r + 0.0014, h * 0.76], [r + 0.0004, h * 0.76]], { segments: 16, bevel: 0 }) };
}
/** Pfeile nach oben und Glas: mit Schablone aufgespritzt. Blick nach +Z. */
function stencil(kit: Kit, s: number): BufferGeometry {
  const arrow: V2[] = [[-0.12, -0.5], [0.12, -0.5], [0.12, 0.1], [0.34, 0.1], [0, 0.5], [-0.34, 0.1], [-0.12, 0.1]];
  const glass: V2[] = [[-0.26, -0.5], [0.26, -0.5], [0.26, -0.42], [0.05, -0.38], [0.05, -0.08], [0.3, 0.12], [0.34, 0.5], [-0.34, 0.5], [-0.3, 0.12], [-0.05, -0.08], [-0.05, -0.38], [-0.26, -0.42]];
  const print = (o: V2[], x: number) => kit.place(kit.extrude(o.map(([a, b]): V2 => [a * s, b * s]), { depth: 0.0012, bevel: 0 }), { at: [x * s, 0, 0] });
  return kit.merge(print(arrow, -1.05), print(arrow, -0.35), print(glass, 0.75));
}

/** Eine Gruppe an ihrem Platz: gedreht um die eigene Mitte, alles darin mit denselben Schaltern. */
function group(kit: Kit, at: V3, yaw: number, options: MeshOptions) {
  const out: Object3D[] = [], place: Placement = { at, rotate: [0, yaw, 0] };
  return {
    out,
    add(g: BufferGeometry, material: MaterialName, local?: Placement) { out.push(kit.mesh(kit.place(local ? kit.place(g, local) : g, place), material, options)); return this; },
    box(spec: Crate, local?: Placement) { const { wood, nails } = crate(kit, spec); return this.add(wood, "holz-dunkel", local).add(nails, "nietenstahl", local); },
  };
}

/** Kiste mit Zahnrädern: Hier landet, was nicht mehr in den Spender passt. */
function gearCrate(kit: Kit): Object3D[] {
  const g = group(kit, [3.64, 0, 0.34], -4, {}), h = 0.37, big = scrapGear(kit, 0.108, 13, 0.034), small = scrapGear(kit, 0.082, 11, 0.03, 0, false), rough = scrapGear(kit, 0.1, 12, 0.034, 0, false), low = scrapGear(kit, 0.08, 11, 0.03, 0, false);
  g.box({ size: [0.47, h, 0.46], boards: 3, seed: "zahnradkiste", nails: ["vorn", "rechts"] });
  const fill = kit.place(kit.bevelBox(0.38, 0.02, 0.37, { bevel: 0 }), { at: [0, 0.235, 0] });
  g.add(kit.paint(fill, { wear: 0, dirt: 0.6, tone: -0.6 }), "gusseisen");
  const put = (a: V3, r: V3, one = big) => g.add(one, "gusseisen", { at: a, rotate: r });
  // Zwei stehen angelehnt und ragen heraus wie im SVG, die übrigen liegen kreuz und quer
  put([-0.095, 0.405, 0.06], [-14, 12, 9]); put([0.105, 0.375, 0.075], [-22, -16, 0], small); put([0.02, 0.31, -0.09], [-68, 10, 20], rough); put([-0.09, 0.27, -0.09], [84, 14, 0], low); put([0.11, 0.285, -0.08], [-52, -34, 5], low); put([0.0, 0.265, 0.09], [82, -10, 0], rough);
  // Ein goldenes hat sich verirrt
  g.add(kit.paint(scrapGear(kit, 0.056, 10, 0.024, 0, false), { wear: 0.8 }), "messing", { at: [0.015, 0.36, 0.12], rotate: [-38, 14, 0] });
  return g.out;
}

/** Stapel hinten rechts im Dunkeln: große Kiste, kleine schräg darauf, Blechnapf und ein Seil. */
function stack(kit: Kit): Object3D[] {
  const g = group(kit, [9.2, 0, 0.355], 0, {}), low = 0.56, up = 0.42;
  g.box({ size: [0.68, low, 0.56], boards: 3, lid: true, seed: "stapel-unten", tone: -0.1, nails: ["vorn", "links"] });
  g.box({ size: [0.5, up, 0.42], boards: 3, lid: true, seed: "stapel-oben", tone: 0.1, nails: ["vorn", "links"] }, { at: [0.02, low + 0.001, -0.02], rotate: [0, 9, 0] });
  g.add(stencil(kit, 0.1), "tafel", { at: [-0.02, 0.29, 0.2612] });
  const bowl = kit.lathe([[0, 0.052], [0.05, 0.052], [0.072, 0.04], [0.094, 0.004], [0.104, 0], [0.104, 0.005], [0.097, 0.01], [0.076, 0.047], [0.053, 0.059], [0, 0.059]], { segments: 15, bevel: 0 });
  g.add(kit.paintWear(bowl, { amount: 0.6 }), "nietenstahl", { at: [-0.08, low + up + 0.001, 0.02], rotate: [0, 0, 0] });
  // Seil: aufgeschossen auf der unteren Kiste, ein Ende hängt über die Kante
  const loops: V3[] = Array.from({ length: 40 }, (_, i): V3 => { const a = i * 0.52, r = 0.062 + 0.0045 * Math.sin(i * 1.9); return [Math.cos(a) * r, 0.009 + (i / 40) * 0.042, Math.sin(a) * r]; });
  const rope = kit.tube([...loops, [0.075, 0.03, 0.05], [0.06, 0.016, 0.085], [0.05, -0.01, 0.112], [0.047, -0.09, 0.115], [0.052, -0.16, 0.112]], 0.0085, { radial: 4 });
  g.add(kit.paint(rope, { tone: -0.2, dirt: 0.2, wear: 0.3 }), "papier", { at: [-0.265, low + 0.003, 0.17] });
  return g.out;
}

/** Vorn links: offene Kiste mit großem Rad und Blechdose. Steht im Vordergrund, deshalb am dunkelsten. */
function frontLeft(kit: Kit): Object3D[] {
  const g = group(kit, [1.6, 0, 4.92], 6, { fade: true }), h = 0.5, { tin, label } = can(kit, 0.072, 0.165);
  g.box({ size: [0.76, h, 0.62], boards: 3, seed: "vorn-links", tone: -0.25, nails: ["vorn", "rechts"] });
  g.add(kit.paint(kit.place(kit.bevelBox(0.68, 0.02, 0.54, { bevel: 0 }), { at: [0, 0.36, 0] }), { tone: -0.5 }), "holz-dunkel");
  g.add(scrapGear(kit, 0.185, 15, 0.045), "gusseisen", { at: [-0.1, 0.552, 0.03], rotate: [-17, 20, 6] });
  g.add(scrapGear(kit, 0.1, 12, 0.032, 0, false), "gusseisen", { at: [0.02, 0.42, 0.19], rotate: [-70, 8, 0] });
  g.add(tin, "nietenstahl", { at: [0.2, 0.44, 0.06], rotate: [5, 30, -7] }).add(kit.paint(label, { tone: -0.3, dirt: 0.4 }), "papier", { at: [0.2, 0.44, 0.06], rotate: [5, 30, -7] });
  return g.out;
}

/** Vorn rechts: eine geschlossene Kiste, darauf eine offene mit Rohren in Holzwolle. */
function frontRight(kit: Kit): Object3D[] {
  const g = group(kit, [9.15, 0, 4.45], 0, { fade: true }), low = 0.4, up = 0.27, random = kit.rng("holzwolle");
  g.box({ size: [0.76, low, 0.84], boards: 3, lid: true, seed: "rechts-unten", tone: -0.15, nails: ["vorn", "links"] });
  g.box({ size: [0.56, up, 0.5], boards: 2, seed: "rechts-oben", tone: 0.05, nails: ["vorn", "links"] }, { at: [0.05, low + 0.001, 0.04], rotate: [0, -11, 0] });
  const inside: Placement = { at: [0.05, low, 0.04], rotate: [0, -11, 0] };
  const wool = kit.merge(kit.place(kit.bevelBox(0.48, 0.03, 0.42, { bevel: 0 }), { at: [0, up - 0.075, 0] }), ...Array.from({ length: 13 }, () => { const x = (random() - 0.5) * 0.42, z = (random() - 0.5) * 0.36, a = random() * Math.PI * 2, l = 0.05 + random() * 0.05, y = up - 0.052; return kit.tube([[x, y, z], [x + Math.cos(a) * l * 0.5, y + 0.02 + random() * 0.035, z + Math.sin(a) * l * 0.5], [x + Math.cos(a + 0.8) * l, y + random() * 0.012, z + Math.sin(a + 0.8) * l]], 0.0035, { radial: 3 }); }));
  g.add(kit.paint(wool, { tone: 0.1, dirt: 0.15 }), "papier", inside);
  const pipe = (from: V3, to: V3, r: number) => { const d: V3 = [to[0] - from[0], to[1] - from[1], to[2] - from[2]], l = Math.hypot(...d); return kit.place(kit.lathe([[r * 0.78, 0], [r, 0], [r, l - 0.03], [r * 1.35, l - 0.028], [r * 1.35, l], [r * 0.78, l]], { segments: 14, bevel: 0 }), { at: from, up: d }); };
  g.add(kit.paint(kit.merge(pipe([0.12, up - 0.05, -0.1], [-0.33, up + 0.075, 0.05], 0.026), pipe([0.14, up - 0.045, 0.02], [-0.3, up + 0.05, 0.13], 0.021)), { wear: 0.4, dirt: 0.25 }), "kupfer", inside);
  g.add(stencil(kit, 0.12), "tafel", { at: [-0.05, 0.2, 0.4012] });
  return g.out;
}

export default defineAsset({
  id: "kisten",
  budget: { triangles: 10000, size: [8.36, 1.05, 5.15], tolerance: 0.08 },
  build(kit) {
    kit.ambient({ growth: 0, distance: 0.25, wall: false });
    return kit.group(...gearCrate(kit), ...stack(kit), ...frontLeft(kit), ...frontRight(kit));
  },
});
