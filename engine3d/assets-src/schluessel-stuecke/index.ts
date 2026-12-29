// Der alte Schlüssel in fünf Stücken und das Leder, auf dem sie liegen (FA-E-62). Jedes Stück und jede Naht aus Leim ist ein eigener Teil. Ein Stück liegt flach auf y = 0
// und hat seinen Ursprung in seiner Mitte: Darum dreht es sich. Nach -z zeigt, was am heilen Schlüssel zum Griff zeigt, der Bart nach +x.
import { CatmullRomCurve3, MathUtils, TubeGeometry, Vector3, type BufferGeometry } from "three";
import { shaft } from "../abgebrochener-schluessel/schaft.ts";
import { defineAsset } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { BIT_OUT, BOW_LONG, BREAKS, MAT, PIECES, PITCH, RADIUS, WIDE } from "./measures.ts";

const BORE = 0.0042, HALF = PITCH / 2;
/** Bruch zwischen Stück `i` und dem darunter, als Höhe je Winkel */
const edge = (i: number) => (a: number) => BREAKS[i]!(Math.cos(a));
const rod = (kit: Kit, from: number, to: number, top: number | undefined, bottom: number, rings: readonly V2[] = []) =>
  shaft(kit, { from, to, radius: RADIUS, bore: BORE, low: edge(bottom), ...(top !== undefined && { high: edge(top) }), rings });

/** Dreipass auf einem kurzen Hals */
function bow(kit: Kit): BufferGeometry[] {
  const foot = -BOW_LONG / 2, middle = BOW_LONG / 2 - 0.034, neck = foot + 0.013;
  const loops = [90, 210, 330].map((deg) => {
    const a = (deg * Math.PI) / 180;
    return kit.tube(kit.circle(0.0135, 40).map(([x, y]): V3 => [x + Math.cos(a) * 0.0165, middle + y + Math.sin(a) * 0.0165, 0]), 0.0047, { closed: true, radial: 14 });
  });
  const stem = kit.lathe([[0, neck - 0.001], [RADIUS, neck - 0.001], [0.0128, neck + 0.0035], [0.0092, neck + 0.0075], [0.0062, neck + 0.012], [0.0055, middle - 0.012], [0, middle - 0.012]], { segments: 40, bevel: 0.0006 });
  return [rod(kit, foot, neck, undefined, 0), stem, ...loops];
}
/** Schaft mit einer deutlichen Kerbe an der linken Seite */
function notched(kit: Kit): BufferGeometry {
  const bite = kit.place(kit.bevelBox(0.014, 0.0135, 0.05, { bevel: 0 }), { at: [-RADIUS - 0.0005, 0, 0] });
  return kit.csg.cut(rod(kit, -HALF, HALF, 0, 1), [bite]);
}
/** Schlichter Bart mit einem Schlitz, nach rechts */
function bit(kit: Kit): BufferGeometry[] {
  const plate = kit.place(kit.bevelBox(BIT_OUT - 0.006, 0.0265, 0.0072, { bevel: 0.0011, segments: 2 }), { at: [0.006 + (BIT_OUT - 0.006) / 2, 0, 0] });
  const slot = kit.place(kit.bevelBox(0.013, 0.0052, 0.03, { bevel: 0 }), { at: [BIT_OUT - 0.0045, 0, 0] });
  return [rod(kit, -HALF, HALF, 3, 4), kit.csg.cut(plate, [slot])];
}

/** Altes Messing: matt, an den Brüchen frisch und hell, damit man ihre Form liest */
function brass(kit: Kit, g: BufferGeometry, long: number, bottom: number, top: number | undefined): BufferGeometry {
  const beaten = kit.deform(g, (p) => { p.z += 0.0007 * (kit.noise(p.x * 140, p.y * 140, p.z * 140) - 0.5); });
  kit.paint(kit.paintWear(kit.paint(beaten, { dirt: 0.35, wear: 0.35, tone: 0.35 }), { amount: 0.85, dirt: 0.55, radius: 0.004 }), {
    wear: 1, dirt: -0.6, tone: 0.6,
    where: ([x, y]) => {
      const u = Math.max(-1, Math.min(1, x / RADIUS)), near = (d: number) => (Math.abs(x) < RADIUS * 1.1 ? Math.max(0, 1 - Math.abs(d) / 0.0016) : 0);
      return near(y + long / 2 - BREAKS[bottom]!(u)) + (top === undefined ? 0 : near(long / 2 + BREAKS[top]!(u) - y));
    },
  });
  // Vom Stehen ins Liegen: y zeigt danach nach -z, die Unterseite liegt auf
  const lying = kit.place(beaten, { rotate: [-90, 0, 0], at: [0, RADIUS, 0] });
  lying.userData.painted = true;
  return lying;
}

/** Leim über der Fuge `i`: ein Wulst, der der Linie des Bruchs folgt, ungleich dick, zu den Seiten hin verschwindet er in ihr. */
const THIN = 0.0009, DROP = 0.0016, STEPS = 72, ROUND = 8;
function bead(i: number): BufferGeometry {
  const at = (k: number) => { const a = MathUtils.lerp(-0.12, 1.12, k) * Math.PI, u = Math.cos(a); return new Vector3(u * RADIUS, RADIUS + Math.sin(a) * RADIUS, -BREAKS[i]!(u)); };
  const path = new CatmullRomCurve3(Array.from({ length: STEPS / 2 + 1 }, (_, k) => at((2 * k) / STEPS))), tube = new TubeGeometry(path, STEPS, 1, ROUND), position = tube.attributes.position!, p = new Vector3(), c = new Vector3();
  for (let n = 0; n < position.count; n++) {
    const k = Math.floor(n / (ROUND + 1)) / STEPS, wave = Math.sin(k * 19 + i * 2.3) * Math.sin(k * 7.4 + i), side = Math.min(1, Math.min(k, 1 - k) * 5), thick = (THIN + DROP * Math.max(0, wave) ** 2) * side;
    path.getPointAt(k, c); p.fromBufferAttribute(position, n).sub(c).multiplyScalar(thick).add(c);
    position.setXYZ(n, p.x, p.y, p.z);
  }
  return tube;
}

/** Weiches dunkles Leder, an den Rändern liegt es auf dem Tisch */
function mat(kit: Kit): BufferGeometry {
  const { wide: w, deep: d, round } = MAT, flat = kit.place(kit.extrude(kit.rect(w, d, round, 6), { depth: 0.003, bevel: 0.0012, segments: 2, rim: 0 }), { rotate: [-90, 0, 0] });
  const soft = kit.deform(kit.refine(flat, 0.026), (p) => {
    const rim = Math.min(w / 2 - Math.abs(p.x), d / 2 - Math.abs(p.z)), fall = Math.max(0, 1 - rim / 0.03) ** 2;
    p.y += -0.009 * fall + 0.0012 * (kit.noise(p.x * 16, 3, p.z * 16) - 0.5) * (1 - fall);
  });
  const worn = kit.paint(soft, { tone: -0.55, dirt: 0.25 });
  worn.userData.painted = true;
  return worn;
}

export default defineAsset({
  id: "schluessel-stuecke",
  budget: { triangles: 60000, size: [0.49, 0.045, 0.32], tolerance: 0.03 },
  build(kit) {
    kit.ambient({ distance: 0.012, growth: 0.1, ground: false, wall: false });
    const long = { griff: BOW_LONG, kerbe: PITCH, wulst: PITCH, schaft: PITCH, bart: PITCH };
    const metal = {
      griff: kit.merge(...bow(kit)), kerbe: notched(kit), wulst: rod(kit, -HALF, HALF, 1, 2, [[-0.0055, WIDE], [0.0055, WIDE]]),
      schaft: rod(kit, -HALF, HALF, 2, 3), bart: kit.merge(...bit(kit)),
    };
    const parts = PIECES.map((id, i) => {
      const part = kit.part(`stueck-${id}`, kit.mesh(brass(kit, metal[id], long[id], i, i ? i - 1 : undefined), "messing"));
      return part;
    });
    const seams = PIECES.slice(1).map((_, i) => kit.part(`naht-${i + 1}`, kit.mesh(bead(i), "messing")));
    return kit.group(...parts, ...seams, kit.part("unterlage", kit.mesh(mat(kit), "leder")));
  },
});
