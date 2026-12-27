// Bankblock für Hörsäle: langes Schreibpult mit Fach, gusseisernen Wangen und Rückwand, dahinter ein oder mehrere Sitze.
// Maße zum Sitzen: Platte 79 cm, Sitz 56 cm, unter dem Fach 64 cm frei, die Rückwand steht vorn, damit die Beine Platz haben.
// Der Sitz ist höher als bei echten Bänken: Unsere Figuren haben lange Beine und einen kurzen Rumpf.
// Ursprung: Mitte des Pults am Boden. Vorn (−Z) sitzt der Lehrer, hinten (+Z) die Schüler. Länge, Plätze und Spuren frei.
import type { BufferGeometry } from "three";
import { sheet, type Spot } from "../pruefungstisch/netz.ts";
import { cut, type Mark, put, rest, smooth } from "../pruefungstisch/spuren.ts";
import { SIGNS } from "../fenster-rund/signs.ts";
import { cast } from "./fittings.ts";
import { script } from "./script.ts";
import { plank } from "./joinery.ts";
import { finish, type V2, type V3 } from "./solid.ts";
import type { Goods } from "./stores.ts";
import type { Kit } from "./types.ts";

export const DESK = { top: 0.79, depth: 0.42, thick: 0.045, shelf: 0.65, back: -0.14 } as const;
/** Sitz: `away` ist der Abstand seiner Mitte von der Mitte des Pults. So nah sitzt man daran, zum Stehen ist dazwischen kein Platz. */
export const SEAT = { top: 0.56, depth: 0.29, thick: 0.038, away: 0.44 } as const;
export type Seat = { x: number; length: number; /** Grad, Bänke stehen nie genau gerade */ turn?: number; z?: number };
export type Desk = {
  length: number; seed: string; /** Metall im Medaillon der Wangen */ sign: keyof typeof SIGNS; /** Mitten der Plätze */ places: readonly number[];
  seats: readonly Seat[]; /** Kerben, Ringe, Brände auf der Platte */ marks?: readonly Mark[]; tone?: number; /** Plätze ohne Tintenfass */ dry?: readonly number[];
  /** Wie genau die Platte ihren Spuren folgt. Vorgabe 0,4, für Reihen fern jeder Kamera weniger */ care?: number;
};
const GROOVE = { z: -0.152, half: 0.009 }, ROUND = 0.01, END = 0.075, BACK = -0.135;

/** Worte ins Holz geschnitten, lesbar von hinten */
export const carve = (text: string, at: V2, size: number, { turn = 0, deep = 0.0022, wide = 0.0032, old = 0.85 } = {}): Mark[] =>
  script(text, [0, 0], { size: 1, slant: 0, hand: 0.12, align: "center" }).strokes.map((s) => cut(put(s, at, size, turn), { wide, deep, old, blunt: true }));
export const emblem = (name: string, at: V2, size: number, turn = 0): Mark[] => SIGNS[name]!.map((path) => cut(put(path, at, size, turn), { wide: 0.0034, deep: 0.0026, old: 0.92, blunt: true }));
/** Strichliste, zu fünft gebündelt */
export const tally = ([x, z]: V2, count: number): Mark[] => Array.from({ length: count }, (_, i) => {
  const g = Math.floor(i / 5) * 0.062, k = i % 5;
  return cut(k === 4 ? [[x + g - 0.006, z + 0.03], [x + g + 0.038, z + 0.006]] : [[x + g + k * 0.0105, z], [x + g + k * 0.0105 + 0.0015, z + 0.036]], { wide: 0.0028, deep: 0.002, old: 0.92, blunt: true });
});

function top(kit: Kit, { length, seed, places, marks = [], tone = 0, care = 0.4 }: Desk): BufferGeometry[] {
  const { noise } = kit, random = kit.rng(`pult/${seed}`), id = Math.floor(random() * 900), seam = 0.012 + 0.05 * random(), d = DESK.depth;
  const worn: Mark[] = places.map((x, i) => rest([x + 0.05 * (random() - 0.5), 0.17], [0.15 + 0.05 * random(), 0.055], 0.0016 + 0.0012 * (i % 2)));
  const scars: Mark[] = Array.from({ length: Math.round(length * 9) }, () => {
    const at: V2 = [(random() - 0.5) * (length - 0.2), -0.09 + 0.26 * random()], long = 0.02 + 0.08 * random() ** 2;
    return cut(put([[-0.5, 0], [0, (random() - 0.5) * 0.14], [0.5, 0]], at, long, (random() - 0.5) * 150), { wide: 0.0013 + 0.001 * random(), deep: 0.001, old: 0.3 + 0.6 * random() });
  });
  const list = [...worn, ...scars, ...marks];
  const spot = (x: number, z: number): Spot => {
    const front = z > seam, end = Math.abs(x) > length / 2 - END, near = Math.min(...places.map((p) => Math.abs(x - p)));
    const s: Spot = { h: -0.0004 * noise(x * 7, z * 9, id), wear: 0.14 + 0.3 * noise(x * 3, z * 6, id + 1), dirt: 0.12 + 0.34 * noise(x * 5, z * 11, id + 2), tone: tone + (end ? -0.34 : front ? 0.06 : -0.16) + 0.4 * (noise(x * 1.7, z * 7, id + 3) - 0.5) };
    for (const { box, at } of list) if (x > box[0] && z > box[1] && x < box[2] && z < box[3]) at(x, z, s);
    // Tinte: um die Fässer und dort, wo geschrieben wird
    const ink = smooth(0.62, 0.72, noise(x * 16, z * 16, id + 5)) * smooth(0.2, 0.08, Math.abs(near - 0.08)) * smooth(0.12, -0.12, z);
    s.tone -= 1.1 * ink; s.dirt = Math.max(s.dirt, 0.9 * ink); s.wear *= 1 - ink;
    s.dirt = Math.max(s.dirt, 0.9 * (1 - smooth(0.001, 0.01, Math.abs(z - seam))));
    const gap = Math.abs(Math.abs(x) - (length / 2 - END)), joint = 1 - smooth(0.0007, 0.0024, gap);
    s.h -= 0.003 * joint; s.dirt = Math.max(s.dirt, 0.95 * (1 - smooth(0.001, 0.007, gap))); s.tone -= 0.6 * joint;
    const polish = 1 - smooth(0.004, 0.035, d / 2 - z);
    s.wear += (0.5 + 0.4 * noise(x * 6, z * 8, id + 8) - s.wear) * polish * (0.5 + 0.5 * smooth(0.36, 0.1, near));
    return s;
  };
  // Zwei Bretter als Höhenfeld, dazwischen eine Fuge. Rinne und Kanten laufen über die ganze Länge und sind deshalb Leisten.
  const board = (from: number, to: number) => {
    const g = kit.place(sheet(kit, { at: [0, (from + to) / 2], size: [length, to - from], tiles: [Math.round(length / (to - from)), 1], depth: 6, open: 16, care: () => care, spot, uv: (x, z) => (Math.abs(x) > length / 2 - END ? [z + 3, x + id] : [x + id * 0.13, z + (z > seam ? 1.7 : 0)]) }), { at: [0, DESK.top, 0] });
    g.userData.painted = true;
    return g;
  };
  const y = DESK.top, low = y - DESK.thick, by = (x: number) => Math.min(...places.map((p) => Math.abs(x - p)));
  const nose = strip(kit, [[d / 2 - ROUND, y], [d / 2 - 0.004, y - 0.0025], [d / 2, y - ROUND], [d / 2, low + 0.004], [d / 2 - 0.004, low]], length, id);
  kit.paint(nose, { tone: tone + 0.05, dirt: 0.25 }); kit.paint(nose, { wear: 1, tone: 0.45, where: ([x, v]) => (v > y - 0.02 ? (0.35 + 0.65 * smooth(0.36, 0.08, by(x))) * (0.45 + 0.6 * noise(x * 7, v * 60, id)) : 0.12) });
  const groove = strip(kit, [[-d / 2, low], [-d / 2, y - 0.006], [-d / 2 + 0.006, y], [GROOVE.z - GROOVE.half - 0.002, y], [GROOVE.z - GROOVE.half, y - 0.0055], [GROOVE.z + GROOVE.half, y - 0.0055], [GROOVE.z + GROOVE.half + 0.002, y], [BACK, y]], length, id + 3);
  kit.paint(groove, { tone: tone - 0.2, dirt: 0.3, wear: 0.15 }); kit.paint(groove, { tone: -0.9, dirt: 0.9, where: ([x, v, z]) => (Math.abs(z - GROOVE.z) < GROOVE.half + 0.001 && v < y - 0.003 ? 0.7 + 0.3 * noise(x * 12, 2, id) : 0) });
  const core = kit.paint(kit.uv(kit.place(kit.bevelBox(length - 0.002, DESK.thick - 0.005, d - 0.002, { bevel: 0 }), { at: [0, low + (DESK.thick - 0.005) / 2, 0] }), "grain", { along: "x" }), { tone: tone - 0.35, dirt: 0.5 });
  return [board(BACK, seam - 0.0012), board(seam + 0.0012, d / 2 - ROUND), nose, groove, core].map((g) => { g.userData.painted = true; return g; });
}
/** Leiste entlang X aus einem Profil [z, y], von hinten oben nach vorn unten gesehen im Uhrzeigersinn, vorn offen */
function strip(kit: Kit, profile: readonly V2[], length: number, id: number): BufferGeometry {
  const n = Math.round(length / 0.055), m = profile.length, points: number[] = [], index: number[] = [];
  for (let i = 0; i <= n; i++) for (const [z, y] of profile) points.push((i / n - 0.5) * length, y, z);
  for (let i = 0; i < n; i++) for (let k = 0; k < m - 1; k++) { const a = i * m + k, b = a + m; index.push(a, a + 1, b + 1, a, b + 1, b); }
  return kit.uv(finish({ points, index }, { crease: 32 }), "grain", { along: "x", offset: [id * 0.13, 0.7] });
}

const timber = (kit: Kit, g: BufferGeometry, tone: number): BufferGeometry => kit.paintWear(kit.paint(g, { tone }), { amount: 0.5, dirt: 0.5, radius: 0.014 });
/** Rückwand aus Brettern zwischen zwei Riegeln, dahinter das Fach für Bücher */
function carcass(kit: Kit, { length, seed, tone = 0 }: Desk): BufferGeometry[] {
  const random = kit.rng(`wand/${seed}`), inner = length - 0.13, z = DESK.back, low = 0.115, high = DESK.top - ROUND - DESK.thick, count = Math.round(inner / 0.165), wide = inner / count, out: BufferGeometry[] = [];
  for (let i = 0; i < count; i++) for (const back of [0, 180]) out.push(timber(kit, kit.place(plank(kit, wide - 0.0012, high - low, 0.016, `${seed}/${i}`, 0.0035), { at: [(i + 0.5) * wide - inner / 2, (high + low) / 2, z + 0.004 * (random() - 0.5)], rotate: [0, back, 0] }), tone - 0.25 + 0.3 * (random() - 0.5)));
  for (const [y, h] of [[low + 0.02, 0.09], [high - 0.035, 0.07]] as const) out.push(timber(kit, kit.place(kit.board(inner + 0.02, h, 0.026, { bevel: 0.004, segments: 1, rim: 0 }), { at: [0, y, z - 0.018] }), tone - 0.1));
  const shelf = kit.place(kit.board(inner, 0.016, 0.21, { bevel: 0.002, segments: 1, rim: 0 }), { at: [0, DESK.shelf, z + 0.115] }), lip = kit.place(kit.board(inner, 0.034, 0.012, { bevel: 0.003, segments: 1, rim: 0 }), { at: [0, DESK.shelf + 0.012, z + 0.224] });
  return [...out, timber(kit, shelf, tone - 0.3), timber(kit, lip, tone - 0.02)];
}

/** Gusseiserne Wange: Fuß mit eingerollten Enden, geschwungene Säule, Medaillon mit dem Zeichen eines Metalls.
 *  Ohne Zeichen steht sie in der Mitte zwischen den Knien: weniger Rundungen, keine Schrauben. */
function cheek(kit: Kit, x: number, sign: string | undefined): Goods {
  const turns = sign ? 14 : 12, bendSegments = sign ? 3 : 2;
  const flat = (line: readonly V2[], half: number, wide = 0.026, bend = 0.05) => kit.tube(line.map(([z, y]): V3 => [x, y, z]), half, { bend, bendSegments, profile: [[-half, -wide / 2], [half, -wide / 2], [half * 1.25, 0], [half, wide / 2], [-half, wide / 2], [-half * 1.25, 0]], normal: [1, 0, 0] });
  const curl = (cz: number, cy: number, r: number, from: number, to: number): V2[] => Array.from({ length: turns + 1 }, (_, i) => { const a = ((from + ((to - from) * i) / turns) * Math.PI) / 180, q = r * (1 - (i / turns) * 0.434); return [cz + Math.cos(a) * q, cy + Math.sin(a) * q]; });
  const under = DESK.top - ROUND - DESK.thick, mid: V2 = [0.0, 0.4], r = 0.085;
  const iron = [
    flat([[-0.19, 0.012], [0.19, 0.012]], 0.012, 0.042, 0), flat([[-0.17, under - 0.01], [0.17, under - 0.01]], 0.01, 0.036, 0),
    flat([[-0.15, 0.02], [-0.135, 0.1], [-0.09, 0.22], [-0.085, 0.4], [-0.1, 0.56], [-0.14, under - 0.015]], 0.012),
    flat([[0.15, 0.02], [0.125, 0.1], [0.09, 0.22], [0.085, 0.4], [0.09, 0.56], [0.13, under - 0.015]], 0.012),
    flat([[-0.085, 0.245], [0, 0.2], [0.085, 0.245]], 0.008, 0.026, 0.03), flat([[-0.09, 0.56], [0, 0.605], [0.09, 0.56]], 0.008, 0.026, 0.03),
    kit.tube([...curl(mid[0], mid[1], r, 0, 337)].map(([z, y]): V3 => { const l = Math.hypot(z - mid[0], y - mid[1]) / r; return [x, mid[1] + (y - mid[1]) / l, mid[0] + (z - mid[0]) / l]; }).slice(0, -1).concat([[x, mid[1] - 0.03, r * 0.94]]), 0.008, { closed: true, radial: 5, bend: 0 }),
    ...[1, -1].map((k) => flat(curl(k * 0.045, 0.1, 0.055, k > 0 ? -60 : 240, k > 0 ? 210 : -30), 0.006, 0.026, 0)),
    ...(sign ? [-0.155, 0.155] : []).map((z) => kit.place(kit.rivets([[0, 0, 0]], { radius: 0.01, style: "hex" }), { at: [x + 0.012 * Math.sign(z), 0.024, z], up: [0, 0, 1], rotate: [-90, 0, 0] })),
  ];
  const cross = sign ? SIGNS[sign]!.map((path) => { const g = kit.tube(path.map(([u, v]): V3 => [x, mid[1] + v * 0.135, -u * 0.135 * (x < 0 ? -1 : 1)]), 0.0062, { radial: 5, bend: 0 }); g.userData.painted = true; return kit.paint(g, { wear: 0.55, dirt: 0.35 }); }) : [];
  return { gusseisen: iron.map((g) => cast(g, { wear: 0.6 })), ...(cross.length && { messing: cross }) };
}

/** Sitz: Brett mit Mulden auf zwei Wangen, dazwischen ein Steg, von Schuhen blank */
export function seatBench(kit: Kit, { x, length, turn = 0, z = SEAT.away }: Seat, seed: string, tone = 0): BufferGeometry[] {
  const random = kit.rng(`sitz/${seed}/${x}`), n = Math.max(1, Math.round(length / 0.62)), at = Array.from({ length: n }, (_, i) => ((i + 0.5) / n - 0.5) * (length - 0.1)), id = Math.floor(random() * 90);
  const dip = (u: number, v: number) => Math.max(...at.map((p) => Math.exp(-(((u - p) / 0.17) ** 2) - ((v - 0.01) / 0.12) ** 2)));
  const edge = SEAT.depth / 2 - 0.008, y = SEAT.thick / 2;
  const face = sheet(kit, { at: [0, 0], size: [length, 2 * edge], tiles: [Math.round(length / SEAT.depth), 1], depth: 4, open: 4, uv: (u, v) => [u + id, v + 0.2], spot: (u, v) => { const k = dip(u, v) * (0.55 + 0.6 * kit.noise(u * 14, v * 30, id)); return { h: -0.009 * dip(u, v) * smooth(edge, edge - 0.03, Math.abs(v)), wear: 0.2 + 0.65 * k, dirt: 0.35 * (1 - k), tone: tone - 0.15 + 0.6 * k }; } });
  const rims = [0, 180].map((back) => { const g = kit.place(kit.paint(strip(kit, [[edge, y], [edge + 0.005, y - 0.002], [edge + 0.008, y - 0.008], [edge + 0.008, 0.004 - y], [edge + 0.004, -y], [0, -y]], length, id), { tone: tone - 0.1, wear: 0.55, dirt: 0.3 }), { rotate: [0, back, 0] }); g.userData.painted = true; return g; });
  const ends = [-1, 1].map((k) => kit.place(kit.bevelBox(0.002, SEAT.thick - 0.006, SEAT.depth - 0.012, { bevel: 0 }), { at: [k * (length / 2 - 0.0005), -0.002, 0] }));
  const board = kit.merge(kit.place(face, { at: [0, y, 0] }), ...rims, ...ends.map((g) => kit.paint(g, { tone: tone - 0.4, dirt: 0.5 })));
  const h = SEAT.top - SEAT.thick, side: V2[] = [[-0.13, 0], [-0.06, 0], [-0.035, 0.05], [0.035, 0.05], [0.06, 0], [0.13, 0], [0.12, 0.07], [0.085, 0.2], [0.09, h - 0.06], [0.115, h], [-0.115, h], [-0.09, h - 0.06], [-0.085, 0.2], [-0.12, 0.07]];
  const legs = [-1, 1].map((k) => timber(kit, kit.place(kit.uv(kit.extrude(side, { depth: 0.036, bevel: 0.004, segments: 1, rim: 0 }), "grain", { along: "y" }), { at: [k * (length / 2 - 0.16) - 0.018, 0, 0], rotate: [0, 90, 0] }), tone - 0.3));
  const rail = kit.paint(timber(kit, kit.place(kit.board(length - 0.24, 0.07, 0.024, { bevel: 0.004, segments: 1, rim: 0 }), { at: [0, 0.16, 0] }), tone - 0.2), { wear: 0.9, tone: 0.4, where: ([, v]) => (v > 0.185 ? 0.8 : 0) });
  return [kit.place(board, { at: [0, SEAT.top - SEAT.thick / 2, 0] }), ...legs, rail].map((g) => { const out = kit.place(g, { at: [x, 0, z], rotate: [0, turn, 0] }); out.userData.painted = true; return out; });
}

/** Tintenfass in der Rinne: Messingring, Deckel zu, offen daneben oder ganz fort, dann bleibt das Loch */
function well(kit: Kit, x: number, state: number): Goods {
  const y = DESK.top - 0.001, ring = kit.place(kit.lathe([[0.017, 0], [0.025, 0], [0.0255, 0.003], [0.022, 0.006], [0.017, 0.006]], { segments: 18, bevel: 0 }), { at: [x, y, GROOVE.z] }), hole = kit.place(kit.lathe([[0, 0.0015], [0.0175, 0.0015], [0.0175, 0], [0, 0]], { segments: 14, bevel: 0 }), { at: [x, y, GROOVE.z] });
  const lid = kit.lathe([[0, 0], [0.019, 0], [0.0195, 0.003], [0.013, 0.008], [0.005, 0.0095], [0.005, 0.013], [0, 0.0145]], { segments: 18, bevel: 0 });
  const brass = (g: BufferGeometry) => kit.paint(kit.paintWear(g, { amount: 0.6, dirt: 0.5, radius: 0.006 }), { dirt: 0.25 });
  if (state === 0) return { messing: [brass(ring), brass(kit.place(lid, { at: [x, y + 0.006, GROOVE.z] }))] };
  return { messing: [brass(ring), ...(state === 1 ? [brass(kit.place(lid, { at: [x + 0.006, y + 0.022, GROOVE.z - 0.027], rotate: [-72, 0, 6] }))] : [])], gusseisen: [kit.paint(hole, { tone: -1, dirt: 0.2 })] };
}

/** Der ganze Block. Was darauf liegt, kommt aus `deskThings.ts`. */
export function lectureBench(kit: Kit, desk: Desk): Goods[] {
  const { length, places, seats, seed, sign, dry = [], tone = 0 } = desk, random = kit.rng(`fass/${seed}`), half = length / 2 - 0.09, cheeks = [-half, -half / 3, half / 3, half];
  return [
    { holz: [...top(kit, desk), ...carcass(kit, desk), ...seats.flatMap((s) => seatBench(kit, s, seed, tone))] },
    ...cheeks.map((x, i) => cheek(kit, x, i === 0 || i === 3 ? sign : undefined)),
    ...places.filter((_, i) => !dry.includes(i)).map((x) => well(kit, x + 0.17, Math.floor(random() * 2.6))),
  ];
}
