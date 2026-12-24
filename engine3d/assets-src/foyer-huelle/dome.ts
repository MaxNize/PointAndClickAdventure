// Kuppel: 16 Rippen, fünf Reihen gestufter Kassetten mit Stern, zwei Fenster in der untersten Reihe, im Scheitel das
// offene Opaion. Die Reihen werden nach oben in dem Maß niedriger, wie die Felder schmaler werden.
import type { BufferGeometry } from "three";
import type { Kit } from "../kit/types.ts";
import { finish, type V2, type V3 } from "../kit/solid.ts";
import { at, DOME, FRONT, domeRadius, MIDDLE, rad, RADIUS, WINDOW, WINDOWS } from "./plan.ts";
import { arch, band, flat, grid, range, reveal, turned } from "./surface.ts";

const PITCH = 360 / DOME.ribs, ROWS = 5, LOW = 4, HIGH = 74;
/** Fuß der Kuppel, knapp unter der Oberkante des Gesimses. */
const CURB = DOME.spring - 0.02;
const mercator = (deg: number) => Math.log(Math.tan(Math.PI / 4 + rad(deg) / 2)), back = (v: number) => (2 * Math.atan(Math.exp(v)) - Math.PI / 2) * (180 / Math.PI);
/** Höhenwinkel der Reihengrenzen. */
const LEVELS = range(ROWS + 1).map((k) => back(mercator(LOW) + ((mercator(HIGH) - mercator(LOW)) * k) / ROWS));
const heightAt = (lift: number): number => DOME.spring + DOME.rise * Math.sin(rad(lift));
/** Halbe Breite einer Rippe in Metern, nach oben schlanker. */
const ribHalf = (lift: number): number => 0.075 + 0.1 * Math.cos(rad(lift));

/** Punkt der Kuppelschale: Winkel, Höhenwinkel, Versatz nach innen. */
function shell(deg: number, lift: number, inward = 0): V3 {
  const c = Math.cos(rad(lift)) / RADIUS, s = Math.sin(rad(lift)) / DOME.rise, l = Math.hypot(c, s);
  return at(deg, RADIUS * Math.cos(rad(lift)) - (inward * c) / l, heightAt(lift) - (inward * s) / l);
}

/** Eine Kassette: Rahmen, zwei Stufen, Spiegel. `a`: Lage im Feld 0…1 quer, `t` längs. */
function coffer(kit: Kit, column: number, row: number): { plaster: BufferGeometry; star: BufferGeometry } {
  const [l0, l1] = [LEVELS[row], LEVELS[row + 1]], mid = column * PITCH, [nx, ny] = row < 2 ? [4, 2] : [2, 1];
  const wide = RADIUS * Math.cos(rad((l0 + l1) / 2)) * rad(PITCH), soft = Math.abs(mid) > FRONT && row < 2, depth = Math.min(0.1, wide * 0.055) * (soft ? 0.5 : 1), s = soft ? 0.03 : 0;
  const point = (a: number, t: number, inward: number): V3 => { const lift = l0 + (l1 - l0) * t, r = RADIUS * Math.cos(rad(lift)), half = PITCH / 2 - (ribHalf(lift) * 0.96 / r) * (180 / Math.PI); return shell(mid + (a * 2 - 1) * half, lift, inward); };
  const ring = (ma: number, mt: number, d: number): V3[] => {
    const [a0, a1, t0, t1] = [ma, 1 - ma, mt, 1 - mt], line: V2[] = [...range(nx).map((i): V2 => [a0 + ((a1 - a0) * i) / nx, t0]), ...range(ny).map((i): V2 => [a1, t0 + ((t1 - t0) * i) / ny]), ...range(nx).map((i): V2 => [a1 - ((a1 - a0) * i) / nx, t1]), ...range(ny + 1).map((i): V2 => [a0, t1 - ((t1 - t0) * i) / ny])];
    return line.map(([a, t]) => point(a, t, -d));
  };
  // Von außen nach innen: Reihen laufen nach „oben“, wenn der Umlauf gegen den Uhrzeigersinn geht
  const frame = grid([ring(0, 0, 0), ring(0.075, 0.085, 0), ring(0.085 + s, 0.097 + s, depth), ring(0.155, 0.175, depth), ring(0.165 + s, 0.187 + s, depth * 1.9)], { crease: 30 });
  const mirror = grid(range(ny + 1).map((j) => range(nx + 1).map((i) => point(0.165 + s + ((0.67 - 2 * s) * i) / nx, 0.187 + s + ((0.626 - 2 * s) * j) / ny, -depth * 1.9))));
  const plaster = kit.paint(kit.merge(kit.paint(frame, { tone: -0.3, dirt: soft ? 0.25 : 0 }), kit.paint(mirror, { tone: soft ? -0.95 : -0.62 })), { wear: 0.12 });
  // Stern flach auf dem Spiegel: fünf Zacken, Mitte erhöht
  const size = Math.min(wide * 0.105, 0.17), here = (l0 + l1) / 2, r = RADIUS * Math.cos(rad(here)), rise = Math.hypot(RADIUS * Math.sin(rad(here)), DOME.rise * Math.cos(rad(here)));
  const spike = (x: number, y: number, up: number) => shell(mid + (x / r) * (180 / Math.PI), here + (y / rise) * (180 / Math.PI), up - depth * 1.9);
  const tips = range(10).map((i) => { const k = i % 2 ? size * 0.4 : size, t = rad(90 + i * 36); return spike(k * Math.cos(t), k * Math.sin(t), 0.008); });
  const star = finish({ points: [spike(0, 0, 0.05), ...tips].flat(), index: range(10).flatMap((i) => [0, 1 + i, 1 + ((i + 1) % 10)]) }, { crease: 5 });
  return { plaster, star };
}

/** Rippe der vorderen Hälfte: keine senkrechten Seiten. */
const FLAT_RIB: V2[] = [[-1, -0.01], [-0.55, 0.05], [-0.38, 0.072], [0.38, 0.072], [0.55, 0.05], [1, -0.01]];

function rib(kit: Kit, deg: number): BufferGeometry {
  const section: V2[] = [[-1, -0.02], [-1, 0.05], [-0.9, 0.065], [-0.56, 0.065], [-0.48, 0.125], [-0.36, 0.145], [0.36, 0.145], [0.48, 0.125], [0.56, 0.065], [0.9, 0.065], [1, 0.05], [1, -0.02]];
  const near = Math.abs(((deg + 540) % 360) - 180) > FRONT, line = near ? FLAT_RIB : section;
  const rows = range(14).map((j) => { const lift = -1 + (76.5 * j) / 13, r = RADIUS * Math.cos(rad(lift)); return line.map(([s, h]) => shell(deg + ((s * ribHalf(lift)) / r) * (180 / Math.PI), lift, h * (0.6 + 0.4 * Math.cos(rad(lift))))); });
  return kit.paint(grid(rows, { crease: 32 }), { tone: -0.1 });
}

/** Feld mit Fenster: gewölbte Fläche mit Bogenloch, Einfassung, Laibung bis zur Fensterebene, Sprossen, Himmel. */
function windowBay(kit: Kit, deg: number) {
  const [y0, y1] = [heightAt(LEVELS[0]), heightAt(LEVELS[1])], steps = 6;
  const edge = (s: number) => range(steps + 1).map((i): V2 => { const y = y0 + ((y1 - y0) * i) / steps, r = domeRadius(y), lift = Math.asin((y - DOME.spring) / DOME.rise) * (180 / Math.PI); return [s * r * Math.sin(rad(PITCH / 2) - (ribHalf(lift) * 0.96) / r), y]; });
  const hole = arch(WINDOW.half, WINDOW.sill, WINDOW.spring, WINDOW.crown), away = ([x, y]: V2) => -Math.sqrt(domeRadius(y) ** 2 - x * x);
  const lift = (g: BufferGeometry, by = 0) => kit.deform(g, (p) => { p.z += away([p.x, p.y]) + by; }), put = (g: BufferGeometry) => turned(kit, g, deg);
  const field = lift(kit.refine(flat([...edge(1), ...edge(-1).reverse()], [hole]), 0.4));
  const outer = arch(WINDOW.half + 0.1, WINDOW.sill - 0.1, WINDOW.spring, WINDOW.crown + 0.1), closed = (line: V2[]) => [...line, line[0]];
  // Einfassung: Band aus vier Reihen, unten geschlossen als Sohlbank
  const trim = grid([[outer, -0.02], [outer, 0.045], [hole, 0.06], [hole, -0.02]].map(([line, out]) => closed(line as V2[]).map((p): V3 => [p[0], p[1], away(p) + (out as number)])).reverse(), { crease: 35 });
  const deep = reveal(closed(hole), away, -WINDOW.plane, 2);
  const bar = (w: number, h: number, x: number, y: number) => kit.place(kit.bevelBox(w, h, 0.05, { bevel: 0 }), { at: [x, y, -WINDOW.plane + 0.07] }), top = (x: number) => WINDOW.spring + Math.sqrt(Math.max(0, WINDOW.half ** 2 - x * x));
  const bars = kit.merge(...[-0.26, 0, 0.26].map((x) => bar(0.035, top(x) - WINDOW.sill, x, (top(x) + WINDOW.sill) / 2)), bar(WINDOW.half * 2, 0.035, 0, WINDOW.spring), bar(WINDOW.half * 2, 0.05, 0, WINDOW.sill + 0.025));
  const pane = kit.place(flat([[-0.9, WINDOW.sill - 0.4], [0.9, WINDOW.sill - 0.4], [0.9, WINDOW.crown + 0.4], [-0.9, WINDOW.crown + 0.4]]), { at: [0, 0, -WINDOW.plane - 0.12] });
  return { plaster: [kit.paint(put(field), { tone: -0.3 }), kit.paint(put(deep), { tone: -0.1 })], stone: kit.paint(put(trim), { tone: -0.05, wear: 0.3 }), iron: put(bars), sky: put(pane) };
}

export function buildDome(kit: Kit) {
  const plaster: BufferGeometry[] = [], gold: BufferGeometry[] = [], columns = range(DOME.ribs).map((i) => i + 0.5 - DOME.ribs / 2);
  for (const c of columns) for (const row of range(ROWS)) {
    if (row === 0 && WINDOWS.some((w) => Math.abs(w - c * PITCH) < 1)) continue;
    const one = coffer(kit, c, row);
    plaster.push(one.plaster);
    gold.push(one.star);
  }
  const bays = WINDOWS.map((w) => windowBay(kit, w)), ribs = range(DOME.ribs).map((i) => rib(kit, i * PITCH));
  // Fuß der Kuppel und Ring um das Opaion mit Tambour
  const foot: V2[] = [[-0.01, CURB], [0.02, CURB + 0.12], [0.035, heightAt(LEVELS[0]) - 0.03], [0.035, heightAt(LEVELS[0]) + 0.004], [-0.01, heightAt(LEVELS[0]) + 0.012]];
  const ring: V2[] = [[4.26, 10.3], [4.3, 10.2], [4.36, 10.15], [4.42, 10.15], [4.44, 10.12], [4.66, 10.12], [4.68, 10.16], [4.74, 10.18], [4.8, 10.24], [4.8, 10.62], [4.8, 11.05]];
  const curb = band(ring, -180, 180, 48, RADIUS), bead = band([[4.4, 10.15], [4.41, 10.11], [4.44, 10.1], [4.46, 10.13]], -180, 180, 48, RADIUS);
  const sky = kit.place(flat(range(28).map((i): V2 => [1.7 * Math.cos((i * Math.PI) / 14), 1.7 * Math.sin((i * Math.PI) / 14)])), { at: [MIDDLE[0], 11.25, MIDDLE[1]], rotate: [90, 0, 0] });
  return {
    plaster: [...plaster, ...bays.flatMap((b) => b.plaster), kit.paint(band(foot, -180, 180, 64, RADIUS), { tone: -0.35 })],
    stone: [...ribs, ...bays.map((b) => b.stone), kit.paint(curb, { tone: -0.05, wear: 0.25 })],
    gold: [...gold, bead], iron: bays.map((b) => b.iron), sky: { oculus: sky, windows: bays.map((b) => b.sky) },
  };
}
