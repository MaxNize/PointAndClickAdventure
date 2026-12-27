// Vitrine im Lehrgang: schmaler Schrank mit vier verglasten Fächern. Eins bleibt leer, bis der Leuchtstein aus Woche 2 darin liegt.
// Ursprung: Mitte der Standfläche. Rechts beginnt nach 9 cm die Tür zum Professorenzimmer, nichts ist breiter als 0,66 m.
import type { BufferGeometry, Group, Mesh, Object3D } from "three";
import { cast, studs } from "../kit/fittings.ts";
import { defineAsset } from "../kit/index.ts";
import { panel, plank, spindle, walnut } from "../kit/joinery.ts";
import { plate } from "../kit/showcaseParts.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import leuchtstein from "../leuchtstein/index.ts";

/** Fächer: Boden der beiden Reihen, Mitte links und rechts, Tiefe vorn */
export const SHELF = { rows: [0.826, 1.272], x: 0.148, back: -0.15, glass: 0.152, top: 1.695 } as const;
const HALF = 0.31, DEEP = 0.17, [LOW, HIGH] = SHELF.rows;
const board = (kit: Kit, [w, h, d]: V3, at: V3, tone = 0, along: "x" | "y" = w > h ? "x" : "y", bevel = 0.003): BufferGeometry =>
  walnut(kit, kit.uv(kit.place(kit.bevelBox(w, h, d, { bevel, segments: 1, rim: 0 }), { at }), "grain", { along, offset: [at[0] * 3 + at[1], at[2] * 5] }), tone);

function carcass(kit: Kit): BufferGeometry[] {
  const sides = [-1, 1].map((s) => board(kit, [0.022, SHELF.top - 0.06, DEEP * 2 - 0.02], [s * (HALF - 0.011), SHELF.top / 2 + 0.03, 0], -0.1));
  const flat = [[0.64, 0.07, 0.352, 0.035, 0.012], [0.62, 0.02, 0.32, 0.08, 0.002], [0.655, 0.03, 0.372, 0.808, 0.009], [0.58, 0.016, 0.3, HIGH - 0.008, 0.003], [0.62, 0.02, 0.33, SHELF.top, 0.003], [0.638, 0.022, 0.354, SHELF.top + 0.02, 0.008], [0.66, 0.02, 0.38, SHELF.top + 0.041, 0.008]];
  return [...sides, ...flat.map(([w, h, d, y, bevel]) => board(kit, [w, h, d], [0, y, 0], -0.05, "x", bevel)), board(kit, [0.014, 0.86, 0.29], [0, 1.26, 0], -0.1), board(kit, [0.58, 0.7, 0.012], [0, 0.44, -0.12], -0.5)];
}
/** Vorderseite: unten zwei Türen mit Füllung, oben Rahmen um vier Scheiben */
function front(kit: Kit): { wood: BufferGeometry[]; brass: BufferGeometry[] } {
  const wood: BufferGeometry[] = [], brass: BufferGeometry[] = [], z = DEEP - 0.012, bar = (w: number, h: number, x: number, y: number, seed: string) => wood.push(walnut(kit, kit.place(plank(kit, w, h, 0.026, seed, 0.003), { at: [x, y, z] }), -0.05));
  for (const s of [-1, 1]) {
    bar(0.05, 0.7, s * 0.282, 0.44, `rahmen${s}`); bar(0.036, 0.85, s * 0.29, 1.26, `oben${s}`);
    const door = panel(kit, 0.19, 0.55, { grain: "y", seed: `tuer${s}` });
    for (const x of [-0.1125, 0.1125]) wood.push(walnut(kit, kit.place(plank(kit, 0.035, 0.64, 0.02, `s${s}${x}`, 0.003), { at: [s * 0.129 + x, 0.44, z + 0.004] }), 0.08));
    for (const y of [-0.2975, 0.2975]) wood.push(walnut(kit, kit.place(plank(kit, 0.19, 0.045, 0.02, `r${s}${y}`, 0.003), { at: [s * 0.129, 0.44 + y, z + 0.004] }), 0.08));
    wood.push(...[door.frame, door.field].map((g) => walnut(kit, kit.place(g, { at: [s * 0.129, 0.44, z + 0.014] }), 0.12)), board(kit, [0.2, 0.56, 0.004], [s * 0.129, 0.44, z - 0.006], -0.6));
    brass.push(kit.place(kit.lathe([[0, 0], [0.009, 0], [0.006, 0.008], [0.013, 0.018], [0.011, 0.026], [0, 0.029]], { segments: 10, bevel: 0 }), { at: [s * 0.022, 0.5, z + 0.013], rotate: [90, 0, 0] }), kit.place(kit.lathe([[0, 0], [0.007, 0], [0.005, 0.006], [0.0095, 0.014], [0, 0.02]], { segments: 8, bevel: 0 }), { at: [s * 0.018, 1.06, z + 0.013], rotate: [90, 0, 0] }));
    for (const y of [0.92, 1.6]) brass.push(kit.place(spindle(kit, [[0, 0], [0.006, 0], [0.006, 0.05], [0, 0.05]], 8), { at: [s * 0.307, y, z + 0.012] }));
  }
  bar(0.036, 0.85, 0, 1.26, "mitte"); bar(0.6, 0.03, 0, 0.838, "schwelle"); bar(0.6, 0.026, 0, HIGH - 0.006, "quer"); bar(0.6, 0.036, 0, SHELF.top - 0.018, "sturz");
  return { wood, brass };
}
const cell = (row: 0 | 1, side: -1 | 1): V3 => [side * SHELF.x, SHELF.rows[row], 0.01];
/** Kupferner Destillierhelm mit langem Schnabel auf einem Holzring */
function helm(kit: Kit): { copper: BufferGeometry[]; wood: BufferGeometry } {
  const [x, y, z] = cell(0, -1), body = kit.lathe([[0, 0.02], [0.05, 0.022], [0.078, 0.05], [0.085, 0.085], [0.07, 0.125], [0.036, 0.152], [0.03, 0.175], [0.038, 0.18], [0.034, 0.19], [0.058, 0.215], [0.056, 0.25], [0.03, 0.275], [0, 0.28]], { segments: 26, bevel: 0.0008 });
  const beak = kit.tube([[0.03, 0.245, 0], [0.075, 0.26, 0.02], [0.105, 0.2, 0.045], [0.112, 0.1, 0.06]], 0.015, { radial: 10, bend: 0.05, bendSegments: 5, taper: (t) => 1 - 0.55 * t });
  const seam = studs(Array.from({ length: 12 }, (_, i): readonly [V3, V3] => { const a = (i / 12) * Math.PI * 2; return [[Math.sin(a) * 0.0355, 0.185, Math.cos(a) * 0.0355], [Math.sin(a), 0, Math.cos(a)]]; }), 0.0035);
  return { copper: [body, beak, seam].map((g) => kit.place(g, { at: [x, y, z - 0.02] })), wood: walnut(kit, kit.place(kit.lathe([[0.045, 0], [0.075, 0], [0.078, 0.02], [0.05, 0.026]], { segments: 20, bevel: 0.001 }), { at: [x, y, z - 0.02] })) };
}
/** Bergkristall unter einer Glasglocke */
function crystal(kit: Kit): { stone: BufferGeometry; glass: BufferGeometry; wood: BufferGeometry } {
  const [x, y, z] = cell(1, -1), random = kit.rng("bergkristall"), at = (g: BufferGeometry) => kit.place(g, { at: [x, y, z] });
  const spikes = Array.from({ length: 13 }, (_, i) => { const a = i * 2.4, q = Math.sqrt(i / 13), r = 0.009 + random() * 0.008, h = (0.15 - 0.09 * q) * (0.8 + random() * 0.4); return kit.place(kit.lathe([[0, 0], [r, 0], [r, h * 0.78], [0, h]], { segments: 6, bevel: 0, crease: 15 }), { at: [Math.sin(a) * q * 0.045, 0.03, Math.cos(a) * q * 0.045], rotate: [Math.cos(a) * q * 38, a * 30, -Math.sin(a) * q * 38] }); });
  const stone = kit.paint(at(kit.merge(spikes)), { tone: 0.9, wear: 0.4 });
  stone.userData.painted = true;
  return { stone, wood: walnut(kit, at(kit.lathe([[0, 0], [0.095, 0], [0.095, 0.012], [0.084, 0.02], [0.08, 0.032], [0, 0.032]], { segments: 24, bevel: 0.001 }))), glass: at(kit.lathe([[0.076, 0.033], [0.076, 0.17], [0.062, 0.22], [0.03, 0.247], [0, 0.252], [0, 0.249], [0.029, 0.244], [0.06, 0.218], [0.0735, 0.17], [0.0735, 0.033]], { segments: 24, bevel: 0 })) };
}
/** Sanduhr mit vier Messingsäulen, fast durchgelaufen */
function hourglass(kit: Kit): { brass: BufferGeometry[]; glass: BufferGeometry; sand: BufferGeometry } {
  const at = (g: BufferGeometry) => kit.place(g, { at: cell(1, 1), rotate: [0, 20, 0] }), half: V2[] = [[0.006, 0.125], [0.02, 0.1], [0.046, 0.07], [0.05, 0.045], [0.04, 0.02]], bulb: V2[] = [...half.map(([r, y]): V2 => [r, 0.25 - y]).reverse(), ...half.slice(1)];
  const discs = [0, 0.232].map((y) => kit.place(kit.lathe([[0, 0], [0.066, 0], [0.07, 0.004], [0.07, 0.012], [0.062, 0.018], [0, 0.018]], { segments: 26, bevel: 0.0008 }), { at: [0, y, 0] })), rods = [45, 135, 225, 315].map((a) => kit.place(kit.lathe([[0, 0], [0.005, 0], [0.004, 0.09], [0.008, 0.107], [0.004, 0.124], [0.005, 0.214], [0, 0.214]], { segments: 8, bevel: 0 }), { at: [Math.sin((a * Math.PI) / 180) * 0.057, 0.018, Math.cos((a * Math.PI) / 180) * 0.057] }));
  const sand = kit.paint(at(kit.lathe([[0, 0.02], [0.038, 0.02], [0.046, 0.045], [0.03, 0.056], [0, 0.078]], { segments: 18, bevel: 0 })), { tone: 0.8 });
  return { brass: [...discs, ...rods].map(at), glass: at(kit.lathe([...bulb].reverse().concat([[0, 0.02], [0, 0.23]]), { segments: 20, bevel: 0 })), sand };
}
/** Der Stein der beiden, wie im Lehrsaal gebaut, dazu sein Schild. Ohne Klickkörper: Man klickt die Vitrine an. */
async function prize(kit: Kit): Promise<Group> {
  const root = await leuchtstein.build(kit), meshes: Mesh[] = [], [x, y, z] = cell(0, 1);
  root.traverse((o: Object3D) => { const mesh = o as Mesh; if (mesh.isMesh && !mesh.name.startsWith("hotspot:")) meshes.push(mesh); });
  // Das Schild sitzt außen auf der Leiste unter dem Fach: Dahinter schnitt sie es ab.
  const sign = plate(kit, ["Novitas Fumus"], 0.0165), at = (g: BufferGeometry) => kit.place(g, { at: [x - 0.002, 0.846, DEEP + 0.002] });
  for (const mesh of meshes) { const { painted } = mesh.geometry.userData; mesh.geometry = kit.place(mesh.geometry, { at: [x, y + 0.075, z - 0.02], scale: 1.12, rotate: [8, 0, 0] }); mesh.geometry.userData.painted = painted; }
  const base = walnut(kit, kit.place(kit.lathe([[0, 0], [0.082, 0], [0.082, 0.01], [0.066, 0.02], [0.062, 0.062], [0.076, 0.074], [0, 0.076]], { segments: 24, bevel: 0.001 }), { at: [x, y, z - 0.02] }));
  return kit.part("vitrine-stein", ...meshes, kit.mesh(base, "holz-dunkel"), kit.mesh(kit.merge(sign.brass.map(at)), "messing"), kit.mesh(kit.merge(sign.ink.map(at)), "tafel"));
}
export default defineAsset({
  id: "vitrine",
  budget: { triangles: 35000, size: [0.66, 1.75, 0.39], tolerance: 0.03 },
  async build(kit) {
    const stone = await prize(kit), { wood, brass } = front(kit), copper = helm(kit), quartz = crystal(kit), glass = hourglass(kit);
    kit.ambient({ distance: 0.14, growth: 0.1, wall: false });
    const panes = [-1, 1].flatMap((s) => [[LOW + 0.21, 0.42], [HIGH + 0.2, 0.41]].map(([y, h]) => kit.place(kit.bevelBox(0.256, h, 0.003, { bevel: 0 }), { at: [s * 0.145, y, SHELF.glass] })));
    const back = kit.paint(kit.refine(kit.place(kit.bevelBox(0.6, 0.86, 0.012, { bevel: 0 }), { at: [0, 1.26, SHELF.back - 0.006] }), 0.1), { tone: 0.75 });
    const velvet = [LOW - 0.001, HIGH + 0.001].map((y) => kit.paint(kit.refine(kit.place(kit.bevelBox(0.57, 0.006, 0.28, { bevel: 0.002, segments: 1, rim: 0 }), { at: [0, y - 0.002, -0.005] }), 0.08), { tone: 0.5 }));
    return kit.group(
      kit.mesh(kit.merge([...carcass(kit), copper.wood, quartz.wood]), "holz"), kit.pivot("front", [0, 0, 0], kit.mesh(kit.merge(wood), "holz"), kit.mesh(cast(kit.merge(brass)), "messing")),
      kit.mesh(kit.merge([...velvet, back]), "samt"), kit.mesh(kit.merge(copper.copper), "kupfer"), kit.mesh(quartz.stone, "stein"), kit.mesh(kit.merge(glass.brass), "messing"), kit.mesh(glass.sand, "papier"),
      kit.mesh(kit.merge([quartz.glass, glass.glass]), "glas", { castShadow: false }), kit.mesh(kit.merge(panes), "glas", { castShadow: false }), stone,
      kit.hotspot("hotspot-vitrine", kit.place(kit.bevelBox(0.66, 1.75, 0.39, { bevel: 0 }), { at: [0, 0.875, 0] })),
    );
  },
});
