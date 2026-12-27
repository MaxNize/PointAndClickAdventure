// Drei gebastelte Vögel, jeder anders gebaut: Papier auf Rippen mit geklebtem Flügel, Holzspäne im Fächer, gefaltetes Papier. Schnabel nach +X,
// Flügel entlang Z, Rücken nach +Y. Der Faden greift im Ursprung an, 4 bis 6 cm über dem Rücken.
import type { BufferGeometry } from "three";
import { cast } from "../kit/fittings.ts";
import { finish, type V2, type V3 } from "../kit/solid.ts";
import { type Goods, stack } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";

const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** Zwei Häute aus einem Gitter: oben und unten, 1,4 mm auseinander */
function leaf(on: (s: number, t: number) => V3, across: number, along: number): BufferGeometry {
  const points: number[] = [], index: number[] = [], row = along + 1;
  for (const y of [0.0007, -0.0007]) for (let i = 0; i <= across; i++) for (let k = 0; k <= along; k++) { const p = on(i / across, k / along); points.push(p[0], p[1] + y, p[2]); }
  const under = (across + 1) * row, quad = (a: number, b: number, c: number, d: number) => index.push(a, b, c, a, c, d);
  for (let i = 0; i < across; i++) for (let k = 0; k < along; k++) { const a = i * row + k; quad(a, a + 1, a + row + 1, a + row); quad(under + a, under + a + row, under + a + row + 1, under + a + 1); }
  const edge: number[] = [...Array.from({ length: along }, (_, k) => k), ...Array.from({ length: across }, (_, i) => i * row + along), ...Array.from({ length: along }, (_, k) => across * row + along - k), ...Array.from({ length: across }, (_, i) => (across - i) * row)];
  edge.forEach((a, i) => { const b = edge[(i + 1) % edge.length]!; quad(a, under + a, under + b, b); });
  return finish({ points, index }, { crease: 50 });
}
/** Spiegelt an der Mitte des Vogels: Punkte und Laufrichtung */
const other = (s: number) => (g: BufferGeometry): BufferGeometry => {
  if (s > 0) return g;
  const m = g.clone(), i = m.index!, p = m.attributes.position!, n = m.attributes.normal!;
  for (let k = 0; k < p.count; k++) { p.setZ(k, -p.getZ(k)); n.setZ(k, -n.getZ(k)); }
  for (let k = 0; k < i.count; k += 3) { const a = i.getX(k); i.setX(k, i.getX(k + 1)); i.setX(k + 1, a); }
  m.userData = { ...g.userData }; return m;
};
/** Rumpf aus Holz: runde Schnitte entlang X. `line` nennt je Schnitt x, Mitte y, halbe Höhe und halbe Breite. */
function carved(kit: Kit, line: readonly (readonly [number, number, number, number])[], sides = 14): BufferGeometry {
  const points: number[] = [], index: number[] = [];
  for (const [x, y, high, wide] of line) for (let k = 0; k < sides; k++) { const a = (k / sides) * Math.PI * 2; points.push(x, y + Math.cos(a) * high, Math.sin(a) * wide); }
  for (let i = 1; i < line.length; i++) for (let k = 0; k < sides; k++) { const a = (i - 1) * sides + k, b = (i - 1) * sides + ((k + 1) % sides); index.push(a, a + sides, b, b, a + sides, b + sides); }
  return own(kit.paintWear(kit.uv(finish({ points, index }, { crease: 55 }), "grain", { along: "x" }), { amount: 0.5, dirt: 0.3, radius: 0.01 }));
}
const eyes = (kit: Kit, x: number, y: number, z: number): BufferGeometry[] => [-1, 1].map((s) => cast(kit.place(kit.head({ radius: 0.0052, segments: 10 }), { at: [x, y, z * s], up: [0, 0.15, s] }), { wear: 0.6 }));
/** Faden zur Decke, bleibt senkrecht, auch wenn der Vogel schräg darin hängt */
const thread = (kit: Kit, up: number): BufferGeometry => own(kit.paint(kit.tube([[0, 0, 0], [0, up, 0]], 0.0013, { radial: 5 }), { tone: 0.2 }));
/** Schlaufen vom Rücken zum Faden */
const harness = (kit: Kit, from: readonly V3[]): BufferGeometry => own(kit.paint(kit.merge(...from.map((p) => kit.tube([p, [0, 0, 0]], 0.0011, { radial: 5 }))), { tone: -0.5 }));

const DY = -0.05;
/** Schwalbe: Papier auf Rippen. Ein Flügel war in drei Stücken und sitzt nicht mehr ganz gerade. */
export function swallow(kit: Kit, up: number): Goods {
  const span = 0.33, front = (s: number) => 0.055 + 0.05 * Math.sin(s * 2.6) - 0.15 * s ** 2, rise = (s: number) => 0.015 + 0.13 * s - 0.09 * s * s, chord = (s: number) => mix(0.115, 0.03, s ** 1.4), ribs = 5;
  const plain = (s: number, t: number): V3 => [front(s) - chord(s) * t * (1 - 0.12 * Math.abs(Math.sin(s * ribs * Math.PI))), DY + rise(s) + 0.012 * Math.sin(t * Math.PI), 0.018 + s * span];
  /** Bruchlinien quer durch den Flügel: Spannweite an Vorder- und Hinterkante */
  const cracks: readonly V2[] = [[0.3, 0.46], [0.7, 0.6]], shifted = (s: number, t: number): V3 => { const p = plain(s, t), past = cracks.map(([a, b]) => Math.max(0, s - mix(a, b, t))); return [p[0] - (past[0]! > 0 ? 0.004 : 0) + past[1]! * 0.05, p[1] - past[0]! * 0.045 + past[1]! * 0.1, p[2]]; };
  const out: Goods = { papier: [], holz: [], "holz-dunkel": [], messing: [] };
  for (const s of [1, -1]) {
    const on = s > 0 ? shifted : plain, side = other(s), sheet = leaf(on, 24, 6);
    out.papier!.push(side(own(kit.paint(kit.paint(sheet, { tone: 0.75, dirt: 0.06 }), { tone: -0.45, dirt: 0.25, where: ([x, , z]) => Math.max(0, kit.noise(x * 26, s, z * 26) - 0.56) * 2.4 }))));
    out.holz!.push(...Array.from({ length: ribs + 1 }, (_, i) => side(kit.paint(kit.tube([0, 0.35, 0.7, 1].map((t): V3 => { const p = on((i / ribs) * 0.985, t); return [p[0], p[1] - 0.002, p[2]]; }), 0.0021, { radial: 5 }), { tone: 0.5 }))), side(kit.paint(kit.tube(Array.from({ length: 16 }, (_, i) => on(i / 15, 0)), 0.0032, { radial: 6, taper: (t) => 1.15 - 0.5 * t }), { tone: 0.5 })));
    if (s > 0) for (const [k, [a, b]] of cracks.entries()) for (const y of [0.0022, -0.0022]) out.papier!.push(own(kit.paint(kit.tube(Array.from({ length: 12 }, (_, i): V3 => { const t = i / 11, p = on(mix(a, b, t) + 0.012 * Math.sin(t * 9 + k), t); return [p[0], p[1] + y, p[2]]; }), 0.0042, { radial: 6, taper: (t) => 0.6 + 0.8 * kit.noise(t * 7, k, y * 900) }), { tone: -0.8, wear: 0.3 })));
  }
  const body = carved(kit, [[-0.13, DY + 0.006, 0.004, 0.004], [-0.09, DY + 0.003, 0.014, 0.013], [-0.03, DY, 0.026, 0.023], [0.03, DY, 0.031, 0.027], [0.075, DY + 0.006, 0.026, 0.023], [0.098, DY + 0.016, 0.021, 0.019], [0.12, DY + 0.021, 0.02, 0.018], [0.136, DY + 0.02, 0.013, 0.012], [0.144, DY + 0.018, 0.0055, 0.0055], [0.168, DY + 0.013, 0.0008, 0.0008]]);
  // Gegabelter Schwanz
  for (const s of [1, -1]) out.papier!.push(other(s)(own(kit.paint(leaf((u, t) => [-0.1 - 0.15 * t, DY + 0.006 + 0.012 * t, 0.002 + u * (0.016 + 0.03 * t) + 0.045 * t * t], 3, 6), { tone: 0.6, dirt: 0.12 }))));
  return stack(out, { "holz-dunkel": [body], messing: eyes(kit, 0.119, DY + 0.028, 0.0155), papier: [harness(kit, [[0.055, DY + 0.028, 0], [-0.05, DY + 0.022, 0]])], stoff: [thread(kit, up)] });
}
/** Spanvogel: Flügel und Schwanz sind aufgefächerte Holzspäne, mit Zwirn gebunden */
export function shavings(kit: Kit, up: number): Goods {
  const random = kit.rng("spanvogel"), out: BufferGeometry[] = [], n = 11;
  /** Ein Span: schmal am Fuß, vorn breit mit gekerbter Spitze */
  const chip = (long: number, wide: number) => kit.extrude([[0, -0.0035], [long * 0.45, -wide * 0.5], [long * 0.86, -wide * 0.56], [long, 0], [long * 0.86, wide * 0.56], [long * 0.45, wide * 0.5], [0, 0.0035]], { depth: 0.0016, bevel: 0, rim: 0 });
  const lay = (g: BufferGeometry, turn: number, tilt: number, at: V3) => kit.place(kit.place(g, { rotate: [-90, 0, 0] }), { rotate: [0, turn, tilt], at });
  const tint = (g: BufferGeometry) => own(kit.paint(g, { tone: 0.35 - random() * 0.9, wear: 0.2 }));
  for (const s of [1, -1]) for (let i = 0; i < n; i++) { const t = i / (n - 1), turn = -s * mix(62, 128, t); out.push(tint(lay(chip(mix(0.23, 0.13, t ** 1.3), 0.026), turn, 9 + random() * 4, [0.028 - t * 0.05, DY + 0.008 - t * 0.003 + (i % 2) * 0.0022, s * 0.012]))); }
  for (let i = 0; i < 9; i++) { const t = i / 8 - 0.5; out.push(tint(lay(chip(0.17 - Math.abs(t) * 0.05, 0.023), 180 + t * 78, 8 + (i % 2) * 0.9, [-0.06, DY + 0.002 + (i % 2) * 0.0022, 0]))); }
  const body = carved(kit, [[-0.085, DY, 0.006, 0.01], [-0.05, DY - 0.002, 0.015, 0.016], [0, DY, 0.021, 0.02], [0.04, DY + 0.005, 0.021, 0.018], [0.07, DY + 0.02, 0.015, 0.012], [0.09, DY + 0.038, 0.015, 0.0125], [0.106, DY + 0.043, 0.0135, 0.011], [0.12, DY + 0.041, 0.007, 0.006], [0.148, DY + 0.034, 0.0008, 0.0008]], 10);
  const wrap = own(kit.paint(kit.tube(Array.from({ length: 56 }, (_, i): V3 => { const a = (i / 14) * Math.PI * 2; return [-0.052 - i * 0.00022, DY + Math.cos(a) * 0.017, Math.sin(a) * 0.0185]; }), 0.0018, { radial: 5 }), { tone: 0.1 }));
  return { "holz-dunkel": [body], papier: [...out, wrap, harness(kit, [[0.03, DY + 0.024, 0], [-0.045, DY + 0.014, 0]])], messing: eyes(kit, 0.104, DY + 0.047, 0.0095), stoff: [thread(kit, up)] };
}
/** Dreiecke mit beiden Seiten: Papier hat keine Rückseite, die fehlen dürfte */
function bothSides(faces: readonly V3[][]): BufferGeometry {
  const points: number[] = [], index: number[] = [];
  for (const [a, b, c] of faces as [V3, V3, V3][]) {
    const u = b.map((v, i) => v - a[i]!), w = c.map((v, i) => v - a[i]!), n = [u[1]! * w[2]! - u[2]! * w[1]!, u[2]! * w[0]! - u[0]! * w[2]!, u[0]! * w[1]! - u[1]! * w[0]!], long = Math.hypot(...n) || 1;
    for (const [off, order] of [[0.0005, [0, 1, 2]], [-0.0005, [0, 2, 1]]] as const) { const at = points.length / 3; for (const p of [a, b, c]) points.push(...p.map((v, i) => v + (n[i]! / long) * off)); index.push(...order.map((k) => at + k)); }
  }
  return finish({ points, index }, { crease: 5 });
}
/** Gefaltet aus einem alten Bauplan: lauter ebene Flächen */
export function folded(kit: Kit, up: number): Goods {
  const y = DY - 0.02, back: V3 = [-0.02, y + 0.052, 0], keel: V3 = [0.01, y - 0.028, 0], chest: V3 = [0.062, y + 0.02, 0], rump: V3 = [-0.08, y + 0.018, 0], crown: V3 = [0.142, y + 0.112, 0], nape: V3 = [0.116, y + 0.098, 0], beak: V3 = [0.186, y + 0.082, 0], tail: V3 = [-0.2, y + 0.098, 0];
  const faces: V3[][] = [];
  for (const s of [1, -1]) {
    const hip: V3 = [-0.01, y + 0.012, s * 0.03], root: V3 = [0.045, y + 0.026, s * 0.018], heel: V3 = [-0.062, y + 0.026, s * 0.018], bend: V3 = [0.006, y + 0.078, s * 0.13], tip: V3 = [-0.045, y + 0.062, s * 0.265], rear: V3 = [-0.06, y + 0.056, s * 0.12];
    for (const f of [[chest, keel, hip], [keel, rump, hip], [chest, hip, root], [hip, rump, heel], [hip, heel, back], [hip, back, root], [root, bend, back], [back, bend, rear], [back, rear, heel], [bend, tip, rear], [chest, root, nape], [nape, root, back], [nape, crown, chest], [crown, beak, nape], [heel, rump, tail], [back, heel, tail]]) faces.push(s > 0 ? f : [f[0]!, f[2]!, f[1]!]);
  }
  const paper = own(kit.paint(kit.refine(bothSides(faces), 0.03), { tone: 0.85, dirt: 0.05 }));
  kit.paint(paper, { tone: -0.35, dirt: 0.2, where: ([a, b, c]) => Math.max(0, kit.noise(a * 24, b * 24, c * 24) - 0.55) * 2.2 });
  // Reste der Zeichnung auf den Flügeln
  const ink = [1, -1].flatMap((s) => [0.12, 0.34, 0.56].map((t) => { const [bend, tip, rear] = [[0.006, 0.078, 0.13], [-0.045, 0.062, 0.265], [-0.06, 0.056, 0.12]].map(([a, b, c]): V3 => [a!, y + b!, c! * s]) as [V3, V3, V3], on = (u: number): V3 => { const at = (k: 0 | 1 | 2) => mix(mix(rear[k], bend[k], u), tip[k], t); return [at(0), at(1), at(2)]; }; return kit.tube([on(0.12), on(0.88)], 0.0012, { radial: 4 }); }));
  return { papier: [paper, harness(kit, [back])], tafel: [own(kit.merge(...ink))], stoff: [thread(kit, up)] };
}
