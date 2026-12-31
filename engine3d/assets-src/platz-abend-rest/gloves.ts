// Zwei Fäustlinge auf dem Boden, aus denselben Umrissen wie `handschuh-rechts`, ohne einzelne Maschen: Aus 2,4 m trägt der Ton je Ecke das
// Gestrick. Der eine liegt flach, der andere quer darüber und behält die Rundung der Hand. Er folgt dem unteren und steckt nirgends in ihm.
import type { BufferGeometry } from "three";
import { core, HAND, THUMB } from "../handschuh-rechts/form.ts";
import { finish, type V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { smooth } from "../platz-huelle/plan.ts";

/** Ein Handschuh: Wolle und Bündchen in einem anderen Garn */
export type Mitten = { wool: BufferGeometry; rib: BufferGeometry };
/** Bündchen von innen nach außen: Höhe, Halbmesser quer und tief. Innen ist es offen, man sieht in den leeren Handschuh. */
const CUFF = [[0.03, 0.026, 0.008], [0.004, 0.031, 0.0115], [0, 0.0345, 0.0145], [0.005, 0.038, 0.0175], [0.027, 0.0365, 0.0165], [0.047, 0.039, 0.0175], [0.0505, 0.033, 0.0125]] as const, RIBS = 40;

function cuff(kit: Kit): BufferGeometry {
  const points: number[] = [], index: number[] = [];
  for (const [y, a, b] of CUFF) for (let i = 0; i < RIBS; i++) { const t = (i / RIBS) * Math.PI * 2, out = i % 2 ? -0.0011 : 0.0011; points.push(Math.cos(t) * (a + out), y + 0.0018 * Math.sin(t * 3), Math.sin(t) * (b + out)); }
  for (let j = 0; j < CUFF.length - 1; j++) for (let i = 0; i < RIBS; i++) { const a = j * RIBS + i, b = j * RIBS + ((i + 1) % RIBS); index.push(a, a + RIBS, b + RIBS, a, b + RIBS, b); }
  return kit.paint(finish({ points, index }, { crease: 70 }), { tone: 0.6 });
}
function mitten(kit: Kit, seed: number): Mitten {
  const wool = kit.deform(kit.merge(core(HAND, 0.0012), core(THUMB, 0.0012)), (p) => { p.z += 0.0032 * (kit.noise(p.x * 45 + seed, p.y * 45, 4) - 0.5); });
  kit.paint(wool, { tone: 0.95, where: ([x, y, z]) => kit.noise(x * 210 + seed, y * 210, z * 210) }); kit.paint(wool, { tone: -0.6, dirt: 0.35, where: ([x, y]) => 0.55 * smooth(0.5, 0.75, kit.noise(x * 26, y * 26, seed)) });
  return { wool, rib: cuff(kit) };
}
const each = (m: Mitten, to: (g: BufferGeometry) => BufferGeometry): Mitten => { const own = (g: BufferGeometry) => { const out = to(g); out.userData.painted = true; return out; }; return { wool: own(m.wool), rib: own(m.rib) }; };

/** So weit reicht der untere Handschuh in die Höhe, mit Rand: Der obere liegt darauf wie auf einem Kissen. */
const CELL = 0.004, WIDE = 0.012;
function above(m: Mitten): (x: number, z: number) => number {
  const tops: V3[] = [m.wool, m.rib].flatMap((g) => { const p = g.attributes.position!; return Array.from({ length: p.count }, (_, i): V3 => [p.getX(i), p.getY(i), p.getZ(i)]); }), seen = new Map<string, number>();
  const raw = (i: number, k: number): number => { const key = `${i},${k}`, old = seen.get(key); if (old !== undefined) return old; const [x, z] = [i * CELL, k * CELL], high = tops.reduce((most, [px, py, pz]) => Math.max(most, py * smooth(WIDE * 2.4, WIDE, Math.hypot(px - x, pz - z))), 0); seen.set(key, high); return high; };
  return (x, z) => { const [u, v] = [x / CELL, z / CELL], [i, k] = [Math.floor(u), Math.floor(v)], [s, t] = [u - i, v - k]; return (raw(i, k) * (1 - s) + raw(i + 1, k) * s) * (1 - t) + (raw(i, k + 1) * (1 - s) + raw(i + 1, k + 1) * s) * t; };
}
/** Leere Wolle sackt nach unten durch, die Unterseite liegt auf. */
const FLOOR = 0.0012;
const settle = (kit: Kit, m: Mitten, base: (x: number, z: number) => number): Mitten => each(m, (g) => kit.deform(g, (p) => { p.y = Math.max(FLOOR, p.y) + base(p.x, p.z); }));

export function gloves(kit: Kit): { under: Mitten; over: Mitten } {
  // Rechte Hand, Rücken nach oben, die Finger nach links hinten.
  const under = settle(kit, each(mitten(kit, 3), (g) => kit.place(kit.place(g, { rotate: [-90, 0, 0] }), { at: [0.11, 0.0135, 0.035], rotate: [0, 62, 0] })), () => 0);
  // Linke Hand, Fläche nach oben, die Finger noch gebogen wie um etwas herum.
  const curl = (p: { y: number; z: number }) => { const far = Math.max(0, p.y - 0.1), a = Math.min(1.05, far * 11), r = 1 / 11; if (far > 0) { const z = p.z; p.y = 0.1 + Math.sin(a) * (r - z); p.z = z * Math.cos(a) + r * (1 - Math.cos(a)); } };
  const over = settle(kit, each(mitten(kit, 11), (g) => kit.place(kit.place(kit.deform(g, curl), { rotate: [-90, 0, 0] }), { at: [-0.005, 0.0145, 0.085], rotate: [0, -28, 0] })), above(under));
  return { under, over };
}
