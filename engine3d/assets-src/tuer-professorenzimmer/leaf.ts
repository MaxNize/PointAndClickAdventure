// Türblatt des Professors für Techniken: sechs Bohlen aus vier Hölzern, und jede ist schon einmal geflickt worden.
// Vorn (+Z) liegt der Gang, die Angel sitzt bei −x. Alles steht an der geschlossenen Tür.
import type { BufferGeometry } from "three";
import type { MaterialName } from "../../src/materials/names.ts";
import { heads, knuckle, LEAF, own } from "../kit/doorway.ts";
import { bothFaces, handled } from "../kit/doorframe.ts";
import { capitals, glue, tape } from "../kit/signs.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Goods } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";

export const GRIP: V2 = [0.44, 1.06], TOP = 2.326, LOW = 0.032;
const { half: X, front: FRONT, back: BACK } = LEAF, THICK = FRONT - BACK;

type Board = { w: number; wood: MaterialName; tone: number; /** Hier sitzt ein anderes Holz darüber */ cut?: number; second?: [MaterialName, number]; proud?: number };
/** Von der Angel zum Griff */
const BOARDS: readonly Board[] = [
  { w: 0.2, wood: "holz", tone: 0.55 }, { w: 0.145, wood: "holz-dunkel", tone: 0.6, proud: 0.003 }, { w: 0.2, wood: "holz", tone: 1, cut: 1.52, second: ["dielen", 0.25] },
  { w: 0.125, wood: "dielen", tone: 0.75, proud: -0.003 }, { w: 0.2, wood: "holz-dunkel", tone: 0.85, cut: 0.62, second: ["holz", 0.9] }, { w: 0.178, wood: "holz", tone: 0.4, proud: 0.002 },
];
const add = (goods: Goods, name: MaterialName, ...list: BufferGeometry[]): void => { goods[name] = [...(goods[name] ?? []), ...list]; };

/** Bohlen, zwei davon schräg angeschäftet: unten altes Holz, oben neues */
export function boards(kit: Kit): Goods {
  const goods: Goods = {}; let x = -X;
  for (const { w, wood, tone, cut, second, proud = 0 } of BOARDS) {
    const l = x + 0.0015, r = x + w - 0.0015, piece = (outline: V2[], name: MaterialName, t: number) => {
      const g = kit.uv(kit.refine(kit.extrude(outline, { depth: THICK - 0.008 + 2 * proud, bevel: 0.004, segments: 1, rim: 0 }), 0.15), "grain", { along: "y", offset: [x * 3.7, t * 5.3] });
      add(goods, name, handled(kit, kit.place(g, { at: [0, 0, BACK + 0.004 - proud] }), t, GRIP, 0.65));
    };
    if (cut && second) {
      const y = (s: number) => cut + s * 0.075;
      piece([[l, LOW], [r, LOW], [r, y(1) - 0.0015], [l, y(-1) - 0.0015]], wood, tone);
      piece([[l, y(-1) + 0.0015], [r, y(1) + 0.0015], [r, TOP], [l, TOP]], ...second);
    } else piece([[l, LOW + proud * 3], [r, LOW + proud * 3], [r, TOP], [l, TOP]], wood, tone);
    x += w;
  }
  return goods;
}

/** Aufgesetztes Brett mit Nägeln in den Ecken, schief wie von Hand */
function patch(kit: Kit, [x, y]: V2, w: number, h: number, turn: number, z: number, tone: number): { wood: BufferGeometry; nails: BufferGeometry } {
  const at: V3 = [x, y, z], rotate: V3 = [0, 0, turn], a = w / 2 - 0.022, b = h / 2 - 0.022;
  const wood = kit.place(kit.refine(kit.board(w, h, 0.016, { bevel: 0.003, tone: 0 }), 0.12), { at: [x, y, z + 0.007], rotate });
  return { wood: own(kit.paintWear(kit.paint(wood, { tone }), { amount: 0.6, dirt: 0.4, radius: 0.012 })), nails: kit.place(heads(kit, [[-a, -b], [a, -b * 0.8], [a * 0.9, b], [-a, b * 0.86], ...(w > 0.4 ? [[-a * 0.3, b * 0.2], [a * 0.35, -b * 0.3]] as V2[] : [])], 0.015, 0.0065), { at, rotate }) };
}
/** Schwalbenschwanz: hält einen Riss zusammen */
const key = (kit: Kit, [x, y]: V2, turn: number, tone: number): BufferGeometry =>
  kit.paint(kit.place(kit.uv(kit.extrude([[-0.062, -0.034], [0, -0.011], [0.062, -0.034], [0.062, 0.034], [0, 0.011], [-0.062, 0.034]], { depth: 0.006, bevel: 0.0015, segments: 1, rim: 0 }), "grain", { along: "x" }), { at: [x, y, FRONT - 0.001], rotate: [0, 0, turn] }), { tone });

/** Der Riss: eine dunkle, gezackte Linie, darüber Kupferdraht wie eine Naht */
function seam(kit: Kit, path: readonly V2[], seed: string): { crack: BufferGeometry; wire: BufferGeometry[] } {
  const random = kit.rng(seed), z = FRONT, wire: BufferGeometry[] = [];
  for (let i = 0; i + 1 < path.length; i++) {
    const [[x0, y0], [x1, y1]] = [path[i]!, path[i + 1]!], n = Math.round(Math.hypot(x1 - x0, y1 - y0) / 0.045);
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, s = 0.022 + random() * 0.006, tilt = (k % 2 ? 1 : -1) * 0.012;
      wire.push(kit.paint(kit.tube([[x - s, y - tilt, z - 0.003], [x - s, y - tilt, z + 0.005], [x + s, y + tilt, z + 0.005], [x + s, y + tilt, z - 0.003]], 0.0022, { radial: 5, bend: 0.004, bendSegments: 2 }), { wear: 0.6 }));
    }
  }
  return { crack: kit.place(kit.tube(path.map(([x, y]): V3 => [x, y, 0]), 0.0035, { radial: 5 }), { at: [0, 0, z], scale: [1, 1, 0.5] }), wire };
}
/** Rundes Loch, zugemacht mit einem Fassboden: Hier ist einmal etwas hindurchgeflogen */
function bung(kit: Kit, [x, y]: V2, r: number): { wood: BufferGeometry; hoop: BufferGeometry; nails: BufferGeometry } {
  const turn = (g: BufferGeometry) => kit.place(g, { at: [x, y, FRONT], rotate: [0, 0, 24] }), disc = (a: number, b: number) => { const n = 9, side = (u: number, i: number): V2 => [u, Math.sin(Math.acos(u / r)) * r * (1 - (2 * i) / n)]; return [...Array.from({ length: n + 1 }, (_, i): V2 => [a + ((b - a) * i) / n, -Math.sqrt(Math.max(0, r * r - (a + ((b - a) * i) / n) ** 2))]), ...Array.from({ length: n + 1 }, (_, i): V2 => side(b + ((a - b) * i) / n, 0))]; };
  const staves = [[-r, -r * 0.36], [-r * 0.36, r * 0.3], [r * 0.3, r]].map(([a, b], i) => kit.paint(kit.uv(kit.extrude(disc(a! + 0.001, b! - 0.001), { depth: 0.012, bevel: 0.002, segments: 1, rim: 0 }), "grain", { along: "y", offset: [i * 1.7, 0.4] }), { tone: 0.9 - i * 0.35, wear: 0.3 }));
  const hoop = kit.place(kit.lathe([[r - 0.004, 0], [r + 0.012, 0], [r + 0.012, 0.012], [r - 0.004, 0.017]], { segments: 30, bevel: 0 }), { rotate: [90, 0, 0] });
  return { wood: turn(kit.merge(staves)), hoop: kit.paint(turn(hoop), { wear: 0.7, dirt: 0.3 }), nails: turn(heads(kit, Array.from({ length: 6 }, (_, i): V2 => { const a = (i * Math.PI) / 3; return [Math.cos(a) * (r + 0.004), Math.sin(a) * (r + 0.004)]; }), 0.0165, 0.005)) };
}
/** Blechflicken, von der Zeit gewellt */
function tin(kit: Kit, [x, y]: V2, w: number, h: number, turn: number): BufferGeometry[] {
  const sheet = kit.deform(kit.refine(kit.extrude([[-w / 2, -h / 2], [w * 0.38, -h / 2], [w / 2, -h * 0.32], [w / 2, h / 2], [-w * 0.4, h * 0.47], [-w / 2, h * 0.36]], { depth: 0.003, bevel: 0.001, segments: 1, rim: 0 }), 0.035), (p) => { p.z += 0.004 * kit.noise(p.x * 17, p.y * 17, 3); });
  const rim: V2[] = [[-0.42, -0.42], [0, -0.43], [0.3, -0.42], [0.43, -0.22], [0.43, 0.1], [0.43, 0.42], [0.1, 0.42], [-0.3, 0.4], [-0.43, 0.1], [-0.43, -0.16]].map(([u, v]): V2 => [u! * w, v! * h]);
  return [kit.paint(kit.paintWear(sheet, { amount: 0.6, dirt: 0.7 }), { dirt: 0.8, where: ([u, v]) => Math.max(0, kit.noise(u * 12, v * 12, 8) - 0.5) * 2 }), heads(kit, rim, 0.005, 0.0062)].map((g) => kit.place(g, { at: [x, y, FRONT + 0.002], rotate: [0, 0, turn] }));
}

/** Alle Flicken zum Gang */
export function repairs(kit: Kit): Goods {
  const goods: Goods = {}, a = patch(kit, [0.17, 0.86], 0.5, 0.13, 7, FRONT, 0.95), b = patch(kit, [-0.33, 1.23], 0.34, 0.105, -11, FRONT, 0.1), split = seam(kit, [[-0.31, 2.08], [-0.296, 1.93], [-0.322, 1.78], [-0.3, 1.6], [-0.312, 1.46]], "naht"), plug = bung(kit, [-0.02, 0.47], 0.125);
  add(goods, "holz", a.wood, plug.wood, key(kit, [-0.182, 1.05], 4, 1), key(kit, [-0.176, 0.86], -7, 0.8));
  add(goods, "holz-dunkel", b.wood);
  add(goods, "gusseisen", a.nails, b.nails, split.crack, plug.nails);
  add(goods, "eisen-matt", ...tin(kit, [0.34, 0.27], 0.26, 0.3, 4));
  add(goods, "nietenstahl", plug.hoop);
  add(goods, "kupfer", ...split.wire);
  add(goods, "papier", ...glue(kit, "leim-1", [0.15, 0.548], [0.342, 0.692], FRONT + 0.002, 3), ...glue(kit, "leim-2", [-0.17, 1.45], [0.012, 1.59], FRONT + 0.002, 4));
  return goods;
}

/** „Creare Creta“: in zwei Stücke zerbrochen, mit zu viel Leim und zwei Klebestreifen wieder an der Tür. Die Schrift ist hell gemalt, dunkle las man vom Gang aus nicht. */
export function nameplate(kit: Kit): { board: Goods; letters: Goods } {
  const w = 0.44, h = 0.21, z = FRONT + 0.006, tilt = -2.5, at: V3 = [0.02, 1.78, z];
  const halves = ([[[-w / 2, -h / 2], [0.055, -h / 2], [0.03, -0.02], [0.062, 0.035], [0.035, h / 2], [-w / 2, h / 2]], [[0.06, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [0.04, h / 2], [0.067, 0.035], [0.035, -0.02]]] as V2[][]).map((outline, i) =>
    kit.paintWear(kit.paint(kit.place(kit.uv(kit.refine(kit.extrude(outline, { depth: 0.012, bevel: 0.002, segments: 1, rim: 0 }), 0.05), "grain", { along: "x", offset: [i * 0.4, 0.3] }), { at: [i * 0.003, i * -0.006, i * 0.002], rotate: [0, 0, i * -1.4] }), { tone: 1 - i * 0.12 }), { amount: 0.4, dirt: 0.5 }));
  const letters = [capitals(kit, { text: "CREARE", at: [0, 0.018], size: 0.058 }, 0.0135), capitals(kit, { text: "CRETA", at: [0, -0.072], size: 0.058 }, 0.0135)].map((g) => kit.paint(g, { tone: 0.7 }));
  const seams = [...glue(kit, "schild-riss", [0.05, -h / 2], [0.05, h / 2], 0.0105, 2), ...glue(kit, "schild-unten", [-w / 2 + 0.02, -h / 2], [w / 2 - 0.02, -h / 2 - 0.004], 0.004, 7), ...glue(kit, "schild-rand", [-w / 2, -h / 2 + 0.02], [-w / 2, h / 2 - 0.05], 0.004, 2)];
  const set = (g: BufferGeometry) => { const o = kit.place(g, { at, rotate: [0, 0, tilt] }); return g.userData.painted ? own(o) : o; };
  return { letters: { papier: letters.map(set) }, board: { holz: halves.map(set), papier: seams.map(set), "eisen-matt": [tape(kit, [-w / 2 + 0.012, h / 2 - 0.012, 0.0135], 0.11, 42, "streifen-1"), tape(kit, [w / 2 - 0.016, h / 2 - 0.02, 0.0155], 0.12, -38, "streifen-2")].map(set) } };
}

/** Bänder, Kasten des Schlosses, Klinke. Der Griff ist abgebrochen und mit Schnur an einen Holzstiel gebunden. */
export function fittings(kit: Kit): Goods {
  const iron: BufferGeometry[] = [], bands = [0.3, 2.17];
  for (const [i, y] of bands.entries()) {
    const long = i ? 0.36 : 0.62, strap = kit.deform(kit.refine(kit.extrude([[-X, y - 0.03], [-X + long, y - 0.022], [-X + long + 0.04, y], [-X + long, y + 0.022], [-X, y + 0.03]], { depth: 0.007, bevel: 0.002, segments: 1, rim: 0 }), 0.05), (p) => { p.z += p.z > 0.003 ? 0.002 * (kit.noise(p.x * 30, p.y * 40, i) - 0.5) : 0; });
    iron.push(kit.place(strap, { at: [0, 0, FRONT + 0.0015] }), heads(kit, [0.06, 0.18, long - 0.06].map((x): V2 => [-X + x, y]), FRONT + 0.009, 0.009), knuckle(kit, 1, y, 0.12));
  }
  const side = (dir: (x: number) => number): BufferGeometry[] => [kit.place(kit.refine(kit.bevelBox(0.1, 0.17, 0.02, { bevel: 0.004, segments: 1 }), 0.05), { at: [dir(GRIP[0]), GRIP[1], 0.01] }), kit.rivets([[-0.036, 0.07], [0.036, 0.07], [0.036, -0.07]].map(([x, y]): V3 => [dir(GRIP[0]) + x!, GRIP[1] + y!, 0.02]), { radius: 0.006, segments: 7 })];
  const stub = (dir: (x: number) => number): BufferGeometry[] => { const x = GRIP[0], y = GRIP[1] + 0.03; return [kit.tube([[dir(x), y, 0.015], [dir(x), y, 0.06], [dir(x - 0.055), y, 0.066]], 0.009, { radial: 9, bend: 0.018, bendSegments: 3 })]; };
  const grip = (dir: (x: number) => number): BufferGeometry[] => [kit.paint(kit.place(kit.lathe([[0, 0], [0.012, 0.002], [0.014, 0.03], [0.0115, 0.08], [0.0155, 0.12], [0.01, 0.138], [0, 0.14]], { segments: 12, bevel: 0, along: "y" }), { at: [dir(GRIP[0] - 0.026), GRIP[1] + 0.031, 0.066], rotate: [0, 0, dir(1) > 0 ? 88 : -88] }), { tone: 0.9, wear: 0.5 })];
  const lashing = (dir: (x: number) => number): BufferGeometry[] => { const n = 40; return [kit.tube(Array.from({ length: n + 1 }, (_, i): V3 => { const a = (i / 8) * 2 * Math.PI; return [dir(GRIP[0] - 0.03 - (0.034 * i) / n), GRIP[1] + 0.03 + Math.sin(a) * 0.0155, 0.066 + Math.cos(a) * 0.0155]; }), 0.0034, { radial: 5 })]; };
  return { gusseisen: [...iron, ...bothFaces(kit, side), ...bothFaces(kit, stub)].map((g) => kit.paint(g, { tone: -0.1, wear: 0.4 })), holz: bothFaces(kit, grip), papier: bothFaces(kit, lashing) };
}

/** Rückseite zum Zimmer: drei Querleisten und eine Strebe, jede aus dem, was gerade da war */
export function ledges(kit: Kit): Goods {
  const back = (g: BufferGeometry, at: V3, turn = 0) => kit.place(g, { at: [at[0], at[1], BACK - at[2]], rotate: [0, 180, turn] }), bar = (w: number, h: number, tone: number, at: V3, turn = 0) => handled(kit, back(kit.refine(kit.board(w, h, 0.026, { bevel: 0.005, tone: 0 }), 0.22), at, turn), tone, [-9, 9]);
  const nails = [0.34, 1.32, 2.06].flatMap((y) => [-0.42, -0.25, -0.05, 0.12, 0.3].map((x): V2 => [x, y])), brace = Math.atan2(0.74, 0.76) * (180 / Math.PI);
  return { holz: [bar(0.98, 0.14, 0.75, [0, 0.34, 0.012]), bar(1.02, 0.1, 0.15, [-0.02, 2.06, 0.012], 1)], dielen: [bar(0.92, 0.12, 0.35, [0, 1.32, 0.012], -1.5)], "holz-dunkel": [bar(1.0, 0.1, 0.6, [0, 0.83, 0.009], brace)], gusseisen: [kit.place(heads(kit, nails.map(([x, y]): V2 => [-x, y]), 0.026, 0.0075), { at: [0, 0, BACK], rotate: [0, 180, 0] })] };
}
