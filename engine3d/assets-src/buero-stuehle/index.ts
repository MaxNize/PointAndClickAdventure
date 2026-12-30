// Zwei Stühle im Büro. Der von Ordo Cera ist hoch, gepolstert und genagelt, der für Besuch niedriger und aus blankem Holz: Wer dort säße,
// blickte auf. Ursprung: Mitte unter dem Amtsstuhl, vorn ist +Z zum Pult. Der Besucherstuhl steht davor und schaut zurück.
import type { BufferGeometry } from "three";
import { finer } from "../kit/finer.ts";
import { defineAsset } from "../kit/index.ts";
import { sheet } from "../kit/ink.ts";
import { spindle, walnut } from "../kit/joinery.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { lying, plankOf } from "../lehrsaal-huelle/slab.ts";

const VISITOR = { x: -0.7, z: 1.35 } as const;
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
/** Kantholz, ringsum geschlossen: zwei Hälften mit dem Rücken aneinander, Länge auf Y */
const both = (kit: Kit, w: number, h: number, d: number, rows: number): BufferGeometry => { const half = kit.place(plankOf(kit, w, h, d / 2, { bevel: 0.003, rows }), { at: [0, 0, d / 4] }); return kit.merge(half, kit.place(half, { rotate: [0, 180, 0] })); };
/** Lehnenpfosten: unten gerade, ab dem Sitz nach hinten geneigt */
const lean = (y: number, seat: number, by: number): number => Math.max(0, y - seat) * by;
/** Vorderbein, gedrechselt zwischen zwei eckigen Stücken */
const turned = (h: number): V2[] => [[0, 0.05], [0.013, 0.05], [0.0175, 0.062], [0.012, 0.075], [0.0165, 0.1], [0.0205, h * 0.45], [0.016, h * 0.7], [0.0125, h - 0.115], [0.019, h - 0.105], [0.0125, h - 0.095], [0, h - 0.095]];

type Spec = { seat: number; top: number; wide: number; deep: number; by: number; tone: number };
function frame(kit: Kit, { seat, top, wide, deep, by, tone }: Spec): BufferGeometry[] {
  const out: BufferGeometry[] = [], a = wide / 2 - 0.024, b = deep / 2 - 0.022, rail = seat - 0.075, add = (g: BufferGeometry, at: V3, t = 0, wear = 0.6) => out.push(walnut(kit, kit.place(g, { at }), tone + t, { wear }));
  const bar = (w: number, h: number, d: number) => kit.board(w, h, d, { bevel: 0.0035, segments: 2, rim: 0 });
  for (const s of [-1, 1]) {
    add(bar(0.042, 0.052, 0.042), [s * a, 0.026, b], -0.15, 0.9); add(bar(0.042, 0.1, 0.042), [s * a, seat - 0.05, b]); add(spindle(kit, turned(seat), 18), [s * a, 0, b], 0.12);
    const post = kit.deform(both(kit, 0.04, top, 0.036, 9), (p) => { p.z -= lean(p.y + top / 2, seat, by); });
    add(post, [s * a, top / 2, -b], 0, 0.7);
    add(bar(0.022, 0.05, deep - 0.08), [s * a, rail + 0.02, 0], -0.05); add(bar(0.018, 0.026, deep - 0.08), [s * a, 0.15, 0], 0.1, 0.9);
  }
  add(bar(wide - 0.08, 0.05, 0.022), [0, rail + 0.02, b], 0.05); add(bar(wide - 0.08, 0.05, 0.022), [0, rail + 0.02, -b], -0.1); add(bar(wide - 0.08, 0.024, 0.018), [0, 0.15, 0], 0.1, 0.9);
  return out;
}
/** Querholz der Lehne, oben leicht geschwungen und vom Anfassen blank */
function crossbar(kit: Kit, s: Spec, y: number, h: number, thick: number, arch = 0): BufferGeometry {
  const b = s.deep / 2 - 0.022, g = kit.deform(lying(kit, both(kit, h, s.wide - 0.05, thick, 8), [0, 0, 0]), (p) => { if (p.y > 0) p.y += arch * (1 - (p.x / (s.wide / 2)) ** 2); p.z -= lean(y + p.y, s.seat, s.by) + 0.012 * (1 - (p.x / (s.wide / 2)) ** 2); });
  return kit.paint(walnut(kit, kit.place(g, { at: [0, y, -b] }), s.tone + 0.08, { wear: 0.7 }), { wear: 0.85, where: ([x, q]) => (arch ? Math.max(0, 1 - Math.abs(q - s.top) / 0.05) * kit.noise(x * 13, q * 9, 2) : 0) });
}
/** Polster: in der Mitte voll, am Rand unter die Nägel gezogen, Fläche in XY, Schauseite +Z */
const cushion = (kit: Kit, w: number, h: number, full: number, seed: number): BufferGeometry => {
  const g = kit.deform(sheet(w, h, 0.009, 14, 13), (p) => { const u = Math.min(1, Math.abs(p.x / (w / 2))), v = Math.min(1, Math.abs(p.y / (h / 2))); if (p.z > 0) p.z += full * (1 - u ** 4) * (1 - v ** 4) + 0.0018 * (kit.noise(p.x * 26, p.y * 26, seed) - 0.5); });
  return own(kit.paint(kit.paintWear(kit.paint(g, { tone: 0.05, dirt: 0.2 }), { amount: 0.4, radius: 0.02 }), { wear: 0.6, tone: 0.25, where: ([x, y]) => 0.8 * Math.max(0, 1 - Math.hypot(x / (w * 0.4), y / (h * 0.4))) * (0.3 + kit.noise(x * 14, y * 14, seed)) }));
};
const nails = (kit: Kit, w: number, h: number, z: number): BufferGeometry => { const spots: V3[] = [], line = (n: number, f: (t: number) => V2) => { for (let i = 0; i < n; i++) { const [x, y] = f(i / n); spots.push([x, y, z]); } }, a = w / 2 - 0.012, b = h / 2 - 0.012; line(9, (t) => [-a + 2 * a * t, b]); line(11, (t) => [a, b - 2 * b * t]); line(9, (t) => [a - 2 * a * t, -b]); line(11, (t) => [-a, -b + 2 * b * t]); return kit.rivets(spots, { radius: 0.0048, height: 0.003, segments: 7, up: [0, 0, 1] }); };

function office(kit: Kit): { wood: BufferGeometry[]; hide: BufferGeometry[]; steel: BufferGeometry[] } {
  const s: Spec = { seat: 0.46, top: 1.2, wide: 0.5, deep: 0.48, by: 0.09, tone: -0.15 }, b = s.deep / 2 - 0.022, w = s.wide - 0.1, h = 0.5, mid = 0.88, tilt = -(Math.atan(s.by) * 180) / Math.PI;
  const flat: V3 = [-90, 0, 0], back = (g: BufferGeometry) => kit.place(g, { at: [0, mid, -b - lean(mid, s.seat, s.by) + 0.006], rotate: [tilt, 0, 0] });
  const rear = own(kit.paint(kit.place(kit.bevelBox(w, h, 0.006, { bevel: 0.001, rim: 0 }), { at: [0, 0, -0.012] }), { tone: -0.3 }));
  return { wood: [...frame(kit, s), crossbar(kit, s, 0.6, 0.05, 0.026), crossbar(kit, s, s.top - 0.045, 0.085, 0.032, 0.02)], hide: [kit.place(cushion(kit, s.wide - 0.012, s.deep - 0.01, 0.024, 1), { at: [0, s.seat + 0.005, 0.004], rotate: flat }), back(cushion(kit, w, h, 0.02, 2)), back(rear)], steel: [back(nails(kit, w, h, 0.0095))] };
}
function visitor(kit: Kit): BufferGeometry[] {
  const s: Spec = { seat: 0.43, top: 0.9, wide: 0.46, deep: 0.44, by: 0.1, tone: 0 }, slat = (x: number) => kit.deform(both(kit, 0.05, 0.34, 0.011, 4), (p) => { p.z -= lean(p.y + 0.66, s.seat, s.by) + 0.012 * (1 - ((p.x + x) / 0.23) ** 2); }), b = s.deep / 2 - 0.022;
  const seat = kit.uv(kit.deform(kit.place(sheet(s.wide + 0.01, s.deep + 0.02, 0.024, 12, 12), { at: [0, -0.012, 0], rotate: [-90, 0, 0] }), (p) => { const u = Math.abs(p.x / 0.235), v = Math.abs(p.z / 0.23), edge = Math.max(u, v); if (p.y > 0) p.y -= 0.007 * Math.max(0, 1 - Math.hypot(p.x / 0.2, (p.z + 0.02) / 0.18) ** 2) + (edge > 0.99 ? 0.005 : 0); }), "grain", { along: "x" });
  const worn = kit.paint(walnut(kit, kit.place(seat, { at: [0, s.seat + 0.012, 0.004] }), 0.1, { wear: 0.7 }), { wear: 0.8, tone: 0.3, where: ([x, , z]) => Math.max(0, 1 - Math.hypot(x / 0.2, z / 0.18)) * kit.noise(x * 15, z * 9, 4) });
  const all = [...frame(kit, s), worn, crossbar(kit, s, 0.49, 0.04, 0.022), crossbar(kit, s, s.top - 0.04, 0.075, 0.024, 0.014), ...[-0.12, 0, 0.12].map((x) => walnut(kit, kit.place(slat(x), { at: [x, 0.66, -b] }), 0.05))];
  return all.map((g) => kit.place(g, { at: [VISITOR.x, 0, VISITOR.z], rotate: [0, 180, 0] }));
}

export default defineAsset({
  id: "buero-stuehle",
  budget: { triangles: 12000, size: [1.18, 1.22, 1.93], tolerance: 0.06 },
  build(kit) {
    kit.ambient({ distance: 0.14, growth: 0.04, detail: 0.05, ground: true, wall: false });
    const { wood, hide, steel } = office(kit);
    return kit.group(kit.mesh(own(kit.merge(wood, visitor(kit))), "holz-dunkel"), finer(kit, "polster", 2.6, kit.mesh(own(kit.merge(hide)), "leder")), kit.mesh(kit.merge(steel), "stahl-blank"));
  },
});
