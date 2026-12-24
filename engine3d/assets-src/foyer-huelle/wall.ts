// Runde Quaderwand: Jeder Stein ist gewölbt und hat eine gefaste Fuge, damit das Licht um den Rundbau läuft. An Türen, Tor
// und Siegeltafel liegt eine ebene Fläche, auf der Rahmen und Tafel anderer Assets ohne Spalt sitzen.
import type { BufferGeometry } from "three";
import type { Kit } from "../kit/types.ts";
import type { V2, V3 } from "../kit/solid.ts";
import { FRONT, PLANE, at, CORNICE, courseTop, DOOR, DOORS, ENTRANCE, GATE, LANDING, MIDDLE, PLINTH, RADIUS, rad, STAIR, TABLET } from "./plan.ts";
import { arch, band, flat, grid, range, reveal, turned } from "./surface.ts";

const JOINT = 0.014, CHAMFER = 0.026, SUNK = 0.08, LAYERS = 10;
/** Ebene Felder: Winkel, halbe Breite, Unter- und Oberkante, Abstand der Ebene von der Raumachse. */
type Field = { deg: number; half: number; bottom: number; top: number; plane: number };
const UPPER = courseTop(5);
const FIELDS: Field[] = [
  ...DOORS.map((deg): Field => ({ deg, half: DOOR.field, bottom: -SUNK, top: UPPER, plane: PLANE })),
  { deg: 0, half: GATE.field, bottom: -SUNK, top: UPPER, plane: PLANE },
  { deg: 0, half: TABLET.half, bottom: UPPER, top: courseTop(7), plane: PLANE },
  { deg: 180, half: ENTRANCE.field, bottom: LANDING - SUNK, top: courseTop(1), plane: PLANE },
];
const halfAngle = (f: Field): number => (Math.atan(f.half / f.plane) * 180) / Math.PI;
const wrap = (deg: number): number => ((deg + 540) % 360) - 180;

/** Ein Quader zwischen zwei Winkeln und zwei Höhen. */
function ashlar(kit: Kit, from: number, to: number, y0: number, y1: number, proud: number, tone: number): BufferGeometry {
  // Vorn sind die Fugen flach und dafür dunkler gemalt: Tiefe Fasen sähe man von außen als Striche
  const front = Math.abs(wrap((from + to) / 2)) > FRONT, joint = front ? JOINT * 0.4 : JOINT, out = front ? 0 : proud;
  const chamfer = (CHAMFER / RADIUS) * (180 / Math.PI), inner = Math.max(1, Math.round((to - from) / 5)), a = from + chamfer, b = to - chamfer;
  const across = [from, ...range(inner + 1).map((i) => a + ((b - a) * i) / inner), to];
  const g = grid([y0, y0 + CHAMFER, y1 - CHAMFER, y1].map((y, j) => across.map((deg, i) => at(deg, RADIUS + (j % 3 === 0 || i === 0 || i === across.length - 1 ? joint : -out), y))));
  return kit.paint(kit.paint(g, { tone }), { dirt: front ? 0.85 : 0, where: ([x, , z]) => (Math.hypot(x - MIDDLE[0], z - MIDDLE[1]) > RADIUS + 0.001 ? 1 : 0) });
}

/** Freie Winkelbereiche auf der Höhe [y0, y1] innerhalb von [from, to]. */
function gaps(y0: number, y1: number, from: number, to: number, inset = 0): V2[] {
  const taken = FIELDS.filter((f) => f.bottom < y1 - 0.01 && f.top > y0 + 0.01).flatMap((f) => [f.deg - 360, f.deg, f.deg + 360].map((d): V2 => [d - halfAngle(f) + inset, d + halfAngle(f) - inset])).filter(([a, b]) => b > from && a < to).sort((p, q) => p[0] - q[0]);
  const out: V2[] = [];
  let start = from;
  for (const [a, b] of taken) { if (a > start) out.push([start, a]); start = Math.max(start, b); }
  if (start < to) out.push([start, to]);
  return out;
}

function course(kit: Kit, layer: number, from: number, to: number): BufferGeometry[] {
  const random = kit.rng(`lage-${layer}-${from}`), y1 = Math.min(courseTop(layer), CORNICE.bottom + 0.05), y0 = courseTop(layer - 1);
  return gaps(y0, y1, from, to).flatMap(([a, b]) => {
    // Vorn, wo nur die Türfahrt hinsieht, längere Steine
    const wanted = Math.abs(wrap((a + b) / 2)) > 100 ? 12.5 : 9.4, count = Math.max(1, Math.round((b - a) / wanted + (layer % 2 ? 0.35 : -0.15)));
    const cuts = range(count + 1).map((i) => a + ((b - a) * i) / count).map((v, i) => (i === 0 || i === count ? v : v + (random() - 0.5) * 2.4 + (layer % 2 ? 1.6 : -1.6)));
    return range(count).map((i) => ashlar(kit, cuts[i], cuts[i + 1], y0, y1, (random() ** 2) * 0.007, -0.13 + (random() - 0.5) * 0.22));
  });
}

/** Rücksprung vom Stein zur ebenen Fläche: links, rechts und oben. `skip`: Bereich ohne Kante oben, dort geht es weiter. */
function returns({ deg, half, bottom, top, plane }: Field, skip = 0): BufferGeometry[] {
  const e = halfAngle({ deg, half, bottom, top, plane }), near = RADIUS + JOINT, far = (d: number) => plane / Math.cos(rad(d)), heights = [bottom, (bottom + top) / 2, top];
  const side = (s: 1 | -1) => grid(heights.map((y) => { const row: V3[] = [at(deg + s * e, near, y), at(deg + s * e, far(e), y)]; return s < 0 ? row : row.reverse(); }));
  const roof = (a: number, b: number) => grid([far, () => near].map((r) => range(5).map((i) => { const d = a + ((b - a) * i) / 4; return at(deg + d, r(d), top); })));
  const inner = (Math.atan(skip / plane) * 180) / Math.PI;
  return [side(-1), side(1), ...(skip >= half ? [] : skip ? [roof(-e, -inner), roof(inner, e)] : [roof(-e, e)])];
}

const box = ({ half, bottom, top }: Field): V2[] => [[-half, bottom], [half, bottom], [half, top], [-half, top]];
/** Öffnung bis zur Unterkante des Felds, damit kein Steg stehen bleibt. */
const opened = (kit: Kit, f: Field, line: V2[]): BufferGeometry => {
  const inner = line.map(([x, y], i): V2 => [x, i === 0 || i === line.length - 1 ? f.bottom : y]);
  return turned(kit, kit.place(kit.refine(flat([[-f.half, f.bottom], ...inner, [f.half, f.bottom], [f.half, f.top], [-f.half, f.top]]), 0.45), { at: [0, 0, -f.plane] }), f.deg);
};

/** Zahnschnitt nur dort, wo man ihn sieht: Vorderseite, Seiten und Unterseite. */
function dentils(): BufferGeometry[] {
  const pitch = 360 / 168, half = pitch * 0.27, [low, high, back, front] = [5.12, 5.235, 0.08, 0.19];
  return range(168).map((i) => (i + 0.5) * pitch - 180).map((d) => grid((Math.abs(d) > FRONT ? [[low, front], [high, front]] : [[low, back], [low, front], [high, front]]).map(([y, out]) => (Math.abs(d) > FRONT ? [[-half, front], [half, front]] : [[-half, back], [-half, out], [half, out], [half, back]]).map(([s, o]) => at(d + s, RADIUS - o, y)))));
}

export function buildWall(kit: Kit): { plaster: BufferGeometry[]; stone: BufferGeometry[] } {
  const doors = FIELDS.slice(0, 4), [gate, tablet, entrance] = FIELDS.slice(4), stairEdge = 180 - (Math.asin(STAIR.half / RADIUS) * 180) / Math.PI;
  const doorLine: V2[] = [[-DOOR.half, 0], [-DOOR.half, DOOR.height], [DOOR.half, DOOR.height], [DOOR.half, 0]];
  const gateLine = arch(GATE.half, -SUNK, GATE.spring, GATE.crown, 18), entranceLine = arch(ENTRANCE.half, LANDING - SUNK, ENTRANCE.spring, ENTRANCE.crown);
  const blocks = [...range(LAYERS).flatMap((n) => course(kit, n, -180 - (n % 2) * 6.3, 180 - (n % 2) * 6.3)), ...[-4, -3, -2, -1].flatMap((n) => course(kit, n, stairEdge, 360 - stairEdge))];
  const slabs = [
    ...doors.map((f) => opened(kit, f, doorLine)), opened(kit, gate, gateLine), opened(kit, entrance, entranceLine),
    turned(kit, kit.place(kit.refine(flat(box(tablet)), 0.6), { at: [0, 0, -tablet.plane] }), 0),
    ...doors.flatMap((f) => returns(f)), ...returns(gate, TABLET.half), ...returns(tablet), ...returns(entrance),
  ].map((g) => kit.paint(g, { tone: -0.16 }));
  const deep = kit.paint(turned(kit, reveal(gateLine, () => -PLANE, -PLANE - GATE.reveal, 2), 0), { tone: -0.3 }), porch = kit.paint(turned(kit, reveal(entranceLine, () => -PLANE, -PLANE - 0.16), 180), { tone: -0.4 });
  const plinth: V2[] = [[0.055, -SUNK], [0.055, 0.27], [0.045, 0.285], [0.045, 0.3], [0.062, 0.315], [0.062, 0.35], [0.03, 0.4], [0, PLINTH]];
  // Der Sockel endet kurz vor dem Rahmen, seine Stirnseite ist geschlossen.
  const low: V2[] = [[0.035, -SUNK], [0.035, 0.1], [0, PLINTH]], skirting = [[-180, -FRONT], [-FRONT, FRONT], [FRONT, 180]].flatMap(([p, q]) => gaps(0, 0.3, p, q, 0.75).map((g) => ({ g, profile: Math.abs(p + q) > 1 ? low : plinth }))).flatMap(({ g: [a, b], profile }) => [
    band(profile, a, b, Math.max(2, Math.round((b - a) / 4.5)), RADIUS),
    ...[a, b].map((d, end) => grid(profile.map(([out, y]) => { const row: V3[] = [at(d, RADIUS + 0.06, y), at(d, RADIUS - out, y)]; return end ? row.reverse() : row; }))),
  ]);
  const cornice: V2[] = [[0, CORNICE.bottom], [0.05, 4.93], [0.05, 5], [0.035, 5.015], [0.035, 5.09], [0.085, 5.11], [0.085, 5.24], [0.25, 5.25], [0.25, 5.3], [0.27, 5.31], [0.32, 5.36], [0.34, 5.365], [0.34, 5.405], [0.32, 5.42], [0, CORNICE.top]];
  // Rippe, die auf Fase oder Vorsprung sitzt, wird kupfern
  const edge = (g: BufferGeometry) => kit.paint(g, { wear: 0.55, where: ([x, y, z]) => (y > 5.355 && y < 5.41 && Math.hypot(x - 6, z - 6) < RADIUS - 0.3 ? 0.62 : (y > 0.31 && y < 0.36) || (y > 4.92 && y < 5.01) ? 0.5 : 0.03) });
  const behind: V2[] = [[-0.03, CORNICE.bottom], [-0.03, CORNICE.top]], open = cornice.slice(0, -2);
  const stone = [...skirting, band(cornice, -FRONT, FRONT, 44, RADIUS), band(open, FRONT, 360 - FRONT, 36, RADIUS), band(behind, -180, 180, 40, RADIUS), ...dentils()].map((g) => kit.paint(edge(g), { tone: -0.12 }));
  return { plaster: [...blocks, ...slabs, deep, porch], stone };
}
