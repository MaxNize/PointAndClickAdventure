// Stufen, Wange und Treppenhaus. Ursprung: Fuß der Treppe an der Rückwand, x steigt mit den Stufen, die rechte Wand steht bei `RUN.length`.
import type { BufferGeometry } from "three";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { lying, plankOf, slab } from "../lehrsaal-huelle/slab.ts";

/** Acht Stufen bis zur rechten Wand. Ab `shaft` verschwinden sie hinter der Wange im Dunkeln. */
export const RUN = { steps: 8, go: 0.25, rise: 0.2, length: 2, front: 1.08, shaft: 1.5, ceiling: 3.13 } as const;
const { steps, go, rise, length, front, shaft, ceiling } = RUN;
/** Der Handlauf läuft gerade über den Stufenkanten */
export const RAIL = { z: 1.02, at: (x: number): number => 1.1 + (x * rise) / go } as const;
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
const mid = (z: number): number => Math.exp(-(((z - 0.5) / 0.2) ** 2));

/** Trittplatte, in der Mitte ausgetreten und blank */
function tread(kit: Kit, i: number): BufferGeometry {
  const w = go + 0.045, g = kit.refine(kit.bevelBox(w, 0.066, front - 0.02, { bevel: 0.014, segments: 2, rim: 0.03 }), 0.07);
  const worn = kit.deform(g, (p) => {
    const z = p.z + front / 2, edge = Math.max(0, 1 - (p.x + w / 2) / 0.2);
    if (p.y > 0) p.y -= mid(z) * (0.009 + 0.017 * edge) + 0.004 * kit.noise(p.x * 9 + i, z * 7, i);
    if (p.x < -w / 2 + 0.04) p.x += 0.008 * mid(z) + 0.006 * kit.noise(i * 3, z * 9, 2);
  });
  kit.paint(worn, { tone: -0.42 + 0.22 * kit.noise(i * 3.7, 1, 4), dirt: 0.4 });
  kit.paint(worn, { tone: 0.6, wear: 0.7, dirt: 0, where: ([, y, z]) => (y > -0.02 ? mid(z + front / 2) : 0) });
  return own(kit.place(worn, { at: [i * go - 0.03 + w / 2, (i + 1) * rise - 0.033, (front + 0.02) / 2] }));
}
const block = (kit: Kit, a: number, b: number, lo: number, hi: number, z: number, tone: number): BufferGeometry =>
  own(kit.paint(kit.place(slab(kit, b - a - 0.006, hi - lo - 0.006, 0.12, { bevel: 0.011, rows: 2 }), { at: [(a + b) / 2, (lo + hi) / 2, z - 0.06] }), { tone, dirt: 0.5 }));
/** Setzstufe: Schatten unter der Trittkante, Schuhspuren in der Mitte */
const riser = (kit: Kit, i: number): BufferGeometry => own(kit.paint(kit.place(kit.refine(kit.bevelBox(0.05, rise - 0.06, front - 0.04, { bevel: 0 }), 0.12), { at: [i * go + 0.03, (i + 0.5) * rise - 0.033, front / 2] }), { tone: -0.55 + 0.2 * kit.noise(i, 5, 1), dirt: 0.55 }));

/** Wange aus Quadern: Jede Lage ist so hoch wie eine Stufe und beginnt an ihr */
function flank(kit: Kit): BufferGeometry[] {
  const random = kit.rng("treppe-wange"), out: BufferGeometry[] = [];
  for (let row = 0; row < steps; row++) {
    const lo = row * rise, next = (row + 1) * go, tone = () => -0.72 + random() * 0.42;
    out.push(block(kit, row * go, next, lo, lo + rise - 0.064, front - 0.012 + random() * 0.006, tone()));
    for (let x = next; x < length - 0.05;) {
      const w = 0.26 + random() * 0.36, b = length - x - w < 0.16 ? length : x + w;
      out.push(block(kit, x, b, lo, lo + rise, front - 0.014 + random() * 0.01, tone())); x = b;
    }
  }
  // Kern hinter den Fugen, sonst sieht man hindurch
  for (let row = 0; row < steps; row++) out.push(own(kit.paint(kit.place(kit.bevelBox(length - row * go - 0.06, rise, 0.1, { bevel: 0 }), { at: [(length + row * go + 0.05) / 2, (row + 0.5) * rise - 0.04, front - 0.1] }), { tone: -1, dirt: 1 })));
  return out.map((g) => own(kit.paint(g, { tone: -1, dirt: 1, where: ([, y]) => Math.max(0, 1 - y / 0.28) * 0.6 })));
}
/** Vor dem Treppenhaus steht ein Pfeiler mit Eckquadern, darüber spannt ein Bogen zur Rückwand. Geschlossen, damit kein Fensterlicht hineinfällt. */
function portal(kit: Kit): BufferGeometry[] {
  const random = kit.rng("treppe-pfeiler"), out: BufferGeometry[] = [], base = 1.2, rows = 7, h = (ceiling - base) / rows;
  const stone = (a: number, b: number, y: number, z0: number, z1: number) => own(kit.paint(kit.place(kit.bevelBox(b - a - 0.006, h - 0.006, z1 - z0, { bevel: 0.012, segments: 1, rim: 0 }), { at: [(a + b) / 2, y + h / 2, (z0 + z1) / 2] }), { tone: -0.68 + random() * 0.4, dirt: 0.45 }));
  for (let i = 0; i < rows; i++) {
    const y = base + i * h, cut = shaft + (i % 2 ? 0.3 : 0.2), proud = random() * 0.007;
    out.push(stone(shaft - 0.012, cut, y, 0.92, front + 0.016 + proud), stone(cut, length, y, 0.94, front + random() * 0.006));
  }
  const foot = 2.62, arc = Array.from({ length: 13 }, (_, i): V2 => { const t = i / 12; return [0.93 - t * 0.93, foot + 0.24 * Math.sin(Math.PI * t) ** 0.8]; });
  const n = 7, voussoirs = Array.from({ length: n }, (_, i) => {
    const pick = (k: number): V2 => arc[Math.min(12, Math.round(k))], a = (i * 12) / n, b = ((i + 1) * 12) / n, hem: V2[] = [];
    for (let k = Math.round(b); k >= Math.round(a); k--) hem.push(pick(k));
    const [r] = hem.at(-1)!, [l] = hem[0], g = kit.extrude([...hem, [r - 0.003, ceiling], [l + 0.003, ceiling]], { depth: 0.16, bevel: 0.008, segments: 1, rim: 0 });
    // Der Umriss liegt in (z, y): so drehen, dass die Dicke auf x fällt
    return own(kit.paint(kit.place(g, { rotate: [0, -90, 0], at: [shaft + 0.15, 0, 0.0] }), { tone: -0.6 + random() * 0.4, dirt: 0.45 }));
  });
  return [...out, ...voussoirs];
}
/** Innen wird es nach oben hin schwarz: Dort geht die Treppe weiter, ohne dass man etwas sieht */
function dark(kit: Kit): BufferGeometry {
  const sheet = (w: number, h: number, at: V3, rotate: V3) => kit.place(kit.bevelBox(w, h, 0.01, { bevel: 0 }), { at, rotate });
  return own(kit.paint(kit.merge([sheet(0.5, 2, [1.75, 2.15, 0.09], [0, 0, 0]), sheet(1, 2, [1.985, 2.15, 0.5], [0, 90, 0]), sheet(0.5, 1, [1.75, 3.1, 0.5], [90, 0, 0])]), { tone: -1, dirt: 1 }));
}
export const stairs = (kit: Kit): BufferGeometry[] => {
  const each = Array.from({ length: steps }, (_, i) => i);
  return [...each.map((i) => tread(kit, i)), ...each.map((i) => riser(kit, i)), ...flank(kit), ...portal(kit), dark(kit)];
};

/** Ein gedrechselter Stab, Fuß im Ursprung */
export const rod = (kit: Kit, h: number): BufferGeometry => kit.lathe([[0, 0], [0.024, 0], [0.024, 0.05], [0.014, 0.062], [0.02, 0.09], [0.024, h * 0.32], [0.013, h * 0.72], [0.021, h - 0.1], [0.014, h - 0.085], [0.018, h], [0, h]], { segments: 7, bevel: 0, along: "y", crease: 40 });
/** Handlauf mit gewölbter Krone, liegt entlang X. `rows` teilt die Krone in der Länge, daran hängt, wie fein sie bemalt wird. */
export function handrail(kit: Kit, long: number, rows = 14): { rail: BufferGeometry; crown: BufferGeometry } {
  return {
    rail: lying(kit, plankOf(kit, 0.055, long, 0.085, { bevel: 0.016, rows: 8 }), [0, 0, 0]),
    crown: kit.place(lying(kit, plankOf(kit, 0.085, long, 0.05, { bevel: 0.014, rows, tone: 0.1 }), [0, 0, 0]), { rotate: [-90, 0, 0] }),
  };
}
/** Geländer aus Eiche: Handlauf bis zum Pfeiler, zwei gedrechselte Stäbe je Stufe. Oben im Korridor geht es weiter (treppe-lehrgang). */
export function banister(kit: Kit): BufferGeometry[] {
  const angle = (Math.atan2(rise, go) * 180) / Math.PI, a = 0.06, b = shaft + 0.02, long = Math.hypot(b - a, RAIL.at(b) - RAIL.at(a)), wood = handrail(kit, long);
  const rail = kit.place(wood.rail, { rotate: [0, 0, angle], at: [(a + b) / 2, RAIL.at((a + b) / 2), RAIL.z] });
  const crown = kit.place(wood.crown, { rotate: [0, 0, angle], at: [(a + b) / 2 - 0.016, RAIL.at((a + b) / 2) + 0.022, RAIL.z] });
  const rods = Array.from({ length: 6 }, (_, i) => [0.085, 0.21].filter((x) => i || x > 0.1).map((x) => {
    const at = i * go + x, foot = (i + 1) * rise - 0.004;
    return kit.paint(kit.place(rod(kit, RAIL.at(at) - foot), { at: [at, foot, RAIL.z] }), { tone: -0.3 + 0.4 * kit.noise(i * 5, x * 9, 3) });
  })).flat();
  kit.paint(crown, { wear: 0.75, tone: 0.35 });
  return [rail, own(crown), ...rods];
}
