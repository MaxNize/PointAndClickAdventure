// Boden aus großen Steinplatten. In ihm liegt der Prüfungskreis um den Tisch mit den Zeichen der sieben Metalle, dazu die
// Mittagslinie vom Fenster. Ausgetreten von der Tür zum Tisch, vor dem Tisch zwei Mulden, ringsum Kalkränder alter Tropfen.
import type { BufferGeometry } from "three";
import type { MaterialName } from "../../src/materials/names.ts";
import { SIGNS } from "../fenster-rund/signs.ts";
import type { V2, V3 } from "../kit/solid.ts";
import { type Goods, stack } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { CIRCLE, DOOR, FRONT, MERIDIAN, ROOM, STAND } from "./measures.ts";
import { facing } from "./stone.ts";

const SLAB = 0.64, THICK = 0.05;
const near = (d: number, r: number) => Math.max(0, 1 - d / r);
const toLine = ([x, z]: V2, [ax, az]: V2, [bx, bz]: V2) => {
  const t = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2)));
  return Math.hypot(x - ax - t * (bx - ax), z - az - t * (bz - az));
};
/** Weg der Prüflinge: Tür, um den Tisch, Standplatz */
const PATH: V2[] = [[ROOM.w + 0.3, DOOR.z], [7.4, 1.5], [6.6, 3.1], [4.4, 3.45]];
const trodden = (p: V2) => Math.max(...PATH.slice(1).map((b, i) => near(toLine(p, PATH[i], b), 0.62)));
/** Ringe aus Kalk: Mitte, Halbmesser, Breite */
const STAINS = [[3.0, 2.2, 0.2, 0.05], [3.25, 1.75, 0.11, 0.04], [6.2, 1.9, 0.26, 0.06], [5.4, 1.55, 0.13, 0.05], [2.2, 1.2, 0.17, 0.05], [6.7, 2.7, 0.15, 0.05], [3.9, 1.2, 0.09, 0.04], [2.5, 3.2, 0.24, 0.06]] as const;
const stain = (x: number, z: number) => Math.max(...STAINS.map(([a, b, r, w]) => near(Math.abs(Math.hypot(x - a, z - b) - r), w)));

function weather(kit: Kit, g: BufferGeometry): BufferGeometry {
  const { noise } = kit;
  const worn = kit.deform(g, (p) => {
    const hollow = Math.max(0, ...STAND.map(([x, z]) => near(Math.hypot(p.x - x, (p.z - z) * 0.7), 0.26)));
    if (p.y > -THICK * 0.6) p.y -= 0.007 * trodden([p.x, p.z]) * noise(p.x * 2.4, 1, p.z * 2.4) * 1.6 + 0.016 * hollow;
  });
  kit.paint(worn, { wear: 0.6, tone: 0.1, where: ([x, , z]) => trodden([x, z]) * (0.35 + 0.65 * noise(x * 4, 2, z * 4)) });
  kit.paint(worn, { dirt: 0.62, where: ([x, , z]) => stain(x, z) * (0.35 + 0.65 * noise(x * 9, 4, z * 9)) });
  kit.paint(worn, { tone: -0.7, where: ([x, , z]) => Math.max(near(x, 0.7), near(ROOM.w - x, 0.6) * (Math.abs(z - DOOR.z) < 0.8 ? 0 : 1), near(z, 0.6)) });
  worn.userData.painted = true;
  return worn;
}

/** Platten im Verband, kleine Unterschiede in Höhe und Neigung: Im flachen Licht liest man jede Kante */
export function slabs(kit: Kit): BufferGeometry[] {
  const random = kit.rng("platten-saal"), out: BufferGeometry[] = [], from = -0.45, to = ROOM.w + 0.55;
  for (let row = 0; row * SLAB < FRONT + 0.6; row++) {
    const z = -0.3 + (row + 0.5) * SLAB;
    for (let x = from - (row % 2 ? SLAB * 0.55 : 0.12) - random() * 0.05; x < to;) {
      const w = SLAB * (0.9 + random() * 0.55), tone = random() < 0.12 ? -0.9 : -0.5 + random() * 0.55;
      // Ohne Unterseite, sie liegt auf der zweiten Haut.
      const g = kit.refine(facing(kit.bevelBox(w - 0.007, THICK, SLAB - 0.007, { bevel: 0.007, segments: 1, rim: 0 }), [0, 1, 0], -0.5), z < 4.9 ? 0.17 : 0.4);
      out.push(weather(kit, kit.paint(kit.place(g, { at: [x + w / 2, -THICK / 2 - random() * 0.004, z], rotate: [(random() - 0.5) * 0.35, 0, (random() - 0.5) * 0.35] }), { tone, wear: 0.1 })));
      x += w;
    }
  }
  return out;
}

const polar = (a: number, r: number): V2 => [CIRCLE.x + Math.cos(a) * r, CIRCLE.z - Math.sin(a) * r];
const LIFT = 0.007;

/** Ringsteine des Prüfungskreises, fast schwarz, eine Spur höher als die Platten */
export function circleStones(kit: Kit): BufferGeometry[] {
  const random = kit.rng("kreis"), count = 28, { inner, outer } = CIRCLE;
  return Array.from({ length: count }, (_, i) => {
    const a0 = (2 * Math.PI * i) / count + 0.0025, a1 = (2 * Math.PI * (i + 1)) / count - 0.0025, line = (r: number): V2[] => [0, 0.33, 0.67, 1].map((k): V2 => { const [x, z] = polar(a0 + (a1 - a0) * k, r); return [x, -z]; });
    const g = facing(kit.place(kit.extrude([...line(outer), ...line(inner).reverse()], { depth: 0.03, bevel: 0.004, segments: 1, rim: 0 }), { rotate: [-90, 0, 0], at: [0, LIFT - 0.03 + random() * 0.002, 0] }), [0, 1, 0], -0.5);
    return weather(kit, kit.paint(kit.refine(g, 0.17), { tone: -1 + random() * 0.18 }));
  });
}

const INLAID: Readonly<Record<string, MaterialName>> = { kupfer: "kupfer", zinn: "stahl-blank" };
/** Zeichen im Kreis, von links nach rechts wie am Fenster */
export const SEVEN = ["blei", "zinn", "eisen", "gold", "kupfer", "quecksilber", "silber"] as const;
/**
 * Einlagen: zwei Reifen, die Mittagslinie und die sieben Zeichen im vorderen Halbkreis. Sie sind in die Tiefe gestreckt wie
 * Zeichen auf einer Straße, sonst wären sie von der Tür und der Kamera aus Striche. Kupfer und Zinn, die Metalle der Prüfung,
 * liegen in ihrem eigenen Metall, alles andere in Messing.
 */
export function inlays(kit: Kit): Goods {
  const y = LIFT + 0.0012, flat = (points: V3[], w: number, closed = false) => kit.tube(points, 0.004, { profile: [[-w, -0.002], [w, -0.002], [w, 0.002], [-w, 0.002]], normal: [0, 1, 0], closed });
  const hoop = (r: number) => flat(Array.from({ length: 96 }, (_, i): V3 => { const [x, z] = polar((2 * Math.PI * i) / 96, r); return [x, y, z]; }), 0.015, true);
  const out: Goods = {}, worn = (g: BufferGeometry) => kit.paint(g, { dirt: 0.12, wear: 0.5 });
  for (const [i, name] of SEVEN.entries()) {
    const a = Math.PI * (1.1 + (0.8 * i) / 6), [x, z] = polar(a, (CIRCLE.inner + CIRCLE.outer) / 2), wide = 0.31, deep = 0.4;
    const glyph = kit.merge(SIGNS[name].map((path) => flat(path.map(([u, v]): V3 => [u * wide, 0, -v * deep]), 0.0145)));
    (out[INLAID[name] ?? "messing"] ??= []).push(worn(kit.place(glyph, { at: [x, y, z], rotate: [0, (a * 180) / Math.PI - 270, 0] })));
  }
  const { x, from, to } = MERIDIAN, ticks = Array.from({ length: 12 }, (_, i) => { const z = from + 0.06 + i * 0.034, long = i % 3 ? 0.045 : 0.09; return flat([[x - long, 0.0012, z], [x + long, 0.0012, z]], 0.004); });
  return stack(out, { messing: [hoop(CIRCLE.inner + 0.035), hoop(CIRCLE.outer - 0.035), flat([[x, 0.0012, from], [x, 0.0012, to]], 0.01), ...ticks].map(worn) });
}
