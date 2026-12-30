// Treppe von der Halle hinauf zum Lehrgang: zwei Stufen stehen im Raum, der Rest steigt im Gang nach rechts ins Dunkel. Jede Stufe ist in der
// Mitte ausgetreten. Der ganze Gang gehört hierher, die Hülle hat an dieser Stelle nur ein Loch.
import type { BufferGeometry } from "three";
import { KALK } from "../kit/kalk.ts";
import { heads, own } from "../kit/doorway.ts";
import { defineAsset } from "../kit/index.ts";
import { finish, type V2, type V3 } from "../kit/solid.ts";
import { type Goods, put } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { laid } from "../krankenfluegel-nachttische/crockery.ts";
import { plate } from "../werkstatt-huelle/timber.ts";
import { climb, lift, SHAFT, STEPS, WALL } from "./measures.ts";

const { from: FROM, go: GO, rise: RISE, count: COUNT } = STEPS, { half: HALF, spring: SPRING, end: END } = SHAFT;
const clamp = (v: number) => Math.max(0, Math.min(1, v));
/** Wie dunkel es im Gang wird, 0 am Bogen, 1 an der Rückwand */
const gloom = (x: number) => clamp((x - WALL) / (END - WALL - 0.1)) ** 1.5;

/** Grundriss einer Stufe: vorn gerundete Ecken, hinten gerade */
function outline(front: number, back: number, half: number, round: number): V2[] {
  const corner = (s: 1 | -1) => Array.from({ length: 6 }, (_, i): V2 => { const a = (Math.PI / 2) * (i / 5); return [front + round * (1 - Math.cos(a)), s * (half - round * (1 - Math.sin(a)))]; });
  return round > 0 ? [[back, -half], [back, half], ...corner(1).reverse(), ...corner(-1)] : [[back, -half], [back, half], [front, half], [front, -half]];
}
/** Stufe Nummer `i` aus einem Stein, die Mulde sitzt genau in der Mitte und zieht die Vorderkante mit */
function step(kit: Kit, i: number, random: () => number): BufferGeometry {
  const front = FROM + i * GO, top = (i + 1) * RISE, high = i < 2 ? top + 0.03 : RISE + 0.03, plan = outline(front - 0.02, front + GO + 0.02, i === 0 ? 1.03 : i === 1 ? HALF - 0.03 : HALF + 0.02, i === 0 ? 0.17 : 0), shade = gloom(front) * 0.9;
  const raw = kit.place(kit.extrude(plan, { depth: high, bevel: 0.016, segments: 1, rim: 0 }), { rotate: [-90, 0, 0], at: [0, top - high, 0] });
  const g = kit.deform(kit.refine(raw, i < 4 ? 0.19 : 0.3), (p) => { if (p.y > top - 0.03) p.y -= 0.024 * Math.exp(-((p.z / 0.3) ** 2)) * (1 - 0.45 * clamp((p.x - front) / GO)); });
  kit.paint(g, { tone: -0.05 + random() * 0.25 - shade, dirt: 0.35 });
  kit.paint(g, { tone: -0.75, dirt: 0.5, where: ([x, y, z]) => Math.max(clamp((Math.abs(z) - 0.5) * 2.4) * 0.6, y < top - 0.03 ? 0.55 : clamp((x - front) / GO - 0.55) * 1.2) });
  return own(kit.paint(g, { tone: 0.75 - shade, wear: 0.5, dirt: 0.05, where: ([x, y, z]) => (y > top - 0.05 ? Math.exp(-((z / 0.36) ** 2)) * clamp(1.15 - (x - front) / GO) : 0) }));
}
/** Wände und Tonne des Gangs aus einem Stück, Blick nach innen. Das Gewölbe steigt mit der Treppe. */
function shaft(kit: Kit): BufferGeometry {
  const xs = [WALL, 0.46, 0.62, 0.8, ...Array.from({ length: 7 }, (_, i) => 0.8 + ((END - 0.8) * (i + 1)) / 7)], sides = 8, arch = 20, across = 2 * sides + arch, points: number[] = [], index: number[] = [], n = across + 1;
  for (const x of xs) for (let i = 0; i < n; i++) {
    const low = -0.06, high = SPRING + lift(x), up = i <= sides ? i / sides : i >= sides + arch ? (across - i) / sides : 1, a = Math.PI * clamp((i - sides) / arch);
    points.push(x, up < 1 ? low + (high - low) * up : high + Math.sin(a) * HALF, Math.cos(a) * HALF);
  }
  for (let k = 0; k < xs.length - 1; k++) for (let i = 0; i < across; i++) { const a = k * n + i, b = a + n; index.push(a, a + 1, b + 1, a, b + 1, b); }
  const g = finish({ points, index }, { crease: 60 }), { noise } = kit;
  kit.paint(g, { tone: KALK.wall, dirt: 0.1 });
  kit.paint(g, { tone: -0.35, dirt: 0.35, where: ([x, y, z]) => clamp(1 - (y - climb(x)) / 0.9) * 0.5 + Math.max(0, noise(x * 1.7, y * 1.3, z) - 0.5) });
  kit.paint(g, { tone: 1, wear: 0.3, where: ([x, y]) => Math.exp(-(((y - climb(x) - 1.02) / 0.16) ** 2)) * noise(x * 3, y * 4, 5) * 0.6 });
  kit.paint(g, { tone: -1, dirt: 0.6, where: ([x]) => gloom(x) });
  return Object.assign(g, { userData: { painted: true, uv: "wall" } });
}
/** Rückwand oben, wo die Treppe weiterführt: Dort kommt kein Licht mehr hin */
const beyond = (kit: Kit): BufferGeometry => kit.place(plate(kit, 2 * HALF + 0.1, 4), { at: [END, 2, 0], rotate: [0, -90, 0] });

const REACH = 0.9;
/** Handlauf an der hinteren Wand, oben blank von Händen, auf drei Stützen */
function rail(kit: Kit): BufferGeometry[] {
  const at = (x: number): V3 => [x, climb(x) + REACH, -HALF + 0.075], line: V3[] = [[0.42, at(0.42)[1] - 0.1, -HALF + 0.02], [0.44, at(0.44)[1] - 0.05, -HALF + 0.07], at(0.56), at(END - 0.02)];
  const bar = kit.paint(kit.tube(line, 0.019, { bend: 0.06, radial: 10 }), { tone: 0, dirt: 0.2 });
  kit.paint(bar, { tone: 0.9, wear: 1, dirt: 0, where: ([x], n) => clamp(n[1] * 1.4 - 0.2) * (1 - gloom(x) * 0.6) });
  return [own(bar), ...[0.72, 1.28, 1.84].flatMap((x) => { const [, y] = at(x); return [kit.tube([[x, y - 0.1, -HALF], [x, y - 0.1, -HALF + 0.06], [x, y - 0.015, -HALF + 0.075]], 0.009, { bend: 0.03, radial: 6 }), kit.place(kit.lathe([[0, 0], [0.032, 0], [0.028, 0.008], [0, 0.01]], { segments: 12, bevel: 0 }), { at: [x, y - 0.1, -HALF], rotate: [90, 0, 0] })]; }).map((g) => own(kit.paint(g, { tone: -0.4, dirt: 0.3 })))];
}
/** Ausleger neben dem Bogen mit Wegweiser. Er ist schräg zur Wand gedreht: So liest man ihn aus der Halle, und er nimmt das Licht der Raummitte an. */
function signpost(kit: Kit): Goods {
  const z = -1.38, y = 2.5, w = 0.66, h = 0.18, x = -0.1, iron = [
    kit.tube([[WALL, y + 0.2, z], [-0.46, y + 0.2, z], [-0.49, y + 0.225, z], [-0.46, y + 0.25, z], [-0.435, y + 0.23, z]], 0.011, { bend: 0.02, radial: 7 }),
    kit.tube([[WALL, y - 0.2, z], [WALL - 0.03, y + 0.02, z - 0.02], [0, y + 0.19, z - 0.012]], 0.009, { bend: 0.12, radial: 6 }),
    ...[-1, 1].map((s) => kit.tube([[x + s * 0.24, y + 0.2, z], [x + s * 0.24, y + 0.07, z]], 0.006, { radial: 6 })), kit.place(kit.bevelBox(0.012, 0.56, 0.05, { bevel: 0.003, segments: 1, rim: 0 }), { at: [WALL - 0.004, y + 0.02, z] }),
  ];
  const board = kit.place(kit.paint(kit.extrude(kit.rect(w, h, 0.02, 3), { depth: 0.014, bevel: 0.003, segments: 1, rim: 0 }), { tone: 0.55, dirt: 1 }), { at: [x, y, z - 0.007] });
  const arrow = kit.place(kit.text7("→", { height: 0.062, depth: 0.0035, weight: 0.17, align: "center", bevel: 0 }), { at: [x + 0.235, y - 0.031, z + 0.0066] });
  const goods: Goods = { gusseisen: iron.map((g) => own(kit.paint(g, { tone: 0.2, wear: 0.4, dirt: 0.2 }))), stein: [own(board)], tafel: [kit.place(kit.text7("Lehrgang", { height: 0.062, depth: 0.0035, align: "center", weight: 0.16, bevel: 0 }), { at: [x - 0.07, y - 0.029, z + 0.0066] }), arrow], "eisen-matt": [heads(kit, [[x - w / 2 + 0.022, y], [x + w / 2 - 0.022, y]], z + 0.007, 0.007)] };
  // Um die Kante an der Wand gedreht
  return put(kit, put(kit, goods, { at: [-WALL, 0, -z] }), { at: [WALL, 0, z], rotate: [0, -35, 0] });
}

export default defineAsset({
  id: "halle-treppe",
  budget: { triangles: 14000, size: [2.36, 4.05, 2.87], tolerance: 0.1 },
  build(kit) {
    kit.ambient({ distance: 0.3, growth: 0.04, detail: 0.12, wall: false, ground: true });
    const random = kit.rng("halle-stufen"), signs = signpost(kit), walls = [shaft(kit), Object.assign(kit.paint(beyond(kit), { tone: -1, dirt: 0.8 }), { userData: { painted: true, uv: "wall" } })];
    return kit.group(
      kit.mesh(Object.assign(kit.merge(walls), { userData: { painted: true, uv: "wall" } }), "putz"),
      ...laid(kit, { ...signs, putz: Array.from({ length: COUNT }, (_, i) => step(kit, i, random)), gusseisen: [...rail(kit), ...signs.gusseisen!] }),
      kit.hotspot("hotspot-treppe", kit.merge([kit.place(kit.bevelBox(0.62, 2.7, 1.74, { bevel: 0 }), { at: [0.36, 1.35, 0] }), kit.place(kit.bevelBox(0.3, 0.3, 2.06, { bevel: 0 }), { at: [-0.12, 0.15, 0] })])),
    );
  },
});
