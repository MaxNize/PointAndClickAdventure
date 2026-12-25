// Deckel mit runden Schultern: ringsum eine gekehlte Leiste auf Gehrung, darin ein Feld und eine eingelegte Scheibe mit einer Rosette
// im Kerbschnitt. Sie ist mit dem Zirkel gezeichnet und mit dem Messer geschnitten, kein Blatt ist genau wie das andere.
import type { BufferGeometry } from "three";
import { moulding } from "../kit/joinery.ts";
import { finish, type V2, type V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { BODY } from "./body.ts";
import { finewood, flicker, rows, sheet } from "./wood.ts";

/** Höhen ab der Oberkante des Kastens. `line`: Höhe des Spalts, das Holz beginnt darüber */
export const LID = { w: 0.2186, d: 0.1586, h: 0.0512, line: 0.0005, inset: 0.031, side: 0.016 } as const;
const { w: W, d: D, h: H, line: LINE } = LID, plan = { w: W, d: D };
/** So weit steht der Deckel über den Kasten, seine Unterkante liegt bündig mit ihm */
const OVER = (W - BODY.w) / 2;

/** Außenlinie des Deckels [Einzug, Höhe], vom Spalt über die Schulter bis zum Feld */
export const SHOULDER: V2[] = [[OVER + 0.0002, LINE], [OVER - 0.0008, LINE + 0.0012], [0.0008, LINE + 0.0042], [0, LINE + 0.0064], ...Array.from({ length: 10 }, (_, i): V2 => { const a = (i / 9) * Math.PI * 0.5; return [LID.inset * (1 - Math.cos(a)), LID.side + (H - 0.0015 - LID.side) * Math.sin(a)]; })];
/** Dieselbe Linie in Zeilen, eng genug für die Faser */
const FINE: V2[] = SHOULDER.flatMap((b, i) => { const a = SHOULDER[i - 1]; return a ? rows(0, 1, 0.0011 / Math.hypot(b[0] - a[0], b[1] - a[1])).slice(1).map((t): V2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]) : [b]; });

const R = 0.0275, CHIPS = 24;
/** Scheibe der Rosette */
const DISC = R * 1.42;
/** Tiefe des Schnitts in Metern: sechs Blätter, zwei Ringe, dazwischen dreieckige Kerben */
function carving(kit: Kit): (r: number, angle: number) => number {
  const random = kit.rng("rosette"), petals = Array.from({ length: 6 }, (_, i) => ({ turn: ((i * 60 + 30 + (random() - 0.5) * 2.4) * Math.PI) / 180, deep: 0.88 + random() * 0.24 })), chips = Array.from({ length: CHIPS }, () => 0.85 + random() * 0.3);
  const groove = (d: number, half: number, deep: number) => Math.max(0, 1 - Math.abs(d) / half) * deep;
  return (r, angle) => {
    let deep = Math.max(groove(r - R * 1.06, 0.0009, 0.0009), groove(r - R * 1.34, 0.0009, 0.0009));
    for (const p of petals) {
      const u = r * Math.cos(angle - p.turn), v = Math.abs(r * Math.sin(angle - p.turn));
      if (u > 0 && u < R) deep = Math.max(deep, Math.min(0.0034, Math.max(0, Math.sqrt(R * R - (u - R / 2) ** 2) - R * 0.866 - v) * 0.9 * p.deep));
    }
    const k = (((angle / (2 * Math.PI)) * CHIPS) % CHIPS + CHIPS) % CHIPS, i = Math.floor(k), t = (r - R * 1.1) / (R * 0.2);
    if (t > 0 && t < 1) deep = Math.max(deep, Math.max(0, 0.44 * (1 - t) - Math.abs(k - i - 0.5)) * 0.004 * chips[i]!);
    return deep;
  };
}

/** Eingelegte Scheibe, dunkel gebeizt: Jeder Schnitt legt helles Holz frei. In Ringen geteilt, damit er eine saubere Kante hat */
function rosette(kit: Kit, top: number): BufferGeometry {
  const cut = carving(kit), around = CHIPS * 10, rings = rows(0.0004, DISC, 0.00095), points: number[] = [], index: number[] = [], edge = DISC - 0.0008;
  for (const r of rings) for (let i = 0; i < around; i++) { const a = (i / around) * 2 * Math.PI; points.push(r * Math.cos(a), top - cut(r, a) - (r > edge ? (r - edge) * 0.8 : 0), r * Math.sin(a)); }
  const ring = (j: number, i: number) => j * around + (i % around);
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < around; i++) index.push(ring(j, i), ring(j, i + 1), ring(j + 1, i), ring(j, i + 1), ring(j + 1, i + 1), ring(j + 1, i));
  const g = kit.uv(finish({ points, index }, { crease: 26 }), "grain", { along: "x" });
  const dark = ([x, , z]: V3) => { const r = Math.hypot(x, z); return r > DISC - 0.0005 ? 1 : Math.min(1, cut(r, Math.atan2(z, x)) / 0.0011); };
  return kit.paint(finewood(kit, g, { tone: -0.75, wear: 0.15, seed: 31 }), { tone: 0.7, wear: 1, dirt: 0, where: (p) => (Math.hypot(p[0], p[2]) > DISC - 0.0005 ? 0 : dark(p)) });
}

/** Holz des Deckels: Leiste, Feld, Scheibe, Brett darunter. Von unten ausgehöhlt. */
export function lid(kit: Kit): BufferGeometry {
  const hollow: V2[] = [[LID.inset, H - 0.008], [0.017, H - 0.016], [0.012, 0.018], [0.0115, LINE]];
  const w = W - 2 * LID.inset - 0.0004, d = D - 2 * LID.inset - 0.0004;
  const field = kit.uv(sheet(rows(-w / 2, w / 2, 0.004), rows(-d / 2, d / 2), (x, z) => [x, H - 0.0022 * Math.max(0, 1 - Math.min(w / 2 - Math.abs(x), d / 2 - Math.abs(z)) / 0.0035) ** 2, z], DISC - 0.0002), "grain", { along: "x" });
  const top = finewood(kit, field, { tone: 0.12, wear: 0.4, seed: 41, cut: ([x, , z]) => 0.8 * Math.max(0, 1 - Math.abs(Math.hypot(x, z) - DISC) / 0.0014) });
  const under = finewood(kit, kit.place(kit.board(w + 0.004, 0.004, d + 0.004, { bevel: 0, rim: 0 }), { at: [0, H - 0.0075, 0] }), { tone: -0.2, seed: 7 });
  // Vorn, wo man ihn anhebt, und an den Seiten, wo man ihn trägt, ist er heller gegriffen
  const held = ([x, y, z]: V3) => (z > 0.05 ? 0.5 * Math.max(0, 1 - Math.hypot((Math.abs(x) - 0.045) / 0.028, (y - 0.014) / 0.016)) : 0.45 * Math.max(0, 1 - Math.hypot((Math.abs(x) - W / 2) / 0.02, z / 0.04, (y - 0.02) / 0.02)));
  const glow = ([x, y, z]: V3) => 0.95 * flicker(kit, x, z) * Math.max(0, 1 - (y - LINE) / 0.0075) ** 2;
  const sides = moulding(kit, plan, [...FINE, ...hollow], { step: 0.012, seed: "box-deckel" }).map((g, i) => finewood(kit, g, { tone: 0.06, seed: 51 + i, shine: (p) => Math.max(held(p), glow(p)) }));
  return kit.merge(top, rosette(kit, H + 0.0004), under, ...sides);
}

/** Goldene Naht: Sie liegt tief im Spalt zwischen Kasten und Deckel, dieselbe Linie wie der Horizont unter dem Zitat */
export const seamLine = (kit: Kit): BufferGeometry => kit.merge(moulding(kit, plan, [[OVER + 0.0012, -0.0019], [OVER + 0.003, -0.0008], [OVER + 0.003, LINE + 0.0006], [OVER + 0.006, LINE + 0.0006], [OVER + 0.006, -0.0019]], { step: 0.01, seed: "naht" }));
