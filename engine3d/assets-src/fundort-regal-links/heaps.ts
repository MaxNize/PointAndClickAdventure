// Was neben den Möbeln des Professors am Boden liegt. Beide Fundorte eines Möbels sind dasselbe Netz, gleich gedreht: Der Zufall hängt am
// Möbel, nicht an der ID des Assets, deshalb hier weder `kit.rng` noch `kit.board` und keine Abnutzung von selbst (`own`). Es ist nie zu sehen, ob dort etwas zu finden ist
// (Regeln in docs/licht-professorenzimmer.md). Ursprung: Mitte der Standfläche.
import { type BufferGeometry, Vector3 } from "three";
import type { MaterialName } from "../../src/materials/names.ts";
import { cloth } from "../bett-links/bedding.ts";
import { defineAsset } from "../kit/index.ts";
import { noise, rng } from "../kit/paint.ts";
import type { Placement, V2, V3 } from "../kit/solid.ts";
import type { Goods } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { wool } from "../professor-kiste/wool.ts";

export type Furniture = "regal" | "sessel" | "globus" | "kiste" | "teppich";
/** Kantenlänge des hellen Lappens und Maße des Klickkörpers */
export const RAG = 0.3, TARGET: V3 = [0.35, 0.18, 0.35], LOW: V3 = [0.39, 0.07, 0.35];
type Heap = (kit: Kit, random: () => number) => Goods;
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
const some = <T>(n: number, make: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => make(i));

/** Heller, zerknitterter Lappen oder Bogen Papier. Er hebt den Fundort vom dunklen Boden ab. */
function rag(kit: Kit, seed: number, { size = RAG, rough = 1, tone = 0.95 } = {}): BufferGeometry {
  const rise = (x: number, z: number) => 0.005 + rough * (0.02 * Math.max(0, noise(x * 13, z * 13, seed) - 0.35) + 0.007 * noise(x * 34, z * 34, seed + 4)), edge = (t: number) => 0.012 * (noise(t * 16, seed, 2) - 0.5);
  const g = cloth(20, 20, (v, u): V3 => { const x = (u - 0.5) * size, z = (v - 0.5) * size; return [x + edge(z) * Math.abs(u - 0.5) * 2, rise(x, z), z + edge(x + 3) * Math.abs(v - 0.5) * 2]; }, 0.003);
  kit.paint(g, { tone, dirt: 0.04 });
  return own(kit.paint(g, { dirt: 0.35, tone: 0.3, where: ([x, , z]) => Math.max(0, noise(x * 11, z * 11, seed + 9) - 0.62) * 3 }));
}
const lay = (kit: Kit, g: BufferGeometry, at: V3, turn: number, tip = 90): BufferGeometry => kit.place(g, { at, rotate: [0, turn, tip] });
/** Staubflocken: flache, zerzauste Klümpchen */
const fluff = (kit: Kit, random: () => number, n: number, r: number): BufferGeometry[] => some(n, () => {
  const a = random() * 6.3, far = Math.sqrt(random()) * r, s = 0.012 + random() * 0.016, seed = random() * 40;
  const g = kit.deform(kit.lathe([[0, 0], [s, 0], [s * 0.8, s * 0.22], [0, s * 0.3]], { segments: 9, bevel: 0 }), (p) => { const k = 0.7 + 0.7 * noise(p.x * 90 + seed, p.y * 90, p.z * 90); p.x *= k; p.z *= k; });
  return own(kit.paint(kit.place(g, { at: [Math.cos(a) * far, 0.011, Math.sin(a) * far] }), { tone: -0.55 + random() * 0.35, dirt: 0.5 }));
});
const regal: Heap = (kit, random) => {
  const cork = kit.lathe([[0, 0], [0.0125, 0], [0.0145, 0.004], [0.0165, 0.04], [0.015, 0.044], [0, 0.044]], { segments: 12, bevel: 0 });
  const pencil = kit.lathe([[0, 0], [0.0075, 0], [0.0075, 0.094], [0.0028, 0.114], [0, 0.114]], { segments: 6, bevel: 0 }), lead = kit.lathe([[0, 0], [0.003, 0], [0, 0.011]], { segments: 6, bevel: 0 });
  return { papier: [rag(kit, 3, { rough: 0.6 }), ...fluff(kit, random, 8, 0.1), own(kit.paint(wool(kit, random, { count: 26, x: 0.12, z: 0.12, high: 0.012, curl: 0.016 }), { tone: -0.6, dirt: 0.7 })), kit.paint(lay(kit, cork, [0.055, 0.03, 0.045], 24), { tone: -0.25 })], holz: [kit.paint(lay(kit, pencil, [0.035, 0.024, -0.06], -28), { tone: 0.5, wear: 0.4 })], tafel: [lay(kit, lead, [0.035 - Math.cos(0.489) * 0.112, 0.024, -0.06 - Math.sin(0.489) * 0.112], -28)] };
};
/** Verbogen und mit harten Kanten: jedes Dreieck für sich */
function facets(g: BufferGeometry, bend: (p: Vector3) => void): BufferGeometry {
  const flat = g.toNonIndexed(), p = flat.attributes.position, v = new Vector3();
  for (let i = 0; i < p.count; i++) { bend(v.fromBufferAttribute(p, i)); p.setXYZ(i, v.x, v.y, v.z); }
  flat.computeVertexNormals();
  flat.setIndex(some(p.count, (i) => i));
  return flat;
}
/** Zerknülltes Papier: grobe Kugel mit harten Knicken */
function ball(kit: Kit, r: number, seed: number, at: V3): BufferGeometry {
  const round = kit.lathe(some(9, (i): V2 => { const t = (i / 8) * Math.PI; return [Math.sin(t) * r, r - Math.cos(t) * r]; }), { segments: 13, bevel: 0, crease: 8 });
  return own(kit.paint(kit.place(facets(round, (p) => { const k = 0.78 + 0.5 * noise(p.x * 62 + seed, p.y * 62, p.z * 62); p.x *= k; p.z *= k; p.y = r + (p.y - r) * (0.75 + 0.3 * k); }), { at }), { tone: 1, dirt: 0.02 }));
}
const sessel: Heap = (kit, random) => ({
  papier: [rag(kit, 7), ball(kit, 0.036, 5, [-0.062, 0.012, -0.048]), ball(kit, 0.022, 12, [0.085, 0.012, 0.062]), ...some(30, () => {
    const a = random() * 6.3, far = Math.sqrt(random()) * 0.12, s = 0.007 + random() * 0.011;
    return own(kit.paint(kit.place(kit.bevelBox(s, s * 0.7, s * 0.85, { bevel: 0 }), { at: [Math.cos(a) * far, 0.016, Math.sin(a) * far], rotate: [random() * 90, random() * 90, 0] }), { tone: -0.35 - random() * 0.45, dirt: 0.2 }));
  })],
});
const globus: Heap = (kit, random) => {
  const around = (r: number): Placement => { const a = random() * 6.3, far = (0.25 + 0.75 * Math.sqrt(random())) * r; return { at: [Math.cos(a) * far, 0.019, Math.sin(a) * far], rotate: [0, random() * 360, 90] }; };
  const screw = () => kit.lathe([[0, 0], [0.004, 0.006], [0.0045, 0.032], [0.0105, 0.037], [0.0105, 0.041], [0, 0.043]], { segments: 8, bevel: 0 });
  const pin = () => kit.merge(kit.lathe([[0, 0], [0.0016, 0.003], [0.0016, 0.05], [0, 0.05]], { segments: 5, bevel: 0 }), kit.place(kit.lathe([[0, 0], [0.006, 0.004], [0.006, 0.008], [0, 0.012]], { segments: 7, bevel: 0 }), { at: [0, 0.048, 0] }));
  const button = kit.extrude({ outline: kit.circle(0.02, 18), holes: [-1, 1].map((s) => kit.circle(0.0035, 7).map(([x, y]): V2 => [x + s * 0.006, y]).reverse()) }, { depth: 0.005, bevel: 0.0012, segments: 1, rim: 0 });
  const shard = (i: number) => kit.extrude(some(4, (k): V2 => { const a = (k / 4) * 6.283 + random() * 0.8, r = 0.02 + random() * 0.018; return [Math.cos(a) * r, Math.sin(a) * r]; }), { depth: 0.006, bevel: 0.0012, segments: 1, rim: 0 }).translate(0, 0, i * 0.001);
  return {
    papier: [rag(kit, 11, { rough: 0.5 }), ...some(6, (i) => { const g = shard(i), { at, rotate } = around(0.115); return own(kit.paint(kit.place(g, { at, rotate: [-84, 0, rotate![1]] }), { tone: i % 2 ? -0.8 : -0.35 })); })],
    gusseisen: some(6, () => kit.place(screw(), around(0.11))), nietenstahl: some(6, () => kit.place(pin(), around(0.1))), "holz-dunkel": [kit.place(button, { at: [0.03, 0.016, 0.03], rotate: [-86, 0, 0] })],
  };
};
const kiste: Heap = (kit, random) => ({ papier: [rag(kit, 17, { rough: 0.4, tone: 0.7 }), own(wool(kit, random, { count: 58, x: 0.14, z: 0.14, high: 0.075, curl: 0.034 }))] });
/** Falte: Der Teppich hat sich aufgeworfen und zeigt sein helles Futter */
const teppich: Heap = (kit) => {
  const roll = (v: number, u: number): V3 => {
    const x = (u - 0.5) * 0.33, soft = Math.min(1, (0.5 - Math.abs(u - 0.5)) * 7), high = 0.034 * (0.35 + 0.65 * soft) + 0.004 * noise(x * 20, 2, 5), back = Math.min(1, v / 0.75), down = (Math.max(0, v - 0.75) / 0.25) * Math.PI;
    // Hinten liegt der umgeschlagene Rand auf, vorn läuft er in einem Bogen hinunter
    return [x + 0.006 * noise(x * 9, v * 9, 1), 0.0125 + (high / 2) * (1 + Math.cos(down)) - 0.02 * (1 - back) ** 2 * (0.4 + 0.6 * soft) + 0.005 * noise(x * 16, v * 8, 3) * back, -0.142 + 0.27 * back + 0.016 * Math.sin(down) + 0.01 * noise(x * 14, 4, 2) * (1 - back)];
  };
  const lining = cloth(30, 26, roll, 0.003), dust = some(9, (i) => kit.place(kit.bevelBox(0.008, 0.006, 0.007, { bevel: 0 }), { at: [(i / 8 - 0.5) * 0.25 + 0.01 * noise(i, 3, 1), 0.05, 0.02 + 0.05 * noise(i, 7, 2)], rotate: [i * 40, i * 70, 0] }));
  kit.paint(lining, { tone: 0.75, dirt: 0.1 });
  kit.paint(lining, { tone: -0.2, dirt: 0.3, where: ([x, , z]) => Math.max(0, (-0.06 - z) * 12) + 0.25 * noise(x * 60, z * 12, 1) });
  return { papier: [own(lining), ...dust.map((g) => own(kit.paint(g, { tone: -0.6, dirt: 0.4 })))] };
};
const HEAPS: Record<Furniture, Heap> = { regal, sessel, globus, kiste, teppich };

/** Einer der zwei Fundorte neben `furniture`. Die Seite entscheidet nur über die ID. */
export function spot(furniture: Furniture, side: "links" | "rechts") {
  const id = `fundort-${furniture}-${side}`, [w, h, d] = furniture === "teppich" ? LOW : TARGET;
  return defineAsset({
    id, budget: { triangles: 6500, size: [0.32, furniture === "kiste" ? 0.11 : 0.07, 0.32], tolerance: 0.07 },
    build(kit) {
      kit.ambient({ distance: 0.05, growth: 0, wall: false });
      return kit.group(...(Object.entries(HEAPS[furniture](kit, rng(`fundort/${furniture}`))) as [MaterialName, BufferGeometry[]][]).map(([name, list]) => kit.mesh(own(kit.merge(list)), name)), kit.hotspot(`hotspot-${furniture}-${side}`, kit.place(kit.bevelBox(w, h, d, { bevel: 0 }), { at: [0, h / 2, 0] })));
    },
  });
}
