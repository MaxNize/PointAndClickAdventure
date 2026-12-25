// Die Akademie gleich vor dem Fenster, dieselbe Bauart wie in der Eröffnung: links die Sternwarte mit offenem Spalt und Fernrohr,
// rechts der Turm mit Laterne und den Ringen der Sternenbahnen, von ihm führt eine gedeckte Brücke zum Türmchen.
// Maße in Metern der Fensteröffnung, wie die Standardkamera sie sieht.
import type { BufferGeometry } from "three";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { clamp, rgb, type Tone } from "./painting.ts";
import { dawnOf, lamp, lit, onView, type Place, type Scenery, type Tint, turned } from "./scenery.ts";

/** So tief reichen die Mauern, damit sie auch von oben gesehen auf dem Boden stehen */
const LOW = -3, STONE = rgb(0x2e1a22), TRIM = rgb(0x3e2428), COPPER = rgb(0x33262a), IRON = rgb(0x1c1117), BRASS = rgb(0x7a4a2c);
type Work = { s: Scenery; kit: Kit; at: Place };
type Line = readonly (readonly [r: number, y: number])[];
/** Nah steht kaum Dunst, nur unten zieht er um die Mauern. */
const skin = (own: Tone) => (n: V3, p: V3): Tint => lit(own, n, 0.03 + 0.2 * clamp(0.55 - p[1]));

const round = ({ s, kit, at }: Work, line: Line, own: Tone, segments = 40, x = 0, z = 0): void => s.solid(at, turned(kit, line, segments, x, z), skin(own));
const body = ({ s, at }: Work, g: BufferGeometry, own: Tone): void => s.solid(at, g, skin(own));
/** Fenster auf einer runden Mauer, `a` 0 ist vorn */
function lancet({ s, at }: Work, r: number, y: number, a: number, w: number, h: number, from: number, power = 0.95): void {
  const [c, n] = [Math.cos(a), Math.sin(a)], on = (dx: number, dy: number, out: number): V3 => [n * (r + out) + c * dx, y + dy, c * (r + out) - n * dx], half = w / 2;
  const shape = (g: number, out: number): V3[] => ([[-half - g, -g], [half + g, -g], [half + g, h * 0.66], [w * 0.3 + g * 0.6, h * 0.88 + g * 0.6], [0, h + g * 1.4], [-w * 0.3 - g * 0.6, h * 0.88 + g * 0.6], [-half - g, h * 0.66]] as const).map(([dx, dy]) => on(dx, dy, out));
  s.face(at, shape(0.007, 0.002), lit(TRIM, [n, 0.2, c], 0.03));
  s.face(at, shape(0, 0.004), lamp(from, power, 0.03));
  s.face(at, [on(-0.0016, 0, 0.006), on(0.0016, 0, 0.006), on(0.0016, h * 0.95, 0.006), on(-0.0016, h * 0.95, 0.006)], lit(IRON, [0, 0, 1], 0));
}
/** Geländer oder Zinnen: Pfosten rundum, darauf ein Reif */
function rail(o: Work, r: number, y: number, h: number, count: number, x = 0): void {
  for (let i = 0; i < count; i++) { const a = -1.75 + (3.5 * i) / (count - 1); o.s.box(o.at, [x + Math.sin(a) * r, y, Math.cos(a) * r], [0.006, h, 0.006], skin(IRON)); }
  round(o, [[r - 0.006, y + h], [r + 0.006, y + h], [r + 0.006, y + h + 0.009], [r - 0.006, y + h + 0.009]], IRON, 32, x);
}

/** Halbmesser und Oberkante der Sternwarte */
const R = 0.26, TOP = 0.74;
const dome = (a: number, grow = 0): [number, number] => [Math.cos(a) * (R + 0.012 + grow), TOP + 0.045 + Math.sin(a) * (R + grow) * 1.02];
function observatory(o: Work): void {
  const { s, kit, at } = o, r = R, top = TOP;
  round(o, [[r * 1.08, LOW], [r * 1.08, 0.3], [r, 0.33], [r, top - 0.06], [r * 1.13, top - 0.03], [r * 1.13, top], [r * 1.02, top + 0.005], [r * 1.02, top + 0.045]], STONE, 56);
  for (let i = 0; i < 9; i++) { const a = -1.6 + i * 0.4; body(o, kit.place(kit.bevelBox(0.022, 0.42, 0.022, { bevel: 0.003, rim: 0 }), { at: [Math.sin(a) * r, 0.5, Math.cos(a) * r], rotate: [0, (a * 180) / Math.PI, 0] }), TRIM); }
  for (const [i, a] of [-0.6, -0.2, 0.2, 0.6, 1].entries()) lancet(o, r, 0.4, a, 0.042, 0.19, [0, 1, 0, 3, 5][i], i === 2 ? 1 : 0.8);
  for (const [i, a] of [-0.6, -0.2, 0.2, 0.6].entries()) lancet(o, r * 1.08, 0.08, a, 0.03, 0.1, [2, 9, 4, 1][i], 0.7);
  round(o, [...Array.from({ length: 19 }, (_, i) => dome((i / 19) * (Math.PI / 2))), [0.03, top + 0.045 + r * 1.02], [0.024, top + 0.35], [0.03, top + 0.355], [0, top + 0.4]], COPPER, 64);
  cupola(o);
  rail(o, r * 1.11, top, 0.03, 34);
  // Treppenturm
  round(o, [[0.055, LOW], [0.055, 0.86], [0.066, 0.875], [0.066, 0.9], [0.05, 0.9], [0.052, 0.95]], STONE, 20, 0.29);
  round(o, [[0.075, 0.945], [0.05, 0.985], [0.024, 1.08], [0.003, 1.2], [0.0025, 1.25], [0, 1.255]], COPPER, 20, 0.29);
  for (const [y, on_] of [[0.8, 0], [0.62, 3], [0.44, 1], [0.24, 6]] as const) s.arch(at, 0.285 + (y > 0.7 ? 0 : 0.012), y, 0.057, 0.016, 0.045, lamp(on_, 0.9, 0.03));
}

/** Kupferdach mit offenem Spalt, daraus ragt das Fernrohr */
function cupola(o: Work): void {
  const { s, kit, at } = o;
  // Rippen des Kupferdachs, dazwischen der offene Spalt
  for (let i = 0; i < 13; i++) { const a = -1.56 + i * 0.26, rib = Array.from({ length: 12 }, (_, k): V3 => { const [x, y] = dome((k / 12) * (Math.PI / 2), 0.002); return [Math.sin(a) * x, y, Math.cos(a) * x]; }); body(o, kit.tube(rib, 0.0035, { radial: 5 }), COPPER); }
  const slit = (side: number, out: number): V3[] => Array.from({ length: 10 }, (_, k): V3 => { const [x, y] = dome(0.12 + (k / 9) * 1.28, out), a = 0.46 + side * 0.11 / Math.max(0.35, Math.cos(0.12 + (k / 9) * 1.28)); return [Math.sin(a) * x, y, Math.cos(a) * x]; });
  const [left, right] = [slit(-1, 0.004), slit(1, 0.004)];
  for (let k = 0; k < 9; k++) s.face(at, [left[k], right[k], right[k + 1], left[k + 1]], (_n, p) => lamp(0, 0.95 - 0.7 * clamp((p[1] - TOP - 0.05) / R), 0.03));
  for (const edge of [slit(-1, 0.008), slit(1, 0.008)]) body(o, kit.tube(edge, 0.006, { radial: 5 }), TRIM);
  // Fernrohr: drei Rohre ineinander, Messingreifen, eine Gegenwichtskugel im Licht der Kuppel
  const from: V3 = [0.1, TOP + 0.13, 0.19], way: V3 = [0.6, 0.62, 0.32], on = (t: number): V3 => [from[0] + way[0] * t, from[1] + way[1] * t, from[2] + way[2] * t];
  for (const [a, b, thick] of [[-0.04, 0.2, 0.026], [0.18, 0.36, 0.021], [0.34, 0.44, 0.016]] as const) body(o, kit.tube([on(a), on(b)], thick, { radial: 14 }), IRON);
  for (const t of [0.02, 0.19, 0.35, 0.43]) body(o, kit.tube([on(t), on(t + 0.014)], t < 0.3 ? 0.03 : 0.024, { radial: 14 }), BRASS);
}

function tower(o: Work): void {
  const { s, kit, at } = o, r = 0.098, top = 1.62;
  round(o, [[0.135, LOW], [0.135, 0.36], [0.112, 0.4], [r * 1.06, 0.42], [r, 1.0], [r * 1.12, 1.01], [r * 1.12, 1.03], [r * 0.97, 1.04], [r * 0.92, top - 0.1], [0.145, top - 0.02], [0.15, top], [0.15, top + 0.03], [0.13, top + 0.03]], STONE, 8);
  for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, c = Math.cos(a), n = Math.sin(a); body(o, kit.tube([[n * r * 1.05, 0.42, c * r * 1.05], [n * r * 0.95, top - 0.1, c * r * 0.95], [n * 0.146, top - 0.02, c * 0.146]], 0.0075, { radial: 6 }), TRIM); }
  for (const [y, on_] of [[0.5, 1], [0.76, 0], [1.1, 4], [1.32, 0]] as const) for (const a of [-Math.PI / 8, Math.PI / 8]) lancet(o, r * 0.9, y, a, 0.026, 0.13, on_ + (a > 0 ? 2 : 0), 0.9);
  rail(o, 0.142, top + 0.03, 0.034, 20);
  // Laterne: helles Innere, davor Säulen
  round(o, [[0.062, top + 0.03], [0.062, top + 0.19]], IRON, 16);
  for (const a of [-0.9, -0.3, 0.3, 0.9]) lancet(o, 0.064, top + 0.045, a, 0.03, 0.13, 0, 1);
  for (let i = 0; i < 8; i++) { const a = ((i + 0.5) * Math.PI) / 4; body(o, kit.tube([[Math.sin(a) * 0.09, top + 0.03, Math.cos(a) * 0.09], [Math.sin(a) * 0.09, top + 0.2, Math.cos(a) * 0.09]], 0.0055, { radial: 6 }), TRIM); }
  round(o, [[0.118, top + 0.195], [0.12, top + 0.21], [0.09, top + 0.235], [0.056, top + 0.34], [0.027, top + 0.53], [0.006, top + 0.74], [0.004, top + 0.9], [0, top + 0.905]], COPPER, 24);
  for (const [size, rx, rz] of [[0.075, 74, 14], [0.056, 28, -36]] as const) body(o, kit.place(kit.tube(kit.circle(size, 32).map(([x, y]): V3 => [x, y, 0]), 0.0045, { radial: 6, closed: true }), { at: [0, top + 0.72, 0], rotate: [rx, 0, rz] }), BRASS);
  // Türmchen und gedeckte Brücke, darunter sieht man die Stadt
  round(o, [[0.06, LOW], [0.055, 0.5], [0.07, 0.52], [0.07, 0.55], [0.056, 0.555], [0.054, 0.64]], STONE, 14, -0.36, 0.02);
  round(o, [[0.082, 0.63], [0.054, 0.67], [0.024, 0.78], [0.004, 0.9], [0.003, 0.95], [0, 0.955]], COPPER, 16, -0.36, 0.02);
  s.arch(at, -0.36, 0.57, 0.078, 0.024, 0.055, lamp(0, 1, 0.03)); s.arch(at, -0.366, 0.36, 0.08, 0.02, 0.06, lamp(5, 0.8, 0.03));
  bridge(o);
}
function bridge(o: Work): void {
  const { s, kit, at } = o, [x0, x1] = [-0.31, -0.09], m = (x0 + x1) / 2, arc = Array.from({ length: 13 }, (_, k): [number, number] => [m + Math.cos((Math.PI * k) / 12) * 0.09, 0.3 + Math.sin((Math.PI * k) / 12) * 0.075]);
  body(o, kit.extrude([[x0, 0.24], [m - 0.09, 0.24], ...arc.reverse(), [m + 0.09, 0.24], [x1, 0.24], [x1, 0.48], [x0, 0.48]], { depth: 0.07, bevel: 0, rim: 0, center: true }), STONE);
  s.face(at, [[x0, 0.478, 0.05], [x1, 0.478, 0.05], [x1, 0.535, 0], [x0, 0.535, 0]], skin(COPPER));
  s.pane(at, m, 0.533, 0, x1 - x0, 0.006, lit(rgb(0xffc890), [0.4, 0.4, -0.8], 0.05));
  for (const [i, x] of [-0.075, -0.025, 0.025, 0.075].entries()) s.arch(at, m + x, 0.405, 0.038, 0.024, 0.055, lamp([0, 3, 1, 2][i], 0.9, 0.03));
}

/** Fensterreihen unter der Traufe, nur aus hoher Kamera zu sehen */
function eaves(s: Scenery, at: Place, x0: number, x1: number, under: (x: number) => number, random: () => number): void {
  for (let x = x0 + 0.08; x < x1 - 0.04; x += 0.115) for (const low of [0.2, 0.46]) s.arch(at, x - (x0 + x1) / 2, under(x) - low, 0.556, 0.04, 0.13, lamp(dawnOf(random(), 0.7), 0.5 + 0.5 * random(), 0.03));
}
/** Schieferdach eines Flügels: `a` und `b` sind die Enden des Firsts, davor fällt die Fläche zum Betrachter ab */
export function wing(s: Scenery, kit: Kit, [x0, y0]: readonly [number, number], [x1, y1]: readonly [number, number], z: number, seed: string, side = false): void {
  const at = onView((x0 + x1) / 2, z), m = (x0 + x1) / 2, random = kit.rng(seed), rows = side ? 9 : 16, cols = Math.round((x1 - x0) / (side ? 0.05 : 0.024)), drop = 0.5, slate = rgb(0x2b1a24);
  const top = (x: number) => y0 + ((y1 - y0) * (x - x0)) / (x1 - x0), p = (x: number, v: number, lift = 0): V3 => [x - m, top(x) - drop * v + lift, 0.55 * v];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const w = (x1 - x0) / cols, a = x0 + (i + (j % 2) * 0.5) * w, b = Math.min(x1, a + w), tone = 0.86 + random() * 0.24 + (random() < 0.06 ? 0.25 : 0), own = slate.map((v) => v * tone) as unknown as Tone, [v0, v1] = [j / rows, (j + 1) / rows];
    if (a >= x1) continue;
    // Jede Reihe liegt auf der nächsten: unten eine helle Kante im letzten Licht
    s.face(at, [p(a, v1), p(b, v1), p(b, v0), p(a, v0)], (_n, q) => lit(own, [0.25, 0.7, 0.4], 0.05 + 0.05 * clamp((top(x0) - q[1]) / drop)));
    if (!side) s.face(at, [p(a, v1, -0.004), p(b - w * 0.12, v1, -0.004), p(b - w * 0.12, v1), p(a, v1)], lit(IRON, [0, 0, 1], 0));
  }
  s.face(at, [p(x0, 0), p(x1, 0), p(x1, 0, 0.007), p(x0, 0, 0.007)], lit(rgb(0xffc890), [0.45, 0.35, -0.8], 0.02));
  s.face(at, [[x0 - m, LOW, 0.54], [x1 - m, LOW, 0.54], p(x1, 1), p(x0, 1)], lit(STONE, [0, 0, 1], 0.06));
  eaves(s, at, x0, x1, (x) => top(x) - drop, random);
}
/** Querflügel: Giebel zum Fenster, der First läuft zur Stadt, rechts streift ihn die Sonne */
function cross(s: Scenery, x: number, y: number, z: number, half: number, rise: number, from: number): void {
  const at = onView(x, z), back = -0.5, e = 0.014;
  s.face(at, [[-half, LOW, 0], [half, LOW, 0], [half, y, 0], [0, y + rise, 0], [-half, y, 0]], skin(STONE));
  s.face(at, [[half, y - 0.2, 0], [half, y - 0.2, back], [half, y, back], [half, y, 0]], skin(STONE));
  for (let i = 0; i < 7; i++) for (const side of [1, -1]) { const p = (t: number, w: number): V3 => [side * (half + e) * t, y + rise + 0.008 - (rise + 0.012) * t, w], a = i / 7, b = (i + 1) / 7, tone = i % 2 ? COPPER : IRON; s.face(at, side > 0 ? [p(a, e), p(b, e), p(b, back), p(a, back)] : [p(b, e), p(a, e), p(a, back), p(b, back)], skin(tone)); }
  s.face(at, [[half + e, y - 0.008, e + 0.002], [half + e, y + 0.004, e + 0.002], [0, y + rise + 0.012, e + 0.002], [0, y + rise - 0.006, e + 0.002]], lit(rgb(0xffc890), [0.6, 0.4, -0.6], 0.05, 0.7));
  s.box(at, [0, y + rise, 0], [0.008, 0.075, 0.008], skin(IRON)); s.box(at, [0, y + rise + 0.045, 0], [0.036, 0.007, 0.007], skin(IRON));
  s.arch(at, 0, y + rise * 0.18, 0.004, half * 0.3, rise * 0.42, lamp(from, 1, 0.03));
  for (const dx of [-0.5, 0, 0.5]) s.arch(at, dx * half, y - 0.15, 0.004, half * 0.24, 0.1, lamp(from + (dx ? 3 : 1), 0.85, 0.03));
}
/** Schornstein mit zwei Töpfen */
export function stack(s: Scenery, x: number, y: number, z: number, h: number): void {
  const at = onView(x, z);
  s.box(at, [0, y - 0.1, 0], [0.05, h + 0.1, 0.05], skin(TRIM)); s.box(at, [0, y + h, 0], [0.066, 0.014, 0.066], skin(STONE)); s.box(at, [0, y + h * 0.7, 0], [0.058, 0.009, 0.058], skin(STONE));
  for (const dx of [-0.013, 0.013]) s.box(at, [dx, y + h + 0.014, 0], [0.016, 0.035, 0.016], skin(rgb(0x5a3026)));
}
/** Gaube mit Licht */
function attic(s: Scenery, x: number, y: number, z: number, from: number): void {
  const at = onView(x, z), w = 0.034;
  s.face(at, [[-w, y, 0], [w, y, 0], [w, y + 0.05, 0], [0, y + 0.085, 0], [-w, y + 0.05, 0]], lit(STONE, [0, 0, 1], 0.04));
  s.face(at, [[0, y + 0.092, 0.01], [w + 0.012, y + 0.044, 0.01], [w + 0.012, y + 0.07, -0.12], [0, y + 0.118, -0.12]], skin(COPPER)); s.face(at, [[-w - 0.012, y + 0.044, 0.01], [0, y + 0.092, 0.01], [0, y + 0.118, -0.12], [-w - 0.012, y + 0.07, -0.12]], skin(COPPER));
  s.arch(at, 0, y + 0.008, 0.004, 0.03, 0.05, lamp(from, 0.95, 0.03));
}

export function academy(kit: Kit, s: Scenery): void {
  const random = kit.rng("daecher-saal");
  observatory({ s, kit, at: onView(-0.76, -14) });
  tower({ s, kit, at: onView(0.92, -11) });
  // Der eigene Flügel unter dem Fenster
  wing(s, kit, [-1.5, 0.2], [-0.34, 0.13], -9, "links"); wing(s, kit, [-0.34, 0.07], [0.44, 0.07], -9.6, "mitte"); wing(s, kit, [0.44, 0.15], [1.5, 0.22], -8.6, "rechts");
  for (const [x, y, z, h] of [[-0.62, 0.13, -9.1, 0.17], [-0.27, 0.05, -9.7, 0.12], [0.3, 0.05, -9.7, 0.15], [0.52, 0.13, -8.7, 0.13], [-1.02, 0.17, -9.1, 0.2]] as const) stack(s, x, y, z, h);
  cross(s, 0.2, 0.1, -8.9, 0.1, 0.13, 0); cross(s, -0.5, 0.17, -8.4, 0.085, 0.12, 1);
  attic(s, -0.7, 0.02, -8.75, 0); attic(s, 0.0, -0.08, -9.35, 1); attic(s, 0.66, 0.02, -8.35, 2); attic(s, -0.17, -0.08, -9.35, 4);
  // Nur schräg von der Seite zu sehen
  for (const [i, [x0, x1, y0, y1, z]] of ([[-3.6, -1.7, 0.2, 0.5, -13], [-5.2, -3.1, 0.46, 0.3, -16], [1.35, 2.9, 0.42, 0.16, -13], [2.4, 4.8, 0.3, 0.52, -16]] as const).entries()) {
    wing(s, kit, [x0, y0], [x1, y1], z, `seite-${i}`, true);
    for (let k = 0; k < 3; k++) { const x = x0 + (x1 - x0) * (0.2 + 0.3 * k), y = y0 + (y1 - y0) * (0.2 + 0.3 * k); stack(s, x, y - 0.03, z - 0.05, 0.12 + random() * 0.08); attic(s, x + 0.16, y - 0.15, z + 0.4, dawnOf(random(), 0.8)); }
  }
}
