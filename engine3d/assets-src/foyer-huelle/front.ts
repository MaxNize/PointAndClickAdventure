// Vordere Hälfte: breite Treppe hinab zum Eingang, roter Läufer, Geländer mit Pfosten, Eingangstür mit Oberlicht. Aus der
// Standardkamera nicht zu sehen, bei den Türfahrten und beim Drehen schon.
import type { BufferGeometry } from "three";
import type { Kit } from "../kit/types.ts";
import type { V2, V3 } from "../kit/solid.ts";
import { ENTRANCE, FOUNTAIN, GATE, LANDING, MIDDLE, PLANE, STAIR } from "./plan.ts";
import { arch, flat, grid, inwardOnly, range, turned } from "./surface.ts";

const X = MIDDLE[0], FOOT = STAIR.z + (STAIR.steps - 1) * STAIR.tread;

/** Längsschnitt [z, y] vom Podest unten bis zur obersten Kante, `up` = Abstand über der Stufe. */
function flight(up: number, nose: number): V2[] {
  const line: V2[] = [[11.95, LANDING + up], [FOOT + up, LANDING + up]];
  for (let i = STAIR.steps; i > 0; i--) {
    const z = STAIR.z + (i - 1) * STAIR.tread + up, y = -(i - 1) * STAIR.riser + up;
    line.push([z, y - 0.035], [z + nose, y - 0.026], [z + nose, y - 0.008], [z + nose - 0.008, y]);
    if (i > 1) line.push([STAIR.z + (i - 2) * STAIR.tread + up, y]);
  }
  return line;
}

/** Streifen über die Treppe zwischen zwei Seiten x. */
const strip = (line: V2[], from: number, to: number, steps: number, sway = 0): BufferGeometry =>
  grid(line.map(([z, y]) => range(steps + 1).map((i): V3 => [from + ((to - from) * i) / steps + sway * Math.sin(z * 2.1), y, z])), { crease: 35 });

function runner(kit: Kit): { cloth: BufferGeometry[]; trim: BufferGeometry[]; rods: BufferGeometry[] } {
  const start = FOUNTAIN.z + FOUNTAIN.radius + 0.42, top: V2[] = [7.75, 7.35, 6.95, start + 0.02].map((z) => [z, 0.011]), path = (up: number): V2[] => [...flight(up, 0.022), ...top.map(([z, y]): V2 => [z, y + up - 0.009]), [start, 0.006 + up - 0.009], [start, -0.002]];
  const half = 0.78, cloth = strip(path(0.009), X - half, X + half, 6, 0.006), rim = [-1, 1].flatMap((s) => { const a = X + s * (half - 0.05), b = X + s * (half - 0.11); return [strip(path(0.0112), Math.min(a, b), Math.max(a, b), 1, 0.006)]; });
  const sides = [-1, 1].map((s) => { const line = path(0.009).slice(-5); return grid(s > 0 ? [line.map(([z]): V3 => [X + half + 0.006 * Math.sin(z * 2.1), -0.002, z]), line.map(([z, y]): V3 => [X + half + 0.006 * Math.sin(z * 2.1), y, z])] : [line.map(([z]): V3 => [X - half + 0.006 * Math.sin(z * 2.1), -0.002, z]).reverse(), line.map(([z, y]): V3 => [X - half + 0.006 * Math.sin(z * 2.1), y, z]).reverse()]); });
  const end = kit.place(grid([[start + 0.13, 0.0135], [start + 0.05, 0.0135]].map(([z, y]) => [-1, 0, 1].map((s): V3 => [X + s * (half - 0.11), y, z]))), {});
  const rods = range(STAIR.steps).map((i) => kit.tube([[X - half - 0.07, -STAIR.riser * (i + 1) + 0.02, STAIR.z + i * STAIR.tread + 0.024], [X + half + 0.07, -STAIR.riser * (i + 1) + 0.02, STAIR.z + i * STAIR.tread + 0.024]], 0.009, { radial: 6 }));
  const worn = (g: BufferGeometry) => kit.paint(kit.paint(g, { tone: 0.3 }), { wear: 0.55, where: ([x, , z]) => Math.max(0, 1 - Math.abs(x - X) / 0.42) * (0.55 + 0.45 * kit.noise(x * 4, 0, z * 3)) });
  return { cloth: [cloth, ...sides].map(worn), trim: [...rim, end].map((g) => kit.paint(g, { tone: -0.45, dirt: 0.3 })), rods };
}

/** Docke: gedrehter Steinpfosten mit Bauch, 60 cm hoch. */
const baluster = (kit: Kit): BufferGeometry => kit.lathe([[0.046, 0], [0.046, 0.05], [0.028, 0.075], [0.052, 0.2], [0.048, 0.27], [0.022, 0.43], [0.036, 0.47], [0.036, 0.5]], { segments: 9, bevel: 0 });

function railing(kit: Kit): BufferGeometry[] {
  const one = baluster(kit), z = 8, post = 2.13, out: BufferGeometry[] = [];
  const beam = (length: number, w: number, h: number) => kit.bevelBox(length, h, w, { bevel: 0.012, segments: 1, rim: 0 });
  for (const s of [-1, 1]) {
    const x = (v: number) => (s < 0 ? v : 2 * X - v);
    // Quer von der Wand bis zum Pfosten
    out.push(kit.place(beam(1.8, 0.16, 0.09), { at: [x(1.1), 0.045, z] }), kit.place(beam(1.8, 0.17, 0.075), { at: [x(1.1), 0.628, z] }));
    for (const i of range(6)) out.push(kit.place(one, { at: [x(0.52 + i * 0.255), 0.09, z] }));
    // Pfosten mit Platte und Kugel, 95 cm hoch
    out.push(kit.place(kit.bevelBox(0.34, 0.12, 0.34, { bevel: 0.012, rim: 0 }), { at: [x(post), 0.06, z] }), kit.place(kit.bevelBox(0.27, 0.56, 0.27, { bevel: 0.012, rim: 0.03 }), { at: [x(post), 0.38, z] }), kit.place(kit.bevelBox(0.35, 0.065, 0.35, { bevel: 0.016, rim: 0 }), { at: [x(post), 0.69, z] }));
    out.push(kit.place(kit.lathe([[0, 0], [0.09, 0], [0.09, 0.02], [0.045, 0.045], [0.085, 0.085], [0.112, 0.135], [0.107, 0.18], [0.075, 0.222], [0.025, 0.243], [0, 0.246]], { segments: 18, bevel: 0, crease: 60 }), { at: [x(post), 0.722, z] }));
    // Neben der Treppe hinab, Neigung wie die Stufen
    const slope = STAIR.riser / STAIR.tread, [z0, z1] = [8.2, 10.62], fall = (v: number) => -(v - STAIR.z) * slope, long = Math.hypot(z1 - z0, (z1 - z0) * slope), tilt = (Math.atan(slope) * 180) / Math.PI, mid = (z0 + z1) / 2;
    for (const [w, h, y] of [[0.16, 0.09, 0.02], [0.17, 0.075, 0.6]]) out.push(kit.place(kit.place(beam(long, w, h), { rotate: [0, -90, 0] }), { at: [x(post), y + fall(mid), mid], rotate: [tilt, 0, 0] }));
    for (const i of range(8)) { const v = 8.38 + i * 0.29; out.push(kit.place(one, { at: [x(post), 0.05 + fall(v), v] })); }
  }
  return out.map((g) => kit.paint(kit.paintWear(g, { amount: 0.45, dirt: 0.3 }), { tone: -0.12 }));
}

/** Eingang: zwei Flügel mit Füllungen, darüber ein Oberlicht mit Strahlen. Gebaut mit Blick von innen. */
function entrance(kit: Kit) {
  const z = -PLANE - 0.13, bottom = LANDING, h = ENTRANCE.spring - bottom, put = (g: BufferGeometry) => turned(kit, inwardOnly(g), 180), wood: BufferGeometry[] = [], metal: BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    wood.push(kit.place(kit.board(0.985, h, 0.05, { bevel: 0.006 }), { at: [s * 0.5, bottom + h / 2, z - 0.02] }));
    for (const [y, tall] of [[0.42, 0.52], [1.18, 0.72]]) wood.push(kit.place(kit.bevelBox(0.7, tall, 0.045, { bevel: 0.02, segments: 1 }), { at: [s * 0.5, bottom + y, z + 0.012] }));
    metal.push(kit.place(kit.bevelBox(0.05, 0.3, 0.012, { bevel: 0.003, rim: 0 }), { at: [s * 0.075, bottom + 1.02, z + 0.012] }), kit.tube([[s * 0.075, bottom + 0.92, z + 0.02], [s * 0.075, bottom + 0.93, z + 0.075], [s * 0.075, bottom + 1.11, z + 0.075], [s * 0.075, bottom + 1.12, z + 0.02]], 0.011, { bend: 0.02, radial: 8 }));
  }
  wood.push(kit.place(kit.board(2, 0.1, 0.1, { bevel: 0.01 }), { at: [0, ENTRANCE.spring, z] }));
  const iron = [30, 60, 90, 120, 150].map((a) => { const t = (a * Math.PI) / 180, r = 0.62; return kit.place(kit.bevelBox(0.74, 0.03, 0.03, { bevel: 0 }), { at: [r * Math.cos(t), ENTRANCE.spring + r * Math.sin(t), z], rotate: [0, 0, a] }); });
  iron.push(kit.tube(range(9).map((i): V3 => { const t = (i * Math.PI) / 8; return [0.26 * Math.cos(t), ENTRANCE.spring + 0.26 * Math.sin(t), z]; }), 0.018, { radial: 6 }));
  const light = kit.place(flat(arch(ENTRANCE.half, ENTRANCE.spring, ENTRANCE.spring, ENTRANCE.crown)), { at: [0, 0, z - 0.03] });
  return { wood: wood.map(put), metal: metal.map(put), iron: iron.map(put), sky: put(light) };
}

export function buildFront(kit: Kit) {
  const { half } = STAIR, cloth = runner(kit), door = entrance(kit);
  const stairs = kit.paint(kit.paint(strip(flight(0, 0.02), X - half, X + half, 8), { tone: -0.02 }), { wear: 0.6, where: ([x], n) => (n[1] > 0.2 && n[1] < 0.95 ? 0.8 : Math.max(0, 1 - Math.abs(Math.abs(x - X) - 1.6) / 1.1) * 0.3) });
  // Wangen: senkrechte Wände zwischen Hallenboden und Stufen
  const cheeks = [-1, 1].map((s) => { const zs = [8.15, 8.6, 9.2, 9.8, 10.4, 11], rows = [LANDING - 0.08, LANDING / 2, 0].map((y) => zs.map((z): V3 => [X + s * half, y, z])); return kit.paint(grid(s > 0 ? rows : rows.map((r) => [...r].reverse())), { tone: -0.3 }); });
  // Schwelle unter dem großen Tor bis vor den Rahmen
  const sill = grid([[GATE.half + 0.17, 0.34, 0], [GATE.half + 0.16, 0.34, 0.012], [GATE.half + 0.15, 0.328, 0.02], [GATE.half + 0.15, -GATE.reveal, 0.02]].map(([w, z, y]) => range(7).map((i): V3 => [X - w + (2 * w * i) / 6, y, z])));
  return { stone: [stairs, ...cheeks, kit.paint(sill, { tone: 0, wear: 0.35 })], railing: railing(kit), ...cloth, door };
}
