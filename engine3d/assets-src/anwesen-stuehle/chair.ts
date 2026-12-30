// Ein Stuhl der Tafel: vier gerade Beine, hohe steile Lehne, dunkles Holz, dunkler Samt, ein dünner Silberfaden um das Polster.
// Der Gast sieht nach −Z. Ursprung: Bodenmitte des Sitzes. Hinter der Lehne ist eine Füllung, denn den leeren Stuhl sieht man von hinten.
import type { BufferGeometry } from "three";
import { border, panel, walnut } from "../kit/joinery.ts";
import { finish, type V2, type V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

export type ChairPlan = { /** Höhe der Lehne über dem Boden */ high: number; /** Breite der Lehne */ wide: number; /** Vorderkante des Sitzes: Die Stühle an den Längsseiten enden vor dem Leinen */ front: number };
export type ChairParts = { wood: BufferGeometry[]; velvet: BufferGeometry[]; thread: BufferGeometry[] };
const SEAT = { top: 0.46, half: 0.21, frame: 0.062 } as const, POST = 0.042, BACK = { z: 0.212, from: 0.55 } as const;

/** Polster: ein Kissen mit straffem Rand, Schauseite +Z */
function cushion(w: number, h: number, high: number, n = 9): BufferGeometry {
  const points: number[] = [], index: number[] = [], at = (k: number) => { const t = (k / n) * 2 - 1; return Math.sign(t) * (1 - (1 - Math.abs(t)) ** 1.7); };
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const u = at(i), v = at(j); points.push((u * w) / 2, (v * h) / 2, high * ((1 - Math.abs(u) ** 5) * (1 - Math.abs(v) ** 5)) ** 0.5); }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, c = a + n + 1; index.push(a, a + 1, c + 1, a, c + 1, c); }
  return finish({ points, index }, { crease: 80 });
}
export function chair(kit: Kit, { high, wide, front }: ChairPlan): ChairParts {
  const wood: BufferGeometry[] = [], x = wide / 2 - POST / 2, legX = SEAT.half - POST / 2, inner = wide - 2 * POST, deep = BACK.z + front, mid = (BACK.z - front) / 2;
  const beam = ([w, h, d]: V3, at: V3, along: "x" | "y" | "z", tone = 0) => wood.push(walnut(kit, kit.place(kit.uv(kit.bevelBox(w, h, d, { bevel: 0.0035, segments: 2, rim: 0 }), "grain", { along }), { at }), tone, { wear: 0.22, dirt: 0.2, spread: 0.05 }));
  for (const s of [-1, 1]) {
    beam([POST, high - 0.03, POST], [s * x, (high - 0.03) / 2, BACK.z], "y"); beam([POST, SEAT.top - 0.03, POST], [s * legX, (SEAT.top - 0.03) / 2, -front + POST / 2 + 0.004], "y");
    // Zarge und Steg laufen von den vorderen Beinen zu den schmaler stehenden hinteren
    const lean = (Math.atan2(legX - x, deep - POST) * -180 * s) / Math.PI;
    for (const [y, h, w] of [[SEAT.top - 0.03 - SEAT.frame / 2, SEAT.frame, 0.026], [0.13, 0.026, 0.022]] as const) wood.push(walnut(kit, kit.place(kit.uv(kit.bevelBox(w, h, deep - POST, { bevel: 0.003, segments: 2, rim: 0 }), "grain", { along: "z" }), { at: [(s * (x + legX)) / 2, y, mid + 0.002], rotate: [0, lean, 0] }), -0.05, { wear: 0.22, dirt: 0.2, spread: 0.05 }));
    // Kappe auf dem Pfosten: flache Pyramide
    wood.push(walnut(kit, kit.place(kit.lathe([[0, 0], [0.0335, 0], [0.0335, 0.007], [0.02, 0.0135], [0, 0.03]], { segments: 4, bevel: 0, crease: 20 }), { at: [s * x, high - 0.03, BACK.z], rotate: [0, 45, 0] }), 0.05, { wear: 0.25, dirt: 0.2, spread: 0 }));
  }
  beam([2 * legX - POST, SEAT.frame, 0.026], [0, SEAT.top - 0.03 - SEAT.frame / 2, -front + 0.02], "x"); beam([2 * x - POST, SEAT.frame, 0.026], [0, SEAT.top - 0.03 - SEAT.frame / 2, BACK.z], "x"); beam([x + legX - 0.02, 0.026, 0.022], [0, 0.13, mid], "x");
  const plate: V2[] = [[-SEAT.half - 0.004, front + 0.003], [-SEAT.half - 0.004, front - 0.04], [-x - 0.01, -BACK.z + POST / 2], [x + 0.01, -BACK.z + POST / 2], [SEAT.half + 0.004, front - 0.04], [SEAT.half + 0.004, front + 0.003]];
  wood.push(walnut(kit, kit.place(kit.uv(kit.extrude([...plate].reverse(), { depth: 0.018, bevel: 0.004, segments: 2, rim: 0 }), "grain", { along: "x" }), { at: [0, SEAT.top - 0.032, 0], rotate: [-90, 0, 0] }), 0, { wear: 0.25, dirt: 0.2, spread: 0.05 }));
  // Lehne: Riegel oben und unten, dazwischen vorn Polster, hinten Füllung
  const top = high - 0.075, field = top - 0.03 - (BACK.from + 0.02), y = BACK.from + 0.02 + field / 2;
  beam([inner, 0.06, 0.03], [0, top, BACK.z], "x", 0.04); beam([inner, 0.04, 0.03], [0, BACK.from, BACK.z], "x", 0.02);
  const fill = panel(kit, inner, field, { grain: "y", step: 0.4, seed: `${high}` }), core = kit.bevelBox(inner, field, 0.012, { bevel: 0 });
  wood.push(...[fill.frame, fill.field].map((g) => walnut(kit, kit.place(g, { at: [0, y, BACK.z + 0.012] }), -0.05, { wear: 0.3, dirt: 0.25, spread: 0.05 })), walnut(kit, kit.place(core, { at: [0, y, BACK.z - 0.007] }), -0.3));
  const facing = (g: BufferGeometry) => kit.place(g, { at: [0, y, BACK.z - 0.0135], rotate: [0, 180, 0] }), pad = cushion(inner - 0.022, field - 0.022, 0.017), seat = cushion(2 * SEAT.half - 0.03, deep - POST - 0.012, 0.03);
  const lying = kit.deform(kit.place(seat, { at: [0, SEAT.top - 0.0145, mid - POST / 2 + 0.004], rotate: [-90, 0, 0] }), (p) => { p.x *= 1 - (0.5 * (p.z + front) * (legX - x)) / (deep * legX) - 0.02; });
  return { wood, velvet: [facing(pad), lying].map((g) => kit.paint(g, { tone: -0.35, wear: 0.05 })), thread: [kit.paint(facing(border(inner - 0.012, field - 0.012, 0.0045, 0.0022)), { tone: 0.1, wear: 0.2 })] };
}
