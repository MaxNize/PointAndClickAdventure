// Deckel mit runden Schultern: ringsum eine gekehlte Leiste auf Gehrung, darin ein Feld mit einer Rosette im Kerbschnitt.
// Sie ist mit dem Zirkel gezeichnet und mit dem Messer geschnitten, kein Blatt ist genau wie das andere.
import type { BufferGeometry } from "three";
import { moulding, walnut } from "../kit/joinery.ts";
import { finish, type V2, type V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

/** Höhen ab der Fuge. `line`: Höhe der goldenen Naht, das Holz beginnt darüber */
export const LID = { w: 0.22, d: 0.16, h: 0.051, line: 0.0028, inset: 0.031, side: 0.016 } as const;
const { w: W, d: D, h: H } = LID;
const plan = { w: W, d: D };

/** Außenlinie des Deckels [Einzug, Höhe], von der Naht über die Schulter bis zum Feld */
export const SHOULDER: V2[] = [[0.0008, LID.line], [0, LID.line + 0.0008], ...Array.from({ length: 10 }, (_, i): V2 => { const a = (i / 9) * Math.PI * 0.5; return [LID.inset * (1 - Math.cos(a)), LID.side + (H - 0.0015 - LID.side) * Math.sin(a)]; })];

const R = 0.0305;
/** Tiefe des Schnitts in Metern: sechs Blätter, ein Ring, darum kleine Kerben */
function carving(kit: Kit): (x: number, z: number) => number {
  const random = kit.rng("rosette"), petals = Array.from({ length: 6 }, (_, i) => ({ turn: ((i * 60 + 30 + (random() - 0.5) * 3.2) * Math.PI) / 180, deep: 0.85 + random() * 0.3 })), chips = Array.from({ length: 26 }, () => 0.75 + random() * 0.45);
  const groove = (d: number, half: number, deep: number) => Math.max(0, 1 - Math.abs(d) / half) * deep;
  return (x, z) => {
    const r = Math.hypot(x, z), angle = Math.atan2(z, x);
    let deep = groove(r - R * 1.1, 0.0011, 0.0011);
    for (const p of petals) {
      const u = r * Math.cos(angle - p.turn), v = Math.abs(r * Math.sin(angle - p.turn));
      if (u > 0 && u < R) deep = Math.max(deep, Math.min(0.0028, Math.max(0, Math.sqrt(R * R - (u - R / 2) ** 2) - R * 0.866 - v) * 0.72 * p.deep));
    }
    const k = (((angle / (2 * Math.PI)) * 26) % 26 + 26) % 26, i = Math.floor(k), t = (r - R * 1.18) / (R * 0.24), wide = 0.42 * (1 - t);
    if (t > 0 && t < 1) deep = Math.max(deep, Math.max(0, wide - Math.abs(k - i - 0.5)) * 0.0042 * chips[i]!);
    return deep;
  };
}

/** Gitterlinien über `size`, eng nur, wo geschnitzt ist */
function lines(size: number): number[] {
  const near = Math.min(size / 2 - 0.004, R * 1.43), fine = Math.round((2 * near) / 0.0009), out = Array.from({ length: fine + 1 }, (_, i) => -near + (2 * near * i) / fine), rim = [0, 0.0018, 0.0036].map((v) => size / 2 - v).filter((v) => v > near);
  return [...rim.map((v) => -v), ...out, ...rim.reverse()];
}

/** Gitter mit Blick nach oben */
function sheet(xs: number[], zs: number[], at: (x: number, z: number) => V3): BufferGeometry {
  const index: number[] = [], row = xs.length, points = zs.flatMap((z) => xs.flatMap((x) => at(x, z)));
  for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < row - 1; i++) { const a = j * row + i, c = a + row; index.push(a, c, a + 1, a + 1, c, c + 1); }
  return finish({ points, index }, { crease: 48 });
}

/** Feine Maserung: Das Rezept ist für Möbel gemacht, an etwas so Kleinem wären die Jahre sonst fingerbreit */
export function fineGrain(g: BufferGeometry): BufferGeometry {
  const uv = g.attributes.uv;
  if (uv) for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 1.9, uv.getY(i) * 3.2);
  return g;
}

/** Holz des Deckels: Leiste, geschnitztes Feld, Brett darunter. Von unten ausgehöhlt. */
export function lid(kit: Kit): BufferGeometry {
  const hollow: V2[] = [[LID.inset, H - 0.008], [0.017, H - 0.016], [0.01, 0.018], [0.009, 0.0004], [0.0048, 0.0004], [0.0048, LID.line]];
  const rim = moulding(kit, plan, [...SHOULDER, ...hollow], { step: 0.012, seed: "box-deckel" });
  const w = W - 2 * LID.inset - 0.0004, d = D - 2 * LID.inset - 0.0004, cut = carving(kit), depth = new Map<string, number>(), key = (x: number, z: number) => `${x.toFixed(5)},${z.toFixed(5)}`;
  const field = kit.uv(sheet(lines(w), lines(d), (x, z) => {
    const border = Math.min(w / 2 - Math.abs(x), d / 2 - Math.abs(z)), deep = cut(x, z);
    depth.set(key(x, z), deep);
    return [x, H - 0.0022 * Math.max(0, 1 - border / 0.0035) ** 2 - deep, z];
  }), "grain", { along: "x" });
  const top = kit.paint(kit.paint(walnut(kit, field, 0.12, { spread: 0, wear: 0.3 }), { tone: -0.75, dirt: 0.55, where: ([x, , z]) => Math.min(1, (depth.get(key(x, z)) ?? 0) / 0.0011) }), { wear: 0.35, where: ([x, , z]) => (cut(x, z) > 0.0001 ? 0 : Math.max(0, kit.noise(x * 60, 1, z * 90) - 0.45)) });
  const under = walnut(kit, kit.place(kit.board(w + 0.004, 0.004, d + 0.004, { bevel: 0, rim: 0 }), { at: [0, H - 0.0075, 0] }), -0.2);
  // Vorn, wo man ihn anhebt, ist er heller gegriffen
  const sides = rim.map((g) => kit.paint(walnut(kit, g, 0.1, { spread: 0.12, wear: 0.6 }), { wear: 0.65, where: ([x, y, z]) => (z > 0.05 ? Math.max(0, 1 - Math.hypot((Math.abs(x) - 0.045) / 0.028, (y - 0.012) / 0.016)) : Math.max(0, 1 - Math.hypot((Math.abs(x) - W / 2) / 0.02, z / 0.035, (y - 0.02) / 0.02)) * 0.8) }));
  return fineGrain(kit.merge(top, under, ...sides));
}

/** Goldene Naht: eine schmale Einlage rund um die Unterkante, dieselbe Linie wie der Horizont unter dem Zitat */
export const seamLine = (kit: Kit): BufferGeometry => kit.merge(moulding(kit, { w: W + 0.0006, d: D + 0.0006 }, [[0, 0], [0, LID.line], [0.0045, LID.line], [0.0045, 0]], { step: 1, seed: "naht" }));
