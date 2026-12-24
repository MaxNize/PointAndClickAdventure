// Ein Torflügel: fünf Eichenbohlen auf einer Lage Querhölzer, zwei Messingbänder mit Lilie, Randband am Bogen, Türring.
import type { BufferGeometry, Object3D } from "three";
import type { Kit, V2, V3 } from "../kit/index.ts";
import { cast, turned } from "../siegelpresse/parts.ts";
import { arc, archTop, LEAF, type Side } from "./plan.ts";

const JOINTS = [LEAF.gap, 0.262, 0.498, 0.758, 1.004, LEAF.half], STRAPS = [0.556, 1.57];
/** Vorderseite der Bohlen. */
const FACE = LEAF.front;

/** Bohlen: 5 cm Eiche, oben nach dem Bogen gesägt, 3 bis 4 mm Fuge, jede steht anders. */
function planks(kit: Kit, s: Side): BufferGeometry[] {
  const random = kit.rng(`bohlen${s}`);
  return JOINTS.slice(1).map((end, i) => {
    const a = JOINTS[i] + (i ? 0.0018 : 0), b = end - 0.0018, steps = i === 4 ? 6 : 3, top = Array.from({ length: steps + 1 }, (_, k): V2 => { const u = b + ((a - b) * k) / steps; return [s * u, archTop(LEAF, u)]; });
    const lift = -random() * 0.0022, tone = (random() - 0.5) * 0.3;
    const g = kit.place(kit.refine(kit.extrude([[s * a, LEAF.bottom], [s * b, LEAF.bottom], ...top], { depth: 0.05, bevel: 0.005, segments: 1, rim: 0 }), 0.7), { at: [0, 0, FACE - 0.05 + lift] });
    kit.paint(g, { wear: 0.6, where: ([x, y, z], n) => (Math.max(...n.map(Math.abs)) < 0.95 ? 0.2 + 0.8 * kit.noise(x * 5, y * 5, z * 5, 9) : 0) });
    kit.paint(g, { tone });
    // Unten bestoßen und dunkel vom Wischwasser, am Ring von Händen poliert
    kit.paint(g, { dirt: 0.45, where: ([, y]) => 1 - (y - 0.05) / 0.35 });
    kit.paint(g, { wear: 0.3, where: ([x, y]) => 1 - Math.hypot(Math.abs(x) - 0.2, y - 1) * 3.2 });
    kit.paint(g, { dirt: 0.35, where: ([x, y]) => 1 - (archTop(LEAF, Math.abs(x)) - y) / 0.3 });
    g.userData.painted = true;
    return g;
  });
}

/** Rückseite: eine Lage Holz, außen drei Riegelhölzer. Man sieht sie nur von draußen. */
function backing(kit: Kit, s: Side): BufferGeometry[] {
  const slab: V2[] = [[s * (LEAF.gap + 0.002), LEAF.bottom + 0.004], [s * LEAF.half, LEAF.bottom + 0.004], ...Array.from({ length: 11 }, (_, k): V2 => { const u = LEAF.half + (LEAF.gap + 0.002 - LEAF.half) * (k / 10) ** 2; return [s * u, archTop(LEAF, u) - 0.004]; })];
  return [kit.place(kit.extrude(slab, { depth: 0.062, bevel: 0.002, segments: 1, rim: 0 }), { at: [0, 0, FACE - 0.114] }), ...[0.35, 1.2, 2.02].map((y) => kit.place(kit.board(LEAF.half - 0.06, 0.16, 0.016, { bevel: 0.004, rim: 0 }), { at: [s * (LEAF.half / 2), y, LEAF.back + 0.008] }))];
}

/** Umriss eines Bandes: `d` vom Rahmen zur Mitte, am Ende eine Lilie mit zwei eingerollten Blättern. */
function strapOutline(kit: Kit, s: Side, y: number): V2[] {
  const petal = kit.curve([[0.742, 0.027], [0.768, 0.05], [0.79, 0.086], [0.833, 0.108], [0.872, 0.093], [0.872, 0.067], [0.85, 0.056]], 4), spear = kit.curve([[0.862, 0.034], [0.905, 0.044], [0.95, 0.03], [1.012, 0]], 3);
  const half: V2[] = [[0, 0.064], [0.35, 0.056], [0.7, 0.049], [0.722, 0.044], ...petal, ...spear], full = [...half, ...half.slice(0, -1).reverse().map(([d, v]): V2 => [d, -v])];
  return full.map(([d, v]): V2 => [s * (1.188 - d), y + v]);
}

function straps(kit: Kit, s: Side): { plates: BufferGeometry[]; nails: BufferGeometry } {
  const plates = STRAPS.map((y) => {
    const g = kit.place(kit.extrude(strapOutline(kit, s, y), { depth: 0.012, bevel: 0.0035, segments: 1, rim: 0 }), { at: [0, 0, FACE] });
    return g;
  });
  const band = kit.place(kit.extrude([...arc({ half: 1.24, crown: 2.86 }, s * 0.012, s, 12), ...arc({ half: 1.125, crown: 2.735 }, s, s * 0.013, 12)], { depth: 0.009, bevel: 0.0025, segments: 1, rim: 0 }), { at: [0, 0, FACE] });
  const all = [...plates, band].map((g) => {
    cast(kit, g, { wear: 0.95 });
    kit.paint(g, { dirt: 0.4, tone: -0.4, where: ([x, y], n) => (n[2] > 0.95 ? 0.7 + 0.3 * kit.noise(x * 5, y * 9, 1, 6) : 0) });
    g.userData.painted = true;
    return g;
  });
  const at: V3[] = [...STRAPS.flatMap((y): V3[] => [...[0.075, 0.27, 0.47, 0.655].map((d): V3 => [s * (1.188 - d), y, FACE + 0.0115]), [s * (1.188 - 0.835), y + 0.083, FACE + 0.0115], [s * (1.188 - 0.835), y - 0.083, FACE + 0.0115]]),
    ...[0.16, 0.4, 0.62, 0.82].map((t): V3 => { const [x, y] = arc({ half: 1.155, crown: 2.768 }, s * t, s, 1)[0]; return [x, y, FACE + 0.0085]; })];
  const nails = kit.rivets(at, { radius: 0.0155, height: 0.012, segments: 7 });
  kit.paint(nails, { wear: 0.9, where: ([, , z]) => (z > FACE + 0.018 ? 1 : 0.3) });
  nails.userData.painted = true;
  return { plates: all, nails };
}

/** Türring an einer Rosette. Er hängt frei und schwingt nach, wenn der Flügel aufgeht. */
function knocker(kit: Kit, s: Side): Object3D[] {
  const y = 1.148, x = s * 0.2, r = 0.088;
  const plate = kit.place(turned(kit, [[0, 0], [0.072, 0], [0.074, 0.006], [0.066, 0.012], [0.05, 0.012], [0.044, 0.022], [0.03, 0.026], [0.024, 0.04], [0.013, 0.05], [0, 0.052]], 22), { at: [x, y, FACE] });
  const ring = kit.tube(Array.from({ length: 36 }, (_, i): V3 => { const a = (i / 36) * 2 * Math.PI; return [Math.sin(a) * r, -r + 0.004 + Math.cos(a) * r, 0]; }), 0.0115, { closed: true, radial: 10, taper: (t) => 0.86 + 0.32 * Math.sin(Math.PI * t) });
  kit.paint(plate, { wear: 0.8, where: ([, , z]) => (z > FACE + 0.024 ? 1 : 0.35) });
  kit.paint(plate, { dirt: 0.8, where: ([px, py, z]) => (z < FACE + 0.014 && Math.hypot(px - x, py - y) < 0.056 ? 1 : 0) });
  kit.paint(ring, { wear: 1, where: ([, py]) => (-py - 0.05) * 9 });
  plate.userData.painted = ring.userData.painted = true;
  return [kit.mesh(plate, "messing"), kit.pivot(`tuerring-${s < 0 ? "links" : "rechts"}`, [x, y - 0.014, FACE + 0.034], kit.mesh(ring, "messing"))];
}

/** Licht im Spalt: Es sitzt an der Stoßkante jedes Flügels und wandert mit, damit beim Öffnen nichts in der Luft steht. */
function slit(kit: Kit, s: Side): Object3D {
  const top = archTop(LEAF, 0) - 0.03, strip = (u0: number, u1: number, y0: number, y1: number) => kit.place(kit.bevelBox(u1 - u0, y1 - y0, 0.008, { bevel: 0 }), { at: [(s * (u0 + u1)) / 2, (y0 + y1) / 2, FACE - 0.012] });
  return kit.part(`torlicht-${s < 0 ? "links" : "rechts"}`, kit.mesh(kit.merge(strip(0.0002, LEAF.gap + 0.001, LEAF.bottom, top), strip(0.002, 1.185, 0.038, LEAF.bottom + 0.002)), "leuchten-gold", { castShadow: false }));
}

export function leaf(kit: Kit, s: Side, extra: readonly Object3D[]): Object3D {
  const { plates, nails } = straps(kit, s), hinge: V3 = [s * LEAF.half, 0, LEAF.back];
  const inner = kit.group(...planks(kit, s).map((g) => kit.mesh(g, "holz")), ...backing(kit, s).map((g) => kit.mesh(g, "holz-dunkel")), slit(kit, s),
    // Eigener Drehpunkt, damit die Beschläge keine dunklen Flecken in die großen Bohlen rechnen
    kit.pivot(`beschlag-${s < 0 ? "links" : "rechts"}`, [0, 0, 0], ...plates.map((g) => kit.mesh(g, "messing")), kit.mesh(nails, "messing"), ...knocker(kit, s), ...extra));
  inner.position.set(-hinge[0], 0, -hinge[2]);
  return kit.pivot(`torfluegel-${s < 0 ? "links" : "rechts"}`, hinge, inner);
}
